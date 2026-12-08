import { execFile, spawn } from "node:child_process";
import { statSync } from "node:fs";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import type {
  GdbBreakpoint,
  GdbFrame,
  GdbSnapshot,
  GdbStopLocation,
  GdbVariable,
  GitEntry,
} from "../shared/ipc-contract";

const execute = (file: string, args: string[], cwd: string): Promise<string> =>
  new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      { cwd, maxBuffer: 10 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) reject(new Error(stderr.trim() || error.message));
        else resolve(stdout);
      },
    );
  });

export const getGitStatus = async (cwd: string): Promise<GitEntry[]> => {
  const output = await execute("git", ["status", "--porcelain=v1"], cwd);
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => ({ status: line.slice(0, 2), path: line.slice(3) }));
};

export const getGitDiff = (cwd: string, path?: string): Promise<string> =>
  execute("git", path === undefined ? ["diff"] : ["diff", "--", path], cwd);

let gdb: ChildProcessWithoutNullStreams | undefined;
let gdbOutput: string[] = [];
let gdbCallStack: GdbFrame[] = [];
let gdbVariables: GdbVariable[] = [];
let gdbStopLocation: GdbStopLocation | undefined;
let gdbSessionActive = false;
const gdbBreakpointIds = new Map<string, number>();

const miValue = (text: string, key: string): string | undefined => {
  const match = text.match(new RegExp(`\\b${key}=\\"([^\\"]*)\\"`));
  return match?.[1]?.replace(/\\([\\])/g, "$1");
};

const parseCallStack = (text: string): GdbFrame[] => {
  const frames: GdbFrame[] = [];
  for (const match of text.matchAll(/frame=\{([^}]*)\}/g)) {
    const body = match[1];
    const level = Number(miValue(body, "level") ?? 0);
    const functionName = miValue(body, "func") ?? "<unknown>";
    const file = miValue(body, "fullname") ?? miValue(body, "file");
    const line = Number(miValue(body, "line"));
    frames.push({
      level,
      function: functionName,
      file,
      line: Number.isFinite(line) ? line : undefined,
    });
  }
  return frames;
};

const parseVariables = (text: string): GdbVariable[] => {
  const variables: GdbVariable[] = [];
  for (const match of text.matchAll(/(?:name|variable)="([^"]+)"[^\]]*/g)) {
    const name = match[1];
    const value = miValue(match[0], "value") ?? "<unknown>";
    const type = miValue(match[0], "type");
    variables.push({ name, value, type });
  }
  return variables;
};

const parseStopLocation = (text: string): GdbStopLocation | undefined => {
  const frameMatch = text.match(/frame=\{([^}]*)\}/);
  if (!frameMatch) return undefined;
  const body = frameMatch[1];
  const line = Number(miValue(body, "line"));
  return {
    path: miValue(body, "fullname") ?? miValue(body, "file"),
    line: Number.isFinite(line) ? line : undefined,
    function: miValue(body, "func"),
  };
};

const waitForGdb = (milliseconds = 180): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const snapshot = (active = gdbSessionActive): GdbSnapshot => ({
  output: gdbOutput,
  active,
  callStack: gdbCallStack,
  variables: gdbVariables,
  stopLocation: gdbStopLocation,
});

const refreshDebugState = async (): Promise<void> => {
  if (!gdb || gdb.killed) return;
  gdb.stdin.write("-stack-list-frames --thread 1 --frame 0 20\n");
  gdb.stdin.write("-stack-list-variables --thread 1 --frame 0 --all-values\n");
  await waitForGdb(220);
};

export const startGdb = (
  executable: string,
  cwd: string,
  breakpoints: GdbBreakpoint[] = [],
): Promise<GdbSnapshot> =>
  new Promise((resolve, reject) => {
    try {
      const executableStat = statSync(executable);
      if (!executableStat.isFile())
        throw new Error("The GDB target is not a file.");
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error("The GDB executable could not be found."),
      );
      return;
    }
    if (gdb && !gdb.killed) gdb.kill();
    gdbOutput = [];
    gdbCallStack = [];
    gdbVariables = [];
    gdbStopLocation = undefined;
    gdbBreakpointIds.clear();
    gdbSessionActive = true;

    gdb = spawn("gdb", ["--quiet", "--nx", "--interpreter=mi2", executable], {
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
    });

    gdb.stdout.on("data", (data) => {
      const text = String(data);
      const trimmed = text.trim();
      if (trimmed) gdbOutput.push(trimmed);
      gdbCallStack =
        parseCallStack(text).length > 0 ? parseCallStack(text) : gdbCallStack;
      gdbVariables =
        parseVariables(text).length > 0 ? parseVariables(text) : gdbVariables;
      const breakpointMatch = text.match(
        /bkpt=\{number="(\d+)"[^}]*?line="(\d+)"[^}]*?(?:fullname="([^"]*)"|file="([^"]*)")/,
      );
      if (breakpointMatch) {
        const path = breakpointMatch[3] ?? breakpointMatch[4] ?? "";
        gdbBreakpointIds.set(
          `${path}:${breakpointMatch[2]}`,
          Number(breakpointMatch[1]),
        );
      }
      gdbStopLocation = parseStopLocation(text) ?? gdbStopLocation;
      if (/\*stopped,.*reason="exited(?:-normally|-signalled)"/.test(text)) {
        gdbSessionActive = false;
        gdbCallStack = [];
        gdbVariables = [];
        gdbStopLocation = undefined;
      }
    });
    gdb.stderr.on("data", (data) => {
      const trimmed = String(data).trim();
      if (trimmed) gdbOutput.push(trimmed);
    });
    gdb.on("error", reject);
    gdb.on("exit", (code) => {
      gdbOutput.push(`GDB exited (${code ?? "unknown"})`);
      gdbSessionActive = false;
      gdb = undefined;
    });

    gdb.once("spawn", async () => {
      try {
        gdb?.stdin.write("-gdb-set mi-async 1\n");
        gdb?.stdin.write("-gdb-set confirm off\n");
        await waitForGdb(180);
        for (const breakpoint of breakpoints) {
          gdb?.stdin.write(
            `-break-insert ${breakpoint.path}:${breakpoint.line}\n`,
          );
        }
        gdb?.stdin.write("-exec-run\n");
        await waitForGdb(900);
        await refreshDebugState();
        await waitForGdb(300);
        resolve(snapshot(true));
      } catch (error) {
        reject(error);
      }
    });
  });

export const setGdbBreakpoint = async (
  path: string,
  line: number,
  enabled: boolean,
): Promise<GdbSnapshot> => {
  if (!gdb || gdb.killed) return snapshot(false);
  const key = `${path}:${line}`;
  if (enabled) {
    gdb.stdin.write(`-break-insert ${path}:${line}\n`);
  } else {
    const breakpointId = gdbBreakpointIds.get(key);
    if (breakpointId !== undefined)
      gdb.stdin.write(`-break-delete ${breakpointId}\n`);
    gdbBreakpointIds.delete(key);
  }
  await waitForGdb(180);
  return snapshot(true);
};

export const sendGdbCommand = async (command: string): Promise<GdbSnapshot> => {
  if (!gdb || gdb.killed) return snapshot(false);
  gdb.stdin.write(`${command}\n`);
  await waitForGdb(700);
  await refreshDebugState();
  return snapshot(true);
};

export const stopGdb = (): GdbSnapshot => {
  if (gdb && !gdb.killed) gdb.stdin.write("-gdb-exit\n");
  gdb?.kill();
  gdb = undefined;
  gdbOutput = [...gdbOutput, "GDB session stopped"];
  gdbCallStack = [];
  gdbVariables = [];
  gdbStopLocation = undefined;
  gdbBreakpointIds.clear();
  gdbSessionActive = false;
  return snapshot(false);
};

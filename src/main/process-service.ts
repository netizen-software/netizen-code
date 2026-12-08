import { execFile, spawn } from "node:child_process";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import type { GdbSnapshot, GitEntry } from "../shared/ipc-contract";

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

export const startGdb = (
  executable: string,
  cwd: string,
): Promise<GdbSnapshot> =>
  new Promise((resolve, reject) => {
    gdbOutput = [];
    gdb = spawn("gdb", ["--quiet", "--interpreter=mi2", executable], {
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
    });
    gdb.stdout.on("data", (data) => gdbOutput.push(String(data).trim()));
    gdb.stderr.on("data", (data) => gdbOutput.push(String(data).trim()));
    gdb.on("error", reject);
    gdb.once("spawn", () => resolve({ output: gdbOutput, active: true }));
  });

export const sendGdbCommand = async (command: string): Promise<GdbSnapshot> => {
  if (gdb === undefined || gdb.killed)
    return { output: gdbOutput, active: false };
  gdb.stdin.write(`${command}\n`);
  await new Promise((resolve) => setTimeout(resolve, 80));
  return { output: gdbOutput, active: true };
};

export const stopGdb = (): GdbSnapshot => {
  gdb?.kill();
  gdb = undefined;
  gdbOutput = [...gdbOutput, "GDB session stopped"];
  return { output: gdbOutput, active: false };
};

export const IPC_CHANNELS = {
  workspaceTree: "workspace:tree",
  workspaceRoot: "workspace:root",
  openFolder: "workspace:open-folder",
  chooseGdbExecutable: "gdb:choose-executable",
  readFile: "file:read",
  writeFile: "file:write",
  saveFileAs: "file:save-as",
  gitStatus: "git:status",
  gitDiff: "git:diff",
  gdbStart: "gdb:start",
  gdbCommand: "gdb:command",
  gdbSetBreakpoint: "gdb:set-breakpoint",
  gdbStop: "gdb:stop",
  windowClose: "window:close",
} as const;

export type FileResult<T> =
  { ok: true; value: T } | { ok: false; message: string };
export interface FileDocument {
  path: string;
  contents: string;
}
export interface WorkspaceEntry {
  name: string;
  path: string;
  directory: boolean;
}
export interface GitEntry {
  status: string;
  path: string;
}
export interface GdbBreakpoint {
  path: string;
  line: number;
}
export interface GdbFrame {
  level: number;
  function: string;
  file?: string;
  line?: number;
}
export interface GdbVariable {
  name: string;
  value: string;
  type?: string;
}
export interface GdbStopLocation {
  path?: string;
  line?: number;
  function?: string;
}
export interface GdbSnapshot {
  output: string[];
  active: boolean;
  callStack: GdbFrame[];
  variables: GdbVariable[];
  stopLocation?: GdbStopLocation;
}

export interface NetizenCodeApi {
  getWorkspaceRoot: () => Promise<string>;
  chooseGdbExecutable: () => Promise<FileResult<string | null>>;
  openFolder: () => Promise<FileResult<string | null>>;
  getWorkspaceTree: (
    directory?: string,
  ) => Promise<FileResult<WorkspaceEntry[]>>;
  readFile: (path: string) => Promise<FileResult<FileDocument>>;
  writeFile: (path: string, contents: string) => Promise<FileResult<void>>;
  saveFileAs: (
    contents: string,
    defaultPath?: string,
  ) => Promise<FileResult<FileDocument | null>>;
  gitStatus: () => Promise<FileResult<GitEntry[]>>;
  gitDiff: (path?: string) => Promise<FileResult<string>>;
  gdbStart: (
    executable: string,
    cwd?: string,
    breakpoints?: GdbBreakpoint[],
  ) => Promise<FileResult<GdbSnapshot>>;
  gdbCommand: (command: string) => Promise<FileResult<GdbSnapshot>>;
  gdbSetBreakpoint: (
    path: string,
    line: number,
    enabled: boolean,
  ) => Promise<FileResult<GdbSnapshot>>;
  gdbStop: () => Promise<FileResult<GdbSnapshot>>;
}

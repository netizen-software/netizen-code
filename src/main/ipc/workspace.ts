import { dialog, ipcMain } from "electron";
import { isAbsolute, resolve } from "node:path";
import {
  readWorkspaceTree,
  readTextFile,
  writeTextFile,
} from "../file-service";
import {
  getGitDiff,
  getGitStatus,
  sendGdbCommand,
  setGdbBreakpoint,
  startGdb,
  stopGdb,
} from "../process-service";
import { IPC_CHANNELS } from "../../shared/ipc-contract";
import type {
  FileDocument,
  FileResult,
  GdbBreakpoint,
  GdbSnapshot,
  GitEntry,
  WorkspaceEntry,
} from "../../shared/ipc-contract";

export const registerWorkspaceIpc = (
  root: () => string,
  setRoot: (path: string) => void,
): void => {
  const result = <T>(operation: () => Promise<T> | T): Promise<FileResult<T>> =>
    Promise.resolve(operation())
      .then((value): FileResult<T> => ({ ok: true as const, value }))
      .catch((error: unknown): FileResult<T> => ({
        ok: false as const,
        message:
          error instanceof Error ? error.message : "The operation failed.",
      }));

  ipcMain.handle(IPC_CHANNELS.workspaceRoot, () => root());
  ipcMain.handle(IPC_CHANNELS.chooseGdbExecutable, async () => {
    const chosen = await dialog.showOpenDialog({
      title: "Choose GDB Executable",
      defaultPath: root(),
      properties: ["openFile"],
    });
    if (chosen.canceled || chosen.filePaths[0] === undefined)
      return { ok: true as const, value: null };
    return { ok: true as const, value: chosen.filePaths[0] };
  });
  ipcMain.handle(IPC_CHANNELS.openFolder, async () => {
    const chosen = await dialog.showOpenDialog({
      title: "Open Folder",
      properties: ["openDirectory"],
    });
    if (chosen.canceled || chosen.filePaths[0] === undefined)
      return { ok: true as const, value: null };
    setRoot(chosen.filePaths[0]);
    return { ok: true as const, value: chosen.filePaths[0] };
  });
  ipcMain.handle(
    IPC_CHANNELS.workspaceTree,
    (_event, directory?: string): Promise<FileResult<WorkspaceEntry[]>> =>
      result(() => readWorkspaceTree(root(), directory)),
  );
  ipcMain.handle(
    IPC_CHANNELS.readFile,
    (_event, path: string): Promise<FileResult<FileDocument>> =>
      result(() => readTextFile(resolve(root(), path))),
  );
  ipcMain.handle(
    IPC_CHANNELS.writeFile,
    (_event, path: string, contents: string): Promise<FileResult<void>> =>
      result(() =>
        writeTextFile(
          isAbsolute(path) ? path : resolve(root(), path),
          contents,
        ),
      ),
  );
  ipcMain.handle(
    IPC_CHANNELS.saveFileAs,
    async (
      _event,
      contents: string,
      defaultPath?: string,
    ): Promise<FileResult<FileDocument | null>> =>
      result(async () => {
        const chosen = await dialog.showSaveDialog({
          title: "Save File As",
          defaultPath,
        });
        if (chosen.canceled || chosen.filePath === undefined) return null;
        await writeTextFile(chosen.filePath, contents);
        return { path: chosen.filePath, contents };
      }),
  );
  ipcMain.handle(IPC_CHANNELS.gitStatus, (): Promise<FileResult<GitEntry[]>> =>
    result(() => getGitStatus(root())),
  );
  ipcMain.handle(
    IPC_CHANNELS.gitDiff,
    (_event, path?: string): Promise<FileResult<string>> =>
      result(() => getGitDiff(root(), path)),
  );
  ipcMain.handle(
    IPC_CHANNELS.gdbStart,
    (
      _event,
      executable: string,
      cwd?: string,
      breakpoints?: GdbBreakpoint[],
    ): Promise<FileResult<GdbSnapshot>> =>
      result(() =>
        startGdb(
          resolve(root(), executable),
          cwd === undefined ? root() : resolve(root(), cwd),
          breakpoints,
        ),
      ),
  );
  ipcMain.handle(
    IPC_CHANNELS.gdbCommand,
    (_event, command: string): Promise<FileResult<GdbSnapshot>> =>
      result(() => sendGdbCommand(command)),
  );
  ipcMain.handle(
    IPC_CHANNELS.gdbSetBreakpoint,
    (
      _event,
      path: string,
      line: number,
      enabled: boolean,
    ): Promise<FileResult<GdbSnapshot>> =>
      result(() => setGdbBreakpoint(resolve(root(), path), line, enabled)),
  );
  ipcMain.handle(IPC_CHANNELS.gdbStop, (): Promise<FileResult<GdbSnapshot>> =>
    result(() => stopGdb()),
  );
};

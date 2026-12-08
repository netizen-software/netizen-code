import { contextBridge, ipcRenderer } from "electron";
import { IPC_CHANNELS } from "../shared/ipc-contract";
import type { NetizenCodeApi } from "../shared/ipc-contract";

const api: NetizenCodeApi = {
  getWorkspaceRoot: () => ipcRenderer.invoke(IPC_CHANNELS.workspaceRoot),
  openFolder: () => ipcRenderer.invoke(IPC_CHANNELS.openFolder),
  getWorkspaceTree: (directory) =>
    ipcRenderer.invoke(IPC_CHANNELS.workspaceTree, directory),
  readFile: (path) => ipcRenderer.invoke(IPC_CHANNELS.readFile, path),
  writeFile: (path, contents) =>
    ipcRenderer.invoke(IPC_CHANNELS.writeFile, path, contents),
  saveFileAs: (contents, defaultPath) =>
    ipcRenderer.invoke(IPC_CHANNELS.saveFileAs, contents, defaultPath),
  gitStatus: () => ipcRenderer.invoke(IPC_CHANNELS.gitStatus),
  gitDiff: (path) => ipcRenderer.invoke(IPC_CHANNELS.gitDiff, path),
};

contextBridge.exposeInMainWorld("netizenCode", api);

import { app, BrowserWindow, Menu } from "electron";
import { resolve } from "node:path";
import { registerWorkspaceIpc } from "./ipc/workspace";
import { createMainWindow } from "./window";

let workspaceRoot = resolve(process.cwd());
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  registerWorkspaceIpc(
    () => workspaceRoot,
    (path) => {
      workspaceRoot = path;
    },
  );
  createMainWindow();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
});

app.on("window-all-closed", () => app.quit());

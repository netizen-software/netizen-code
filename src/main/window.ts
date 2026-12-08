import { join } from "node:path";
import { BrowserWindow, nativeTheme } from "electron";

export const createMainWindow = (): BrowserWindow => {
  nativeTheme.themeSource = "dark";
  const window = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 840,
    minHeight: 560,
    backgroundColor: "#202124",
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (process.env.ELECTRON_RENDERER_URL !== undefined)
    window.loadURL(process.env.ELECTRON_RENDERER_URL);
  else window.loadFile(join(__dirname, "../renderer/index.html"));
  return window;
};

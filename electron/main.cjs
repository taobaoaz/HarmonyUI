// HarmonyUI Windows 桌面外壳（Electron）
// 运行：npm install 后 npm start；打包：npm run dist:win
const { app, BrowserWindow, nativeTheme } = require("electron");
const path = require("path");

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: "HarmonyUI",
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0d0d0f" : "#f1f3f5",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, "..", "index.html"));
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

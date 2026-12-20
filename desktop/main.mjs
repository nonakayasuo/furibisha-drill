// 振り飛車ドリルの PC アプリ（Electron）。画面は app/ の <furibisha-drill> をそのまま使う。
// 「ShogiHome で開く」で、いまの局面までの手順を CSA にして一時フォルダに書き、ShogiHome をその手数で起動する。
// ShogiHome: https://github.com/sunfish-shogi/shogihome （MIT）。起動時引数は「棋譜ファイル -n 手数」
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, shell } from "electron";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.join(here, "app");
const RELEASES = "https://github.com/sunfish-shogi/shogihome/releases";
const KEEP_FILES = 30;

// 画面は app://drill/ から読む。オリジンが決まるので localStorage（学習の記録）が残る
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// ---------- 設定（ShogiHome の場所） ----------
const settingsFile = () => path.join(app.getPath("userData"), "settings.json");
async function loadSettings() {
  try {
    return JSON.parse(await readFile(settingsFile(), "utf8"));
  } catch {
    return {};
  }
}
const saveSettings = async (s) => writeFile(settingsFile(), JSON.stringify(s, null, 2));

/** よくある置き場所 */
function defaultShogiHome() {
  const candidates =
    process.platform === "darwin"
      ? ["/Applications/ShogiHome.app", path.join(os.homedir(), "Applications/ShogiHome.app")]
      : process.platform === "win32"
        ? [path.join(process.env.LOCALAPPDATA ?? "", "Programs/electron-shogi/ShogiHome.exe")]
        : [];
  return candidates.find((p) => existsSync(p));
}

async function shogiHomePath() {
  const s = await loadSettings();
  if (s.shogiHome && existsSync(s.shogiHome)) return s.shogiHome;
  return defaultShogiHome();
}

async function chooseShogiHome(win) {
  const r = await dialog.showOpenDialog(win, {
    title: "ShogiHome の場所を選ぶ",
    defaultPath: process.platform === "darwin" ? "/Applications" : undefined,
    properties: process.platform === "darwin" ? ["openFile", "treatPackageAsDirectory"] : ["openFile"],
    filters: process.platform === "darwin" ? [{ name: "アプリ", extensions: ["app"] }] : undefined,
  });
  if (r.canceled || !r.filePaths[0]) return null;
  let p = r.filePaths[0];
  // .app の中を選んだときは .app にそろえる
  if (process.platform === "darwin") p = p.replace(/(\.app)\/.*$/, "$1");
  await saveSettings({ ...(await loadSettings()), shogiHome: p });
  return p;
}

async function askForShogiHome(win) {
  const { response } = await dialog.showMessageBox(win, {
    type: "info",
    message: "ShogiHome が見つかりません",
    detail: "ShogiHome を入れてから、もう一度押してください。入れてあるなら、場所を選んでください。",
    buttons: ["ダウンロードのページを開く", "場所を選ぶ…", "やめる"],
    defaultId: 0,
    cancelId: 2,
  });
  if (response === 0) await shell.openExternal(RELEASES);
  if (response === 1) return chooseShogiHome(win);
  return null;
}

// ---------- ShogiHome で開く ----------
const positionsDir = () => path.join(app.getPath("temp"), "furibisha-drill");

/** 古いファイルを消して、新しい KEEP_FILES 個だけ残す */
async function prune(dir) {
  const names = (await readdir(dir)).filter((n) => n.endsWith(".csa"));
  const withTime = await Promise.all(names.map(async (n) => ({ n, t: (await stat(path.join(dir, n))).mtimeMs })));
  withTime.sort((a, b) => b.t - a.t);
  await Promise.all(withTime.slice(KEEP_FILES).map(({ n }) => rm(path.join(dir, n), { force: true })));
}

function launch(exe, args) {
  // macOS では ShogiHome 自身と同じく open -n で新しく起動する（起動中でも手数を渡せる）
  const [cmd, argv] = process.platform === "darwin" ? ["open", ["-n", exe, "--args", ...args]] : [exe, args];
  const child = spawn(cmd, argv, { detached: true, stdio: "ignore" });
  child.on("error", (e) => dialog.showErrorBox("ShogiHome を起動できませんでした", String(e)));
  child.unref();
}

ipcMain.handle("open-in-shogihome", async (e, req) => {
  if (typeof req?.csa !== "string" || !Number.isInteger(req?.ply) || req.ply < 0 || req.csa.length > 200_000) throw new Error("bad request");
  const win = BrowserWindow.fromWebContents(e.sender);
  const exe = (await shogiHomePath()) ?? (await askForShogiHome(win));
  if (!exe) return false;
  const dir = positionsDir();
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}.csa`);
  await writeFile(file, req.csa, "utf8");
  launch(exe, [file, "-n", String(req.ply)]);
  prune(dir).catch(() => {});
  return true;
});

// ---------- 窓とメニュー ----------
function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 900,
    minWidth: 420,
    title: "振り飛車ドリル",
    backgroundColor: "#faf8f3",
    webPreferences: { preload: path.join(here, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // 外のページはブラウザで開き、アプリの中では app:// だけを表示する
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (ev, url) => {
    if (url.startsWith("app://drill/")) return;
    ev.preventDefault();
    if (/^https?:/.test(url)) shell.openExternal(url);
  });
  win.loadURL(`app://drill/index.html?lang=${encodeURIComponent(app.getLocale().slice(0, 2))}`);
  return win;
}

function buildMenu() {
  const mac = process.platform === "darwin";
  const focused = () => BrowserWindow.getFocusedWindow() ?? undefined;
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(mac ? [{ role: "appMenu" }] : []),
      { role: "fileMenu" },
      { role: "editMenu" },
      { role: "viewMenu" },
      {
        label: "ShogiHome",
        submenu: [
          {
            label: "ShogiHome の場所を選ぶ…",
            click: async () => {
              const p = await chooseShogiHome(focused());
              if (p) dialog.showMessageBox(focused(), { message: "ShogiHome の場所を覚えました", detail: p });
            },
          },
          { label: "ShogiHome のダウンロードのページ", click: () => shell.openExternal(RELEASES) },
          { label: "書き出した局面のフォルダを開く", click: async () => { await mkdir(positionsDir(), { recursive: true }); shell.openPath(positionsDir()); } },
        ],
      },
      { role: "windowMenu" },
      {
        role: "help",
        submenu: [
          { label: "振り飛車ドリル（GitHub）", click: () => shell.openExternal("https://github.com/nonakayasuo/furibisha-drill") },
          { label: "ShogiHome（GitHub）", click: () => shell.openExternal("https://github.com/sunfish-shogi/shogihome") },
        ],
      },
    ]),
  );
}

app.whenReady().then(() => {
  protocol.handle("app", (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(APP_DIR, decodeURIComponent(pathname)));
    if (!file.startsWith(APP_DIR + path.sep)) return new Response("not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  buildMenu();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

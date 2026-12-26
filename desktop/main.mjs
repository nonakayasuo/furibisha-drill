// 駒音の PC アプリ（Electron）。画面は app/ の <komaoto-drill> をそのまま使う。
// 「ShogiHome で開く」で、いまの局面までの手順を CSA にして一時フォルダに書き、ShogiHome をその手数で起動する。
// ShogiHome: https://github.com/sunfish-shogi/shogihome （MIT）。起動時引数は「棋譜ファイル -n 手数」
// 「自由に指す」で解説のデータにない局面は、USI エンジンで読む。エンジンは ShogiHome に登録したもの（usi_engine.json の先頭）か、
// メニュー「エンジン」で選んだもの
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, shell } from "electron";
import { spawn } from "node:child_process";
import readline from "node:readline";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.join(here, "app");
const RELEASES = "https://github.com/sunfish-shogi/shogihome/releases";
const KEEP_FILES = 30;

// 前の名前（Furibisha Drill、v0.9.0 まで）の学習の記録と設定を引き継ぐ。画面を作る前に写し、前のフォルダは消さない
const oldData = path.join(app.getPath("appData"), "Furibisha Drill");
const newData = app.getPath("userData");
if (existsSync(oldData) && !existsSync(path.join(newData, "Local Storage"))) {
  try {
    mkdirSync(newData, { recursive: true });
    for (const n of ["Local Storage", "settings.json"]) {
      if (existsSync(path.join(oldData, n))) cpSync(path.join(oldData, n), path.join(newData, n), { recursive: true });
    }
  } catch (e) {
    console.error("前の記録を引き継げませんでした", e);
  }
}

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
const positionsDir = () => path.join(app.getPath("temp"), "komaoto");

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

// ---------- エンジン（自由に指す の評価値） ----------
/** 1 局面に読ませるノード数。M1 Pro・8 スレッドで 0.3 秒ほど */
const ENGINE_NODES = 1_000_000;
const ENGINE_MULTIPV = 3;
const MOVE_RE = /^(?:[1-9]{4}\+?|[PLNSGBR]\*[1-9]{2})$/;
const R = "abcdefghi";
/** 短い形（7776 / 2324+ / B*33）⇄ USI（7g7f / 2c2d+ / B*3c） */
const toUsi = (s) => (s[1] === "*" ? `${s[0]}*${s[2]}${R[+s[3] - 1]}` : `${s[0]}${R[+s[1] - 1]}${s[2]}${R[+s[3] - 1]}${s.endsWith("+") ? "+" : ""}`);
const fromUsi = (u) => (u[1] === "*" ? `${u[0]}*${u[2]}${R.indexOf(u[3]) + 1}` : `${u[0]}${R.indexOf(u[1]) + 1}${u[2]}${R.indexOf(u[3]) + 1}${u.endsWith("+") ? "+" : ""}`);

/** ShogiHome に登録したエンジン（先頭の、実行ファイルがあるもの）。オプションは ShogiHome で設定した値 */
async function shogiHomeEngine() {
  try {
    const d = JSON.parse(await readFile(path.join(app.getPath("appData"), "electron-shogi", "usi_engine.json"), "utf8"));
    const list = Array.isArray(d.engines) ? d.engines : Object.values(d.engines ?? {});
    const e = list.find((x) => typeof x?.path === "string" && existsSync(x.path));
    if (!e) return null;
    const options = {};
    for (const [k, o] of Object.entries(e.options ?? {})) if (o && o.type !== "button" && o.value !== undefined && o.value !== null) options[k] = String(o.value);
    return { name: e.name || path.basename(e.path), path: e.path, options };
  } catch {
    return null;
  }
}

/** 使うエンジン: メニューで選んだもの → ShogiHome に登録したもの */
async function engineConfig() {
  const s = await loadSettings();
  if (s.engine?.path && existsSync(s.engine.path)) return { name: path.basename(s.engine.path), path: s.engine.path, options: {} };
  return shogiHomeEngine();
}

class Engine {
  constructor(conf) {
    this.conf = conf;
    this.waiter = null;
    this.queue = Promise.resolve();
  }
  #send(s) {
    this.proc.stdin.write(s + "\n");
  }
  /** pred に合う行が来るまで待つ。sink にはすべての行を渡す */
  #until(pred, sink, ms = 60_000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiter = null;
        reject(new Error("エンジンが応答しません"));
      }, ms);
      this.waiter = { pred, sink, resolve: (l) => (clearTimeout(timer), resolve(l)), reject: (e) => (clearTimeout(timer), reject(e)) };
    });
  }
  async start() {
    const { path: exe, options } = this.conf;
    this.proc = spawn(exe, [], { cwd: path.dirname(exe), stdio: ["pipe", "pipe", "ignore"] });
    this.proc.on("error", (e) => this.waiter?.reject(e));
    this.proc.on("exit", () => {
      this.dead = true;
      this.waiter?.reject(new Error("エンジンが終了しました"));
    });
    readline.createInterface({ input: this.proc.stdout }).on("line", (raw) => {
      const l = raw.trim();
      const w = this.waiter;
      if (!w) return;
      w.sink?.(l);
      if (w.pred(l)) {
        this.waiter = null;
        w.resolve(l);
      }
    });
    const declared = new Set();
    this.#send("usi");
    await this.#until((l) => l === "usiok", (l) => {
      const m = l.match(/^option name (\S+)/);
      if (m) declared.add(m[1]);
    });
    // ShogiHome の設定のうち、読みに関係ないものも含めてそのまま渡し、候補の数・定跡・先読みだけ変える
    const opts = { ...options, MultiPV: String(ENGINE_MULTIPV), USI_Ponder: "false", BookFile: "no_book", USI_OwnBook: "false" };
    for (const [k, v] of Object.entries(opts)) if (declared.has(k)) this.#send(`setoption name ${k} value ${v}`);
    this.#send("isready");
    await this.#until((l) => l === "readyok", null, 120_000);
  }
  /** 初手からの手順（短い形）の局面を読む。候補手は [手, 手番の側から見た評価値, 読み筋] */
  analyse(moves) {
    const run = async () => {
      const pv = new Map();
      this.#send("usinewgame");
      this.#send(`position startpos${moves.length ? ` moves ${moves.map(toUsi).join(" ")}` : ""}`);
      this.#send(`go nodes ${ENGINE_NODES}`);
      const last = await this.#until((l) => l.startsWith("bestmove"), (l) => {
        if (!l.startsWith("info") || !l.includes(" pv ") || /lowerbound|upperbound/.test(l)) return;
        const sm = l.match(/score (cp|mate) ([+-]?\d+|[+-])/), mp = l.match(/multipv (\d+)/), mv = l.match(/ pv (.+)$/);
        if (!sm || !mv) return;
        const score = sm[1] === "mate" ? (sm[2].startsWith("-") ? -30000 : 30000) : +sm[2];
        const line = mv[1].trim().split(/\s+/).map(fromUsi);
        pv.set(+(mp?.[1] ?? 1), [line[0], score, line.slice(1, 16).join(" ")]);
      });
      // 詰んでいる局面（bestmove resign / win）は候補なし
      if (/bestmove (resign|win)/.test(last)) return [];
      return [...pv.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    };
    const p = this.queue.then(run);
    this.queue = p.catch(() => {});
    return p;
  }
  quit() {
    try {
      this.#send("quit");
    } catch {}
    setTimeout(() => this.proc?.kill(), 1000);
  }
}

let engine = null; // Promise<Engine | null>
function getEngine() {
  engine ??= (async () => {
    const conf = await engineConfig();
    if (!conf) return null;
    const e = new Engine(conf);
    await e.start();
    return e;
  })().catch((err) => {
    engine = null;
    throw err;
  });
  return engine;
}
async function resetEngine() {
  const e = await engine?.catch(() => null);
  e?.quit();
  engine = null;
}

ipcMain.handle("engine-analyse", async (_e, req) => {
  const moves = req?.moves;
  if (!Array.isArray(moves) || moves.length > 600 || !moves.every((m) => typeof m === "string" && MOVE_RE.test(m))) throw new Error("bad request");
  let e = await getEngine();
  if (!e) return null;
  if (e.dead) {
    engine = null;
    e = await getEngine();
    if (!e) return null;
  }
  return { engine: e.conf.name, candidates: await e.analyse(moves) };
});

async function chooseEngine(win) {
  const r = await dialog.showOpenDialog(win, { title: "USI エンジンの実行ファイルを選ぶ", properties: ["openFile"] });
  if (r.canceled || !r.filePaths[0]) return null;
  await saveSettings({ ...(await loadSettings()), engine: { path: r.filePaths[0] } });
  await resetEngine();
  return r.filePaths[0];
}

// ---------- 窓とメニュー ----------
function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 900,
    minWidth: 420,
    title: "駒音",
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
      {
        label: "エンジン",
        submenu: [
          {
            label: "使っているエンジンを見る",
            click: async () => {
              const c = await engineConfig();
              dialog.showMessageBox(focused(), c
                ? { message: `「自由に指す」の評価値は ${c.name} で読みます`, detail: c.path }
                : { message: "エンジンが見つかりません", detail: "ShogiHome にエンジンを登録するか、「エンジンを選ぶ…」で実行ファイルを選んでください。解説のデータにある局面は、エンジンがなくても評価値が出ます。" });
            },
          },
          { label: "エンジンを選ぶ…", click: () => chooseEngine(focused()) },
          {
            label: "ShogiHome に登録したエンジンを使う",
            click: async () => {
              const s = await loadSettings();
              delete s.engine;
              await saveSettings(s);
              await resetEngine();
            },
          },
        ],
      },
      { role: "windowMenu" },
      {
        role: "help",
        submenu: [
          { label: "駒音（GitHub）", click: () => shell.openExternal("https://github.com/nonakayasuo/komaoto") },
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

app.on("before-quit", () => void resetEngine());

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

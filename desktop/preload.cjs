// 画面（app/index.html）に渡すのは「ShogiHome で開く」と「エンジンで読む」だけ
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  /** @param {{ csa: string; ply: number; title: string }} req */
  openInShogiHome: (req) => ipcRenderer.invoke("open-in-shogihome", { csa: req.csa, ply: req.ply, title: req.title }),
  /** @param {string[]} moves 初手からの手順（短い形）。エンジンがなければ null */
  analyse: (moves) => ipcRenderer.invoke("engine-analyse", { moves: [...moves] }),
});

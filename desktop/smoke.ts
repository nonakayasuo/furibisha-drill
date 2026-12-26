// 組み立てた Mac アプリを空のデータで起動し、ホームの画面と定跡が出ることを確かめる: bun smoke.ts
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = process.arch === "arm64" ? "mac-arm64" : "mac";
const exe = path.join(import.meta.dir, "release", dir, "Komaoto.app", "Contents", "MacOS", "Komaoto");
const PORT = 19333;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "komaoto-smoke-"));
const app = spawn(exe, [`--user-data-dir=${tmp}`, `--remote-debugging-port=${PORT}`], { stdio: "ignore" });

async function evaluate(url: string, expression: string): Promise<unknown> {
  const ws = new WebSocket(url);
  try {
    return await new Promise((resolve, reject) => {
      setTimeout(() => reject(new Error("timeout")), 5000);
      ws.onerror = () => reject(new Error("websocket"));
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true } }));
      ws.onmessage = (e) => resolve(JSON.parse(String(e.data)).result?.result?.value);
    });
  } finally {
    ws.close();
  }
}

let places = 0;
try {
  for (let i = 0; i < 60 && places === 0; i++) {
    await Bun.sleep(500);
    try {
      const pages = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()) as { url: string; webSocketDebuggerUrl: string }[];
      const page = pages.find((p) => p.url.startsWith("app://drill/"));
      if (page) places = Number(await evaluate(page.webSocketDebuggerUrl, 'document.querySelectorAll("komaoto-drill .fd-home .fd-place").length')) || 0;
    } catch { /* まだ起動していない */ }
  }
} finally {
  app.kill();
  await Bun.sleep(1000);
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
}
console.log(places > 0 ? `OK  ホームの画面が出る（地図の土地 ${places}）` : "NG  ホームの画面が出ない");
process.exit(places > 0 ? 0 : 1);

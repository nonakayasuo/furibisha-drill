// デモのページ（dist/）を作る。dist/furibisha-drill.js は <script type="module"> でそのまま読める 1 ファイル
import { cp, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
const r = await Bun.build({ entrypoints: ["src/define.ts"], outdir: "dist", naming: "furibisha-drill.js", minify: true, target: "browser" });
if (!r.success) {
  for (const l of r.logs) console.error(l);
  process.exit(1);
}
await cp("demo/index.html", "dist/index.html");
console.log(`dist/furibisha-drill.js ${(r.outputs[0]!.size / 1024).toFixed(1)} KB`);

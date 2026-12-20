// 定跡セットの「流れと解説」のデータを、USI エンジン（やねうら王＋水匠 など）で作る。
//   bun scripts/study.ts --engine /path/to/engine [--eval-dir /path/to/eval] [--option FV_SCALE=24] [--set nakabisha] [--line id,id]
//     [--nodes 2000000] [--threads 8] [--multipv 3]
// 1. 手順の最後の手から、エンジンの最善手で中盤の終わりまで伸ばす（16 手は必ず伸ばし、そのあとは 64 手目か、
//    評価値の差が 1500 を超えたところで止める）
// 2. 手順と伸ばした手のすべての局面で、候補手（MultiPV）と評価値・読み筋を記録する。振り飛車側の手番では、
//    候補に入らなかった「駒を取る手」と、手順の手も読ませて、別の手を選んだときどうなるかを出せるようにする
// 書き出し先は src/sets/<セットの ID>-study.ts。すでにあれば、読んだ局面はそのまま使う（途中で止めてもやり直せる）
import { parseArgs } from "node:util";
import { existsSync } from "node:fs";
import { builtinSets } from "../src/sets";
import { replay } from "../src/drill";
import { legalMoves, fileOf, rankOf, type Move } from "../src/shogi";
import { posKey, type Study, type StudyCandidate } from "../src/study-data";
import { startEngine } from "./usi";

const { values } = parseArgs({
  options: {
    engine: { type: "string" }, "eval-dir": { type: "string" }, set: { type: "string" }, line: { type: "string" },
    option: { type: "string", multiple: true }, nodes: { type: "string", default: "2000000" }, threads: { type: "string", default: "4" },
    multipv: { type: "string", default: "3" }, "max-ply": { type: "string", default: "64" }, "min-cont": { type: "string", default: "16" },
    "stop-score": { type: "string", default: "1500" }, name: { type: "string", default: "YaneuraOu + Suisho5" },
  },
});
if (!values.engine) {
  console.error("--engine にエンジンのパスを指定してください");
  process.exit(1);
}
const MAX_PLY = +values["max-ply"]!, MIN_CONT = +values["min-cont"]!, STOP = +values["stop-score"]!, PV_LEN = 8, EXTRA = 3;
const VALUE = [0, 1, 3, 4, 5, 6, 8, 10, 0, 7, 6, 6, 6, 0, 10, 12];

const eng = await startEngine({ engine: values.engine, evalDir: values["eval-dir"], threads: values.threads!, multipv: values.multipv!, options: values.option });
const compact = (m: Move) => {
  const to = `${fileOf(m.to)}${rankOf(m.to)}`;
  if (m.from < 0) return `${"?PLNSGBR"[m.piece]}*${to}`;
  return `${fileOf(m.from)}${rankOf(m.from)}${to}${m.promote ? "+" : ""}`;
};
const cand = (c: { move: string; score: number; pv: string[] }): StudyCandidate => [c.move, c.score, c.pv.slice(0, PV_LEN - 1).join(" ")];

for (const set of builtinSets.filter((s) => !values.set || s.id === values.set)) {
  const out = `${import.meta.dir}/../src/sets/${set.id}-study.ts`;
  const study: Study = existsSync(out) ? (await import(out)).default : { engine: values.name!, nodes: +values.nodes!, cont: {}, pos: {} };
  study.engine = values.name!;
  study.nodes = +values.nodes!;
  const save = async () => {
    const body = JSON.stringify(study);
    await Bun.write(
      out,
      `// scripts/study.ts が作る（手で直さない）。${set.id} セットの手順を伸ばした手と、局面ごとの候補手\n` +
        `import type { Study } from "../study-data";\n\nconst study: Study = ${body};\nexport default study;\n`,
    );
  };

  /** 局面を読み、手順の手・駒を取る手も候補に入れて記録する */
  const analyse = async (moves: string[], mine: boolean, played?: string) => {
    const pos = replay(moves).positions.at(-1)!;
    const key = posKey(pos);
    let list = study.pos[key];
    if (!list) {
      const top = await eng.analyse(moves, values.nodes!);
      list = top.map(cand);
      const want: string[] = [];
      if (played && !list.some((c) => c[0] === played)) want.push(played);
      if (mine) {
        const caps = legalMoves(pos)
          .filter((m) => m.capture)
          .sort((a, b) => VALUE[b.capture & 15]! - VALUE[a.capture & 15]!)
          .map(compact)
          .filter((m) => !list!.some((c) => c[0] === m) && !want.includes(m));
        want.push(...caps.slice(0, EXTRA));
      }
      for (const m of want) {
        const r = (await eng.analyse(moves, String(Math.round(+values.nodes! / 2)), [m]))[0];
        if (r && r.move === m) list.push(cand(r));
      }
      list.sort((a, b) => b[1] - a[1]);
      study.pos[key] = list;
    }
    return list;
  };

  const onlyLines = values.line?.split(",");
  for (const l of set.lines.filter((x) => !onlyLines || onlyLines.includes(x.id))) {
    const moves = l.moves.map((m) => m.split("|")[0]!);
    const t0 = Date.now();
    for (let i = 0; i < moves.length; i++) await analyse(moves.slice(0, i), i % 2 === l.side, moves[i]);
    // 伸ばす
    const cont: string[] = [];
    for (;;) {
      const all = [...moves, ...cont];
      const list = await analyse(all, all.length % 2 === l.side);
      const best = list[0];
      if (!best || Math.abs(best[1]) >= 30000) break;
      if (cont.length >= MIN_CONT && (all.length >= MAX_PLY || Math.abs(best[1]) >= STOP)) break;
      if (all.length >= MAX_PLY + MIN_CONT) break;
      cont.push(best[0]);
    }
    study.cont[l.id] = cont;
    await save();
    const last = study.pos[posKey(replay([...moves, ...cont]).positions.at(-1)!)]?.[0];
    console.log(`${set.id}/${l.id}: ${moves.length} + ${cont.length} 手（最後の評価値 ${last?.[1]}）${Math.round((Date.now() - t0) / 1000)} 秒`);
  }
}
eng.quit();
process.exit(0);

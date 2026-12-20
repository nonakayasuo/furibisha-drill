// 定跡セットの振り飛車側の手を、USI エンジン（やねうら王＋水匠 など）で初手から確かめる。
//   bun scripts/engine-check.ts --engine /path/to/engine [--eval-dir /path/to/eval] [--option FV_SCALE=24] [--set nakabisha] [--line id,id] [--nodes 6000000] [--threads 8]
// 水匠5 を やねうら王 で使うときは --option FV_SCALE=24 を付ける（評価値の目盛りがそろう）
// 手ごとに、エンジンの第 1 候補との評価値の差を出す。差が 40 を超える手には [−差 最善…] を付ける。
// 作戦の手（振り飛車を選ぶための手）は少し評価値が下がってもよい。それ以外の手と枝の先の答えの目安は src/sets/*.ts の先頭に書く
import { parseArgs } from "node:util";
import { builtinSets } from "../src/sets";
import { replay, toMove } from "../src/drill";
import { notation } from "../src/shogi";
import { startEngine } from "./usi";

const { values } = parseArgs({
  options: {
    engine: { type: "string" }, "eval-dir": { type: "string" }, set: { type: "string" }, line: { type: "string" },
    option: { type: "string", multiple: true }, nodes: { type: "string", default: "6000000" }, threads: { type: "string", default: "4" }, multipv: { type: "string", default: "5" },
  },
});
if (!values.engine) {
  console.error("--engine にエンジンのパスを指定してください");
  process.exit(1);
}

const eng = await startEngine({ engine: values.engine, evalDir: values["eval-dir"], threads: values.threads!, multipv: values.multipv!, options: values.option });
/** 局面（初手からの手順）を読み、候補手と評価値を返す。searchmoves で 1 手だけ読ませることもできる */
const analyse = (moves: string[], only?: string) => eng.analyse(moves, values.nodes!, only ? [only] : []);

const jp = (moves: string[], m: string) => {
  const pos = replay(moves).positions.at(-1)!;
  return notation(pos.side, toMove(pos, m), -1);
};
const key = (moves: string[]) => {
  const pos = replay(moves).positions.at(-1)!;
  return `${pos.board.join(",")}|${pos.hands[0].join(",")}|${pos.hands[1].join(",")}|${pos.side}`;
};

const cache = new Map<string, { d: number; best: string; me: string }>();
const onlyLines = values.line?.split(",");
for (const set of builtinSets.filter((s) => !values.set || s.id === values.set)) {
  for (const l of set.lines.filter((x) => !onlyLines || onlyLines.includes(x.id))) {
    const moves = l.moves.map((m) => m.split("|")[0]!);
    const out: string[] = [];
    for (let i = l.side; i < moves.length; i += 2) {
      const before = moves.slice(0, i);
      const k = key(before);
      if (!cache.has(k)) {
        const top = await analyse(before);
        const hit = top.find((x) => x.move === moves[i]);
        const score = hit ? hit.score : (await analyse(before, moves[i]!))[0]!.score;
        cache.set(k, { d: top[0]!.score - score, best: jp(before, top[0]!.move), me: jp(before, moves[i]!) });
      }
      const c = cache.get(k)!;
      out.push(`${i + 1}${c.me}${c.d > 40 ? `[−${c.d} 最善${c.best}]` : ""}`);
    }
    console.log(`## ${set.id}/${l.id}: ${out.join(" ")}`);
  }
}
eng.quit();

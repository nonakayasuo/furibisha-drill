// 定跡セットの振り飛車側の手を、USI エンジン（やねうら王＋水匠 など）で初手から確かめる。
//   bun scripts/engine-check.ts --engine /path/to/engine [--eval-dir /path/to/eval] [--option FV_SCALE=24] [--set nakabisha] [--line id,id] [--nodes 6000000] [--threads 8]
// 水匠5 を やねうら王 で使うときは --option FV_SCALE=24 を付ける（評価値の目盛りがそろう）
// 手ごとに、エンジンの第 1 候補との評価値の差を出す。差が 40 を超える手には [−差 最善…] を付ける。
// 作戦の手（振り飛車を選ぶための手）は少し評価値が下がってもよい。それ以外の手と枝の先の答えの目安は src/sets/*.ts の先頭に書く
import { parseArgs } from "node:util";
import { builtinSets } from "../src/sets";
import { replay, toMove } from "../src/drill";
import { notation } from "../src/shogi";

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

const R = "abcdefghi";
const toUsi = (s: string) => (s[1] === "*" ? `${s[0]}*${s[2]}${R[+s[3]! - 1]}` : `${s[0]}${R[+s[1]! - 1]}${s[2]}${R[+s[3]! - 1]}${s.endsWith("+") ? "+" : ""}`);
const fromUsi = (u: string) => (u[1] === "*" ? `${u[0]}*${u[2]}${R.indexOf(u[3]!) + 1}` : `${u[0]}${R.indexOf(u[1]!) + 1}${u[2]}${R.indexOf(u[3]!) + 1}${u.endsWith("+") ? "+" : ""}`);

const p = Bun.spawn([values.engine], { stdin: "pipe", stdout: "pipe", cwd: values["eval-dir"] });
const dec = new TextDecoder();
const reader = p.stdout.getReader();
let buf = "";
const send = (s: string) => { p.stdin.write(s + "\n"); p.stdin.flush(); };
async function until(pred: (l: string) => boolean, sink?: (l: string) => void) {
  for (;;) {
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const l = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      sink?.(l);
      if (pred(l)) return l;
    }
    const { value, done } = await reader.read();
    if (done) throw new Error("エンジンが終了しました");
    buf += dec.decode(value);
  }
}

send("usi");
await until((l) => l === "usiok");
const opts: [string, string][] = [["Threads", values.threads!], ["MultiPV", values.multipv!], ["USI_OwnBook", "false"]];
if (values["eval-dir"]) opts.push(["EvalDir", values["eval-dir"]]);
for (const o of values.option ?? []) {
  const [k, ...v] = o.split("=");
  opts.push([k!, v.join("=")]);
}
for (const [k, v] of opts) send(`setoption name ${k} value ${v}`);
send("isready");
await until((l) => l === "readyok");

/** 局面（初手からの手順）を読み、候補手と評価値を返す。searchmoves で 1 手だけ読ませることもできる */
async function analyse(moves: string[], extra = "") {
  send("usinewgame");
  send(`position startpos${moves.length ? ` moves ${moves.map(toUsi).join(" ")}` : ""}`);
  const pv = new Map<number, { score: number; move: string }>();
  send(`go nodes ${values.nodes}${extra}`);
  await until((l) => l.startsWith("bestmove"), (l) => {
    if (!l.startsWith("info") || !l.includes(" pv ") || /lowerbound|upperbound/.test(l)) return;
    const sm = l.match(/score (cp|mate) (-?\d+)/), mp = l.match(/multipv (\d+)/), mv = l.match(/ pv (\S+)/);
    if (!sm || !mv) return;
    const score = sm[1] === "mate" ? (+sm[2]! > 0 ? 30000 : -30000) : +sm[2]!;
    pv.set(+(mp?.[1] ?? 1), { score, move: fromUsi(mv[1]!) });
  });
  return [...pv.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}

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
        const score = hit ? hit.score : (await analyse(before, ` searchmoves ${toUsi(moves[i]!)}`))[0]!.score;
        cache.set(k, { d: top[0]!.score - score, best: jp(before, top[0]!.move), me: jp(before, moves[i]!) });
      }
      const c = cache.get(k)!;
      out.push(`${i + 1}${c.me}${c.d > 40 ? `[−${c.d} 最善${c.best}]` : ""}`);
    }
    console.log(`## ${set.id}/${l.id}: ${out.join(" ")}`);
  }
}
send("quit");

// USI エンジン（やねうら王＋水匠 など）を動かす。scripts/engine-check.ts と scripts/study.ts で使う
// 水匠5 を やねうら王 で使うときは --option FV_SCALE=24 を付ける（評価値の目盛りがそろう）

const R = "abcdefghi";
/** 短い形（7776 / 2324+ / B*33）→ USI（7g7f / 2c2d+ / B*3c） */
export const toUsi = (s: string) => (s[1] === "*" ? `${s[0]}*${s[2]}${R[+s[3]! - 1]}` : `${s[0]}${R[+s[1]! - 1]}${s[2]}${R[+s[3]! - 1]}${s.endsWith("+") ? "+" : ""}`);
export const fromUsi = (u: string) => (u[1] === "*" ? `${u[0]}*${u[2]}${R.indexOf(u[3]!) + 1}` : `${u[0]}${R.indexOf(u[1]!) + 1}${u[2]}${R.indexOf(u[3]!) + 1}${u.endsWith("+") ? "+" : ""}`);

/** 手番の側から見た評価値。詰みは ±30000 */
export type Candidate = { score: number; move: string; pv: string[] };

export async function startEngine(o: { engine: string; evalDir?: string; threads: string; multipv: string; options?: string[] }) {
  const p = Bun.spawn([o.engine], { stdin: "pipe", stdout: "pipe", cwd: o.evalDir });
  const dec = new TextDecoder();
  const reader = p.stdout.getReader();
  let buf = "";
  const send = (s: string) => {
    p.stdin.write(s + "\n");
    p.stdin.flush();
  };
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
  const opts: [string, string][] = [["Threads", o.threads], ["MultiPV", o.multipv], ["USI_OwnBook", "false"]];
  if (o.evalDir) opts.push(["EvalDir", o.evalDir]);
  for (const s of o.options ?? []) {
    const [k, ...v] = s.split("=");
    opts.push([k!, v.join("=")]);
  }
  for (const [k, v] of opts) send(`setoption name ${k} value ${v}`);
  send("isready");
  await until((l) => l === "readyok");

  /** 局面（初手からの手順）を読み、候補手（評価値の高い順）を返す。searchmoves で読む手をしぼれる */
  async function analyse(moves: string[], nodes: string, searchmoves: string[] = []): Promise<Candidate[]> {
    send("usinewgame");
    send(`position startpos${moves.length ? ` moves ${moves.map(toUsi).join(" ")}` : ""}`);
    const pv = new Map<number, Candidate>();
    send(`go nodes ${nodes}${searchmoves.length ? ` searchmoves ${searchmoves.map(toUsi).join(" ")}` : ""}`);
    await until(
      (l) => l.startsWith("bestmove"),
      (l) => {
        if (!l.startsWith("info") || !l.includes(" pv ") || /lowerbound|upperbound/.test(l)) return;
        const sm = l.match(/score (cp|mate) (-?\d+)/), mp = l.match(/multipv (\d+)/), mv = l.match(/ pv (.+)$/);
        if (!sm || !mv) return;
        const score = sm[1] === "mate" ? (+sm[2]! > 0 || sm[2] === "+" ? 30000 : -30000) : +sm[2]!;
        const line = mv[1]!.trim().split(/\s+/).map(fromUsi);
        pv.set(+(mp?.[1] ?? 1), { score, move: line[0]!, pv: line.slice(1) });
      },
    );
    return [...pv.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  }
  const quit = () => send("quit");
  return { analyse, quit };
}

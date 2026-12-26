// ランダムに指し進めた局面で、指し手のルールがいつも守られるかを確かめる。
// 乱数の種は固定なので、毎回同じ局面になる。失敗したら種と手数が出る
import { expect, test } from "bun:test";
import {
  clonePosition, FU, GOTE, HI, KI, inCheck, initialPosition, KE, kindOf, KY, legalMoves, makeMove, OU, ownerOf, PROMOTE, pseudoMoves, unmakeMove,
  type Move, type Position, type Side,
} from "../src/shogi";

const GAMES = 15;
const MAX_PLIES = 160;

/** 種から決まる乱数（mulberry32） */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 種ごとにランダムに指し進め、局面ごとに check を呼ぶ */
function playouts(check: (p: Position, moves: Move[]) => string | null): number {
  let positions = 0;
  for (let seed = 1; seed <= GAMES; seed++) {
    const rnd = random(seed);
    const p = initialPosition();
    for (let ply = 0; ply < MAX_PLIES; ply++) {
      const moves = legalMoves(p);
      const problem = check(p, moves);
      if (problem) throw new Error(`種 ${seed}・${ply} 手目: ${problem}`);
      positions++;
      if (moves.length === 0) break;
      makeMove(p, moves[Math.floor(rnd() * moves.length)]!);
    }
  }
  return positions;
}

const same = (a: Position, b: Position) => a.side === b.side && a.board.every((v, i) => v === b.board[i]) && a.hands.every((h, s) => h.every((n, k) => n === b.hands[s as Side][k]));
const after = (p: Position, m: Move) => {
  const q = clonePosition(p);
  makeMove(q, m);
  return q;
};
const show = (m: Move) => JSON.stringify(m);

/** 成りを戻して数えた、駒の種類ごとの枚数（盤と両方の持ち駒） */
function count(p: Position): number[] {
  const n = new Array(9).fill(0);
  for (const code of p.board) if (code) n[kindOf(code) > PROMOTE ? kindOf(code) - PROMOTE : kindOf(code)]++;
  for (const hand of p.hands) for (let k = FU; k <= HI; k++) n[k] += hand[k];
  return n;
}

test("指して戻すと、元の局面に戻る", () => {
  const n = playouts((p, moves) => {
    const before = clonePosition(p);
    for (const m of moves) {
      makeMove(p, m);
      unmakeMove(p, m);
      if (!same(p, before)) return `戻らない手 ${show(m)}`;
    }
    return null;
  });
  expect(n).toBeGreaterThan(1000);
});

test("駒の枚数は変わらず、玉は 1 枚ずつ、持ち駒は負にならない", () => {
  const start = count(initialPosition());
  expect(start.slice(1)).toEqual([18, 4, 4, 4, 4, 2, 2, 2]);
  playouts((p) => {
    if (count(p).some((v, k) => v !== start[k])) return `枚数が違う ${count(p)}`;
    if (([0, 1] as Side[]).some((s) => p.board.filter((c) => c === (OU | (s ? GOTE : 0))).length !== 1)) return "玉が 1 枚ずつでない";
    if (p.hands.some((h) => h.some((v) => v < 0))) return "持ち駒が負";
    return null;
  });
});

test("自玉を取られる手を指せない（王手の判定と、相手の手の生成が食い違わない）", () => {
  playouts((p, moves) => {
    for (const m of moves) {
      const q = after(p, m);
      // 相手の手をすべて作り、玉を取る手がないかを見る。inCheck とは別の数え方
      if (pseudoMoves(q).some((x) => x.capture && kindOf(x.capture) === OU)) return `玉を取られる手 ${show(m)}`;
    }
    for (const side of [0, 1] as Side[]) {
      const q = clonePosition(p);
      q.side = (1 - side) as Side;
      const canTake = pseudoMoves(q).some((x) => x.capture && kindOf(x.capture) === OU);
      if (canTake !== inCheck(p, side)) return `王手の判定が違う（${side === 0 ? "先手" : "後手"}玉）`;
    }
    return null;
  });
});

test("除いた手には、理由がある（自玉の王手か、打ち歩詰め）", () => {
  playouts((p, moves) => {
    const legal = new Set(moves.map(show));
    if (legal.size !== moves.length) return "同じ手が 2 度出る";
    const pseudo = pseudoMoves(p);
    const all = new Set(pseudo.map(show));
    for (const m of moves) if (!all.has(show(m))) return `動きにない手 ${show(m)}`;
    for (const m of pseudo) {
      if (legal.has(show(m))) continue;
      const q = after(p, m);
      const exposed = inCheck(q, p.side);
      const pawnMate = m.from < 0 && m.piece === FU && inCheck(q, q.side) && legalMoves(q, false).length === 0;
      if (!exposed && !pawnMate) return `指せるはずの手がない ${show(m)}`;
    }
    return null;
  });
});

test("二歩と、行き所のない駒ができない", () => {
  playouts((p) => {
    for (const side of [0, 1] as Side[]) {
      const files = new Set<number>();
      for (let sq = 0; sq < 81; sq++) {
        const code = p.board[sq]!;
        if (!code || ownerOf(code) !== side) continue;
        const kind = kindOf(code);
        const row = side === 0 ? Math.floor(sq / 9) : 8 - Math.floor(sq / 9);
        if (((kind === FU || kind === KY) && row === 0) || (kind === KE && row <= 1)) return `行き所のない駒 マス ${sq}`;
        if (kind !== FU) continue;
        if (files.has(sq % 9)) return `二歩 マス ${sq}`;
        files.add(sq % 9);
      }
    }
    return null;
  });
});

test("初期局面からの手順の数が、知られている値と合う", () => {
  const perft = (p: Position, depth: number): number => {
    const moves = legalMoves(p);
    if (depth === 1) return moves.length;
    let n = 0;
    for (const m of moves) {
      makeMove(p, m);
      n += perft(p, depth - 1);
      unmakeMove(p, m);
    }
    return n;
  };
  expect([1, 2, 3].map((d) => perft(initialPosition(), d))).toEqual([30, 900, 25470]);
});

test("打ち歩詰めは指せない。逃げ道があれば、同じ所に打てる", () => {
  // 後手玉が 1一、先手の金が 1三。1二 に歩を打つと、2一 に香がいれば詰み、いなければ 2一 に逃げられる
  const drop = (lance: boolean) => {
    const p: Position = { board: new Array(81).fill(0), hands: [new Array(8).fill(0), new Array(8).fill(0)], side: 0 };
    p.board[8] = OU | GOTE;
    p.board[26] = KI;
    p.board[76] = OU;
    if (lance) p.board[7] = KY | GOTE;
    p.hands[0][FU] = 1;
    return legalMoves(p).some((m) => m.from < 0 && m.to === 17);
  };
  expect(drop(true)).toBe(false);
  expect(drop(false)).toBe(true);
});

test("駒の動きが正しい（空いた盤のすべてのマス・先手と後手）", () => {
  // f は前に何マスか、s は横に何マスか。本体の表とは別に、式で書く
  const gold = (f: number, s: number) => Math.max(Math.abs(f), s) === 1 && !(f === -1 && s === 1);
  const king = (f: number, s: number) => Math.max(Math.abs(f), s) === 1;
  const bishop = (f: number, s: number) => Math.abs(f) === s;
  const rook = (f: number, s: number) => f === 0 || s === 0;
  const rules: Record<number, (f: number, s: number) => boolean> = {
    1: (f, s) => f === 1 && s === 0,
    2: (f, s) => f > 0 && s === 0,
    3: (f, s) => f === 2 && s === 1,
    4: (f, s) => king(f, s) && (s === 1 ? f !== 0 : f === 1),
    5: gold, 6: bishop, 7: rook, 8: king, 9: gold, 10: gold, 11: gold, 12: gold,
    14: (f, s) => bishop(f, s) || king(f, s),
    15: (f, s) => rook(f, s) || king(f, s),
  };
  for (const [k, rule] of Object.entries(rules)) {
    for (const side of [0, 1] as Side[]) {
      for (let from = 0; from < 81; from++) {
        const p: Position = { board: new Array(81).fill(0), hands: [new Array(8).fill(0), new Array(8).fill(0)], side };
        p.board[from] = Number(k) | (side ? GOTE : 0);
        const actual = [...new Set(pseudoMoves(p).map((m) => m.to))].sort((a, b) => a - b);
        const expected: number[] = [];
        for (let to = 0; to < 81; to++) {
          const down = Math.floor(to / 9) - Math.floor(from / 9);
          if (to !== from && rule(side === 0 ? -down : down, Math.abs((to % 9) - (from % 9)))) expected.push(to);
        }
        if (actual.join() !== expected.join()) throw new Error(`駒 ${k}・手番 ${side}・マス ${from}: ${actual} / 正しくは ${expected}`);
      }
    }
  }
});

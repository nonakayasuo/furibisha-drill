// 将棋の盤面。指し手の生成・王手・詰みの判定と、簡単な CPU の読みをここにまとめる。
// 盤のマスは 0〜80。row 0 が一段目、col 0 が 9 筋（左端）。先手が下、後手が上
// 千日手と持将棋の判定は入れていない

export const FU = 1, KY = 2, KE = 3, GI = 4, KI = 5, KA = 6, HI = 7, OU = 8;
/** 成ると +8（と=9、成香=10、成桂=11、成銀=12、馬=14、龍=15） */
export const PROMOTE = 8;
/** 後手の駒は種類に 16 を足す */
export const GOTE = 16;

export type Side = 0 | 1;
/** from が -1 なら持ち駒を打つ手。piece は動かす前の駒の種類、capture は取った駒（盤上の値） */
export type Move = { from: number; to: number; piece: number; promote: boolean; capture: number };
export type Position = { board: number[]; hands: [number[], number[]]; side: Side };

export const ownerOf = (code: number): Side => (code & GOTE ? 1 : 0);
export const kindOf = (code: number) => code & 15;
const codeOf = (side: Side, kind: number) => kind | (side ? GOTE : 0);
const unpromote = (kind: number) => (kind > PROMOTE ? kind - PROMOTE : kind);
const promotable = (kind: number) => kind <= HI && kind !== KI;
/** 自分から見た段（0 が敵陣のいちばん奥） */
const relRow = (row: number, side: Side) => (side === 0 ? row : 8 - row);

type Dir = [number, number];
const KING8: Dir[] = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const GOLD: Dir[] = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]];
const DIAG: Dir[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH: Dir[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BASE: Record<number, { step: Dir[]; slide: Dir[] }> = {
  [FU]: { step: [[-1, 0]], slide: [] },
  [KY]: { step: [], slide: [[-1, 0]] },
  [KE]: { step: [[-2, -1], [-2, 1]], slide: [] },
  [GI]: { step: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 1]], slide: [] },
  [KI]: { step: GOLD, slide: [] },
  [KA]: { step: [], slide: DIAG },
  [HI]: { step: [], slide: ORTH },
  [OU]: { step: KING8, slide: [] },
  9: { step: GOLD, slide: [] },
  10: { step: GOLD, slide: [] },
  11: { step: GOLD, slide: [] },
  12: { step: GOLD, slide: [] },
  14: { step: ORTH, slide: DIAG },
  15: { step: DIAG, slide: ORTH },
};
// 手番ごとに向きをそろえた表。後手は縦が逆になる
const MOVES = ([0, 1] as Side[]).map((side) => {
  const flip = (d: Dir): Dir => (side === 0 ? d : [-d[0], d[1]]);
  const table: Record<number, { step: Dir[]; slide: Dir[] }> = {};
  for (const [k, v] of Object.entries(BASE)) table[Number(k)] = { step: v.step.map(flip), slide: v.slide.map(flip) };
  return table;
});

export const initialPosition = (): Position => {
  const board = new Array(81).fill(0);
  const back = [KY, KE, GI, KI, OU, KI, GI, KE, KY];
  for (let c = 0; c < 9; c++) {
    board[c] = codeOf(1, back[c]);
    board[18 + c] = codeOf(1, FU);
    board[54 + c] = FU;
    board[72 + c] = back[c];
  }
  board[10] = codeOf(1, HI);
  board[16] = codeOf(1, KA);
  board[64] = KA;
  board[70] = HI;
  return { board, hands: [new Array(8).fill(0), new Array(8).fill(0)], side: 0 };
};

export const clonePosition = (p: Position): Position => ({ board: [...p.board], hands: [[...p.hands[0]], [...p.hands[1]]], side: p.side });

/** 成れるか（成らなくてもよいか）と、成らないと動けなくなるか */
export const promotionRule = (side: Side, kind: number, from: number, to: number) => {
  const can = from >= 0 && promotable(kind) && (relRow(Math.floor(from / 9), side) <= 2 || relRow(Math.floor(to / 9), side) <= 2);
  const r = relRow(Math.floor(to / 9), side);
  const must = can && (((kind === FU || kind === KY) && r === 0) || (kind === KE && r <= 1));
  return { can, must };
};

/** 王手放置などを気にしない指し手を全部 */
export const pseudoMoves = (p: Position): Move[] => {
  const out: Move[] = [];
  const side = p.side;
  const table = MOVES[side];
  for (let from = 0; from < 81; from++) {
    const code = p.board[from];
    if (!code || ownerOf(code) !== side) continue;
    const kind = kindOf(code);
    const r = Math.floor(from / 9), c = from % 9;
    const add = (to: number) => {
      const capture = p.board[to];
      const { can, must } = promotionRule(side, kind, from, to);
      if (can) out.push({ from, to, piece: kind, promote: true, capture });
      if (!must) out.push({ from, to, piece: kind, promote: false, capture });
    };
    for (const [dr, dc] of table[kind].step) {
      const r2 = r + dr, c2 = c + dc;
      if (r2 < 0 || r2 > 8 || c2 < 0 || c2 > 8) continue;
      const t = p.board[r2 * 9 + c2];
      if (t && ownerOf(t) === side) continue;
      add(r2 * 9 + c2);
    }
    for (const [dr, dc] of table[kind].slide) {
      for (let r2 = r + dr, c2 = c + dc; r2 >= 0 && r2 <= 8 && c2 >= 0 && c2 <= 8; r2 += dr, c2 += dc) {
        const t = p.board[r2 * 9 + c2];
        if (t && ownerOf(t) === side) break;
        add(r2 * 9 + c2);
        if (t) break;
      }
    }
  }
  const hand = p.hands[side];
  if (hand.some((n) => n > 0)) {
    // 二歩にならない筋
    const pawnFile = new Array(9).fill(false);
    for (let sq = 0; sq < 81; sq++) if (p.board[sq] === codeOf(side, FU)) pawnFile[sq % 9] = true;
    for (let kind = FU; kind <= HI; kind++) {
      if (!hand[kind]) continue;
      for (let to = 0; to < 81; to++) {
        if (p.board[to]) continue;
        const r = relRow(Math.floor(to / 9), side);
        if ((kind === FU || kind === KY) && r === 0) continue;
        if (kind === KE && r <= 1) continue;
        if (kind === FU && pawnFile[to % 9]) continue;
        out.push({ from: -1, to, piece: kind, promote: false, capture: 0 });
      }
    }
  }
  return out;
};

export const makeMove = (p: Position, m: Move) => {
  const side = p.side;
  if (m.from < 0) {
    p.hands[side][m.piece]--;
  } else {
    p.board[m.from] = 0;
    if (m.capture) p.hands[side][unpromote(kindOf(m.capture))]++;
  }
  p.board[m.to] = codeOf(side, m.promote ? m.piece + PROMOTE : m.piece);
  p.side = (1 - side) as Side;
};

export const unmakeMove = (p: Position, m: Move) => {
  const side = (1 - p.side) as Side;
  p.side = side;
  if (m.from < 0) {
    p.board[m.to] = 0;
    p.hands[side][m.piece]++;
  } else {
    p.board[m.from] = codeOf(side, m.piece);
    p.board[m.to] = m.capture;
    if (m.capture) p.hands[side][unpromote(kindOf(m.capture))]--;
  }
};

/** by の駒が sq に利いているか。sq から逆向きにたどる */
const attacked = (p: Position, sq: number, by: Side) => {
  const r = Math.floor(sq / 9), c = sq % 9;
  const table = MOVES[by];
  for (const k in table) {
    const want = codeOf(by, Number(k));
    for (const [dr, dc] of table[k].step) {
      const r2 = r - dr, c2 = c - dc;
      if (r2 >= 0 && r2 <= 8 && c2 >= 0 && c2 <= 8 && p.board[r2 * 9 + c2] === want) return true;
    }
    for (const [dr, dc] of table[k].slide) {
      for (let r2 = r - dr, c2 = c - dc; r2 >= 0 && r2 <= 8 && c2 >= 0 && c2 <= 8; r2 -= dr, c2 -= dc) {
        const t = p.board[r2 * 9 + c2];
        if (!t) continue;
        if (t === want) return true;
        break;
      }
    }
  }
  return false;
};

export const inCheck = (p: Position, side: Side) => {
  const king = p.board.indexOf(codeOf(side, OU));
  return king >= 0 && attacked(p, king, (1 - side) as Side);
};

/** 指せる手。打ち歩詰めも除く（strict が false なら除かない。打ち歩詰めの判定の中で使う） */
export const legalMoves = (p: Position, strict = true): Move[] => {
  const side = p.side;
  const out: Move[] = [];
  for (const m of pseudoMoves(p)) {
    makeMove(p, m);
    let ok = !inCheck(p, side);
    if (ok && strict && m.from < 0 && m.piece === FU && inCheck(p, p.side)) ok = legalMoves(p, false).length > 0;
    unmakeMove(p, m);
    if (ok) out.push(m);
  }
  return out;
};

// ---------- 棋譜 ----------

const ZEN = ["", "１", "２", "３", "４", "５", "６", "７", "８", "９"];
const KAN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
export const NAMES: Record<number, string> = {
  [FU]: "歩", [KY]: "香", [KE]: "桂", [GI]: "銀", [KI]: "金", [KA]: "角", [HI]: "飛", [OU]: "玉",
  9: "と", 10: "成香", 11: "成桂", 12: "成銀", 14: "馬", 15: "龍",
};
export const fileOf = (sq: number) => 9 - (sq % 9);
export const rankOf = (sq: number) => Math.floor(sq / 9) + 1;

/** ▲７六歩 / △同　銀 / ▲５五角打 / ▲２三歩成 の形 */
export const notation = (side: Side, m: Move, prevTo: number) => {
  const mark = side === 0 ? "▲" : "△";
  const dest = m.to === prevTo ? "同　" : `${ZEN[fileOf(m.to)]}${KAN[rankOf(m.to)]}`;
  let suffix = "";
  if (m.from < 0) suffix = "打";
  else if (m.promote) suffix = "成";
  else if (promotionRule(side, m.piece, m.from, m.to).can) suffix = "不成";
  return `${mark}${dest}${NAMES[m.piece]}${suffix}`;
};

// ---------- CPU ----------

// 駒の価値。持ち駒は盤上より少し高く見る
const VALUE: Record<number, number> = {
  [FU]: 90, [KY]: 315, [KE]: 405, [GI]: 495, [KI]: 540, [KA]: 855, [HI]: 990, [OU]: 0,
  9: 540, 10: 540, 11: 540, 12: 540, 14: 945, 15: 1395,
};
const MATE = 100000;

/** 手番から見た点数 */
const evaluate = (p: Position) => {
  let score = 0;
  for (let sq = 0; sq < 81; sq++) {
    const code = p.board[sq];
    if (!code) continue;
    const kind = kindOf(code);
    let v = VALUE[kind];
    // 歩と銀は前に出るほど少し良い
    if (kind === FU || kind === GI) v += (8 - relRow(Math.floor(sq / 9), ownerOf(code))) * 3;
    score += ownerOf(code) === p.side ? v : -v;
  }
  for (let kind = FU; kind <= HI; kind++) {
    score += (p.hands[p.side][kind] - p.hands[1 - p.side][kind]) * VALUE[kind] * 1.1;
  }
  return score;
};

// 取る手と成る手を先に読む
const order = (moves: Move[]) =>
  moves
    .map((m) => ({ m, s: (m.capture ? VALUE[kindOf(m.capture)] * 10 - VALUE[m.piece] : 0) + (m.promote ? 300 : 0) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);

class Timeout extends Error {}

/** ms ミリ秒ほど読んで、いちばん良さそうな手を返す。指せる手がなければ null */
export const think = (start: Position, ms: number): Move | null => {
  const p = clonePosition(start);
  const rootMoves = legalMoves(p);
  if (rootMoves.length === 0) return null;
  const deadline = Date.now() + ms;
  let nodes = 0;
  let checkTime = false;
  const tick = () => {
    if (checkTime && (++nodes & 1023) === 0 && Date.now() > deadline) throw new Timeout();
  };

  const quiesce = (alpha: number, beta: number, qd: number): number => {
    tick();
    const stand = evaluate(p);
    if (stand >= beta || qd >= 4) return stand;
    if (stand > alpha) alpha = stand;
    const side = p.side;
    for (const m of order(pseudoMoves(p).filter((x) => x.capture))) {
      if (kindOf(m.capture) === OU) return MATE;
      makeMove(p, m);
      if (inCheck(p, side)) { unmakeMove(p, m); continue; }
      const s = -quiesce(-beta, -alpha, qd + 1);
      unmakeMove(p, m);
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  };

  const search = (depth: number, alpha: number, beta: number, ply: number): number => {
    if (depth <= 0) return quiesce(alpha, beta, 0);
    tick();
    const side = p.side;
    let legal = 0;
    for (const m of order(pseudoMoves(p))) {
      makeMove(p, m);
      if (inCheck(p, side)) { unmakeMove(p, m); continue; }
      legal++;
      const s = -search(depth - 1, -beta, -alpha, ply + 1);
      unmakeMove(p, m);
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    // 指す手がなければ詰み
    return legal === 0 ? -MATE + ply : alpha;
  };

  // 同じ局面でも毎回同じ手にならないよう、根の手に少しだけ揺らぎを足す
  const jitter = new Map(rootMoves.map((m) => [m, Math.random() * 20]));
  let best = order(rootMoves)[0];
  for (let depth = 1; depth <= 5; depth++) {
    checkTime = depth > 1;
    const list = [best, ...order(rootMoves).filter((m) => m !== best)];
    let bestHere = best;
    let alpha = -Infinity;
    try {
      for (const m of list) {
        makeMove(p, m);
        const s = -search(depth - 1, -Infinity, -alpha + 20, 1) + jitter.get(m)!;
        unmakeMove(p, m);
        if (s > alpha) { alpha = s; bestHere = m; }
      }
    } catch (e) {
      if (e instanceof Timeout) break;
      throw e;
    }
    best = bestHere;
    if (alpha >= MATE / 2) break;
  }
  return best;
};

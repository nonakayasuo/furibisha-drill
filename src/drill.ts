// 出題を作る。棋譜は三つ: 使う人が読み込んだ棋譜（src/kifu-parse.ts）、埋め込む側が渡すサンプルの対局
// （評価値と最善手がついていてもよい）、定跡セットの手順（src/sets）。
// 実戦: 一局を最初から並べ、覚える側の手を当てる。評価値があれば、300 以上落とした手は暗記させず、最善手を見せて実戦の手で進める
// 悪手: 評価値と最善手がある対局だけ。300 以上落とした手の局面から、水匠の最善手を当てる（1 問 1 手）
// 型: 定跡セット（src/sets）。初手から、その手順での振り飛車側の手を当てる
import { initialPosition, kindOf, legalMoves, makeMove, notation, type Move, type Position, type Side } from "./shogi";

/** 覚える側。2 は両方（定跡やプロの棋譜を丸ごと覚えるとき） */
export type Learner = Side | 2;

export type DrillGame = {
  /** サンプルは埋め込む側が決める ID、読み込んだ棋譜は u{指し手から作った ID} */
  id: string;
  me: Learner;
  kifu: string[];
  /** 覚える側から見た評価値（局面ごと）と、各局面でのエンジンの最善手（▲7六歩 などの表記）。サンプルだけにある */
  evals?: number[];
  best?: string[];
  /** 局面の番号 → その局面で正解にする手（短い形）。型の問題で、候補が複数あるときだけ */
  alts?: Record<number, string[]>;
  /** 答えさせる手の手数（1 から）。型の問題で、伸ばした手のうち要所だけを答えさせるときに使う。ないときは覚える側の手をすべて */
  quiz?: number[];
};

export type Deck = {
  id: string;
  kind: "game" | "mistake" | "pattern";
  /** DrillGame の id */
  game: string;
  /** 覚える側。盤はこの側を手前に置く（両方なら先手が手前） */
  me: Learner;
  /** 盤を開いたときの手数（局面の番号。0 が開始局面） */
  start: number;
  /** ここまで並べたら終わり（局面の番号） */
  end: number;
  quizCount: number;
  /** 悪手の問題: 実戦で指した手の手数と、落とした評価値 */
  problem?: number;
  loss?: number;
};

/** 評価値を 300 以上落とした手を悪手とみなす（棋譜の盤の印と同じ基準） */
export const BAD_LOSS = 300;

const DROP: Record<string, number> = { P: 1, L: 2, N: 3, S: 4, G: 5, B: 6, R: 7 };
const sqOf = (file: number, rank: number) => (rank - 1) * 9 + (9 - file);

/** 短い形の指し手（7776 / 2324+ / B*58）を、その局面での Move にする */
export const toMove = (pos: Position, s: string): Move => {
  if (s[1] === "*") return { from: -1, to: sqOf(+s[2], +s[3]), piece: DROP[s[0]], promote: false, capture: 0 };
  const from = sqOf(+s[0], +s[1]), to = sqOf(+s[2], +s[3]);
  return { from, to, piece: kindOf(pos.board[from]), promote: s.endsWith("+"), capture: pos.board[to] };
};

export const sameMove = (a: Move, b: Move) => a.from === b.from && a.to === b.to && a.piece === b.piece && a.promote === b.promote;

/** 一局の全局面と指し手。positions[k] は k 手指したあとの局面 */
export function replay(kifu: string[]) {
  const positions: Position[] = [initialPosition()];
  const moves: Move[] = [];
  for (const s of kifu) {
    const pos = positions[positions.length - 1];
    const m = toMove(pos, s);
    const next: Position = { board: [...pos.board], hands: [[...pos.hands[0]], [...pos.hands[1]]], side: pos.side };
    makeMove(next, m);
    moves.push(m);
    positions.push(next);
  }
  return { positions, moves };
}

/** n 手目（1 から）が覚える手か */
export const isMine = (g: { me: Learner }, n: number) => g.me === 2 || (n % 2 === 1) === (g.me === 0);

/** n 手目（1 から）の自分の手が落とした評価値。評価値がない対局、勝負がついた局面（±1200 超）や相手の手は null */
export function lossAt(g: DrillGame, n: number): number | null {
  if (!g.evals || g.me === 2 || !isMine(g, n)) return null;
  const b = g.evals[n - 1], a = g.evals[n];
  if (b == null || a == null || Math.abs(b) >= 1200) return null;
  return Math.min(b, 1500) - Math.max(Math.min(a, 1500), -1500);
}

/** 指し手の表記をそろえる（水匠の最善手は「同」を使わず、打・不成も省くことがある） */
export const normalize = (s: string) =>
  s.replace(/^[▲△☗☖]/, "").replace(/成香/g, "杏").replace(/成桂/g, "圭").replace(/成銀/g, "全").replace(/竜/g, "龍").replace(/打|不成|\s/g, "");

/** 局面 pos で、水匠の最善手（日本語表記）にあたる合法手。表記が同じになる手が複数あればすべて正解にする */
export function bestMoves(pos: Position, best: string): Move[] {
  if (!best) return [];
  const want = normalize(best);
  return legalMoves(pos).filter((m) => normalize(notation(pos.side, m, -1)) === want);
}

export const gameDeck = (g: DrillGame): Deck => {
  let quizCount = 0;
  for (let n = 1; n <= g.kifu.length; n++) {
    if (isMine(g, n) && (lossAt(g, n) ?? 0) < BAD_LOSS) quizCount++;
  }
  return { id: g.id, kind: "game", game: g.id, me: g.me, start: 0, end: g.kifu.length, quizCount };
};

export function buildDecks(games: DrillGame[]): Deck[] {
  const decks = games.map(gameDeck);
  for (const g of games) {
    if (!g.evals || !g.best || g.me === 2) continue;
    const me = g.me;
    const { positions } = replay(g.kifu);
    for (let n = 1; n <= g.kifu.length; n++) {
      const loss = lossAt(g, n);
      if (loss == null || loss < BAD_LOSS) continue;
      // 水匠の最善手が盤上の手にできない局面は出さない
      if (!bestMoves(positions[n - 1], g.best[n - 1]).length) continue;
      // 記録の ID はサンプルの g12 なら m12-56（最初の版と同じ）
      decks.push({ id: `${g.id.replace(/^g/, "m")}-${n}`, kind: "mistake", game: g.id, me, start: n - 1, end: n, quizCount: 1, problem: n, loss });
    }
  }
  return decks;
}

/** 型の問題（中飛車セット）。setup まで並べた局面から、line のうち覚える側の手を当てる。
 *  line の最後の手は「5364|6364」のように複数の正解を書ける（盤は先頭の手で進める）。途中の手に書くと、そのあとの手順がずれるので書かない。
 *  cont は line のあとに続ける手（エンジンの読み）。cont の中で答えさせるのは keys の手数（1 から）だけで、ほかは自動で進める */
export function patternGame(id: string, me: Side, setup: string[], line: string[], cont: string[] = [], keys: number[] = []): { game: DrillGame; deck: Deck } {
  const kifu = [...setup];
  const alts: Record<number, string[]> = {};
  line.forEach((s, i) => {
    const choices = s.split("|");
    if (choices.length > 1) {
      if (i !== line.length - 1) throw new Error(`${id}: 複数の正解は最後の手にだけ書ける`);
      alts[kifu.length] = choices;
    }
    kifu.push(choices[0]);
  });
  const quiz: number[] = [];
  for (let n = setup.length + 1; n <= kifu.length; n++) if (isMine({ me }, n)) quiz.push(n);
  quiz.push(...keys.filter((n) => n > kifu.length && n <= kifu.length + cont.length && isMine({ me }, n)));
  kifu.push(...cont);
  const game: DrillGame = { id, me, kifu, alts, quiz };
  return { game, deck: { id, kind: "pattern", game: id, me, start: setup.length, end: kifu.length, quizCount: quiz.length } };
}

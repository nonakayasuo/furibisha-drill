// 読み込む棋譜を、短い形の指し手（7776 / 2324+ / B*58）の列にする。
// KIF・KI2・CSA・USI（position startpos moves …）に対応する。平手の棋譜だけ。分岐（変化）は本譜だけ読む。
// 読み込みはブラウザの中だけで行い、どこにも送らない
import { fileOf, initialPosition, legalMoves, makeMove, rankOf, type Move, type Position } from "./shogi";

export type ParsedGame = {
  kifu: string[];
  sente?: string;
  gote?: string;
  /** YYYY-MM-DD */
  date?: string;
};

/** 読めなかった理由。ply は読めなかった指し手の手数（1 から） */
export class KifuError extends Error {
  constructor(public code: "empty" | "handicap" | "format" | "move", public ply = 0) {
    super(code);
  }
}

const sqOf = (file: number, rank: number) => (rank - 1) * 9 + (9 - file);
const DROP_LETTER = ["", "P", "L", "N", "S", "G", "B", "R"];

/** Move を短い形にする */
export const compact = (m: Move) =>
  m.from < 0 ? `${DROP_LETTER[m.piece]}*${fileOf(m.to)}${rankOf(m.to)}` : `${fileOf(m.from)}${rankOf(m.from)}${fileOf(m.to)}${rankOf(m.to)}${m.promote ? "+" : ""}`;

const ZEN_DIGIT = "０１２３４５６７８９";
const KAN_DIGIT = "〇一二三四五六七八九";
const digit = (c: string) => {
  if (/[0-9]/.test(c)) return +c;
  const z = ZEN_DIGIT.indexOf(c);
  if (z > 0) return z;
  const k = KAN_DIGIT.indexOf(c);
  return k > 0 ? k : 0;
};

/** 指し手の駒の名前 → 動かす前の駒の種類 */
const PIECE: Record<string, number> = {
  歩: 1, 香: 2, 桂: 3, 銀: 4, 金: 5, 角: 6, 飛: 7, 玉: 8, 王: 8,
  と: 9, 成香: 10, 杏: 10, 成桂: 11, 圭: 11, 成銀: 12, 全: 12, 馬: 14, 龍: 15, 竜: 15,
};

type Token = { to: number | "same"; piece: number; mods: string; suffix: string; from?: number };

// ７六歩(77) / 同　角成(88) / ５五角打 / ７七銀右上 / ２二角不成(88)
const MOVE_RE = /^(同|[1-9１-９][1-9一二三四五六七八九])[\s　]*(成香|成桂|成銀|[歩香桂銀金角飛玉王と杏圭全馬龍竜])([右左直上引寄行入]*)(不成|生|成|打)?(?:\((\d)(\d)\))?/;

const parseToken = (s: string): Token | null => {
  const m = MOVE_RE.exec(s);
  if (!m) return null;
  const to = m[1] === "同" ? "same" : sqOf(digit(m[1][0]), digit(m[1][1]));
  const tok: Token = { to, piece: PIECE[m[2]], mods: m[3].replace(/[行入]/g, "上"), suffix: m[4] === "生" ? "不成" : m[4] ?? "" };
  if (m[5]) tok.from = sqOf(+m[5], +m[6]);
  return tok;
};

/** 自分から見て前へ進んだ段数（後ろへ下がると負） */
const forward = (side: 0 | 1, m: Move) => (side === 0 ? rankOf(m.from) - rankOf(m.to) : rankOf(m.to) - rankOf(m.from));
/** 自分から見て右にあるほど大きい値（先手は 1 筋が右） */
const rightness = (side: 0 | 1, sq: number) => (side === 0 ? -fileOf(sq) : fileOf(sq));

/** 日本語の指し手を、その局面の合法手に当てはめる */
const resolve = (pos: Position, tok: Token, prevTo: number): Move | null => {
  const to = tok.to === "same" ? prevTo : tok.to;
  if (to < 0) return null;
  const legal = legalMoves(pos, false).filter((m) => m.to === to && m.piece === tok.piece);
  const drops = legal.filter((m) => m.from < 0);
  let board = legal.filter((m) => m.from >= 0 && m.promote === (tok.suffix === "成"));
  if (tok.suffix === "打") return drops[0] ?? null;
  if (tok.from !== undefined) return board.find((m) => m.from === tok.from) ?? null;
  // 盤上の駒で指せるなら盤上の手。「打」を書かない棋譜でも、盤上で指せないなら打つ手
  if (!board.length) return drops[0] ?? null;
  const side = pos.side;
  for (const c of tok.mods) {
    if (c === "上") board = board.filter((m) => forward(side, m) > 0);
    if (c === "引") board = board.filter((m) => forward(side, m) < 0);
    if (c === "寄") board = board.filter((m) => forward(side, m) === 0);
    if (c === "直") board = board.filter((m) => forward(side, m) > 0 && fileOf(m.from) === fileOf(m.to));
  }
  for (const c of tok.mods) {
    if (c !== "右" && c !== "左") continue;
    const score = (m: Move) => rightness(side, m.from) * (c === "右" ? 1 : -1);
    const best = Math.max(...board.map(score));
    board = board.filter((m) => score(m) === best);
  }
  return board.length === 1 ? board[0] : null;
};

const play = (pos: Position, m: Move) => makeMove(pos, m);

/** 「2026/12/08 21:31:01」などから YYYY-MM-DD */
const toDate = (s?: string) => {
  const m = s && /(\d{4})[/\-年](\d{1,2})[/\-月](\d{1,2})/.exec(s);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : undefined;
};

const ENDINGS = /^(投了|中断|詰み|千日手|持将棋|切れ負け|時間切れ|反則勝ち|反則負け|入玉勝ち|宣言勝ち|不戦勝|不戦敗|封じ手)/;

/** KIF と KI2（日本語の棋譜） */
function parseJapanese(text: string): ParsedGame {
  const head: Record<string, string> = {};
  const tokens: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^変化[：:]/.test(line) || /^#--separator--/.test(line)) break; // 分岐は読まない
    if (!line || line.startsWith("#") || line.startsWith("*") || line.startsWith("&")) continue;
    const h = /^([^：:\s]+)[：:](.*)$/.exec(line);
    if (h && !/^[▲△☗☖]/.test(line) && !/^\d/.test(line)) {
      head[h[1]] = h[2].trim();
      continue;
    }
    // KIF: 「  1 ７六歩(77)   ( 0:01/00:00:01)」
    const kif = /^(\d+)\s+(\S.*)$/.exec(line);
    if (kif) {
      if (+kif[1] !== tokens.length + 1) break; // 手数が飛んだら分岐に入ったとみなす
      tokens.push(kif[2].replace(/\s*\(\s*\d+:\d+\s*\/.*$/, "").trim());
      continue;
    }
    // KI2: 「▲７六歩    △３四歩」
    if (/^[▲△☗☖]/.test(line)) {
      for (const t of line.split(/[▲△☗☖]/).map((s) => s.trim()).filter(Boolean)) tokens.push(t);
    }
  }
  const rule = head["手合割"] ?? head["手合"];
  if (rule && !/平手/.test(rule)) throw new KifuError("handicap");
  if (head["上手"] || head["下手"] || Object.keys(head).some((k) => /^(後手|先手)の持駒$/.test(k) && !/なし/.test(head[k]))) {
    throw new KifuError("handicap");
  }
  const pos = initialPosition();
  const kifu: string[] = [];
  let prevTo = -1;
  for (const t of tokens) {
    if (ENDINGS.test(t)) break;
    const tok = parseToken(t);
    if (!tok) throw new KifuError("move", kifu.length + 1);
    const m = resolve(pos, tok, prevTo);
    if (!m) throw new KifuError("move", kifu.length + 1);
    kifu.push(compact(m));
    play(pos, m);
    prevTo = m.to;
  }
  return { kifu, sente: head["先手"], gote: head["後手"], date: toDate(head["開始日時"] ?? head["対局日"] ?? head["終了日時"]) };
}

const CSA_PIECE: Record<string, number> = { FU: 1, KY: 2, KE: 3, GI: 4, KI: 5, KA: 6, HI: 7, OU: 8, TO: 9, NY: 10, NK: 11, NG: 12, UM: 14, RY: 15 };
const CSA_START = [
  "P1-KY-KE-GI-KI-OU-KI-GI-KE-KY", "P2 * -HI *  *  *  *  * -KA * ", "P3-FU-FU-FU-FU-FU-FU-FU-FU-FU",
  "P4 *  *  *  *  *  *  *  *  * ", "P5 *  *  *  *  *  *  *  *  * ", "P6 *  *  *  *  *  *  *  *  * ",
  "P7+FU+FU+FU+FU+FU+FU+FU+FU+FU", "P8 * +KA *  *  *  *  * +HI * ", "P9+KY+KE+GI+KI+OU+KI+GI+KE+KY",
].map((s) => s.replace(/\s/g, ""));

function parseCsa(text: string): ParsedGame {
  const out: ParsedGame = { kifu: [] };
  const pos = initialPosition();
  const rows: string[] = [];
  for (const line of text.split(/\r?\n/).flatMap((l) => l.split(","))) {
    const s = line.trim();
    if (!s || s.startsWith("'")) continue;
    if (s.startsWith("N+")) out.sente = s.slice(2);
    else if (s.startsWith("N-")) out.gote = s.slice(2);
    else if (s.startsWith("$START_TIME:")) out.date = toDate(s);
    else if (s.startsWith("PI") && s.length > 2) throw new KifuError("handicap");
    else if (/^P[1-9]/.test(s)) rows.push(s.replace(/\s/g, ""));
    else if (/^P[+-]/.test(s)) throw new KifuError("handicap");
    else if (s.startsWith("%")) break;
    else if (/^[+-]\d{4}[A-Z]{2}/.test(s)) {
      const [ff, fr, tf, tr] = [+s[1], +s[2], +s[3], +s[4]];
      const kind = CSA_PIECE[s.slice(5, 7)];
      const to = sqOf(tf, tr);
      const legal = legalMoves(pos, false);
      const m = ff === 0
        ? legal.find((x) => x.from < 0 && x.to === to && x.piece === kind)
        : legal.find((x) => x.from === sqOf(ff, fr) && x.to === to && (x.promote ? x.piece + 8 : x.piece) === kind);
      if (!m) throw new KifuError("move", out.kifu.length + 1);
      out.kifu.push(compact(m));
      play(pos, m);
    }
  }
  if (rows.length && rows.join() !== CSA_START.join()) throw new KifuError("handicap");
  return out;
}

const USI_RANK = "abcdefghi";
const START_SFEN = "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1";

function parseUsi(text: string): ParsedGame {
  const s = text.trim().replace(/^position\s+/, "");
  let rest: string;
  if (s.startsWith("startpos")) rest = s.slice(8);
  else if (s.startsWith("sfen ")) {
    const m = /^sfen\s+(\S+\s+[bw]\s+\S+\s+\d+)(.*)$/.exec(s);
    if (!m || m[1] !== START_SFEN) throw new KifuError("handicap");
    rest = m[2];
  } else throw new KifuError("format");
  const words = rest.trim().replace(/^moves\s*/, "").split(/\s+/).filter(Boolean);
  const pos = initialPosition();
  const kifu: string[] = [];
  for (const w of words) {
    const m = /^([1-9])([a-i])([1-9])([a-i])(\+?)$|^([PLNSGBR])\*([1-9])([a-i])$/.exec(w);
    if (!m) throw new KifuError("move", kifu.length + 1);
    const legal = legalMoves(pos, false);
    const mv = m[1]
      ? legal.find((x) => x.from === sqOf(+m[1], USI_RANK.indexOf(m[2]) + 1) && x.to === sqOf(+m[3], USI_RANK.indexOf(m[4]) + 1) && x.promote === !!m[5])
      : legal.find((x) => x.from < 0 && x.piece === DROP_LETTER.indexOf(m[6]) && x.to === sqOf(+m[7], USI_RANK.indexOf(m[8]) + 1));
    if (!mv) throw new KifuError("move", kifu.length + 1);
    kifu.push(compact(mv));
    play(pos, mv);
  }
  return { kifu };
}

/** 棋譜の文字列を読む。形式は中身から判断する */
export function parseKifu(text: string): ParsedGame {
  const s = text.replace(/^\uFEFF/, "");
  let g: ParsedGame;
  if (/^\s*(position\s+)?(startpos|sfen\s)/.test(s)) g = parseUsi(s);
  else if (/^[+-]\d{4}[A-Z]{2}/m.test(s) || /^V2/m.test(s)) g = parseCsa(s);
  else g = parseJapanese(s);
  if (!g.kifu.length) throw new KifuError("empty");
  return g;
}

/** ファイルの中身を文字列にする。UTF-8 で読めなければ Shift_JIS（古い KIF に多い） */
export function decodeKifu(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("shift_jis").decode(buf);
  }
}

/** 同じ棋譜を二度読み込まないための短い ID（指し手の列から作る） */
export function kifuId(kifu: string[]) {
  let h = 0x811c9dc5;
  for (const c of kifu.join(" ")) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `u${h.toString(36)}`;
}

// 「自由に指す（検討）」と TIPS のための評価。盤の上で好きな手を指したとき、評価値がどう変わったか・その手はなぜ指すのかを出す。
// 評価値は、定跡セットの「流れと解説」のデータ（src/sets/<id>-study.ts）から引く。データにない局面は、
// 埋め込む側が渡すエンジン（evaluate。PC アプリは ShogiHome に登録したエンジン）に読ませる
import { explainPv, type StudyWords } from "./study";
import { notation, type Position, type Side } from "./shogi";
import { toMove } from "./drill";
import { posKey, type Study, type StudyCandidate } from "./study-data";
import type { Lang } from "./sets/types";

/** 局面の候補手（手番の側から見た評価値。先頭が最善）と、どこから引いたか */
export type EvalInfo = { cands: StudyCandidate[]; source: "data" | "engine"; engine: string };

/** 埋め込む側が渡すエンジン。初手からの手順（短い形）の局面を読み、候補手を返す。使えなければ null */
export type Evaluate = (kifu: string[]) => Promise<{ engine: string; candidates: StudyCandidate[] } | null>;

/** positions[i]（kifu を i 手指した局面）の候補手を、解説のデータから探す。
 *  その局面がデータになくても、1 つ前の局面の候補に kifu[i-1] があれば、その評価値と読み筋を使う（最善手は読み筋の先頭） */
export function fromStudies(studies: Study[], positions: Position[], kifu: string[], i: number): EvalInfo | null {
  const key = posKey(positions[i]!);
  for (const s of studies) {
    const c = s.pos[key];
    if (c?.length) return { cands: c, source: "data", engine: s.engine };
  }
  if (i === 0) return null;
  const prev = posKey(positions[i - 1]!);
  for (const s of studies) {
    const hit = s.pos[prev]?.find((c) => c[0] === kifu[i - 1]);
    if (!hit) continue;
    const pv = hit[2] ? hit[2].split(" ") : [];
    return { cands: [[pv[0] ?? "", -hit[1], pv.slice(1).join(" ")]], source: "data", engine: s.engine };
  }
  return null;
}

/** 手番の側から見た評価値を、me の側から見た値にする */
export const forSide = (score: number, p: Position, me: Side) => (p.side === me ? score : -score);

export type MoveReport = {
  /** 指した側 */
  mover: Side;
  /** me から見た、指す前・指したあとの評価値と、その差 */
  before: number | null;
  after: number | null;
  delta: number | null;
  /** 指した側から見て、最善手より何点低いか（最善なら 0） */
  loss: number | null;
  /** 指す前の局面の最善手（短い形）。指した手が最善なら undefined */
  best?: string;
};

/** before の局面で move を指して after の局面になったときの評価。info は各局面の候補手（なければ null） */
export function reportMove(before: Position, move: string, bInfo: EvalInfo | null, aInfo: EvalInfo | null, me: Side): MoveReport {
  const mover = before.side;
  const top = bInfo?.cands[0];
  const bestScore = top && top[0] ? top[1] : null;
  const hit = bInfo?.cands.find((c) => c[0] === move);
  // 指したあとの評価値（指した側から見て）。今の局面の読みを優先し、なければ指す前の候補の値
  const after = aInfo?.cands[0] ? -aInfo.cands[0][1] : hit ? hit[1] : null;
  const toMe = (s: number | null) => (s == null ? null : mover === me ? s : -s);
  const isBest = !!top && top[0] === move;
  const loss = isBest ? 0 : bestScore != null && after != null ? Math.max(0, bestScore - after) : null;
  const b = toMe(bestScore), a = toMe(after);
  return { mover, before: b, after: a, delta: b != null && a != null ? a - b : null, loss, best: isBest || !top?.[0] ? undefined : top[0] };
}

/** 落とした評価値 → 判定（0 最善とほぼ同じ・1 これでもよい・2 少し損・3 悪い手）。「流れと解説」と同じ区切り */
export const verdictOf = (loss: number) => (loss <= 30 ? 0 : loss <= 100 ? 1 : loss <= 300 ? 2 : 3);

export type TipWords = {
  head: string; best: string; close: string; better: string; plan: string; strategy: string; notBest: string; altLine: string; none: string;
};

export const TIP_WORDS: Record<Lang, TipWords> = {
  ja: {
    head: "TIPS：{move} はなぜ？",
    best: "ほかの手は悪くなる。次に良い {alt} でも {d} 下がる。",
    better: "次に良い {alt} より {d} 良い。",
    close: "{alt} でもほぼ同じ（差 {d}）。どちらを選んでもよい。",
    altLine: "代わりに {seq} と進むと、{result}",
    plan: "この手から {seq} と進むと、{result}",
    strategy: "最善の {best} より {d} 低いが、この戦法にするための作戦の手。",
    notBest: "エンジンの最善は {best}（{d} 高い）。",
    none: "この局面は解説のデータにないので、理由は出せない。",
  },
  en: {
    head: "TIPS: why {move}?",
    best: "Other moves are worse: even the next best, {alt}, is {d} lower.",
    better: "{d} better than the next best, {alt}.",
    close: "{alt} is about as good (difference {d}); either is fine.",
    altLine: "Instead, after {seq}: {result}",
    plan: "From this move, after {seq}: {result}",
    strategy: "{d} below the best ({best}), but this is the strategic move that chooses this opening.",
    notBest: "The engine's best is {best} ({d} higher).",
    none: "This position is not in the analysis data, so no reason can be shown.",
  },
  zh: {
    head: "TIPS：为什么走 {move}？",
    best: "其他着法都会变差。就算是次善的 {alt} 也会低 {d}。",
    better: "比次善的 {alt} 高 {d}。",
    close: "{alt} 也差不多（差 {d}），选哪个都可以。",
    altLine: "如果改走，按 {seq} 进行，{result}",
    plan: "从这步开始按 {seq} 进行，{result}",
    strategy: "比最善的 {best} 低 {d}，但这是为了走成这个战法的作战着法。",
    notBest: "引擎的最善是 {best}（高 {d}）。",
    none: "这个局面不在解说的数据里，无法给出理由。",
  },
};

const fillT = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
/** TIPS の読み筋は先の 6 手まで */
const TIP_PLIES = 6;

/** before の局面で move を指した理由を、候補手から文にする。
 *  info は指す前の局面、after は指したあとの局面の候補手（指した手が指す前の候補にないときに、評価値と読み筋を補う）。
 *  hand は手書きの説明（作戦の手など）、strategy はその戦法を選ぶための手か */
export function tipLines(o: { before: Position; move: string; info: EvalInfo | null; after?: EvalInfo | null; hand?: string; strategy?: boolean }, sw: StudyWords, tw: TipWords): string[] {
  const out: string[] = [];
  if (o.hand) out.push(o.hand);
  const c = o.info?.cands.filter((x) => x[0]) ?? [];
  const a = o.after?.cands[0];
  const hit: StudyCandidate | undefined =
    c.find((x) => x[0] === o.move) ?? (a && a[0] ? [o.move, -a[1], [a[0], ...(a[2] ? a[2].split(" ") : [])].join(" ")] : undefined);
  if (!hit) {
    if (!o.hand) out.push(tw.none);
    return out;
  }
  const me = o.before.side;
  const name = (s: string) => notation(o.before.side, toMove(o.before, s), -1);
  const pvOf = (x: StudyCandidate) => [x[0], ...(x[2] ? x[2].split(" ") : [])].slice(0, TIP_PLIES);
  if (c[0]?.[0] === o.move) {
    const alt = c[1];
    if (alt) {
      const d = hit[1] - alt[1];
      if (d >= 100) {
        out.push(fillT(tw.best, { alt: name(alt[0]), d }));
        const ex = explainPv(o.before, pvOf(alt), me, sw);
        out.push(fillT(tw.altLine, { seq: ex.seq, result: ex.text }));
      } else if (d >= 30) out.push(fillT(tw.better, { alt: name(alt[0]), d }));
      else out.push(fillT(tw.close, { alt: name(alt[0]), d }));
    }
  } else if (c[0]) {
    const d = c[0][1] - hit[1];
    if (d > 0) out.push(fillT(o.strategy && d > 30 ? tw.strategy : tw.notBest, { best: name(c[0][0]), d }));
  }
  const pv = pvOf(hit);
  if (pv.length > 1) {
    const ex = explainPv(o.before, pv, me, sw);
    out.push(fillT(tw.plan, { seq: ex.seq, result: ex.text }));
  }
  return out;
}

/** 評価値を「+120」の形にする。詰みは ±30000 */
export const signedScore = (n: number) => (n > 0 ? `+${n}` : String(n));

export type FreeWords = typeof FREE_JA;

const FREE_JA = {
  freeBtn: "自由に指す（検討）",
  freeTitle: "検討：自由に指す",
  freeHelp: "盤の駒を動かして、好きな手を指せる。指すたびに、評価値（自分から見て。＋なら自分が良い）がどう変わったかと、その手の判定を出す。",
  freeTurn: "{side}の番。好きな手を指してください",
  freeThinking: "相手の番。エンジンが考えている…",
  freeBase: "{n}手目の局面から分かれた",
  back1: "◀ 1手戻る", fwd1: "1手進む ▶", toBase: "分かれた局面へ", exitBattle: "戦闘にもどる", exitStudy: "解説にもどる",
  oppAuto: "相手の手：自動", oppSelf: "相手の手：自分で指す", oppToggle: "押すと「自動」と「自分で指す」が切り替わる",
  advance: "▶ 進める",
  waitOpp: "{enemy}の番：{move}。その駒を動かすか「▶ 進める」",
  waitMine: "{move} と進める（覚えなくてよい手）。その駒を動かすか「▶ 進める」",
  deviate: "手順（{move}）から外れた。ここからは自由に指せる。",
  missFree: "（「自由に指す」で、いまの手のまま先を試せる）",
  evalNone: "評価値なし（解説のデータにない局面）",
  evalWait: "エンジンが読んでいる…",
  evalErr: "エンジンで読めなかった",
  lastMove: "{who}の {move}：{before} → {after}（{delta}）",
  lastMoveNo: "{who}の {move}：評価値なし",
  bestWas: "最善は {best}",
  you: "自分", opp: "相手",
  srcData: "評価値は解説のデータ（{engine}）から。",
  srcEngine: "評価値はエンジン（{engine}）で読んだ値。",
  noEngine: "解説のデータにない局面は評価値が出ない（PC アプリでは、ShogiHome に登録したエンジンで読む）。",
  engineMoved: "相手（エンジン）は {move}",
  noReply: "この局面は読みがないので、相手の手も自分で指してください。",
  moves: "指した手",
};

export const FREE_WORDS: Record<Lang, FreeWords> = {
  ja: FREE_JA,
  en: {
    freeBtn: "Play freely (analyse)",
    freeTitle: "Analysis: play freely",
    freeHelp: "Move any piece and play any move. After each move you see how the evaluation (from your side; + means you are better) changed and how good the move was.",
    freeTurn: "{side} to play. Play any move",
    freeThinking: "Opponent to play. The engine is thinking…",
    freeBase: "Branched off at move {n}",
    back1: "◀ Back", fwd1: "Forward ▶", toBase: "Back to the branch", exitBattle: "Back to the fight", exitStudy: "Back to the notes",
    oppAuto: "Opponent: automatic", oppSelf: "Opponent: I move", oppToggle: "Switches between automatic and moving the opponent's pieces yourself",
    advance: "▶ Continue",
    waitOpp: "{enemy} to play: {move}. Move that piece or press \"▶ Continue\"",
    waitMine: "Continue with {move} (no need to memorise). Move that piece or press \"▶ Continue\"",
    deviate: "You left the line (it was {move}). From here you can play freely.",
    missFree: "(\"Play freely\" lets you continue with the move you just tried)",
    evalNone: "No evaluation (this position is not in the analysis data)",
    evalWait: "The engine is thinking…",
    evalErr: "The engine could not analyse this",
    lastMove: "{who} {move}: {before} → {after} ({delta})",
    lastMoveNo: "{who} {move}: no evaluation",
    bestWas: "Best was {best}",
    you: "You:", opp: "Opponent:",
    srcData: "Evaluations come from the analysis data ({engine}).",
    srcEngine: "Evaluations were computed by the engine ({engine}).",
    noEngine: "Positions outside the analysis data have no evaluation (the desktop app analyses them with the engine registered in ShogiHome).",
    engineMoved: "The opponent (engine) played {move}",
    noReply: "There is no analysis for this position, so please move the opponent's pieces yourself.",
    moves: "Moves played",
  },
  zh: {
    freeBtn: "自由走（研究）",
    freeTitle: "研究：自由走",
    freeHelp: "可以移动棋盘上的棋子，走任何着法。每走一步，都会显示评估值（从自己一方看，＋表示自己好）怎样变化，以及这步棋的评价。",
    freeTurn: "轮到{side}。请走任意着法",
    freeThinking: "轮到对方。引擎正在思考…",
    freeBase: "从第 {n} 手的局面分出",
    back1: "◀ 后退一手", fwd1: "前进一手 ▶", toBase: "回到分出的局面", exitBattle: "回到战斗", exitStudy: "回到解说",
    oppAuto: "对方的着法：自动", oppSelf: "对方的着法：自己走", oppToggle: "点一下在“自动”和“自己走”之间切换",
    advance: "▶ 继续",
    waitOpp: "轮到{enemy}：{move}。移动那个棋子或点“▶ 继续”",
    waitMine: "按 {move} 继续（不用记的着法）。移动那个棋子或点“▶ 继续”",
    deviate: "离开了手顺（应为 {move}）。从这里可以自由走。",
    missFree: "（点“自由走”，可以按刚才的着法继续试下去）",
    evalNone: "没有评估值（这个局面不在解说的数据里）",
    evalWait: "引擎正在计算…",
    evalErr: "引擎无法计算",
    lastMove: "{who}的 {move}：{before} → {after}（{delta}）",
    lastMoveNo: "{who}的 {move}：没有评估值",
    bestWas: "最善是 {best}",
    you: "自己", opp: "对方",
    srcData: "评估值来自解说的数据（{engine}）。",
    srcEngine: "评估值是引擎（{engine}）算出来的。",
    noEngine: "不在解说数据里的局面没有评估值（PC 应用会用 ShogiHome 里登记的引擎来计算）。",
    engineMoved: "对方（引擎）走了 {move}",
    noReply: "这个局面没有读法，请自己走对方的着法。",
    moves: "走过的着法",
  },
};

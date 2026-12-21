// 定跡セットの「流れと解説」。手順の先をエンジンの読みで中盤の終わりまで伸ばし、1 手ずつ盤で見せる。
// 局面ごとに「ここで別の手ならどうなるか」を、エンジンの候補手と読み筋から説明する（駒の取り合い・成り込み・王手・評価値）。
// データは scripts/study.ts が作る（src/sets/<id>-study.ts）。形は src/study-data.ts
import { replay, toMove } from "./drill";
import { inCheck, kindOf, makeMove, notation, clonePosition, type Position, type Side } from "./shogi";
import { posKey, type Study, type StudyCandidate } from "./study-data";
import type { Lang, Line, OpeningSet, Text } from "./sets/types";
import { boardHtml, type TreeWords } from "./tree";

const first = (s: string) => s.split("|")[0]!;

/** 手順に、エンジンで伸ばした手をつないだもの */
export const fullMoves = (line: Line, study?: Study) => [...line.moves.map(first), ...(study?.cont[line.id] ?? [])];

/** 局面 p の候補手 */
export const candidatesAt = (study: Study | undefined, p: Position): StudyCandidate[] => study?.pos[posKey(p)] ?? [];

/** 要所: 伸ばした手のうち、振り飛車側の手で、第 1 候補と第 2 候補の差が GAP 以上の手（手数は 1 から） */
export const KEY_GAP = 150;
export function keyPlies(line: Line, study?: Study): number[] {
  if (!study) return [];
  const moves = fullMoves(line, study);
  const { positions } = replay(moves);
  const out: number[] = [];
  for (let i = line.moves.length; i < moves.length; i++) {
    if (i % 2 !== line.side) continue;
    const c = candidatesAt(study, positions[i]!);
    if (c.length > 1 && c[0]![0] === moves[i] && c[0]![1] - c[1]![1] >= KEY_GAP) out.push(i + 1);
  }
  return out;
}

const VALUE = [0, 1, 3, 4, 5, 6, 8, 10, 0];
const base = (code: number) => {
  const k = kindOf(code);
  return k > 8 ? k - 8 : k;
};

export type StudyWords = {
  open: string; title: string; practice: string; back: string;
  first: string; prev: string; next: string; last: string;
  plyOf: string; evalLabel: string; evalWords: [string, string, string, string, string]; evalWordsBad: [string, string, string, string, string];
  you: string; opp: string; mine: string; theirs: string;
  best: string; worse: string; strategy: string; engineFrom: string; key: string; answer: string;
  altMine: string; altOpp: string; mainline: string; none: string;
  verdict: [string, string, string, string]; oppVerdict: [string, string, string];
  reply: string; seq: string; tookBoth: string; tookMine: string; tookTheirs: string; and: string;
  plus: string; minus: string; even: string; quiet: string; promoMine: string; promoOpp: string; check: string;
  pieces: string[]; capture: string; promote: string; giveCheck: string; seeLine: string; endBoard: string; moves: string; sep: string; stop: string;
  howto: string; altScore: string; better: string; lower: string; same: string;
  howtoTitle: string; startPos: string; plyMove: string; endOfLine: string; flow: string; result: string; tryBtn: string; trying: string; backToMain: string;
  trialKicker: string; trialNote: string; replyLabel: string; evalShort: string; oppBetter: string; youBetter: string; evenMark: string;
  freeBtn: string;
};

export const STUDY_WORDS: Record<Lang, StudyWords> = {
  ja: {
    open: "流れと解説", title: "{name} ／ {line}", practice: "この手順を練習する", back: "一覧へ",
    first: "最初へ", prev: "1手戻る", next: "1手進む", last: "最後へ",
    plyOf: "{n}手目 ／ {total}手", evalLabel: "評価値（自分から見て）{score}：{word}",
    evalWords: ["互角", "自分が少し良い", "自分が良い", "自分が優勢", "自分が勝勢"],
    evalWordsBad: ["互角", "相手が少し良い", "相手が良い", "相手が優勢", "相手が勝勢"],
    you: "自分", opp: "相手", mine: "自分の手", theirs: "相手の手",
    best: "最善手", worse: "最善の {best} より {d} 低い", strategy: "（この戦法を選ぶための作戦の手）",
    engineFrom: "ここから先は定跡の手順ではなく、エンジン（{engine}）が両者に最善を指させた読み。",
    key: "★要所：ほかの手だと {d} 以上悪くなるので、練習で答える手", answer: "★この手順の答え",
    altMine: "{n}手目（あなたの番）：本線は {move}。ほかの手を指すと？",
    altOpp: "{n}手目（相手の番）：本線は {move}。相手がほかの手で来たら？",
    mainline: "本線", none: "ほかに有力な手はない（エンジンの候補が 1 つだけ）。",
    verdict: ["最善とほぼ同じ", "これでもよい", "少し損", "悪い手"],
    oppVerdict: ["相手にとって損な手（こちらが得）", "これも有力", "相手にとって良い手（気をつける）"],
    reply: "→ 応手 {move}", seq: "{moves} と進むと、", tookBoth: "自分は{a}を、相手は{b}を取り、{net}", tookMine: "自分が{a}を取り、{net}", tookTheirs: "相手に{b}を取られ、{net}", and: "・",
    plus: "駒得", minus: "駒損", even: "駒の損得はない",
    quiet: "駒の取り合いはない。評価値の差は、駒の働きや玉の堅さの差", promoMine: "自分の{p}が成る", promoOpp: "相手の{p}が成り込む", check: "王手をかけられる",
    pieces: ["", "歩", "香", "桂", "銀", "金", "角", "飛"], capture: "{p}を取る", promote: "成る", giveCheck: "王手",
    seeLine: "この先の手順を見る", endBoard: "読み筋の最後の局面", moves: "手順", sep: "、", stop: "。",
    howto: "◀ ▶（または ← → キー）で 1 手ずつ進む。下の「ほかの手なら」に、ここで別の手を選んだときの進み方と結果を出す。評価値は自分から見た値で、＋なら自分が良い（およそ 150 以内は互角）。★は覚える手（練習で答える手）。破線の手はエンジンの読み。",
    altScore: "評価値 {score}（本線より {gap}）", better: "{d} 高い", lower: "{d} 低い", same: "同じ",
    howtoTitle: "この画面の見方", startPos: "開始の局面", plyMove: "{n}手目", endOfLine: "ここでこの手順はおわり。", flow: "進み方", result: "結果", tryBtn: "盤で見る",
    trying: "試し中：{move} から（{n}／{total}手）", backToMain: "本線に戻る", trialKicker: "別の手を試している（エンジンの読み筋）", trialNote: "◀ ▶ で進め、「本線に戻る」で元の手順に戻る。評価値はこの読み筋の結果。",
    replyLabel: "→ こちらは", evalShort: "評価値", oppBetter: "相手が良い", youBetter: "自分が良い", evenMark: "互角",
    freeBtn: "この局面から自分で指す",
  },
  en: {
    open: "Flow & notes", title: "{name} / {line}", practice: "Practise this line", back: "Back to list",
    first: "Start", prev: "Back", next: "Forward", last: "End",
    plyOf: "move {n} / {total}", evalLabel: "Evaluation (your side) {score}: {word}",
    evalWords: ["even", "you are slightly better", "you are better", "you are clearly better", "you are winning"],
    evalWordsBad: ["even", "they are slightly better", "they are better", "they are clearly better", "they are winning"],
    you: "you", opp: "opp.", mine: "your move", theirs: "opponent's move",
    best: "best move", worse: "{d} below the best ({best})", strategy: " (a strategic move that chooses this opening)",
    engineFrom: "From here on this is not opening theory but the engine ({engine}) playing best moves for both sides.",
    key: "★ Key move: anything else is {d}+ worse, so it is asked in practice", answer: "★ The answer of this line",
    altMine: "Move {n} is yours. The main line is {move}. If you play something else:",
    altOpp: "Move {n} is the opponent's. The main line is {move}. If they play something else:",
    mainline: "main line", none: "No other strong move (the engine had only one candidate).",
    verdict: ["as good as the best", "also fine", "slightly worse", "a bad move"],
    oppVerdict: ["bad for them (good for you)", "also strong", "good for them (be careful)"],
    reply: "→ reply {move}", seq: "After {moves}, ", tookBoth: "you take {a} and they take {b}: {net}", tookMine: "you take {a}: {net}", tookTheirs: "they take {b}: {net}", and: ", ",
    plus: "you gain material", minus: "you lose material", even: "material is even",
    quiet: "no pieces are traded; the difference is in piece activity and king safety", promoMine: "your {p} promotes", promoOpp: "their {p} promotes", check: "you get checked",
    pieces: ["", "pawn", "lance", "knight", "silver", "gold", "bishop", "rook"], capture: "takes a {p}", promote: "promotes", giveCheck: "check",
    seeLine: "See this line", endBoard: "Position at the end of the line", moves: "Moves", sep: "; ", stop: ".",
    howto: "Use ◀ ▶ (or the ← → keys) to step one move at a time. \"If you play something else\" below shows how the game goes and how it ends up if another move is chosen here. Evaluations are from your side: + means you are better (within about 150 is even). ★ marks moves to remember (asked in practice). Dashed moves are the engine's line.",
    altScore: "evaluation {score} ({gap} the main line)", better: "{d} above", lower: "{d} below", same: "same as",
    howtoTitle: "How to read this screen", startPos: "Starting position", plyMove: "Move {n}", endOfLine: "This line ends here.", flow: "How it goes", result: "Result", tryBtn: "Show on board",
    trying: "Trying {move} ({n}/{total})", backToMain: "Back to main line", trialKicker: "Trying another move (engine line)", trialNote: "Step with ◀ ▶; \"Back to main line\" returns to the line. The evaluation is the result of this engine line.",
    replyLabel: "→ you reply", evalShort: "Evaluation", oppBetter: "they are better", youBetter: "you are better", evenMark: "even",
    freeBtn: "Play on from here yourself",
  },
  zh: {
    open: "流程与解说", title: "{name} ／ {line}", practice: "练习这条手顺", back: "返回列表",
    first: "开头", prev: "后退一手", next: "前进一手", last: "最后",
    plyOf: "第 {n} 手 ／ 共 {total} 手", evalLabel: "评估值（自己一方）{score}：{word}",
    evalWords: ["均势", "自己稍好", "自己较好", "自己优势", "自己胜势"],
    evalWordsBad: ["均势", "对方稍好", "对方较好", "对方优势", "对方胜势"],
    you: "自己", opp: "对方", mine: "自己的着法", theirs: "对方的着法",
    best: "最善手", worse: "比最善的 {best} 低 {d}", strategy: "（为了选择这个战法的作战着法）",
    engineFrom: "从这里开始不是定式，而是引擎（{engine}）让双方都走最善的读法。",
    key: "★要点：走别的着法会差 {d} 以上，练习时要回答", answer: "★这条手顺的答案",
    altMine: "第 {n} 手轮到你。主线是 {move}。如果走别的：",
    altOpp: "第 {n} 手轮到对方。主线是 {move}。如果对方走别的：",
    mainline: "主线", none: "没有其他有力的着法（引擎只有一个候选）。",
    verdict: ["和最善差不多", "这样也可以", "稍亏", "坏棋"],
    oppVerdict: ["对对方不利（我方得利）", "也是有力的着法", "对对方有利（要小心）"],
    reply: "→ 应手 {move}", seq: "按 {moves} 进行，", tookBoth: "自己吃掉{a}，对方吃掉{b}，{net}", tookMine: "自己吃掉{a}，{net}", tookTheirs: "被对方吃掉{b}，{net}", and: "・",
    plus: "得子", minus: "亏子", even: "子力没有得失",
    quiet: "没有交换棋子，评估值的差来自棋子的效率和王的坚固程度", promoMine: "自己的{p}升变", promoOpp: "对方的{p}冲进来升变", check: "被将军",
    pieces: ["", "步", "香", "桂", "银", "金", "角", "飞"], capture: "吃{p}", promote: "升变", giveCheck: "将军",
    seeLine: "查看这条手顺", endBoard: "读法最后的局面", moves: "手顺", sep: "，", stop: "。",
    howto: "用 ◀ ▶（或 ← → 键）一手一手前进。下面的“如果走别的”会列出在这里选别的着法时的进行和结果。评估值是从自己一方看的，＋表示自己好（大约 150 以内算均势）。★是要记的着法（练习时要回答）。虚线框的着法是引擎的读法。",
    altScore: "评估值 {score}（比主线{gap}）", better: "高 {d}", lower: "低 {d}", same: "相同",
    howtoTitle: "这个画面的看法", startPos: "开始局面", plyMove: "第 {n} 手", endOfLine: "这条手顺到此结束。", flow: "进行", result: "结果", tryBtn: "在棋盘上看",
    trying: "试走中：从 {move} 开始（{n}／{total} 手）", backToMain: "回到主线", trialKicker: "正在试走别的着法（引擎读法）", trialNote: "用 ◀ ▶ 前进，点“回到主线”回到原来的手顺。评估值是这条读法的结果。",
    replyLabel: "→ 我方应", evalShort: "评估值", oppBetter: "对方好", youBetter: "自己好", evenMark: "均势",
    freeBtn: "从这个局面自己走",
  },
};

const fillS = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** 評価値（自分から見て）を言葉にする */
export function evalWord(score: number, w: StudyWords) {
  const a = Math.abs(score);
  const i = a < 150 ? 0 : a < 400 ? 1 : a < 800 ? 2 : a < 1500 ? 3 : 4;
  return (score > 0 ? w.evalWords : w.evalWordsBad)[i]!;
}

/** start から moves を指したときの出来事（駒の取り合い・成り・王手）を文にする。me は自分の側 */
export function explainPv(start: Position, moves: string[], me: Side, w: StudyWords): { seq: string; text: string; end: Position; lastTo: number } {
  const pos = clonePosition(start);
  const got: [number[], number[]] = [[], []];
  const promos: string[] = [];
  let checked = false;
  const labels: string[] = [];
  let prevTo = -1;
  for (const s of moves) {
    const m = toMove(pos, s);
    const side = pos.side;
    labels.push(notation(side, m, prevTo));
    if (m.capture) got[side].push(base(m.capture));
    if (m.promote) promos.push(fillS(side === me ? w.promoMine : w.promoOpp, { p: w.pieces[m.piece]! }));
    makeMove(pos, m);
    if (side !== me && inCheck(pos, me)) checked = true;
    prevTo = m.to;
  }
  const opp = (1 - me) as Side;
  const list = (ks: number[]) => ks.sort((a, b) => VALUE[b]! - VALUE[a]!).map((k) => w.pieces[k]).join(w.and);
  const parts: string[] = [];
  const netV = got[me].reduce((a, k) => a + VALUE[k]!, 0) - got[opp].reduce((a, k) => a + VALUE[k]!, 0);
  const net = netV > 0 ? w.plus : netV < 0 ? w.minus : w.even;
  const a = list(got[me]), b = list(got[opp]);
  if (got[me].length || got[opp].length) parts.push(fillS(got[me].length && got[opp].length ? w.tookBoth : got[me].length ? w.tookMine : w.tookTheirs, { a, b, net }));
  parts.push(...promos);
  if (checked) parts.push(w.check);
  if (!got[0].length && !got[1].length && !promos.length) parts.push(w.quiet);
  return { seq: labels.join(" "), text: parts.join(w.sep) + w.stop, end: pos, lastTo: prevTo };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type StudyView = { open(set: OpeningSet, line: Line, ply?: number): void };

/** 別の手を盤で試している間の状態。start の局面から moves を指す */
type Trial = { start: number; moves: string[]; positions: Position[]; mvs: ReturnType<typeof replay>["moves"]; at: number; title: string; score: number; result: string };

/** 「流れと解説」の画面を host に作る */
export function mountStudy(
  host: HTMLElement,
  o: {
    lang: Lang;
    tree: TreeWords;
    study: (set: OpeningSet) => Study | undefined;
    names: (set: OpeningSet) => Map<string, Text>;
    onPractice: (set: OpeningSet, line: Line) => void;
    onBack: () => void;
    /** いまの局面から自分で自由に指す（kifu は初手からの手順、ply は何手指した局面か） */
    onFree?: (set: OpeningSet, line: Line, kifu: string[], ply: number) => void;
    /** いまの局面をほかのアプリで開く（なければボタンを出さない） */
    open?: { label: string; fn: (kifu: string[], ply: number, title: string) => void };
  },
): StudyView {
  const w = STUDY_WORDS[o.lang];
  let set: OpeningSet, line: Line, study: Study | undefined, moves: string[] = [];
  let positions: Position[] = [], mvs: ReturnType<typeof replay>["moves"] = [], keys = new Set<number>(), ply = 0;
  let trial: Trial | null = null;
  /** 今出している「ほかの手」。盤で見るボタンの番号で引く */
  let altData: { move: string; pv: string[]; title: string; score: number; result: string }[] = [];

  host.innerHTML = `
    <div class="fd-st-top">
      <p class="fd-title"></p>
      <button type="button" data-st="back">${esc(w.back)}</button>
    </div>
    <details class="fd-st-howto"><summary>${esc(w.howtoTitle)}</summary><p>${esc(w.howto)}</p></details>
    <div class="fd-st-grid">
      <div class="fd-st-left">
        <div class="fd-st-trial" hidden><span></span><button type="button" data-st="untry">${esc(w.backToMain)}</button></div>
        <div class="fd-st-board"></div>
        <p class="fd-st-nav">
          <button type="button" data-st="first" aria-label="${esc(w.first)}">⏮</button>
          <button type="button" data-st="prev" aria-label="${esc(w.prev)}">◀</button>
          <span class="fd-st-ply"></span>
          <button type="button" data-st="next" aria-label="${esc(w.next)}">▶</button>
          <button type="button" data-st="last" aria-label="${esc(w.last)}">⏭</button>
        </p>
        ${o.onFree ? `<p class="fd-st-free"><button type="button" class="fd-primary" data-st="free">${esc(w.freeBtn)}</button></p>` : ""}
        <div class="fd-st-eval">
          <p class="fd-st-evaltext"></p>
          <div class="fd-st-bar"><span></span></div>
          <p class="fd-st-barlabels"><span>${esc(w.oppBetter)}</span><span>${esc(w.evenMark)}</span><span>${esc(w.youBetter)}</span></p>
        </div>
      </div>
      <div class="fd-st-right">
        <section class="fd-st-now" aria-live="polite"></section>
        <section class="fd-st-alts"></section>
      </div>
    </div>
    <details class="fd-st-list" open><summary>${esc(w.moves)}</summary><ol class="fd-st-moves"></ol></details>
    <p class="fd-actions">
      <button type="button" class="fd-primary" data-st="practice">${esc(w.practice)}</button>
      <button type="button" data-st="back">${esc(w.back)}</button>
      ${o.open ? `<button type="button" data-st="open-ext">${esc(o.open.label)}</button>` : ""}
    </p>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => host.querySelector<T>(s)!;

  const me = () => line.side;
  const mine = (i: number) => i % 2 === me();
  /** 手番の側から見た評価値を、自分から見た値にする */
  const forMe = (score: number, p: Position) => (p.side === me() ? score : -score);
  const label = (i: number) => notation(positions[i]!.side, mvs[i]!, i ? mvs[i - 1]!.to : -1);
  const plain = (p: Position, s: string) => notation(p.side, toMove(p, s), -1);
  const moveHtml = (text: string, isMine: boolean) => `<strong class="fd-tr-m${isMine ? " mine" : ""}">${esc(text)}</strong>`;

  /** 指した手の印（駒を取る・成る・王手） */
  const tagsOf = (after: Position, m: ReturnType<typeof replay>["moves"][number]) => {
    const tags: string[] = [];
    if (m.capture) tags.push(fillS(w.capture, { p: w.pieces[base(m.capture)]! }));
    if (m.promote) tags.push(w.promote);
    if (inCheck(after, after.side)) tags.push(w.giveCheck);
    return tags.length ? ` <span class="fd-st-tags">${esc(tags.join(" ・ "))}</span>` : "";
  };

  /** k 手目（1 から）の手の説明 */
  const nowHtml = (k: number) => {
    if (k === 0) return `<p class="fd-st-move">${esc(w.startPos)}</p>`;
    const i = k - 1;
    const before = positions[i]!;
    const m = mvs[i]!;
    const out: string[] = [];
    const who = mine(i) ? w.mine : w.theirs;
    out.push(`<p class="fd-st-kicker">${esc(fillS(w.plyMove, { n: k }))} ・ ${esc(who)}</p>`);
    out.push(`<p class="fd-st-move">${moveHtml(label(i), mine(i))}${tagsOf(positions[k]!, m)}</p>`);
    const name = o.names(set).get(moves.slice(0, k).join(","));
    if (name) out.push(`<p class="fd-st-name">${esc(name[o.lang])}</p>`);
    const c = candidatesAt(study, before);
    if (c.length) {
      const hit = c.find((x) => x[0] === moves[i]);
      if (c[0]![0] === moves[i]) out.push(`<p class="fd-st-q"><span class="fd-st-verdict good">${esc(w.best)}</span></p>`);
      else if (hit) {
        const d = c[0]![1] - hit[1];
        // 戦法を選ぶための作戦の手は、少し評価値が下がっても指す
        const strategic = mine(i) && i < line.moves.length && d > 50 && !!set.strategy?.includes(moves[i]!);
        out.push(`<p class="fd-st-q">${esc(fillS(w.worse, { best: plain(before, c[0]![0]), d }))}${strategic ? esc(w.strategy) : ""}</p>`);
      }
    }
    if (k === line.moves.length) out.push(`<div class="fd-st-box answer"><p class="fd-st-boxhead">${esc(w.answer)}</p><p>${esc(line.why[o.lang])}</p></div>`);
    if (keys.has(k)) {
      const d = c.length > 1 ? c[0]![1] - c[1]![1] : KEY_GAP;
      out.push(`<div class="fd-st-box key"><p>${esc(fillS(w.key, { d }))}</p></div>`);
    }
    if (k === line.moves.length + 1 && study) out.push(`<p class="fd-st-engine">${esc(fillS(w.engineFrom, { engine: study.engine }))}</p>`);
    return out.join("");
  };

  /** 同じセットで、k 手目までが同じで k+1 手目が move の手順 */
  const lineVia = (k: number, move: string) =>
    set.lines.find((l) => {
      if (l === line) return false;
      const f = fullMoves(l, study);
      return f.length > k && f[k] === move && moves.slice(0, k).every((m, j) => f[j] === m);
    });

  const altItem = (p: Position, move: string, head: string, verdict: string, tone: string, score: number, diff: number, pv: string[], link?: Line) => {
    const ex = explainPv(p, [move, ...pv], me(), w);
    const gap = diff > 0 ? fillS(w.better, { d: diff }) : diff < 0 ? fillS(w.lower, { d: -diff }) : w.same;
    const n = altData.push({ move, pv, title: plain(p, move), score, result: ex.text }) - 1;
    return `<li class="fd-st-alt ${tone}">
      <p class="fd-st-alt-head">${head} <span class="fd-st-verdict ${tone}">${esc(verdict)}</span></p>
      <p class="fd-st-score">${esc(fillS(w.altScore, { score: signed(score), gap }))}</p>
      <dl class="fd-st-alt-why">
        <dt>${esc(w.flow)}</dt><dd class="fd-st-seq">${esc(ex.seq)}</dd>
        <dt>${esc(w.result)}</dt><dd>${esc(ex.text)}</dd>
      </dl>
      <p class="fd-st-alt-actions">
        <button type="button" data-st="try" data-alt="${n}">${esc(w.tryBtn)}</button>
        ${link ? `<button type="button" class="fd-st-link" data-line="${esc(link.id)}" data-ply="${ply + 1}">${esc(w.seeLine)}：${esc(link.title[o.lang])}</button>` : ""}
      </p>
    </li>`;
  };

  /** 今の局面で、次の手をほかの手にしたらどうなるか */
  const altsHtml = (k: number) => {
    altData = [];
    if (k >= moves.length) return `<p class="fd-meta">${esc(w.endOfLine)}</p>`;
    const p = positions[k]!;
    const c = candidatesAt(study, p);
    const next = moves[k]!;
    const head = fillS(mine(k) ? w.altMine : w.altOpp, { n: k + 1, move: moveHtml(label(k), mine(k)) });
    const items: string[] = [];
    if (mine(k)) {
      const best = c[0]?.[1];
      for (const [m, s, pv] of c.filter((x) => x[0] !== next).slice(0, 4)) {
        const d = best! - s;
        const vi = d <= 30 ? 0 : d <= 100 ? 1 : d <= 300 ? 2 : 3;
        const main = c.find((x) => x[0] === next)?.[1] ?? best!;
        items.push(altItem(p, m, moveHtml(plain(p, m), true), w.verdict[vi]!, ["good", "ok", "warn", "bad"][vi]!, s, s - main, pv ? pv.split(" ") : [], lineVia(k, m)));
      }
    } else {
      // 相手の別の手: 木で分かれる手を先に、エンジンの候補を後に
      const seen = new Set([next]);
      const alts: string[] = [];
      for (const l of set.lines) {
        const f = fullMoves(l, study);
        if (f.length > k && moves.slice(0, k).every((m, j) => f[j] === m) && !seen.has(f[k]!)) {
          seen.add(f[k]!);
          alts.push(f[k]!);
        }
      }
      for (const x of c) if (!seen.has(x[0])) (seen.add(x[0]), alts.push(x[0]));
      const mainAfter = candidatesAt(study, positions[k + 1]!)[0];
      const mainScore = mainAfter ? forMe(mainAfter[1], positions[k + 1]!) : null;
      for (const m of alts.slice(0, 4)) {
        const after = clonePosition(p);
        makeMove(after, toMove(p, m));
        const r = candidatesAt(study, after)[0];
        const fromC = c.find((x) => x[0] === m);
        const reply = r?.[0] ?? fromC?.[2].split(" ")[0];
        const score = r ? forMe(r[1], after) : fromC ? -fromC[1] : null;
        const pv = r ? [r[0], ...(r[2] ? r[2].split(" ") : [])] : fromC?.[2] ? fromC[2].split(" ") : [];
        if (score == null) continue;
        const diff = mainScore == null ? 0 : score - mainScore;
        const vi = diff > 100 ? 0 : diff >= -100 ? 1 : 2;
        const replyTxt = reply ? ` <span class="fd-st-reply">${esc(w.replyLabel)} ${moveHtml(notation(after.side, toMove(after, reply), toMove(p, m).to), true)}</span>` : "";
        items.push(altItem(p, m, `${moveHtml(plain(p, m), false)}${replyTxt}`, w.oppVerdict[vi]!, ["good", "ok", "bad"][vi]!, score, diff, pv, lineVia(k, m)));
      }
    }
    return `<h4 class="fd-st-alts-head">${head}</h4>${items.length ? `<ol class="fd-st-alt-list">${items.join("")}</ol>` : `<p class="fd-meta">${esc(w.none)}</p>`}`;
  };

  const setEval = (s: number | null) => {
    const evalEl = $(".fd-st-eval");
    evalEl.hidden = s == null;
    if (s == null) return;
    $(".fd-st-evaltext").innerHTML = `${esc(w.evalShort)} <strong>${esc(signed(s))}</strong> <span class="fd-st-evalword">${esc(evalWord(s, w))}</span>`;
    // 棒は ±2000 で端まで。真ん中が互角
    const pct = 50 + Math.max(-50, Math.min(50, s / 40));
    $<HTMLElement>(".fd-st-bar > span").style.setProperty("--at", `${pct}%`);
  };

  const navState = (at: number, total: number) => {
    for (const [a, dis] of [["first", at === 0], ["prev", at === 0], ["next", at >= total], ["last", at >= total]] as const) $<HTMLButtonElement>(`[data-st="${a}"]`).disabled = dis;
  };

  const render = () => {
    const trialEl = $(".fd-st-trial");
    trialEl.hidden = !trial;
    host.classList.toggle("trying", !!trial);
    if (trial) {
      // 別の手を試している: 盤は試しの手順、右には指した手と、試しの手順の最後の評価値
      const tr = trial;
      const p = tr.positions[tr.at]!;
      const lastTo = tr.at ? tr.mvs[tr.at - 1]!.to : tr.start ? mvs[tr.start - 1]!.to : -1;
      $(".fd-st-board").innerHTML = boardHtml(p, me(), lastTo, o.tree, true);
      trialEl.querySelector("span")!.textContent = fillS(w.trying, { move: tr.title, n: tr.at, total: tr.moves.length });
      $(".fd-st-ply").textContent = fillS(w.plyOf, { n: tr.start + tr.at, total: tr.start + tr.moves.length });
      setEval(tr.score);
      const rows = tr.moves.map((_, i) => {
        const pos = tr.positions[i]!;
        const txt = notation(pos.side, tr.mvs[i]!, i ? tr.mvs[i - 1]!.to : -1);
        return `<li class="${i + 1 === tr.at ? "now" : ""}${(tr.start + i) % 2 === me() ? " mine" : ""}"><button type="button" data-tgo="${i + 1}">${tr.start + i + 1} ${esc(txt)}</button></li>`;
      });
      const nowMove = tr.at ? `<p class="fd-st-move">${moveHtml(notation(tr.positions[tr.at - 1]!.side, tr.mvs[tr.at - 1]!, tr.at > 1 ? tr.mvs[tr.at - 2]!.to : -1), (tr.start + tr.at - 1) % 2 === me())}${tagsOf(p, tr.mvs[tr.at - 1]!)}</p>` : "";
      $(".fd-st-now").innerHTML = `<p class="fd-st-kicker">${esc(w.trialKicker)}</p>${nowMove}<ol class="fd-st-moves trial">${rows.join("")}</ol><div class="fd-st-box result"><p class="fd-st-boxhead">${esc(w.result)}</p><p>${esc(tr.result)}</p></div><p class="fd-meta">${esc(w.trialNote)}</p>`;
      $(".fd-st-alts").innerHTML = "";
      navState(tr.at, tr.moves.length);
      return;
    }
    const p = positions[ply]!;
    $(".fd-st-board").innerHTML = boardHtml(p, me(), ply ? mvs[ply - 1]!.to : -1, o.tree, true);
    $(".fd-st-ply").textContent = fillS(w.plyOf, { n: ply, total: moves.length });
    const c = candidatesAt(study, p)[0];
    setEval(c ? forMe(c[1], p) : null);
    $(".fd-st-now").innerHTML = nowHtml(ply);
    $(".fd-st-alts").innerHTML = altsHtml(ply);
    host.querySelectorAll<HTMLElement>(".fd-st-list .fd-st-moves li").forEach((li, i) => li.classList.toggle("now", i + 1 === ply));
    navState(ply, moves.length);
  };

  const go = (k: number) => {
    if (trial) trial.at = Math.max(0, Math.min(trial.moves.length, k));
    else ply = Math.max(0, Math.min(moves.length, k));
    render();
  };
  const cur = () => (trial ? trial.at : ply);
  const total = () => (trial ? trial.moves.length : moves.length);

  host.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const btn = t.closest<HTMLElement>("[data-st]");
    const a = btn?.dataset.st;
    if (a === "first") go(0);
    else if (a === "prev") go(cur() - 1);
    else if (a === "next") go(cur() + 1);
    else if (a === "last") go(total());
    else if (a === "practice") o.onPractice(set, line);
    else if (a === "back") o.onBack();
    else if (a === "open-ext") {
      // 別の手を試している間は、その読み筋の局面を開く
      const kifu = trial ? [...moves.slice(0, trial.start), ...trial.moves] : moves;
      o.open?.fn(kifu, trial ? trial.start + trial.at : ply, $(".fd-title").textContent ?? "");
    }
    else if (a === "free") {
      // 別の手を試している間は、その読み筋の局面から
      const kifu = trial ? [...moves.slice(0, trial.start), ...trial.moves] : moves;
      const at = trial ? trial.start + trial.at : ply;
      o.onFree?.(set, line, kifu.slice(0, at), at);
    }
    else if (a === "untry") {
      trial = null;
      render();
    } else if (a === "try") {
      const d = altData[+btn!.dataset.alt!]!;
      const all = [d.move, ...d.pv];
      const r = replay([...moves.slice(0, ply), ...all]);
      trial = { start: ply, moves: all, positions: r.positions.slice(ply), mvs: r.moves.slice(ply), at: 1, title: d.title, score: d.score, result: d.result };
      render();
      $(".fd-st-board").scrollIntoView({ block: "nearest" });
    }
    const jump = t.closest<HTMLElement>("[data-goto]");
    if (jump) {
      trial = null;
      go(+jump.dataset.goto!);
    }
    const tj = t.closest<HTMLElement>("[data-tgo]");
    if (tj) go(+tj.dataset.tgo!);
    const link = t.closest<HTMLElement>(".fd-st-link");
    if (link) view.open(set, set.lines.find((l) => l.id === link.dataset.line)!, +link.dataset.ply!);
  });
  host.addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement).closest("input,textarea,select")) return;
    if (e.key === "ArrowLeft") go(cur() - 1), e.preventDefault();
    if (e.key === "ArrowRight") go(cur() + 1), e.preventDefault();
    if (e.key === "Escape" && trial) (trial = null), render();
  });

  const view: StudyView = {
    open(s, l, at) {
      set = s;
      line = l;
      trial = null;
      study = o.study(s);
      moves = fullMoves(l, study);
      ({ positions, moves: mvs } = replay(moves));
      keys = new Set(keyPlies(l, study));
      $(".fd-title").textContent = fillS(w.title, { name: s.name[o.lang], line: l.title[o.lang] });
      $(".fd-st-list .fd-st-moves").innerHTML = moves
        .map((_, i) => {
          const cls = [mine(i) ? "mine" : "", i >= l.moves.length ? "engine" : "", keys.has(i + 1) || i + 1 === l.moves.length ? "key" : ""].filter(Boolean).join(" ");
          return `<li class="${cls}"><button type="button" data-goto="${i + 1}">${i + 1} ${esc(label(i))}</button></li>`;
        })
        .join("");
      host.tabIndex = -1;
      // 最初は手順の答えの 1 手前（考える局面）から
      go(at ?? l.moves.length - 1);
      host.focus({ preventScroll: true });
    },
  };
  return view;
}

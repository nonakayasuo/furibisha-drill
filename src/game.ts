// RPG 風の見せ方（レベル・経験値・称号・戦闘の文言）。
// 経験値は新しく記録せず、学習の記録（src/srs.ts の history）から毎回数える。前の記録もそのまま経験値になる
import type { Lang, Text } from "./sets";
import type { HistoryEntry, ReviewState } from "./srs";

/** 1 回の練習で得る経験値。一発正解 10、ヒントや間違いのあとの正解 4、よく思い出せたら（q ≥ 4）撃破ボーナス 20 */
export const expOf = (h: Pick<HistoryEntry, "total" | "firstTry" | "quality">) =>
  h.firstTry * 10 + Math.max(0, h.total - h.firstTry) * 4 + (h.quality >= 4 ? 20 : 0);

export const totalExp = (s: ReviewState) => Object.values(s.cards).reduce((sum, c) => sum + c.history.reduce((a, h) => a + expOf(h), 0), 0);

/** レベル L から L+1 に上がるのに要る経験値 */
export const needFor = (level: number) => 40 + 20 * level;

/** 経験値 → レベル（1 から）と、今のレベルでたまった分・次までに要る分 */
export function levelOf(exp: number): { level: number; into: number; need: number } {
  let level = 1;
  let rest = exp;
  while (rest >= needFor(level)) {
    rest -= needFor(level);
    level++;
  }
  return { level, into: rest, need: needFor(level) };
}

/** 称号（このレベルから） */
const TITLES: [number, Text][] = [
  [1, { ja: "見習いの旅人", en: "Apprentice Traveller", zh: "见习旅人" }],
  [3, { ja: "駆け出しの振り飛車党", en: "Fledgling Ranging Rooker", zh: "初出茅庐的振飞车党" }],
  [6, { ja: "一人前の振り飛車党", en: "Seasoned Ranging Rooker", zh: "独当一面的振飞车党" }],
  [10, { ja: "歴戦の振り飛車党", en: "Veteran Ranging Rooker", zh: "身经百战的振飞车党" }],
  [15, { ja: "振り飛車の達人", en: "Ranging Rook Master", zh: "振飞车达人" }],
  [20, { ja: "振り飛車の伝説", en: "Ranging Rook Legend", zh: "振飞车传说" }],
];
export const titleOf = (level: number, lang: Lang) => [...TITLES].reverse().find(([l]) => level >= l)![1][lang];

export const PLAYER_HP = 3;

const ja = {
  traveller: "旅人",
  lv: "Lv {n}", toNext: "次のレベルまで {n} EXP",
  clear: "クリア", due: "今日の復習", fresh: "未踏",
  map: "ワールドマップ", mapHint: "地名を押すと、その土地のクエストが下に出ます。",
  progress: "{a} / {b} クリア", games: "{n} 局",
  today: "今日のクエスト", todayOf: "今日のクエスト：{place}", todayDone: "この土地の今日のクエストはすべて片づいた。地図でほかの土地を選ぶか、下の一覧から好きなクエストを選んで戦える。",
  go: "▶ 冒険に出る",
  menu: "メニュー", menuImport: "▸ 棋譜を持ち込む（KIF・CSA など）", menuBackup: "▸ 冒険の書（記録の書き出し）",
  questsOf: "{place}のクエスト",
  fight: "戦う", tree: "定跡の木（答えと理由つき）",
  q: { new: "！ 未踏", due: "◆ 今日の復習", later: "★ クリア・次回 {date}" },
  kifuPlace: "自分の棋譜の洞窟",
  kifuEmpty: "まだ棋譜がない。メニューの「棋譜を持ち込む」から KIF などを読み込むと、ここにクエストが増える。",
  questN: "クエスト {n}",
  enemyDefault: "相手の作戦", rival: "対局の相手", ghost: "悪手の影",
  hp: "HP", combo: "連続正解", hintsUsed: "ヒント {n} 回",
  enemyNote: "正解の手ごとにダメージ。最後の手まで正解すると撃破。",
  playerNote: "間違えると HP が 1 減る。0 になっても続けられるが、次の復習が早まる。",
  appear: "{enemy}が あらわれた！",
  oppTurn: "{enemy}の番…",
  oppMoved: "{enemy}は {move} と指してきた！",
  oppMovedNamed: "{enemy}は {move}（{name}）と指してきた！",
  yourMove: "どう指す？",
  crit: "会心の一手！ {enemy}に {dmg} のダメージ。",
  hit: "正解。{enemy}に {dmg} のダメージ。",
  miss: "ちがう手だ… HP が 1 減った。もう一度。",
  missEmpty: "ちがう手だ… もう一度。",
  defeated: "{enemy}を倒した！ {exp} EXP を手に入れた。",
  levelUp: "レベルが {n} に上がった！ 称号「{title}」",
  result: "一発正解 {first}／{total}、ヒント {hints} 回。次の復習は {date}。",
  flee: "にげる（地図へ）", backToMap: "地図へもどる", next: "次のクエストへ", again: "もう一度戦う",
};
export type GameWords = typeof ja;

const en: GameWords = {
  traveller: "Traveller",
  lv: "Lv {n}", toNext: "{n} EXP to next level",
  clear: "Cleared", due: "Due today", fresh: "Unexplored",
  map: "World map", mapHint: "Pick a place to see its quests below.",
  progress: "{a} / {b} cleared", games: "{n} game(s)",
  today: "Today's quests", todayOf: "Today's quests: {place}", todayDone: "All of today's quests here are done. Pick another place on the map, or choose any quest from the list below.",
  go: "▶ Set out",
  menu: "Menu", menuImport: "▸ Bring game records (KIF, CSA…)", menuBackup: "▸ Adventure log (export)",
  questsOf: "Quests in {place}",
  fight: "Fight", tree: "Opening tree (with answers and reasons)",
  q: { new: "! Unexplored", due: "◆ Due today", later: "★ Cleared · next {date}" },
  kifuPlace: "Cave of Your Games",
  kifuEmpty: "No game records yet. Load KIF files etc. from \"Bring game records\" in the menu and quests will appear here.",
  questN: "Quest {n}",
  enemyDefault: "Opponent's plan", rival: "Your opponent", ghost: "Shadow of a blunder",
  hp: "HP", combo: "Streak", hintsUsed: "Hints {n}",
  enemyNote: "Each correct move deals damage. Get every move right to win.",
  playerNote: "A wrong move costs 1 HP. At 0 you can carry on, but the next review comes sooner.",
  appear: "{enemy} appears!",
  oppTurn: "{enemy} is thinking…",
  oppMoved: "{enemy} played {move}!",
  oppMovedNamed: "{enemy} played {move} ({name})!",
  yourMove: "Your move?",
  crit: "Critical move! {dmg} damage to {enemy}.",
  hit: "Correct. {dmg} damage to {enemy}.",
  miss: "Not that one… you lose 1 HP. Try again.",
  missEmpty: "Not that one… try again.",
  defeated: "You defeated {enemy}! Gained {exp} EXP.",
  levelUp: "Level up to {n}! Title: {title}",
  result: "First try {first}/{total}, hints {hints}. Next review on {date}.",
  flee: "Run (back to map)", backToMap: "Back to map", next: "Next quest", again: "Fight again",
};

const zh: GameWords = {
  traveller: "旅人",
  lv: "Lv {n}", toNext: "距下一级还差 {n} EXP",
  clear: "已通关", due: "今日复习", fresh: "未探索",
  map: "世界地图", mapHint: "点地名，下面会显示那里的任务。",
  progress: "已通关 {a} / {b}", games: "{n} 局",
  today: "今日任务", todayOf: "今日任务：{place}", todayDone: "这里今天的任务都完成了。可以在地图上选别的地方，或者从下面的列表里任选任务战斗。",
  go: "▶ 出发冒险",
  menu: "菜单", menuImport: "▸ 带入棋谱（KIF・CSA 等）", menuBackup: "▸ 冒险之书（导出记录）",
  questsOf: "{place}的任务",
  fight: "战斗", tree: "定式之树（附答案与理由）",
  q: { new: "！ 未探索", due: "◆ 今日复习", later: "★ 已通关・下次 {date}" },
  kifuPlace: "自己棋谱的洞穴",
  kifuEmpty: "还没有棋谱。从菜单的“带入棋谱”读入 KIF 等，这里就会出现任务。",
  questN: "任务 {n}",
  enemyDefault: "对方的作战", rival: "对局的对手", ghost: "坏棋之影",
  hp: "HP", combo: "连续答对", hintsUsed: "提示 {n} 次",
  enemyNote: "每走对一手就造成伤害。全部走对即可击败。",
  playerNote: "走错会减 1 HP。降到 0 也能继续，但下次复习会提前。",
  appear: "{enemy}出现了！",
  oppTurn: "{enemy}在思考…",
  oppMoved: "{enemy}走了 {move}！",
  oppMovedNamed: "{enemy}走了 {move}（{name}）！",
  yourMove: "怎么走？",
  crit: "会心一击！对{enemy}造成 {dmg} 点伤害。",
  hit: "正确。对{enemy}造成 {dmg} 点伤害。",
  miss: "不是这步… HP 减 1。再试一次。",
  missEmpty: "不是这步… 再试一次。",
  defeated: "击败了{enemy}！获得 {exp} EXP。",
  levelUp: "升到 {n} 级！称号「{title}」",
  result: "一次答对 {first}／{total}，提示 {hints} 次。下次复习 {date}。",
  flee: "逃跑（回地图）", backToMap: "回到地图", next: "下一个任务", again: "再战一次",
};

export const GAME_WORDS: Record<Lang, GameWords> = { ja, en, zh };

// 相中飛車セット。お互いに中飛車（5筋の歩を突き合い、角道は開けたまま）。先手番・後手番の両方。
// 相中飛車でいちばん多い失敗は、角を換えたあと、囲いのすき間（先手なら 5七・6七・8七、後手なら 8二）に角を打ち込まれること。
// そこで「角は銀や桂で取る」「▲7七角 で換えさせる」「打ち込まれたら構わず攻める」「すき間を作る手を急がない」と、
// 5筋の歩を突き捨てられたときの取り方を練習する。
//
// 手順は、やねうら王＋水匠5（300〜800 万ノード・MultiPV 4）で作り、scripts/engine-check.ts で確かめた。
// - 作戦の手（▲5六歩・▲5八飛・△3四歩・△5四歩・△5二飛）は、評価値が少し下がっても指す
// - それ以外の手は、水匠の第 1 候補との差がおおむね 60 以内（大きいのは先手番の ▲2八玉 で 60 前後と、7 手目 ▲4八玉 で 50 前後。
//   7 手目の第 1 候補は ▲6八金 で、玉を左に囲う形。ここでは中飛車セットの s-ainaka と同じく、右の美濃に囲う）
// - 枝の先の手は第 1 候補か、差 30 以内の手。第 2 候補との差が大きいのは、▲8八飛（150）・▲同歩（110）・△同歩（100）・▲同銀（120）
// 「流れと解説」（ainaka-study.ts）は scripts/study.ts が作る
// 解説の文章はこのリポジトリのために書いたもの。市販の講座・書籍・記事の手順は写していない
import type { Line, OpeningSet, Text } from "./types";
import { NAKABISHA_TIPS } from "./nakabisha";

const t = (ja: string, en: string, zh: string): Text => ({ ja, en, zh });

// 先手番の出だし: ▲5六歩 △5四歩 ▲5八飛 △5二飛 ▲7六歩 △3四歩
const S = ["5756", "5354", "2858", "8252", "7776", "3334"];
// 先手は ▲4八玉〜▲2八玉 の美濃、後手は △6二玉〜△7二玉 に △6二銀〜△5三銀。▲7七角 で角を換えさせる形
const S77 = [...S, "5948", "5162", "4838", "6272", "3828", "7162", "3938", "6253", "8877"];
// 後手番の出だし: ▲7六歩 △3四歩 ▲5六歩 △5四歩 ▲5八飛 △5二飛 ▲4八玉 △4二玉 ▲3八玉 △3二玉
const G = ["7776", "3334", "5756", "5354", "2858", "8252", "5948", "5142", "4838", "4232"];

const lines: Line[] = [
  // ---------- 先手番 ----------
  {
    id: "s-dougin",
    side: 0,
    moves: [...S, "5948", "2288+", "7988"],
    names: {
      2: t("相中飛車（△5四歩）", "Central Rook vs Central Rook (△5-4 pawn)", "相中飞车（△5四步）"),
      8: t("すぐに角を換える", "trades bishops at once", "马上兑角"),
    },
    title: t("後手がすぐに △8八角成 と角を換えてきた", "White trades bishops at once with △Bx8-8+", "后手马上 △8八角成 兑角"),
    why: t(
      "▲同銀 と銀で取る。▲同飛 と飛車で取ると、△5五歩 ▲同歩 △4五角打 と打たれて 2七 に馬を作られ、評価値が 150 ほど悪くなる（▲7八銀 などで取らないと、角をただで取られる）。銀はあとで ▲7七銀 と上がり、角を打ち込まれやすい 7七・8七 の地点を埋めておく。",
      "Take with the silver, ▲Sx8-8. Taking with the rook lets White play △P5-5 ▲Px △B*4-5 and make a horse on 2-7, about 150 worse (not taking at all just loses the bishop). Later bring the silver up to ▲S7-7 to fill 7-7 and 8-7, the squares where a bishop is easily dropped.",
      "用银 ▲同银 吃回。用飞车 ▲同飞 吃的话，会被 △5五步 ▲同步 △4五角打，在 2七 做成马，评估值差 150 左右（不吃的话角就白丢了）。之后把银走到 ▲7七银，堵住容易被打角的 7七・8七。",
    ),
  },
  {
    id: "s-77kaku",
    side: 0,
    moves: [...S77, "2277+", "8977", "2133", "5888"],
    names: {
      16: t("▲7七角 に角を換える", "trades into ▲7-7 bishop", "对 ▲7七角 兑角"),
      18: t("△3三桂", "△N3-3", "△3三桂"),
    },
    title: t("▲7七角 に △同角成 と換えてきて、△3三桂", "White trades on ▲7-7 and plays △N3-3", "对 ▲7七角 走 △同角成 兑角，再 △3三桂"),
    why: t(
      "角は ▲同桂 と取る一手（ほかの取り方は 2000 以上悪い）。△3三桂 には ▲8八飛 と、飛車を 8筋に回る（▲4八金 などより 150 ほど良い）。後手の玉は 7二 にいて、8筋は玉のすぐ近く。角を換えたら中飛車にこだわらず、相手の玉に近い筋へ飛車を回して ▲8六歩〜▲8五歩 と攻める。",
      "Recapture with the knight, ▲Nx7-7 (any other capture is 2000+ worse). Against △N3-3, swing the rook to ▲R8-8 (about 150 better than ▲G4-8 and the like). White's king is on 7-2, so the 8th file is right next to it. Once bishops are off, forget about the Central Rook: move the rook toward the enemy king and push ▲P8-6, ▲P8-5.",
      "角只能用桂 ▲同桂 吃回（其他吃法差 2000 以上）。对 △3三桂 走 ▲8八飞，把飞车转到 8 路（比 ▲4八金 等好 150 左右）。后手王在 7二，8 路就在王旁边。兑角后不必拘泥中飞车，把飞车转到靠近对方王的一路，用 ▲8六步〜▲8五步 进攻。",
    ),
  },
  {
    id: "s-57kaku",
    side: 0,
    moves: [...S77, "2277+", "8977", "2133", "5888", "B*57", "8786|7968"],
    names: { 20: t("△5七角打", "△B*5-7", "△5七角打") },
    title: t("▲8八飛 に △5七角打 と打ち込んできた", "White drops △B*5-7 after ▲R8-8", "对 ▲8八飞 打入 △5七角"),
    why: t(
      "▲8六歩（▲6八銀 もほぼ同じ）。△3五角成 と馬を作られても、エンジンの読みではまだ先手が 100 ほど良い。打ち込まれた角を追いかけるより、▲8五歩〜▲8四歩 と 8筋から攻めるほうが早い。打ち込みそのものを防ぐなら、角を換える前に ▲6八銀 で 5七・6七 に利かせておく。",
      "▲P8-6 (▲S6-8 is about the same). Even after △B3-5+ makes a horse, the engine still has Black about 100 ahead. Rather than chasing the dropped bishop, attacking on the 8th file with ▲P8-5 and ▲P8-4 is faster. To prevent the drop itself, play ▲S6-8 before the trade so that 5-7 and 6-7 are covered.",
      "▲8六步（▲6八银 也差不多）。即使被 △3五角成 做成马，引擎的判断仍是先手好 100 左右。与其追打进来的角，不如 ▲8五步〜▲8四步 从 8 路进攻更快。要预防打角，就在兑角之前先走 ▲6八银，盯住 5七・6七。",
    ),
  },
  {
    id: "s-55fu",
    side: 0,
    moves: [...S77, "5455", "5655"],
    names: { 16: t("△5五歩 と突き捨てる", "pushes △P5-5", "冲 △5五步") },
    title: t("▲7七角 に △5五歩 と 5筋を突いてきた", "White pushes △P5-5 against ▲B7-7", "对 ▲7七角 冲 △5五步"),
    why: t(
      "▲同歩 と取る（▲同角 より 110 ほど、取らずに ▲8六歩 などより 130 ほど良い）。歩を 1 枚得し、5筋はすぐには破られない。後手は △6二金 や △4四銀 で歩を取り返しに来るので、▲6八銀 で 5筋を支え、▲5四歩 と伸ばしていく。",
      "Take with ▲Px5-5 (about 110 better than ▲Bx5-5, and 130 better than ignoring it with ▲P8-6 and so on). You are a pawn up and the 5th file does not break at once. White will try to win the pawn back with △G6-2 or △S4-4, so support the file with ▲S6-8 and push on with ▲P5-4.",
      "用 ▲同步 吃（比 ▲同角 好 110 左右，比不吃走 ▲8六步 等好 130 左右）。多得一步，5 路也不会马上被突破。后手会用 △6二金 或 △4四银 来夺回步，所以用 ▲6八银 支撑 5 路，再 ▲5四步 推进。",
    ),
  },

  {
    id: "s-nimaigin",
    side: 0,
    moves: ["5756", "5354", "2858", "8252", "7776", "7162", "7968", "6253", "6857", "5364", "5766", "3334", "8877", "3142", "5948", "4233", "4838", "3344", "3948", "5455", "6655|5655"],
    names: {
      6: t("△6二銀（二枚銀へ）", "△S6-2 (toward two silvers)", "△6二银（走向双银）"),
      18: t("二枚銀（△6四銀・△4四銀）", "two silvers (△S6-4, △S4-4)", "双银（△6四银・△4四银）"),
      20: t("△5五歩 と仕掛ける", "attacks with △P5-5", "△5五步 开战"),
    },
    title: t("二枚銀（△6四銀・△4四銀）から △5五歩 と仕掛けてきた", "With two silvers on △6-4 and △4-4, White attacks with △P5-5", "后手用双银（△6四银・△4四银）冲 △5五步 开战"),
    why: t(
      "▲同銀（▲同歩 もほぼ同じ）。5筋の取り合いは、利いている駒の多いほうが勝つ。後手の攻め駒は 6四・4四 の銀と 5二 の飛車、先手は 6六 の銀・5八 の飛車・7七 の角。その前に ▲4八銀 と二枚目の銀を寄せておいたので、取り合っても先手がかなり良い（評価値 +450 前後。▲5七銀 と引くと 300 ほど悪い）。二枚銀が来たら、▲8六歩 や端の手より先に、二枚目の銀を ▲4八銀〜▲4七銀 と中央に寄せる。",
      "▲Sx5-5 (▲Px5-5 is about the same). A fight on the 5th file is won by the side with more pieces bearing on it. White attacks with the silvers on 6-4 and 4-4 and the rook on 5-2; Black has the silver on 6-6, the rook on 5-8 and the bishop on 7-7. Because you already brought the second silver with ▲S4-8, the exchanges leave Black well ahead (about +450; retreating ▲S5-7 is about 300 worse). When two silvers come, bring your second silver toward the center (▲S4-8, ▲S4-7) before pawn pushes like ▲P8-6 or on the edge.",
      "▲同银（▲同步 也差不多）。5 路的互吃，盯住的子多的一方赢。后手的进攻子是 6四・4四 的银和 5二 的飞车，先手有 6六 的银、5八 的飞车和 7七 的角。因为之前已经 ▲4八银 把第二个银靠过来，互吃下来先手好很多（评估值 +450 左右；退 ▲5七银 差 300 左右）。对方双银过来时，先于 ▲8六步 或边步，把第二个银 ▲4八银〜▲4七银 靠向中央。",
    ),
  },

  // ---------- 後手番 ----------
  {
    id: "g-dougin",
    side: 1,
    moves: [...G, "8822+", "3122", "7968", "2233|1314|7374"],
    names: {
      5: t("相中飛車（▲5八飛）", "Central Rook vs Central Rook (▲R5-8)", "相中飞车（▲5八飞）"),
      11: t("▲2二角成 と角を換える", "trades with ▲Bx2-2+", "▲2二角成 兑角"),
    },
    title: t("▲2二角成 で角を換えたあと、▲6八銀 と上がってきた", "After the ▲Bx2-2+ trade, Black plays ▲S6-8", "▲2二角成 兑角后，对方走 ▲6八银"),
    why: t(
      "角は △同銀 と取る。そのあとは △3三銀・△1四歩・△7四歩 などで待ち、7一 の銀はまだ上がらない。△6二銀 と上がると 8二 に利く駒がなくなり、▲8二角打 から ▲9一角成 と香を取られる（60 ほど悪くなる）。角を換えたら、飛車がいなくなった 8二 のすき間に気をつける。",
      "Recapture △Sx2-2. Then wait with △S3-3, △P1-4, △P7-4 and the like, and keep the silver on 7-1 for now. After △S6-2 nothing guards 8-2, and ▲B*8-2 followed by ▲B9-1+ wins the lance (about 60 worse). Once bishops are off, watch the hole on 8-2 that the rook left behind.",
      "用 △同银 吃回。之后用 △3三银・△1四步・△7四步 等等待，7一 的银先不要上。走 △6二银 的话就没有子盯住 8二，会被 ▲8二角打 再 ▲9一角成 吃掉香（差 60 左右）。兑角之后，要注意飞车离开后 8二 的空当。",
    ),
  },
  {
    id: "g-82kaku",
    side: 1,
    moves: [...G, "3928", "4142|1314|7374"],
    names: { 11: t("▲2八銀", "▲S2-8", "▲2八银") },
    title: t("角道が開いたまま、▲2八銀 と固めてきた", "Bishops still face each other and Black plays ▲S2-8", "角道还开着，对方走 ▲2八银 加固"),
    why: t(
      "△4二金・△1四歩・△7四歩 のどれでもよい。ここで △6二銀 と上がると、▲2二角成 △同玉 ▲8二角打 から ▲9一角成 で、評価値が 450 以上悪くなる。角道が開いているあいだは、8二 を空ける △6二銀 を急がない。",
      "Any of △G4-2, △P1-4 or △P7-4. Here △S6-2 loses over 450 after ▲Bx2-2+ △Kx ▲B*8-2 and ▲B9-1+. While the bishop diagonal is open, do not hurry △S6-2, which leaves 8-2 empty.",
      "△4二金・△1四步・△7四步 都可以。这里走 △6二银 的话，会被 ▲2二角成 △同玉 ▲8二角打 再 ▲9一角成，评估值差 450 以上。角道开着的时候，不要急着走让 8二 变空的 △6二银。",
    ),
  },
  {
    id: "g-55fu",
    side: 1,
    moves: [...G, "5655", "5455"],
    names: { 11: t("▲5五歩 と突き捨てる", "pushes ▲P5-5", "冲 ▲5五步") },
    title: t("▲5五歩 と 5筋を突いてきた", "Black pushes ▲P5-5", "对方冲 ▲5五步"),
    why: t(
      "△同歩 と取る（△同角 より 100 ほど良い。取らずに △4四歩 などは 300 以上悪い）。歩を 1 枚得する。先手は ▲6八銀〜▲5七銀 で 5筋を盛り返しに来るので、△6二銀〜△5三銀 で支える。",
      "Take with △Px5-5 (about 100 better than △Bx5-5; ignoring it with △P4-4 and the like is 300+ worse). You win a pawn. Black will come back on the 5th file with ▲S6-8 and ▲S5-7, so support it with △S6-2 and △S5-3.",
      "用 △同步 吃（比 △同角 好 100 左右；不吃走 △4四步 等差 300 以上）。多得一步。先手会用 ▲6八银〜▲5七银 来争夺 5 路，用 △6二银〜△5三银 支撑。",
    ),
  },
];

export const ainaka: OpeningSet = {
  id: "ainaka",
  deckPrefix: "an-",
  name: t("相中飛車", "Central Rook vs Central Rook", "相中飞车"),
  place: t("相中飛車の谷", "Valley of Twin Central Rooks", "相中飞车之谷"),
  note: t(
    "お互いに中飛車の相中飛車。角道を開けたまま組むので、角を換えたあとに囲いのすき間（5七・6七・8七、後手なら 8二）へ角を打ち込まれるのがいちばんの落とし穴。角の取り方、▲7七角 で換えさせる形、打ち込まれたときの指し方、5筋を突き捨てられたときの取り方を練習する。太字が自分の手。手は やねうら王＋水匠5 で確かめた（中飛車を選ぶための作戦の手は除く）。",
    "Both sides play Central Rook. Since the bishop diagonals stay open, the main pitfall is a bishop drop into a gap in your castle after the trade (5-7, 6-7, 8-7; 8-2 when moving second). Practise how to recapture, the ▲B7-7 setup that makes White trade, what to do after a drop, and how to take when the 5th-file pawn is pushed. Bold moves are yours. Moves were checked with YaneuraOu + Suisho 5 (except the moves that choose the Central Rook itself).",
    "双方都下中飞车的相中飞车。因为角道开着组阵，兑角后被打角打进围王的空当（5七・6七・8七，后手是 8二）是最大的陷阱。练习吃角的方法、用 ▲7七角 让对方兑角的阵形、被打角后的走法，以及 5 路步被冲时的吃法。粗体是自己的着法。着法都用 YaneuraOu＋水匠5 确认过（选择中飞车本身的作战着法除外）。",
  ),
  roots: {
    0: t("先手番（▲5六歩 に △5四歩〜△5二飛）", "Moving first (▲P5-6, White answers △P5-4 and △R5-2)", "先手（▲5六步，对方 △5四步〜△5二飞）"),
    1: t("後手番（▲5六歩〜▲5八飛 に △5二飛）", "Moving second (▲P5-6 and ▲R5-8, you play △R5-2)", "后手（对方 ▲5六步〜▲5八飞，走 △5二飞）"),
  },
  prompt: t("中飛車の手を指してください", "Play the Central Rook move", "请走出中飞车一方的着法"),
  lines,
  // 中飛車を選ぶための手（▲5六歩・▲5八飛・△3四歩・△5四歩・△5二飛）
  strategy: ["5756", "2858", "3334", "5354", "8252"],
  tips: NAKABISHA_TIPS,
  study: () => import("./ainaka-study").then((m) => m.default),
};

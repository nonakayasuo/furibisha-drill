// 向かい飛車セット（後手番・相振り飛車）。先手が振り飛車（石田流・三間・四間・中飛車・向かい飛車）に来たとき、
// 後手は角道を止めて向かい飛車に振る。形は △3四歩 △4四歩 △4二銀 △4三銀 △3三角 △2二飛、玉は △6二 に金 △5二。
// 相手の攻めが遅い四間飛車には、△7一玉〜△8二玉 の美濃まで囲う。
//
// 手順は、やねうら王＋水匠5（400 万ノード・MultiPV 3）で作った。後手はいつもの形の手を、最善との差が 60 以内なら指し、
// 受けが必要な局面ではエンジンの最善を指す。先手は作戦の手（▲7五歩・▲7八飛 など）を決め、残りはエンジンの最善。
// - 作戦の手（△3四歩・△4四歩・△2二飛）は、評価値が少し下がっても指す。いちばん下がるのは、石田流（▲7五歩）に
//   △4四歩 と角道を止める手で 180 ほど（第 1 候補は △8四歩 と居飛車にする手）。中飛車（▲5六歩）にも 150 ほど
// - それ以外の手は、水匠の第 1 候補との差がおおむね 80 以内（読むたびに数十揺れる。大きいのは三間飛車の △7二金 で 58〜83、
//   △6二玉 で 60〜72、相向かい飛車の △3三角 で 56〜71）。囲いの手なので、少し損でも形を優先した
// - 枝の先の手は第 1 候補で、第 2 候補との差が 100 以上（中飛車の △同飛 が 109、ほかは 130〜505）
// 「流れと解説」（mukaibisha-study.ts）は scripts/study.ts が作る
// 解説の文章はこのリポジトリのために書いたもの。市販の講座・書籍・記事の手順は写していない
import type { Line, OpeningSet, Text } from "./types";

const t = (ja: string, en: string, zh: string): Text => ({ ja, en, zh });


/** 向かい飛車を選ぶための手の理由（TIPS の先頭に出す） */
const TIPS: Record<string, Text> = {
  "3334": t(
    "角道を開けて、相手の出方を見る。相手が振り飛車に来たら、次の △4四歩 で角道を止めて向かい飛車にする。",
    "Open the bishop's diagonal and see what the opponent does. If they go for Ranging Rook, block the diagonal with △P4-4 next and set up the Opposing Rook.",
    "打开角道，看对方怎么走。对方下振飞车的话，下一手用 △4四步 封住角道，摆成向飞车。",
  ),
  "4344": t(
    "角道を止めて角交換を避ける。相振りで角を換えると、お互いの囲いに角を打ち込むすき間が多いので、組み上げてから戦うほうがわかりやすい。",
    "Block the diagonal to avoid a bishop trade. In Ranging Rook mirror games, a trade leaves many gaps for bishop drops in both castles, so it is simpler to finish your setup before fighting.",
    "封住角道，避免兑角。相振飞车里兑角后，双方的围王都有很多被打角的空当，先组好阵再开战比较好懂。",
  ),
  "8222": t(
    "飛車を2筋に振って向かい飛車にする。相振りでは相手の玉は右側（2八・3八のほう）に来るので、2筋の飛車は相手の囲いをまっすぐ狙える。",
    "Swing the rook to the 2nd file for the Opposing Rook. In Ranging Rook mirror games the opponent's king goes to their right side (around 2-8 and 3-8), so a rook on the 2nd file aims straight at their castle.",
    "把飞车移到 2 路摆成向飞车。相振飞车里对方的王会围在右边（2八・3八附近），2 路的飞车可以直接瞄准对方的围王。",
  ),
};

const lines: Line[] = [
  {
    id: "ishida-74fu",
    side: 1,
    moves: ["7776", "3334", "7675", "4344", "2878", "3142", "7574", "7374"],
    names: {
      3: t("石田流（▲7五歩）", "Ishida (▲7-5 pawn)", "石田流（▲7五步）"),
      7: t("いきなり ▲7四歩", "▲7-4 pawn at once", "直接 ▲7四步"),
    },
    title: t("石田流がいきなり ▲7四歩 と突いてきた", "Ishida pushes ▲7-4 pawn at once", "石田流直接冲 ▲7四步"),
    why: t(
      "▲7四歩 は △同歩 と取る一手（ほかの手は 200 以上悪い）。取らないと 7筋の歩を取り込まれて、攻めの拠点にされる。▲同飛 と走られても慌てず、△4三銀 △3三角 △2二飛 といつもの形に組み、△8二銀 で 7三 を守ってから △7三歩 と打って飛車を追い返す。",
      "Take with △x7-4 (anything else is 200+ worse). Otherwise the pawn lands on your 7th file and becomes a base for the attack. If the rook takes back, stay calm: build the usual shape (△S4-3, △B3-3, △R2-2), guard 7-3 with △S8-2, then drop △P7-3 to chase the rook away.",
      "▲7四步 只能 △同步 吃掉（其他着法差 200 以上）。不吃的话，7路的步会被冲进来成为进攻的据点。▲同飞 吃回来也不要慌，照常 △4三银 △3三角 △2二飞 组好阵形，用 △8二银 守住 7三 之后，再打 △7三步 把飞车赶走。",
    ),
  },
  {
    id: "ishida-kakoi",
    side: 1,
    moves: ["7776", "3334", "7675", "4344", "2878", "3142", "5948", "4243", "4838", "2233", "3928", "8222", "6958", "5162", "7574", "7182", "7473+", "8273"],
    names: {
      7: t("先に玉を囲う", "castles first", "先围王"),
      15: t("囲ってから ▲7四歩", "▲7-4 pawn after castling", "围好后 ▲7四步"),
    },
    title: t("石田流が囲ってから ▲7四歩〜▲7三歩成", "Ishida castles, then ▲7-4 pawn and ▲7-3 promotion", "石田流围好后 ▲7四步〜▲7三步成"),
    why: t(
      "玉を △6二 に上がったところで ▲7四歩 と突かれたら、まず △8二銀 で 7三 に利きを足す。▲7三歩成 と成り込まれたら △同銀 と銀で取る（ほかの取り方は 500 以上悪い）。そのあとは △7四歩 と打って 7筋を止め、△5二金 で囲いを仕上げる。石田流の 7筋の攻めは、銀と歩で受け止めてから向かい飛車の 2筋で反撃する。",
      "When ▲P7-4 comes just after △K6-2, first add a defender to 7-3 with △S8-2. If the pawn promotes on 7-3, take with the silver, △Sx7-3 (other captures are 500+ worse). Then drop △P7-4 to block the file and finish the castle with △G5-2. Stop Ishida's 7th-file attack with silver and pawns, then counter on the 2nd file with your rook.",
      "王走到 △6二 时被冲 ▲7四步，先用 △8二银 给 7三 加子。对方 ▲7三步成 冲进来就用银 △同银 吃掉（其他吃法差 500 以上）。之后打 △7四步 挡住 7路，再用 △5二金 完成围玉。石田流的 7路进攻用银和步挡住，然后用向飞车在 2路反击。",
    ),
  },
  {
    id: "sanken",
    side: 1,
    moves: ["7776", "3334", "6766", "4344", "2878", "3142", "5948", "4243", "4838", "2233", "3928", "8222", "6958", "5162", "7675", "4152", "7968", "2324", "8786", "7182", "9796", "6172", "6867", "2425", "9695", "1314", "4948", "2526", "2726", "2226"],
    names: {
      3: t("角道を止める振り飛車", "Ranging Rook with the bishop blocked", "封住角道的振飞车"),
      5: t("三間飛車", "Third-file Rook", "三间飞车"),
    },
    title: t("三間飛車と囲い合ってから、2筋の歩を交換する", "Against Third-file Rook: castle, then exchange the 2nd-file pawn", "对三间飞车：围好后交换 2路的步"),
    why: t(
      "三間飛車が 7筋を急がないなら、△6二玉 △5二金 △8二銀 △7二金 と囲いを仕上げてから動く。△2四歩〜△2五歩〜△2六歩 と飛車先の歩を伸ばし、▲同歩 には △同飛 と取り返す（取らないと 130 以上悪い）。▲2七歩 と打たれたら △2五飛 と引いて、飛車を 2筋に残す。これが向かい飛車のいちばんの攻め筋。",
      "If the Third-file Rook does not hurry on the 7th file, finish the castle first (△K6-2, △G5-2, △S8-2, △G7-2), then push the rook pawn △P2-4, △P2-5, △P2-6. After ▲Px2-6 take back with the rook, △Rx2-6 (not taking is 130+ worse). If ▲P2-7 is dropped, pull back △R2-5 and keep the rook on the 2nd file. This is the Opposing Rook's main attack.",
      "三间飞车不急着攻 7路的话，先 △6二玉 △5二金 △8二银 △7二金 围好再动手。△2四步〜△2五步〜△2六步 冲飞车前的步，▲同步 就 △同飞 吃回（不吃差 130 以上）。对方打 ▲2七步 就退 △2五飞，让飞车留在 2路。这是向飞车最主要的进攻手段。",
    ),
  },
  {
    id: "shiken",
    side: 1,
    moves: ["7776", "3334", "6766", "4344", "2868", "3142", "7978", "4243", "7867", "2233", "5948", "8222", "4838", "5162", "3928", "4152", "6665", "7172", "8786", "6271", "8685", "7182", "6958", "4354", "6756", "3435", "8877", "2324", "1716", "2425", "6888", "7374", "8584", "8384"],
    names: {
      5: t("四間飛車", "Fourth-file Rook", "四间飞车"),
      31: t("▲8八飛 と回って 8筋へ", "swings to ▲R8-8 for the 8th file", "▲8八飞 转向 8路"),
    },
    title: t("四間飛車には美濃まで囲い、▲8四歩 に備える", "Against Fourth-file Rook: castle into Mino and meet ▲8-4 pawn", "对四间飞车：围成美浓，防备 ▲8四步"),
    why: t(
      "四間飛車は攻めが遅いので、玉は △6二 で止めずに △7二銀 △7一玉 △8二玉 と美濃まで囲う（中住まいより 150 以上良い）。相手が ▲8八飛 と回って ▲8四歩 と突いてきたら △同歩（第 2 候補より 280 以上良い）。▲同飛 には △8三歩 と打ち、△7三銀 で 8筋を固めてから 2筋・3筋で動く。",
      "The Fourth-file Rook attacks slowly, so do not stop at △K6-2: castle all the way into Mino with △S7-2, △K7-1, △K8-2 (150+ better than keeping the king central). When the rook swings to ▲R8-8 and pushes ▲P8-4, take with △Px8-4 (280+ better than the next move). After ▲Rx8-4 drop △P8-3, firm up the 8th file with △S7-3, then act on the 2nd and 3rd files.",
      "四间飞车进攻慢，王不要停在 △6二，用 △7二银 △7一玉 △8二玉 一直围成美浓（比中住好 150 以上）。对方 ▲8八飞 转过来冲 ▲8四步 就 △同步（比第二候选好 280 以上）。▲同飞 就打 △8三步，用 △7三银 巩固 8路，然后在 2路・3路动手。",
    ),
  },
  {
    id: "naka",
    side: 1,
    moves: ["7776", "3334", "5756", "4344", "2858", "3142", "5948", "4243", "4838", "2233", "3928", "8222", "6978", "5162", "5655", "4152", "8786", "2324", "8685", "7182", "7675", "6172", "7968", "2425", "6857", "9394", "5756", "8293", "4948", "2526", "2726", "2226"],
    names: {
      3: t("中飛車（▲5六歩）", "Central Rook (▲5-6 pawn)", "中飞车（▲5六步）"),
      15: t("▲5五歩 で 5筋の位", "takes the 5th file with ▲5-5 pawn", "▲5五步 占 5路"),
    },
    title: t("中飛車の 5筋の位を受けて、2筋の歩を交換する", "Against Central Rook: meet the 5th-file pawn, then exchange on the 2nd file", "对中飞车：守住 5路，交换 2路的步"),
    why: t(
      "相手の ▲5五歩 には △5二金 で 5筋を受け、△8二銀 △7二金 と囲う。中飛車は 5筋から来るので、玉は △6二 のままでよい。囲いが済んだら △2四歩〜△2五歩〜△2六歩 と飛車先を突き、▲同歩 には △同飛 と取り返す。▲5六銀 と銀が出てきても、2筋の歩交換で先に飛車を働かせる。",
      "Meet ▲P5-5 with △G5-2, then castle with △S8-2 and △G7-2. The Central Rook comes down the 5th file, so the king can stay on △6-2. Once castled, push △P2-4, △P2-5, △P2-6 and take back ▲Px2-6 with △Rx2-6. Even when the silver comes out to ▲S5-6, get your rook working first with the 2nd-file exchange.",
      "对方 ▲5五步 用 △5二金 守住 5路，再 △8二银 △7二金 围好。中飞车从 5路进攻，王留在 △6二 就可以。围好之后冲 △2四步〜△2五步〜△2六步，▲同步 就 △同飞 吃回。对方 ▲5六银 出银，也先用 2路的换步让飞车发挥作用。",
    ),
  },
  {
    id: "aimukai",
    side: 1,
    moves: ["7776", "3334", "6766", "4344", "8877", "3142", "2888", "4243", "5948", "2233", "4838", "8222", "3928", "5162", "8786", "4152", "7968", "7182", "8685", "6172", "8584", "8384"],
    names: {
      5: t("▲7七角〜▲8八飛 の向かい飛車", "Opposing Rook with ▲B7-7 and ▲R8-8", "▲7七角〜▲8八飞 的向飞车"),
    },
    title: t("相向かい飛車で ▲8四歩 と突いてきた", "Double Opposing Rook: ▲8-4 pawn", "相向飞车：对方冲 ▲8四步"),
    why: t(
      "相手も向かい飛車（▲8八飛）なら、8筋は相手の攻め筋になる。△8二銀 △7二金 で 8筋を守り、▲8四歩 は △同歩 と取る（第 2 候補より 130 良い）。▲同飛 と走られても慌てず △2四歩 と自分の飛車先を進め、飛車が引いたら △8三歩 と打って蓋をする。",
      "If the opponent also plays Opposing Rook (▲R8-8), the 8th file is their attacking file. Guard it with △S8-2 and △G7-2, and take ▲P8-4 with △Px8-4 (130 better than the next move). If the rook takes back, stay calm and push your own rook pawn △P2-4; when the rook retreats, drop △P8-3 to close the file.",
      "对方也是向飞车（▲8八飞）的话，8路就是对方的进攻路线。用 △8二银 △7二金 守住 8路，▲8四步 就 △同步 吃掉（比第二候选好 130）。▲同飞 吃回来也不要慌，先 △2四步 推进自己的飞车前，等飞车退回后打 △8三步 封住。",
    ),
  },
];

export const mukaibisha: OpeningSet = {
  id: "mukaibisha",
  deckPrefix: "mk-",
  name: t("向かい飛車（後手・相振り）", "Opposing Rook (second, vs Ranging Rook)", "向飞车（后手・相振飞车）"),
  place: t("向かい飛車の砦", "Opposing Rook Fort", "向飞车要塞"),
  note: t(
    "後手番で、相手も振り飛車（石田流・三間・四間・中飛車・向かい飛車）に来たときの向かい飛車。△4四歩 で角道を止め、△4三銀 △3三角 △2二飛 と組み、玉は △6二 に金 △5二（四間飛車には美濃まで）。太字が向かい飛車の手。手は やねうら王＋水匠5 で確かめた（向かい飛車を選ぶための作戦の手は除く）。",
    "Opposing Rook as second player when the opponent also plays Ranging Rook (Ishida, Third-file, Fourth-file, Central or Opposing Rook). Block the bishop with △P4-4, build △S4-3, △B3-3, △R2-2, king on △6-2 with a gold on △5-2 (into Mino against Fourth-file Rook). Bold moves are the Opposing Rook's. Moves were checked with YaneuraOu + Suisho 5 (except the strategic moves that choose this opening).",
    "后手时对方也下振飞车（石田流・三间・四间・中飞车・向飞车）时的向飞车。用 △4四步 封住角道，组成 △4三银 △3三角 △2二飞，王在 △6二、金在 △5二（对四间飞车围成美浓）。粗体是向飞车一方的着法。着法都用 YaneuraOu＋水匠5 确认过（选择向飞车的作战着法除外）。",
  ),
  roots: {
    0: t("先手番", "Moving first", "先手"),
    1: t("後手番（相手も振り飛車）", "Moving second (opponent plays Ranging Rook)", "后手（对方也下振飞车）"),
  },
  prompt: t("向かい飛車の手を指してください", "Play the Opposing Rook move", "请走出向飞车一方的着法"),
  lines,
  // 向かい飛車を選ぶための手（△3四歩・△4四歩・△2二飛）
  strategy: ["3334", "4344", "8222"],
  tips: TIPS,
  study: () => import("./mukaibisha-study").then((m) => m.default),
};

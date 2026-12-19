// 中飛車セット。初手から「相手がこう来たら、中飛車はこう指す」を木の形でたどり、盤の上で覚える。
// 1 本の手順（line）は初手から枝の先まで。手順どうしが同じ手で始まる部分は、木の同じ枝になる（src/tree.ts）。
// 指し手は 7776 / 2324+ / B*33 の形。最後の手だけは「3938|7968」のように | で区切って複数の正解を書ける。
// names は相手の手（手数は 1 から）に付ける名前。木の枝分かれと、練習中の盤の下に出る。同じ手に複数の手順が名前を付けたら、先に書いたほうを使う。
//
// 中飛車側の手は、やねうら王＋水匠5（400〜800 万ノード・MultiPV 5）で初手から全部確かめた（scripts/engine-check.ts）。
// - 中飛車を選ぶための作戦の手（▲5六歩・▲5八飛・▲5五歩・△3四歩・△5四歩・△5二飛・△4四歩）は、評価値が少し下がっても指す
// - それ以外の手は、水匠の第 1 候補との差がおおむね 50 以内（いちばん大きいのは s-24fu の ▲7八玉 で 70〜85。読むたびに数十は揺れる）
// - 枝の先の手（title の局面の答え）は、第 1 候補か、差 30 以内の手。正解が複数あるところは、そのどれかが第 1 候補
// - 木の中で同じ局面に別の答えがないこと（手順が入れ替わって同じ局面になる場合も含む）は、テスト（test/sets.test.ts）で確かめる
// 解説の文章はこのリポジトリのために書いたもの。市販の講座・書籍・プロの棋譜は写していない
import type { Line, OpeningSet, Text } from "./types";


const t = (ja: string, en: string, zh: string): Text => ({ ja, en, zh });

// ゴキゲン中飛車の出だし: ▲7六歩 △3四歩 ▲2六歩 △5四歩 ▲2五歩 △5二飛
const GOKIGEN = ["7776", "3334", "2726", "5354", "2625", "8252"];
// ▲4八銀 △5五歩 ▲6八玉 △3三角
const G48 = [...GOKIGEN, "3948", "5455", "5968", "2233"];
// 居飛車が ▲7八玉 と囲う: ▲7八玉 △6二玉
const G78 = [...G48, "6878", "5162"];

const lines: Line[] = [
  // ---------- 後手番 ----------
  {
    id: "chokyusen",
    side: 1,
    moves: [...GOKIGEN, "4958", "5455", "2524", "2324", "2824", "5556", "5756", "2288+", "7988", "B*33", "2421+", "3388+", "N*55", "5162"],
    names: {
      7: t("超急戦", "Ultra-Rapid attack", "超急战"),
      19: t("4三・6三を狙う", "aims at 4-3 and 6-3", "瞄准 4三・6三"),
    },
    title: t("超急戦（▲5八金右）を手順ごと", "The Ultra-Rapid attack (▲5-8 gold), the whole sequence", "超急战（▲5八金右）整套手顺"),
    why: t(
      "△5五歩 で位を取り、▲2四歩 の交換には △5六歩 と突き捨てて決戦。▲同歩 に △8八角成 ▲同銀 △3三角 で、2四の飛車と8八の銀の両取り。▲2一飛成 △8八角成 のあと ▲5五桂 と打たれたら、△6二玉 の一手で4三・6三から玉をかわす（△4二銀打 などは大きく悪くなる）。",
      "Take the 5th file with △5-5; when the rook pawn is exchanged, sacrifice with △5-6 and fight. After ▲x5-6, △Bx8-8+ ▲Sx △B*3-3 forks the rook on 2-4 and the silver on 8-8. After ▲R2-1+ △Bx8-8+, if ▲N*5-5, △6-2 king is the only move, stepping away from 4-3 and 6-3 (defending with △S*4-2 and the like is much worse).",
      "用 △5五步 占位，对方换飞车头的步就 △5六步 弃步决战。▲同步 之后 △8八角成 ▲同银 △3三角，双捉 2四的飞车和 8八的银。▲2一飞成 △8八角成 之后对方打 ▲5五桂，只有 △6二玉，让王避开 4三・6三（用 △4二银打 等防守会大幅落后）。",
    ),
  },
  {
    id: "24fu",
    side: 1,
    moves: [...GOKIGEN, "2524", "2324", "2824", "2288+", "7988", "B*33"],
    names: { 7: t("いきなり飛車先交換", "Immediate rook-pawn exchange", "直接换飞车头的步") },
    title: t("7手目 ▲2四歩（いきなり飛車先交換）", "▲2-4 pawn on move 7 (immediate rook-pawn exchange)", "第 7 手 ▲2四步（直接换飞车头的步）"),
    why: t(
      "△同歩 ▲同飛 に △8八角成 ▲同銀 △3三角 と打ち、2四の飛車と8八の銀の両取りで反撃する。",
      "After △x ▲Rx, trade bishops (△Bx8-8+ ▲Sx) and drop △B*3-3, forking the rook on 2-4 and the silver on 8-8.",
      "△同步 ▲同飞 之后，△8八角成 ▲同银 再打 △3三角，双捉 2四的飞车和 8八的银反击。",
    ),
  },
  {
    id: "78kin",
    side: 1,
    moves: [...GOKIGEN, "6978", "5455", "2524", "2324", "2824", "4132"],
    names: { 7: t("両取りを先に防ぐ", "stops the fork in advance", "预先防止双捉") },
    title: t("7手目 ▲7八金", "▲7-8 gold on move 7", "第 7 手 ▲7八金"),
    why: t(
      "▲7八金 は両取りの筋を先に消した手。△5五歩 で位を取り、飛車先交換には △3二金 で穏やかに受ける。自分から角を換えにいかない。",
      "▲7-8 gold removes the bishop-fork trick in advance. Take the 5th file with △5-5, and answer the rook-pawn exchange quietly with △3-2 gold. Don't trade bishops yourself.",
      "▲7八金 预先消除了双捉的手筋。用 △5五步 占位，对方换飞车头的步就用 △3二金 平稳应对，不要自己去兑角。",
    ),
  },
  {
    id: "kakugawari",
    side: 1,
    moves: [...GOKIGEN, "8822+", "3122", "7988", "5162"],
    names: { 7: t("角交換", "Bishop trade", "兑角") },
    title: t("7手目 ▲2二角成（角交換）", "▲Bx2-2+ on move 7 (bishop trade)", "第 7 手 ▲2二角成（兑角）"),
    why: t(
      "△同銀 と取り、△3三銀 を後回しにして △6二玉 と囲いを急ぐ。玉を固めてから △5五歩〜△5六歩 で5筋の歩を交換しにいく。",
      "Recapture with the silver, then skip △3-3 silver and hurry the king into the castle with △6-2. Once the king is safe, go for the 5th-file pawn exchange with △5-5 and △5-6.",
      "△同银 吃回，把 △3三银 放到后面，先 △6二玉 围王。王稳了之后，再用 △5五步〜△5六步 去换 5 路的步。",
    ),
  },
  {
    id: "chosoku",
    side: 1,
    moves: [...G48, "3736", "3142", "4837", "4253", "3746", "5344"],
    names: {
      7: t("超速・急戦・穴熊へ", "toward Super-Speed, rapid attacks or Anaguma", "走向超速・急战・穴熊"),
      11: t("超速", "Super-Speed", "超速"),
    },
    title: t("超速（▲3六歩〜▲3七銀〜▲4六銀）", "Super-Speed (▲3-6 pawn, ▲3-7 silver, ▲4-6 silver)", "超速（▲3六步〜▲3七银〜▲4六银）"),
    why: t(
      "銀には銀で対抗する。△4二銀→△5三銀→△4四銀 と上がり、▲4六銀 の正面に銀を構えて、▲3五歩・▲4五銀 の進出を止める。",
      "Meet the silver with a silver: △4-2, △5-3, △4-4. With your silver facing ▲4-6, the ▲3-5 pawn and ▲4-5 silver pushes are stopped.",
      "以银对银。△4二银→△5三银→△4四银，把银摆在 ▲4六银 的正面，挡住 ▲3五步・▲4五银 的推进。",
    ),
  },
  {
    id: "funagakoi",
    side: 1,
    moves: [...G78, "7968", "3142", "3736", "4253", "4837", "6272", "3746", "5344"],
    names: {
      11: t("居飛車が囲う", "Static Rook castles", "居飞车围王"),
      13: t("舟囲いから急戦", "Rapid attack from a Boat castle", "舟围急战"),
    },
    title: t("舟囲い（▲7八玉・▲6八銀）から ▲4六銀", "Boat castle (▲7-8 king, ▲6-8 silver), then ▲4-6 silver", "舟围（▲7八玉・▲6八银）之后 ▲4六银"),
    why: t(
      "△7二玉 と玉を囲ってから、▲4六銀 には △4四銀 と銀をぶつける。超速と同じく、銀には銀で対抗する。",
      "Castle with △7-2 king first, then meet ▲4-6 silver with △4-4 silver. As against Super-Speed, a silver is met by a silver.",
      "先 △7二玉 围王，对方 ▲4六银 就 △4四银 顶上去。和超速一样，以银对银。",
    ),
  },
  {
    id: "anaguma",
    side: 1,
    moves: [...G78, "8877", "6272", "7888", "7282", "9998", "3142", "8899", "5254|5556"],
    names: { 13: t("居飛車穴熊へ", "toward Static Rook Anaguma", "走向居飞车穴熊") },
    title: t("居飛車穴熊（▲7七角〜▲8八玉〜▲9八香〜▲9九玉）", "Static Rook Anaguma (▲7-7 bishop, ▲8-8 king, ▲9-8 lance, ▲9-9 king)", "居飞车穴熊（▲7七角〜▲8八玉〜▲9八香〜▲9九玉）"),
    why: t(
      "穴熊に組み切られる前に動く。△5四飛 と浮いて飛車を7筋や横に使うか、△5六歩 で5筋の歩を交換する（どちらも正解）。▲8八銀・▲7九金 まで待つと、穴熊が固くなって手を作りにくい。",
      "Act before the Anaguma is complete: lift the rook to △5-4 to use it on the 7th file or sideways, or exchange the 5th-file pawn with △5-6 (both are correct). If you wait for ▲8-8 silver and ▲7-9 gold, the Anaguma gets hard and it's difficult to make anything happen.",
      "在穴熊围好之前动手。△5四飞 浮起来，把飞车用到 7 路或横向，或者 △5六步 换掉 5 路的步（两种都算对）。等到 ▲8八银・▲7九金，穴熊就硬了，很难找到攻击手段。",
    ),
  },
  {
    id: "anaguma66",
    side: 1,
    moves: [...G78, "6766", "6272", "8877", "7282", "7888", "3142", "9998", "4253", "8899", "6364"],
    names: { 13: t("角筋を止めた穴熊へ", "toward an Anaguma with the bishop closed", "走向堵住角道的穴熊") },
    title: t("▲6六歩 で角筋を止めた居飛車穴熊（▲6七金型へ）", "Static Rook Anaguma that closed the bishop with ▲6-6 pawn (heading for ▲6-7 gold)", "▲6六步 堵住角道的居飞车穴熊（要走 ▲6七金）"),
    why: t(
      "△6四歩 と6筋の歩を突く。▲6六歩 型の穴熊は ▲6五歩 で角筋を通してくるので、それを先に止めておく。このあと銀を △5四銀〜△4五銀 と前に使う。",
      "Push △6-4 pawn. This Anaguma reopens its bishop with ▲6-5 pawn, so stop that first. Then bring the silver forward with △5-4 and △4-5.",
      "△6四步，挺 6 路的步。▲6六步 型的穴熊会走 ▲6五步 打通角道，所以先挡住。之后把银 △5四银〜△4五银 往前用。",
    ),
  },
  {
    id: "migishiken",
    side: 1,
    moves: ["7776", "3334", "6978", "4344", "3948", "5354", "4746", "8252", "4847", "5162", "4756", "3142", "4645", "5455"],
    names: {
      3: t("角道を止める中飛車へ", "you close the bishop and play Central Rook", "走堵住角道的中飞车"),
      13: t("右四間飛車の仕掛け", "Right Fourth File Rook attacks", "右四间飞车开战"),
    },
    title: t("角道を止めた中飛車に、右四間飛車の ▲4五歩", "Closed-bishop Central Rook vs Right Fourth File Rook: ▲4-5 pawn", "堵住角道的中飞车，对方右四间飞车 ▲4五步"),
    why: t(
      "△5五歩 と中央から反撃するのが最善。▲同角 なら △同飛 ▲同銀 と飛車と角を換え、△4五歩 で4筋の拠点を消してから角を打ち込む。△4三銀 と受けるだけだと、▲4八飛 で4筋に戦力を集められる（よくある崩れ方）。",
      "The best is to hit back in the centre with △5-5 pawn. If ▲Bx5-5, trade rook for bishop (△Rx ▲Sx), clear the 4th file with △x4-5 and look to drop the bishop in. Just defending with △4-3 silver lets Black pile up on the 4th file with ▲4-8 rook (a common way to collapse).",
      "最好是 △5五步 从中央反击。▲同角 的话 △同飞 ▲同银 飞角交换，再 △4五步 消掉 4 路的据点，然后打入角。只用 △4三银 防守，对方会 ▲4八飞 把兵力集中到 4 路（常见的崩溃方式）。",
    ),
  },
  // ---------- 先手番 ----------
  {
    id: "s-84fu",
    side: 0,
    moves: ["5756", "8384", "7776", "8485", "8877", "3334", "5655", "7162", "2858", "5142", "7968", "4232", "6857", "6152", "5948", "2233", "4838", "4344", "5756", "5243", "5665", "3222", "3828"],
    names: {
      2: t("居飛車", "Static Rook", "居飞车"),
      22: t("△4三金〜△2二玉 の持久戦", "Slow game with △4-3 gold and △2-2 king", "△4三金〜△2二玉 的持久战"),
    },
    title: t("居飛車が飛車先を伸ばし、△4三金〜△2二玉 と固めてきた", "Static Rook pushes the rook pawn and fortifies with △4-3 gold and △2-2 king", "居飞车伸飞车头的步，再 △4三金〜△2二玉 加固"),
    why: t(
      "△8五歩 には ▲7七角 で飛車先を受け、▲5五歩 で位を取る。相手が △2二玉 と固めたら ▲2八玉 と自分も囲いを先に仕上げる。持久戦なら、▲5四歩 の仕掛けは囲いが終わってからでよい（▲5四歩 を急ぐと損をしやすい）。",
      "Meet △8-5 with ▲7-7 bishop and take the 5th file with ▲5-5. When White fortifies with △2-2 king, finish your own castle first with ▲2-8 king. In a slow game, ▲5-4 can wait until your castle is done (rushing ▲5-4 tends to cost you).",
      "△8五步 就用 ▲7七角 守住飞车头，再 ▲5五步 占位。对方 △2二玉 加固，自己也先 ▲2八玉 把围王完成。持久战的话，▲5四步 开战可以等围好之后（急着走 ▲5四步 容易吃亏）。",
    ),
  },
  {
    id: "s-24fu",
    side: 0,
    moves: ["5756", "3334", "2858", "2324", "5655", "8252", "7776", "7162", "5968", "2233", "6878", "5222", "5554", "5354", "8833+", "2133", "B*82"],
    names: {
      4: t("向かい飛車の気配", "an Opposing Rook is coming", "要走向飞车"),
      12: t("向かい飛車", "Opposing Rook", "向飞车"),
    },
    title: t("相振り：後手が △2四歩 から △2二飛 と向かい飛車に振った", "Both Ranging: White pushes △2-4 and swings to △2-2 (Opposing Rook)", "相振：后手 △2四步 之后 △2二飞 振成向飞车"),
    why: t(
      "玉は ▲6八玉〜▲7八玉 と、相手の飛車が来る2筋から遠いほうに囲う（▲4八玉 と近づけるのはよくある失敗）。△2二飛 と振ったら ▲5四歩 △同歩 で5筋を突き捨て、▲3三角成 △同桂 と角を換えて ▲8二角。飛車が2筋に移って8二が空いているので、角が成り込める。",
      "Castle away from the 2nd file, where White's rook is heading: ▲6-8 and ▲7-8 king (▲4-8 king, toward it, is a common mistake). After △2-2 rook, sacrifice on the 5th file (▲5-4, △x), trade bishops (▲Bx3-3+ △Nx) and drop ▲B*8-2. The rook has left, so 8-2 is empty and the bishop gets in to promote.",
      "王 ▲6八玉〜▲7八玉，围在远离对方飞车要来的 2 路的一侧（走 ▲4八玉 反而靠近，是常见的失误）。对方 △2二飞 之后，▲5四步 △同步 在 5 路弃步，再 ▲3三角成 △同桂 兑角，打 ▲8二角。飞车离开后 8二 空着，角可以打进去升变。",
    ),
  },
  {
    id: "s-32hi",
    side: 0,
    moves: ["5756", "3334", "2858", "8232", "5655", "5162", "5968"],
    names: { 4: t("三間飛車", "Third File Rook", "三间飞车") },
    title: t("相振り：後手が △3二飛 と三間飛車に振った", "Both Ranging: White swings to △3-2 (Third File Rook)", "相振：后手 △3二飞 振成三间飞车"),
    why: t(
      "▲5五歩 で位を取り、玉は ▲6八玉 と、相手の飛車がいる3筋から遠いほうに囲う。相振り飛車では、玉を相手の飛車の正面に置かない。",
      "Take the 5th file with ▲5-5, and castle away from the 3rd file where White's rook is: ▲6-8 king. In Both-Ranging games, don't put your king in front of the opponent's rook.",
      "▲5五步 占位，王 ▲6八玉，围在远离对方飞车所在 3 路的一侧。相振飞车时，不要把王放在对方飞车的正面。",
    ),
  },
  {
    id: "s-55fu",
    side: 0,
    moves: ["5756", "3334", "2858", "6152", "5655", "4344", "7776", "3142", "3938|7968|7978|5948|1716|6766"],
    names: { 6: t("角道を止める", "closes the bishop", "堵住角道") },
    title: t("▲5五歩 で位を取ったら、相手は △4四歩 で角道を止めてきた", "You took the 5th file with ▲5-5, and White closed the bishop with △4-4", "▲5五步 占位后，对方 △4四步 堵住角道"),
    why: t(
      "▲5四歩 とすぐ突かず、駒組みを進める（▲3八銀・▲6八銀・▲4八玉 など。どれでも正解）。早く5筋の歩を交換すると △5三歩 と受けられ、位を手放すだけになりやすい。",
      "Don't push ▲5-4 at once; keep developing (▲3-8 silver, ▲6-8 silver, ▲4-8 king and so on are all correct). An early 5th-file exchange is met by △5-3 pawn, and you just give up your space.",
      "不要马上 ▲5四步，继续布阵（▲3八银・▲6八银・▲4八玉 等都算对）。过早换 5 路的步，对方 △5三步 一垫，只是白白放弃了位。",
    ),
  },
  {
    id: "s-migishiken",
    side: 0,
    moves: ["5756", "3334", "2858", "7162", "5655", "5142", "5948", "4232", "4838", "6364", "3828", "6263", "3938", "8262", "7968", "1314", "6857", "6465", "5756"],
    names: {
      10: t("右四間飛車へ", "toward Right Fourth File Rook", "走向右四间飞车"),
      18: t("右四間飛車の仕掛け", "Right Fourth File Rook attacks", "右四间飞车开战"),
    },
    title: t("後手が右四間飛車（△6四歩・△6三銀・△6二飛）から △6五歩", "White plays Right Fourth File Rook (△6-4 pawn, △6-3 silver, △6-2 rook), then △6-5 pawn", "后手右四间飞车（△6四步・△6三银・△6二飞）之后 △6五步"),
    why: t(
      "▲6八銀→▲5七銀 と上がっておき、△6五歩 には ▲5六銀 と5筋の位の後ろに銀を据える。位を支えながら、6筋から来る攻めにも銀が利く。",
      "Bring the silver up with ▲6-8 and ▲5-7, and answer △6-5 with ▲5-6 silver, right behind your 5th-file pawn. It supports the pawn and also covers the attack coming down the 6th file.",
      "先 ▲6八银→▲5七银，对方 △6五步 就 ▲5六银，把银摆在 5 路位的后面。既支撑住位，也能照顾从 6 路来的进攻。",
    ),
  },
  {
    id: "s-ainaka",
    side: 0,
    moves: ["5756", "5354", "2858", "8252", "7776", "3334", "5948", "5162", "4838", "6272", "3828", "7162", "3938", "6253", "8877"],
    names: { 2: t("相中飛車", "Central Rook vs Central Rook", "相中飞车") },
    title: t("相中飛車：お互いに美濃に組んだところ", "Central Rook vs Central Rook: both sides in Mino castles", "相中飞车：双方都围成美浓"),
    why: t(
      "▲7七角 と上がる。自分から ▲2二角成 と換えると、△同銀 で後手の囲いが整い、角を打ち合う展開になる。▲7七角 なら、角を換えられても ▲同桂 と取れる（つい ▲2二角成 と換えがちなので注意）。",
      "Play ▲7-7 bishop. Trading with ▲Bx2-2+ yourself lets △Sx tidy up White's castle and leads to a bishop-drop fight. After ▲7-7, if White trades you can recapture with the knight (it is tempting to trade with ▲Bx2-2+, so be careful).",
      "▲7七角。自己 ▲2二角成 兑角的话，△同银 让后手的围王变整齐，变成互相打角的局面。走 ▲7七角，被兑角也能 ▲同桂 吃回（很容易顺手走 ▲2二角成，要注意）。",
    ),
  },
];

export const nakabisha: OpeningSet = {
  id: "nakabisha",
  deckPrefix: "n-",
  name: t("中飛車", "Central Rook", "中飞车"),
  note: t(
    "初手から、相手の出方ごとに「こう来たら、中飛車はこう指す」を木の形でたどる。太字が中飛車の手。枝の先の「練習」で、初手からその手順を盤の上で指して覚える（相手の手は自動で進む）。手は やねうら王＋水匠5 で確かめた（中飛車を選ぶための作戦の手は除く）。評価がほぼ同じ手が複数あるところは、どれでも正解にしている。",
    "From the first move, a tree of \"if the opponent plays this, the Central Rook plays that\". Bold moves are the Central Rook's. Press \"Practise\" at the end of a branch to play that line from move 1 on the board (the opponent's moves are played for you). Moves were checked with YaneuraOu + Suisho 5 (except the moves that choose the Central Rook itself); where several moves are about equal, any of them counts.",
    "从第一手开始，按对方的走法分支，用树的形式整理“对方这样走，中飞车就这样应”。粗体是中飞车一方的着法。点分支末端的“练习”，就从第一手开始在棋盘上走这条手顺来记（对方的着法自动走）。着法都用 YaneuraOu＋水匠5 确认过（选择中飞车本身的作战着法除外）。评估值几乎相同的着法有好几步时，走哪一步都算对。",
  ),
  roots: {
    0: t("先手番（初手 ▲5六歩）", "Moving first (▲5-6 pawn on move 1)", "先手（首手 ▲5六步）"),
    1: t("後手番（ゴキゲン中飛車など）", "Moving second (Gokigen Central Rook and more)", "后手（ゴキゲン中飞车等）"),
  },
  prompt: t("中飛車の手を指してください", "Play the Central Rook move", "请走出中飞车一方的着法"),
  lines,
};

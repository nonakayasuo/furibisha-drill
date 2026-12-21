// 中飛車セット。初手から「相手がこう来たら、中飛車はこう指す」を木の形でたどり、盤の上で覚える。
// 1 本の手順（line）は初手から枝の先まで。手順どうしが同じ手で始まる部分は、木の同じ枝になる（src/tree.ts）。
// 指し手は 7776 / 2324+ / B*33 の形。最後の手だけは「3938|7968」のように | で区切って複数の正解を書ける。
// names は相手の手（手数は 1 から）に付ける名前。木の枝分かれと、練習中の盤の下に出る。同じ手に複数の手順が名前を付けたら、先に書いたほうを使う。
//
// 中飛車側の手は、やねうら王＋水匠5（400〜800 万ノード・MultiPV 5）で初手から全部確かめた（scripts/engine-check.ts）。
// - 中飛車を選ぶための作戦の手（▲5六歩・▲5八飛・▲5五歩・△3四歩・△5四歩・△5二飛・△4四歩）は、評価値が少し下がっても指す
//   （いちばん下がるのは、相振りの後手番 g-aifuri で ▲7八飛 に △5二飛 と振る手で 130 ほど）
// - それ以外の手は、水匠の第 1 候補との差がおおむね 50 以内（いちばん大きいのは s-24fu の ▲7八玉 で 70〜85、次が s-84fu・s-anaguma の ▲6八銀 で 50 ほど。読むたびに数十は揺れる）
// - 枝の先の手（title の局面の答え）は、第 1 候補か、差 30 以内の手。正解が複数あるところは、そのどれかが第 1 候補
// - 木の中で同じ局面に別の答えがないこと（手順が入れ替わって同じ局面になる場合も含む）は、テスト（test/sets.test.ts）で確かめる
// 「流れと解説」（nakabisha-study.ts）は scripts/study.ts が作る。手順の先をエンジンの最善手で中盤の終わりまで伸ばし、局面ごとの候補手を記録したもの
// 解説の文章はこのリポジトリのために書いたもの。市販の講座・書籍・プロの棋譜は写していない
import type { Line, OpeningSet, Text } from "./types";


const t = (ja: string, en: string, zh: string): Text => ({ ja, en, zh });

// ゴキゲン中飛車の出だし: ▲7六歩 △3四歩 ▲2六歩 △5四歩 ▲2五歩 △5二飛
const GOKIGEN = ["7776", "3334", "2726", "5354", "2625", "8252"];
// ▲4八銀 △5五歩 ▲6八玉 △3三角
const G48 = [...GOKIGEN, "3948", "5455", "5968", "2233"];
// 居飛車が ▲7八玉 と囲う: ▲7八玉 △6二玉
const G78 = [...G48, "6878", "5162"];


/** 中飛車を選ぶための手の理由（TIPS の先頭に出す）。相中飛車のセットでも使う */
export const NAKABISHA_TIPS: Record<string, Text> = {
  "5756": t(
    "中飛車の目印になる手。5筋の歩を伸ばして、飛車を5筋に振る準備をする。エンジンは別の手を少しだけ好むが、この戦法を選ぶための手なので指す。",
    "The signature move of the Central Rook: push the 5th-file pawn to prepare swinging the rook to the 5th file. The engine slightly prefers other moves, but this is the move that chooses the opening.",
    "中飞车的标志性着法。挺起 5 路的步，为把飞车移到 5 路做准备。引擎稍微更喜欢别的着法，但这是选择这个战法的着法。",
  ),
  "2858": t(
    "飛車を5筋に振る。5筋の歩の後ろに飛車を置き、▲5五歩〜▲5四歩 と5筋から攻める形を作る。",
    "Swing the rook to the 5th file. With the rook behind the 5th-file pawn, you can attack down the centre with ▲P5-5 and ▲P5-4 later.",
    "把飞车移到 5 路。飞车放在 5 路步的后面，形成以后用 ▲5五步〜▲5四步 从 5 路进攻的阵形。",
  ),
  "5655": t(
    "5筋の位を取る。5五の歩は相手の銀が5筋に出てくるのを押さえ、のちに ▲5四歩 と突いて5筋の歩を交換する足場になる。",
    "Take space on the 5th file. The pawn on 5-5 keeps the opponent's silver from coming to the centre and is the base for the later ▲P5-4 exchange.",
    "占 5 路的位。5五的步压制对方的银走到 5 路，也是以后用 ▲5四步 换 5 路步的据点。",
  ),
  "3334": t(
    "角道を開ける。ゴキゲン中飛車は角道を開けたまま中飛車に組むのが特徴で、角を攻めにも受けにも使えるようにしておく。",
    "Open the bishop's diagonal. The Gokigen Central Rook keeps the diagonal open while setting up, so the bishop can be used for both attack and defence.",
    "打开角道。ゴキゲン中飞车的特点是开着角道摆中飞车，让角在进攻和防守时都能用上。",
  ),
  "5354": t(
    "5筋の歩を伸ばし、飛車を5筋に振る準備をする。中飛車を選ぶための手。",
    "Push the 5th-file pawn to prepare swinging the rook to the centre. This is the move that chooses the Central Rook.",
    "挺起 5 路的步，为把飞车移到 5 路做准备。这是选择中飞车的着法。",
  ),
  "8252": t(
    "飛車を5筋に振る。このあと △5五歩 と5筋の位を取りにいき、5筋から攻める形を作る。",
    "Swing the rook to the 5th file. Next, take central space with △P5-5 and build an attack down the centre.",
    "把飞车移到 5 路。接下来用 △5五步 去占 5 路的位，形成从 5 路进攻的阵形。",
  ),
  "4344": t(
    "角道を止める。角交換の筋を消して、玉をしっかり囲ってから戦う形にする。",
    "Block the bishop's diagonal. This removes the bishop-trade lines, so you can castle firmly before the fight starts.",
    "封住角道。消除兑角的变化，先把王围好再开战。",
  ),
};

const lines: Line[] = [
  // ---------- 後手番 ----------
  {
    id: "chokyusen",
    side: 1,
    moves: [...GOKIGEN, "4958", "5455", "2524", "2324", "2824", "5556", "5756", "2288+", "7988", "B*33", "2421+", "3388+", "N*55", "5162"],
    names: {
      3: t("居飛車の本筋", "the main Static Rook line", "居飞车的主流"),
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
      3: t("飛車先より先に金", "gold before the rook pawn", "先上金，不挺飞车头"),
      13: t("右四間飛車の仕掛け", "Right Fourth File Rook attacks", "右四间飞车开战"),
    },
    title: t("角道を止めた中飛車に、右四間飛車の ▲4五歩", "Closed-bishop Central Rook vs Right Fourth File Rook: ▲4-5 pawn", "堵住角道的中飞车，对方右四间飞车 ▲4五步"),
    why: t(
      "△5五歩 と中央から反撃するのが最善。▲同角 なら △同飛 ▲同銀 と飛車と角を換え、△4五歩 で4筋の拠点を消してから角を打ち込む。△4三銀 と受けるだけだと、▲4八飛 で4筋に戦力を集められる（よくある崩れ方）。",
      "The best is to hit back in the centre with △5-5 pawn. If ▲Bx5-5, trade rook for bishop (△Rx ▲Sx), clear the 4th file with △x4-5 and look to drop the bishop in. Just defending with △4-3 silver lets Black pile up on the 4th file with ▲4-8 rook (a common way to collapse).",
      "最好是 △5五步 从中央反击。▲同角 的话 △同飞 ▲同银 飞角交换，再 △4五步 消掉 4 路的据点，然后打入角。只用 △4三银 防守，对方会 ▲4八飞 把兵力集中到 4 路（常见的崩溃方式）。",
    ),
  },
  // ---------- 後手番（深掘り）----------
  {
    id: "chokyusen-28hi",
    side: 1,
    moves: [...GOKIGEN, "4958", "5455", "2524", "2324", "2824", "5556", "5756", "2288+", "7988", "B*33", "2428", "3388+"],
    names: { 17: t("飛車を引いて逃げる", "the rook retreats", "飞车退回") },
    title: t("超急戦で、▲2一飛成 ではなく ▲2八飛 と引いた", "In the Ultra-Rapid line, Black retreats ▲R2-8 instead of ▲R2-1+", "超急战中，对方不走 ▲2一飞成 而是 ▲2八飞 退回"),
    why: t(
      "△8八角成 と銀を取って馬を作る。▲2八飛 は飛車を守った手だが、8八の銀を取られて駒損になり、後手がはっきり優勢（評価値で 700 ほど）。超急戦では △3三角 の両取りが決め手なので、飛車に逃げられても慌てずに銀を取る。",
      "Take the silver with △Bx8-8+ and make a horse. ▲R2-8 saves the rook, but losing the silver on 8-8 leaves Black a piece down and White clearly better (about 700 in evaluation). The △3-3 bishop fork is what decides the Ultra-Rapid line: if the rook runs away, calmly take the silver.",
      "走 △8八角成 吃银，做成马。▲2八飞 虽然保住了飞车，但 8八 的银被吃，子力吃亏，后手明显优势（评估值约 700）。超急战里 △3三角 的双捉是关键，飞车逃走也不要慌，吃银即可。",
    ),
  },
  {
    id: "chosoku-35fu",
    side: 1,
    moves: [...G48, "3736", "3142", "4837", "4253", "3746", "5344", "3635", "3435"],
    names: { 17: t("3筋から仕掛ける", "attacks on the 3rd file", "从 3 路开战") },
    title: t("超速で銀をぶつけ合ったあと、居飛車が ▲3五歩 と突いてきた", "After the silvers face off in Super-Speed, Black pushes ▲3-5 pawn", "超速中银对峙之后，对方 ▲3五步"),
    why: t(
      "△同歩 と取る。取らずにほかの手を指すと、▲3四歩 と取り込まれて 3三の角が働かなくなり、評価値で 400 ほど悪くなる。△同歩 なら 4四の銀が3五の歩を支えるので、互角のまま。",
      "Take with △x3-5. If you play anything else, ▲3-4 pawn takes in and shuts in your bishop on 3-3, costing about 400 in evaluation. After △x3-5 the silver on 4-4 supports the pawn on 3-5 and the game stays level.",
      "走 △同步 吃掉。如果走别的，对方 ▲3四步 吃进来，3三 的角就动不了，评估值差约 400。走 △同步 的话，4四 的银能保护 3五 的步，局面保持均势。",
    ),
  },
  {
    id: "78kin-56fu",
    side: 1,
    moves: [...GOKIGEN, "6978", "5455", "2524", "2324", "2824", "4132", "3948", "5556", "5756", "5256", "5969", "5162"],
    names: { 13: t("銀を上がる", "brings the silver up", "上银") },
    title: t("▲7八金型で飛車先を交換したあと、居飛車が ▲4八銀 と上がった", "After the rook-pawn exchange with ▲7-8 gold, Black plays ▲4-8 silver", "▲7八金型换过飞车头的步之后，对方 ▲4八银"),
    why: t(
      "△5六歩 と突き捨て、▲同歩 △同飛 で飛車を5筋に出す。▲6九玉 と玉をよけたら、△6二玉 と自分の玉も囲いに向かわせる。▲7八金 型の居飛車は玉の行き場所が狭いので、5筋から先に動くと主導権を取れる。",
      "Sacrifice with △5-6 pawn and bring the rook out on the 5th file (▲x △Rx5-6). When the king steps aside with ▲6-9, start castling yourself with △6-2 king. With the gold on 7-8 the Static Rook king has little room, so moving first on the 5th file gives you the initiative.",
      "走 △5六步 弃步，▲同步 △同飞，把飞车走到 5 路。对方 ▲6九玉 躲开后，自己也 △6二玉 开始围王。▲7八金 型的居飞车王的空间很窄，先从 5 路动手就能掌握主动。",
    ),
  },
  {
    id: "kakugawari-22hi",
    side: 1,
    moves: [...GOKIGEN, "8822+", "3122", "7988", "5162", "9796", "2233", "5968", "6272", "9695", "7162", "4746", "5222"],
    names: { 15: t("端の位を取る", "takes the edge", "占边") },
    title: t("角交換のあと、居飛車が ▲9五歩 と端の位を取り、▲4六歩 と突いてきた", "After the bishop trade, Black takes the edge with ▲9-5 and pushes ▲4-6", "兑角之后，对方 ▲9五步 占边，再 ▲4六步"),
    why: t(
      "△6二銀 で囲いを締め、▲4六歩 には △2二飛 と向かい飛車に振り直す。角を換えた中飛車は5筋にこだわらなくてよい。居飛車の玉が薄い2筋から △2四歩 で動く。",
      "Tighten the castle with △6-2 silver, and answer ▲4-6 by switching to an Opposing Rook with △2-2 rook. Once bishops are traded, the Central Rook need not stick to the 5th file: attack with △2-4 on the 2nd file, where Black's king side is thin.",
      "先 △6二银 加固，对方 ▲4六步 就 △2二飞 改走向飞车。兑过角的中飞车不必拘泥 5 路，从居飞车王一侧薄弱的 2 路用 △2四步 动手。",
    ),
  },
  {
    id: "g-48gin",
    side: 1,
    moves: ["7776", "3334", "2726", "5354", "3948", "8252", "5968", "5455", "2625", "2233"],
    names: { 5: t("飛車先より先に銀", "silver before the rook pawn", "先上银，再挺飞车头") },
    title: t("居飛車が ▲2五歩 を後回しにして、先に ▲4八銀 と上がった", "Black delays ▲2-5 and plays ▲4-8 silver first", "对方把 ▲2五步 往后放，先走 ▲4八银"),
    why: t(
      "それでも △5二飛 と振り、▲6八玉 には △5五歩 で位を取る。▲2五歩 が来たら △3三角 で2筋を受ける。これで超速・舟囲い・穴熊の枝と同じ局面になる（手順は違っても、局面が同じなら答えも同じ）。",
      "Swing the rook to △5-2 anyway, and answer ▲6-8 king with △5-5 pawn. When ▲2-5 comes, defend the 2nd file with △3-3 bishop. That reaches the same position as the Super-Speed, Boat castle and Anaguma branches (a different move order, but the same position has the same answer).",
      "照样 △5二飞，对方 ▲6八玉 就 △5五步 占位。对方 ▲2五步 时 △3三角 守住 2 路。这样就和超速・舟围・穴熊那几支变成同一个局面（手顺不同，局面相同答案也相同）。",
    ),
  },
  {
    id: "g-46fu",
    side: 1,
    moves: [...G78, "4746", "6272", "3736", "9394", "2937", "9495", "4645", "7282|3142"],
    names: { 13: t("桂を使う急戦へ", "toward a knight rapid attack", "走向用桂的急战") },
    title: t("居飛車が ▲4六歩〜▲3七桂 と構えて、▲4五歩 と仕掛けてきた", "Black sets up ▲4-6 pawn and ▲3-7 knight, then attacks with ▲4-5", "对方摆好 ▲4六步〜▲3七桂，再 ▲4五步 开战"),
    why: t(
      "▲4六歩 には △7二玉、▲3七桂 には △9四歩〜△9五歩 と、玉を固めて端の位を取っておく。▲4五歩 と仕掛けてきたら、△8二玉 で玉をもう一つ深くするか、△4二銀 で受けの駒を足す（どちらでも正解）。桂を跳ねる急戦は形が早く決まるので、慌てて動かず、受けてから反撃する。",
      "Answer ▲4-6 with △7-2 king and ▲3-7 knight with △9-4 then △9-5, castling and taking the edge. When ▲4-5 comes, either tuck the king one step deeper with △8-2 or add a defender with △4-2 silver (either is correct). A knight-jump rapid attack commits early, so don't rush: defend first, then hit back.",
      "对方 ▲4六步 就 △7二玉，▲3七桂 就 △9四步〜△9五步，先固王、占边。对方 ▲4五步 开战时，走 △8二玉 让王再深一格，或 △4二银 增加防守子（都算对）。跳桂的急战形状很早就定了，不必急着动，先守再反击。",
    ),
  },
  {
    id: "g-aifuri",
    side: 1,
    moves: ["7776", "3334", "6766", "5354", "2878", "8252", "5948", "7374", "1716", "1314", "7968", "5142", "6867", "4232"],
    names: {
      3: t("角道を止めて振り飛車へ", "closes the bishop, Ranging Rook", "堵住角道，走振飞车"),
      5: t("三間飛車", "Third File Rook", "三间飞车"),
    },
    title: t("相振り（後手番）：相手が ▲6六歩〜▲7八飛 と三間飛車に振った", "Both Ranging (moving second): Black closes the bishop and swings to ▲7-8 (Third File Rook)", "相振（后手）：对方 ▲6六步〜▲7八飞 振成三间飞车"),
    why: t(
      "△5二飛 と中飛車に振り、△7四歩 で三間飛車の7筋の歩を止めておく。端歩を突かれたら △1四歩 と受ける。玉は △4二玉〜△3二玉 と、相手の飛車がいる7筋から遠い 3二・2二 のほう（美濃囲い）へ。",
      "Swing to △5-2 (Central Rook) and stop the Third File Rook's 7th-file pawn with △7-4. Answer the edge pawn with △1-4. Castle with △4-2 and △3-2 king, toward 3-2 and 2-2, far from Black's rook on the 7th file (Mino castle).",
      "走 △5二飞 振成中飞车，用 △7四步 挡住三间飞车 7 路的步。对方挺边步就 △1四步 应。王走 △4二玉〜△3二玉，围在离对方 7 路飞车远的 3二・2二 一侧（美浓围）。",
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
      2: t("角道を開ける", "opens the bishop", "打开角道"),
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
    id: "s-nimaigin",
    side: 0,
    moves: ["5756", "3334", "2858", "7162", "5655", "5142", "5948", "4232", "4838", "3142", "1716", "4233", "1615", "3344", "7776", "7374", "7968", "6273", "6857", "7364", "5756"],
    names: {
      10: t("△4二銀〜△4四銀", "△S4-2 to △S4-4", "△4二银〜△4四银"),
      20: t("二枚銀（△6四銀）", "two silvers (△S6-4)", "双银（△6四银）"),
    },
    title: t("居飛車が二枚銀（△4四銀・△6四銀）で 5五 の歩をねらってきた", "Static Rook aims at your 5-5 pawn with two silvers (△S4-4, △S6-4)", "居飞车用双银（△4四银・△6四银）瞄准 5五 的步"),
    why: t(
      "▲5六銀 と、5七 の銀で 5五 の歩を支える（▲2八玉 や ▲6六銀 より 50 ほど良い）。5五 の位は、銀・飛車・角の利きで守る。相手の銀が 2 枚とも 5筋に来ているのに、玉を囲う手や ▲6八飛 のように飛車を 5筋から動かす手を指すと、5五 の歩を取られて位がなくなる。",
      "▲S5-6: support the 5-5 pawn with the silver from 5-7 (about 50 better than ▲K2-8 or ▲S6-6). Hold the 5-5 pawn with silver, rook and bishop. With both enemy silvers aimed at the 5th file, castling moves or moving the rook off the file (like ▲R6-8) let White take the pawn and you lose the center.",
      "▲5六银，用 5七 的银支撑 5五 的步（比 ▲2八玉 或 ▲6六银 好 50 左右）。5五 的位用银、飞车和角来守。对方两个银都对准 5 路时，走围王的棋或 ▲6八飞 这样把飞车移出 5 路，5五 的步就会被吃掉，失去中央。",
    ),
  },
  {
    id: "s-nimaigin-55gin",
    side: 0,
    moves: ["5756", "3334", "2858", "7162", "5655", "5142", "5948", "4232", "4838", "3142", "1716", "4233", "1615", "3344", "7776", "7374", "7968", "6273", "6857", "7364", "5756", "6455", "5655"],
    names: { 22: t("△5五銀 とぶつける", "△S5-5 clash", "△5五银 顶上来") },
    title: t("二枚銀が △5五銀 とぶつけてきた", "The two silvers clash with △S5-5", "双银走 △5五银 顶上来"),
    why: t(
      "▲同銀 と取る（▲同角 より 400 以上良い）。△同銀 ▲同角 △同角 ▲同飛 と取り合うと、5五 には先手の飛車が残り、駒の損得なしで先手が大きく良くなる。5筋の取り合いは、先に利かせてある駒（▲5六銀・▲5八飛・▲7七角）の数で決まる。ぶつかったら逃げずに取る。",
      "Take with ▲Sx5-5 (400+ better than ▲Bx5-5). After △Sx ▲Bx △Bx ▲Rx, Black's rook ends up on 5-5 with even material and a big advantage. A 5th-file fight is decided by the pieces already bearing on it (▲S5-6, ▲R5-8, ▲B7-7). When the silvers clash, take instead of retreating.",
      "用 ▲同银 吃（比 ▲同角 好 400 以上）。△同银 ▲同角 △同角 ▲同飞 互吃下来，5五 留着先手的飞车，子力不亏，先手大优。5 路的互吃，取决于事先盯住的子（▲5六银・▲5八飞・▲7七角）的数量。顶上来了就吃，不要退。",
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

  // ---------- 先手番（深掘り）----------
  {
    id: "s-anaguma",
    side: 0,
    moves: ["5756", "8384", "7776", "8485", "8877", "3334", "5655", "7162", "2858", "5142", "7968", "4232", "6857", "2233", "5948", "3222", "3736", "1112", "5746", "2211", "1716", "3122", "3635"],
    names: { 14: t("穴熊へ", "heading for Anaguma", "走向穴熊") },
    title: t("居飛車が △3三角〜△2二玉〜△1二香〜△1一玉 と穴熊に潜った", "Static Rook tucks into Anaguma: △3-3 bishop, △2-2 king, △1-2 lance, △1-1 king", "居飞车 △3三角〜△2二玉〜△1二香〜△1一玉 钻进穴熊"),
    why: t(
      "穴熊に組んでいる間に、▲3六歩〜▲4六銀 と右の銀を前に出し、▲1六歩 で端も突いておく。△2二銀 と穴熊を閉じたら、▲3五歩 で仕掛ける。△同歩 ▲同銀 と銀を前に出し、3筋から穴熊の上を攻める。穴熊は組み終わると固いので、組んでいる間に攻めの形を作っておく。",
      "While White builds the Anaguma, bring the right silver forward with ▲3-6 pawn and ▲4-6 silver, and push the edge pawn with ▲1-6. When White closes the Anaguma with △2-2 silver, attack with ▲3-5. After △x ▲Sx3-5 the silver leads the attack on top of the Anaguma along the 3rd file. A finished Anaguma is hard to break, so build your attacking shape while it is still being built.",
      "对方组穴熊的时候，走 ▲3六步〜▲4六银 把右银推上去，▲1六步 也挺好边步。对方 △2二银 封好穴熊后，▲3五步 开战。△同步 ▲同银 把银顶上去，从 3 路攻穴熊的上方。穴熊组好后很坚固，要趁对方还在组的时候把进攻的形状摆好。",
    ),
  },
  {
    id: "s-kyusen-54fu",
    side: 0,
    moves: ["5756", "8384", "7776", "8485", "8877", "3334", "5655", "7162", "2858", "6364", "5948", "6263", "1716", "5354", "5554"],
    names: {
      10: t("銀を繰り出す急戦", "rapid attack with the silver", "出银的急战"),
      14: t("5五の位を崩しに来る", "hits your 5-5 pawn", "来冲 5五 的位"),
    },
    title: t("居飛車が △6四歩〜△6三銀 から △5四歩 と、5五の位を崩しに来た", "Static Rook plays △6-4 and △6-3 silver, then hits the 5-5 pawn with △5-4", "居飞车 △6四步〜△6三银 之后 △5四步，来冲 5五 的位"),
    why: t(
      "▲同歩 と取ってよい。△5二銀 と受けても ▲5三歩成 と成り込めて、5筋の飛車の力で中央を破れる（評価値で 1600 ほど優勢）。飛車が5筋にいるかぎり、5五の位に歩をぶつけられたら取って得をする。",
      "Just take with ▲x5-4. Even if White defends with △5-2 silver, ▲5-3 pawn promotes and the rook on the 5th file breaks through the centre (about 1600 better). As long as your rook is on the 5th file, a pawn thrown at your 5-5 pawn can be taken with profit.",
      "走 ▲同步 吃掉即可。对方 △5二银 防守，也能 ▲5三步成 冲进去，靠 5 路飞车的力量突破中央（评估值约优 1600）。只要飞车在 5 路，对方用步来冲 5五 的位，吃掉就是赚。",
    ),
  },
];

export const nakabisha: OpeningSet = {
  id: "nakabisha",
  deckPrefix: "n-",
  name: t("中飛車", "Central Rook", "中飞车"),
  place: t("中飛車の国", "Land of Central Rook", "中飞车之国"),
  note: t(
    "初手から、相手の出方ごとに「こう来たら、中飛車はこう指す」を木の形でたどる。太字が中飛車の手。枝の先の「練習」で、初手からその手順を盤の上で指して覚える（相手の手は自動で進む。「相手の手：自分で指す」にすると自分で動かせる）。手は やねうら王＋水匠5 で確かめた（中飛車を選ぶための作戦の手は除く）。評価がほぼ同じ手が複数あるところは、どれでも正解にしている。",
    "From the first move, a tree of \"if the opponent plays this, the Central Rook plays that\". Bold moves are the Central Rook's. Press \"Practise\" at the end of a branch to play that line from move 1 on the board (the opponent's moves are played for you; switch to \"Opponent: I move\" to move them yourself). Moves were checked with YaneuraOu + Suisho 5 (except the moves that choose the Central Rook itself); where several moves are about equal, any of them counts.",
    "从第一手开始，按对方的走法分支，用树的形式整理“对方这样走，中飞车就这样应”。粗体是中飞车一方的着法。点分支末端的“练习”，就从第一手开始在棋盘上走这条手顺来记（对方的着法自动走；切换到“对方的着法：自己走”就能自己动）。着法都用 YaneuraOu＋水匠5 确认过（选择中飞车本身的作战着法除外）。评估值几乎相同的着法有好几步时，走哪一步都算对。",
  ),
  roots: {
    0: t("先手番（初手 ▲5六歩）", "Moving first (▲5-6 pawn on move 1)", "先手（首手 ▲5六步）"),
    1: t("後手番（ゴキゲン中飛車など）", "Moving second (Gokigen Central Rook and more)", "后手（ゴキゲン中飞车等）"),
  },
  prompt: t("中飛車の手を指してください", "Play the Central Rook move", "请走出中飞车一方的着法"),
  lines,
  // 中飛車を選ぶための手（▲5六歩・▲5八飛・▲5五歩・△3四歩・△5四歩・△5二飛・△4四歩）
  strategy: ["5756", "2858", "5655", "3334", "5354", "8252", "4344"],
  tips: NAKABISHA_TIPS,
  study: () => import("./nakabisha-study").then((m) => m.default),
};

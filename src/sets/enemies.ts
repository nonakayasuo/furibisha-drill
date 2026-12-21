// 戦闘の画面に出す「敵」の名前（相手の作戦）。手順の ID → 名前。セットの手順に enemy があればそちらを使う
import type { Text } from "./types";

const t = (ja: string, en: string, zh: string): Text => ({ ja, en, zh });

export const ENEMIES: Record<string, Record<string, Text>> = {
  nakabisha: {
    chokyusen: t("超急戦", "Ultra-Rapid Attack", "超急战"),
    "24fu": t("飛車先交換の居飛車", "Early Rook-Pawn Exchange", "先换飞车头的居飞车"),
    "78kin": t("7八金型の居飛車", "Gold-on-78 Static Rook", "7八金型居飞车"),
    kakugawari: t("角交換の居飛車", "Bishop-Exchange Static Rook", "换角的居飞车"),
    chosoku: t("超速", "Super-Speedy Silver", "超速"),
    funagakoi: t("舟囲い急戦", "Boat-Castle Rapid Attack", "舟围急战"),
    anaguma: t("居飛車穴熊", "Static Rook Anaguma", "居飞车穴熊"),
    anaguma66: t("6六歩型の穴熊", "Anaguma with ▲6六歩", "6六步型穴熊"),
    migishiken: t("右四間飛車", "Right Fourth-File Rook", "右四间飞车"),
    "chokyusen-28hi": t("超急戦（▲2八飛）", "Ultra-Rapid Attack (▲2八飛)", "超急战（▲2八飞）"),
    "chosoku-35fu": t("超速の▲3五歩", "Super-Speedy ▲3五歩", "超速的▲3五步"),
    "78kin-56fu": t("4八銀型の居飛車", "Silver-on-48 Static Rook", "4八银型居飞车"),
    "kakugawari-22hi": t("端の位を取る居飛車", "Edge-Rank Static Rook", "占端位的居飞车"),
    "g-48gin": t("銀を先に上がる居飛車", "Silver-First Static Rook", "先上银的居飞车"),
    "g-46fu": t("桂を使う急戦", "Knight Rapid Attack", "用桂的急战"),
    "g-aifuri": t("三間飛車", "Third-File Rook", "三间飞车"),
    "s-84fu": t("居飛車の持久戦", "Slow-Game Static Rook", "居飞车持久战"),
    "s-24fu": t("向かい飛車", "Opposing Rook", "向飞车"),
    "s-32hi": t("三間飛車", "Third-File Rook", "三间飞车"),
    "s-55fu": t("角道を止める受け", "Bishop-Blocking Defence", "堵角道的防守"),
    "s-migishiken": t("右四間飛車", "Right Fourth-File Rook", "右四间飞车"),
    "s-ainaka": t("相中飛車", "Mirror Central Rook", "相中飞车"),
    "s-anaguma": t("居飛車穴熊", "Static Rook Anaguma", "居飞车穴熊"),
    "s-kyusen-54fu": t("5筋を崩す急戦", "Fifth-File Rapid Attack", "攻五路的急战"),
    "s-nimaigin": t("居飛車の二枚銀", "Static Rook Twin Silvers", "居飞车双银"),
    "s-nimaigin-55gin": t("ぶつかる二枚銀", "Clashing Twin Silvers", "顶上来的双银"),
  },
  mukaibisha: {
    "ishida-74fu": t("石田流の速攻", "Ishida Quick Attack", "石田流速攻"),
    "ishida-kakoi": t("囲った石田流", "Castled Ishida", "筑好围的石田流"),
    sanken: t("三間飛車", "Third-File Rook", "三间飞车"),
    shiken: t("四間飛車", "Fourth-File Rook", "四间飞车"),
    naka: t("中飛車", "Central Rook", "中飞车"),
    aimukai: t("相向かい飛車", "Mirror Opposing Rook", "相向飞车"),
  },
  ainaka: {
    "s-dougin": t("早い角交換", "Early Bishop Trade", "抢先兑角"),
    "s-77kaku": t("角交換の相中飛車", "Bishop-Trade Twin Central", "兑角相中飞车"),
    "s-57kaku": t("角の打ち込み", "Bishop Drop", "打入的角"),
    "s-55fu": t("5筋の突き捨て", "Fifth-File Pawn Push", "五路冲步"),
    "s-nimaigin": t("相中飛車の二枚銀", "Twin Silvers (Twin Central)", "相中飞车双银"),
    "g-dougin": t("角交換の相中飛車", "Bishop-Trade Twin Central", "兑角相中飞车"),
    "g-82kaku": t("8二をねらう角", "Bishop Eyeing 8-2", "瞄准 8二 的角"),
    "g-55fu": t("5筋の突き捨て", "Fifth-File Pawn Push", "五路冲步"),
  },
};

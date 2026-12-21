// 定跡セットの形。セットは「戦法ひとつ」（中飛車・四間飛車・三間飛車・向かい飛車 など）で、
// 初手から枝の先までの手順（line）を並べる。同じ手で始まる手順は、木の同じ枝にまとまる（src/tree.ts）
import type { Side } from "../shogi";
import type { Study } from "../study-data";

export type Lang = "ja" | "en" | "zh";
export type Text = Record<Lang, string>;

export type Line = {
  /** セットの中で一意の ID。学習の記録の ID は deckPrefix + id */
  id: string;
  /** 振り飛車の側（0 先手・1 後手） */
  side: Side;
  /** 初手からの手順。7776 / 2324+ / B*33 の形。最後の手だけ「3938|7968」と | で複数の正解を書ける */
  moves: string[];
  /** 相手の手の名前（手数 → 名前）。木の枝分かれと、練習中の盤の下に出る */
  names?: Record<number, Text>;
  /** 枝の先の局面の説明 */
  title: Text;
  /** 練習を終えたあとと、木の枝の先に出す理由 */
  why: Text;
  /** 戦闘の画面に出す敵の名前（相手の作戦）。なければ、最後に名前の付いた相手の手 */
  enemy?: Text;
};

export type OpeningSet = {
  id: string;
  /** 学習の記録の ID の頭（例: "n-" なら n-chokyusen） */
  deckPrefix: string;
  /** 戦法の名前 */
  name: Text;
  /** 地図の上の地名（なければ戦法の名前） */
  place?: Text;
  /** セットの説明 */
  note: Text;
  /** 先手番・後手番の木の見出し */
  roots: Record<Side, Text>;
  /** 練習中の「あなたの番」の文言 */
  prompt: Text;
  lines: Line[];
  /** 作戦の手（その戦法を選ぶための手。評価値が少し下がっても指す）。「流れと解説」で、最善との差に注を付ける */
  strategy?: string[];
  /** 振り飛車側の手（短い形）→ その手を指す理由。振り飛車側が序盤（20 手まで）に指したときに、TIPS の先頭に出す（手順から外れていてもよい） */
  tips?: Record<string, Text>;
  /** 「流れと解説」のデータ（scripts/study.ts が作る）。大きいので、使うときに読み込む */
  study?: () => Promise<Study>;
};

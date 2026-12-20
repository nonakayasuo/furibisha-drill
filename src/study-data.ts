// 定跡セットの「流れと解説」のデータの形。scripts/study.ts がエンジンで作る（src/sets/<id>-study.ts）
import type { Position } from "./shogi";

/** 候補手: [短い形の手, 手番の側から見た評価値, その先の読み筋（短い形を空白でつなぐ）] */
export type StudyCandidate = [move: string, score: number, pv: string];

export type Study = {
  /** 作ったエンジンと、1 局面に読ませたノード数 */
  engine: string;
  nodes: number;
  /** 手順の ID → 手順の最後の手のあとに、エンジンの最善手で伸ばした手 */
  cont: Record<string, string[]>;
  /** 局面のキー（posKey）→ 候補手（評価値の高い順。先頭が最善手） */
  pos: Record<string, StudyCandidate[]>;
};

/** 局面のキー。盤・持ち駒・手番を FNV-1a で 32 ビットにして 36 進にする */
export function posKey(p: Position): string {
  const s = `${p.board.join(",")}/${p.hands[0].join(",")}/${p.hands[1].join(",")}/${p.side}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

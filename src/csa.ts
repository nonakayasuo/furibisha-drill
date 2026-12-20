// 平手の手順（短い形 7776 / 2324+ / B*33）を CSA 形式の棋譜にする。
// ほかの将棋アプリ（ShogiHome など）に局面を渡すときに使う
import { replay } from "./drill";
import { fileOf, kindOf, rankOf } from "./shogi";

/** 駒の種類（成り駒は +8）→ CSA の駒名 */
const CSA: Record<number, string> = {
  1: "FU", 2: "KY", 3: "KE", 4: "GI", 5: "KI", 6: "KA", 7: "HI", 8: "OU",
  9: "TO", 10: "NY", 11: "NK", 12: "NG", 14: "UM", 15: "RY",
};

/** 対局者の名前・棋譜の名前に入れてはいけない文字（改行とカンマ）を除く */
const clean = (s: string) => s.replace(/[\r\n,]/g, " ").trim();

export function toCsa(kifu: string[], o: { sente?: string; gote?: string; title?: string } = {}): string {
  const { positions, moves } = replay(kifu);
  const lines = ["V2.2", `N+${clean(o.sente ?? "")}`, `N-${clean(o.gote ?? "")}`];
  if (o.title) lines.push(`$EVENT:${clean(o.title)}`);
  lines.push("PI", "+");
  moves.forEach((m, i) => {
    const sign = positions[i]!.side === 0 ? "+" : "-";
    const from = m.from < 0 ? "00" : `${fileOf(m.from)}${rankOf(m.from)}`;
    const after = m.promote ? m.piece + 8 : kindOf(m.piece);
    lines.push(`${sign}${from}${fileOf(m.to)}${rankOf(m.to)}${CSA[after]}`);
  });
  return lines.join("\n") + "\n";
}

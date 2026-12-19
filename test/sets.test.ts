// 定跡セットのデータを確かめる: 指し手が合法・同じ局面で答えが食い違わない・文言が 3 か国語そろっている
import { describe, expect, test } from "bun:test";
import { builtinSets } from "../src/sets";
import { WORDS } from "../src/i18n";
import { buildTree, checkLines, treeHtml } from "../src/tree";
import { replay, toMove } from "../src/drill";
import { legalMoves, makeMove, initialPosition, type Position } from "../src/shogi";
import { sameMove } from "../src/drill";

const clone = (p: Position): Position => ({ board: [...p.board], hands: [[...p.hands[0]], [...p.hands[1]]], side: p.side });

for (const set of builtinSets) {
  describe(set.id, () => {
    test("同じ局面で答えが食い違わない", () => {
      expect(() => checkLines(set.lines, set.id)).not.toThrow();
    });

    test("ID が重ならない", () => {
      const ids = set.lines.map((l) => l.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    for (const l of set.lines) {
      test(`${l.id}: 指し手がすべて合法（最後の手の別解も）`, () => {
        let pos = initialPosition();
        l.moves.forEach((m, i) => {
          const choices = m.split("|");
          if (choices.length > 1) expect(i).toBe(l.moves.length - 1);
          for (const c of choices) {
            const mv = toMove(pos, c);
            expect(legalMoves(pos).some((x) => sameMove(x, mv))).toBe(true);
          }
          const next = clone(pos);
          makeMove(next, toMove(pos, choices[0]!));
          pos = next;
        });
        expect(replay(l.moves.map((m) => m.split("|")[0]!)).moves.length).toBe(l.moves.length);
      });

      test(`${l.id}: 最後の手は振り飛車側の手`, () => {
        expect((l.moves.length - 1) % 2).toBe(l.side);
      });

      test(`${l.id}: 文言が日本語・英語・中国語でそろっている`, () => {
        for (const x of [l.title, l.why, ...Object.values(l.names ?? {})]) {
          for (const lang of ["ja", "en", "zh"] as const) expect(x[lang]?.trim().length).toBeGreaterThan(0);
        }
      });
    }

    test("木の HTML に、手順の数だけ練習のボタンがある", () => {
      const html = ([0, 1] as const).map((side) => treeHtml(buildTree(set.lines, side), "ja", WORDS.ja.tree, set.deckPrefix)).join("");
      expect(html.match(/class="fd-tr-play"/g)?.length).toBe(set.lines.length);
    });
  });
}

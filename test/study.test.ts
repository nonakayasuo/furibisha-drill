import { expect, test } from "bun:test";
import { patternGame, replay, sameMove, toMove } from "../src/drill";
import { initialPosition, legalMoves } from "../src/shogi";
import { builtinSets } from "../src/sets";
import { candidatesAt, explainPv, fullMoves, keyPlies, STUDY_WORDS } from "../src/study";

for (const set of builtinSets.filter((s) => s.study)) {
  test(`${set.id}: 伸ばした手はすべて合法で、すべての局面に候補手がある`, async () => {
    const study = await set.study!();
    for (const l of set.lines) {
      const moves = fullMoves(l, study);
      expect(study.cont[l.id]?.length ?? 0).toBeGreaterThanOrEqual(16);
      const { positions } = replay(moves);
      moves.forEach((m, i) => {
        const legal = legalMoves(positions[i]!);
        expect(legal.some((x) => sameMove(x, toMove(positions[i]!, m)))).toBe(true);
        expect(candidatesAt(study, positions[i]!).length).toBeGreaterThan(0);
      });
    }
  });

  test(`${set.id}: 要所は伸ばした手のうち振り飛車側の手で、練習ではそこだけ答えさせる`, async () => {
    const study = await set.study!();
    for (const l of set.lines) {
      const keys = keyPlies(l, study);
      for (const k of keys) {
        expect(k).toBeGreaterThan(l.moves.length);
        expect((k - 1) % 2).toBe(l.side);
      }
      const cont = study.cont[l.id]!;
      const { game, deck } = patternGame("x", l.side, [], l.moves, cont, keys);
      expect(deck.end).toBe(l.moves.length + cont.length);
      const mineInLine = l.moves.filter((_, i) => i % 2 === l.side).length;
      expect(game.quiz!.length).toBe(mineInLine + keys.length);
    }
  });
}

test("読み筋の説明: 駒の取り合いと損得を書く", () => {
  // ▲7六歩 △3四歩 のあと ▲2二角成 △同銀 は角交換（損得なし）
  const p = replay(["7776", "3334"]).positions[2]!;
  const ex = explainPv(p, ["8822+", "3122"], 0, STUDY_WORDS.ja);
  expect(ex.seq.replace(/\s/g, "")).toBe("▲２二角成△同銀");
  expect(ex.text).toContain("自分は角を、相手は角を取り、駒の損得はない");
  expect(ex.text).toContain("自分の角が成る");
  // 取り合いがなければそう書く
  expect(explainPv(initialPosition(), ["7776"], 0, STUDY_WORDS.ja).text).toContain("駒の取り合いはない");
});

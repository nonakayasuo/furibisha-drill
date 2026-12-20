import { expect, test } from "bun:test";
import { expOf, levelOf, needFor, titleOf, totalExp } from "../src/game";
import { builtinSets } from "../src/sets";
import { EMPTY_STATE, schedule } from "../src/srs";

test("経験値: 一発正解 10、それ以外の正解 4、よく思い出せたら 20 足す", () => {
  expect(expOf({ total: 5, firstTry: 5, quality: 5 })).toBe(70);
  expect(expOf({ total: 5, firstTry: 2, quality: 2 })).toBe(32);
});

test("レベル: 必要な経験値を超えるたびに上がる", () => {
  expect(levelOf(0)).toEqual({ level: 1, into: 0, need: needFor(1) });
  expect(levelOf(needFor(1))).toEqual({ level: 2, into: 0, need: needFor(2) });
  expect(levelOf(needFor(1) + needFor(2) + 5).level).toBe(3);
  expect(titleOf(1, "ja")).toBe("見習いの旅人");
  expect(titleOf(25, "ja")).toBe("振り飛車の伝説");
});

test("経験値は学習の記録（history）から数える", () => {
  const card = schedule(undefined, { total: 4, firstTry: 4, hints: 0, mistakes: {} }, "2026-12-21");
  const state = { ...structuredClone(EMPTY_STATE), cards: { a: card } };
  expect(totalExp(state)).toBe(60);
});

test("入っている定跡の手順には、すべて敵の名前がある", () => {
  for (const s of builtinSets) for (const l of s.lines) expect(l.enemy?.ja, `${s.id}/${l.id}`).toBeTruthy();
});

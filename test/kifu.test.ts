import { expect, test } from "bun:test";
import { KifuError, kifuId, parseKifu } from "../src/kifu-parse";

const KIF = `先手：先手さん
後手：後手さん
手数----指手---------消費時間--
   1 ５六歩(57)   ( 0:01/00:00:01)
   2 ３四歩(33)   ( 0:01/00:00:01)
   3 ５八飛(28)   ( 0:01/00:00:02)
`;

test("KIF を読む", () => {
  const g = parseKifu(KIF);
  expect(g.kifu).toEqual(["5756", "3334", "2858"]);
  expect(g.sente).toBe("先手さん");
  expect(g.gote).toBe("後手さん");
});

test("CSA を読む", () => {
  expect(parseKifu("V2.2\nPI\n+\n+5756FU\n-3334FU\n+2858HI\n").kifu).toEqual(["5756", "3334", "2858"]);
});

test("USI を読む", () => {
  expect(parseKifu("position startpos moves 5g5f 3c3d 2h5h").kifu).toEqual(["5756", "3334", "2858"]);
});

test("同じ棋譜は同じ ID", () => {
  expect(kifuId(["5756", "3334"])).toBe(kifuId(["5756", "3334"]));
  expect(kifuId(["5756", "3334"])).not.toBe(kifuId(["7776", "3334"]));
});

test("読めないものは KifuError", () => {
  expect(() => parseKifu("こんにちは")).toThrow(KifuError);
});

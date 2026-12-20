import { expect, test } from "bun:test";
import { toCsa } from "../src/csa";
import { parseKifu } from "../src/kifu-parse";
import { builtinSets } from "../src/sets";

test("CSA に書き出す（成り・打つ・成り駒が動く）", () => {
  // 角交換して、角を打ち、成り、成った馬が動く
  const kifu = ["7776", "3334", "8822+", "3122", "B*55", "5162", "5533+", "2231", "3343"];
  const csa = toCsa(kifu, { sente: "先手", gote: "後手", title: "テスト" });
  expect(csa).toBe(
    ["V2.2", "N+先手", "N-後手", "$EVENT:テスト", "PI", "+",
      "+7776FU", "-3334FU", "+8822UM", "-3122GI", "+0055KA", "-5162OU", "+5533UM", "-2231GI", "+3343UM", ""].join("\n"),
  );
  expect(parseKifu(csa).kifu).toEqual(kifu);
});

test("名前の改行とカンマは除く", () => {
  expect(toCsa([], { sente: "a,b\nc" })).toContain("N+a b c\n");
});

test("定跡セットの手順は、CSA に書き出して読み戻すと同じになる", () => {
  for (const s of builtinSets) {
    for (const l of s.lines) {
      const kifu = l.moves.map((m) => m.split("|")[0]!);
      expect(parseKifu(toCsa(kifu)).kifu).toEqual(kifu);
    }
  }
});

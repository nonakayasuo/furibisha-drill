import { expect, test } from "bun:test";
import { WORDS } from "../src/i18n";
import { buildTree, checkLines, namesByPath, treeHtml, treeOrder } from "../src/tree";
import { builtinSets } from "../src/sets";
import type { Line } from "../src/sets";

const t = (s: string) => ({ ja: s, en: s, zh: s });
const lines: Line[] = [
  { id: "a", side: 0, moves: ["5756", "3334", "2858"], names: { 2: t("角道を開ける") }, title: t("A"), why: t("a") },
  { id: "b", side: 0, moves: ["5756", "8384", "2858"], title: t("B <b>"), why: t("b") },
];

test("同じ手で始まる手順は 1 本の枝にまとまり、相手の手で分かれる", () => {
  const root = buildTree(lines, 0);
  expect(root.children.length).toBe(1);
  expect(root.children[0]!.children.map((c) => c.move)).toEqual(["3334", "8384"]);
  expect(root.children[0]!.mine).toBe(true);
  expect(root.children[0]!.children[0]!.name?.ja).toBe("角道を開ける");
});

test("同じ局面で答えが違えば投げる", () => {
  const bad: Line[] = [...lines, { id: "c", side: 0, moves: ["5756", "3334", "7776"], title: t("C"), why: t("c") }];
  expect(() => checkLines(bad, "x")).toThrow(/c/);
});

test("手順の入れ替わりで同じ局面になっても、食い違いを見つける", () => {
  const bad: Line[] = [
    { id: "p", side: 0, moves: ["7776", "3334", "5756", "8384", "2858"], title: t("P"), why: t("p") },
    { id: "q", side: 0, moves: ["5756", "3334", "7776", "8384", "6978"], title: t("Q"), why: t("q") },
  ];
  expect(() => checkLines(bad, "x")).toThrow();
});

test("名前は初手からの手順で引ける", () => {
  expect(namesByPath(lines).get("5756,3334")?.ja).toBe("角道を開ける");
});

test("HTML は文字をエスケープし、練習のボタンに記録の ID を付ける", () => {
  const html = treeHtml(buildTree(lines, 0), "ja", WORDS.ja.tree, "x-");
  expect(html).toContain('data-deck="x-a"');
  expect(html).toContain("B &lt;b&gt;");
  expect(html).not.toContain("<b>");
});

test("出題の順は木に並ぶ順（上から）と同じ", () => {
  for (const s of builtinSets) {
    const shown = ([0, 1] as const)
      .map((side) => treeHtml(buildTree(s.lines, side), "ja", WORDS.ja.tree, s.deckPrefix))
      .join("")
      .match(/data-deck="[^"]+"/g)!
      .map((x) => x.slice(11 + s.deckPrefix.length, -1));
    expect(treeOrder(s.lines).map((l) => l.id)).toEqual(shown);
    expect(shown.length).toBe(s.lines.length);
  }
});

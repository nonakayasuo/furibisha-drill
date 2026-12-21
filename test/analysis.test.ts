import { expect, test } from "bun:test";
import { fromStudies, reportMove, TIP_WORDS, tipLines, verdictOf, type EvalInfo } from "../src/analysis";
import { replay } from "../src/drill";
import { initialPosition } from "../src/shogi";
import { nakabisha } from "../src/sets";
import { fullMoves, STUDY_WORDS } from "../src/study";
import { posKey } from "../src/study-data";

const study = await nakabisha.study!();
const line = nakabisha.lines.find((l) => l.id === "chokyusen")!;
const moves = fullMoves(line, study);
const { positions } = replay(moves);

test("解説のデータから局面の候補手を引く", () => {
  const info = fromStudies([study], positions, moves, 10)!;
  expect(info.source).toBe("data");
  expect(info.cands.length).toBeGreaterThan(0);
  expect(info.engine).toBe(study.engine);
});

test("データにない局面でも、1 つ前の局面の候補にある手なら、その評価値と読み筋を使う", () => {
  // 本線から外れる手（候補の 2 番目以降）で、指したあとの局面がデータにないものを探す
  let found = false;
  for (let i = 0; i < moves.length && !found; i++) {
    for (const alt of fromStudies([study], positions, moves, i)!.cands.slice(1)) {
      const kifu = [...moves.slice(0, i), alt[0]];
      const r = replay(kifu);
      if (fromStudies([study], r.positions, kifu.concat(), i + 1) && Object.hasOwn(study.pos, posKey(r.positions[i + 1]!))) continue;
      const info = fromStudies([study], r.positions, kifu, i + 1)!;
      // 指したあとは相手の番なので、評価値の向きが逆になる。最善手は読み筋の先頭
      expect(info.cands[0]![1]).toBe(-alt[1]);
      expect(info.cands[0]![0]).toBe(alt[2].split(" ")[0] ?? "");
      found = true;
      break;
    }
  }
  expect(found).toBe(true);
});

test("指した手の評価: 最善なら損は 0、ほかの手なら最善との差", () => {
  const i = 10;
  const p = positions[i]!;
  const bInfo: EvalInfo = { cands: [["7776", 100, ""], ["2726", 40, ""]], source: "data", engine: "x" };
  const best = reportMove(p, "7776", bInfo, null, p.side);
  expect(best.loss).toBe(0);
  expect(best.best).toBeUndefined();
  expect(best.before).toBe(100);
  expect(best.after).toBe(100);
  const worse = reportMove(p, "2726", bInfo, null, p.side);
  expect(worse.loss).toBe(60);
  expect(worse.best).toBe("7776");
  expect(worse.delta).toBe(-60);
  // 相手から見ると符号が逆
  const opp = reportMove(p, "2726", bInfo, null, (1 - p.side) as 0 | 1);
  expect(opp.before).toBe(-100);
  expect(opp.after).toBe(-40);
  // 指したあとの局面の読みがあれば、それを優先する（手番が替わるので符号を反転）
  const after: EvalInfo = { cands: [["3334", -30, ""]], source: "engine", engine: "y" };
  expect(reportMove(p, "2726", bInfo, after, p.side).after).toBe(30);
});

test("判定の区切りは「流れと解説」と同じ", () => {
  expect([0, 30, 31, 100, 101, 300, 301].map(verdictOf)).toEqual([0, 0, 1, 1, 2, 2, 3]);
});

test("TIPS: 手書きの説明を先頭に、次善手との差と読み筋を続ける", () => {
  const p = initialPosition();
  const info: EvalInfo = { cands: [["7776", 80, "3334 2726"], ["2726", -50, "8384 2625"]], source: "data", engine: "x" };
  const lines = tipLines({ before: p, move: "7776", info, hand: "角道を開ける" }, STUDY_WORDS.ja, TIP_WORDS.ja);
  expect(lines[0]).toBe("角道を開ける");
  expect(lines[1]).toContain("130");
  expect(lines.some((l) => l.includes("▲２六歩"))).toBe(true);
  expect(lines.at(-1)).toContain("▲７六歩");
});

test("TIPS: 作戦の手は、最善より低くても理由を書く", () => {
  const p = initialPosition();
  const info: EvalInfo = { cands: [["7776", 60, ""], ["5756", -10, ""]], source: "data", engine: "x" };
  const lines = tipLines({ before: p, move: "5756", info, strategy: true }, STUDY_WORDS.ja, TIP_WORDS.ja);
  expect(lines[0]).toContain("作戦の手");
  expect(lines[0]).toContain("70");
});

test("TIPS: データがなく手書きの説明もなければ、そう書く", () => {
  expect(tipLines({ before: initialPosition(), move: "7776", info: null }, STUDY_WORDS.ja, TIP_WORDS.ja)).toEqual([TIP_WORDS.ja.none]);
});

test("中飛車セットの作戦の手には、どれも手書きの説明がある", () => {
  for (const m of nakabisha.strategy ?? []) expect(nakabisha.tips?.[m]?.ja).toBeTruthy();
});

test("TIPS: 指す前の候補にない手は、指したあとの局面の読みで差と進み方を書く", () => {
  const p = initialPosition();
  const info: EvalInfo = { cands: [["7776", 90, ""]], source: "data", engine: "x" };
  const after: EvalInfo = { cands: [["3334", 10, "7776"]], source: "engine", engine: "y" };
  const lines = tipLines({ before: p, move: "9796", info, after }, STUDY_WORDS.ja, TIP_WORDS.ja);
  expect(lines[0]).toContain("100");
  expect(lines[1]).toContain("▲９六歩 △３四歩 ▲７六歩");
});

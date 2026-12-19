import { expect, test } from "bun:test";
import { schedule, status } from "../src/srs";

test("全部一発で正解すると、次の復習は先になる", () => {
  const c = schedule(undefined, { total: 10, firstTry: 10, hints: 0, mistakes: {} }, "2026-01-01");
  expect(c.due > "2026-01-01").toBe(true);
  expect(status(c, "2026-01-01")).toBe("later");
  expect(status(c, c.due)).toBe("due");
});

test("まだ解いていないものは new", () => {
  expect(status(undefined, "2026-01-01")).toBe("new");
});

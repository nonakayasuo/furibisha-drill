import { beforeEach, expect, test } from "bun:test";
import { migrateStorage } from "../src/migrate";

const data = new Map<string, string>();
beforeEach(() => {
  data.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
});

test("前の名前の記録を写し、元は残す", () => {
  data.set("old:v1", "progress");
  data.set("old:games:v1", "games");
  migrateStorage("old", "new");
  expect(data.get("new:v1")).toBe("progress");
  expect(data.get("new:games:v1")).toBe("games");
  expect(data.get("old:v1")).toBe("progress");
});

test("新しい記録があれば上書きしない", () => {
  data.set("old:v1", "old");
  data.set("new:v1", "new");
  migrateStorage("old", "new");
  expect(data.get("new:v1")).toBe("new");
});

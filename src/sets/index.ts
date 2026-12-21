// 入っている定跡セット。セットを足すときは src/sets/<id>.ts を作ってここに並べる
import { ainaka } from "./ainaka";
import { mukaibisha } from "./mukaibisha";
import { nakabisha } from "./nakabisha";
import { ENEMIES } from "./enemies";
import type { OpeningSet } from "./types";

export const builtinSets: OpeningSet[] = [nakabisha, mukaibisha, ainaka];
// 戦闘の画面の敵の名前（src/sets/enemies.ts）を手順に付ける
for (const s of builtinSets) for (const l of s.lines) l.enemy ??= ENEMIES[s.id]?.[l.id];
export { ainaka, mukaibisha, nakabisha };
export type { Lang, Line, OpeningSet, Text } from "./types";

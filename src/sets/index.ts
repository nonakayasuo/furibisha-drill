// 入っている定跡セット。セットを足すときは src/sets/<id>.ts を作ってここに並べる
import { mukaibisha } from "./mukaibisha";
import { nakabisha } from "./nakabisha";
import type { OpeningSet } from "./types";

export const builtinSets: OpeningSet[] = [nakabisha, mukaibisha];
export { mukaibisha, nakabisha };
export type { Lang, Line, OpeningSet, Text } from "./types";

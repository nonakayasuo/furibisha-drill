# 定跡セットを足す

1. `src/sets/<id>.ts` を作り、`OpeningSet`（`src/sets/types.ts`）を書き出す。手順は初手から枝の先まで。最後の手だけ `3938|7968` のように `|` で複数の正解を書けます
2. `src/sets/index.ts` の `builtinSets` に足す。作戦の手（`strategy`）には、`tips` に理由を書くと TIPS の先頭に出ます（覚える側の 20 手目までの手）
3. `bun test` で、指し手が合法か・同じ局面で答えが食い違っていないか（手順の入れ替わりも含む）を確かめる
4. USI エンジンで覚える側の手を確かめる
5. 「流れと解説」のデータを作る。手順の先をエンジンの最善手で伸ばし、局面ごとの候補手を `src/sets/<id>-study.ts` に書き出します（途中で止めても、続きから作れます）。セットの `study` に `() => import("./<id>-study").then((m) => m.default)` を書くと使われます

```sh
bun scripts/engine-check.ts --engine /path/to/YaneuraOu --eval-dir /path/to/eval --option FV_SCALE=24 --set <id>
bun scripts/study.ts --engine /path/to/YaneuraOu --eval-dir /path/to/eval --option FV_SCALE=24 --threads 8 --nodes 4000000 --set <id>
```

手順を変えたら、その手順の ID を `--line` に付けて `scripts/study.ts` を回し直してください（読んだことのある局面は読み直しません）。

中飛車セットの目安は `src/sets/nakabisha.ts` の先頭に書いてあります（作戦の手を除き、エンジンの第 1 候補との差がおおむね 50 以内、枝の先の答えは第 1 候補か差 30 以内）。解説の文章は自分で書いてください。市販の講座・書籍・プロの棋譜は写さないでください。

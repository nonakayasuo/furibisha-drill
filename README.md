# 振り飛車ドリル（furibisha-drill）

振り飛車の定跡を、初手から「相手がこう来たら、こう指す」の木でたどり、盤の上で指して覚えるドリルです。自分の棋譜（KIF・KI2・CSA・USI）を読み込んで覚えることもできます。うまく思い出せたものほど、次の復習までの間隔が広がります（間隔反復、SM-2 方式）。

デモ: https://nonakayasuo.github.io/furibisha-drill/

- **定跡セット**: 戦法ごとのセットに、初手から枝の先までの手順が入っています。同じ手で始まる手順は木の同じ枝にまとまり、相手の手で分かれます。枝の先の「練習」で、初手からその手順を盤の上で指します（相手の手は自動で進みます）。今は **中飛車**（先手番 8・後手番 16 の手順。超急戦・超速・舟囲い急戦・居飛車穴熊・角交換・桂の急戦・相振り飛車・対穴熊・対急戦 など）と、**向かい飛車（後手・相振り）**（相手も振り飛車のとき。石田流 2・三間・四間・中飛車・相向かい飛車 の 6 手順）が入っています。枝の見出しには「何手目・相手の手 → 自分の応手・その先の手順の数」が出て、枝の先には答える局面の図と、開くと出る答えと理由があります
- **流れと解説**: 枝の先の「流れと解説」で、その手順の先をエンジン（やねうら王＋水匠5）の読みで中盤の終わり（60 手前後）まで 1 手ずつ盤で見られます。局面ごとに「ここで別の手ならどうなるか」を、自分の手・相手の手の両方について、評価値・その先の読み筋・駒の取り合い（駒得／駒損・成り込み・王手）で説明し、「盤で見る」でその読み筋を盤で 1 手ずつ確かめられます。開いている間は部品の幅が 72rem まで広がり、広い画面では盤（左）と解説（右）の 2 列になります（埋め込む側は、本文の幅を `furibisha-drill.studying` のときに広げてください）。練習では、伸ばした先の手のうち、第 2 候補より 150 以上良い「要所」の手だけを答えます
- **棋譜の読み込み**: 平手の KIF・KI2・CSA・USI を読み込み、覚える側の手を指して覚えます
- **サンプルの対局**: 埋め込む側が、評価値と最善手のついた対局を渡せます。評価値を大きく落とした手は覚えさせず、その局面で最善手を当てる「悪手」の問題を作ります
- 日本語・英語・中国語
- 読み込んだ棋譜と学習の記録は、ブラウザの localStorage にだけ置きます。どこにも送りません

## 使い方

### ページに置く（1 ファイル）

```html
<script type="module" src="https://nonakayasuo.github.io/furibisha-drill/furibisha-drill.js"></script>
<furibisha-drill lang="ja"></furibisha-drill>
```

### パッケージとして読み込む

```sh
bun add github:nonakayasuo/furibisha-drill
```

```ts
import { define } from "furibisha-drill";
define(); // <furibisha-drill> を登録する
```

TypeScript のまま配っています。Vite・Astro・Bun など、TypeScript を変換できるバンドラーで読み込んでください。

### 属性とプロパティ

| | |
|---|---|
| `lang` 属性 | `ja` / `en` / `zh`。なければ `<html lang>`、それもなければ `ja` |
| `storage-prefix` 属性 | localStorage のキーの頭（既定 `furibisha-drill`）。前の記録を引き継ぐときや、1 ページに 2 つ置くときに変える |
| `samples` プロパティ | サンプルの対局 `{ title, note?, games: [{ id, me, kifu, evals?, best?, label }] }`。子要素の `<script type="application/json" data-samples>` に書いてもよい |
| `sets` プロパティ | 定跡セット（既定は入っているセット全部） |

`samples` と `sets` は、要素がページに入る前に設定してください。

```html
<furibisha-drill lang="ja">
  <script type="application/json" data-samples>
    { "title": "サンプル", "games": [{ "id": "g1", "me": 0, "kifu": ["5756", "3334", "2858"], "label": "例" }] }
  </script>
</furibisha-drill>
```

指し手は `7776`（7七→7六）、`2324+`（成る）、`B*33`（角を 3三に打つ）の形です。`evals` は局面ごとの評価値（覚える側から見た値。初期局面から最後の局面まで）、`best` は各局面の最善手（`▲7六歩` などの表記）です。

### 見た目を変える

CSS 変数で色と字を変えられます。埋め込む側に `--ink`・`--paper`・`--rule` などがあれば、それを使います。

```css
furibisha-drill {
  --fd-ink: #222;        /* 文字 */
  --fd-ink-soft: #666;   /* 補足の文字 */
  --fd-paper: #fff;      /* 地 */
  --fd-rule: #0002;      /* 罫 */
  --fd-font-koma: serif; /* 棋譜の字 */
}
```

## 定跡セットを足す

1. `src/sets/<id>.ts` を作り、`OpeningSet`（`src/sets/types.ts`）を書き出す。手順は初手から枝の先まで。最後の手だけ `3938|7968` のように `|` で複数の正解を書けます
2. `src/sets/index.ts` の `builtinSets` に足す
3. `bun test` で、指し手が合法か・同じ局面で答えが食い違っていないか（手順の入れ替わりも含む）を確かめる
4. USI エンジンで振り飛車側の手を確かめる
5. 「流れと解説」のデータを作る。手順の先をエンジンの最善手で伸ばし、局面ごとの候補手を `src/sets/<id>-study.ts` に書き出します（途中で止めても、続きから作れます）。セットの `study` に `() => import("./<id>-study").then((m) => m.default)` を書くと使われます

```sh
bun scripts/engine-check.ts --engine /path/to/YaneuraOu --eval-dir /path/to/eval --option FV_SCALE=24 --set <id>
bun scripts/study.ts --engine /path/to/YaneuraOu --eval-dir /path/to/eval --option FV_SCALE=24 --threads 8 --nodes 4000000 --set <id>
```

手順を変えたら、その手順の ID を `--line` に付けて `scripts/study.ts` を回し直してください（読んだことのある局面は読み直しません）。

中飛車セットの目安は `src/sets/nakabisha.ts` の先頭に書いてあります（作戦の手を除き、エンジンの第 1 候補との差がおおむね 50 以内、枝の先の答えは第 1 候補か差 30 以内）。解説の文章は自分で書いてください。市販の講座・書籍・プロの棋譜は写さないでください。

## 開発

```sh
bun install
bun test           # テスト
bun run typecheck  # 型
bun run build      # dist/（デモのページと furibisha-drill.js）
```

## ライセンス

MIT

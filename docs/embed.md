# ページに埋め込む

## 1 ファイルで置く

```html
<script type="module" src="https://nonakayasuo.github.io/komaoto/komaoto.js"></script>
<komaoto-drill lang="ja"></komaoto-drill>
```

## パッケージとして読み込む

```sh
bun add github:nonakayasuo/komaoto
```

```ts
import { define } from "komaoto";
define(); // <komaoto-drill> を登録する
```

TypeScript のまま配っています。Vite・Astro・Bun など、TypeScript を変換できるバンドラーで読み込んでください。

## 属性とプロパティ

| | |
|---|---|
| `lang` 属性 | `ja` / `en` / `zh`。なければ `<html lang>`、それもなければ `ja` |
| `storage-prefix` 属性 | localStorage のキーの頭（既定 `komaoto`）。1 ページに 2 つ置くときなどに変える |
| `samples` プロパティ | サンプルの対局 `{ title, note?, games: [{ id, me, kifu, evals?, best?, label }] }`。子要素の `<script type="application/json" data-samples>` に書いてもよい |
| `sets` プロパティ | 定跡セット（既定は入っているセット全部） |
| `openPosition` プロパティ | `({ kifu, ply, title, csa }) => void`。あれば「ほかのアプリで開く」が出て、押すといまの局面を渡す。`kifu` は初手からの手順、`ply` は何手指した局面か、`csa` は手順を CSA 形式にしたもの |
| `evaluate` プロパティ | `(kifu) => Promise<{ engine, candidates } \| null>`。あれば「自由に指す」で、解説のデータにない局面もこれで読む。`kifu` は初手からの手順（短い形）、`candidates` は `[手, 手番の側から見た評価値, 読み筋（短い形を空白でつなぐ）]` の配列（評価値の高い順）、`engine` はエンジンの名前 |
| `open-label` 属性 | 「ほかのアプリで開く」の文言を変える（例 `ShogiHome で開く`） |

`samples`・`sets`・`openPosition`・`evaluate` は、要素がページに入る前に設定してください。部品の幅は 76rem まで広がります。狭い画面では、盤・会話の窓・コマンドが縦に並びます。

```html
<komaoto-drill lang="ja">
  <script type="application/json" data-samples>
    { "title": "サンプル", "games": [{ "id": "g1", "me": 0, "kifu": ["5756", "3334", "2858"], "label": "例" }] }
  </script>
</komaoto-drill>
```

指し手は `7776`（7七→7六）、`2324+`（成る）、`B*33`（角を 3三に打つ）の形です。`evals` は局面ごとの評価値（覚える側から見た値。初期局面から最後の局面まで）、`best` は各局面の最善手（`▲7六歩` などの表記）です。

## 見た目を変える

CSS 変数で色と字を変えられます。見出しのドット絵風の字は [DotGothic16](https://fonts.google.com/specimen/DotGothic16)（SIL OFL）を想定しています。部品は字を読み込まないので、埋め込む側で読み込んでください（なければ等幅の字になります）。

```css
komaoto-drill {
  --fd-ink: #f4ecd8;        /* 文字 */
  --fd-ink-soft: #c9c0a8;   /* 補足の文字 */
  --fd-paper: #1c2442;      /* 窓 */
  --fd-bg: #141a2e;         /* 地 */
  --fd-rule-strong: #f4ecd8;/* 窓の枠 */
  --fd-gold: #f3c969;       /* 経験値・決定のボタン */
  --fd-font-game: "DotGothic16", monospace; /* 見出しの字 */
  --fd-font-koma: serif;    /* 棋譜の字 */
}
```

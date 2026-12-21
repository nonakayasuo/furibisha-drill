# 振り飛車ドリル（furibisha-drill）

振り飛車の定跡を、初手から「相手がこう来たら、こう指す」の木でたどり、盤の上で指して覚えるドリルです。自分の棋譜（KIF・KI2・CSA・USI）を読み込んで覚えることもできます。うまく思い出せたものほど、次の復習までの間隔が広がります（間隔反復、SM-2 方式）。

デモ: https://nonakayasuo.github.io/furibisha-drill/

画面は RPG 風です。ホームには主人公の窓（レベル・経験値・称号）、ワールドマップ（定跡セットごとの土地と「自分の棋譜の洞窟」）、今日のクエスト（地図で選んだ土地の、今日の復習と、まだ解いていない手順）が並びます。手順を練習する画面は「戦闘」で、相手の作戦が敵として出てきます。正解の手ごとに敵にダメージを与え、間違えると自分の HP が減ります。経験値は新しく記録せず、学習の記録（復習の履歴）から毎回数えるので、前の記録もそのまま経験値になります。

- **定跡セット**: 戦法ごとのセットに、初手から枝の先までの手順が入っています。地図の土地を選ぶと、手順がクエストのカードで並びます（「戦う」で練習、「流れと解説」で読みを見る）。その下の「定跡の木」では、同じ手で始まる手順が木の同じ枝にまとまり、相手の手で分かれます。枝の先の「練習」で、初手からその手順を盤の上で指します（相手の手は自動で進みます。「相手の手：自分で指す」に切り替えると、次の手を盤に印で出し、その駒を動かすか「▶ 進める」を押すまで待ちます）。今は **中飛車**（先手番 10・後手番 16 の手順。超急戦・超速・舟囲い急戦・居飛車穴熊・角交換・桂の急戦・相振り飛車・対穴熊・対急戦・対二枚銀 など）と、**向かい飛車（後手・相振り）**（相手も振り飛車のとき。石田流 2・三間・四間・中飛車・相向かい飛車 の 6 手順）と、**相中飛車**（お互いに中飛車。先手番 5・後手番 3 の手順。角交換のあとの打ち込み・▲7七角 で換えさせる形・5筋の突き捨て・二枚銀 など）が入っています。枝の見出しには「何手目・相手の手 → 自分の応手・その先の手順の数」が出て、枝の先には答える局面の図と、開くと出る答えと理由があります
- **流れと解説**: 枝の先の「流れと解説」で、その手順の先をエンジン（やねうら王＋水匠5）の読みで中盤の終わり（60 手前後）まで 1 手ずつ盤で見られます。局面ごとに「ここで別の手ならどうなるか」を、自分の手・相手の手の両方について、評価値・その先の読み筋・駒の取り合い（駒得／駒損・成り込み・王手）で説明し、「盤で見る」でその読み筋を盤で 1 手ずつ確かめられます。広い画面では盤（左）と解説（右）の 2 列になります。練習では、伸ばした先の手のうち、第 2 候補より 150 以上良い「要所」の手だけを答えます
- **TIPS**: 自分の手を指すと「なぜその手か」を出します。次に良い手との評価値の差と、その手だとどう進むか（駒の取り合い・成り・王手）、この手から先の進み方を、解説のデータ（エンジンの候補手と読み筋）から作ります。作戦の手（▲5六歩・△5二飛 など）には、セットに書いた説明（`tips`）を先頭に出します
- **自由に指す（検討）**: 戦闘の途中（「自由に指す」）や「流れと解説」の局面（「この局面から自分で指す」）から、盤の駒を好きに動かせます。間違えた手や手順と違う相手の手のまま、先を試すこともできます。1 手ごとに評価値（自分から見て）がどう変わったか（例 `+120 → −80（−200）`）、その手の判定（最善とほぼ同じ／これでもよい／少し損／悪い手）、最善手と TIPS を出します。相手の手は「自動」ならエンジンの最善手で返し、「自分で指す」なら両方の手を自分で指します。評価値は解説のデータから引き、データにない局面は `evaluate`（PC アプリはエンジン）で読みます。ブラウザ版ではデータにない局面は評価値が出ません
- **棋譜の読み込み**: 平手の KIF・KI2・CSA・USI を読み込み、覚える側の手を指して覚えます
- **サンプルの対局**: 埋め込む側が、評価値と最善手のついた対局を渡せます。評価値を大きく落とした手は覚えさせず、その局面で最善手を当てる「悪手」の問題を作ります
- **ほかのアプリで開く**: 埋め込む側が `openPosition` を渡すと、盤と「流れと解説」に「ほかのアプリで開く」が出ます。PC アプリ（`desktop/`）はこれで局面を ShogiHome に渡します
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
| `openPosition` プロパティ | `({ kifu, ply, title, csa }) => void`。あれば「ほかのアプリで開く」が出て、押すといまの局面を渡す。`kifu` は初手からの手順、`ply` は何手指した局面か、`csa` は手順を CSA 形式にしたもの |
| `evaluate` プロパティ | `(kifu) => Promise<{ engine, candidates } \| null>`。あれば「自由に指す」で、解説のデータにない局面もこれで読む。`kifu` は初手からの手順（短い形）、`candidates` は `[手, 手番の側から見た評価値, 読み筋（短い形を空白でつなぐ）]` の配列（評価値の高い順）、`engine` はエンジンの名前 |
| `open-label` 属性 | 「ほかのアプリで開く」の文言を変える（例 `ShogiHome で開く`） |

`samples`・`sets`・`openPosition`・`evaluate` は、要素がページに入る前に設定してください。部品の幅は 76rem まで広がります。狭い画面では、盤・会話の窓・コマンドが縦に並びます。

```html
<furibisha-drill lang="ja">
  <script type="application/json" data-samples>
    { "title": "サンプル", "games": [{ "id": "g1", "me": 0, "kifu": ["5756", "3334", "2858"], "label": "例" }] }
  </script>
</furibisha-drill>
```

指し手は `7776`（7七→7六）、`2324+`（成る）、`B*33`（角を 3三に打つ）の形です。`evals` は局面ごとの評価値（覚える側から見た値。初期局面から最後の局面まで）、`best` は各局面の最善手（`▲7六歩` などの表記）です。

### 見た目を変える

CSS 変数で色と字を変えられます。見出しのドット絵風の字は [DotGothic16](https://fonts.google.com/specimen/DotGothic16)（SIL OFL）を想定しています。部品は字を読み込まないので、埋め込む側で読み込んでください（なければ等幅の字になります）。

```css
furibisha-drill {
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

## PC アプリ（desktop/）

Electron で包んだ PC アプリです（macOS・Windows・Linux）。盤と「流れと解説」の「ShogiHome で開く」で、いまの局面までの手順を CSA にして一時フォルダに書き、[ShogiHome](https://github.com/sunfish-shogi/shogihome)（MIT）をその手数で起動します（`ShogiHome 棋譜.csa -n 手数`）。ShogiHome で検討・保存した棋譜は、「棋譜を持ち込む」から読み込めます。

- 「自由に指す」で解説のデータにない局面は、USI エンジンで読みます（1 局面 100 万ノード・候補 3 つ）。使うのは ShogiHome に登録したエンジン（`usi_engine.json` の先頭。オプションも ShogiHome の値。定跡ファイルだけ使わない）か、メニュー「エンジン」→「エンジンを選ぶ…」で選んだ実行ファイルです
- ShogiHome は別に入れてください（[Releases](https://github.com/sunfish-shogi/shogihome/releases)）。macOS は `/Applications/ShogiHome.app`、Windows は既定のインストール先を探し、見つからなければ場所を聞きます（メニュー「ShogiHome」からも選べます）
- 学習の記録は PC アプリの中に置きます。ブラウザ版の記録は「冒険の書（記録の書き出し）」で書き出し、PC アプリの「棋譜を持ち込む」で読み込むと移せます
- DotGothic16 は `desktop/app/fonts/` に入れてあります（ライセンスは同じフォルダの `OFL.txt`）

```sh
cd desktop
bun install
bun run start      # 開発用に起動
bun run dist       # インストーラー（release/）。macOS は署名なし（ad-hoc）なので、初回は右クリック →「開く」
```

## 定跡セットを足す

1. `src/sets/<id>.ts` を作り、`OpeningSet`（`src/sets/types.ts`）を書き出す。手順は初手から枝の先まで。最後の手だけ `3938|7968` のように `|` で複数の正解を書けます
2. `src/sets/index.ts` の `builtinSets` に足す。作戦の手（`strategy`）には、`tips` に理由を書くと TIPS の先頭に出ます（振り飛車側の 20 手目までの手）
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

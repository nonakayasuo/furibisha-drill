# 駒音（Komaoto）

将棋の定跡や棋譜を、盤の上で指して覚えるドリルです。

[ブラウザで試す](https://nonakayasuo.github.io/komaoto/)・[Mac アプリをダウンロード](https://github.com/nonakayasuo/komaoto/releases/latest)

- 定跡を初手からたどって練習する
- 自分の棋譜（KIF・KI2・CSA・USI）を読み込んで覚える
- 忘れかけたころに復習として出題する
- 日本語・英語・中国語に対応

棋譜と学習の記録は自分のパソコンの中だけに保存し、外には送りません。

## Mac アプリ

[配布ページ](https://github.com/nonakayasuo/komaoto/releases/latest)から、Apple シリコン（M1 以降）は `arm64`、Intel は `x64` の `.dmg` をダウンロードし、「アプリケーション」に入れます。

開発者の署名がないため、初回は警告が出ます。一度開いたあと、「システム設定 → プライバシーとセキュリティ」の「このまま開く」を押してください。

## 埋め込む

```html
<script type="module" src="https://nonakayasuo.github.io/komaoto/komaoto.js"></script>
<komaoto-drill lang="ja"></komaoto-drill>
```

## 開発

```sh
bun install
bun test
bun run build
```

詳しくは [埋め込み](./docs/embed.md)・[PC アプリ](./docs/desktop.md)・[定跡セットの追加](./docs/sets.md) を見てください。

## ライセンス

MIT

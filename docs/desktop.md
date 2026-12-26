# PC アプリ

Electron で包んだ PC アプリです（macOS・Windows・Linux）。盤と「流れと解説」の「ShogiHome で開く」で、いまの局面までの手順を CSA にして一時フォルダに書き、[ShogiHome](https://github.com/sunfish-shogi/shogihome)（MIT）をその手数で起動します（`ShogiHome 棋譜.csa -n 手数`）。ShogiHome で検討・保存した棋譜は、「棋譜を持ち込む」から読み込めます。

- 「自由に指す」で解説のデータにない局面は、USI エンジンで読みます（1 局面 100 万ノード・候補 3 つ）。使うのは ShogiHome に登録したエンジン（`usi_engine.json` の先頭。オプションも ShogiHome の値。定跡ファイルだけ使わない）か、メニュー「エンジン」→「エンジンを選ぶ…」で選んだ実行ファイルです
- ShogiHome は別に入れてください（[Releases](https://github.com/sunfish-shogi/shogihome/releases)）。macOS は `/Applications/ShogiHome.app`、Windows は既定のインストール先を探し、見つからなければ場所を聞きます（メニュー「ShogiHome」からも選べます）
- 学習の記録は PC アプリの中に置きます。ブラウザ版の記録は「冒険の書（記録の書き出し）」で書き出し、PC アプリの「棋譜を持ち込む」で読み込むと移せます
- DotGothic16 は `desktop/app/fonts/` に入れてあります（ライセンスは同じフォルダの `OFL.txt`）

```sh
cd desktop
bun install
bun run start      # 開発用に起動
bun run dist       # インストーラーを release/ に作る
bun run smoke      # 作ったアプリが起動するか確かめる（Mac）
```

`v0.10.1` のようなタグを付けると、GitHub Actions が Mac 用の `.dmg` を作り、GitHub Releases に下書きを置きます。

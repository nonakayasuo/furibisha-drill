// <furibisha-drill> の CSS。要素を置いたときに 1 回だけ <head> の先頭へ入れる（埋め込む側の CSS で上書きできる）。
// RPG 風の見た目（紺の窓に白い枠、ドット絵風の見出し）。色と字は CSS 変数で変えられる:
// --fd-ink（字）・--fd-ink-soft・--fd-paper（窓）・--fd-bg（地）・--fd-rule（罫）・--fd-rule-strong（枠）・--fd-gold・--fd-blue・--fd-red・--fd-font-game（見出しの字）・--fd-font-koma。
// ドット絵風の字は DotGothic16（SIL OFL）を想定。埋め込む側で読み込む（なければ等幅の字）
export const STYLE = String.raw`
furibisha-drill {
  --fd-ink: #f4ecd8;
  --fd-ink-soft: #c9c0a8;
  --fd-paper: #1c2442;
  --fd-bg: #141a2e;
  --fd-deep: #0f1530;
  --fd-shadow: #0b0f1d;
  --fd-rule: #f4ecd838;
  --fd-rule-strong: #f4ecd8;
  --fd-gold: #f3c969;
  --fd-blue: #8fd3ff;
  --fd-red: #e2604a;
  --fd-coral: #ff9e7a;
  --fd-font-game: "DotGothic16", "Hiragino Maru Gothic ProN", "Osaka-Mono", ui-monospace, monospace;
  --fd-font-koma: "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", serif;
  /* 木の盤と駒 */
  --fd-kaya: #d9a456; --fd-kaya-deep: #cf9849; --fd-kaya-edge: #8e5d26; --fd-daiwood: #b9813f;
  --fd-tsuge: #fbecc6; --fd-tsuge-deep: #f1d9a2; --fd-tsuge-edge: #7a4d1c; --fd-kuro: #1a1108; --fd-aka: #b3141b;
  --fd-font-piece: "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif;
  --fd-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.22 0.006' numOctaves='3' seed='4'/%3E%3CfeColorMatrix values='0 0 0 0 0.42 0 0 0 0 0.24 0 0 0 0 0.06 0.5 0 0 0 -0.2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");
  display: grid; gap: 18px; max-width: 76rem; color: var(--fd-ink); background: var(--fd-bg);
  padding: clamp(10px, 2.5vw, 24px); border-radius: 12px; container-type: inline-size; line-height: 1.6;
}
furibisha-drill [hidden] { display: none !important; }
furibisha-drill .fd-px { font-family: var(--fd-font-game); font-weight: 400; letter-spacing: 0.03em; }
furibisha-drill h2 { margin: 0 0 0.5rem; font-size: 1.2rem; }
furibisha-drill h3 { margin: 1rem 0 0.4rem; font-size: 1rem; }
furibisha-drill h4 { margin: 1.4rem 0 0.3rem; font-size: 0.95rem; }
furibisha-drill p { margin: 0.3rem 0; }
furibisha-drill summary { cursor: pointer; }
furibisha-drill summary > h2, furibisha-drill summary > h3 { display: inline; }
furibisha-drill button, furibisha-drill input, furibisha-drill select, furibisha-drill textarea { font: inherit; color: var(--fd-ink); }
furibisha-drill a { color: var(--fd-gold); }
furibisha-drill :focus-visible { outline: 3px solid var(--fd-gold); outline-offset: 2px; }
furibisha-drill .fd-meta { font-size: 0.88rem; color: var(--fd-ink-soft); }
/* RPG の窓 */
furibisha-drill .fd-win {
  background: var(--fd-paper); border: 3px solid var(--fd-rule-strong); border-radius: 10px; padding: 16px 18px;
  box-shadow: 0 0 0 3px var(--fd-paper), 0 6px 0 3px var(--fd-shadow); min-width: 0;
}
furibisha-drill details.fd-win > summary { list-style-position: inside; }
furibisha-drill .fd-start, furibisha-drill .fd-tr-actions, furibisha-drill .fd-actions, furibisha-drill .fd-reset { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
furibisha-drill .fd-start { margin: 6px 0 0; }
furibisha-drill .fd-msg { font-size: 0.9rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-tr-actions button, furibisha-drill .fd-actions button, furibisha-drill .fd-reset button,
furibisha-drill .fd-promo button, furibisha-drill .fd-import-grid button, furibisha-drill .fd-quest-btns button {
  font-size: 0.95rem; min-height: 2.75rem; padding: 6px 14px; border-radius: 6px; cursor: pointer;
  border: 2px solid var(--fd-rule-strong); background: var(--fd-deep);
}
furibisha-drill button.fd-primary, furibisha-drill .fd-promo button[data-promote="1"], furibisha-drill .fd-quest-fight {
  background: var(--fd-gold) !important; color: var(--fd-paper) !important; box-shadow: 0 3px 0 #8a6a22;
}
furibisha-drill .fd-tr-actions button[data-action^="tree"], furibisha-drill .fd-reset button[data-action="reset"] { font-size: 0.85rem; color: var(--fd-ink-soft); }

/* ホーム: 主人公の窓 */
furibisha-drill .fd-home { display: grid; gap: 20px; }
furibisha-drill .fd-hero { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 26px; }
furibisha-drill .fd-hero-who { display: flex; align-items: center; gap: 12px; }
furibisha-drill .fd-hero-who p { margin: 0; }
furibisha-drill .fd-hero-name { font-size: 1.3rem; }
furibisha-drill .fd-hero-title { font-size: 0.88rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-avatar, furibisha-drill .fd-sprite {
  display: grid; place-items: center; flex: none; width: 52px; height: 56px; padding-top: 6px; box-sizing: border-box;
  background: #f0d9a6; color: var(--fd-paper); font-weight: 700; font-size: 24px; font-family: var(--fd-font-piece);
  clip-path: polygon(50% 0, 88% 18%, 100% 100%, 0 100%, 12% 18%);
}
furibisha-drill .fd-hero-lv { flex: 1 1 14rem; }
furibisha-drill .fd-hero-lv p { margin: 0 0 6px; font-size: 1.1rem; }
furibisha-drill .fd-hero-lv small { font-size: 0.85rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-gauge { height: 14px; border: 2px solid var(--fd-rule-strong); border-radius: 4px; background: var(--fd-shadow); overflow: hidden; }
furibisha-drill .fd-gauge > span { display: block; height: 100%; width: 0; background: var(--fd-gold); transition: width 0.4s ease-out; }
furibisha-drill .fd-gauge.hp > span { background: var(--fd-red); }
furibisha-drill .fd-hero-counts { display: flex; gap: 18px; margin: 0; }
furibisha-drill .fd-hero-counts div { display: flex; flex-direction: column-reverse; align-items: center; }
furibisha-drill .fd-hero-counts dt { font-size: 0.85rem; }
furibisha-drill .fd-hero-counts dd { margin: 0; font-size: 1.7rem; line-height: 1.1; }
furibisha-drill .fd-c-clear { color: var(--fd-gold); }
furibisha-drill .fd-c-due { color: var(--fd-blue); }
furibisha-drill .fd-c-new { color: var(--fd-ink-soft); }

/* ホーム: 地図と今日のクエスト */
furibisha-drill .fd-home-main { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); align-items: start; }
@container (min-width: 52rem) { furibisha-drill .fd-home-main { grid-template-columns: minmax(0, 1fr) 19rem; } }
furibisha-drill .fd-home-side { display: grid; gap: 20px; }
furibisha-drill .fd-map { position: relative; height: clamp(300px, 46cqi, 440px); border-radius: 6px; background: #e9dcb8; overflow: hidden; }
furibisha-drill .fd-map-bg { position: absolute; inset: 0; width: 100%; height: 100%; }
furibisha-drill .fd-place {
  position: absolute; left: clamp(4.6rem, var(--x), calc(100% - 4.6rem)); top: clamp(3.2rem, var(--y), calc(100% - 3.6rem));
  transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 3px;
  background: none; border: 0; padding: 4px; cursor: pointer; color: #2a2112; max-width: 11rem;
}
furibisha-drill .fd-place-mark {
  width: 54px; height: 54px; border-radius: 50%; display: grid; place-items: center; font-size: 22px; font-weight: 700; color: #fff8e6;
  background: #b5482f; border: 4px solid #fff8e6; box-shadow: 0 4px 0 #6b5330; font-family: var(--fd-font-piece);
}
furibisha-drill .fd-place:nth-of-type(3) .fd-place-mark { background: #3d6f96; }
furibisha-drill .fd-place:nth-of-type(4) .fd-place-mark { background: #4f7a3a; }
furibisha-drill .fd-place-mark[data-kind="kifu"] { background: #5e5a4e; }
furibisha-drill .fd-place-mark[data-kind="sample"] { background: #7a4f8c; }
furibisha-drill .fd-place[aria-pressed="true"] .fd-place-mark { border-color: var(--fd-gold); outline: 3px solid #2a2112; }
furibisha-drill .fd-place-name { background: #fff8e6; border: 2px solid #2a2112; border-radius: 4px; padding: 1px 8px; font-size: 0.95rem; line-height: 1.5; text-align: center; }
furibisha-drill .fd-place-progress { font-size: 0.8rem; font-weight: 700; white-space: nowrap; background: #fff8e6cc; border-radius: 4px; padding: 0 4px; }
furibisha-drill .fd-place:hover .fd-place-mark { transform: translateY(-2px); }
@container (max-width: 39.99rem) {
  furibisha-drill .fd-map { height: 340px; }
  furibisha-drill .fd-place { max-width: 8.6rem; left: clamp(4.3rem, var(--x), calc(100% - 4.3rem)); }
  furibisha-drill .fd-place-mark { width: 42px; height: 42px; font-size: 18px; border-width: 3px; }
  furibisha-drill .fd-place-name { font-size: 0.82rem; padding: 0 5px; }
  furibisha-drill .fd-place-progress { font-size: 0.72rem; }
}
furibisha-drill .fd-today-list { list-style: none; margin: 0 0 6px; padding: 0; display: grid; gap: 6px; }
furibisha-drill .fd-today-q {
  width: 100%; display: flex; gap: 10px; align-items: baseline; text-align: left; padding: 6px 8px; min-height: 2.75rem;
  background: transparent; border: 1px solid transparent; border-radius: 6px; cursor: pointer; font-size: 0.92rem;
}
furibisha-drill .fd-today-q:hover { border-color: var(--fd-rule); background: var(--fd-deep); }
furibisha-drill .fd-tag { flex: none; font-size: 0.85rem; }
furibisha-drill .fd-tag.due, furibisha-drill .fd-quest.due .fd-quest-status { color: var(--fd-blue); }
furibisha-drill .fd-tag.new, furibisha-drill .fd-quest.new .fd-quest-status { color: var(--fd-coral); }
furibisha-drill .fd-tag.later, furibisha-drill .fd-quest.later .fd-quest-status { color: var(--fd-gold); }
furibisha-drill .fd-go { width: 100%; min-height: 3.2rem; font-size: 1.2rem !important; border: 3px solid var(--fd-rule-strong) !important; }
furibisha-drill .fd-menu { display: grid; gap: 4px; }
furibisha-drill .fd-menu button { text-align: left; background: none; border: 0; padding: 6px 4px; min-height: 2.75rem; color: var(--fd-gold); cursor: pointer; font-size: 0.95rem; }
furibisha-drill .fd-menu button:hover { text-decoration: underline; }

/* ホーム: 土地のクエスト */
furibisha-drill .fd-region-head { font-size: 1.3rem; }
furibisha-drill .fd-quests { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); }
furibisha-drill .fd-quest { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border: 2px solid #3a4570; border-radius: 8px; background: var(--fd-deep); }
furibisha-drill .fd-quest.due { border-color: var(--fd-blue); }
furibisha-drill .fd-quest-status { font-size: 0.85rem; }
furibisha-drill .fd-quest-title { font-weight: 700; line-height: 1.45; overflow-wrap: anywhere; }
furibisha-drill .fd-quest-meta { font-size: 0.82rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-quest-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 4px; }
furibisha-drill .fd-quest-btns button { min-height: 2.6rem; padding: 4px 12px; font-size: 0.9rem; }
furibisha-drill .fd-set { margin-top: 1.2rem; padding-top: 0.6rem; border-top: 1px solid var(--fd-rule); }
furibisha-drill .fd-mine-empty { padding: 10px 12px; border: 1px dashed var(--fd-rule-strong); border-radius: 6px; }
furibisha-drill .fd-import > summary > h2, furibisha-drill .fd-backup > summary > h2 { font-size: 1.1rem; margin: 0; }

/* 戦闘: 敵・盤・主人公と会話の窓。広い画面では 3 列にし、会話の窓（状況・TIPS・コマンド）を主人公の下に置いて、
   盤と一緒に 1 画面に収める。中くらいの画面では盤を画面の高さに合わせて縮め、狭い画面では縦に並べる */
furibisha-drill.battling { max-width: 76rem; }
furibisha-drill .fd-board { display: grid; gap: 18px; }
furibisha-drill .fd-battle { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); align-items: start; }
@container (min-width: 60rem) {
  furibisha-drill .fd-board {
    grid-template-columns: 14rem minmax(0, 34rem) minmax(17rem, 22rem); grid-template-rows: auto 1fr;
    grid-template-areas: "enemy field side" "enemy field msg"; justify-content: center; align-items: start; gap: 16px;
  }
  furibisha-drill .fd-battle { display: contents; }
  furibisha-drill .fd-enemy { grid-area: enemy; }
  furibisha-drill .fd-field { grid-area: field; justify-self: center; width: 100%; max-width: max(22rem, calc((100svh - 11rem) / 1.1)); }
  furibisha-drill .fd-player { grid-area: side; }
  furibisha-drill .fd-msgwin { grid-area: msg; }
  furibisha-drill.freeplay .fd-board { grid-template-columns: minmax(0, 34rem) minmax(18rem, 26rem); grid-template-areas: "field side" "field msg"; }
  furibisha-drill.freeplay .fd-free { grid-area: side; }
  /* 右の列の会話の窓は 状況 → コマンド → 会話の記録・理由・TIPS の順にし、コマンドがいつも見えるようにする */
  furibisha-drill.battling .fd-msgwin { display: grid; gap: 10px; }
  furibisha-drill.battling .fd-msgtext { display: contents; }
  furibisha-drill.battling .fd-status { order: 0; font-size: 1.1rem; }
  furibisha-drill.battling .fd-promo { order: 1; }
  furibisha-drill.battling .fd-commands { order: 2; }
  furibisha-drill.battling .fd-note { order: 3; min-height: 0; }
  furibisha-drill.battling .fd-why { order: 4; }
  furibisha-drill.battling .fd-tip { order: 5; }
  furibisha-drill.battling .fd-player .fd-meta { display: none; }
}
@container (min-width: 40rem) and (max-width: 59.99rem) {
  furibisha-drill .fd-battle { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  /* 盤の下の会話の窓まで 1 画面に入るよう、盤を画面の高さに合わせて縮める（小さくしすぎない） */
  furibisha-drill .fd-field { grid-column: 1 / -1; grid-row: 2; justify-self: center; width: min(100%, 34rem, max(20rem, calc((100svh - 22rem) / 1.1))); }
}
furibisha-drill .fd-field { display: grid; gap: 8px; min-width: 0; }
}
furibisha-drill .fd-enemy, furibisha-drill .fd-player { display: grid; gap: 8px; }
furibisha-drill .fd-enemy p, furibisha-drill .fd-player p { margin: 0; }
furibisha-drill .fd-enemy .fd-title { font-size: 0.85rem; color: var(--fd-coral); font-weight: 400; }
furibisha-drill .fd-enemy-name { margin: 0; font-size: 1.5rem; }
furibisha-drill .fd-enemy-body { display: flex; align-items: center; gap: 12px; }
furibisha-drill .fd-sprite { width: 72px; height: 78px; font-size: 34px; padding-top: 10px; background: #3b2a20; color: #ffb38a; transform: rotate(180deg); }
furibisha-drill .fd-sprite.hit { animation: fd-hit 0.4s; }
furibisha-drill .fd-sprite.down { opacity: 0.35; filter: grayscale(1); }
furibisha-drill .fd-enemy-desc { font-size: 0.88rem; color: var(--fd-ink-soft); line-height: 1.5; }
furibisha-drill .fd-gauge-label span, furibisha-drill .fd-enemy-hp { color: var(--fd-coral); }
furibisha-drill .fd-player-hp { color: var(--fd-blue); }
furibisha-drill .fd-combo { color: var(--fd-gold); }
furibisha-drill .fd-player-name { font-size: 1.15rem; }
furibisha-drill .fd-hearts { display: flex; gap: 8px; }
furibisha-drill .fd-hearts span { width: 24px; height: 20px; background: #3a4570; clip-path: polygon(50% 100%, 0 35%, 15% 5%, 50% 25%, 85% 5%, 100% 35%); }
furibisha-drill .fd-hearts span.full { background: var(--fd-red); }
furibisha-drill.ouch .fd-player { animation: fd-ouch 0.35s; }
@keyframes fd-hit { 0%, 100% { translate: 0; } 20% { translate: -6px 0; filter: brightness(2); } 40% { translate: 6px 0; } 60% { translate: -4px 0; } 80% { translate: 3px 0; } }
@keyframes fd-ouch { 0%, 100% { box-shadow: 0 0 0 3px var(--fd-paper), 0 6px 0 3px var(--fd-shadow); } 30% { box-shadow: 0 0 0 3px var(--fd-red), 0 6px 0 3px var(--fd-red); } }
@media (prefers-reduced-motion: reduce) { furibisha-drill .fd-sprite.hit, furibisha-drill.ouch .fd-player { animation: none; } furibisha-drill .fd-gauge > span { transition: none; } }
/* 会話のウィンドウ */
furibisha-drill .fd-msgwin { display: flex; flex-wrap: wrap; gap: 14px 22px; align-items: flex-start; }
furibisha-drill .fd-msgtext { flex: 999 1 26rem; min-width: 0; display: grid; gap: 6px; }
furibisha-drill .fd-commands { flex: 1 1 21rem; display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
furibisha-drill .fd-commands button { width: 100%; }
furibisha-drill .fd-why { padding: 8px 12px; border-left: 4px solid var(--fd-gold); background: var(--fd-deep); font-size: 0.92rem; }
/* TIPS（その手を指す理由） */
furibisha-drill .fd-tip { padding: 8px 12px; border-left: 4px solid var(--fd-blue); background: var(--fd-deep); font-size: 0.92rem; }
furibisha-drill .fd-tip-head { margin: 0 0 4px; font-weight: 700; color: var(--fd-blue); }
furibisha-drill .fd-tip ul { margin: 0; padding-left: 1.2em; display: grid; gap: 3px; }
furibisha-drill [data-action="opp-mode"][aria-pressed="true"] { border-color: var(--fd-blue); color: var(--fd-blue); }

/* 自由に指す（検討）: 敵と主人公の窓のかわりに、評価値と指した手の窓を出す */
furibisha-drill.freeplay .fd-enemy, furibisha-drill.freeplay .fd-player { display: none; }
furibisha-drill .fd-free { display: grid; gap: 10px; align-content: start; min-width: 0; }
furibisha-drill .fd-free h2 { margin: 0; font-size: 1.2rem; }
furibisha-drill .fd-free h3 { margin: 4px 0 0; font-size: 0.95rem; }
furibisha-drill .fd-free p { margin: 0; }
furibisha-drill .fd-free-noeval { color: var(--fd-ink-soft); }
furibisha-drill .fd-free-last { padding: 8px 12px; border-left: 4px solid var(--fd-ink-soft); background: var(--fd-deep); display: grid; gap: 2px; }
furibisha-drill .fd-free-last.mine { border-left-color: var(--fd-gold); }
furibisha-drill .fd-free-moves { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; max-height: 15rem; overflow: auto; }
furibisha-drill .fd-free-moves button { width: 100%; display: flex; justify-content: space-between; gap: 8px; padding: 2px 8px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; text-align: left; font-family: var(--fd-font-koma); color: var(--fd-ink-soft); }
furibisha-drill .fd-free-moves li.mine button { color: var(--fd-ink); font-weight: 700; }
furibisha-drill .fd-free-moves li.now button { background: var(--fd-ink); color: var(--fd-paper); }
furibisha-drill .fd-free-sc { font-variant-numeric: tabular-nums; font-family: var(--fd-font-game); }
@container (min-width: 40rem) and (max-width: 59.99rem) { furibisha-drill.freeplay .fd-free { grid-column: 1 / -1; grid-row: 3; } }
furibisha-drill .fd-st-free { margin: 0; text-align: center; }

/* 流れと解説（RPG の窓の中） */
furibisha-drill .fd-study.fd-win { padding: 18px; }
furibisha-drill .fd-st-box.key, furibisha-drill .fd-st-trial { color: #3d2c00; }
furibisha-drill .fd-st-box.key p { color: #3d2c00; }

/* 定跡の木 */
furibisha-drill .fd-sets > h2 { margin-top: 1.2rem; }
furibisha-drill .fd-set { margin-top: 0.8rem; }
furibisha-drill .fd-legend { font-size: 0.85rem; padding: 6px 10px; border-left: 3px solid var(--fd-rule-strong); background: color-mix(in srgb, var(--fd-ink) 4%, transparent); }
furibisha-drill .fd-tree { font-size: 0.92rem; }
furibisha-drill .fd-tree p { margin: 0.2rem 0; }
furibisha-drill .fd-tr-run { line-height: 2; }
furibisha-drill .fd-tr-m { white-space: nowrap; font-family: var(--fd-font-koma); color: var(--fd-ink-soft); }
furibisha-drill .fd-tr-m.mine { font-weight: 700; color: var(--fd-ink); }
furibisha-drill .fd-tr-ply { font-size: 0.72rem; color: var(--fd-ink-soft); margin-right: 0.4em; font-variant-numeric: tabular-nums; white-space: nowrap; }
furibisha-drill .fd-tr-who { font-size: 0.7rem; padding: 0 4px; margin-right: 0.3em; border: 1px solid var(--fd-rule-strong); border-radius: 3px; color: var(--fd-ink-soft); }
furibisha-drill .fd-tr-name { font-size: 0.8rem; color: var(--fd-ink-soft); margin-left: 0.4em; }
furibisha-drill .fd-tr-name::before { content: "（"; }
furibisha-drill .fd-tr-name::after { content: "）"; }
furibisha-drill .fd-tr-reply { margin-left: 0.5em; white-space: nowrap; }
furibisha-drill .fd-tr-count { font-size: 0.72rem; color: var(--fd-ink-soft); margin-left: 0.6em; white-space: nowrap; }
furibisha-drill .fd-tr-branches { list-style: none; margin: 0.2rem 0 0.2rem 0.4rem; padding: 0 0 0 0.9rem; border-left: 1px solid var(--fd-rule); }
furibisha-drill .fd-tr-branches > li { margin: 0.15rem 0; }
furibisha-drill .fd-tr-branches details { margin: 0; }
furibisha-drill .fd-tr-branches summary { padding: 3px 0; line-height: 1.8; }
furibisha-drill .fd-tr-leaf { margin: 0.4rem 0 0.8rem; padding: 8px 0; border-top: 1px solid var(--fd-rule); border-bottom: 1px solid var(--fd-rule); }
furibisha-drill .fd-tr-q { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: flex-start; }
furibisha-drill .fd-tr-qtext { flex: 1 1 10rem; display: grid; gap: 4px; align-content: start; }
furibisha-drill .fd-tr-turn { font-size: 0.8rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-tr-title { font-weight: 700; overflow-wrap: anywhere; }
furibisha-drill .fd-tr-play {
  justify-self: start; display: inline-flex; gap: 10px; align-items: baseline; margin-top: 4px;
  padding: 5px 12px; border: 1px solid var(--fd-rule-strong); border-radius: 4px; background: transparent; cursor: pointer;
}
furibisha-drill .fd-tr-play:hover, furibisha-drill .fd-deck:hover { background: color-mix(in srgb, var(--fd-ink) 6%, transparent); }
furibisha-drill .fd-tr-go { font-weight: 700; }
furibisha-drill .fd-tr-ans { margin: 6px 0 0; }
furibisha-drill .fd-tr-ans > summary { font-size: 0.85rem; }
furibisha-drill .fd-tr-why { font-size: 0.85rem; color: var(--fd-ink-soft); margin: 4px 0 0; }

/* 枝の先の小さな局面図 */
furibisha-drill .fd-mini { width: 11.5rem; flex: none; }
furibisha-drill .fd-mini-grid {
  display: grid; grid-template-columns: repeat(9, 1fr); border: 1.5px solid var(--fd-kuro);
  background: linear-gradient(180deg, var(--fd-kaya) 0%, var(--fd-kaya-deep) 100%);
}
furibisha-drill .fd-mini-sq {
  aspect-ratio: 1 / 1.1; display: grid; place-items: center; font-family: var(--fd-font-piece); font-weight: 700; font-size: 0.72rem; line-height: 1;
  color: var(--fd-kuro); border-right: 1px solid rgb(34 23 11 / 0.55); border-bottom: 1px solid rgb(34 23 11 / 0.55);
}
furibisha-drill .fd-mini-sq:nth-child(9n) { border-right: 0; }
furibisha-drill .fd-mini-sq:nth-child(n + 73) { border-bottom: 0; }
furibisha-drill .fd-mini-sq.last { background: rgb(214 70 30 / 0.3); }
furibisha-drill .fd-mini-p { display: inline-block; }
furibisha-drill .fd-mini-p.gote { transform: rotate(180deg); }
furibisha-drill .fd-mini-p.promoted { color: var(--fd-aka); }
furibisha-drill .fd-mini-hand { font-size: 0.72rem; color: var(--fd-ink-soft); margin: 2px 0 !important; }

furibisha-drill .fd-tr-btns { display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; margin: 4px 0 0; }
furibisha-drill .fd-tr-study { padding: 5px 12px; border: 1px solid var(--fd-rule-strong); border-radius: 4px; background: transparent; cursor: pointer; font-size: 0.9rem; }
furibisha-drill .fd-tr-study:hover { background: color-mix(in srgb, var(--fd-ink) 6%, transparent); }

/* 流れと解説。開いている間は、部品の幅を広げる（埋め込む側の本文の幅までは広がる） */
furibisha-drill.studying { max-width: 76rem; }
furibisha-drill .fd-study { display: grid; gap: 14px; container-type: inline-size; }
furibisha-drill .fd-st-top { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: baseline; justify-content: space-between; }
furibisha-drill .fd-st-top .fd-title { font-size: 1.15rem; }
furibisha-drill .fd-st-top button, furibisha-drill .fd-st-alt-actions button, furibisha-drill .fd-st-trial button {
  padding: 6px 12px; border: 1px solid var(--fd-rule-strong); border-radius: 4px; background: transparent; cursor: pointer; font-size: 0.9rem;
}
furibisha-drill .fd-st-howto { font-size: 0.9rem; }
furibisha-drill .fd-st-howto > summary { cursor: pointer; color: var(--fd-ink-soft); }
furibisha-drill .fd-st-howto p { margin: 6px 0 0; padding: 8px 12px; border-left: 3px solid var(--fd-rule-strong); background: color-mix(in srgb, var(--fd-ink) 4%, transparent); }
furibisha-drill .fd-st-grid { display: grid; gap: 18px 32px; grid-template-columns: minmax(0, 1fr); align-items: start; }
@container (min-width: 46rem) {
  furibisha-drill .fd-st-grid { grid-template-columns: minmax(20rem, 30rem) minmax(0, 1fr); }
  furibisha-drill .fd-st-left { position: sticky; top: 12px; }
}
furibisha-drill .fd-st-left { display: grid; gap: 10px; }
furibisha-drill .fd-st-right { display: grid; gap: 18px; min-width: 0; }
furibisha-drill .fd-st-board .fd-mini { width: 100%; max-width: 30rem; }
furibisha-drill .fd-st-board .fd-mini-sq { font-size: clamp(1rem, 4.2cqi, 1.45rem); }
@container (min-width: 46rem) { furibisha-drill .fd-st-board .fd-mini-sq { font-size: 1.45rem; } }
furibisha-drill .fd-st-board .fd-mini-hand { font-size: 0.95rem; margin: 4px 0 !important; }
furibisha-drill .fd-st-board .fd-mini-files, furibisha-drill .fd-st-board .fd-mini-ranks { font-size: 0.8rem; }
furibisha-drill .fd-mini-ban { display: grid; grid-template-columns: 1fr auto; }
furibisha-drill .fd-mini-files { grid-column: 1; display: grid; grid-template-columns: repeat(9, 1fr); text-align: center; font-size: 0.7rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-mini-ban .fd-mini-grid { grid-column: 1; }
furibisha-drill .fd-mini-ranks { grid-column: 2; grid-row: 2; display: grid; grid-template-rows: repeat(9, 1fr); align-items: center; padding-left: 4px; font-size: 0.7rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-st-nav { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 0; }
furibisha-drill .fd-st-nav button { min-width: 3rem; min-height: 2.6rem; padding: 6px 10px; border: 1px solid var(--fd-rule-strong); border-radius: 6px; background: transparent; cursor: pointer; font-size: 1.05rem; }
furibisha-drill .fd-st-nav button[data-st="next"] { background: var(--fd-ink); color: var(--fd-paper); }
furibisha-drill .fd-st-nav button:disabled { opacity: 0.3; cursor: default; }
furibisha-drill .fd-st-ply { font-size: 0.95rem; font-variant-numeric: tabular-nums; min-width: 8em; text-align: center; }
furibisha-drill .fd-st-eval { display: grid; gap: 4px; }
furibisha-drill .fd-st-eval p { margin: 0; }
furibisha-drill .fd-st-evaltext { font-size: 1rem; }
furibisha-drill .fd-st-evaltext strong { font-size: 1.25rem; font-variant-numeric: tabular-nums; margin: 0 0.2em; }
furibisha-drill .fd-st-evalword { padding: 1px 8px; border-radius: 10px; background: color-mix(in srgb, var(--fd-ink) 10%, transparent); font-size: 0.9rem; }
/* 評価値の目盛り: 左が相手の良い側（朱）、右が自分の良い側（緑）。今の値に印を置く */
furibisha-drill .fd-st-bar { position: relative; height: 14px; border-radius: 7px; background: linear-gradient(90deg, var(--fd-aka) 0%, #e9b8b0 35%, #e8e4da 50%, #b9d3b6 65%, #2f6b3a 100%); }
furibisha-drill .fd-st-bar::after { content: ""; position: absolute; left: 50%; top: -2px; bottom: -2px; width: 1px; background: var(--fd-ink-soft); }
furibisha-drill .fd-st-bar > span { position: absolute; top: -4px; bottom: -4px; width: 0 !important; left: var(--at, 50%); transition: left 0.2s; }
furibisha-drill .fd-st-bar > span::before { content: ""; position: absolute; left: -7px; top: 0; bottom: 0; width: 14px; border-radius: 7px; background: var(--fd-paper); border: 3px solid var(--fd-ink); box-sizing: border-box; }
furibisha-drill .fd-st-barlabels { display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-st-trial { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 8px 12px; border-radius: 6px; background: #fff3cd; color: #5c4400; font-weight: 700; }
furibisha-drill.trying .fd-st-board .fd-mini-grid { outline: 3px solid #e0a800; outline-offset: 2px; }
furibisha-drill .fd-st-now { display: grid; gap: 6px; padding: 12px 14px; border: 1px solid var(--fd-rule); border-radius: 8px; }
furibisha-drill .fd-st-now p { margin: 0; }
furibisha-drill .fd-st-kicker { font-size: 0.85rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-st-move strong { font-size: 1.6rem; }
furibisha-drill .fd-st-tags { font-size: 0.9rem; color: var(--fd-ink-soft); margin-left: 0.5em; }
furibisha-drill .fd-st-name { font-size: 1rem; }
furibisha-drill .fd-st-q { font-size: 0.95rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-st-box { padding: 10px 12px; border-radius: 6px; font-size: 0.98rem; line-height: 1.7; }
furibisha-drill .fd-st-box p { margin: 0; }
furibisha-drill .fd-st-box.answer { background: color-mix(in srgb, #2f6b3a 10%, transparent); border-left: 4px solid #2f6b3a; }
furibisha-drill .fd-st-box.key { background: #fff3cd; border-left: 4px solid #e0a800; font-weight: 700; }
furibisha-drill .fd-st-box.result { background: color-mix(in srgb, var(--fd-ink) 5%, transparent); border-left: 4px solid var(--fd-rule-strong); }
furibisha-drill .fd-st-boxhead { font-weight: 700; margin-bottom: 4px !important; }
furibisha-drill .fd-st-engine { font-size: 0.9rem; padding: 6px 10px; border-left: 3px solid var(--fd-rule-strong); color: var(--fd-ink-soft); }
furibisha-drill .fd-st-alts-head { margin: 0 0 10px; font-size: 1.05rem; line-height: 1.6; }
furibisha-drill .fd-st-alt-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
furibisha-drill .fd-st-alt { padding: 12px 14px; border: 1px solid var(--fd-rule); border-left-width: 5px; border-radius: 8px; display: grid; gap: 6px; }
furibisha-drill .fd-st-alt.good { border-left-color: #2f6b3a; }
furibisha-drill .fd-st-alt.ok { border-left-color: #7a8a99; }
furibisha-drill .fd-st-alt.warn { border-left-color: #e0a800; }
furibisha-drill .fd-st-alt.bad { border-left-color: var(--fd-aka); }
furibisha-drill .fd-st-alt p { margin: 0; }
furibisha-drill .fd-st-alt-head strong { font-size: 1.3rem; }
furibisha-drill .fd-st-reply { margin-left: 0.6em; font-size: 0.95rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-st-reply strong { font-size: 1.1rem; }
furibisha-drill .fd-st-verdict { display: inline-block; font-size: 0.85rem; font-weight: 700; padding: 1px 8px; border-radius: 10px; margin-left: 0.4em; vertical-align: 0.15em; color: #fff; background: #7a8a99; }
furibisha-drill .fd-st-verdict.good { background: #2f6b3a; }
furibisha-drill .fd-st-verdict.warn { background: #b88400; }
furibisha-drill .fd-st-verdict.bad { background: var(--fd-aka); }
furibisha-drill .fd-st-score { font-size: 0.95rem; font-variant-numeric: tabular-nums; }
furibisha-drill .fd-st-alt-why { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; font-size: 0.95rem; line-height: 1.7; }
furibisha-drill .fd-st-alt-why dt { font-size: 0.8rem; color: var(--fd-ink-soft); padding-top: 0.2em; white-space: nowrap; }
furibisha-drill .fd-st-alt-why dd { margin: 0; }
furibisha-drill .fd-st-seq { font-family: var(--fd-font-koma); }
furibisha-drill .fd-st-alt-actions { display: flex; flex-wrap: wrap; gap: 8px; }
furibisha-drill .fd-st-alt-actions button[data-st="try"] { font-weight: 700; }
furibisha-drill .fd-st-moves { display: flex; flex-wrap: wrap; gap: 5px; list-style: none; margin: 8px 0 0; padding: 0; }
furibisha-drill .fd-st-moves button { font-size: 0.85rem; padding: 3px 7px; border: 1px solid var(--fd-rule); border-radius: 4px; background: transparent; cursor: pointer; font-family: var(--fd-font-koma); color: var(--fd-ink-soft); }
furibisha-drill .fd-st-moves li.mine button { color: var(--fd-ink); font-weight: 700; }
furibisha-drill .fd-st-moves li.engine button { border-style: dashed; }
furibisha-drill .fd-st-moves li.key button::before { content: "★"; color: #b88400; }
furibisha-drill .fd-st-moves li.now button { background: var(--fd-ink); color: var(--fd-paper); }
furibisha-drill .fd-st-list > summary { cursor: pointer; font-weight: 700; }

/* 一覧 */
furibisha-drill .fd-deck-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; max-height: 26rem; overflow-y: auto; }
furibisha-drill .fd-deck {
  width: 100%; display: grid; grid-template-columns: 4.5rem 1fr auto; gap: 8px; align-items: baseline; text-align: left;
  padding: 6px 8px; border: 0; border-bottom: 1px solid var(--fd-rule); background: transparent; cursor: pointer;
}
furibisha-drill .fd-deck-name { overflow-wrap: anywhere; }
furibisha-drill .fd-deck-status { font-size: 0.8rem; color: var(--fd-ink-soft); }
furibisha-drill .due .fd-deck-status { color: var(--fd-ink); font-weight: 700; }
furibisha-drill .fd-deck-meta { font-size: 0.85rem; color: var(--fd-ink-soft); font-variant-numeric: tabular-nums; }
furibisha-drill .fd-user-deck { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--fd-rule); }
furibisha-drill .fd-user-deck .fd-deck { border-bottom: 0; flex: 1; min-width: 0; }
furibisha-drill .fd-deck-side { font-size: 0.8rem; padding: 2px 4px; border: 1px solid var(--fd-rule); border-radius: 4px; background: transparent; max-width: 9rem; }
furibisha-drill .fd-deck-remove { border: 0; background: transparent; cursor: pointer; font-size: 1.1rem; color: var(--fd-ink-soft); padding: 2px 8px; }

/* 読み込み */
furibisha-drill .fd-import-grid { display: grid; gap: 12px; margin-top: 0.6rem; }
furibisha-drill .fd-import-grid label { display: grid; gap: 4px; font-size: 0.9rem; font-weight: 700; }
furibisha-drill .fd-import-grid small { font-weight: 400; color: var(--fd-ink-soft); }
furibisha-drill .fd-import-grid p { margin: 0; }
furibisha-drill .fd-import-grid input[type="text"], furibisha-drill .fd-import-grid select, furibisha-drill .fd-import-grid textarea {
  font-weight: 400; padding: 6px 8px; border: 1px solid var(--fd-rule-strong); border-radius: 4px; background: var(--fd-paper);
}
furibisha-drill .fd-import-grid textarea { font-family: ui-monospace, monospace; font-size: 0.85rem; resize: vertical; }
furibisha-drill .fd-import-result { display: grid; gap: 2px; margin: 0.6rem 0 0; font-size: 0.9rem; }

/* 盤 */
furibisha-drill .fd-ban {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto;
  padding: 6px 6px 12px 12px; border-radius: 3px; color: #5a3a15;
  background: var(--fd-grain), linear-gradient(180deg, var(--fd-kaya) 0%, var(--fd-kaya-deep) 100%);
  box-shadow: inset 0 1px 0 rgb(255 244 214 / 0.4), 0 3px 0 var(--fd-kaya-edge), 0 5px 0 #6f4518, 0 12px 22px rgb(50 25 0 / 0.3);
}
furibisha-drill .fd-files, furibisha-drill .fd-ranks { font-weight: 700; font-family: var(--fd-font-koma); color: #3a250c; }
furibisha-drill .fd-files { display: grid; grid-template-columns: repeat(9, 1fr); text-align: center; font-size: 0.75rem; padding-bottom: 2px; }
furibisha-drill .fd-ranks { grid-row: 2; grid-column: 2; display: grid; grid-template-rows: repeat(9, 1fr); align-items: center; font-size: 0.86rem; padding-left: 5px; }
furibisha-drill .fd-grid { grid-row: 2; position: relative; container-type: inline-size; display: grid; grid-template-columns: repeat(9, 1fr); border: 2px solid var(--fd-kuro); }
furibisha-drill .fd-sq {
  position: relative; aspect-ratio: 1 / 1.1; padding: 0; margin: 0; border: 0;
  border-right: 1px solid rgb(34 23 11 / 0.8); border-bottom: 1px solid rgb(34 23 11 / 0.8);
  background: transparent; display: grid; place-items: center; cursor: pointer;
}
furibisha-drill .fd-sq:nth-child(9n) { border-right: 0; }
furibisha-drill .fd-sq:nth-child(n + 73):nth-child(-n + 81) { border-bottom: 0; }
furibisha-drill .fd-sq.last { background: rgb(214 70 30 / 0.3); }
furibisha-drill .fd-sq.sel { background: rgb(255 214 90 / 0.55); }
furibisha-drill .fd-sq.dest::after { content: ""; position: absolute; width: 26%; aspect-ratio: 1; border-radius: 50%; pointer-events: none; background: rgb(34 23 11 / 0.42); }
furibisha-drill .fd-sq.capture::after { width: 86%; background: none; box-shadow: inset 0 0 0 3px rgb(214 70 30 / 0.6); }
furibisha-drill .fd-sq.hint, furibisha-drill .fd-hand-piece.hint { box-shadow: inset 0 0 0 3px rgb(40 110 60 / 0.75); }
/* 自分で進めるときの、次に指す手（動かす駒と行き先） */
furibisha-drill .fd-sq.expect, furibisha-drill .fd-hand-piece.expect { box-shadow: inset 0 0 0 3px rgb(30 90 200 / 0.8); background: rgb(80 150 255 / 0.22); }
furibisha-drill .fd-star { position: absolute; border-radius: 50%; pointer-events: none; background: var(--fd-kuro); width: 6px; height: 6px; margin: -3px 0 0 -3px; }

/* 駒: 黄楊の面に墨の字。玉が一番大きく、歩が一番小さい */
furibisha-drill .fd-koma {
  --size: 44px; --s: 0.94;
  position: relative; display: inline-grid; place-items: center; flex: none; pointer-events: none;
  width: var(--size); height: calc(var(--size) * 1.12);
  font-family: var(--fd-font-piece); font-weight: 700; font-size: calc(var(--size) * 0.62); line-height: 1;
  color: var(--fd-kuro); filter: drop-shadow(0.5px 1px 0.5px rgb(50 25 0 / 0.35));
}
furibisha-drill .fd-koma::before, furibisha-drill .fd-koma::after { content: ""; position: absolute; clip-path: polygon(50% 0, 86% 16%, 100% 100%, 0 100%, 14% 16%); }
furibisha-drill .fd-koma::before { inset: 0; background: var(--fd-tsuge-edge); }
furibisha-drill .fd-koma::after { inset: 1.5px; background: linear-gradient(180deg, var(--fd-tsuge) 0%, var(--fd-tsuge-deep) 100%); }
furibisha-drill .fd-koma > span { position: relative; z-index: 1; font-weight: 800; padding-top: 14%; letter-spacing: 0; }
furibisha-drill .fd-koma.gote { transform: rotate(180deg); filter: drop-shadow(-0.5px -1px 0.5px rgb(50 25 0 / 0.35)); }
furibisha-drill .fd-koma.promoted { color: var(--fd-aka); }
furibisha-drill .fd-koma[data-k="8"] { --s: 1; }
furibisha-drill .fd-koma[data-k="7"], furibisha-drill .fd-koma[data-k="6"] { --s: 0.97; }
furibisha-drill .fd-koma[data-k="5"], furibisha-drill .fd-koma[data-k="4"] { --s: 0.94; }
furibisha-drill .fd-koma[data-k="3"], furibisha-drill .fd-koma[data-k="2"] { --s: 0.9; }
furibisha-drill .fd-koma[data-k="1"] { --s: 0.86; }
furibisha-drill .fd-grid .fd-koma { --size: calc(9.2cqi * var(--s)); }

/* 駒台 */
furibisha-drill .fd-hand {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-height: 52px; padding: 6px 10px; border-radius: 4px; color: #2c1c0b;
  background: var(--fd-grain), linear-gradient(170deg, #cc9652 0%, var(--fd-daiwood) 60%, #a06c31 100%);
  box-shadow: inset 0 1px 0 rgb(255 236 200 / 0.4), 0 2px 0 #7a4c1c, 0 6px 12px rgb(50 25 0 / 0.22);
}
furibisha-drill .fd-hand-label { font-size: 0.8rem; margin-right: 4px; color: rgb(44 28 11 / 0.78); font-weight: 700; }
furibisha-drill .fd-hand-pieces { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
furibisha-drill .fd-hand-none { font-size: 0.85rem; color: rgb(44 28 11 / 0.6); }
furibisha-drill .fd-hand-piece { position: relative; display: inline-flex; align-items: flex-end; gap: 2px; padding: 3px 4px; border: 0; border-radius: 4px; background: transparent; }
furibisha-drill button.fd-hand-piece { cursor: pointer; }
furibisha-drill .fd-hand-piece.sel { background: rgb(255 214 90 / 0.55); }
furibisha-drill .fd-hand-piece .fd-koma { --size: calc(34px * var(--s)); }
furibisha-drill .fd-hand-piece small {
  min-width: 1.35em; padding: 0 4px; border-radius: 999px; text-align: center; line-height: 1.35;
  font-size: 0.7rem; font-weight: 700; font-variant-numeric: tabular-nums; background: var(--fd-kuro); color: var(--fd-tsuge);
}
:root[data-theme="dark"] furibisha-drill .fd-ban, :root[data-theme="dark"] furibisha-drill .fd-hand { filter: brightness(0.9); }

furibisha-drill .fd-status { margin: 0; font-size: 1.25rem; line-height: 1.6; min-height: 1.6em; }
furibisha-drill.busy .fd-status::before { content: "▼ "; color: var(--fd-ink-soft); }
furibisha-drill .fd-promo { display: flex; align-items: center; gap: 8px; }
furibisha-drill .fd-note { margin: 0; min-height: 4.8em; display: grid; gap: 2px; font-size: 0.98rem; color: var(--fd-ink-soft); }
furibisha-drill .fd-note .now { color: var(--fd-ink); font-weight: 700; }
/* 狭い画面: 敵（名前と HP）→ 盤 → 会話とコマンド → 主人公 の順にし、説明は省く */
@container (max-width: 39.99rem) {
  furibisha-drill .fd-battle { display: contents; }
  furibisha-drill .fd-board { gap: 12px; }
  furibisha-drill .fd-enemy { order: 0; padding: 10px 14px; gap: 4px; }
  furibisha-drill .fd-field { order: 1; }
  furibisha-drill .fd-msgwin { order: 2; padding: 12px 14px; }
  furibisha-drill .fd-free { order: 3; padding: 12px 14px; }
  furibisha-drill .fd-player { order: 3; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; padding: 10px 14px; }
  furibisha-drill .fd-enemy-body, furibisha-drill .fd-enemy .fd-meta, furibisha-drill .fd-player .fd-meta { display: none; }
  furibisha-drill .fd-enemy-name { font-size: 1.2rem; }
  furibisha-drill .fd-note { min-height: 3.2em; font-size: 0.92rem; }
  furibisha-drill .fd-status { font-size: 1.1rem; }
`;

// <komaoto-drill> 要素。振り飛車の定跡セット（木）と、読み込んだ棋譜・サンプルの対局を、盤の上で指して覚える。
// 相手の手は自動で進む。うまく思い出せたものほど次の復習までの間隔が広がる（src/srs.ts）。
// 読み込んだ棋譜と学習の記録は、このブラウザの localStorage にだけ置く（どこにも送らない）。
//
// 属性
// - lang: ja / en / zh（なければ <html lang>、それもなければ ja）
// - storage-prefix: localStorage のキーの頭（既定 "komaoto"）。同じページに 2 つ置くときや、前の記録を引き継ぐときに変える
// プロパティ
// - samples: サンプルの対局 { title, note?, games: [{ id, me, kifu, evals?, best?, label }] }。
//   子要素の <script type="application/json" data-samples> に書いてもよい
// - sets: 定跡セット（既定は入っているセット全部。src/sets）
// - openPosition: いまの局面をほかのアプリ（ShogiHome など）で開く関数。あれば盤の下に「ほかのアプリで開く」が出る
//   （文言は open-label 属性で変えられる）。初手からの手順・手数・見出しと、手順の CSA を渡す
// - evaluate: 局面をエンジンで読む関数（src/analysis.ts の Evaluate）。あれば「自由に指す」で、解説のデータにない局面も評価値を出す
import { migrateStorage } from "./migrate";
import { clonePosition, fileOf, kindOf, legalMoves, makeMove, NAMES, notation, ownerOf, rankOf, type Move, type Position, type Side } from "./shogi";
import { bestMoves, buildDecks, gameDeck, isMine, lossAt, patternGame, replay, sameMove, toMove, BAD_LOSS, type Deck, type DrillGame, type Learner } from "./drill";
import { compact, decodeKifu, kifuId, KifuError, parseKifu } from "./kifu-parse";
import { EMPTY_STATE, localDate, schedule, status, type CardState, type ReviewState, type SessionResult } from "./srs";
import { buildTree, checkLines, namesByPath, treeHtml, treeOrder } from "./tree";
import { evalWord, keyPlies, mountStudy, STUDY_WORDS } from "./study";
import { forSide, FREE_WORDS, fromStudies, reportMove, signedScore, TIP_WORDS, tipLines, verdictOf, type EvalInfo, type Evaluate } from "./analysis";
import { posKey } from "./study-data";
import type { Study } from "./study-data";
import { builtinSets, type Lang, type Line, type OpeningSet, type Text } from "./sets";
import { fill, WORDS, type Words } from "./i18n";
import { STYLE } from "./style";
import { toCsa } from "./csa";
import { expOf, GAME_WORDS, levelOf, PLAYER_HP, titleOf, totalExp, type GameWords } from "./game";

export type SampleGame = DrillGame & { label: string };
export type Samples = { title: string; note?: string; games: SampleGame[] };
/** ほかのアプリで開く局面。kifu は初手からの手順（短い形）、ply は何手指した局面か、csa は kifu を CSA にしたもの */
export type OpenRequest = { kifu: string[]; ply: number; title: string; csa: string };
export type OpenPosition = (p: OpenRequest) => void;
export type { Evaluate } from "./analysis";

/** 読み込んだ棋譜。名前と日付は一覧の見出しに使う（このブラウザの中だけ） */
type UserGame = DrillGame & { sente?: string; gote?: string; date?: string; source?: string; added: string };
type Pattern = { set: OpeningSet; line: Line; game: DrillGame; deck: Deck };
type Outcome = { added: number; dup: number; errors: string[]; restored?: { g: number; c: number } };

const BACKUP_APP = "komaoto";
/** 前の名前で書き出したファイルも戻せるようにする */
const BACKUP_APPS = [BACKUP_APP, "furibisha-drill", "nonakayasuo-shogi-drill"];
/** v0.9.0 までの名前。localStorage のキーの頭に使っていた */
const OLD_PREFIX = "furibisha-drill";
const MAX_FILE = 2_000_000;
const KAN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
const OPP_DELAY = 450;
const SKIP_DELAY = 1600;
/** 手書きの TIPS（作戦の手の説明）を出すのは、この手数まで */
const OPENING_PLIES = 20;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
const write = (key: string, v: unknown) => {
  try { localStorage.setItem(key, typeof v === "string" ? v : JSON.stringify(v)); } catch { /* 保存できなくても続ける */ }
};

const injectStyle = () => {
  if (document.getElementById("komaoto-style")) return;
  const s = document.createElement("style");
  s.id = "komaoto-style";
  s.textContent = STYLE;
  document.head.prepend(s); // 先頭に置き、埋め込む側の CSS で上書きできるようにする
};

export class Komaoto extends HTMLElement {
  samples: Samples | null = null;
  sets: OpeningSet[] = builtinSets;
  openPosition: OpenPosition | null = null;
  evaluate: Evaluate | null = null;
  #started = false;
  #stop: () => void = () => {};

  connectedCallback() {
    if (this.#started) return;
    this.#started = true;
    if (!this.samples) {
      const json = this.querySelector<HTMLScriptElement>("script[data-samples]")?.textContent;
      if (json) this.samples = JSON.parse(json) as Samples;
    }
    injectStyle();
    this.#stop = start(this, this.samples, this.sets, this.openPosition, this.evaluate);
  }

  disconnectedCallback() {
    this.#stop();
  }
}

/** 要素の中身を作って動かす。止める関数を返す */
function start(root: HTMLElement, samples: Samples | null, sets: OpeningSet[], openPosition: OpenPosition | null, evaluate: Evaluate | null): () => void {
  const pick = (v: string | null | undefined) => (v === "en" || v === "zh" || v === "ja" ? v : null);
  const lang: Lang = pick(root.getAttribute("lang")) ?? pick(document.documentElement.lang?.slice(0, 2)) ?? "ja";
  const t: Words = WORDS[lang];
  const prefix = root.getAttribute("storage-prefix") || "komaoto";
  const KEY = `${prefix}:v1`;
  const GAMES_KEY = `${prefix}:games:v1`;
  const NAME_KEY = `${prefix}:name`;
  const OPP_KEY = `${prefix}:opp`;
  const fw = FREE_WORDS[lang];
  const sw = STUDY_WORDS[lang];
  const tw = TIP_WORDS[lang];
  const tx = (x: Text) => x[lang];
  const openLabel = root.getAttribute("open-label") || t.openExt;
  const openAt = (kifu: string[], ply: number, title: string) => openPosition?.({ kifu, ply, title, csa: toCsa(kifu, { title }) });

  // ---------- 保存 ----------
  // 前の名前で保存した記録を引き継ぐ（新しい記録がまだないときだけ。前の記録は消さない）
  if (!root.getAttribute("storage-prefix")) migrateStorage(OLD_PREFIX, prefix);
  const loadState = (): ReviewState => {
    const s = read<ReviewState | null>(KEY, null);
    return s?.version === 1 ? s : structuredClone(EMPTY_STATE);
  };
  let state = loadState();
  const save = () => {
    state.updatedAt = new Date().toISOString();
    write(KEY, state);
  };
  let userGames: UserGame[] = read<UserGame[]>(GAMES_KEY, []).filter((g) => g && typeof g.id === "string" && Array.isArray(g.kifu));
  const saveGames = () => write(GAMES_KEY, userGames);

  // ---------- 棋譜と出題 ----------
  for (const s of sets) checkLines(s.lines, s.id);
  const sampleGames: SampleGame[] = samples?.games ?? [];
  const sampleDecks = buildDecks(sampleGames);
  const sampleLabels = new Map(sampleGames.map((g) => [g.id, g.label]));
  // 定跡セット。手順ごとに初手から出題する。記録の ID は deckPrefix + 手順の ID。並びは木の上から順
  const patterns: Pattern[] = sets.flatMap((set) => treeOrder(set.lines).map((line) => ({ set, line, ...patternGame(set.deckPrefix + line.id, line.side, [], line.moves) })));
  const patternOf = new Map(patterns.map((x) => [x.deck.id, x]));
  const moveNames = new Map(sets.map((s) => [s.id, namesByPath(s.lines)]));
  const patternDecks = patterns.map((x) => x.deck);
  const games = new Map<string, DrillGame>();
  let userDecks: Deck[] = [];
  const refreshGames = () => {
    games.clear();
    for (const g of sampleGames) games.set(g.id, g);
    for (const x of patterns) games.set(x.game.id, x.game);
    for (const g of userGames) games.set(g.id, g);
    userDecks = userGames.map(gameDeck);
  };
  refreshGames();
  const allDecks = () => [...userDecks, ...patternDecks, ...sampleDecks];

  const replays = new Map<string, ReturnType<typeof replay>>();
  const replayOf = (id: string) => {
    if (!replays.has(id)) replays.set(id, replay(games.get(id)!.kifu));
    return replays.get(id)!;
  };

  // 「流れと解説」のデータを読み込み、定跡セットの手順をエンジンの読みで伸ばす（伸ばした手は要所だけ答えさせる）
  const studies = new Map<OpeningSet, Study>();
  let studyLoaded = false;
  const studyReady = Promise.all(
    sets.map(async (s) => {
      if (!s.study) return;
      try {
        studies.set(s, await s.study());
      } catch {
        // 読み込めなければ、定跡の手順だけで練習する
      }
    }),
  ).then(() => {
    for (const x of patterns) {
      const st = studies.get(x.set);
      if (!st) continue;
      const r = patternGame(x.deck.id, x.line.side, [], x.line.moves, st.cont[x.line.id] ?? [], keyPlies(x.line, st));
      Object.assign(x.game, r.game);
      Object.assign(x.deck, r.deck);
      replays.delete(x.game.id);
    }
    studyLoaded = true;
  });

  const g: GameWords = GAME_WORDS[lang];
  const userLabel = (u: UserGame) => {
    const who = u.sente || u.gote ? `${u.sente || t.sente} − ${u.gote || t.gote}` : u.source || t.pasted;
    return [u.date, who].filter(Boolean).join(" ");
  };
  const deckLabel = (d: Deck) => {
    if (d.kind === "pattern") return tx(patternOf.get(d.id)!.line.title);
    const u = userGames.find((x) => x.id === d.game);
    const base = u ? userLabel(u) : sampleLabels.get(d.game) ?? d.game;
    return d.kind === "mistake" ? `${base} · ${fill(t.move, { n: d.problem! })}` : base;
  };
  const placeOf = (s: OpeningSet) => tx(s.place ?? s.name);
  /** 敵の名前。定跡は手順のうち最後に名前の付いた相手の手、棋譜は相手の名前 */
  const enemyOf = (d: Deck): string => {
    const p = d.kind === "pattern" ? patternOf.get(d.id) : undefined;
    if (p?.line.enemy) return tx(p.line.enemy);
    if (p) {
      const named = Object.entries(p.line.names ?? {}).map(([n, v]) => [Number(n), v] as const).filter(([n]) => n <= p.line.moves.length);
      const last = named.sort((a, b) => b[0] - a[0])[0];
      return last ? tx(last[1]) : g.enemyDefault;
    }
    if (d.kind === "mistake") return g.ghost;
    const u = userGames.find((x) => x.id === d.game);
    const opp = u ? (d.me === 0 ? u.gote : d.me === 1 ? u.sente : undefined) : undefined;
    return opp || g.rival;
  };
  /** 敵の駒の字: 名前の漢字のうち、数字の漢字を除いた最初の字（英語・中国語でも日本語の名前から取る） */
  const glyphOf = (d: Deck, name: string) => {
    const ja = d.kind === "pattern" ? patternOf.get(d.id)?.line.enemy?.ja ?? name : name;
    return ja.match(/[\p{Script=Han}](?<![一二三四五六七八九])/u)?.[0] ?? (d.kind === "mistake" ? "影" : "敵");
  };

  // ---------- 地図の土地 ----------
  type Region = { id: string; name: string; mark: string; x: number; y: number; kind: "set" | "kifu" | "sample"; set?: OpeningSet };
  const SET_SLOTS = [[48, 40], [82, 22], [20, 24], [82, 70], [50, 14]];
  const regions: Region[] = [
    { id: "kifu", name: g.kifuPlace, mark: lang === "en" ? "G" : "譜", x: 17, y: 72, kind: "kifu" },
    ...sets.map((s, i): Region => {
      const [x, y] = SET_SLOTS[i % SET_SLOTS.length]!;
      return { id: `set:${s.id}`, name: placeOf(s), mark: tx(s.name).charAt(0), x: x!, y: y!, kind: "set", set: s };
    }),
    ...(sampleGames.length ? [{ id: "sample", name: samples!.title, mark: "戦", x: 50, y: 84, kind: "sample" } as Region] : []),
  ];
  let region = regions.find((r) => r.kind === "set")?.id ?? "kifu";
  // 道は 自分の棋譜 → 定跡の土地 → サンプル の順につなぐ
  const road = regions
    .map((r, i) => {
      if (i === 0) return `M${r.x} ${r.y}`;
      const p = regions[i - 1]!;
      const mx = (p.x + r.x) / 2;
      return `C${mx} ${p.y} ${mx} ${r.y} ${r.x} ${r.y}`;
    })
    .join(" ");

  // ---------- 画面 ----------
  const questCard = (s: OpeningSet, l: Line) =>
    `<li class="fd-quest" data-deck="${esc(s.deckPrefix + l.id)}">
      <span class="fd-quest-status fd-px"></span>
      <span class="fd-quest-title">${esc(tx(l.title))}</span>
      <span class="fd-quest-meta"></span>
      <span class="fd-quest-btns">
        <button type="button" class="fd-quest-fight fd-px" data-deck="${esc(s.deckPrefix + l.id)}">${esc(g.fight)}</button>
        ${s.study ? `<button type="button" class="fd-tr-study" data-line="${esc(l.id)}">${esc(t.tree.study)}</button>` : ""}
      </span>
    </li>`;

  const setRegionHtml = (s: OpeningSet) => `
    <div class="fd-region" data-region="set:${esc(s.id)}" data-set="${esc(s.id)}" hidden>
      <p class="fd-meta">${esc(tx(s.note))}</p>
      ${([0, 1] as const)
        .filter((side) => s.lines.some((l) => l.side === side))
        .map((side) => `<h3 class="fd-px">${esc(tx(s.roots[side]))}</h3>
          <ol class="fd-quests">${treeOrder(s.lines).filter((l) => l.side === side).map((l) => questCard(s, l)).join("")}</ol>`)
        .join("")}
      <details class="fd-set">
        <summary><h3 class="fd-px">${esc(g.tree)}</h3></summary>
        <p class="fd-legend">${esc(t.legend)}</p>
        <p class="fd-tr-actions">
          <button type="button" data-action="start-set">${esc(fill(t.setStart, { name: tx(s.name) }))}</button>
          <button type="button" data-action="tree-open">${esc(t.treeOpen)}</button>
          <button type="button" data-action="tree-close">${esc(t.treeClose)}</button>
        </p>
        ${([0, 1] as const)
          .filter((side) => s.lines.some((l) => l.side === side))
          .map((side) => `<section class="fd-tr-root"><h4>${esc(tx(s.roots[side]))}</h4>
            <div class="fd-tree">${treeHtml(buildTree(s.lines, side), lang, t.tree, s.deckPrefix)}</div></section>`)
          .join("")}
      </details>
    </div>`;

  const regionButton = (r: Region) => `
    <button type="button" class="fd-place" data-place="${esc(r.id)}" style="--x:${r.x}%;--y:${r.y}%">
      <span class="fd-place-mark" data-kind="${r.kind}" aria-hidden="true">${esc(r.mark)}</span>
      <span class="fd-place-name fd-px">${esc(r.name)}</span>
      <span class="fd-place-progress"></span>
    </button>`;

  root.classList.add("fd");
  root.innerHTML = `
    <section class="fd-list fd-home">
      <div class="fd-win fd-hero">
        <div class="fd-hero-who">
          <span class="fd-avatar" aria-hidden="true"><span>飛</span></span>
          <div><p class="fd-px fd-hero-name"></p><p class="fd-hero-title"></p></div>
        </div>
        <div class="fd-hero-lv">
          <p class="fd-px"><span class="fd-lv"></span> <small class="fd-lv-next"></small></p>
          <div class="fd-gauge exp"><span></span></div>
        </div>
        <dl class="fd-hero-counts fd-px">
          <div><dt>${esc(g.clear)}</dt><dd class="fd-c-clear"></dd></div>
          <div><dt>${esc(g.due)}</dt><dd class="fd-c-due"></dd></div>
          <div><dt>${esc(g.fresh)}</dt><dd class="fd-c-new"></dd></div>
        </dl>
      </div>

      <div class="fd-home-main">
        <div class="fd-win fd-mapwin">
          <h2 class="fd-px">${esc(g.map)}</h2>
          <div class="fd-map">
            <svg class="fd-map-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 93 C 18 88, 30 98, 46 94 S 80 88, 100 95 L100 100 L0 100Z" fill="#a9c7d8"></path>
              <path d="M74 0 C 80 9, 91 7, 100 14 L100 0Z" fill="#b9c99a"></path>
              <path d="${road}" fill="none" stroke="#9b7b4a" stroke-width="5" stroke-dasharray="4 12" stroke-linecap="round" vector-effect="non-scaling-stroke"></path>
            </svg>
            ${regions.map(regionButton).join("")}
          </div>
          <p class="fd-meta">${esc(g.mapHint)}</p>
        </div>
        <div class="fd-home-side">
          <div class="fd-win fd-today">
            <h2 class="fd-px fd-today-head">${esc(g.today)}</h2>
            <ol class="fd-today-list"></ol>
            <p class="fd-start"><button type="button" class="fd-primary fd-go fd-px" data-action="start">${esc(g.go)}</button> <span class="fd-msg" aria-live="polite"></span></p>
          </div>
          <div class="fd-win fd-menu">
            <h2 class="fd-px">${esc(g.menu)}</h2>
            <button type="button" data-menu="import">${esc(g.menuImport)}</button>
            <button type="button" data-menu="backup">${esc(g.menuBackup)}</button>
          </div>
        </div>
      </div>

      <div class="fd-win fd-regionwin">
        <h2 class="fd-px fd-region-head"></h2>
        ${sets.map(setRegionHtml).join("")}
        <div class="fd-region fd-mine" data-region="kifu" hidden>
          <p class="fd-meta fd-mine-note">${esc(t.mineNote)}</p>
          <p class="fd-mine-empty">${esc(g.kifuEmpty)}</p>
          <ol class="fd-deck-list" data-kind="user"></ol>
        </div>
        ${sampleGames.length ? `
        <div class="fd-region fd-sample" data-region="sample" hidden>
          ${samples!.note ? `<p class="fd-meta">${esc(samples!.note)}</p>` : ""}
          <h3 class="fd-px">${esc(t.game)}</h3>
          <ol class="fd-deck-list" data-kind="game"></ol>
          ${sampleDecks.some((d) => d.kind === "mistake") ? `<h3 class="fd-px">${esc(t.mistake)}</h3><ol class="fd-deck-list" data-kind="mistake"></ol>` : ""}
        </div>` : ""}
      </div>

      <details class="fd-win fd-import">
        <summary><h2 class="fd-px">${esc(t.importTitle)}</h2></summary>
        <p class="fd-meta">${esc(t.importNote)} ${esc(t.privacy)}</p>
        <div class="fd-import-grid">
          <label>${esc(t.name)}<input type="text" name="name" autocomplete="nickname" /><small>${esc(t.nameNote)}</small></label>
          <label>${esc(t.side)}
            <select name="side">
              <option value="auto">${esc(t.sides.auto)}</option>
              <option value="0">${esc(t.sides[0])}</option>
              <option value="1">${esc(t.sides[1])}</option>
              <option value="2">${esc(t.sides[2])}</option>
            </select>
          </label>
          <label>${esc(t.file)}<input type="file" name="files" multiple accept=".kif,.kifu,.ki2,.ki2u,.csa,.txt,.usi,.json" /></label>
          <label>${esc(t.paste)}<textarea name="paste" rows="5" spellcheck="false"></textarea></label>
          <p><button type="button" data-action="load">${esc(t.load)}</button></p>
        </div>
        <p class="fd-import-result" aria-live="polite"></p>
      </details>

      <details class="fd-win fd-backup">
        <summary><h2 class="fd-px">${esc(t.backup)}</h2></summary>
        <p class="fd-meta">${esc(t.exportNote)}</p>
        <p class="fd-reset">
          <button type="button" data-action="export">${esc(t.exportLabel)}</button>
          <button type="button" data-action="reset">${esc(t.reset)}</button>
        </p>
      </details>
    </section>

    <section class="fd-board" hidden>
      <div class="fd-battle">
        <div class="fd-win fd-enemy">
          <p class="fd-title fd-px"></p>
          <h2 class="fd-px fd-enemy-name"></h2>
          <div class="fd-enemy-body">
            <span class="fd-sprite" aria-hidden="true"><span></span></span>
            <p class="fd-enemy-desc"></p>
          </div>
          <p class="fd-px fd-gauge-label">${esc(g.hp)} <span class="fd-enemy-hp"></span></p>
          <div class="fd-gauge hp"><span></span></div>
          <p class="fd-meta">${esc(g.enemyNote)}</p>
        </div>
        <div class="fd-win fd-free" hidden></div>
        <div class="fd-field">
          <div class="fd-hand" data-who="top"><span class="fd-hand-label"></span><span class="fd-hand-pieces"></span></div>
          <div class="fd-ban">
            <div class="fd-files" aria-hidden="true"></div>
            <div class="fd-grid"></div>
            <div class="fd-ranks" aria-hidden="true"></div>
          </div>
          <div class="fd-hand" data-who="bottom"><span class="fd-hand-label"></span><span class="fd-hand-pieces"></span></div>
        </div>
        <div class="fd-win fd-player">
          <p class="fd-px fd-player-name"></p>
          <p class="fd-px">${esc(g.hp)} <span class="fd-player-hp"></span></p>
          <div class="fd-hearts" aria-hidden="true"></div>
          <p class="fd-px">${esc(g.combo)} <span class="fd-combo"></span></p>
          <p class="fd-px fd-hints"></p>
          <p class="fd-meta">${esc(g.playerNote)}</p>
        </div>
      </div>
      <div class="fd-win fd-msgwin">
        <div class="fd-msgtext">
          <p class="fd-status fd-px" aria-live="polite"></p>
          <div class="fd-promo" hidden>
            <span>${esc(t.promote)}</span>
            <button type="button" data-promote="1">${esc(t.yes)}</button>
            <button type="button" data-promote="0">${esc(t.no)}</button>
          </div>
          <p class="fd-note" aria-live="polite"></p>
          <p class="fd-why" hidden></p>
          <div class="fd-tip" aria-live="polite" hidden></div>
        </div>
        <div class="fd-actions fd-commands">
          <button type="button" class="fd-px" data-action="hint">${esc(t.hint)}</button>
          <button type="button" class="fd-px fd-primary" data-action="answer">${esc(t.answer)}</button>
          <button type="button" class="fd-px" data-action="again" hidden>${esc(g.again)}</button>
          <button type="button" class="fd-px fd-primary" data-action="next" hidden>${esc(g.next)}</button>
          <button type="button" class="fd-px fd-primary" data-action="advance" hidden>${esc(fw.advance)}</button>
          <button type="button" class="fd-px" data-action="f-back" hidden>${esc(fw.back1)}</button>
          <button type="button" class="fd-px" data-action="f-fwd" hidden>${esc(fw.fwd1)}</button>
          <button type="button" class="fd-px" data-action="f-base" hidden>${esc(fw.toBase)}</button>
          <button type="button" class="fd-px" data-action="free">${esc(fw.freeBtn)}</button>
          <button type="button" class="fd-px" data-action="opp-mode" title="${esc(fw.oppToggle)}"></button>
          <button type="button" class="fd-px" data-action="f-exit" hidden></button>
          ${openPosition ? `<button type="button" class="fd-px" data-action="open-ext">${esc(openLabel)}</button>` : ""}
          <button type="button" class="fd-px" data-action="list">${esc(g.flee)}</button>
        </div>
      </div>
    </section>

    <section class="fd-study fd-win" hidden></section>`;

  const q = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const btn = (a: string) => q<HTMLButtonElement>(`[data-action="${a}"]`);
  const listEl = q(".fd-list");
  const boardEl = q(".fd-board");
  const studyEl = q(".fd-study");
  const msgEl = q(".fd-msg");
  const importEl = q<HTMLDetailsElement>(".fd-import");
  const backupEl = q<HTMLDetailsElement>(".fd-backup");
  const regionWin = q(".fd-regionwin");
  const resultEl = q(".fd-import-result");
  const nameInput = q<HTMLInputElement>('[name="name"]');
  const sideSelect = q<HTMLSelectElement>('[name="side"]');
  const fileInput = q<HTMLInputElement>('[name="files"]');
  const pasteInput = q<HTMLTextAreaElement>('[name="paste"]');
  nameInput.value = read<string>(NAME_KEY, "");
  nameInput.addEventListener("change", () => {
    write(NAME_KEY, JSON.stringify(nameInput.value.trim()));
    renderList();
  });
  const playerName = () => nameInput.value.trim() || g.traveller;

  const statusOf = (d: Deck, today: string) => {
    const card = state.cards[d.id];
    const s = status(card, today);
    return { s, text: s === "later" ? fill(t.status.later, { date: card!.due.slice(5).replace("-", "/") }) : t.status[s] };
  };
  const questStatus = (d: Deck, today: string) => {
    const card = state.cards[d.id];
    const s = status(card, today);
    return { s, text: s === "later" ? fill(g.q.later, { date: card!.due.slice(5).replace("-", "/") }) : g.q[s] };
  };

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = "") =>
    Object.assign(document.createElement(tag), { className: cls, textContent: text });

  const deckButton = (d: Deck, today: string) => {
    const { s, text } = statusOf(d, today);
    const b = el("button", `fd-deck ${s}`);
    b.type = "button";
    const meta = d.kind === "mistake" ? fill(t.lossN, { n: d.loss! }) : fill(t.quizN, { n: d.quizCount });
    b.append(el("span", "fd-deck-status", text), el("span", "fd-deck-name", deckLabel(d)), el("span", "fd-deck-meta", meta));
    b.addEventListener("click", () => begin(d));
    return b;
  };

  const showRegion = (id: string) => {
    region = id;
    const r = regions.find((x) => x.id === id)!;
    q(".fd-region-head").textContent = fill(g.questsOf, { place: r.name });
    regionWin.querySelectorAll<HTMLElement>(".fd-region").forEach((x) => (x.hidden = x.dataset.region !== id));
    root.querySelectorAll<HTMLButtonElement>(".fd-place").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.place === id)));
    msgEl.textContent = "";
    renderToday(localDate());
  };

  /** 土地のクエスト（並びは一覧と同じ） */
  const regionDecks = (r: Region): Deck[] =>
    r.kind === "set" ? patterns.filter((x) => x.set === r.set).map((x) => x.deck) : r.kind === "kifu" ? userDecks : sampleDecks;
  const currentRegion = () => regions.find((x) => x.id === region) ?? regions[0]!;

  /** 今日のクエスト: 地図で選んでいる土地の、復習の日が来たもの → 未踏（次に出る順） */
  const todayQuests = (today: string) => {
    const list = regionDecks(currentRegion());
    const due = list.filter((d) => status(state.cards[d.id], today) === "due");
    const fresh = list.filter((d) => status(state.cards[d.id], today) === "new");
    return [...due, ...fresh].slice(0, 5);
  };

  const renderHero = (today: string) => {
    const lv = levelOf(totalExp(state));
    q(".fd-hero-name").textContent = playerName();
    q(".fd-hero-title").textContent = titleOf(lv.level, lang);
    q(".fd-lv").textContent = fill(g.lv, { n: lv.level });
    q(".fd-lv-next").textContent = fill(g.toNext, { n: lv.need - lv.into });
    q<HTMLElement>(".fd-gauge.exp > span").style.width = `${Math.round((lv.into / lv.need) * 100)}%`;
    const counts = { new: 0, due: 0, later: 0 };
    for (const d of allDecks()) counts[status(state.cards[d.id], today)]++;
    q(".fd-c-clear").textContent = String(counts.later);
    q(".fd-c-due").textContent = String(counts.due);
    q(".fd-c-new").textContent = String(counts.new);
  };

  const renderToday = (today: string) => {
    q(".fd-today-head").textContent = fill(g.todayOf, { place: currentRegion().name });
    const todayList = todayQuests(today);
    q(".fd-today-list").replaceChildren(
      ...(todayList.length
        ? todayList.map((d) => {
            const li = document.createElement("li");
            const b = el("button", "fd-today-q");
            b.type = "button";
            const { s, text } = questStatus(d, today);
            b.append(el("span", `fd-px fd-tag ${s}`, text.split("・")[0]!), el("span", "", deckLabel(d)));
            b.addEventListener("click", () => begin(d));
            li.append(b);
            return li;
          })
        : [el("li", "fd-meta", g.todayDone)]),
    );
  };

  const renderList = () => {
    const today = localDate();
    renderHero(today);
    renderToday(today);
    // 地図の進み具合
    for (const r of regions) {
      const prog = root.querySelector<HTMLElement>(`.fd-place[data-place="${CSS.escape(r.id)}"] .fd-place-progress`)!;
      const decks = r.kind === "set" ? patterns.filter((x) => x.set === r.set).map((x) => x.deck) : r.kind === "kifu" ? userDecks : sampleDecks;
      const due = decks.filter((d) => status(state.cards[d.id], today) === "due").length;
      const text = r.kind === "set" ? fill(g.progress, { a: decks.filter((d) => state.cards[d.id]).length, b: decks.length }) : fill(g.games, { n: r.kind === "kifu" ? userGames.length : sampleGames.length });
      prog.textContent = due ? `${text} ◆${due}` : text;
    }
    // クエストのカード
    for (const li of root.querySelectorAll<HTMLElement>(".fd-quest")) {
      const p = patternOf.get(li.dataset.deck!);
      if (!p) continue;
      const { s, text } = questStatus(p.deck, today);
      li.className = `fd-quest ${s}`;
      li.querySelector(".fd-quest-status")!.textContent = text;
      li.querySelector(".fd-quest-meta")!.textContent = `${enemyOf(p.deck)} · ${fill(t.quizN, { n: p.deck.quizCount })}`;
    }
    for (const kind of ["game", "mistake"] as const) {
      root.querySelector(`.fd-deck-list[data-kind="${kind}"]`)?.replaceChildren(
        ...sampleDecks.filter((d) => d.kind === kind).map((d) => {
          const li = document.createElement("li");
          li.append(deckButton(d, today));
          return li;
        }),
      );
    }
    // 定跡の木の枝の先に、復習の印を付ける
    for (const b of root.querySelectorAll<HTMLButtonElement>(".fd-tr-play")) {
      const d = patternOf.get(b.dataset.deck!);
      if (!d) continue;
      const { s, text } = statusOf(d.deck, today);
      b.className = `fd-tr-play ${s}`;
      b.querySelector(".fd-deck-status")!.textContent = text;
    }
    q(`.fd-deck-list[data-kind="user"]`).replaceChildren(
      ...userDecks.map((d) => {
        const u = userGames.find((x) => x.id === d.game)!;
        const li = el("li", "fd-user-deck");
        const sel = el("select", "fd-deck-side");
        sel.setAttribute("aria-label", t.side);
        for (const v of [0, 1, 2] as const) sel.append(Object.assign(new Option(t.sideMark[v], String(v)), { selected: u.me === v }));
        sel.addEventListener("change", () => {
          u.me = Number(sel.value) as Learner;
          delete state.cards[u.id]; // 覚える側が変われば別の問題なので、記録はやり直す
          save();
          saveGames();
          refreshGames();
          renderList();
        });
        const del = el("button", "fd-deck-remove", "×");
        del.type = "button";
        del.title = t.remove;
        del.setAttribute("aria-label", t.remove);
        del.addEventListener("click", () => {
          if (!window.confirm(t.removeAsk)) return;
          userGames = userGames.filter((x) => x.id !== u.id);
          delete state.cards[u.id];
          save();
          saveGames();
          refreshGames();
          renderList();
        });
        li.append(deckButton(d, today), sel, del);
        return li;
      }),
    );
    q(".fd-mine-empty").hidden = !!userDecks.length;
    q(".fd-mine-note").hidden = !userDecks.length;
  };

  /** 一覧の並び順で、after の次から（最後まで行ったら上に戻って）まだ解いていないか復習の日が来た問題を選ぶ */
  const nextIn = (list: Deck[], after?: Deck) => {
    const today = localDate();
    const i = after ? list.findIndex((d) => d.id === after.id) : -1;
    return [...list.slice(i + 1), ...list.slice(0, i + 1)].find((d) => d.id !== after?.id && status(state.cards[d.id], today) !== "later") ?? null;
  };
  /** 定跡セットは木の上から順 */
  const nextPattern = (set: OpeningSet, after?: Deck) =>
    nextIn(
      patterns.filter((x) => x.set === set).map((x) => x.deck),
      after,
    );
  /** 解いた直後は、同じ一覧（定跡セット・読み込んだ棋譜・対局・悪手の問題）の次の問題へ進む。
   *  「冒険に出る」からは、地図で選んでいる土地の 今日の復習 → 未着手 */
  const nextDeck = (after?: Deck) => {
    if (after?.kind === "pattern") return nextPattern(patternOf.get(after.id)!.set, after);
    if (after) return nextIn(userDecks.some((d) => d.id === after.id) ? userDecks : sampleDecks.filter((d) => d.kind === after.kind), after);
    return todayQuests(localDate())[0] ?? null;
  };

  // ---------- 読み込み ----------
  const learnerFor = (x: { sente?: string; gote?: string }): Learner => {
    const v = sideSelect.value;
    if (v !== "auto") return Number(v) as Learner;
    const name = nameInput.value.trim().toLowerCase();
    if (name && x.gote?.toLowerCase().includes(name) && !x.sente?.toLowerCase().includes(name)) return 1;
    return 0;
  };

  const addRecord = (text: string, source: string, out: Outcome) => {
    try {
      const p = parseKifu(text);
      const id = kifuId(p.kifu);
      if (userGames.some((x) => x.id === id)) {
        out.dup++;
        return;
      }
      userGames.push({ id, me: learnerFor(p), kifu: p.kifu, sente: p.sente, gote: p.gote, date: p.date, source, added: localDate() });
      out.added++;
    } catch (e) {
      const code = e instanceof KifuError ? e.code : "format";
      out.errors.push(fill(t.failed, { name: source, why: fill(t.why[code] ?? t.why.format!, { ply: e instanceof KifuError ? (e.ply ?? 0) : 0 }) }));
    }
  };

  /** 書き出したファイル（JSON）から戻す。同じ棋譜は足さず、記録は新しいほうを残す */
  const restore = (text: string, out: Outcome) => {
    const b = JSON.parse(text) as { app?: string; games?: UserGame[]; progress?: ReviewState };
    if (!BACKUP_APPS.includes(b.app ?? "")) throw new KifuError("format");
    let gn = 0, c = 0;
    for (const x of b.games ?? []) {
      if (!x?.id || !Array.isArray(x.kifu) || userGames.some((y) => y.id === x.id)) continue;
      userGames.push(x);
      gn++;
    }
    for (const [id, card] of Object.entries(b.progress?.cards ?? {}) as [string, CardState][]) {
      const mine = state.cards[id];
      if (!mine || (card.lastReviewed ?? "") > (mine.lastReviewed ?? "")) {
        state.cards[id] = card;
        c++;
      }
    }
    out.restored = { g: gn, c };
  };

  const report = (out: Outcome) => {
    saveGames();
    save();
    refreshGames();
    renderList();
    const lines = [
      out.restored ? fill(t.restored, out.restored) : "",
      out.added ? fill(t.added, { n: out.added }) : "",
      out.dup ? fill(t.dup, { n: out.dup }) : "",
      ...out.errors,
    ].filter(Boolean);
    resultEl.replaceChildren(...lines.map((s) => el("span", "", s)));
    if (out.added) showRegion("kifu");
  };

  fileInput.addEventListener("change", async () => {
    const out: Outcome = { added: 0, dup: 0, errors: [] };
    for (const f of Array.from(fileInput.files ?? [])) {
      if (f.size > MAX_FILE) {
        out.errors.push(fill(t.failed, { name: f.name, why: t.why.size! }));
        continue;
      }
      const text = decodeKifu(await f.arrayBuffer());
      if (/\.json$/i.test(f.name) || text.trimStart().startsWith("{")) {
        try { restore(text, out); } catch { out.errors.push(fill(t.failed, { name: f.name, why: t.why.format! })); }
      } else addRecord(text, f.name.replace(/\.[^.]+$/, ""), out);
    }
    fileInput.value = "";
    report(out);
  });

  btn("load").addEventListener("click", () => {
    const text = pasteInput.value;
    if (!text.trim()) return;
    const out: Outcome = { added: 0, dup: 0, errors: [] };
    addRecord(text, t.pasted, out);
    if (out.added) pasteInput.value = "";
    report(out);
  });

  // ---------- 盤 ----------
  const grid = q(".fd-grid");
  const filesEl = q(".fd-files");
  const ranksEl = q(".fd-ranks");
  const titleEl = q(".fd-board .fd-title");
  const statusEl = q(".fd-status");
  const noteEl = q(".fd-note");
  const whyEl = q(".fd-why");
  const promo = q(".fd-promo");
  const sprite = q(".fd-sprite");
  const tipEl = q(".fd-tip");
  const freeEl = q(".fd-free");
  const handRow = (who: "top" | "bottom") => ({
    label: q(`[data-who="${who}"] .fd-hand-label`),
    pieces: q(`[data-who="${who}"] .fd-hand-pieces`),
  });
  const hands = { top: handRow("top"), bottom: handRow("bottom") };

  const cells: HTMLButtonElement[] = Array.from({ length: 81 }, (_, sq) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "fd-sq";
    b.addEventListener("click", () => onSquare(sq));
    return b;
  });
  const stars = [[6, 3], [3, 3], [6, 6], [3, 6]].map(([f, r]) => {
    const s = document.createElement("span");
    s.className = "fd-star";
    s.style.left = `${((9 - f!) / 9) * 100}%`;
    s.style.top = `${(r! / 9) * 100}%`;
    return s;
  });

  const glyph = (code: number) => {
    const kind = kindOf(code);
    if (kind === 8) return ownerOf(code) ? "王" : "玉";
    return ({ 10: "杏", 11: "圭", 12: "全", 15: "竜" } as Record<number, string>)[kind] ?? NAMES[kind]!;
  };

  // 出題中の状態
  let deck: Deck;
  let game: DrillGame;
  /** 盤の手前に置く側（両方を覚えるときは先手） */
  let view: Side = 0;
  let ply = 0; // いまの局面の番号
  let pos: Position;
  let legal: Move[] = [];
  let selected: number | null = null;
  let pending: Move[] | null = null;
  let hintLevel = 0;
  let missedThis = false;
  let result: SessionResult;
  let timer = 0;
  let finished = false;
  let lastTo = -1;
  // 戦闘の状態
  let enemy = "";
  let hits = 0;
  let playerHp = PLAYER_HP;
  let combo = 0;
  let boardTitle = "";
  let log: string[] = [];
  /** 実際に盤に指した手（初手から）。別解で答えたときも、指した手で残す */
  let played: string[] = [];
  /** 相手の手（と覚えなくてよい手）を自動で進めるか。false なら盤に印を出し、自分で動かすか「進める」を押す */
  let oppAuto = read<string>(OPP_KEY, "auto") !== "manual";
  /** 自分で進めるときの、次に指す手 */
  let waiting: Move | null = null;
  /** 直前に間違えた手（「自由に指す」で、その手のまま先を試せる） */
  let lastMiss: Move | null = null;

  // 自由に指す（検討）の状態
  type Ctx = { set: OpeningSet; line: Line };
  type Saved = { pos: Position; ply: number; lastTo: number; legal: Move[]; log: string[]; status: string };
  type Free = { from: "battle" | "study"; kifu: string[]; at: number; base: number; me: Side; ctx?: Ctx; positions: Position[]; moves: Move[]; saved?: Saved };
  let free: Free | null = null;
  let replyTimer = 0;
  /** エンジンが相手の手を考えている間は、盤を動かせない */
  let replying = false;
  /** TIPS を出している手: kifu を i 手指した局面で kifu[i] を指した */
  let tipTarget: { kifu: string[]; positions: Position[]; i: number; ctx?: Ctx } | null = null;

  /** 会話のウィンドウに 1 行足す（直近 3 行だけ出す） */
  const showLog = () => noteEl.replaceChildren(...log.map((x, i) => el("span", i === log.length - 1 ? "now" : "", x)));
  const say = (s: string) => {
    log = [...log, s].slice(-3);
    showLog();
  };

  // ---------- 評価値（解説のデータ → エンジン） ----------
  type Info = EvalInfo | null | "wait" | "err";
  const infoCache = new Map<string, Info>();
  let engineQ: Promise<unknown> = Promise.resolve();
  /** 局面 positions[i]（kifu を i 手指した局面）の候補手。データになくエンジンがあれば読ませ、読めたら onInfo を呼ぶ */
  const infoAt = (kifu: string[], positions: Position[], i: number): Info => {
    const key = posKey(positions[i]!);
    const c = infoCache.get(key);
    if (c !== undefined) return c;
    const d = fromStudies([...studies.values()], positions, kifu, i);
    if (d) return (infoCache.set(key, d), d);
    if (!evaluate) {
      if (studyLoaded) infoCache.set(key, null);
      return null;
    }
    infoCache.set(key, "wait");
    const k = kifu.slice(0, i);
    engineQ = engineQ
      .then(() => evaluate(k))
      .then(
        (r) => void infoCache.set(key, r?.candidates.length ? { cands: r.candidates, source: "engine", engine: r.engine } : null),
        () => void infoCache.set(key, "err"),
      )
      .then(() => onInfo());
    return "wait";
  };
  /** エンジンを呼ばずに、わかっている候補手だけ */
  const peekInfo = (kifu: string[], positions: Position[], i: number): EvalInfo | null => {
    const c = infoCache.get(posKey(positions[i]!));
    if (c && typeof c === "object") return c;
    return fromStudies([...studies.values()], positions, kifu, i);
  };
  const ready = (x: Info): EvalInfo | null => (x && typeof x === "object" ? x : null);

  /** kifu を i 手指した局面で kifu[i] を指した理由 */
  const tipFor = (kifu: string[], positions: Position[], i: number, info: EvalInfo | null, after: EvalInfo | null, ctx?: Ctx) => {
    const before = positions[i]!, move = kifu[i]!;
    // 手書きの説明と作戦の手は、振り飛車側の序盤の手にだけ当てはめる（手順から外れていてもよい）
    const on = !!ctx && before.side === ctx.line.side && i < OPENING_PLIES;
    return tipLines({ before, move, info, after, hand: on ? ctx!.set.tips?.[move]?.[lang] : undefined, strategy: on && !!ctx!.set.strategy?.includes(move) }, sw, tw);
  };
  const tipHtml = (kifu: string[], positions: Position[], i: number, info: Info, after: Info, ctx?: Ctx) => {
    const before = positions[i]!;
    const head = fill(tw.head, { move: notation(before.side, toMove(before, kifu[i]!), -1) });
    const lines = info === "wait" ? [fw.evalWait] : tipFor(kifu, positions, i, ready(info), ready(after), ctx);
    // 理由が出せないときは、戦闘の画面では TIPS を出さない
    if (lines.length === 1 && lines[0] === tw.none) return "";
    return `<p class="fd-tip-head">${esc(head)}</p><ul>${lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  };
  const refreshTip = () => {
    const tt = tipTarget;
    const html = !free && tt ? tipHtml(tt.kifu, tt.positions, tt.i, infoAt(tt.kifu, tt.positions, tt.i), infoAt(tt.kifu, tt.positions, tt.i + 1), tt.ctx) : "";
    tipEl.innerHTML = html;
    tipEl.hidden = !html;
  };
  const deckCtx = (): Ctx | undefined => {
    const p = deck?.kind === "pattern" ? patternOf.get(deck.id) : undefined;
    return p ? { set: p.set, line: p.line } : undefined;
  };
  /** 戦闘で自分の手を指すときに、その手の TIPS を出す */
  const tipBattle = (m: Move) => {
    const kifu = [...played, compact(m)];
    tipTarget = { kifu, positions: replay(kifu).positions, i: played.length, ctx: deckCtx() };
    refreshTip();
  };

  const koma = (code: number) => {
    const k = document.createElement("span");
    k.className = `fd-koma${ownerOf(code) !== view ? " gote" : ""}${kindOf(code) > 8 ? " promoted" : ""}`;
    k.dataset.k = String(kindOf(code) > 8 ? kindOf(code) - 8 : kindOf(code)); // 駒の大きさを元の駒で決める
    k.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.textContent = glyph(code);
    k.append(inner);
    return k;
  };

  /** この局面で正解になる手 */
  const answers = (): Move[] => {
    if (deck.kind === "mistake") return bestMoves(pos, game.best![ply]!);
    const alts = game.alts?.[ply];
    if (alts) return alts.map((s) => toMove(pos, s));
    return [replayOf(game.id).moves[ply]!];
  };
  const isQuiz = () => {
    if (finished || ply >= deck.end) return false;
    if (deck.kind === "mistake") return true;
    return (game.quiz ? game.quiz.includes(ply + 1) : isMine(game, ply + 1)) && (lossAt(game, ply + 1) ?? 0) < BAD_LOSS;
  };

  const targets = () => {
    if (selected === null) return [];
    return selected >= 0 ? legal.filter((m) => m.from === selected) : legal.filter((m) => m.from < 0 && m.piece === -1 - selected!);
  };

  const enemyHp = () => (finished ? 0 : Math.max(0, Math.round(100 * (1 - hits / Math.max(1, deck.quizCount)))));

  const renderBattle = () => {
    const hp = enemyHp();
    q(".fd-enemy-hp").textContent = `${hp} / 100`;
    q<HTMLElement>(".fd-gauge.hp > span").style.width = `${hp}%`;
    q(".fd-player-hp").textContent = `${playerHp} / ${PLAYER_HP}`;
    q(".fd-hearts").replaceChildren(...Array.from({ length: PLAYER_HP }, (_, i) => el("span", i < playerHp ? "full" : "")));
    q(".fd-combo").textContent = String(combo);
    q(".fd-hints").textContent = fill(g.hintsUsed, { n: result.hints });
    sprite.classList.toggle("down", finished);
  };

  /** 盤の駒を動かせるか */
  const canMove = () => (free ? !replying : isQuiz() || !!waiting);

  const render = () => {
    const dests = new Set(targets().map((m) => m.to));
    const hint = !free && hintLevel ? answers()[0] : null;
    const quiz = !free && isQuiz();
    const movable = canMove();
    const expect = free ? null : waiting;
    cells.forEach((cell, sq) => {
      const code = pos.board[sq]!;
      cell.replaceChildren(...(code ? [koma(code)] : []));
      cell.classList.toggle("last", lastTo === sq);
      cell.classList.toggle("sel", selected === sq);
      cell.classList.toggle("dest", dests.has(sq));
      cell.classList.toggle("capture", dests.has(sq) && !!code);
      cell.classList.toggle("hint", !!hint && (hint.from === sq || (hintLevel > 1 && hint.to === sq)));
      cell.classList.toggle("expect", !!expect && (expect.from === sq || expect.to === sq));
      const who = code ? `${glyph(code)}（${ownerOf(code) ? t.gote : t.sente}）` : "";
      cell.setAttribute("aria-label", `${fileOf(sq)}${KAN[rankOf(sq)]} ${who}`.trim());
    });
    for (const [row, side] of [[hands.bottom, view], [hands.top, (1 - view) as Side]] as const) {
      row.label.textContent = t.hand[side];
      const items: HTMLElement[] = [];
      for (let kind = 7; kind >= 1; kind--) {
        const n = pos.hands[side][kind]!;
        if (!n) continue;
        // 手番の側の持ち駒だけ押せる
        const b = document.createElement(movable && side === pos.side ? "button" : "span");
        b.className = "fd-hand-piece";
        b.append(koma(kind | (side ? 16 : 0)));
        if (n > 1) b.append(Object.assign(document.createElement("small"), { textContent: n }));
        if (b instanceof HTMLButtonElement) {
          b.type = "button";
          b.setAttribute("aria-label", `${NAMES[kind]} ×${n}`);
          b.classList.toggle("sel", selected === -1 - kind);
          b.classList.toggle("hint", !!hint && hint.from < 0 && hint.piece === kind);
          b.classList.toggle("expect", !!expect && expect.from < 0 && expect.piece === kind);
          b.addEventListener("click", () => onHand(kind));
        }
        items.push(b);
      }
      row.pieces.replaceChildren(...(items.length ? items : [el("span", "fd-hand-none", t.none)]));
    }
    promo.hidden = !pending;
    btn("hint").hidden = btn("answer").hidden = !quiz;
    btn("next").hidden = btn("again").hidden = !finished || !!free;
    btn("advance").hidden = !expect;
    btn("list").hidden = btn("free").hidden = !!free;
    btn("list").textContent = finished ? g.backToMap : g.flee;
    btn("opp-mode").textContent = oppAuto ? fw.oppAuto : fw.oppSelf;
    btn("opp-mode").setAttribute("aria-pressed", String(!oppAuto));
    for (const a of ["f-back", "f-fwd", "f-base", "f-exit"]) btn(a).hidden = !free;
    if (free) {
      btn("f-back").disabled = free.at <= 0;
      btn("f-fwd").disabled = free.at >= free.kifu.length;
      btn("f-base").disabled = free.at === free.base;
      btn("f-exit").textContent = free.from === "study" ? fw.exitStudy : fw.exitBattle;
    }
    root.classList.toggle("busy", free ? replying : !quiz && !finished && !waiting);
    if (free) renderFree();
    else renderBattle();
    tipEl.hidden = !!free || !tipEl.innerHTML;
  };

  const label = (p: Position, m: Move) => notation(p.side, m, -1);

  /** 棋譜の手（または正解手）を盤に指す */
  const advance = (m: Move) => {
    played.push(compact(m));
    makeMove(pos, m);
    lastTo = m.to;
    ply++;
    selected = null;
    pending = null;
    hintLevel = 0;
    missedThis = false;
    lastMiss = null;
    legal = legalMoves(pos);
    step();
  };

  /** 自動で進める手（相手の手・覚えなくてよい手）の、会話の窓の文 */
  const scriptedSay = (m: Move) => {
    const lab = label(pos, m);
    if (!isMine(game, ply + 1)) {
      // 定跡セットでは、名前の付いた相手の手（超急戦・穴熊など）も出す
      const p = deck.kind === "pattern" ? patternOf.get(deck.id) : undefined;
      const name = p ? moveNames.get(p.set.id)!.get(game.kifu.slice(0, ply + 1).join(",")) : undefined;
      say(name ? fill(g.oppMovedNamed, { enemy, move: lab, name: tx(name) }) : fill(g.oppMoved, { enemy, move: lab }));
    } else if (deck.kind === "pattern") say(fill(t.flow, { label: lab })); // 定跡セットの伸ばした手で、要所でない手は覚えなくてよい
    else say(fill(t.skip, { label: lab, loss: lossAt(game, ply + 1) ?? 0, best: game.best?.[ply] ?? "" })); // 評価値を大きく落とした手は覚えなくてよい
  };
  const playScripted = (m: Move) => {
    if (isMine(game, ply + 1)) tipBattle(m);
    advance(m);
  };

  /** 次の出題まで、相手の手と覚えなくてよい手を自動で進める */
  const step = () => {
    clearTimeout(timer);
    waiting = null;
    if (ply >= deck.end) return finish();
    if (isQuiz()) {
      statusEl.textContent = deck.kind === "mistake" ? t.findBest : g.yourMove;
      render();
      return;
    }
    const m = replayOf(game.id).moves[ply]!;
    const mine = isMine(game, ply + 1);
    if (!oppAuto) {
      // 自分で進める: 次の手を盤に印で出し、その駒を動かすか「進める」を押すまで待つ
      waiting = m;
      statusEl.textContent = mine ? fill(fw.waitMine, { move: label(pos, m) }) : fill(fw.waitOpp, { enemy, move: label(pos, m) });
      render();
      return;
    }
    if (mine) {
      scriptedSay(m);
      statusEl.textContent = "";
      render();
      timer = window.setTimeout(() => playScripted(m), deck.kind === "pattern" ? OPP_DELAY * 2 : SKIP_DELAY);
    } else {
      statusEl.textContent = fill(g.oppTurn, { enemy });
      render();
      timer = window.setTimeout(() => {
        scriptedSay(m);
        playScripted(m);
      }, OPP_DELAY);
    }
  };

  /** 自分で進めるときに盤で指した手。手順の手なら進め、違う手なら、そこから自由に指す */
  const playWaiting = (m: Move) => {
    const w = waiting!;
    if (sameMove(m, w)) {
      scriptedSay(w);
      playScripted(w);
      return;
    }
    const expected = label(pos, w);
    freeFromBattle(m);
    say(fill(fw.deviate, { move: expected }));
  };

  const shake = () => {
    sprite.classList.remove("hit");
    void sprite.offsetWidth; // アニメーションをやり直す
    sprite.classList.add("hit");
  };

  const tryMove = (m: Move) => {
    const ok = answers().some((a) => sameMove(a, m));
    if (!ok) {
      if (!missedThis) result.mistakes[ply + 1] = (result.mistakes[ply + 1] ?? 0) + 1;
      missedThis = true;
      combo = 0;
      selected = null;
      pending = null;
      lastMiss = m;
      say(`${playerHp > 0 ? g.miss : g.missEmpty} ${fw.missFree}`);
      playerHp = Math.max(0, playerHp - 1);
      root.classList.remove("ouch");
      void root.offsetWidth;
      root.classList.add("ouch");
      render();
      return;
    }
    result.total++;
    const clean = !missedThis && !hintLevel;
    if (clean) result.firstTry++;
    if (hintLevel) result.hints++;
    combo = clean ? combo + 1 : 0;
    const before = enemyHp();
    hits++;
    const dmg = Math.max(1, before - Math.max(0, Math.round(100 * (1 - hits / Math.max(1, deck.quizCount)))));
    say(fill(clean ? g.crit : g.hit, { enemy, dmg }));
    if (deck.kind === "mistake") {
      const real = replayOf(game.id).moves[ply]!;
      say(fill(t.played, { label: label(pos, real), loss: deck.loss!, best: label(pos, m) }));
    }
    shake();
    tipBattle(m);
    advance(m);
  };

  const finish = () => {
    finished = true;
    const today = localDate();
    const lvBefore = levelOf(totalExp(state)).level;
    const card = schedule(state.cards[deck.id], result, today);
    state.cards[deck.id] = card;
    save();
    const gained = expOf(card.history.at(-1)!);
    const lv = levelOf(totalExp(state)).level;
    say(fill(g.defeated, { enemy, exp: gained }));
    if (lv > lvBefore) say(fill(g.levelUp, { n: lv, title: titleOf(lv, lang) }));
    statusEl.textContent = fill(g.result, { first: result.firstTry, total: result.total, hints: result.hints, date: card.due });
    const why = deck.kind === "pattern" ? tx(patternOf.get(deck.id)!.line.why) : "";
    whyEl.textContent = why;
    whyEl.hidden = !why;
    render();
  };

  const begin = (d: Deck) => {
    // 定跡セットは、伸ばした手を読み込んでから始める
    if (d.kind === "pattern" && !studyLoaded) return void studyReady.then(() => begin(d));
    clearTimeout(timer);
    leaveFree();
    msgEl.textContent = "";
    deck = d;
    game = games.get(d.game)!;
    view = d.me === 1 ? 1 : 0;
    const { positions, moves } = replayOf(d.game);
    ply = d.start;
    played = game.kifu.slice(0, d.start);
    waiting = null;
    lastMiss = null;
    tipTarget = null;
    refreshTip();
    const p = positions[ply]!;
    pos = { board: [...p.board], hands: [[...p.hands[0]], [...p.hands[1]]], side: p.side };
    lastTo = ply > 0 ? moves[ply - 1]!.to : -1;
    legal = legalMoves(pos);
    selected = null;
    pending = null;
    hintLevel = 0;
    missedThis = false;
    finished = false;
    result = { total: 0, firstTry: 0, hints: 0, mistakes: {} };
    enemy = enemyOf(d);
    hits = 0;
    playerHp = PLAYER_HP;
    combo = 0;
    log = [];
    const p2 = d.kind === "pattern" ? patternOf.get(d.id) : undefined;
    boardTitle = p2 ? `${tx(p2.set.name)} ／ ${deckLabel(d)}` : deckLabel(d);
    if (p2) {
      const n = treeOrder(p2.set.lines).indexOf(p2.line) + 1;
      titleEl.textContent = `${placeOf(p2.set)} ／ ${fill(g.questN, { n })}`;
    } else titleEl.textContent = regions.find((r) => r.id === (userDecks.includes(d) ? "kifu" : "sample"))?.name ?? "";
    q(".fd-enemy-name").textContent = enemy;
    q(".fd-enemy-desc").textContent = deckLabel(d);
    q(".fd-sprite > span").textContent = glyphOf(d, enemy);
    q(".fd-player-name").textContent = `${playerName()} ${fill(g.lv, { n: levelOf(totalExp(state)).level })}`;
    whyEl.hidden = true;
    say(fill(g.appear, { enemy }));

    orient(view);
    showBoard();
    step();
  };

  /** 盤の向き: 覚える側を手前（下）に置く。後手なら盤を 180 度回す */
  const orient = (v: Side) => {
    const flip = v === 1;
    filesEl.innerHTML = (flip ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [9, 8, 7, 6, 5, 4, 3, 2, 1]).map((f) => `<span>${f}</span>`).join("");
    ranksEl.innerHTML = (flip ? [9, 8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8, 9]).map((r) => `<span>${KAN[r]}</span>`).join("");
    grid.replaceChildren(...(flip ? [...cells].reverse() : cells), ...stars);
  };
  const showBoard = () => {
    listEl.hidden = true;
    studyEl.hidden = true;
    root.classList.remove("studying");
    root.classList.add("battling");
    boardEl.hidden = false;
    root.scrollIntoView({ block: "start" });
    boardEl.focus({ preventScroll: true });
  };

  // ---------- 自由に指す（検討） ----------
  const setFreeKifu = (kifu: string[]) => {
    const r = replay(kifu);
    free!.kifu = kifu;
    free!.positions = r.positions;
    free!.moves = r.moves;
  };
  /** 自由に指す盤を、いまの手数の局面にする */
  const syncFree = () => {
    const f = free!;
    const p = f.positions[f.at]!;
    pos = clonePosition(p);
    lastTo = f.at ? f.moves[f.at - 1]!.to : -1;
    legal = legalMoves(pos);
    selected = null;
    pending = null;
  };

  const enterFree = (o: { from: "battle" | "study"; kifu: string[]; base: number; me: Side; ctx?: Ctx; title?: string }) => {
    clearTimeout(timer);
    clearTimeout(replyTimer);
    replying = false;
    const saved: Saved | undefined = o.from === "battle" ? { pos: clonePosition(pos), ply, lastTo, legal, log: [...log], status: statusEl.textContent ?? "" } : undefined;
    waiting = null;
    lastMiss = null;
    free = { from: o.from, kifu: [], at: o.kifu.length, base: o.base, me: o.me, ctx: o.ctx, positions: [], moves: [], saved };
    setFreeKifu(o.kifu);
    root.classList.add("freeplay");
    if (o.from === "study") {
      view = o.me;
      orient(view);
      titleEl.textContent = o.title ?? "";
      log = [];
      showLog();
      showBoard();
    }
    syncFree();
    render();
    maybeReply();
  };

  /** 自由に指すのをやめる（画面は切り替えない） */
  const leaveFree = () => {
    clearTimeout(replyTimer);
    replying = false;
    free = null;
    root.classList.remove("freeplay");
  };
  /** 自由に指すのをやめて、元の画面（戦闘・解説）にもどる */
  const exitFree = () => {
    const f = free;
    if (!f) return;
    leaveFree();
    if (f.from === "study") {
      boardEl.hidden = true;
      studyEl.hidden = false;
      root.classList.remove("battling");
      root.classList.add("studying");
      studyEl.focus({ preventScroll: true });
      return;
    }
    const sv = f.saved!;
    ({ pos, ply, lastTo, legal, log } = sv);
    selected = null;
    pending = null;
    showLog();
    refreshTip();
    if (finished) {
      statusEl.textContent = sv.status;
      render();
    } else step();
  };

  /** 戦闘のいまの局面から自由に指す。extra は、そこで指した手（間違えた手・手順と違う手） */
  const freeFromBattle = (extra?: Move) => {
    enterFree({ from: "battle", kifu: [...played, ...(extra ? [compact(extra)] : [])], base: played.length, me: view, ctx: deckCtx() });
  };

  const playFree = (m: Move) => {
    const f = free!;
    const s = compact(m);
    if (f.kifu[f.at] !== s) setFreeKifu([...f.kifu.slice(0, f.at), s]);
    f.at++;
    syncFree();
    render();
    maybeReply();
  };
  const goFree = (at: number) => {
    const f = free!;
    clearTimeout(replyTimer);
    replying = false;
    f.at = Math.max(0, Math.min(f.kifu.length, at));
    syncFree();
    render();
  };

  /** 相手の手を自動にしているとき、相手の番ならエンジンの最善手（データにあればそれ）で指す */
  const maybeReply = () => {
    clearTimeout(replyTimer);
    replying = false;
    const f = free;
    if (!f || !oppAuto || pos.side === f.me || f.at < f.kifu.length || !legal.length) return render();
    const info = infoAt(f.kifu, f.positions, f.at);
    if (info === "wait") {
      replying = true; // 読み終わると onInfo からもう一度呼ばれる
      return render();
    }
    const best = ready(info)?.cands[0]?.[0];
    const m = best ? legal.find((x) => compact(x) === best) : undefined;
    if (!m) {
      say(fw.noReply);
      return render();
    }
    replying = true;
    render();
    replyTimer = window.setTimeout(() => {
      replying = false;
      say(fill(fw.engineMoved, { move: label(pos, m) }));
      playFree(m);
    }, OPP_DELAY);
  };

  /** エンジンが読み終わったとき */
  const onInfo = () => {
    if (free) replying ? maybeReply() : render();
    else refreshTip();
  };

  const renderFree = () => {
    const f = free!;
    const p = f.positions[f.at]!;
    const cur = infoAt(f.kifu, f.positions, f.at);
    const out: string[] = [`<h2 class="fd-px">${esc(fw.freeTitle)}</h2>`, `<p class="fd-meta">${esc(fw.freeHelp)}</p>`];
    // いまの評価値
    const ci = ready(cur);
    if (ci?.cands[0]) {
      const sc = forSide(ci.cands[0][1], p, f.me);
      const pct = 50 + Math.max(-50, Math.min(50, sc / 40));
      out.push(`<div class="fd-st-eval">
        <p class="fd-st-evaltext">${esc(sw.evalShort)} <strong>${esc(signedScore(sc))}</strong> <span class="fd-st-evalword">${esc(evalWord(sc, sw))}</span></p>
        <div class="fd-st-bar"><span style="--at:${pct}%"></span></div>
        <p class="fd-st-barlabels"><span>${esc(sw.oppBetter)}</span><span>${esc(sw.evenMark)}</span><span>${esc(sw.youBetter)}</span></p>
      </div>`);
    } else out.push(`<p class="fd-free-noeval">${esc(cur === "wait" ? fw.evalWait : cur === "err" ? fw.evalErr : fw.evalNone)}</p>`);
    // 直前の手で評価値がどう変わったか・その手の判定・TIPS
    if (f.at > 0) {
      const i = f.at - 1;
      const pb = f.positions[i]!;
      const bi = infoAt(f.kifu, f.positions, i);
      const r = reportMove(pb, f.kifu[i]!, ready(bi), ci, f.me);
      const who = r.mover === f.me ? fw.you : fw.opp;
      const move = notation(pb.side, f.moves[i]!, i ? f.moves[i - 1]!.to : -1);
      const head = r.before != null && r.after != null
        ? fill(fw.lastMove, { who, move, before: signedScore(r.before), after: signedScore(r.after), delta: signedScore(r.delta!) })
        : fill(fw.lastMoveNo, { who, move });
      const vi = r.loss == null ? null : verdictOf(r.loss);
      const verdict = vi == null ? "" : ` <span class="fd-st-verdict ${["good", "ok", "warn", "bad"][vi]}">${esc(sw.verdict[vi]!)}</span>`;
      const best = r.best ? `<p>${esc(fill(fw.bestWas, { best: notation(pb.side, toMove(pb, r.best), -1) }))}</p>` : "";
      out.push(`<div class="fd-free-last ${r.mover === f.me ? "mine" : ""}"><p>${esc(head)}${verdict}</p>${best}</div>`);
      if (r.mover === f.me) {
        const tip = tipHtml(f.kifu, f.positions, i, bi, cur, f.ctx);
        if (tip) out.push(`<div class="fd-tip">${tip}</div>`);
      }
    }
    // 指した手の一覧（分かれた局面から）。押すとその局面にもどる
    const rows = f.kifu.slice(f.base).map((_, j) => {
      const i = f.base + j;
      const pb = f.positions[i]!;
      const info = peekInfo(f.kifu, f.positions, i + 1);
      const sc = info?.cands[0] ? signedScore(forSide(info.cands[0][1], f.positions[i + 1]!, f.me)) : "";
      const txt = notation(pb.side, f.moves[i]!, i ? f.moves[i - 1]!.to : -1);
      return `<li class="${i + 1 === f.at ? "now" : ""}${pb.side === f.me ? " mine" : ""}"><button type="button" data-fgo="${i + 1}"><span>${i + 1} ${esc(txt)}</span><span class="fd-free-sc">${esc(sc)}</span></button></li>`;
    });
    out.push(`<h3 class="fd-px">${esc(fw.moves)}</h3><ol class="fd-free-moves">
      <li class="${f.at === f.base ? "now" : ""}"><button type="button" data-fgo="${f.base}"><span>${esc(fill(fw.freeBase, { n: f.base }))}</span></button></li>
      ${rows.join("")}</ol>`);
    // 評価値の出どころ
    const src = ci?.source === "engine" ? fill(fw.srcEngine, { engine: ci.engine }) : ci?.source === "data" ? fill(fw.srcData, { engine: ci.engine }) : "";
    out.push(`<p class="fd-meta">${esc([src, evaluate ? "" : fw.noEngine].filter(Boolean).join(" "))}</p>`);
    freeEl.innerHTML = out.join("");
    freeEl.hidden = false;
    statusEl.textContent = replying ? fw.freeThinking : fill(fw.freeTurn, { side: pos.side ? t.gote : t.sente });
  };

  const toList = () => {
    clearTimeout(timer);
    leaveFree();
    boardEl.hidden = true;
    studyEl.hidden = true;
    root.classList.remove("studying", "battling");
    listEl.hidden = false;
    renderList();
  };
  const studyView = mountStudy(studyEl, {
    lang,
    tree: t.tree,
    study: (s) => studies.get(s),
    names: (s) => moveNames.get(s.id)!,
    onPractice: (s, l) => begin(patternOf.get(s.deckPrefix + l.id)!.deck),
    onBack: toList,
    onFree: (s, l, kifu, at) => enterFree({ from: "study", kifu, base: at, me: l.side, ctx: { set: s, line: l }, title: `${tx(s.name)} ／ ${tx(l.title)}` }),
    open: openPosition ? { label: openLabel, fn: openAt } : undefined,
  });

  /** 盤で指した手: 自由に指す・自分で進める・答える のどれか */
  const commit = (m: Move) => (free ? playFree(m) : waiting ? playWaiting(m) : tryMove(m));
  const onSquare = (sq: number) => {
    if (!canMove()) return;
    pending = null;
    const choices = targets().filter((m) => m.to === sq);
    if (choices.length === 1) return commit(choices[0]!);
    if (choices.length === 2) {
      pending = choices;
      return render();
    }
    const code = pos.board[sq]!;
    selected = code && ownerOf(code) === pos.side && selected !== sq ? sq : null;
    render();
  };

  const onHand = (kind: number) => {
    if (!canMove()) return;
    pending = null;
    selected = selected === -1 - kind ? null : -1 - kind;
    render();
  };

  promo.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-promote]");
    if (!b || !pending) return;
    commit(pending.find((m) => m.promote === (b.dataset.promote === "1"))!);
  });

  btn("hint").addEventListener("click", () => {
    if (!isQuiz()) return;
    hintLevel = Math.min(2, hintLevel + 1);
    render();
  });
  btn("answer").addEventListener("click", () => {
    if (!isQuiz()) return;
    hintLevel = 2;
    tryMove(answers()[0]!);
  });
  btn("again").addEventListener("click", () => begin(deck));
  btn("next").addEventListener("click", () => {
    const d = nextDeck(deck);
    d ? begin(d) : toList();
  });
  btn("list").addEventListener("click", toList);
  root.querySelector('[data-action="open-ext"]')?.addEventListener("click", () =>
    free ? openAt(free.kifu, free.at, titleEl.textContent ?? "") : openAt(game.kifu, ply, boardTitle),
  );
  const advanceWaiting = () => {
    if (!waiting || free) return;
    const w = waiting;
    scriptedSay(w);
    playScripted(w);
  };
  btn("advance").addEventListener("click", advanceWaiting);
  btn("free").addEventListener("click", () => freeFromBattle(lastMiss ?? undefined));
  btn("f-back").addEventListener("click", () => free && goFree(free.at - 1));
  btn("f-fwd").addEventListener("click", () => free && goFree(free.at + 1));
  btn("f-base").addEventListener("click", () => free && goFree(free.base));
  btn("f-exit").addEventListener("click", exitFree);
  btn("opp-mode").addEventListener("click", () => {
    oppAuto = !oppAuto;
    write(OPP_KEY, oppAuto ? "auto" : "manual");
    if (free) maybeReply();
    else if (deck && !finished && !isQuiz()) step(); // 待っている手・自動で進める手を、切り替えたやり方でやり直す
    else render();
  });
  freeEl.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-fgo]");
    if (b && free) goFree(+b.dataset.fgo!);
  });
  // キー: 自由に指すときは ← → で 1 手ずつ、自分で進めるときは → か Enter で進める
  boardEl.tabIndex = -1;
  boardEl.addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement).closest("input,textarea,select")) return;
    if (free && e.key === "ArrowLeft") (goFree(free.at - 1), e.preventDefault());
    else if (free && e.key === "ArrowRight") (goFree(free.at + 1), e.preventDefault());
    else if (!free && waiting && (e.key === "ArrowRight" || (e.key === "Enter" && e.target === boardEl))) (advanceWaiting(), e.preventDefault());
  });

  // 地図の土地とメニュー
  root.querySelector(".fd-map")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".fd-place");
    if (b) showRegion(b.dataset.place!);
  });
  root.querySelector(".fd-menu")!.addEventListener("click", (e) => {
    const m = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-menu]")?.dataset.menu;
    const target = m === "import" ? importEl : m === "backup" ? backupEl : null;
    if (!target) return;
    target.open = true;
    target.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  // クエストと定跡の木のボタン（戦う・流れと解説・木の枝の先の練習・セットを始める・すべて開く／閉じる）
  regionWin.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const setEl = target.closest<HTMLElement>("[data-set]");
    const set = setEl ? sets.find((s) => s.id === setEl.dataset.set) : undefined;
    const studyBtn = target.closest<HTMLButtonElement>(".fd-tr-study");
    if (studyBtn && set) {
      const line = set.lines.find((l) => l.id === studyBtn.dataset.line)!;
      void studyReady.then(() => {
        clearTimeout(timer);
        studyView.open(set, line);
        listEl.hidden = true;
        boardEl.hidden = true;
        studyEl.hidden = false;
        root.classList.add("studying");
        root.scrollIntoView({ block: "start" });
      });
      return;
    }
    const play = target.closest<HTMLButtonElement>(".fd-tr-play, .fd-quest-fight");
    if (play) {
      const d = patternOf.get(play.dataset.deck!);
      if (d) begin(d.deck);
      return;
    }
    const action = target.closest<HTMLButtonElement>("[data-action]")?.dataset.action;
    if (!action || !setEl || !set) return;
    if (action === "start-set") {
      const d = nextPattern(set);
      if (d) begin(d);
      else msgEl.textContent = t.nothing;
    } else if (action === "tree-open" || action === "tree-close") {
      // 「すべて開く」は枝だけを開く（答えと理由は開かない）。「すべて閉じる」は答えも閉じる
      const sel = action === "tree-open" ? ".fd-tree details:not(.fd-tr-ans)" : ".fd-tree details";
      setEl.querySelectorAll<HTMLDetailsElement>(sel).forEach((x) => (x.open = action === "tree-open"));
    }
  });
  btn("start").addEventListener("click", () => {
    const d = nextDeck();
    if (d) begin(d);
    else msgEl.textContent = t.nothing;
  });
  btn("export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ app: BACKUP_APP, version: 1, exported: new Date().toISOString(), games: userGames, progress: state }, null, 1)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `komaoto-${localDate()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  btn("reset").addEventListener("click", () => {
    if (!window.confirm(t.resetAsk)) return;
    state = structuredClone(EMPTY_STATE);
    save();
    renderList();
  });

  showRegion(region);
  renderList();
  importEl.open = !userDecks.length && !sets.length;
  return () => {
    clearTimeout(timer);
    clearTimeout(replyTimer);
  };
}

/** <komaoto-drill> を登録する（何度呼んでもよい） */
export function define() {
  if (!customElements.get("komaoto-drill")) customElements.define("komaoto-drill", Komaoto);
}

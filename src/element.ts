// <furibisha-drill> 要素。振り飛車の定跡セット（木）と、読み込んだ棋譜・サンプルの対局を、盤の上で指して覚える。
// 相手の手は自動で進む。うまく思い出せたものほど次の復習までの間隔が広がる（src/srs.ts）。
// 読み込んだ棋譜と学習の記録は、このブラウザの localStorage にだけ置く（どこにも送らない）。
//
// 属性
// - lang: ja / en / zh（なければ <html lang>、それもなければ ja）
// - storage-prefix: localStorage のキーの頭（既定 "furibisha-drill"）。同じページに 2 つ置くときや、前の記録を引き継ぐときに変える
// プロパティ
// - samples: サンプルの対局 { title, note?, games: [{ id, me, kifu, evals?, best?, label }] }。
//   子要素の <script type="application/json" data-samples> に書いてもよい
// - sets: 定跡セット（既定は入っているセット全部。src/sets）
import { fileOf, kindOf, legalMoves, makeMove, NAMES, notation, ownerOf, rankOf, type Move, type Position, type Side } from "./shogi";
import { bestMoves, buildDecks, gameDeck, isMine, lossAt, patternGame, replay, sameMove, toMove, BAD_LOSS, type Deck, type DrillGame, type Learner } from "./drill";
import { decodeKifu, kifuId, KifuError, parseKifu } from "./kifu-parse";
import { EMPTY_STATE, localDate, schedule, status, type CardState, type ReviewState, type SessionResult } from "./srs";
import { buildTree, checkLines, namesByPath, treeHtml, treeOrder } from "./tree";
import { keyPlies, mountStudy } from "./study";
import type { Study } from "./study-data";
import { builtinSets, type Lang, type Line, type OpeningSet, type Text } from "./sets";
import { fill, WORDS, type Words } from "./i18n";
import { STYLE } from "./style";

export type SampleGame = DrillGame & { label: string };
export type Samples = { title: string; note?: string; games: SampleGame[] };

/** 読み込んだ棋譜。名前と日付は一覧の見出しに使う（このブラウザの中だけ） */
type UserGame = DrillGame & { sente?: string; gote?: string; date?: string; source?: string; added: string };
type Pattern = { set: OpeningSet; line: Line; game: DrillGame; deck: Deck };
type Outcome = { added: number; dup: number; errors: string[]; restored?: { g: number; c: number } };

const BACKUP_APP = "furibisha-drill";
/** 前の名前で書き出したファイルも戻せるようにする */
const BACKUP_APPS = [BACKUP_APP, "nonakayasuo-shogi-drill"];
const MAX_FILE = 2_000_000;
const KAN = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
const OPP_DELAY = 450;
const SKIP_DELAY = 1600;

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
  if (document.getElementById("furibisha-drill-style")) return;
  const s = document.createElement("style");
  s.id = "furibisha-drill-style";
  s.textContent = STYLE;
  document.head.prepend(s); // 先頭に置き、埋め込む側の CSS で上書きできるようにする
};

export class FuribishaDrill extends HTMLElement {
  samples: Samples | null = null;
  sets: OpeningSet[] = builtinSets;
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
    this.#stop = start(this, this.samples, this.sets);
  }

  disconnectedCallback() {
    this.#stop();
  }
}

/** 要素の中身を作って動かす。止める関数を返す */
function start(root: HTMLElement, samples: Samples | null, sets: OpeningSet[]): () => void {
  const pick = (v: string | null | undefined) => (v === "en" || v === "zh" || v === "ja" ? v : null);
  const lang: Lang = pick(root.getAttribute("lang")) ?? pick(document.documentElement.lang?.slice(0, 2)) ?? "ja";
  const t: Words = WORDS[lang];
  const prefix = root.getAttribute("storage-prefix") || "furibisha-drill";
  const KEY = `${prefix}:v1`;
  const GAMES_KEY = `${prefix}:games:v1`;
  const NAME_KEY = `${prefix}:name`;
  const tx = (x: Text) => x[lang];

  // ---------- 保存 ----------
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

  const userLabel = (g: UserGame) => {
    const who = g.sente || g.gote ? `${g.sente || t.sente} − ${g.gote || t.gote}` : g.source || t.pasted;
    return [g.date, who].filter(Boolean).join(" ");
  };
  const deckLabel = (d: Deck) => {
    if (d.kind === "pattern") return tx(patternOf.get(d.id)!.line.title);
    const u = userGames.find((g) => g.id === d.game);
    const base = u ? userLabel(u) : sampleLabels.get(d.game) ?? d.game;
    return d.kind === "mistake" ? `${base} · ${fill(t.move, { n: d.problem! })}` : base;
  };

  // ---------- 画面 ----------
  const setHtml = (s: OpeningSet, i: number) => `
    <details class="fd-set" data-set="${esc(s.id)}"${i === 0 ? " open" : ""}>
      <summary><h3>${esc(tx(s.name))}</h3></summary>
      <p class="fd-meta">${esc(tx(s.note))}</p>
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
    </details>`;

  root.classList.add("fd");
  root.innerHTML = `
    <section class="fd-list">
      <p class="fd-start"><button type="button" class="fd-primary" data-action="start">${esc(t.start)}</button> <span class="fd-msg" aria-live="polite"></span></p>

      ${sets.length ? `<section class="fd-sets"><h2>${esc(t.sets)}</h2>${sets.map(setHtml).join("")}</section>` : ""}

      <section class="fd-mine" hidden>
        <h2>${esc(t.mine)}</h2>
        <p class="fd-meta">${esc(t.mineNote)}</p>
        <ol class="fd-deck-list" data-kind="user"></ol>
      </section>

      <details class="fd-import">
        <summary><h2>${esc(t.importTitle)}</h2></summary>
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

      ${sampleGames.length ? `
      <details class="fd-sample">
        <summary><h2>${esc(samples!.title)}</h2></summary>
        ${samples!.note ? `<p class="fd-meta">${esc(samples!.note)}</p>` : ""}
        <h3>${esc(t.game)}</h3>
        <ol class="fd-deck-list" data-kind="game"></ol>
        ${sampleDecks.some((d) => d.kind === "mistake") ? `<h3>${esc(t.mistake)}</h3><ol class="fd-deck-list" data-kind="mistake"></ol>` : ""}
      </details>` : ""}

      <details class="fd-backup">
        <summary><h2>${esc(t.backup)}</h2></summary>
        <p class="fd-meta">${esc(t.exportNote)}</p>
        <p class="fd-reset">
          <button type="button" data-action="export">${esc(t.exportLabel)}</button>
          <button type="button" data-action="reset">${esc(t.reset)}</button>
        </p>
      </details>
    </section>

    <section class="fd-board" hidden>
      <p class="fd-title"></p>
      <div class="fd-hand" data-who="top"><span class="fd-hand-label"></span><span class="fd-hand-pieces"></span></div>
      <div class="fd-ban">
        <div class="fd-files" aria-hidden="true"></div>
        <div class="fd-grid"></div>
        <div class="fd-ranks" aria-hidden="true"></div>
      </div>
      <div class="fd-hand" data-who="bottom"><span class="fd-hand-label"></span><span class="fd-hand-pieces"></span></div>
      <div class="fd-bar">
        <p class="fd-status" aria-live="polite"></p>
        <div class="fd-promo" hidden>
          <span>${esc(t.promote)}</span>
          <button type="button" data-promote="1">${esc(t.yes)}</button>
          <button type="button" data-promote="0">${esc(t.no)}</button>
        </div>
      </div>
      <p class="fd-note" aria-live="polite"></p>
      <div class="fd-actions">
        <button type="button" data-action="hint">${esc(t.hint)}</button>
        <button type="button" data-action="answer">${esc(t.answer)}</button>
        <button type="button" data-action="again" hidden>${esc(t.again)}</button>
        <button type="button" class="fd-primary" data-action="next" hidden>${esc(t.next)}</button>
        <button type="button" data-action="list">${esc(t.list)}</button>
      </div>
    </section>

    <section class="fd-study" hidden></section>`;

  const q = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const btn = (a: string) => q<HTMLButtonElement>(`[data-action="${a}"]`);
  const listEl = q(".fd-list");
  const boardEl = q(".fd-board");
  const studyEl = q(".fd-study");
  const msgEl = q(".fd-msg");
  const importEl = q<HTMLDetailsElement>(".fd-import");
  const resultEl = q(".fd-import-result");
  const nameInput = q<HTMLInputElement>('[name="name"]');
  const sideSelect = q<HTMLSelectElement>('[name="side"]');
  const fileInput = q<HTMLInputElement>('[name="files"]');
  const pasteInput = q<HTMLTextAreaElement>('[name="paste"]');
  nameInput.value = read<string>(NAME_KEY, "");
  nameInput.addEventListener("change", () => write(NAME_KEY, JSON.stringify(nameInput.value.trim())));

  const statusOf = (d: Deck, today: string) => {
    const card = state.cards[d.id];
    const s = status(card, today);
    return { s, text: s === "later" ? fill(t.status.later, { date: card!.due.slice(5).replace("-", "/") }) : t.status[s] };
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

  const renderList = () => {
    const today = localDate();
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
        const g = userGames.find((x) => x.id === d.game)!;
        const li = el("li", "fd-user-deck");
        const sel = el("select", "fd-deck-side");
        sel.setAttribute("aria-label", t.side);
        for (const v of [0, 1, 2] as const) sel.append(Object.assign(new Option(t.sideMark[v], String(v)), { selected: g.me === v }));
        sel.addEventListener("change", () => {
          g.me = Number(sel.value) as Learner;
          delete state.cards[g.id]; // 覚える側が変われば別の問題なので、記録はやり直す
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
          userGames = userGames.filter((x) => x.id !== g.id);
          delete state.cards[g.id];
          save();
          saveGames();
          refreshGames();
          renderList();
        });
        li.append(deckButton(d, today), sel, del);
        return li;
      }),
    );
    q(".fd-mine").hidden = !userDecks.length;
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
   *  「始める」からは 今日の復習 → 読み込んだ棋譜の未着手 → （読み込んだ棋譜がなければ）定跡セット・サンプルの未着手 */
  const nextDeck = (after?: Deck) => {
    if (after?.kind === "pattern") return nextPattern(patternOf.get(after.id)!.set, after);
    if (after) return nextIn(userDecks.some((d) => d.id === after.id) ? userDecks : sampleDecks.filter((d) => d.kind === after.kind), after);
    const today = localDate();
    const find = (list: Deck[], s: string) => list.find((d) => status(state.cards[d.id], today) === s);
    return find(allDecks(), "due") ?? find(userDecks, "new") ?? (userDecks.length ? null : find(patternDecks, "new") ?? find(sampleDecks, "new")) ?? null;
  };

  // ---------- 読み込み ----------
  const learnerFor = (g: { sente?: string; gote?: string }): Learner => {
    const v = sideSelect.value;
    if (v !== "auto") return Number(v) as Learner;
    const name = nameInput.value.trim().toLowerCase();
    if (name && g.gote?.toLowerCase().includes(name) && !g.sente?.toLowerCase().includes(name)) return 1;
    return 0;
  };

  const addRecord = (text: string, source: string, out: Outcome) => {
    try {
      const p = parseKifu(text);
      const id = kifuId(p.kifu);
      if (userGames.some((g) => g.id === id)) {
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
    let g = 0, c = 0;
    for (const x of b.games ?? []) {
      if (!x?.id || !Array.isArray(x.kifu) || userGames.some((y) => y.id === x.id)) continue;
      userGames.push(x);
      g++;
    }
    for (const [id, card] of Object.entries(b.progress?.cards ?? {}) as [string, CardState][]) {
      const mine = state.cards[id];
      if (!mine || (card.lastReviewed ?? "") > (mine.lastReviewed ?? "")) {
        state.cards[id] = card;
        c++;
      }
    }
    out.restored = { g, c };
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
  const promo = q(".fd-promo");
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

  const render = () => {
    const dests = new Set(targets().map((m) => m.to));
    const hint = hintLevel ? answers()[0] : null;
    const quiz = isQuiz();
    cells.forEach((cell, sq) => {
      const code = pos.board[sq]!;
      cell.replaceChildren(...(code ? [koma(code)] : []));
      cell.classList.toggle("last", lastTo === sq);
      cell.classList.toggle("sel", selected === sq);
      cell.classList.toggle("dest", dests.has(sq));
      cell.classList.toggle("capture", dests.has(sq) && !!code);
      cell.classList.toggle("hint", !!hint && (hint.from === sq || (hintLevel > 1 && hint.to === sq)));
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
        const b = document.createElement(quiz && side === pos.side ? "button" : "span");
        b.className = "fd-hand-piece";
        b.append(koma(kind | (side ? 16 : 0)));
        if (n > 1) b.append(Object.assign(document.createElement("small"), { textContent: n }));
        if (b instanceof HTMLButtonElement) {
          b.type = "button";
          b.setAttribute("aria-label", `${NAMES[kind]} ×${n}`);
          b.classList.toggle("sel", selected === -1 - kind);
          b.classList.toggle("hint", !!hint && hint.from < 0 && hint.piece === kind);
          b.addEventListener("click", () => onHand(kind));
        }
        items.push(b);
      }
      row.pieces.replaceChildren(...(items.length ? items : [el("span", "fd-hand-none", t.none)]));
    }
    promo.hidden = !pending;
    btn("hint").hidden = btn("answer").hidden = !quiz;
    btn("next").hidden = btn("again").hidden = !finished;
    root.classList.toggle("busy", !quiz && !finished);
  };

  const label = (p: Position, m: Move) => notation(p.side, m, -1);

  /** 棋譜の手（または正解手）を盤に指す */
  const advance = (m: Move) => {
    makeMove(pos, m);
    lastTo = m.to;
    ply++;
    selected = null;
    pending = null;
    hintLevel = 0;
    missedThis = false;
    legal = legalMoves(pos);
    step();
  };

  /** 次の出題まで、相手の手と覚えなくてよい手を自動で進める */
  const step = () => {
    clearTimeout(timer);
    if (ply >= deck.end) return finish();
    if (isQuiz()) {
      statusEl.textContent = deck.kind === "mistake" ? t.findBest : deck.kind === "pattern" ? tx(patternOf.get(deck.id)!.set.prompt) : t.yourTurn;
      render();
      return;
    }
    const m = replayOf(game.id).moves[ply]!;
    if (isMine(game, ply + 1) && deck.kind === "pattern") {
      // 定跡セットの伸ばした手で、要所でない手は覚えなくてよい
      noteEl.textContent = fill(t.flow, { label: label(pos, m) });
      statusEl.textContent = "";
      render();
      timer = window.setTimeout(() => advance(m), OPP_DELAY * 2);
    } else if (isMine(game, ply + 1)) {
      // 評価値を大きく落とした手は覚えなくてよい。最善手を見せて棋譜の手で進める
      noteEl.textContent = fill(t.skip, { label: label(pos, m), loss: lossAt(game, ply + 1) ?? 0, best: game.best?.[ply] ?? "" });
      statusEl.textContent = "";
      render();
      timer = window.setTimeout(() => advance(m), SKIP_DELAY);
    } else {
      statusEl.textContent = t.opp;
      render();
      timer = window.setTimeout(() => {
        const lab = label(pos, m);
        advance(m);
        // 定跡セットでは、名前の付いた相手の手（超急戦・穴熊など）を盤の下に出す
        const p = deck.kind === "pattern" ? patternOf.get(deck.id) : undefined;
        const name = p ? moveNames.get(p.set.id)!.get(game.kifu.slice(0, ply).join(",")) : undefined;
        if (name) noteEl.textContent = `${lab}：${tx(name)}`;
      }, OPP_DELAY);
    }
  };

  const tryMove = (m: Move) => {
    const ok = answers().some((a) => sameMove(a, m));
    if (!ok) {
      if (!missedThis) result.mistakes[ply + 1] = (result.mistakes[ply + 1] ?? 0) + 1;
      missedThis = true;
      selected = null;
      pending = null;
      statusEl.textContent = t.wrong;
      render();
      return;
    }
    result.total++;
    if (!missedThis && !hintLevel) result.firstTry++;
    if (hintLevel) result.hints++;
    noteEl.textContent = "";
    if (deck.kind === "mistake") {
      const real = replayOf(game.id).moves[ply]!;
      noteEl.textContent = fill(t.played, { label: label(pos, real), loss: deck.loss!, best: label(pos, m) });
    }
    statusEl.textContent = t.right;
    advance(m);
  };

  const finish = () => {
    finished = true;
    const today = localDate();
    const card = schedule(state.cards[deck.id], result, today);
    state.cards[deck.id] = card;
    save();
    statusEl.textContent = fill(t.done, { first: result.firstTry, total: result.total, hints: result.hints, date: card.due });
    if (deck.kind === "pattern") noteEl.textContent = tx(patternOf.get(deck.id)!.line.why);
    render();
  };

  const begin = (d: Deck) => {
    // 定跡セットは、伸ばした手を読み込んでから始める
    if (d.kind === "pattern" && !studyLoaded) return void studyReady.then(() => begin(d));
    clearTimeout(timer);
    msgEl.textContent = "";
    deck = d;
    game = games.get(d.game)!;
    view = d.me === 1 ? 1 : 0;
    const { positions, moves } = replayOf(d.game);
    ply = d.start;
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
    const p2 = d.kind === "pattern" ? patternOf.get(d.id) : undefined;
    titleEl.textContent = p2 ? `${tx(p2.set.name)} ／ ${deckLabel(d)}` : deckLabel(d);
    noteEl.textContent = "";

    // 覚える側を手前（下）に置く。後手なら盤を 180 度回す
    const flip = view === 1;
    filesEl.innerHTML = (flip ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [9, 8, 7, 6, 5, 4, 3, 2, 1]).map((f) => `<span>${f}</span>`).join("");
    ranksEl.innerHTML = (flip ? [9, 8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8, 9]).map((r) => `<span>${KAN[r]}</span>`).join("");
    grid.replaceChildren(...(flip ? [...cells].reverse() : cells), ...stars);

    listEl.hidden = true;
    studyEl.hidden = true;
    root.classList.remove("studying");
    boardEl.hidden = false;
    boardEl.scrollIntoView({ block: "start" });
    step();
  };

  const toList = () => {
    clearTimeout(timer);
    boardEl.hidden = true;
    studyEl.hidden = true;
    root.classList.remove("studying");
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
  });


  const onSquare = (sq: number) => {
    if (!isQuiz()) return;
    pending = null;
    const choices = targets().filter((m) => m.to === sq);
    if (choices.length === 1) return tryMove(choices[0]!);
    if (choices.length === 2) {
      pending = choices;
      return render();
    }
    const code = pos.board[sq]!;
    selected = code && ownerOf(code) === pos.side && selected !== sq ? sq : null;
    render();
  };

  const onHand = (kind: number) => {
    if (!isQuiz()) return;
    pending = null;
    selected = selected === -1 - kind ? null : -1 - kind;
    render();
  };

  promo.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-promote]");
    if (!b || !pending) return;
    tryMove(pending.find((m) => m.promote === (b.dataset.promote === "1"))!);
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

  // 定跡セットのボタン（枝の先の練習・セットを始める・すべて開く／閉じる）
  root.querySelector(".fd-sets")?.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const studyBtn = target.closest<HTMLButtonElement>(".fd-tr-study");
    if (studyBtn) {
      const set = sets.find((s) => s.id === studyBtn.closest<HTMLElement>(".fd-set")!.dataset.set)!;
      const line = set.lines.find((l) => l.id === studyBtn.dataset.line)!;
      void studyReady.then(() => {
        clearTimeout(timer);
        studyView.open(set, line);
        listEl.hidden = true;
        boardEl.hidden = true;
        studyEl.hidden = false;
        root.classList.add("studying");
        studyEl.scrollIntoView({ block: "start" });
      });
      return;
    }
    const play = target.closest<HTMLButtonElement>(".fd-tr-play");
    if (play) {
      const d = patternOf.get(play.dataset.deck!);
      if (d) begin(d.deck);
      return;
    }
    const action = target.closest<HTMLButtonElement>("[data-action]")?.dataset.action;
    const setEl = target.closest<HTMLElement>(".fd-set");
    if (!action || !setEl) return;
    if (action === "start-set") {
      const d = nextPattern(sets.find((s) => s.id === setEl.dataset.set)!);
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
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `furibisha-drill-${localDate()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  btn("reset").addEventListener("click", () => {
    if (!window.confirm(t.resetAsk)) return;
    state = structuredClone(EMPTY_STATE);
    save();
    renderList();
  });

  renderList();
  importEl.open = !userDecks.length && !sets.length;
  return () => clearTimeout(timer);
}

/** <furibisha-drill> を登録する（何度呼んでもよい） */
export function define() {
  if (!customElements.get("furibisha-drill")) customElements.define("furibisha-drill", FuribishaDrill);
}

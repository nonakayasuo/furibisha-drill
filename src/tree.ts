// 定跡セット（src/sets）の手順を、初手からの木にする。
// 同じ手で始まる手順は同じ枝にまとめ、相手の手で枝分かれする。振り飛車側の手は、どの局面でも 1 つに決まっていなければならない
// （手順が入れ替わって同じ局面になった場合も含む）。決まっていなければ checkLines が投げる（テストで止まる）
import { kindOf, notation, ownerOf, type Position, type Side } from "./shogi";
import { replay } from "./drill";
import type { Lang, Line, Text } from "./sets/types";

export type TreeNode = {
  /** この手を指したあとの手数（根は 0） */
  ply: number;
  /** 短い形の指し手（根にはない）と、その表記（▲7六歩・△同歩 など） */
  move?: string;
  label?: string;
  /** 振り飛車側の手か */
  mine: boolean;
  /** 最後の手で、ほかにも正解がある */
  alts: boolean;
  name?: Text;
  children: TreeNode[];
  /** ここで終わる手順 */
  ends: Line[];
};

const first = (s: string) => s.split("|")[0];

/** 手順の各局面の、盤・持ち駒・手番をまとめた文字列 */
const keys = (moves: string[]) => {
  const { positions } = replay(moves.map(first));
  return positions.map((p) => `${p.board.join(",")}/${p.hands[0].join(",")}/${p.hands[1].join(",")}/${p.side}`);
};

/** 同じ局面で振り飛車側の答えが食い違っていないか */
export function checkLines(lines: Line[], setId = "") {
  const seen = new Map<string, { move: string; id: string }>();
  for (const l of lines) {
    const k = keys(l.moves);
    l.moves.forEach((m, i) => {
      if (i % 2 !== l.side) return;
      const prev = seen.get(k[i]);
      if (prev && prev.move !== m) throw new Error(`${setId || "set"}: ${l.id} の ${i + 1} 手目が ${prev.id} と食い違う（${m} と ${prev.move}）`);
      seen.set(k[i], { move: m, id: l.id });
    });
  }
}

/** 振り飛車の側ごとの木 */
export function buildTree(lines: Line[], side: Side): TreeNode {
  const root: TreeNode = { ply: 0, mine: false, alts: false, children: [], ends: [] };
  for (const l of lines.filter((x) => x.side === side)) {
    const plain = l.moves.map(first);
    const { positions, moves } = replay(plain);
    let node = root;
    plain.forEach((m, i) => {
      let child = node.children.find((c) => c.move === m);
      if (!child) {
        child = {
          ply: i + 1,
          move: m,
          label: notation(positions[i].side, moves[i], i ? moves[i - 1].to : -1),
          mine: i % 2 === side,
          alts: l.moves[i].includes("|"),
          children: [],
          ends: [],
        };
        node.children.push(child);
      }
      if (!child.name && l.names?.[i + 1]) child.name = l.names[i + 1];
      node = child;
    });
    node.ends.push(l);
  }
  return root;
}

/** 木に並ぶ順（先手番の木 → 後手番の木、それぞれ上から）の手順。treeHtml と同じく、その局面で終わる手順を枝より先に置く */
export function treeOrder(lines: Line[]): Line[] {
  const out: Line[] = [];
  const walk = (n: TreeNode) => {
    out.push(...n.ends);
    n.children.forEach(walk);
  };
  for (const side of [0, 1] as const) walk(buildTree(lines, side));
  return out;
}

/** 練習中に盤の下へ出す相手の手の名前。キーは初手からの手順（短い形を , でつなぐ） */
export function namesByPath(lines: Line[]): Map<string, Text> {
  const out = new Map<string, Text>();
  for (const l of lines) {
    for (const [n, name] of Object.entries(l.names ?? {})) {
      const key = l.moves.slice(0, Number(n)).map(first).join(",");
      if (!out.has(key)) out.set(key, name);
    }
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export type TreeWords = {
  /** 練習のボタン */
  play: string;
  /** 「流れと解説」のボタン（ないときはボタンを出さない） */
  study?: string;
  /** 最後の手に別解があるときに付ける（など） */
  alts: string;
  /** {n} 手目 */
  ply: string;
  /** 相手の手の印 */
  opp: string;
  /** 枝の先の手順の数（{n} 本） */
  lines: string;
  /** 枝の先の局面図の見出し（{side} の番） */
  turn: string;
  /** 答えと理由を開く */
  answer: string;
  hand: string;
  none: string;
  sente: string;
  gote: string;
};

const GLYPH: Record<number, string> = { 1: "歩", 2: "香", 3: "桂", 4: "銀", 5: "金", 6: "角", 7: "飛", 9: "と", 10: "杏", 11: "圭", 12: "全", 14: "馬", 15: "龍" };
const glyph = (code: number) => (kindOf(code) === 8 ? (ownerOf(code) ? "王" : "玉") : GLYPH[kindOf(code)]!);

/** 小さな局面図（押せない）。view の側を手前に置く */
export function boardHtml(pos: Position, view: Side, lastTo: number, w: TreeWords, coords = false): string {
  const order = Array.from({ length: 81 }, (_, i) => (view === 1 ? 80 - i : i));
  const cells = order
    .map((sq) => {
      const code = pos.board[sq]!;
      const cls = `fd-mini-sq${sq === lastTo ? " last" : ""}`;
      if (!code) return `<span class="${cls}"></span>`;
      const turned = ownerOf(code) !== view ? " gote" : "";
      const promoted = kindOf(code) > 8 ? " promoted" : "";
      return `<span class="${cls}"><span class="fd-mini-p${turned}${promoted}">${glyph(code)}</span></span>`;
    })
    .join("");
  const hand = (side: Side) => {
    const items: string[] = [];
    for (let k = 7; k >= 1; k--) {
      const n = pos.hands[side][k]!;
      if (n) items.push(`${GLYPH[k]}${n > 1 ? n : ""}`);
    }
    return `<p class="fd-mini-hand">${side ? "△" : "▲"}${esc(w.hand)} ${esc(items.join(" ") || w.none)}</p>`;
  };
  const grid = `<div class="fd-mini-grid">${cells}</div>`;
  if (!coords) return `<div class="fd-mini" aria-hidden="true">${hand((1 - view) as Side)}${grid}${hand(view)}</div>`;
  // 筋（上）と段（右）の数字を付ける。後手から見るときは逆に並べる
  const files = [9, 8, 7, 6, 5, 4, 3, 2, 1], ranks = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const fs = (view ? [...files].reverse() : files).map((f) => `<span>${f}</span>`).join("");
  const rs = (view ? [...ranks].reverse() : ranks).map((r) => `<span>${r}</span>`).join("");
  return `<div class="fd-mini coords" aria-hidden="true">${hand((1 - view) as Side)}<div class="fd-mini-ban"><div class="fd-mini-files">${fs}</div>${grid}<div class="fd-mini-ranks">${rs}</div></div>${hand(view)}</div>`;
}

const fillN = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** この枝の先にある手順の数 */
const countLines = (n: TreeNode): number => n.ends.length + n.children.reduce((a, c) => a + countLines(c), 0);

/** 木を HTML にする。枝分かれのない手は 1 行に並べ、相手の手で分かれるところは開け閉めできる枝（details）にする。
 *  枝の見出しには「何手目・相手の手・その名前 → こちらの応手・枝の先の手順の数」を出す。
 *  枝の先には、答える局面の図・練習のボタン（data-deck="{deckPrefix}{手順の ID}"）・開くと出る答えと理由を置く */
export function treeHtml(root: TreeNode, lang: Lang, w: TreeWords, deckPrefix: string): string {
  const label = (n: TreeNode) => `${esc(n.label!)}${n.alts ? esc(w.alts) : ""}`;
  const move = (n: TreeNode) => `<span class="fd-tr-m${n.mine ? " mine" : ""}">${label(n)}</span>`;
  const name = (n: TreeNode) => (n.name ? `<span class="fd-tr-name">${esc(n.name[lang])}</span>` : "");
  const leaf = (l: Line) => {
    const plain = l.moves.map(first);
    const { positions, moves } = replay(plain);
    const at = plain.length - 1;
    const pos = positions[at]!;
    const turn = fillN(w.turn, { side: l.side ? w.gote : w.sente, n: at + 1 });
    return (
      `<div class="fd-tr-leaf">` +
      `<div class="fd-tr-q">${boardHtml(pos, l.side, at ? moves[at - 1]!.to : -1, w)}` +
      `<div class="fd-tr-qtext"><p class="fd-tr-turn">${esc(turn)}</p><p class="fd-tr-title">${esc(l.title[lang])}</p>` +
      `<p class="fd-tr-btns"><button type="button" class="fd-tr-play" data-deck="${esc(deckPrefix + l.id)}"><span class="fd-deck-status"></span><span class="fd-tr-go">${esc(w.play)}</span></button>` +
      (w.study ? ` <button type="button" class="fd-tr-study" data-line="${esc(l.id)}">${esc(w.study)}</button>` : "") +
      `</p></div></div>` +
      `<details class="fd-tr-ans"><summary>${esc(w.answer)}</summary><p class="fd-tr-why">${esc(l.why[lang])}</p></details>` +
      `</div>`
    );
  };
  const from = (node: TreeNode): string => {
    let cur = node;
    const run: string[] = [];
    let start = 0;
    while (cur.children.length === 1 && !cur.ends.length) {
      cur = cur.children[0]!;
      if (!run.length) start = cur.ply;
      run.push(move(cur) + name(cur));
    }
    let html = run.length ? `<p class="fd-tr-run"><span class="fd-tr-ply">${esc(fillN(w.ply, { n: start }))}〜</span>${run.join(" ")}</p>` : "";
    html += cur.ends.map(leaf).join("");
    if (cur.children.length > 1 || (cur.children.length && cur.ends.length)) {
      const branch = (c: TreeNode) => {
        const reply = c.children.length === 1 && c.children[0]!.mine ? `<span class="fd-tr-reply">→ ${move(c.children[0]!)}</span>` : "";
        const who = c.mine ? "" : `<span class="fd-tr-who">${esc(w.opp)}</span>`;
        return (
          `<li><details><summary><span class="fd-tr-ply">${esc(fillN(w.ply, { n: c.ply }))}</span>${who}${move(c)}${name(c)}${reply}` +
          `<span class="fd-tr-count">${esc(fillN(w.lines, { n: countLines(c) }))}</span></summary>${from(c)}</details></li>`
        );
      };
      html += `<ul class="fd-tr-branches">${cur.children.map(branch).join("")}</ul>`;
    }
    return html;
  };
  return from(root);
}

// 定跡セット（src/sets）の手順を、初手からの木にする。
// 同じ手で始まる手順は同じ枝にまとめ、相手の手で枝分かれする。振り飛車側の手は、どの局面でも 1 つに決まっていなければならない
// （手順が入れ替わって同じ局面になった場合も含む）。決まっていなければ checkLines が投げる（テストで止まる）
import { notation, type Side } from "./shogi";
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

/** 木を HTML にする。枝分かれのない手は 1 行に並べ、相手の手で分かれるところは開け閉めできる枝（details）にする。
 *  枝の先には練習のボタン（data-deck="{deckPrefix}{手順の ID}"）と理由を置く */
export function treeHtml(root: TreeNode, lang: Lang, words: { play: string; alts: string }, deckPrefix: string): string {
  const move = (n: TreeNode, num: boolean) =>
    `<span class="fd-tr-m${n.mine ? " mine" : ""}">${num ? `<span class="fd-tr-n">${n.ply}</span>` : ""}${esc(n.label!)}${n.alts ? esc(words.alts) : ""}</span>` +
    (n.name ? `<span class="fd-tr-name">${esc(n.name[lang])}</span>` : "");
  const leaf = (l: Line) =>
    `<div class="fd-tr-leaf"><button type="button" class="fd-tr-play" data-deck="${esc(deckPrefix + l.id)}"><span class="fd-deck-status"></span>` +
    `<span class="fd-tr-title">${esc(l.title[lang])}</span><span class="fd-tr-go">${esc(words.play)}</span></button>` +
    `<p class="fd-tr-why">${esc(l.why[lang])}</p></div>`;
  const from = (node: TreeNode): string => {
    let cur = node;
    const run: string[] = [];
    while (cur.children.length === 1 && !cur.ends.length) {
      cur = cur.children[0];
      run.push(move(cur, run.length === 0));
    }
    let html = run.length ? `<p class="fd-tr-run">${run.join(" ")}</p>` : "";
    html += cur.ends.map(leaf).join("");
    if (cur.children.length > 1 || (cur.children.length && cur.ends.length)) {
      html += `<ul class="fd-tr-branches">${cur.children.map((c) => `<li><details><summary>${move(c, true)}</summary>${from(c)}</details></li>`).join("")}</ul>`;
    }
    return html;
  };
  return from(root);
}

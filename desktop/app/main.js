// <furibisha-drill> を置き、「ShogiHome で開く」と「エンジンで読む」（自由に指す の評価値）をつなぐ
import "./furibisha-drill.js";

const lang = new URLSearchParams(location.search).get("lang");
const words = {
  ja: "ShogiHome で開く",
  en: "Open in ShogiHome",
  zh: "在 ShogiHome 中打开",
};
const l = lang in words ? lang : "ja";
document.documentElement.lang = l;

const el = document.createElement("furibisha-drill");
el.setAttribute("lang", l);
el.setAttribute("open-label", words[l]);
el.openPosition = (req) => {
  window.desktop.openInShogiHome(req).catch((e) => console.error(e));
};
el.evaluate = (kifu) => window.desktop.analyse(kifu);
document.body.append(el);

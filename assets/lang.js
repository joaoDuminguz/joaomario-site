/* A static page in two languages. The page is written in its own language (<html lang>); the other one comes
   from window.LANG_DICT, loaded before this file:
     { lang: "en", strings: { "source text": "translation" }, rx: [["^(\\d+) imagens$", "$1 images"]], blocks: { key: "html" } }
   Every text node, alt, title, aria-label, placeholder, the <title> and the meta description are swapped by exact
   text (trimmed); a line split by " · " is swapped part by part; <el data-i18n="key"> swaps its whole HTML.
   Anything inside [data-noi18n] is left alone. The choice: ?lang=xx, then the visitor's last pick, then the browser's
   language (anyone whose browser is neither of the two gets English). A [data-langtoggle] element becomes the switch.
   One file for duminguz.com.br (from the JoaoMario_Portfolio bench) and duminguz.art (js/lang.js): keep them equal. */
(function () {
  "use strict";
  const D = window.LANG_DICT; if (!D || !D.lang) return;
  const KEY = "site.lang", root = document.documentElement;
  const native = (root.getAttribute("lang") || "en").slice(0, 2).toLowerCase(), alt = D.lang;
  const S = D.strings || {}, B = D.blocks || {}, RX = (D.rx || []).map(([p, r]) => [new RegExp(p, "u"), r]);
  const store = { get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }, set(v) { try { localStorage.setItem(KEY, v); } catch (e) { } } };
  const ok = v => v === native || v === alt;
  const param = new URLSearchParams(location.search).get("lang");
  if (ok(param)) store.set(param);
  let lang = ok(store.get()) ? store.get() : (() => {
    const b = ((navigator.languages && navigator.languages[0]) || navigator.language || "").slice(0, 2).toLowerCase();
    return ok(b) ? b : (alt === "en" ? alt : native);
  })();

  const has = k => Object.prototype.hasOwnProperty.call(S, k);
  const edge = /^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{N}]*)$/u;
  function one(s) {
    if (has(s)) return S[s];
    for (const [re, r] of RX) if (re.test(s)) return s.replace(re, r);
    const m = s.match(edge);
    if (m && m[2] && m[2] !== s && has(m[2])) return m[1] + S[m[2]] + m[3];
    return null;
  }
  function tr(str) {
    const x = str.trim(); if (!x || !/\p{L}/u.test(x)) return str;
    let out = one(x);
    if (out == null && x.includes(" · ")) {  // "Telas do site · Cosmogene · 2022": the longest known run, then the rest
      const parts = x.split(" · "), res = []; let hit = false;
      for (let i = 0; i < parts.length;) {
        let j = parts.length, got = null;
        for (; j > i; j--) { got = one(parts.slice(i, j).join(" · ")); if (got != null) break; }
        if (got != null) { res.push(got); hit = true; i = j; } else { res.push(parts[i]); i++; }
      }
      if (hit) out = res.join(" · ");
    }
    return out == null ? str : str.replace(x, () => out);
  }

  const ATTRS = ["alt", "title", "aria-label", "placeholder", "content"];
  const T = new WeakMap(), A = new WeakMap(), BL = new WeakMap();
  const skip = el => !el || el.closest("script,style,noscript,code,[data-noi18n],[data-i18n]");
  function doText(n) {
    if (skip(n.parentElement)) return;
    const rec = T.get(n), cur = n.data, mine = rec && cur === rec[1];
    if (lang === native) { if (mine) n.data = rec[0]; return; }
    const src = mine ? rec[0] : cur, out = tr(src);
    if (out !== src) { T.set(n, [src, out]); if (cur !== out) n.data = out; }
  }
  function doEl(el) {
    if (el.closest("[data-noi18n]")) return;
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      if (a === "content" && !(el.tagName === "META" && /^(description|og:title|og:description|twitter:title|twitter:description)$/.test(el.getAttribute("name") || el.getAttribute("property") || ""))) continue;
      const v = el.getAttribute(a), m = A.get(el) || {}, rec = m[a], mine = rec && v === rec[1];
      if (lang === native) { if (mine) el.setAttribute(a, rec[0]); continue; }
      const src = mine ? rec[0] : v, out = tr(src);
      if (out !== src) { m[a] = [src, out]; A.set(el, m); if (v !== out) el.setAttribute(a, out); }
    }
    const key = el.getAttribute("data-i18n");
    if (key && B[key] != null) {
      const rec = BL.get(el), mine = rec && el.innerHTML === rec[1];
      if (lang === native) { if (mine) el.innerHTML = rec[0]; return; }
      if (!mine) { const src = el.innerHTML; el.innerHTML = B[key]; BL.set(el, [src, el.innerHTML]); }
    }
  }
  function walk(node) {
    if (node.nodeType === 3) return doText(node);
    if (node.nodeType !== 1 || node.closest("script,style")) return;
    doEl(node);
    const w = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doEl(n);
  }
  const mo = new MutationObserver(rs => {
    for (const r of rs) {
      if (r.type === "characterData") doText(r.target);
      else if (r.type === "attributes") doEl(r.target);
      else r.addedNodes.forEach(walk);
    }
    mo.takeRecords();
  });

  const NAMES = { pt: "PT", en: "EN" };
  const css = document.createElement("style");
  css.textContent = "[data-langtoggle]{display:inline-flex;gap:2px;align-items:center}"
    + "[data-langtoggle] button{font:inherit;font-size:12px;font-weight:600;letter-spacing:.08em;line-height:1;padding:6px 8px;"
    + "background:none;border:1px solid transparent;border-radius:6px;color:inherit;opacity:.55;cursor:pointer}"
    + "[data-langtoggle] button:hover{opacity:.85}[data-langtoggle] button[aria-pressed=true]{opacity:1;border-color:currentColor}";
  function paint(el) {
    el.setAttribute("data-noi18n", ""); el.setAttribute("role", "group");
    el.setAttribute("aria-label", lang === "pt" ? "Idioma" : "Language");
    el.innerHTML = [native, alt].sort((a, b) => (a === "pt" ? -1 : b === "pt" ? 1 : 0))
      .map(l => `<button type="button" data-setlang="${l}" lang="${l}" aria-pressed="${l === lang}">${NAMES[l] || l.toUpperCase()}</button>`).join("");
  }
  function apply() {
    root.setAttribute("lang", lang === "pt" ? "pt-BR" : lang);
    walk(root); mo.takeRecords();
    document.querySelectorAll("[data-langtoggle]").forEach(paint);
    window.dispatchEvent(new CustomEvent("langchange", { detail: lang }));
  }
  function set(l) { if (!ok(l) || l === lang) return; lang = l; store.set(l); apply(); }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-setlang]"); if (b) set(b.getAttribute("data-setlang")); });
  function start() {
    document.head.appendChild(css); apply();
    mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS, "data-i18n"] });
  }
  window.SiteLang = { set, get lang() { return lang; }, t: s => (lang === native ? s : tr(String(s))) };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();

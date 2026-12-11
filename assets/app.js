// The Player Library's page script (tools/library.mjs copies it into every library). No server, no network: it runs from the files.
// It does four things: sorts a table when a heading is clicked, filters a table or a list from its box, narrows by chip, and
// searches the whole library from the top box (the index is assets/search-index.js, written at build time).
(function () {
  "use strict";
  var root = document.body.getAttribute("data-root") || "";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // PHONE-LIB (2026-12-11, his words "Can u fix the published library to be phone friendly"): on a narrow screen the areas fold behind a Menu button
  // (the collapsed navigation bar of Bootstrap's navbar and Material's navigation drawer); the page's own row of pages scrolls sideways with its
  // current page brought into view. On a wide screen the button is not shown and nothing changes.
  var navt = $("header.top .navt");
  if (navt) navt.addEventListener("click", function () { var top = $("header.top"); var open = !top.classList.contains("open"); top.classList.toggle("open", open); navt.setAttribute("aria-expanded", open ? "true" : "false"); });
  var subOn = $("nav.subs a.on");
  if (subOn && window.matchMedia && window.matchMedia("(max-width:700px)").matches) { var sn = subOn.parentNode; sn.scrollLeft = Math.max(0, subOn.offsetLeft - (sn.clientWidth - subOn.offsetWidth) / 2); }

  // when it was built (assets/stamp.js), in his own clock
  if (window.LIB_STAMP && $("#built")) {
    try {
      var d = new Date(window.LIB_STAMP.built_at);
      $("#built").textContent = "built " + d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      $("#built").title = "save " + window.LIB_STAMP.save_version;
    } catch (e) { /* no stamp: nothing shown */ }
  }

  // ---- kept current (#1497, his words 2026-11-24: "doesnt stay up todate") ----
  // An open tab used to show the build it was opened on for as long as it stayed open, while the engine rebuilt the files under it. The
  // page now re-reads assets/stamp.js (a script tag, which a page opened from a file may load; fetch may not) every 20 s and when he comes
  // back to the tab. A newer build: a tab he is not looking at, or one he has just come back to, loads it at once; one he is reading shows
  // a bar with the button, so a filter he is typing is never thrown away.
  var mine = window.LIB_STAMP && window.LIB_STAMP.built_at;
  var bar = null, cameBack = false;
  function newer(st) {
    if (document.hidden || cameBack) { location.reload(); return; }
    if (!bar) {
      bar = document.createElement("div"); bar.id = "newer";
      bar.setAttribute("style", "position:fixed;left:0;right:0;top:0;z-index:30;padding:8px 14px;background:#3a2f0b;color:#f3d27a;border-bottom:1px solid #f3d27a;font-size:14px;text-align:center");
      document.body.appendChild(bar);
    }
    bar.innerHTML = "";
    bar.appendChild(document.createTextNode("The game has moved. A newer build of these pages is ready (the record at " + (st.when || "now") + "). "));
    var b = document.createElement("button"); b.textContent = "Load it"; b.addEventListener("click", function () { location.reload(); }); bar.appendChild(b);
  }
  function poll() {
    var s = document.createElement("script");
    s.src = root + "assets/stamp.js?t=" + Date.now();
    s.onload = function () { s.parentNode && s.parentNode.removeChild(s); var st = window.LIB_STAMP || {}; if (mine && st.built_at && st.built_at !== mine) newer(st); cameBack = false; };
    s.onerror = function () { s.parentNode && s.parentNode.removeChild(s); cameBack = false; };
    document.head.appendChild(s);
  }
  if (mine) {
    setInterval(poll, 20000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { cameBack = true; poll(); } });
  }

  // ---- sort ----
  $$("table.sortable").forEach(function (t) {
    $$("th[data-sort]", t).forEach(function (th) {
      th.addEventListener("click", function () {
        var i = Array.prototype.indexOf.call(th.parentNode.children, th);
        var numeric = th.getAttribute("data-sort") === "num";
        var dir = th.classList.contains("asc") ? -1 : 1;
        $$("th", t).forEach(function (x) { x.classList.remove("asc", "desc"); });
        th.classList.add(dir === 1 ? "asc" : "desc");
        var tb = t.tBodies[0];
        var rows = Array.prototype.slice.call(tb.rows);
        var key = function (r) {
          var c = r.cells[i]; if (!c) return numeric ? -Infinity : "";
          var v = c.hasAttribute("data-s") ? c.getAttribute("data-s") : c.textContent.trim();
          if (numeric) { var n = parseFloat(String(v).replace(/,/g, "")); return isNaN(n) ? -Infinity : n; }
          return v.toLowerCase();
        };
        rows.map(function (r) { return [key(r), r]; }).sort(function (a, b) { return (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0) * dir; }).forEach(function (p) { tb.appendChild(p[1]); });
      });
    });
  });

  // ---- the search box and the pills over a list (a table's rows, a grid of cards, a list of entries; one box drives both views) ----
  var state = {};
  function itemsOf(id) { var el = document.getElementById(id); if (!el) return []; return el.tagName === "TABLE" ? Array.prototype.slice.call(el.tBodies[0].rows) : $$("[data-item]", el); }
  function apply(key) {
    var s = state[key] || {}, words = (s.q || "").toLowerCase().split(/\s+/).filter(Boolean), tag = s.tag || "";
    key.split(" ").forEach(function (id, n) {
      var items = itemsOf(id), shown = 0;
      items.forEach(function (r) {
        if (r._t === undefined) r._t = r.textContent.toLowerCase();
        var ok = words.every(function (w) { return r._t.indexOf(w) >= 0; });
        if (ok && tag) ok = ("|" + (r.getAttribute("data-tags") || "") + "|").indexOf("|" + tag + "|") >= 0;
        r.hidden = !ok; if (ok) shown++;
      });
      if (n === 0) { var out = $('[data-shown="' + id + '"]'); if (out) out.textContent = shown + " of " + items.length; }
    });
  }
  $$("input.filter").forEach(function (inp) {
    var key = inp.getAttribute("data-for");
    inp.addEventListener("input", function () { (state[key] = state[key] || {}).q = inp.value; apply(key); });
  });
  $$(".chips[data-for]").forEach(function (bar) {
    var key = bar.getAttribute("data-for");
    $$("button[data-tag]", bar).forEach(function (b) {
      b.addEventListener("click", function () {
        $$("button[data-tag]", bar).forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
        (state[key] = state[key] || {}).tag = b.getAttribute("data-tag"); apply(key);
      });
    });
  });
  // ---- Grid / Table (remembered for each list) ----
  $$(".vsw").forEach(function (sw) {
    var id = sw.getAttribute("data-views"), box = $('.views[data-key="' + id + '"]'); if (!box) return;
    var set = function (v) { box.setAttribute("data-view", v); $$("button", sw).forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-setview") === v); }); };
    try { var saved = localStorage.getItem("libview:" + id); if (saved === "grid" || saved === "table") set(saved); } catch (e) { /* no storage: the page's own choice stands */ }
    $$("button", sw).forEach(function (b) { b.addEventListener("click", function () { var v = b.getAttribute("data-setview"); set(v); try { localStorage.setItem("libview:" + id, v); } catch (e) { /* not kept */ } }); });
  });
  // the tab the reader is on is brought into view when the row of tabs is wider than the window
  $$("nav.tabs a.on, nav.subs a.on").forEach(function (a) { try { a.scrollIntoView({ block: "nearest", inline: "center" }); } catch (e) { /* older browser */ } });
  $$("[data-openall]").forEach(function (b) {
    b.addEventListener("click", function () { var on = b.getAttribute("data-on") !== "1"; $$("details", document.getElementById(b.getAttribute("data-openall"))).forEach(function (d) { d.open = on; }); b.setAttribute("data-on", on ? "1" : "0"); b.textContent = on ? "Close all" : "Open all"; });
  });
  // a link to an entry inside a closed list opens it
  function openHash() { if (!location.hash) return; var el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el && el.tagName === "DETAILS") { el.open = true; el.scrollIntoView(); } }
  window.addEventListener("hashchange", openHash); openHash();

  // ---- the search over the whole library ----
  var q = $("#q"), qr = $("#qr"), idx = window.LIB_INDEX || [], sel = -1;
  function render(list) {
    if (!q.value.trim()) { qr.hidden = true; return; }
    qr.hidden = false; sel = -1;
    qr.innerHTML = list.length ? list.map(function (e) { return '<a href="' + root + e[2] + '"><b></b><span></span></a>'; }).join("") : '<div class="none">Nothing in the library by that name.</div>';
    $$("a", qr).forEach(function (a, i) { a.firstChild.textContent = list[i][0]; a.lastChild.textContent = list[i][1]; });
  }
  function search() {
    var words = q.value.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) { render([]); return; }
    var hits = [];
    for (var i = 0; i < idx.length && hits.length < 400; i++) {
      var e = idx[i], t = e[0].toLowerCase(), x = (e[3] || "").toLowerCase();
      var all = words.every(function (w) { return t.indexOf(w) >= 0 || x.indexOf(w) >= 0; });
      if (!all) continue;
      // a name that is the words, then a name holding them, then a mention; within each, people and powers before clocks and rumours
      var inTitle = words.every(function (w) { return t.indexOf(w) >= 0; });
      var k = e[1] || "", kw = /^(Person|Companion|Her )/.test(k) ? 0 : /^(Power|Place|Item|Region|Ship|Sector|House\b(?! rule)|Realm)/.test(k) ? 0.2 : /Feat|Skill|class|Species|Rules|House rule|Guide|Equipment|Starship|Force|Lightsaber|Reference/i.test(k) ? 0.3 : 0.6;
      var score = (t === words.join(" ") ? 0 : inTitle ? 1 : 3) + kw;
      hits.push([score, e]);
    }
    hits.sort(function (a, b) { return a[0] - b[0] || a[1][0].length - b[1][0].length; });
    render(hits.slice(0, 40).map(function (h) { return h[1]; }));
  }
  if (q) {
    q.addEventListener("input", search);
    q.addEventListener("keydown", function (ev) {
      var as = $$("a", qr);
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); if (!as.length) return; sel = (sel + (ev.key === "ArrowDown" ? 1 : -1) + as.length) % as.length; as.forEach(function (a, i) { a.classList.toggle("sel", i === sel); }); as[sel].scrollIntoView({ block: "nearest" }); }
      else if (ev.key === "Enter") { var a = as[sel >= 0 ? sel : 0]; if (a) location.href = a.href; }
      else if (ev.key === "Escape") { q.value = ""; render([]); q.blur(); }
    });
    document.addEventListener("keydown", function (ev) { if (ev.key === "/" && document.activeElement.tagName !== "INPUT") { ev.preventDefault(); q.focus(); } });
    document.addEventListener("click", function (ev) { if (!ev.target.closest(".search")) qr.hidden = true; });
  }
})();

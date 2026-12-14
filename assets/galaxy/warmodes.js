/* tools/library/assets/galaxy/warmodes.js - ROW LIB-WAR: THE WAR'S MAP MODES on his galaxy map (window.GM from atlas.js, the data window.GMAP.war from
   tools/library/warmap.mjs). One mode at a time, as Hearts of Iron IV's map modes (Paradox, HOI4 "Map modes": one map, the player picks what it is coloured
   by - supply, theaters, naval, intelligence); each mode has its key and its count, and says "none now" with why when it is empty. Every mark opens its WHY
   CHAIN in the map's own panel. The frames of the force marks are the map's own (NATO APP-6 affiliation: friend blue, hostile red, neutral green, unknown
   yellow) where a power's relation is known; her side magenta as on the rest of the map. Phone: the mode strip scrolls sideways under the top bar (the
   PHONE-LIB rule: 44 px targets, nothing past the width). */
(function () {
  "use strict";
  const G = window.GM, D = window.GMAP, W = D && D.war;
  if (!G || !G.map || !W || W.error) { if (W && W.error) console.warn(W.error); return; }
  const map = G.map, esc = G.esc, ll = G.ll, her = D.view === "her", Y = W.layers;
  const css = document.createElement("style");
  css.textContent = `
#wm-bar{position:absolute;z-index:1001;left:8px;right:8px;top:62px;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 0;pointer-events:none}
#wm-bar::-webkit-scrollbar{display:none}
#wm-bar button{pointer-events:auto;flex:0 0 auto;min-height:44px;padding:0 12px;border-radius:22px;border:1px solid #334155;background:rgba(9,13,24,.88);color:#e2e8f0;font:600 14px/1.1 var(--font,system-ui);white-space:nowrap;cursor:pointer}
#wm-bar button b{display:inline-block;min-width:18px;margin-left:6px;padding:1px 6px;border-radius:9px;background:#1e293b;color:#fde68a;font-size:12px}
#wm-bar button.z b{color:#94a3b8}
#wm-bar button.on{background:#831843;border-color:#ff4f9a;color:#fff}
#wm-bar .wm-t{pointer-events:auto;flex:0 0 auto;align-self:center;color:#f9a8d4;font:700 12px/1 var(--font,system-ui);letter-spacing:.08em;text-shadow:0 0 3px #000;padding:0 2px}
#wm-key{position:absolute;z-index:1001;left:8px;bottom:34px;max-width:min(420px,calc(100% - 16px));max-height:42vh;overflow:auto;background:rgba(9,13,24,.92);border:1px solid #334155;border-radius:8px;color:#e2e8f0;font:13px/1.35 var(--font,system-ui);padding:8px 10px}
#wm-key h4{margin:0 0 4px;font-size:14px;color:#fff}#wm-key .wm-n{color:#fde68a}#wm-key .wm-none{color:#fca5a5}#wm-key .wm-src{color:#94a3b8;font-size:11px;margin-top:4px}
#wm-key .wm-row{display:flex;align-items:center;gap:8px;margin:2px 0}#wm-key .wm-truth{color:#fbbf24;font-weight:700}
#wm-key button.wm-x{float:right;min-width:32px;min-height:32px;border:0;background:none;color:#94a3b8;font-size:18px;cursor:pointer}
.wm-mk{display:flex;align-items:center;gap:3px;white-space:nowrap;font:700 11px/1 var(--font,system-ui);color:#fff;text-shadow:0 0 3px #000,0 0 2px #000}
.wm-mk b{background:rgba(2,6,23,.85);border:1px solid currentColor;border-radius:8px;padding:1px 5px;color:#fff}
.wm-mk.dim{opacity:.75}.wm-mk .age{color:#fbbf24;font-weight:600}
body.wm-on .gm-k-fleet,body.wm-on .gm-k-garrison,body.wm-on .gm-front{display:none}
ol.wm-chain{margin:6px 0 0 18px;padding:0}ol.wm-chain li{margin:3px 0}
@media (min-width:1000px){#wm-bar{left:340px;right:120px}}
@media (min-width:761px){body.oog #wm-bar{top:92px}}
@media (max-width:700px){#wm-bar{top:58px}#wm-key{bottom:30px;max-height:34vh;font-size:13px}}`;
  document.head.appendChild(css);

  const AFF = { friend: "#60a5fa", hostile: "#f87171", neutral: "#4ade80", unknown: "#facc15", her: "#ff4f9a" };
  const colOf = (h, mine) => (mine ? AFF.her : D.holders[h] ? D.holders[h].colour : "#cbd5e1");
  const KEYS = Object.keys(Y);
  const NAME = Object.fromEntries((W.modes || []).map((m) => [m.k, m.n]));
  const grp = L.layerGroup(), mgrp = L.layerGroup();   // shapes (squares, lines) and the marks, apart: the marks are re-clustered at each zoom
  const svgR = G.R.over;
  const sqRect = (s) => { const m = /^([A-Z])-?(\d{1,2})$/.exec(String(s)); if (!m) return null; const x = m[1].charCodeAt(0) - 67, y = +m[2]; return L.latLngBounds(ll(x, y), ll(x + 1, y + 1)); };
  const stack = new Map(); const off = (x, y) => { const k = `${x.toFixed(2)},${y.toFixed(2)}`; const n = stack.get(k) || 0; stack.set(k, n + 1); return n; };
  const chainHtml = (kind, it) => `<div class="kind">${esc(kind)}${W.truth ? ' <span style="color:#fbbf24">(the truth: out of game)</span>' : ""}</div><h2>${esc(it.n || "")}</h2>${it.p ? `<p class="dim">${esc(it.p)}${it.sq ? ` &middot; ${esc(it.sq)}` : ""}</p>` : ""}<h4>Why chain</h4><ol class="wm-chain">${(it.chain || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol><p class="dim">As of ${esc(W.as_of)}.${Y[cur] && Y[cur].src ? ` From ${esc(Y[cur].src)}.` : ""}</p>`;
  // ONE BADGE A SQUARE (the marker clustering of the official interactive maps and of Leaflet.markercluster; HOI4 stacks a province's units under one
  // counter): marks sharing a place are queued and drawn as one badge carrying their number; its panel lists each, and each opens its own why chain
  let Q = [];
  const mark = (x, y, html, tip, kind, it, z = 600) => { if (x == null || y == null) return null; Q.push({ x, y, html, tip, kind, it, z }); return true; };
  const listHtml = (g) => `<div class="kind">${g.length} here${W.truth ? ' <span style="color:#fbbf24">(the truth: out of game)</span>' : ""}</div><h2>${esc([...new Set(g.map((m) => m.it.sq).filter(Boolean))].slice(0, 6).join(", "))}</h2><p class="dim">Click one for its why chain.</p><ul>${g.map((m, i) => `<li><span class="go" data-wm="${i}">${esc(m.it.n || m.kind)}</span> <span class="dim">${esc(m.it.p || "")}${m.it.k ? ` &middot; ${Number(m.it.k).toLocaleString()} ships` : m.it.men ? ` &middot; ${Number(m.it.men).toLocaleString()} men` : ""}</span></li>`).join("")}</ul>`;
  // the groups are made in SCREEN space at the zoom shown (Leaflet.markercluster's greedy grid-free clustering, as atlas.js renderFleets): marks closer
  // than 34 px are one badge; past zoom 3.5 only marks on one place share a badge
  let lastQ = [];
  const flush = (keep) => {
    if (!keep) lastQ = Q; mgrp.clearLayers();
    const zz = map.getZoom(), RPX = zz >= 3.5 ? 0.5 : 34;
    const pts = lastQ.map((m) => ({ m, p: map.latLngToLayerPoint(ll(m.x, m.y)) }));
    const ord = pts.map((x, i) => i).sort((a, b) => (pts[b].m.z - pts[a].m.z) || ((Number(pts[b].m.it.k) || 0) - (Number(pts[a].m.it.k) || 0)));
    const used = new Uint8Array(pts.length), groups = [];
    for (const i of ord) { if (used[i]) continue; used[i] = 1; const g = [pts[i].m]; for (const j of ord) if (!used[j] && Math.hypot(pts[j].p.x - pts[i].p.x, pts[j].p.y - pts[i].p.y) < RPX) { used[j] = 1; g.push(pts[j].m); } groups.push(g); }
    for (const g of groups) {
      if (g.length === 1) { const m = g[0]; drawMark(m.x, m.y, m.html, m.tip, m.kind, m.it, m.z); continue; }
      const sumK = g.reduce((a, m) => a + (Number(m.it.k) || Number(m.it.men) || 0), 0), z = Math.max(...g.map((m) => m.z));
      const head = g[0].html.replace(/<b>[sS]*$/, "");
      const gx = g.reduce((a, m) => a + m.x, 0) / g.length, gy = g.reduce((a, m) => a + m.y, 0) / g.length, sqs = [...new Set(g.map((m) => m.it.sq).filter(Boolean))];
      const mm = L.marker(ll(gx, gy), { pane: "icons", zIndexOffset: z, keyboard: false, riseOnHover: true, icon: L.divIcon({ html: `<div class="wm-mk">${head}<b>${g.length}${sumK ? ` &middot; ${sumK >= 10000 ? Math.round(sumK / 1000) + "k" : sumK.toLocaleString()}` : ""}</b></div>`, className: "gm-ico wm-ico wm-grp", iconSize: [28, 20], iconAnchor: [10, 10] }) });
      mm.bindTooltip(`<b>${g.length} here</b> (${esc(sqs.slice(0, 4).join(", "))}${sqs.length > 4 ? " ..." : ""})<br>${g.slice(0, 6).map((m) => esc(m.it.n || m.kind)).join("<br>")}${g.length > 6 ? `<br>and ${g.length - 6} more` : ""}<br><span style="color:#94a3b8">click for the list</span>`, { className: "gm-tip", direction: "top", offset: [0, -10], opacity: 1 });
      mm.on("click", () => { G.open(listHtml(g)); document.querySelectorAll("#gm-panel-body [data-wm]").forEach((a) => (a.onclick = () => { const m = g[+a.dataset.wm]; G.open(chainHtml(m.kind, m.it)); })); });
      mm._wmGroup = g; mm.addTo(mgrp);
    }
    Q = [];
  };
  const drawMark = (x, y, html, tip, kind, it, z = 600) => {
    const n = 0;
    const m = L.marker(ll(x, y), { pane: "icons", zIndexOffset: z, keyboard: false, riseOnHover: true, icon: L.divIcon({ html: `<div class="wm-mk" style="transform:translate(${n * 10}px,${n * 14}px)">${html}</div>`, className: "gm-ico wm-ico", iconSize: [28, 20], iconAnchor: [10, 10] }) });
    if (tip) m.bindTooltip(tip, { className: "gm-tip", direction: "top", offset: [0, -10], opacity: 1 });
    m.on("click", () => G.open(chainHtml(kind, it))); m.addTo(mgrp); return m;
  };
  const rect = (s, o, kind, it) => { const b = sqRect(s); if (!b) return null; const r = L.rectangle(b, Object.assign({ renderer: svgR, weight: 1 }, o)); if (it) r.on("click", () => G.open(chainHtml(kind, it))); r.addTo(grp); return r; };
  const line = (a, b, o) => L.polyline([ll(a[0], a[1]), ll(b[0], b[1])], Object.assign({ renderer: svgR, interactive: false }, o)).addTo(grp);
  const sqC = (s) => { const b = sqRect(s); return b ? [b.getCenter().lng, b.getCenter().lat] : null; };
  const glyph = { ship: (c) => `<svg width="18" height="16" viewBox="-9 -8 18 16"><rect x="-8.5" y="-7" width="17" height="14" rx="2" fill="rgba(2,6,23,.85)" stroke="${c}" stroke-width="1.6"/><path d="M-5 4L0-4 5 4 0 2Z" fill="${c}"/></svg>`,
    troop: (c) => `<svg width="18" height="16" viewBox="-9 -8 18 16"><rect x="-8.5" y="-7" width="17" height="14" fill="rgba(2,6,23,.85)" stroke="${c}" stroke-width="1.6"/><path d="M-8 -6L8 6M-8 6L8-6" stroke="${c}" stroke-width="1.3"/></svg>`,
    yard: (c) => `<svg width="18" height="18" viewBox="-9 -9 18 18"><circle r="7.5" fill="rgba(2,6,23,.85)" stroke="${c}" stroke-width="2"/><path d="M-4 3h8M0 3v-7M-3-2h6" stroke="${c}" stroke-width="1.6"/></svg>`,
    block: (c, t) => `<svg width="18" height="18" viewBox="-9 -9 18 18"><path d="M-3.7-8.5h7.4l5 5v7.4l-5 5h-7.4l-5-5v-7.4z" fill="rgba(2,6,23,.9)" stroke="${c}" stroke-width="1.8"/><text y="3.8" text-anchor="middle" font-size="10" font-weight="700" fill="${c}">${t}</text></svg>`,
    sup: (ok) => `<svg width="18" height="18" viewBox="-9 -9 18 18"><circle r="7" fill="${ok ? "rgba(34,197,94,.25)" : "rgba(239,68,68,.3)"}" stroke="${ok ? "#4ade80" : "#f87171"}" stroke-width="2"${ok ? "" : ' stroke-dasharray="3 2"'}/>${ok ? '<path d="M-3.5 0l2.5 2.5 4.5-5" stroke="#4ade80" stroke-width="1.8" fill="none"/>' : '<path d="M-3-3l6 6M3-3l-6 6" stroke="#f87171" stroke-width="1.8"/>'}</svg>`,
    depot: () => `<svg width="14" height="14" viewBox="-7 -7 14 14"><rect x="-5.5" y="-5.5" width="11" height="11" fill="rgba(2,6,23,.85)" stroke="#a3e635" stroke-width="1.5"/><path d="M-3 0h6M0-3v6" stroke="#a3e635" stroke-width="1.5"/></svg>`,
    eye: (c) => `<svg width="20" height="14" viewBox="-10 -7 20 14"><path d="M-9 0Q0-9 9 0Q0 9-9 0Z" fill="rgba(2,6,23,.85)" stroke="${c}" stroke-width="1.6"/><circle r="2.6" fill="${c}"/></svg>`,
    hq: (c) => `<svg width="20" height="20" viewBox="-10 -10 20 20"><path d="M0-8.5l2.5 5.5 6 .6-4.5 4 1.4 6L0 4.6-5.4 7.6-4 1.6-8.5-2.4l6-.6z" fill="${c}" stroke="#000" stroke-width=".8"/></svg>` };
  const keyRow = (svg, words) => `<div class="wm-row">${svg}<span>${words}</span></div>`;
  const DRAW = {
    theaters() {
      for (const t of Y.theaters.items) {
        const c = colOf(t.h, t.mine);
        for (const s of t.sq) rect(s, { color: t.main ? "#fde047" : c, weight: t.main ? 2.5 : 1.2, dashArray: t.main ? "6 4" : null, fillColor: c, fillOpacity: 0.32 }, "Theater", t);
        for (const f of t.fronts) for (const s of f.sq) { rect(s, { color: "#ef4444", weight: 2, dashArray: "3 3", fillColor: "#ef4444", fillOpacity: 0.18 }, "Front", { n: `Front: ${t.n} against ${f.p}`, p: f.p, sq: s, chain: t.chain }); if (t.hq) { const e = sqC(s); if (e) line(t.hq, e, { color: "#f87171", weight: 1.6, dashArray: "5 4", opacity: 0.9 }); } }
        if (t.hq) mark(t.hq[0], t.hq[1], `${glyph.hq(t.main ? "#fde047" : c)}<b>${esc(t.n.replace(/^the\s+/i, ""))}${t.cmd ? ` &middot; ${esc(t.cmd)}` : ""}</b>`, `<b>${esc(t.n)}</b><br>${esc(t.p)} &middot; ${esc(t.posture)}${t.main ? " (main effort)" : ""}<br>commander: ${esc(t.cmd || "none yet")}`, "Theater", t, 700);
      }
      return keyRow(`<svg width="22" height="14"><rect x="1" y="1" width="20" height="12" fill="#ff4f9a" fill-opacity=".32" stroke="#ff4f9a"/></svg>`, "a theater's squares, in its power's colour (hers magenta)")
        + keyRow(`<svg width="22" height="14"><rect x="1" y="1" width="20" height="12" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="5 3"/></svg>`, "the main effort (a theater that attacks)")
        + keyRow(glyph.hq("#fde047"), "its headquarters, with its commander")
        + keyRow(`<svg width="22" height="14"><rect x="1" y="1" width="20" height="12" fill="#ef4444" fill-opacity=".18" stroke="#ef4444" stroke-dasharray="3 3"/></svg>`, "a front: the enemy squares it faces (red line from its HQ)")
        + (Y.theaters.hidden ? `<div class="dim">${Y.theaters.hidden} theaters of other powers: out of game only</div>` : "");
    },
    fleets() {
      for (const f of Y.fleets.items) {
        const c = f.seen ? AFF.hostile : colOf(f.h, f.mine);
        if (f.go && f.go.from) { const a = sqC(f.go.from); if (a) line(a, [f.x, f.y], { color: c, weight: 2, dashArray: "6 5", opacity: 0.85 }); }
        mark(f.x, f.y, `${glyph.ship(c)}<b>${f.go ? "&rarr;" : ""}${(f.k || 0).toLocaleString()}</b>${f.seen ? `<span class="age">${f.seen.days}d</span>` : ""}`, `<b>${esc(f.n)}</b><br>${esc(f.p)} &middot; ${(f.k || 0).toLocaleString()} ships${f.job ? `, ${esc(f.job)}` : ""}${f.go ? `<br>arrives ${esc(f.go.to)} in ${f.go.days} days` : ""}`, f.seen ? "A force her picture holds" : f.kind === "task_force" ? "Task force" : "Formation", f, f.mine ? 800 : 600);
      }
      return keyRow(glyph.ship(AFF.her), `a fleet of her side (the number: its ships) - ${Y.fleets.mine}`) + keyRow(glyph.ship("#94a3b8"), "another power's fleet, in its colour" + (her ? "" : " (out of game: every power's)")) + (her ? keyRow(glyph.ship(AFF.hostile) + '<span class="age">5d</span>', "an enemy force her picture holds, and how old her word of it is") : "") + keyRow(`<svg width="22" height="10"><line x1="1" y1="5" x2="21" y2="5" stroke="#ff4f9a" stroke-width="2" stroke-dasharray="6 5"/></svg>`, "its walk: from where it left to where it lands (&rarr;)");
    },
    troops() { for (const t of Y.troops.items) mark(t.x, t.y, `${glyph.troop(t.short > 0 ? "#f87171" : colOf(t.h, t.mine))}<b>${(t.men || 0).toLocaleString()}</b>`, `<b>${esc(t.n)}</b><br>${t.garrison ? "garrison" : `aboard ${esc(t.aboard)}`}`, t.garrison ? "Garrison" : "Troops aboard", t);
      return keyRow(glyph.troop(AFF.her), `men aboard a carrier or in garrison (the number: the men) - ${Y.troops.aboard} aboard, ${Y.troops.garrisons} garrisons, ${(Y.troops.men || 0).toLocaleString()} men`) + keyRow(glyph.troop("#f87171"), "a garrison short of the men asked"); },
    yards() { for (const y of Y.yards.items) { const c = y.stalled ? "#f87171" : y.slow ? "#fbbf24" : "#4ade80"; mark(y.x, y.y, `${glyph.yard(c)}${y.stock ? `<b>${esc(String(y.stock.said || "").split(" (")[0])}</b>` : y.slips ? `<b>${y.slips} slips</b>` : ""}`, `<b>${esc(y.n)}</b><br>${esc(y.p)} &middot; ${y.rate ?? "-"} hulls a year`, "Yard", y); }
      return keyRow(glyph.yard("#4ade80"), "a yard working (its durasteel on hand, or its slips building)") + keyRow(glyph.yard("#fbbf24"), "a yard slowed (an input cut)") + keyRow(glyph.yard("#f87171"), `a yard stalled - ${Y.yards.stalled}`); },
    blockades() {
      for (const b of Y.blockades.items) mark(b.x, b.y, `${glyph.block(b.kind === "raid" ? "#fb923c" : "#f87171", b.kind === "raid" ? "R" : "B")}<b>${b.k != null ? b.k : ""}</b>`, `<b>${esc(b.n)}</b><br>${b.losers.map((l) => `${esc(l.p)} loses ${l.pct}%`).join("<br>") || "no trade lost"}`, b.kind === "raid" ? "Raiders" : "Blockade", b, 700);
      for (const c of Y.blockades.cuts) mark(c.x, c.y, `<svg width="16" height="16" viewBox="-8 -8 16 16"><path d="M-6-6l12 12M6-6l-12 12" stroke="#ef4444" stroke-width="3"/></svg><b>${esc(c.lane)}</b>`, `<b>Held cut: ${esc(c.lane)}</b><br>by ${esc(c.by)}`, "Held cut", { n: c.lane, p: c.by, sq: c.sq, chain: c.chain }, 650);
      return keyRow(glyph.block("#f87171", "B"), "a blockade (the number: its ships)") + keyRow(glyph.block("#fb923c", "R"), "raiders on the lanes") + keyRow(`<svg width="16" height="16" viewBox="-8 -8 16 16"><path d="M-6-6l12 12M6-6l-12 12" stroke="#ef4444" stroke-width="3"/></svg>`, `a lane held cut - ${Y.blockades.cuts.length}`)
        + (Y.blockades.trade.length ? `<div style="margin-top:4px"><b>Trade lost this month</b>${Y.blockades.trade.slice(0, 8).map((t) => `<div>${esc(t.p)}: <span class="wm-n">${t.pct}%</span> of its income${t.by.length ? ` <span class="dim">to ${[...new Set(t.by.map((b) => b.p))].slice(0, 3).map(esc).join(", ")}</span>` : ""}</div>`).join("")}</div>` : "");
    },
    supply() { for (const p of Y.supply.points) mark(p.x, p.y, glyph.depot(), `<b>${esc(p.n)}</b>`, "Supply point", { n: p.n, p: p.p, sq: p.sq, chain: [`Supply point: ${p.n}`, `Of: ${p.p}`] }, 400);
      for (const s of Y.supply.items) mark(s.x, s.y, `${glyph.sup(s.ok)}<b>${s.ok ? "" : s.days_left != null ? `${s.days_left}d left` : "CUT"}</b>`, `<b>${esc(s.n)}</b><br>${s.ok ? "supply traced" : "supply CUT"}${s.hours != null ? ` (${s.hours} h of ${s.limit ?? "-"})` : ""}`, "Supply", s, 700);
      return keyRow(glyph.sup(true), "a force in supply (traced to a supply point)") + keyRow(glyph.sup(false), `a force cut off (the days left before it is recalled) - ${Y.supply.cut}`) + keyRow(glyph.depot(), "a supply point: a yard, a depot, a lair") + (Y.supply.rule ? `<div class="dim">the stay: ${Y.supply.rule.stay_days} days out of supply, then recalled; ${Y.supply.rule.penalty} on its clashes</div>` : ""); },
    spy() { for (const o of Y.spy.items) mark(o.x, o.y, `${glyph.eye(o.hunt ? "#fb923c" : colOf(o.h, true))}<b>${o.lands != null ? `${o.lands}d` : ""}</b>`, `<b>${esc(o.n)}</b><br>${esc(o.kind)}`, o.hunt ? "Hunt" : "Operation", o);
      const unplaced = Y.spy.n - Y.spy.placed; return keyRow(glyph.eye(AFF.her), "an operation, at its target (the number: days until it lands)") + keyRow(glyph.eye("#fb923c"), `a hunt - ${Y.spy.hunts}`) + (unplaced ? `<div class="dim">${unplaced} with no place on the record (on the Spy board page)</div>` : ""); },
    fog() {
      for (const e of Y.fog.eyes) rect(e.sq, { color: "#22d3ee", weight: 1, fillColor: "#22d3ee", fillOpacity: 0.1, interactive: false });
      for (const f of Y.fog.items) { if (f.truth) line([f.x, f.y], [f.truth.x, f.truth.y], { color: "#fbbf24", weight: 1.8, dashArray: "2 4" }); mark(f.x, f.y, `${glyph.ship(AFF.hostile)}<span class="age">${f.days}d${f.stale ? " stale" : ""}</span>`, `<b>${esc(f.n)}</b><br>${esc(f.p)} &middot; as of ${f.days} days ago`, "Her known picture", f); }
      return keyRow(`<svg width="22" height="14"><rect x="1" y="1" width="20" height="12" fill="#22d3ee" fill-opacity=".1" stroke="#22d3ee"/></svg>`, "her eyes: a square her sensors, dossier or agents cover now") + keyRow(glyph.ship(AFF.hostile) + '<span class="age">3d</span>', "an enemy force she knows of, and how old her word of it is") + (Y.fog.unseen ? `<div>${Y.fog.unseen} forces of other powers are not seen by her${her ? "" : " (out of game count)"}</div>` : "") + (W.truth ? keyRow(`<svg width="22" height="10"><line x1="1" y1="5" x2="21" y2="5" stroke="#fbbf24" stroke-width="2" stroke-dasharray="2 4"/></svg>`, "out of game: where it truly stands now") : "");
    },
  };
  const KEY = `wm-mode-${D.view}-${D.game}`;
  const qm = /[?&]mode=([a-z]+)/.exec(location.search);
  let cur = qm && Y[qm[1]] ? qm[1] : (() => { try { const v = localStorage.getItem(KEY); return v && Y[v] ? v : null; } catch (e) { return null; } })();
  const bar = document.createElement("div"); bar.id = "wm-bar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "War map modes");
  bar.innerHTML = `<span class="wm-t">WAR</span>` + KEYS.map((k) => `<button data-m="${k}" class="${Y[k].n ? "" : "z"}" aria-pressed="false">${esc(NAME[k] || k)}<b>${Y[k].n}</b></button>`).join("");
  document.body.appendChild(bar);
  const key = document.createElement("aside"); key.id = "wm-key"; key.hidden = true; document.body.appendChild(key);
  let terr0 = null;
  const set = (k) => {
    cur = k === cur ? null : k || null; grp.clearLayers(); mgrp.clearLayers(); Q = []; lastQ = []; stack.clear();
    bar.querySelectorAll("button").forEach((b) => { const on = b.dataset.m === cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    document.body.classList.toggle("wm-on", !!cur);
    try { cur ? localStorage.setItem(KEY, cur) : localStorage.removeItem(KEY); } catch (e) { /* private */ }
    if (cur && terr0 === null) { terr0 = G.ST.terr; G.ST.terr = Math.min(G.ST.terr, 0.12); G.restyle && G.restyle(); }
    if (!cur && terr0 !== null) { G.ST.terr = terr0; terr0 = null; G.restyle && G.restyle(); }
    if (!cur) { key.hidden = true; if (map.hasLayer(grp)) map.removeLayer(grp); if (map.hasLayer(mgrp)) map.removeLayer(mgrp); window.GM.warMode = null; return; }
    const y = Y[cur]; const keyHtml = DRAW[cur](); flush();
    if (!map.hasLayer(grp)) grp.addTo(map); if (!map.hasLayer(mgrp)) mgrp.addTo(map);
    key.innerHTML = `<button class="wm-x" aria-label="Close the key">&times;</button><h4>${esc(NAME[cur])} <span class="wm-n">${y.n}</span></h4>${W.truth ? '<div class="wm-truth">OUT OF GAME: the truth, not her picture</div>' : '<div class="dim">as she knows it</div>'}${y.why ? `<div class="wm-none"><b>None now.</b> ${esc(y.why)}</div>` : ""}${keyHtml}<div class="wm-src">As of ${esc(W.as_of)}.${y.src ? ` Read from ${esc(y.src)}.` : ""} Click a mark for its why chain.</div>`;
    key.hidden = false; key.querySelector(".wm-x").onclick = () => set(cur);
    let marks = 0; mgrp.eachLayer((l) => { marks += l._wmGroup ? l._wmGroup.length : l.getLatLng ? 1 : 0; });
    window.GM.warMode = { mode: cur, count: y.n, marks, badges: mgrp.getLayers().length };
  };
  bar.querySelectorAll("button").forEach((b) => (b.onclick = () => set(b.dataset.m)));
  map.on("zoomend", () => { if (cur && lastQ.length) { flush(true); if (window.GM.warMode) window.GM.warMode.badges = mgrp.getLayers().length; } });
  window.GM.warChain = (mode, i) => { const it = Y[mode] && Y[mode].items[i]; if (!it) return null; G.open(chainHtml(NAME[mode] || mode, it)); return it.chain; };   // the browser check opens one chain
  window.GM.setWarMode = (k) => { if (k !== cur) set(k); return window.GM.warMode; };
  if (cur) { const k = cur; cur = null; set(k); }
})();

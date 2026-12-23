/* ARE MY POKÉMON GOOD? — Field Bureau of Team Inspection (v2) */
"use strict";

// ---------------------------------------------------------------- type chart
// CHART[attacking][defending] = multiplier (missing = 1)
const TYPES = ["normal","fire","water","electric","grass","ice","fighting","poison",
  "ground","flying","psychic","bug","rock","ghost","dragon","dark","steel","fairy"];

const CHART = {
  normal:   { rock:.5, steel:.5, ghost:0 },
  fire:     { grass:2, ice:2, bug:2, steel:2, fire:.5, water:.5, rock:.5, dragon:.5 },
  water:    { fire:2, ground:2, rock:2, water:.5, grass:.5, dragon:.5 },
  electric: { water:2, flying:2, electric:.5, grass:.5, dragon:.5, ground:0 },
  grass:    { water:2, ground:2, rock:2, fire:.5, grass:.5, poison:.5, flying:.5, bug:.5, dragon:.5, steel:.5 },
  ice:      { grass:2, ground:2, flying:2, dragon:2, fire:.5, water:.5, ice:.5, steel:.5 },
  fighting: { normal:2, ice:2, rock:2, dark:2, steel:2, poison:.5, flying:.5, psychic:.5, bug:.5, fairy:.5, ghost:0 },
  poison:   { grass:2, fairy:2, poison:.5, ground:.5, rock:.5, ghost:.5, steel:0 },
  ground:   { fire:2, electric:2, poison:2, rock:2, steel:2, grass:.5, bug:.5, flying:0 },
  flying:   { grass:2, fighting:2, bug:2, electric:.5, rock:.5, steel:.5 },
  psychic:  { fighting:2, poison:2, psychic:.5, steel:.5, dark:0 },
  bug:      { grass:2, psychic:2, dark:2, fire:.5, fighting:.5, poison:.5, flying:.5, ghost:.5, steel:.5, fairy:.5 },
  rock:     { fire:2, ice:2, flying:2, bug:2, fighting:.5, ground:.5, steel:.5 },
  ghost:    { psychic:2, ghost:2, dark:.5, normal:0 },
  dragon:   { dragon:2, steel:.5, fairy:0 },
  dark:     { psychic:2, ghost:2, fighting:.5, dark:.5, fairy:.5 },
  steel:    { ice:2, rock:2, fairy:2, fire:.5, water:.5, electric:.5, steel:.5 },
  fairy:    { fighting:2, dragon:2, dark:2, fire:.5, poison:.5, steel:.5 },
};
const TYPE_ABBR = { normal:"NOR", fire:"FIR", water:"WAT", electric:"ELE", grass:"GRA",
  ice:"ICE", fighting:"FIG", poison:"POI", ground:"GRO", flying:"FLY", psychic:"PSY",
  bug:"BUG", rock:"ROC", ghost:"GHO", dragon:"DRA", dark:"DAR", steel:"STE", fairy:"FAI" };
const TYPE_HEX = { normal:"#9fa19f", fire:"#e62829", water:"#2980ef", electric:"#fac000", grass:"#3fa129",
  ice:"#3dcef3", fighting:"#ff8000", poison:"#9141cb", ground:"#915121", flying:"#81b9ef", psychic:"#ef4179",
  bug:"#91a119", rock:"#afa981", ghost:"#704170", dragon:"#5060e1", dark:"#624d4e", steel:"#60a1b8", fairy:"#ef70ef" };

function effOn(atk, def1, def2) {
  const m1 = CHART[atk][def1] ?? 1;
  const m2 = def2 ? (CHART[atk][def2] ?? 1) : 1;
  return m1 * m2;
}

// ---------------------------------------------------------------- names
const NAME_FIX = {
  "mr-mime":"Mr. Mime","mr-rime":"Mr. Rime","mime-jr":"Mime Jr.","ho-oh":"Ho-Oh",
  "porygon-z":"Porygon-Z","farfetchd":"Farfetch'd","sirfetchd":"Sirfetch'd",
  "type-null":"Type: Null","nidoran-f":"Nidoran F","nidoran-m":"Nidoran M",
  "flabebe":"Flabébé","jangmo-o":"Jangmo-o","hakamo-o":"Hakamo-o","kommo-o":"Kommo-o",
  "wo-chien":"Wo-Chien","chien-pao":"Chien-Pao","ting-lu":"Ting-Lu","chi-yu":"Chi-Yu",
  "mr-mime-galar":"Galarian Mr. Mime",
};
function cap(w){ return w.charAt(0).toUpperCase() + w.slice(1); }
function prettyName(ident) {
  if (NAME_FIX[ident]) return NAME_FIX[ident];
  let m;
  if ((m = ident.match(/^(.+)-mega(-x|-y|-z)?$/)))
    return "Mega " + prettyName(m[1]) + (m[2] ? " " + m[2].slice(1).toUpperCase() : "");
  if ((m = ident.match(/^(.+)-alola$/)))  return "Alolan " + prettyName(m[1]);
  if ((m = ident.match(/^(.+)-galar$/)))  return "Galarian " + prettyName(m[1]);
  if ((m = ident.match(/^(.+)-hisui$/)))  return "Hisuian " + prettyName(m[1]);
  if ((m = ident.match(/^(.+)-paldea(-.+)?$/)))
    return "Paldean " + prettyName(m[1]) + (m[2] ? " (" + m[2].slice(1).replace(/-/g," ") + ")" : "");
  return ident.split("-").map(cap).join(" ");
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const norm = s => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- storage + state bus
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  json(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
};
const OPTIONS = {
  mode: ["mixed","input","party"],
  env:  ["oasis","rock","cave","frost","grove","tide","ember","marsh","ruins","neon"],
  time: ["dusk","day","night"],
  fx:   ["modern","gc","ps1"],
  dim:  ["3d","2d"],
  form: ["huddle","line","vee","ring"],
};
const state = { style: LS.get("ampg-style", "pixel"), mute: LS.get("ampg-mute", "0") === "1" };
for (const k in OPTIONS) {
  const v = LS.get("ampg-" + k, OPTIONS[k][0]);
  state[k] = OPTIONS[k].includes(v) ? v : OPTIONS[k][0];
}
const listeners = {};
function on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); }
function emit(evt, a, b) { (listeners[evt] || []).forEach(fn => { try { fn(a, b); } catch (e) { console.error(e); } }); }
function setState(k, v) {
  if (state[k] === v) return;
  state[k] = v;
  LS.set("ampg-" + k, k === "mute" ? (v ? "1" : "0") : v);
  syncBody();
  emit(k, v); emit("state", k, v);
}
function syncBody() {
  for (const k in OPTIONS) document.body.dataset[k] = state[k];
  document.querySelectorAll("[data-set]").forEach(b => {
    const act = state[b.dataset.set] === b.dataset.val;
    b.classList.toggle("active", act);
    b.setAttribute("aria-pressed", String(act));
  });
}

// ---------------------------------------------------------------- sprite styles
const SPR = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
const V = "versions/generation-";
// max = highest national dex number the set covers; forms = has alternate-form art (ids ≥ 10000)
const STYLES = [
  { key:"pixel", name:"PIXEL · MODERN",   path:"",                                 px:1, max:1e9, forms:1, back:1, shiny:1 },
  { key:"g1",    name:"GEN I · 1996",     path:V+"i/red-blue/transparent/",         px:1, max:151, back:1 },
  { key:"g2",    name:"GEN II · 1999",    path:V+"ii/crystal/transparent/",         px:1, max:251, back:1, shiny:1 },
  { key:"g3",    name:"GEN III · 2002",   path:V+"iii/emerald/",                    px:1, max:386, shiny:1, backPath:V+"iii/ruby-sapphire/" },
  { key:"g4",    name:"GEN IV · 2006",    path:V+"iv/platinum/",                    px:1, max:493, back:1, shiny:1 },
  { key:"g5",    name:"GEN V · 2010",     path:V+"v/black-white/",                  px:1, max:649, back:1, shiny:1 },
  { key:"g5a",   name:"GEN V · ANIMATED", path:V+"v/black-white/animated/",         px:1, max:649, back:1, shiny:1, ext:"gif", still:"g5" },
  { key:"g6",    name:"GEN VI · 3D ERA",  path:V+"vi/x-y/",                         px:1, max:721, back:1, shiny:1 },
  { key:"anim",  name:"ANIMATED · 3D",    path:"other/showdown/",                   px:1, max:1e9, forms:1, back:1, shiny:1, ext:"gif", still:"pixel" },
  { key:"home",  name:"3D RENDER",        path:"other/home/",                       max:1e9, forms:1, shiny:1 },
  { key:"art",   name:"PAINTED ARTWORK",  path:"other/official-artwork/",           max:1e9, forms:1, shiny:1 },
];
const STYLE_BY = Object.fromEntries(STYLES.map(s => [s.key, s]));
if (!STYLE_BY[state.style]) state.style = "pixel";
const PIXEL = STYLES[0];
const curStyle = () => STYLE_BY[state.style];

function styleUrl(st, id, o = {}) {
  const base = o.back && st.backPath ? st.backPath : st.path;
  return SPR + base + (o.back ? "back/" : "") + (o.shiny && st.shiny ? "shiny/" : "") + id + "." + (st.ext || "png");
}
// ordered list of URLs to try for a pokemon in a style; always ends on the plain pixel sprite
function spriteChain(p, o = {}) {
  let st = o.style || curStyle();
  if (o.still && st.still) st = STYLE_BY[st.still];
  const urls = [];
  const wantBack = o.back && (st.back || st.backPath);
  const opt = { shiny: o.shiny, back: wantBack };
  if (p.id < 10000 ? p.id <= st.max : st.forms) urls.push(styleUrl(st, p.id, opt));
  else if (p.id < 10000 && p.dexno <= st.max) urls.push(styleUrl(st, p.dexno, opt));
  const pOpt = { shiny: o.shiny, back: o.back };
  urls.push(styleUrl(PIXEL, p.id, pOpt));
  if (p.dexno !== p.id) urls.push(styleUrl(PIXEL, p.dexno, pOpt));
  if (o.shiny || o.back) urls.push(styleUrl(PIXEL, p.id), styleUrl(PIXEL, p.dexno));
  return [...new Set(urls)];
}
const isSmooth = url => /other\/(home|official-artwork)\//.test(url);
function sprImg(p, o = {}) {
  const c = spriteChain(p, o);
  return `<img class="spr${isSmooth(c[0]) ? "" : " px"}${o.cls ? " " + o.cls : ""}" src="${c[0]}" data-fb="${c.slice(1).join("|")}"
    alt="${esc(p.name)}" draggable="false" onerror="ampgFb(this)"${o.lazy ? ' loading="lazy"' : ""}>`;
}
const mini = p => sprImg(p, { style: PIXEL, lazy: 1 });
window.ampgFb = img => {
  const fb = (img.dataset.fb || "").split("|").filter(Boolean);
  if (!fb.length) { img.onerror = null; img.style.visibility = "hidden"; return; }
  img.dataset.fb = fb.slice(1).join("|");
  img.classList.toggle("px", !isSmooth(fb[0]));
  img.src = fb[0];
};

// ---------------------------------------------------------------- data + party
const STAT_LABELS = ["HP","ATK","DEF","SPA","SPD","SPE"];
const STORE_KEY = "ampg-party-v1";

let DEX = [];           // [{id, ident, name, t1, t2, stats, dexno}]
const byId = new Map();
const byNorm = new Map();
let party = [null,null,null,null,null,null];   // {id, alias, shiny} | null

async function boot() {
  let raw;
  try {
    const res = await fetch("data/pokedex.json");
    raw = await res.json();
  } catch (e) {
    $("party").innerHTML = `<div class="load-fail">THE RECORDS ROOM IS UNREACHABLE — reload to try again.</div>`;
    return;
  }
  DEX = raw.map(r => ({ id:r[0], ident:r[1], name:prettyName(r[1]), t1:r[2], t2:r[3], stats:r[4], dexno:r[5] }));
  DEX.sort((a,b) => a.id - b.id);   // default forms first so plain names win ties
  DEX.forEach(p => {
    byId.set(p.id, p);
    for (const k of [norm(p.ident), norm(p.name)]) if (!byNorm.has(k)) byNorm.set(k, p);
  });
  loadParty();
  renderAll();
  emit("ready");
}

function loadParty() {
  const h = location.hash.match(/p=([\d.s]+)/);
  if (h) {
    h[1].split(".").slice(0,6).forEach((tok, i) => {
      const m = tok.match(/^(\d+)(s?)$/);
      if (m && byId.has(+m[1])) party[i] = { id:+m[1], alias:"", shiny: !!m[2] };
    });
    saveParty();
    return;
  }
  const saved = LS.json(STORE_KEY, null);
  if (Array.isArray(saved)) saved.slice(0,6).forEach((m,i) => {
    if (m && byId.has(m.id)) party[i] = { id:m.id, alias:String(m.alias || "").slice(0,14), shiny: !!m.shiny };
  });
}
function saveParty() {
  LS.set(STORE_KEY, JSON.stringify(party));
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
}
function setSlot(i, m) { party[i] = m; saveParty(); renderAll(); }
function members() { return party.filter(Boolean).map(m => byId.get(m.id)); }
const displayName = (m, p) => (m.alias && m.alias.trim()) || p.name;

// ---------------------------------------------------------------- audio
let audioCtx = null;
function ac() {
  if (state.mute) return null;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}
function thud() {
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(120, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + .12);
  g.gain.setValueAtTime(.18, t);
  g.gain.exponentialRampToValueAtTime(.001, t + .16);
  osc.connect(g).connect(a.destination);
  osc.start(t); osc.stop(t + .18);
  const buf = a.createBuffer(1, 2205, 44100), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2-1) * Math.pow(1 - i/d.length, 3);
  const src = a.createBufferSource(); src.buffer = buf;
  const ng = a.createGain(); ng.gain.value = .1;
  const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
  src.connect(lp).connect(ng).connect(a.destination);
  src.start(t);
}
function blip(freq = 880, dur = .05, type = "square", vol = .04) {
  const a = ac(); if (!a) return;
  const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
}
function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 | 0, ((s ^ (s >>> 13)) >>> 0) / 4294967296)); }
// a little synthesized call, unique to each species: quick ones chirp high, heavy ones growl low
function chirp(p, shiny) {
  const a = ac(); if (!a) return;
  const r = seeded(p.id * 7919);
  const base = 200 + (p.stats[5] / 160) * 520 - (p.stats[0] / 255) * 110;
  const n = 2 + Math.floor(r() * 3);
  let t = a.currentTime + .01;
  for (let i = 0; i < n; i++) {
    const o = a.createOscillator(), g = a.createGain();
    o.type = ["square","sawtooth","triangle"][Math.floor(r() * 3)];
    const f0 = base * (.7 + r() * .9), f1 = f0 * (.6 + r() * .9), d = .06 + r() * .11;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d);
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(.05, t + .008);
    g.gain.exponentialRampToValueAtTime(.0006, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02);
    t += d * .85;
  }
  if (shiny) [1568, 2093, 2637].forEach((f, i) => setTimeout(() => blip(f, .09, "triangle", .03), 120 + i * 70));
}

// ---------------------------------------------------------------- toast
let toastT = 0;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2200);
}

// ---------------------------------------------------------------- per-mon helpers
function typeBadge(t) { return `<span class="type-badge t-${t}">${t.toUpperCase()}</span>`; }
function typeDot(t, tag) { return `<span class="tdot t-${t}" title="${t}${tag ? " " + tag : ""}">${TYPE_ABBR[t]}</span>`; }

function archetype(s) {
  const [hp, atk, def, spa, spd, spe] = s;
  const off = Math.max(atk, spa);
  const phys = atk >= spa;
  const bulkP = hp * def, bulkS = hp * spd;
  const bst = s.reduce((a,b) => a+b, 0);
  if (off >= 100 && spe >= 100) return phys ? "PHYS. SWEEPER" : "SPEC. SWEEPER";
  if (atk >= 100 && spa >= 100) return "MIXED ATTACKER";
  if (off >= 115) return phys ? "WALLBREAKER" : "SPEC. BREAKER";
  if (bulkP >= 9000 && bulkS >= 9000) return "FORTRESS";
  if (bulkP >= 8200) return "PHYSICAL WALL";
  if (bulkS >= 8200) return "SPECIAL WALL";
  if (spe >= 110) return "SCOUT";
  if (off >= 95) return phys ? "PHYS. ATTACKER" : "SPEC. ATTACKER";
  if (hp >= 85 && def >= 65 && spd >= 65) return "BULKY PIVOT";
  if (bst < 430) return "IN TRAINING";
  return "ALL-ROUNDER";
}
const bstOf = p => p.stats.reduce((a,b) => a+b, 0);

// the classic stat hexagon — axes clockwise from top: HP, ATK, DEF, SPE, SPD, SPA
const HEX_ORDER = [0, 1, 2, 5, 4, 3];
function hexSvg(stats, size, cap = 160, labels = false) {
  const c = size / 2, R = c - (labels ? 16 : 3);
  const pt = (k, f) => {
    const a = -Math.PI / 2 + k * Math.PI / 3;
    return [(c + Math.cos(a) * R * f).toFixed(1), (c + Math.sin(a) * R * f).toFixed(1)];
  };
  const ring = f => HEX_ORDER.map((_, k) => pt(k, f).join(",")).join(" ");
  const shape = HEX_ORDER.map((si, k) => pt(k, Math.max(.08, Math.min(1, stats[si] / cap))).join(",")).join(" ");
  const spokes = HEX_ORDER.map((_, k) => { const [x, y] = pt(k, 1); return `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}"/>`; }).join("");
  const lab = labels ? HEX_ORDER.map((si, k) => {
    const a = -Math.PI / 2 + k * Math.PI / 3;
    return `<text x="${(c + Math.cos(a) * (R + 9)).toFixed(1)}" y="${(c + Math.sin(a) * (R + 9) + 3).toFixed(1)}">${STAT_LABELS[si]}</text>`;
  }).join("") : "";
  return `<svg class="hex" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
    <polygon class="hex-ring" points="${ring(1)}"/><polygon class="hex-ring in" points="${ring(.5)}"/>
    <g class="hex-spokes">${spokes}</g><polygon class="hex-shape" points="${shape}"/>${lab}</svg>`;
}

function weakLine(p) {
  const x4 = [], x2 = [], x0 = [];
  TYPES.forEach(t => {
    const m = effOn(t, p.t1, p.t2);
    if (m >= 4) x4.push(t); else if (m >= 2) x2.push(t); else if (m === 0) x0.push(t);
  });
  let h = "";
  if (x4.length) h += `<span class="wk-tag x4">4×</span>${x4.map(t => typeDot(t, "4×")).join("")}`;
  if (x2.length) h += `<span class="wk-tag">2×</span>${x2.map(t => typeDot(t, "2×")).join("")}`;
  if (x0.length) h += `<span class="wk-tag x0">0×</span>${x0.map(t => typeDot(t, "immune")).join("")}`;
  return h || `<span class="wk-tag x0">NO WEAKNESS</span>`;
}

// ---------------------------------------------------------------- party UI
const partyEl = $("party");
let dragFrom = -1;

function swapSlots(a, b) {
  if (a === b || a < 0 || b < 0 || a > 5 || b > 5) return;
  [party[a], party[b]] = [party[b], party[a]];
  saveParty(); blip(520, .05); renderAll();
}

function renderParty() {
  const focusSlot = document.activeElement && document.activeElement.classList.contains("slot-input")
    ? +document.activeElement.dataset.slot : -1;
  partyEl.innerHTML = "";
  party.forEach((m, i) => {
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.dataset.slot = i;
    if (!m) {
      slot.innerHTML = `
        <div class="slot-empty">
          <span class="slot-vacant-tag">SLOT ${i+1} — VACANT</span>
          <div class="slot-entry">
            <input class="slot-input" type="text" placeholder="type a pokémon name…" enterkeyhint="go"
                   autocomplete="off" autocapitalize="off" spellcheck="false" data-slot="${i}" aria-label="Pokémon for slot ${i+1}">
            <button class="slot-dice" title="Draft a random Pokémon" aria-label="Random Pokémon for slot ${i+1}">?</button>
          </div>
        </div>`;
      wireSearch(slot.querySelector(".slot-input"), slot, i);
      slot.querySelector(".slot-dice").addEventListener("click", () => {
        const pool = draftPool().filter(p => !party.some(x => x && byId.get(x.id).dexno === p.dexno));
        const p = pool[Math.floor(Math.random() * pool.length)];
        thud(); setSlot(i, { id: p.id, alias: "", shiny: Math.random() < 1 / 64 });
      });
    } else {
      const p = byId.get(m.id);
      slot.innerHTML = `
        <div class="dossier${m.shiny ? " shiny" : ""}" style="--tc:${TYPE_HEX[p.t1]};--tc2:${TYPE_HEX[p.t2 || p.t1]}" draggable="true">
          <div class="dossier-top">
            <button class="photo" title="Call ${esc(p.name)}" data-act="call">${sprImg(p, { shiny: m.shiny })}</button>
            <div class="ident">
              <div class="regno">Nº ${String(p.dexno).padStart(4,"0")} · SLOT ${i+1}</div>
              <div class="mon-name">${esc(p.name)}</div>
              <div class="types">${typeBadge(p.t1)}${p.t2 ? typeBadge(p.t2) : ""}</div>
              <div class="alias-line">alias <input class="alias-input" maxlength="14" placeholder="————"
                   value="${esc(m.alias)}" aria-label="Nickname" spellcheck="false"></div>
            </div>
            <div class="hex-wrap" title="${p.stats.map((v, k) => STAT_LABELS[k] + " " + v).join(" · ")}">
              ${hexSvg(p.stats, 64)}<span class="bst">BST ${bstOf(p)}</span>
            </div>
          </div>
          <div class="stat-row">${p.stats.map((v, si) =>
            `<span class="st${v >= 100 ? " hot" : ""}"><i>${STAT_LABELS[si]}</i><b>${v}</b><u style="--w:${Math.min(100, v / 1.6)}%"></u></span>`).join("")}</div>
          <div class="weak-line">${weakLine(p)}</div>
          <div class="dossier-foot">
            <span class="archetype">${archetype(p.stats)}</span>
            <span class="foot-acts">
              <button data-act="shiny" class="${m.shiny ? "on" : ""}" title="Toggle shiny" aria-pressed="${!!m.shiny}">✦</button>
              <button data-act="up" title="Move earlier" ${i === 0 ? "disabled" : ""}>◀</button>
              <button data-act="down" title="Move later" ${i === 5 ? "disabled" : ""}>▶</button>
              <button data-act="remove" class="rm" title="Remove from party">✕</button>
            </span>
          </div>
        </div>`;
      const d = slot.querySelector(".dossier");
      d.addEventListener("click", e => {
        const b = e.target.closest("[data-act]"); if (!b) return;
        const act = b.dataset.act;
        if (act === "remove") { blip(180, .09, "sawtooth"); setSlot(i, null); }
        else if (act === "up") swapSlots(i, i - 1);
        else if (act === "down") swapSlots(i, i + 1);
        else if (act === "shiny") { m.shiny = !m.shiny; saveParty(); renderAll(); if (m.shiny) chirp(p, true); }
        else if (act === "call") pick(i);
      });
      const alias = slot.querySelector(".alias-input");
      alias.addEventListener("input", () => { m.alias = alias.value; saveParty(); emit("alias", i); });
      alias.addEventListener("mousedown", () => { d.draggable = false; });
      alias.addEventListener("blur", () => { d.draggable = true; });
      d.addEventListener("dragstart", e => { dragFrom = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); d.classList.add("dragging"); });
      d.addEventListener("dragend", () => { dragFrom = -1; d.classList.remove("dragging"); document.querySelectorAll(".slot.over").forEach(s => s.classList.remove("over")); });
    }
    slot.addEventListener("dragover", e => { if (dragFrom >= 0 && dragFrom !== i) { e.preventDefault(); slot.classList.add("over"); } });
    slot.addEventListener("dragleave", () => slot.classList.remove("over"));
    slot.addEventListener("drop", e => { e.preventDefault(); const from = dragFrom; dragFrom = -1; if (from >= 0) swapSlots(from, i); });
    partyEl.appendChild(slot);
  });
  if (focusSlot >= 0) {
    const next = partyEl.querySelector(".slot-input");
    if (next) next.focus({ preventScroll: true });
  }
}

// ---------------------------------------------------------------- search
function wireSearch(input, slot, slotIdx) {
  let box = null, sel = 0, results = [];
  function close() { if (box) { box.remove(); box = null; } sel = 0; slot.classList.remove("searching"); }
  function choose(p) {
    party[slotIdx] = { id: p.id, alias: "", shiny: false };
    saveParty(); thud(); renderAll();
    const next = partyEl.querySelector(".slot-input");
    if (next && matchMedia("(hover:hover)").matches) next.focus({ preventScroll: true });
  }
  input.addEventListener("input", () => {
    const q = norm(input.value);
    close();
    if (q.length < 2) return;
    results = DEX.filter(p => norm(p.name).includes(q) || norm(p.ident).includes(q)).sort((a,b) => {
      const aw = norm(a.name).startsWith(q) ? 0 : 1, bw = norm(b.name).startsWith(q) ? 0 : 1;
      return aw - bw || a.id - b.id;
    }).slice(0, 8);
    box = document.createElement("div");
    box.className = "ac";
    slot.classList.add("searching");
    if (!results.length) { box.innerHTML = `<div class="ac-none">no such pokémon on record</div>`; slot.appendChild(box); return; }
    box.innerHTML = results.map((p, ri) => `
      <div class="ac-item${ri === 0 ? " sel" : ""}" data-ri="${ri}">
        ${mini(p)}<span class="ac-name">${esc(p.name)}</span>
        <span class="ac-types">${typeDot(p.t1)}${p.t2 ? typeDot(p.t2) : ""}</span>
      </div>`).join("");
    box.querySelectorAll(".ac-item").forEach(el =>
      el.addEventListener("pointerdown", e => { e.preventDefault(); choose(results[+el.dataset.ri]); }));
    slot.appendChild(box);
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Escape") { close(); input.blur(); return; }
    if (!box || !results.length) return;
    const items = box.querySelectorAll(".ac-item");
    if (e.key === "ArrowDown") sel = Math.min(sel + 1, items.length - 1);
    else if (e.key === "ArrowUp") sel = Math.max(sel - 1, 0);
    else if (e.key === "Enter") { choose(results[sel]); return; }
    else return;
    e.preventDefault();
    items.forEach((el, i) => el.classList.toggle("sel", i === sel));
    if (items[sel]) items[sel].scrollIntoView({ block:"nearest" });
  });
  input.addEventListener("blur", () => setTimeout(close, 160));
}

// ---------------------------------------------------------------- formations + 2D stage
// spots are [x, y] in 0..100: x across the field, y depth (0 = back, 100 = front). Shared with the 3D field.
const FORMS = {
  huddle: [[22,74],[50,90],[78,74],[28,34],[54,22],[78,36]],
  line:   [[12,62],[27,62],[42,62],[58,62],[73,62],[88,62]],
  vee:    [[50,88],[35,70],[65,70],[20,50],[80,50],[50,40]],
  ring:   [0,1,2,3,4,5].map(k => { const a = Math.PI / 2 + k * Math.PI / 3; return [50 + Math.cos(a) * 30, 58 + Math.sin(a) * 30]; }),
};
let customSpots = LS.json("ampg-spots", null);
if (!Array.isArray(customSpots) || customSpots.length !== 6) customSpots = null;
function getSpots() { return customSpots || FORMS[state.form]; }

const stageSprites = $("stageSprites");
function placeMon(el, x, y) {
  el.style.left = x + "%";
  el.style.top = (36 + y * .56) + "%";
  el.style.setProperty("--s", (.62 + y * .0052).toFixed(3));
  el.style.zIndex = String(10 + Math.round(y));
}
function renderScene() {
  if (!party.some(Boolean)) {
    stageSprites.innerHTML = `<div class="stage-empty">NO PARTY ON FILE<small>file a pokémon to take the field</small></div>`;
    return;
  }
  const spots = getSpots();
  stageSprites.innerHTML = "";
  party.forEach((m, i) => {
    if (!m) return;
    const p = byId.get(m.id);
    const el = document.createElement("div");
    el.className = "stage-mon" + (m.shiny ? " shiny" : "");
    el.dataset.slot = i;
    el.style.setProperty("--d", (-(i * .37)).toFixed(2) + "s");
    el.innerHTML = `<div class="mon-body">${sprImg(p, { shiny: m.shiny })}</div><span class="mon-tag">${esc(displayName(m, p))}</span>`;
    placeMon(el, spots[i][0], spots[i][1]);
    wireStageDrag(el, i);
    stageSprites.appendChild(el);
  });
}
function wireStageDrag(el, i) {
  let start = null, moved = false;
  el.addEventListener("pointerdown", e => {
    if (e.button) return;
    start = { x: e.clientX, y: e.clientY }; moved = false;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", e => {
    if (!start) return;
    if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
    moved = true; el.classList.add("held");
    const r = stageSprites.getBoundingClientRect();
    const x = Math.max(6, Math.min(94, (e.clientX - r.left) / r.width * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height * 100 - 36) / .56));
    if (!customSpots) customSpots = FORMS[state.form].map(s => s.slice());
    customSpots[i] = [+x.toFixed(1), +y.toFixed(1)];
    placeMon(el, x, y);
  });
  const end = () => {
    if (!start) return;
    start = null; el.classList.remove("held");
    if (moved) { LS.set("ampg-spots", JSON.stringify(customSpots)); $("formSel").value = "custom"; emit("spots"); }
    else pick(i);
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", () => { start = null; el.classList.remove("held"); });
}

// calling a party member: hop, cry, and print its field link in the readout
function pick(i) {
  const m = party[i]; if (!m) return;
  const p = byId.get(m.id);
  chirp(p, m.shiny);
  const el = stageSprites.querySelector(`.stage-mon[data-slot="${i}"]`);
  if (el) { el.classList.remove("hop"); void el.offsetWidth; el.classList.add("hop"); }
  $("readout").innerHTML = `▶ <b>${esc(displayName(m, p).toUpperCase())}</b>${m.alias.trim() ? ` <i>(${esc(p.name)})</i>` : ""}
    ${typeBadge(p.t1)}${p.t2 ? typeBadge(p.t2) : ""} <span>${archetype(p.stats)}</span> <span>BST ${bstOf(p)}</span>${m.shiny ? ` <span class="shiny-tag">✦ SHINY</span>` : ""}`;
  emit("pick", i);
}
let rollT = [];
function rollCall() {
  rollT.forEach(clearTimeout); rollT = [];
  let k = 0;
  party.forEach((m, i) => { if (m) rollT.push(setTimeout(() => pick(i), k++ * 430)); });
  if (!k) toast("NO PARTY ON FILE");
}

// ---------------------------------------------------------------- analysis
function stamp(cls, text, sub) {
  return `<div class="stamp ${cls}">${text}${sub ? `<small>${sub}</small>` : ""}</div>`;
}

const DUTIES = [
  { key: "physatk", name: "PHYSICAL ATTACKER", desc: "someone has to hit things (ATK ≥ 100)",
    test: s => s[1] >= 100 },
  { key: "specatk", name: "SPECIAL ATTACKER", desc: "mixed pressure keeps walls honest (SPA ≥ 100)",
    test: s => s[3] >= 100 },
  { key: "physwall", name: "PHYSICAL WALL", desc: "absorbs physical blows (DEF ≥ 100, HP ≥ 60)",
    test: s => s[2] >= 100 && s[0] >= 60 },
  { key: "specwall", name: "SPECIAL WALL", desc: "absorbs special blows (SP.DEF ≥ 95, HP ≥ 60)",
    test: s => s[4] >= 95 && s[0] >= 60 },
  { key: "speed", name: "SPEED CONTROL", desc: "moves first when it matters (SPE ≥ 105)",
    test: s => s[5] >= 105 },
  { key: "pivot", name: "BULKY SUPPORT", desc: "soaks hits and holds the line (HP ≥ 85, both defenses ≥ 70)",
    test: s => s[0] >= 85 && s[2] >= 70 && s[4] >= 70 },
];

// Pure analysis of a team (array of dex entries) — no DOM. Also drives the recommender.
function analyzeTeam(team) {
  const defRows = {};
  const exposed = [], secure = [];
  TYPES.forEach(atk => {
    let weak = 0, resist = 0;
    team.forEach(p => {
      const m = effOn(atk, p.t1, p.t2);
      if (m >= 2) weak++;
      if (m < 1) resist++;
    });
    let status = "mid";
    if (weak >= 3 || (weak >= 2 && resist === 0)) { status = "bad"; exposed.push({ t: atk, weak }); }
    else if (weak === 0 && resist >= Math.min(3, team.length)) { status = "good"; secure.push(atk); }
    else if (weak > resist) status = "soft";
    defRows[atk] = { weak, resist, status };
  });

  const stabs = [...new Set(team.flatMap(p => [p.t1, p.t2]).filter(Boolean))];
  const offRows = {};
  const uncovered = [], walled = [];
  TYPES.forEach(def => {
    const best = stabs.length ? Math.max(...stabs.map(atk => effOn(atk, def, null))) : 0;
    offRows[def] = best;
    if (best < 1) { walled.push(def); uncovered.push(def); }
    else if (best < 2) uncovered.push(def);
  });

  const vacant = DUTIES.filter(d => !team.some(p => d.test(p.stats)));

  let score = 100;
  const notes = [];
  const dEx = Math.min(28, exposed.length * 9);
  if (dEx) { score -= dEx; notes.push(`−${dEx} shared weaknesses (${exposed.map(x => x.t).join(", ")})`); }
  const dWall = Math.min(16, walled.length * 8);
  if (dWall) { score -= dWall; notes.push(`−${dWall} walled offensively`); }
  const neutralOnly = uncovered.length - walled.length;
  const dOff = Math.min(15, Math.max(0, neutralOnly - 1) * 3);
  if (dOff) { score -= dOff; notes.push(`−${dOff} coverage gaps`); }
  const dRole = Math.min(30, vacant.length * 6);
  if (dRole) { score -= dRole; notes.push(`−${dRole} vacant duties`); }
  if (team.length < 6) {
    const dSize = (6 - team.length) * 4;
    score -= dSize; notes.push(`−${dSize} incomplete roster (${team.length}/6)`);
  }
  score = Math.max(0, Math.round(score));

  return { defRows, exposed, secure, stabs, offRows, uncovered, walled, vacant, score, notes };
}

function verdictOf(score) {
  if (score >= 88) return { cls: "v-exemplary",   label: "EXEMPLARY",   sub: "glory to your team" };
  if (score >= 72) return { cls: "v-approved",    label: "APPROVED",    sub: "fit for the league" };
  if (score >= 55) return { cls: "v-conditional", label: "CONDITIONAL", sub: "deficiencies noted above" };
  if (score >= 35) return { cls: "v-needswork",   label: "NEEDS WORK",  sub: "revise and resubmit" };
  return { cls: "v-denied", label: "DENIED", sub: "cause for concern" };
}

function renderDefense(team, A) {
  const head = `<tr><th class="rowtype">VS ↓</th>${team.map(p => `<th title="${esc(p.name)}">${mini(p)}</th>`).join("")}<th>NET</th></tr>`;
  const NET = { bad: ["EXPOSED","cell-net-bad"], good: ["SECURE","cell-net-good"],
                soft: ["SOFT","cell-net-mid"], mid: ["—","cell-net-mid"] };
  const rows = TYPES.map(atk => {
    const cells = team.map(p => {
      const m = effOn(atk, p.t1, p.t2);
      const cls = m >= 4 ? "cell-x4" : m >= 2 ? "cell-x2" : m === 0 ? "cell-x0"
                : m <= .25 ? "cell-x025" : m < 1 ? "cell-x05" : "";
      const txt = m === 0 ? "0" : m === .25 ? "¼" : m === .5 ? "½" : m === 1 ? "·" : m + "×";
      return `<td class="${cls}">${txt}</td>`;
    }).join("");
    const [net, netCls] = NET[A.defRows[atk].status];
    return `<tr><td class="rowtype">${typeBadge(atk)}</td>${cells}<td class="${netCls}">${net}</td></tr>`;
  }).join("");
  $("defMatrix").innerHTML = head + rows;

  let s = "";
  [...A.exposed].sort((a,b) => b.weak - a.weak).forEach(x =>
    s += stamp("bad", `WEAK TO ${x.t.toUpperCase()}`, `${x.weak} of ${team.length} members hit hard`));
  if (!A.exposed.length) s += stamp("good", "NO SHARED WEAKNESS", "no type threatens the whole party");
  if (A.secure.length >= 4) s += stamp("good", "DEFENSIVE CORE INTACT", `secure vs ${A.secure.length} types`);
  $("defStamps").innerHTML = s;
}

function renderOffense(team, A) {
  $("stabLine").innerHTML = `STAB types on staff: ${A.stabs.map(t => typeBadge(t)).join(" ")}`;
  $("offGrid").innerHTML = TYPES.map(def => {
    const best = A.offRows[def];
    let cls, txt;
    if (best >= 2) { cls = "off-se"; txt = best + "×"; }
    else if (best >= 1) { cls = "off-neutral"; txt = "1× only"; }
    else { cls = "off-walled"; txt = best === 0 ? "immune" : "resisted"; }
    return `<div class="off-tile ${cls}">${typeBadge(def)}<div class="off-mult">${txt}</div></div>`;
  }).join("");

  let s = "";
  if (A.walled.length)
    s += stamp("bad", "WALLED BY " + A.walled.map(t => t.toUpperCase()).join(", "), "no STAB even lands neutral");
  const neutralOnly = A.uncovered.filter(t => !A.walled.includes(t));
  if (neutralOnly.length)
    s += stamp("warn", "CANNOT PRESSURE " + neutralOnly.map(t => t.toUpperCase()).join(", "), "no super-effective STAB available");
  if (!A.uncovered.length)
    s += stamp("good", "FULL COVERAGE", "every type takes super-effective STAB");
  $("offStamps").innerHTML = s;
}

function renderRoles(team, A) {
  $("dutyTable").innerHTML = DUTIES.map(d => {
    const holders = team.filter(p => d.test(p.stats));
    return `<div class="duty-row">
      <span class="duty-name">${d.name}</span>
      <span class="duty-desc">${d.desc}</span>
      <span class="duty-holders">${holders.map(p => `<span title="${esc(p.name)}">${mini(p)}</span>`).join("")}</span>
      <span class="duty-mark ${holders.length ? "ok" : "no"}">${holders.length ? "COVERED" : "VACANT"}</span>
    </div>`;
  }).join("");
  $("roleStamps").innerHTML = A.vacant.length
    ? A.vacant.map(d => stamp("bad", "LACKING: " + d.name)).join("")
    : stamp("good", "ALL DUTIES STAFFED", "a complete outfit");
}

function renderProfile(team) {
  const avg = [0,1,2,3,4,5].map(k => Math.round(team.reduce((a, p) => a + p.stats[k], 0) / team.length));
  const avgBst = Math.round(team.reduce((a, p) => a + bstOf(p), 0) / team.length);
  $("teamHex").innerHTML = hexSvg(avg, 190, 130, true)
    + `<div class="team-hex-cap">PARTY AVERAGE · BST ${avgBst}<br>${avg.map((v, k) => `${STAT_LABELS[k]} ${v}`).join(" · ")}</div>`;
  const order = party.map((m, i) => m && { m, p: byId.get(m.id), i }).filter(Boolean).sort((a, b) => b.p.stats[5] - a.p.stats[5]);
  $("speedLadder").innerHTML = `<div class="ladder-title">SPEED LADDER — base speed, fastest first</div>` + order.map((o, k) => `
    <div class="ladder-row">
      <span class="ladder-rank">${k + 1}</span>${mini(o.p)}
      <span class="ladder-name">${esc(displayName(o.m, o.p))}</span>
      <span class="ladder-bar"><i style="width:${Math.min(100, o.p.stats[5] / 1.6)}%;background:${TYPE_HEX[o.p.t1]}"></i></span>
      <span class="ladder-num">${o.p.stats[5]}</span>
    </div>`).join("");
}

let scoreAnim = 0, lastScore = null;
function renderVerdict(A) {
  const { score, notes } = A;
  const v = verdictOf(score);
  const numEl = $("scoreNum");
  cancelAnimationFrame(scoreAnim);
  const from = lastScore ?? 0, t0 = performance.now();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  (function tick(now) {
    const k = reduce ? 1 : Math.min(1, (now - t0) / 600);
    numEl.textContent = Math.round(from + (score - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) scoreAnim = requestAnimationFrame(tick);
  })(t0);
  lastScore = score;
  $("scoreDial").style.setProperty("--p", score);
  $("scoreNotes").innerHTML = notes.length
    ? "<b>Deductions:</b><br>" + notes.join("<br>")
    : "<b>No deductions.</b><br>The inspector has nothing to add.";
  const vs = $("verdictStamp");
  const changed = vs.dataset.v !== v.label;
  vs.dataset.v = v.label;
  vs.className = "verdict-stamp " + v.cls;
  vs.innerHTML = `${v.label}<small>${v.sub}</small>`;
  if (changed) { void vs.offsetWidth; vs.classList.add("slam"); }
}

// ---------------------------------------------------------------- recruitment
// mythicals — can't tell the player to just go catch one
const MYTHICALS = new Set([151,251,385,386,489,490,491,492,493,494,647,648,649,
  719,720,721,801,802,807,808,809,893,1025]);
const draftPool = () => DEX.filter(p => p.id < 10000 && !MYTHICALS.has(p.dexno) && bstOf(p) >= 450 && bstOf(p) <= 610);

function recReasons(A, A2) {
  const r = [];
  const duties = A.vacant.filter(d => !A2.vacant.includes(d)).map(d => d.name);
  if (duties.length) r.push("staffs " + duties.join(" + "));
  const patched = A.exposed.filter(x => !A2.exposed.some(y => y.t === x.t)).map(x => x.t.toUpperCase());
  if (patched.length) r.push("patches the " + patched.join("/") + " weakness");
  const cov = A.uncovered.filter(t => !A2.uncovered.includes(t)).map(t => t.toUpperCase());
  if (cov.length) r.push("adds S.E. pressure on " + cov.slice(0,4).join(", "));
  const opened = A2.exposed.filter(x => !A.exposed.some(y => y.t === x.t)).map(x => x.t.toUpperCase());
  if (opened.length) r.push("but opens a " + opened.join("/") + " weakness");
  return r;
}

let recPicks = [];
let recLimit = 3;
let recFull = false;
const recFilters = { type: new Set(), duty: new Set(), gen: new Set() };  // OR within, AND across
let lastA = null;

const GEN_CAPS = [151, 251, 386, 493, 649, 721, 809, 905, 1025];
const GEN_ROMAN = ["I","II","III","IV","V","VI","VII","VIII","IX"];
const genOf = p => GEN_CAPS.findIndex(c => p.dexno <= c) + 1;
function recFiltersActive() { return recFilters.type.size || recFilters.duty.size || recFilters.gen.size; }

function computeRecs(A) {
  const note = $("recsNote");
  const slots = party.map((m, i) => m ? { slot: i, p: byId.get(m.id) } : null).filter(Boolean);
  const team = slots.map(s => s.p);
  recFull = team.length >= 6;
  const onTeam = new Set(team.map(p => p.dexno));
  let pool = DEX.filter(p => p.id < 10000 && !onTeam.has(p.dexno)
    && !MYTHICALS.has(p.dexno) && bstOf(p) >= 500 && bstOf(p) <= 610);
  if (recFilters.type.size)
    pool = pool.filter(p => recFilters.type.has(p.t1) || (p.t2 && recFilters.type.has(p.t2)));
  if (recFilters.duty.size)
    pool = pool.filter(p => DUTIES.some(d => recFilters.duty.has(d.key) && d.test(p.stats)));
  if (recFilters.gen.size)
    pool = pool.filter(p => recFilters.gen.has(genOf(p)));
  const tie = c => [c.t1, c.t2].filter(t => t && !A.stabs.includes(t)).length * 10 + bstOf(c) / 100;

  const sugg = [];
  if (!recFull) {
    const openSlot = party.findIndex(m => !m);
    pool.forEach(c => {
      const A2 = analyzeTeam(team.concat(c));
      const delta = A2.score - A.score;
      if (delta > 0) sugg.push({ inn: c, out: null, slot: openSlot, delta, reasons: recReasons(A, A2), tie: tie(c) });
    });
    note.textContent = `Roster incomplete (${team.length}/6) — the bureau recommends the following additions. No discharges necessary.`
      + (recFiltersActive() ? " Candidates limited to your stated criteria." : "");
  } else {
    slots.forEach((s, i) => {
      const rest = team.slice(0, i).concat(team.slice(i + 1));
      pool.forEach(c => {
        const A2 = analyzeTeam(rest.concat(c));
        const delta = A2.score - A.score;
        if (delta > 0) sugg.push({ inn: c, out: s.p, slot: s.slot, delta, reasons: recReasons(A, A2), tie: tie(c) });
      });
    });
    note.textContent = "Roster full — improvement requires substitution. Proposed personnel changes below."
      + (recFiltersActive() ? " Candidates limited to your stated criteria." : "");
  }

  sugg.sort((a, b) => b.delta - a.delta || b.tie - a.tie);
  const floor = sugg.length ? Math.max(1, Math.ceil(sugg[0].delta / 2)) : 1;
  recPicks = [];
  const seen = new Set();
  for (const s of sugg) {
    if (s.delta < floor) break;
    if (seen.has(s.inn.dexno)) continue;
    seen.add(s.inn.dexno);
    recPicks.push(s);
    if (recPicks.length === 30) break;
  }
}

function drawRecs() {
  const list = $("recsList");
  if (!recPicks.length) {
    list.innerHTML = recFiltersActive()
      ? stamp("warn", "NO QUALIFIED CANDIDATES",
          "no pokémon meeting the stated criteria would improve the outfit — broaden your criteria")
      : stamp("good", "NO CHANGES ADVISED",
          recFull ? "no substitution would raise the score" : "recruit whoever you like — the fundamentals are sound");
    return;
  }
  const shown = recPicks.slice(0, recLimit);
  let html = shown.map((s, pi) => `
    <div class="rec-card" style="--tc:${TYPE_HEX[s.inn.t1]}">
      <div class="rec-photo">${sprImg(s.inn, { lazy: 1 })}</div>
      <div class="rec-body">
        <div class="rec-top">
          <span class="rec-name">${esc(s.inn.name)}</span>
          <span class="rec-delta">+${s.delta}</span>
          <span class="rec-class">${archetype(s.inn.stats)}</span>
        </div>
        <div class="types">${typeBadge(s.inn.t1)}${s.inn.t2 ? typeBadge(s.inn.t2) : ""}</div>
        <div class="rec-reason">${s.out ? `relieves <b>${esc(s.out.name)}</b> — ` : ""}${s.reasons.join(" · ") || "general reinforcement"}</div>
      </div>
      <button class="btn rec-enlist" data-pi="${pi}">${s.out ? "SUBSTITUTE" : "ENLIST"}</button>
    </div>`).join("");
  html += recPicks.length > recLimit
    ? `<button class="btn rec-more" id="recMore">REQUEST FURTHER CANDIDATES <small>${recPicks.length - recLimit} more on file</small></button>`
    : `<div class="rec-end">— end of list. no further candidates meet bureau standards. —</div>`;
  list.innerHTML = html;

  list.querySelectorAll(".rec-enlist").forEach(btn =>
    btn.addEventListener("click", () => {
      const s = recPicks[+btn.dataset.pi];
      thud(); setSlot(s.slot, { id: s.inn.id, alias: "", shiny: false });
    }));
  const more = $("recMore");
  if (more) more.addEventListener("click", () => { recLimit += 3; drawRecs(); });
}

// ---------------------------------------------------------------- render all
function renderAll() {
  renderParty();
  renderScene();
  emit("party");
  const team = members();
  const empty = $("emptyNotice"), body = $("reportBody");
  if (!team.length) { empty.hidden = false; body.hidden = true; lastA = null; lastScore = null; return; }
  empty.hidden = true; body.hidden = false;
  const A = analyzeTeam(team);
  lastA = A;
  renderDefense(team, A);
  renderOffense(team, A);
  renderRoles(team, A);
  renderProfile(team);
  renderVerdict(A);
  recLimit = 3;
  computeRecs(A);
  drawRecs();
}

// ---------------------------------------------------------------- view mode / stage plumbing
const reportOpen = { input: true, mixed: true, party: false };
const VENUE_NAMES = { rock:"ROCK", oasis:"OASIS", cave:"CAVE", frost:"FROST", grove:"GROVE", tide:"TIDE", ember:"EMBER", marsh:"MARSH", ruins:"RUINS", neon:"NEON" };
let stage3dMod = null, stage3dFailed = false;

function applyMode() {
  const m = state.mode;
  $("deskLabel").hidden = m === "party";
  partyEl.hidden = m === "party";
  $("partyScene").hidden = m === "input";
  $("workspace").classList.toggle("mixed", m === "mixed");
  $("report").hidden = !reportOpen[m];
  $("sceneReportBtn").textContent = reportOpen[m] ? "HIDE REPORT" : "SHOW REPORT";
  applyDim();
}
function applyDim() {
  const want3d = state.dim === "3d" && state.mode !== "input" && !stage3dFailed;
  $("stage2d").hidden = want3d;
  $("stage3d").hidden = !want3d;
  document.body.classList.toggle("is3d", want3d);
  $("hudHint").textContent = want3d ? "DRAG TO ORBIT · PINCH / SCROLL TO ZOOM · TAP TO CALL" : "DRAG TO ARRANGE · TAP TO CALL";
  $("hudSpot").textContent = `${VENUE_NAMES[state.env]} · ${state.time.toUpperCase()}`;
  if (want3d && !stage3dMod) {
    stage3dMod = "loading";
    import("./stage3d.js").then(mod => { stage3dMod = mod; mod.init(AMPG, $("stage3d")); $("stage3dLoad").hidden = true; })
      .catch(err => {
        console.error(err); stage3dFailed = true; stage3dMod = null;
        toast("3D FIELD UNAVAILABLE — SHOWING 2D"); setState("dim", "2d"); applyDim();
      });
  }
  emit("visible", want3d);
}
on("mode", applyMode); on("dim", applyDim); on("env", applyDim); on("time", applyDim);
on("style", () => { styleSel.value = state.style; renderParty(); renderScene(); if (lastA) drawRecs(); });
on("form", () => { customSpots = null; LS.set("ampg-spots", "null"); renderScene(); emit("spots"); });

document.querySelectorAll("[data-set]").forEach(b =>
  b.addEventListener("click", () => { blip(b.dataset.set === "fx" ? 660 : 990, .04); setState(b.dataset.set, b.dataset.val); }));

const styleSel = $("styleSel");
styleSel.innerHTML = STYLES.map(s => `<option value="${s.key}">${s.name}</option>`).join("");
styleSel.value = state.style;
styleSel.addEventListener("change", () => setState("style", styleSel.value));

const formSel = $("formSel");
formSel.insertAdjacentHTML("beforeend", `<option value="custom" hidden>CUSTOM</option>`);
formSel.value = customSpots ? "custom" : state.form;
formSel.addEventListener("change", () => {
  if (formSel.value === "custom") return;
  if (state.form === formSel.value) emit("form", state.form); else setState("form", formSel.value);
});

$("sceneReportBtn").addEventListener("click", () => { reportOpen[state.mode] = !reportOpen[state.mode]; applyMode(); });
$("rollBtn").addEventListener("click", rollCall);
$("spinBtn").addEventListener("click", e => {
  const onNow = e.currentTarget.getAttribute("aria-pressed") !== "true";
  e.currentTarget.setAttribute("aria-pressed", String(onNow));
  emit("spin", onNow);
});
$("photoBtn").addEventListener("click", () => emit("photo"));
// EXPAND: the field takes over the whole window
function setMax(on) {
  $("partyScene").classList.toggle("max", on);
  document.body.classList.toggle("stage-max", on);
  $("maxBtn").textContent = on ? "SHRINK" : "EXPAND";
  $("maxBtn").setAttribute("aria-pressed", String(on));
  fitMax();
}
function fitMax() { $("partyScene").style.setProperty("--deck-h", document.querySelector(".deck").offsetHeight + "px"); }
addEventListener("resize", () => { if (isMax()) fitMax(); });
const isMax = () => $("partyScene").classList.contains("max");
$("maxBtn").addEventListener("click", () => setMax(!isMax()));
on("mode", () => { if (state.mode === "input") setMax(false); });

const muteBtn = $("muteBtn");
function syncMute() { muteBtn.textContent = state.mute ? "♪ OFF" : "♪ ON"; muteBtn.setAttribute("aria-pressed", String(state.mute)); }
muteBtn.addEventListener("click", () => { setState("mute", !state.mute); syncMute(); blip(700, .05); });
syncMute();

// ---------------------------------------------------------------- rec filters
const recTypeSel = $("recTypeSel"), recRoleSel = $("recRoleSel"), recGenSel = $("recGenSel");
const recFilterClear = $("recFilterClear"), recChips = $("recChips");
recTypeSel.innerHTML = `<option value="">ADD TYPE…</option>` + TYPES.map(t => `<option value="${t}">${t.toUpperCase()}</option>`).join("");
recRoleSel.innerHTML = `<option value="">ADD DUTY…</option>` + DUTIES.map(d => `<option value="${d.key}">${d.name}</option>`).join("");
recGenSel.innerHTML = `<option value="">ADD GEN…</option>` + GEN_ROMAN.map((r, i) => `<option value="${i+1}">GEN ${r}</option>`).join("");

function drawChips() {
  const bits = [];
  recFilters.type.forEach(t => bits.push({ cat:"type", val:t, label:t.toUpperCase(), cls:` t-${t}` }));
  recFilters.duty.forEach(k => bits.push({ cat:"duty", val:k, label:DUTIES.find(d => d.key === k).name, cls:"" }));
  recFilters.gen.forEach(g => bits.push({ cat:"gen", val:g, label:"GEN " + GEN_ROMAN[g-1], cls:"" }));
  recChips.innerHTML = bits.map(b =>
    `<button class="rec-chip${b.cls}" data-cat="${b.cat}" data-val="${b.val}" title="Remove criterion">${b.label} ✕</button>`).join("");
  recChips.querySelectorAll(".rec-chip").forEach(el =>
    el.addEventListener("click", () => {
      const cat = el.dataset.cat;
      recFilters[cat].delete(cat === "gen" ? +el.dataset.val : el.dataset.val);
      refreshRecFilters();
    }));
}
function refreshRecFilters() {
  drawChips();
  recFilterClear.hidden = !recFiltersActive();
  recLimit = 3;
  if (lastA) { computeRecs(lastA); drawRecs(); }
}
function wireCriterion(sel, cat, toVal) {
  sel.addEventListener("change", () => {
    if (!sel.value) return;
    recFilters[cat].add(toVal(sel.value));
    sel.value = "";
    refreshRecFilters();
  });
}
wireCriterion(recTypeSel, "type", v => v);
wireCriterion(recRoleSel, "duty", v => v);
wireCriterion(recGenSel, "gen", v => +v);
recFilterClear.addEventListener("click", () => {
  recFilters.type.clear(); recFilters.duty.clear(); recFilters.gen.clear();
  refreshRecFilters();
});

// ---------------------------------------------------------------- type chart pullout
(function buildChartTable() {
  const head = `<tr><th class="ct-corner">ATK ↓</th>${TYPES.map(d =>
    `<th><span class="ct-tag t-${d}" title="${d}">${TYPE_ABBR[d]}</span></th>`).join("")}</tr>`;
  const rows = TYPES.map(atk =>
    `<tr><th class="ct-row"><span class="ct-tag t-${atk}" title="${atk}">${TYPE_ABBR[atk]}</span></th>${
      TYPES.map(def => {
        const m = CHART[atk][def] ?? 1;
        const cls = m === 2 ? "ct-2" : m === .5 ? "ct-05" : m === 0 ? "ct-0" : "";
        const txt = m === 2 ? "2" : m === .5 ? "½" : m === 0 ? "0" : "";
        return `<td class="${cls}" title="${atk} → ${def}: ${m}×">${txt}</td>`;
      }).join("")}</tr>`).join("");
  $("chartTable").innerHTML = head + rows;
})();
const chartPanel = $("chartPanel"), chartTab = $("chartTab");
let chartOpen = false;
function setChart(open) {
  chartOpen = open;
  chartPanel.classList.toggle("open", open);
  chartTab.setAttribute("aria-expanded", String(open));
}
chartTab.addEventListener("click", () => setChart(!chartOpen));
$("chartClose").addEventListener("click", () => setChart(false));

// ---------------------------------------------------------------- import / export / random
function partyText() {
  return party.filter(Boolean).map(m => {
    const p = byId.get(m.id);
    return m.alias.trim() ? `${m.alias.trim()} (${p.name})` : p.name;
  }).join("\n");
}
function parseTeam(text) {
  const found = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || /^[-–]/.test(line) || /^(ability|evs|ivs|level|shiny|happiness|tera type|gigantamax)\s*:/i.test(line) || / nature$/i.test(line)) continue;
    line = line.split(" @ ")[0].replace(/\((m|f)\)/gi, "").trim();
    let alias = "", p = null;
    const par = line.match(/^(.*)\(([^)]+)\)\s*$/);
    if (par && byNorm.has(norm(par[2]))) { p = byNorm.get(norm(par[2])); alias = par[1].trim(); }
    else p = byNorm.get(norm(line)) || byNorm.get(norm(line.split("-")[0]));
    if (p) found.push({ id: p.id, alias: alias.slice(0, 14), shiny: false });
    if (found.length === 6) break;
  }
  return found;
}
const ioDlg = $("ioDlg"), cardDlg = $("cardDlg");
function openDlg(d) { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); }
function closeDlg(d) { if (d.close) d.close(); else d.removeAttribute("open"); }
[ioDlg, cardDlg].forEach(d => d.addEventListener("click", e => { if (e.target === d) closeDlg(d); }));

$("ioBtn").addEventListener("click", () => { $("ioText").value = partyText(); $("ioMsg").textContent = ""; openDlg(ioDlg); });
$("ioClose").addEventListener("click", () => closeDlg(ioDlg));
$("ioCopy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("ioText").value); $("ioMsg").textContent = "COPIED."; }
  catch (e) { $("ioText").select(); $("ioMsg").textContent = "Select-all done — copy it manually."; }
});
$("ioImport").addEventListener("click", () => {
  const found = parseTeam($("ioText").value);
  if (!found.length) { $("ioMsg").textContent = "NO RECOGNISED POKÉMON — check the spelling."; return; }
  party = [0,1,2,3,4,5].map(i => found[i] || null);
  saveParty(); thud(); renderAll(); closeDlg(ioDlg);
  toast(`${found.length} PARTY MEMBER${found.length > 1 ? "S" : ""} FILED`);
});

function randomParty() {
  const pool = draftPool(), chosen = [], types = new Set();
  let guard = 0;
  while (chosen.length < 6 && guard++ < 4000) {
    const p = pool[Math.floor(Math.random() * pool.length)];
    if (chosen.some(c => c.dexno === p.dexno)) continue;
    if (types.has(p.t1) && guard < 3000) continue;      // spread primary types where possible
    types.add(p.t1); chosen.push(p);
  }
  party = chosen.map(p => ({ id: p.id, alias: "", shiny: Math.random() < 1 / 64 }));
  saveParty(); thud(); renderAll(); toast("A PARTY HAS BEEN DRAFTED");
}
$("randomBtn").addEventListener("click", randomParty);
$("emptyRandom").addEventListener("click", randomParty);

$("shareBtn").addEventListener("click", async e => {
  const ids = party.filter(Boolean).map(m => m.id + (m.shiny ? "s" : "")).join(".");
  const url = location.origin + location.pathname + (ids ? "#p=" + ids : "");
  let ok = true;
  try { await navigator.clipboard.writeText(url); } catch (err) { ok = false; }
  toast(ok ? "PARTY LINK COPIED — FILED" : url);
});

let clearArm = 0;
$("clearBtn").addEventListener("click", e => {
  const b = e.currentTarget;
  if (!party.some(Boolean)) return;
  if (Date.now() - clearArm > 2500) {
    clearArm = Date.now(); b.textContent = "CONFIRM SHRED?";
    setTimeout(() => { b.textContent = "SHRED DOSSIER"; }, 2500);
    return;
  }
  clearArm = 0; b.textContent = "SHRED DOSSIER";
  party = [null,null,null,null,null,null];
  blip(140, .2, "sawtooth"); saveParty(); renderAll();
});

// ---------------------------------------------------------------- trainer card
function loadImg(urls) {
  return new Promise(res => {
    const img = new Image(); img.crossOrigin = "anonymous";
    let k = 0;
    img.onload = () => res(img);
    img.onerror = () => { k++; if (k < urls.length) img.src = urls[k]; else res(null); };
    img.src = urls[0];
  });
}
async function drawCard() {
  const cv = $("cardCanvas"), g = cv.getContext("2d"), W = cv.width, H = cv.height;
  const team = party.map((m, i) => m && { m, p: byId.get(m.id), i }).filter(Boolean);
  const A = team.length ? analyzeTeam(team.map(t => t.p)) : null;
  const ps1 = state.fx === "ps1", gc = state.fx === "gc";
  const bg = g.createLinearGradient(0, 0, W, H);
  (ps1 ? ["#1c2648","#0c1024"] : gc ? ["#5b3fd0","#1a1050"] : ["#12283d","#0a1020"]).forEach((c, k) => bg.addColorStop(k, c));
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.globalAlpha = .07; g.fillStyle = "#fff";
  for (let k = -H; k < W; k += 46) { g.beginPath(); g.moveTo(k, H); g.lineTo(k + H, 0); g.lineTo(k + H + 18, 0); g.lineTo(k + 18, H); g.fill(); }
  g.globalAlpha = 1;
  const accent = ps1 ? "#ffd23a" : gc ? "#d8ff3a" : "#46e0c8";
  g.strokeStyle = accent; g.lineWidth = 4; g.strokeRect(14, 14, W - 28, H - 28);
  g.fillStyle = accent; g.font = "700 20px 'Share Tech Mono', monospace"; g.textBaseline = "top";
  g.fillText("FIELD BUREAU OF TEAM INSPECTION · TRAINER CARD", 40, 36);
  g.fillStyle = "#fff"; g.font = "900 46px Rubik, 'Archivo Black', sans-serif";
  g.fillText(($("trainerName").value.trim() || "TRAINER").toUpperCase(), 40, 66);
  g.font = "400 18px 'Share Tech Mono', monospace"; g.fillStyle = "rgba(255,255,255,.7)";
  g.fillText(`${new Date().toISOString().slice(0,10)} · ${VENUE_NAMES[state.env]} FIELD SPOT · ${team.length}/6 ON FILE`, 40, 122);

  const imgs = await Promise.all(team.map(t => loadImg(spriteChain(t.p, { shiny: t.m.shiny, still: 1 }))));
  const cw = (W - 80) / 6;
  for (let i = 0; i < 6; i++) {
    const x = 40 + i * cw, y = 170, t = team.find(q => q.i === i);
    g.fillStyle = "rgba(255,255,255,.07)"; g.fillRect(x + 6, y, cw - 12, 250);
    if (!t) { g.fillStyle = "rgba(255,255,255,.3)"; g.font = "400 16px 'Share Tech Mono', monospace"; g.textAlign = "center"; g.fillText("VACANT", x + cw / 2, y + 116); g.textAlign = "left"; continue; }
    g.fillStyle = TYPE_HEX[t.p.t1]; g.fillRect(x + 6, y, cw - 12, 6);
    const img = imgs[team.indexOf(t)];
    if (img) {
      g.imageSmoothingEnabled = isSmooth(img.src);
      const s = Math.min((cw - 20) / img.width, 140 / img.height);
      g.drawImage(img, x + cw / 2 - img.width * s / 2, y + 16 + (140 - img.height * s), img.width * s, img.height * s);
    }
    g.textAlign = "center"; g.fillStyle = "#fff";
    let name = displayName(t.m, t.p).toUpperCase();
    g.font = "700 17px Rubik, sans-serif";
    while (g.measureText(name).width > cw - 20 && name.length > 4) name = name.slice(0, -2) + "…";
    g.fillText(name, x + cw / 2, y + 168);
    [t.p.t1, t.p.t2].filter(Boolean).forEach((ty, k, arr) => {
      const tw = 62, tx = x + cw / 2 - (arr.length * tw + (arr.length - 1) * 4) / 2 + k * (tw + 4);
      g.fillStyle = TYPE_HEX[ty]; g.fillRect(tx, y + 196, tw, 20);
      g.fillStyle = "#fff"; g.font = "700 12px 'Share Tech Mono', monospace"; g.fillText(TYPE_ABBR[ty], tx + tw / 2, y + 200);
    });
    if (t.m.shiny) { g.fillStyle = "#ffe46b"; g.font = "700 18px sans-serif"; g.fillText("✦", x + cw - 24, y + 12); }
    g.fillStyle = "rgba(255,255,255,.6)"; g.font = "400 13px 'Share Tech Mono', monospace";
    g.fillText(archetype(t.p.stats), x + cw / 2, y + 226);
    g.textAlign = "left";
  }
  if (A) {
    const v = verdictOf(A.score);
    g.fillStyle = "#fff"; g.font = "900 64px Rubik, 'Archivo Black', sans-serif"; g.fillText(String(A.score), 40, 448);
    const sw = g.measureText(String(A.score)).width;
    g.font = "400 22px 'Share Tech Mono', monospace"; g.fillStyle = "rgba(255,255,255,.6)"; g.fillText("/100", 48 + sw, 484);
    g.save(); g.translate(W - 250, 478); g.rotate(-.07);
    const col = { "v-exemplary":"#5fe08a","v-approved":"#5fe08a","v-conditional":"#ffc94a","v-needswork":"#ff9a4a","v-denied":"#ff5a5a" }[v.cls];
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 5; g.strokeRect(-190, -38, 380, 76);
    g.font = "400 44px 'Archivo Black', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(v.label, 0, 2);
    g.restore(); g.textAlign = "left"; g.textBaseline = "top";
  }
  g.fillStyle = "rgba(255,255,255,.45)"; g.font = "400 14px 'Share Tech Mono', monospace";
  g.fillText("wasapok.com/aremypokemongood · unofficial fan project", 40, H - 40);
}
$("cardBtn").addEventListener("click", () => { $("trainerName").value = LS.get("ampg-trainer", ""); openDlg(cardDlg); drawCard(); });
$("trainerName").addEventListener("input", () => { LS.set("ampg-trainer", $("trainerName").value); drawCard(); });
$("cardClose").addEventListener("click", () => closeDlg(cardDlg));
$("cardSave").addEventListener("click", () => {
  try {
    const a = document.createElement("a");
    a.download = "trainer-card.png"; a.href = $("cardCanvas").toDataURL("image/png"); a.click();
  } catch (e) { toast("COULD NOT SAVE — TRY A SCREENSHOT"); }
});

// ---------------------------------------------------------------- chrome + keys
$("docdate").textContent = new Date().toISOString().slice(0, 10).replace(/-/g, ".");
$("docno").textContent = String(Math.abs((LS.get(STORE_KEY, "seed")).split("")
  .reduce((a,c) => (a*31 + c.charCodeAt(0)) | 0, 7)) % 90000 + 10000);

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && chartOpen) { setChart(false); return; }
  if (e.key === "Escape" && isMax() && !document.querySelector("dialog[open]")) { setMax(false); return; }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "/") {
    e.preventDefault(); setMax(false);
    if (state.mode === "party") setState("mode", "mixed");
    const inp = partyEl.querySelector(".slot-input");
    if (inp) { inp.focus(); inp.scrollIntoView({ block: "center", behavior: "smooth" }); } else toast("ALL SIX SLOTS ARE FILLED");
  } else if (e.key === "t" || e.key === "T") setChart(!chartOpen);
  else if (e.key === "r" || e.key === "R") rollCall();
  else if ((e.key === "f" || e.key === "F") && state.mode !== "input") setMax(!isMax());
});

// ---------------------------------------------------------------- public surface for the backdrop + 3D field
const AMPG = window.AMPG = {
  state, setState, on, emit, byId, STYLES, curStyle, spriteChain, isSmooth, getSpots, pick, toast, blip, TYPE_HEX,
  party: () => party, displayName,
};

syncBody();
applyMode();
boot();

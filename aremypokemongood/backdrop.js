/* ARE MY POKÉMON GOOD? — painted field-spot backdrops.
   Ten original landscapes (rock, oasis, cave, frost, grove, tide, ember, marsh, ruins, neon), each at three hours,
   built from parallax layers painted once into offscreen canvases, with live weather on top.
   The ERA switch changes how they are rasterised: full-res, soft half-res, or chunky dithered pixels. */
"use strict";
(() => {
const A = window.AMPG, cvs = document.getElementById("bg");
if (!A || !cvs) return;
const g = cvs.getContext("2d");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

let W = 0, H = 0, LH = 0, PAD = 0, S = 1, layers = [], live = null, parts = [], built = "";
let ptr = { x: .5, y: .5 }, ptrS = { x: .5, y: .5 };

// ------------------------------------------------------------ colour
const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
const mix = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
const css = (c, a = 1) => `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const SKY = {
  rock:  { day:["#3f8fd8","#9cc9ea","#f3dcb4"], dusk:["#3b2a66","#d0527a","#ffb35a"], night:["#070b24","#1a2152","#4a3a6e"] },
  oasis: { day:["#2a86d6","#86cdea","#fbe9b8"], dusk:["#2b2f77","#c85a8e","#ffc071"], night:["#050a22","#122250","#2f4a78"] },
  cave:  { day:["#0b0920","#1a143c","#2b1f55"], dusk:["#0d0820","#22123a","#3a1c48"], night:["#06061a","#10103a","#1a1c50"] },
  frost: { day:["#5aa7e6","#b9e0f5","#eef8ff"], dusk:["#3a3f8a","#b77ab8","#ffd0c0"], night:["#040a1e","#0c2244","#1d4a66"] },
  grove: { day:["#3d9be0","#a4dcf2","#e8f7c8"], dusk:["#3a2f70","#e0667a","#ffd08a"], night:["#060c22","#12284a","#27506a"] },
  tide:  { day:["#2f8ee0","#8fd3f0","#e2f6f4"], dusk:["#2c2a6c","#e06080","#ffbe78"], night:["#04081c","#0e1e48","#24406c"] },
  ember: { day:["#5c4a56","#c0745c","#f0b478"], dusk:["#2a1028","#a02c2c","#ff7a30"], night:["#0a0410","#2c0c1a","#5c1c16"] },
  marsh: { day:["#5f93a4","#a8c8b8","#dce8c8"], dusk:["#2a3050","#8a5a7a","#e8a878"], night:["#060c14","#10242a","#1e4038"] },
  ruins: { day:["#2a6ad8","#7ab8f0","#e6f2ff"], dusk:["#3a2a7a","#e0709a","#ffd0a0"], night:["#04061c","#141a50","#3a3a80"] },
  neon:  { day:["#4a8ad0","#a0c8e8","#e8e4d8"], dusk:["#2a1a5a","#d04a8a","#ffa860"], night:["#05041a","#1a0c40","#4a1a5a"] },
};
const TINT = { day:{ c:[255,255,255], m:0, k:1 }, dusk:{ c:hex("#ff7a50"), m:.24, k:.76 }, night:{ c:hex("#1a2a66"), m:.52, k:.5 } };
let env = "oasis", time = "dusk", fx = "modern", sky = SKY.oasis.dusk.map(hex);
// a land colour as seen at this hour, hazed toward the horizon colour with distance (depth 0 = far, 1 = near)
function land(h, depth = 1) {
  const T = TINT[time];
  let c = mix(hex(h), T.c, T.m).map(v => v * T.k);
  if (env !== "cave") c = mix(c, sky[2], (1 - depth) * .5);
  return css(c);
}
const glow = (h, a) => css(hex(h), a);

// ------------------------------------------------------------ noise
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 | 0, ((s ^ (s >>> 13)) >>> 0) / 4294967296)); }
const h1 = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function n1(x, seed) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i + seed * 57) * (1 - u) + h1(i + 1 + seed * 57) * u; }
function fbm(x, seed, oct = 4) { let v = 0, a = .5, f = 1; for (let o = 0; o < oct; o++) { v += n1(x * f, seed + o * 13) * a; a *= .5; f *= 2; } return v; }

// ------------------------------------------------------------ painting helpers (c = layer ctx; lw/lh = layer size; u = 1% of view height)
function ridge(c, lw, lh, fn, color) {
  c.fillStyle = color; c.beginPath(); c.moveTo(0, lh);
  for (let x = 0; x <= lw; x += 2) c.lineTo(x, fn(x));
  c.lineTo(lw, lh); c.closePath(); c.fill();
}
function disc(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, Math.max(.6, r), 0, 6.283); c.fill(); }
function halo(c, x, y, r, h, a) {
  const gr = c.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, glow(h, a)); gr.addColorStop(1, glow(h, 0));
  c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
}
function paintSky(c, lw, lh, hz, u) {
  const gr = c.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, css(sky[0])); gr.addColorStop(.6, css(sky[1])); gr.addColorStop(1, css(sky[2]));
  c.fillStyle = gr; c.fillRect(0, 0, lw, lh);
  if (env === "cave") return;
  const r = rng(11);
  if (time !== "day") {
    const n = time === "night" ? 170 : 40;
    for (let i = 0; i < n; i++) {
      const x = r() * lw, y = r() * hz * .9, s = r();
      disc(c, x, y, (s > .93 ? .42 : .2) * u * (.5 + r()), `rgba(255,255,${220 + r() * 35 | 0},${.35 + r() * .6})`);
    }
  }
  const sx = lw * .72, sy = time === "day" ? hz * .2 : time === "dusk" ? hz * .86 : hz * .22;
  if (time === "night") {
    halo(c, sx, sy, u * 26, "#b8d0ff", .28);
    disc(c, sx, sy, u * 4.2, "#eef3ff");
    disc(c, sx + u * 1.5, sy - u * .9, u * 3.6, css(mix(sky[0], sky[1], .5)));
  } else {
    halo(c, sx, sy, u * (time === "day" ? 40 : 52), time === "day" ? "#fff6d0" : "#ffb060", time === "day" ? .55 : .7);
    disc(c, sx, sy, u * (time === "day" ? 4 : 7), time === "day" ? "#fffbe6" : "#ffe2a0");
  }
  // cloud banks: stacked soft lobes
  const cc = time === "day" ? [255,255,255] : time === "dusk" ? [255,190,170] : [70,90,150];
  for (let k = 0; k < 7; k++) {
    const cx = r() * lw, cy = hz * (.12 + r() * .55), cw = u * (10 + r() * 22);
    for (let j = 0; j < 9; j++) {
      c.fillStyle = css(cc, .05 + r() * .09);
      c.beginPath(); c.ellipse(cx + (r() - .5) * cw * 2, cy + (r() - .5) * u * 2.4, cw * (.3 + r() * .5), u * (1 + r() * 2), 0, 0, 6.283); c.fill();
    }
  }
}
function palm(c, x, y, hgt, lean, color) {
  c.strokeStyle = color; c.lineCap = "round"; c.lineWidth = Math.max(1, hgt * .06);
  const tx = x + lean * hgt, ty = y - hgt;
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * hgt * .2, y - hgt * .6, tx, ty); c.stroke();
  c.lineWidth = Math.max(1, hgt * .035);
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI * (.05 + k * .1125), len = hgt * (.42 + (k % 3) * .06);
    const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .5 + len * .34;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * len * .6, ty + Math.sin(a) * len * .7, ex, ey); c.stroke();
  }
}
function pine(c, x, y, hgt, color, snow) {
  for (let k = 0; k < 4; k++) {
    const ty = y - hgt * (1 - k * .2), by = y - hgt * (.62 - k * .2), hw = hgt * (.12 + k * .075);
    c.fillStyle = color; c.beginPath(); c.moveTo(x, ty); c.lineTo(x + hw, by); c.lineTo(x - hw, by); c.fill();
    if (snow) { c.fillStyle = snow; c.beginPath(); c.moveTo(x, ty); c.lineTo(x + hw * .55, ty + (by - ty) * .55); c.lineTo(x - hw * .3, ty + (by - ty) * .45); c.fill(); }
  }
  c.fillStyle = color; c.fillRect(x - hgt * .03, y - hgt * .08, hgt * .06, hgt * .08);
}
function tree(c, x, y, hgt, trunk, leaf, leaf2) {
  c.fillStyle = trunk; c.fillRect(x - hgt * .045, y - hgt * .5, hgt * .09, hgt * .5);
  const r = rng(x * 7 + hgt);
  for (let k = 0; k < 7; k++) disc(c, x + (r() - .5) * hgt * .5, y - hgt * (.55 + r() * .35), hgt * (.16 + r() * .1), k > 3 ? leaf2 : leaf);
}
function butte(c, x, y, w, hgt, body, cap, band) {
  c.fillStyle = body; c.beginPath();
  c.moveTo(x - w * .62, y); c.lineTo(x - w * .5, y - hgt * .3); c.lineTo(x - w * .42, y - hgt); c.lineTo(x + w * .4, y - hgt);
  c.lineTo(x + w * .5, y - hgt * .34); c.lineTo(x + w * .66, y); c.fill();
  c.fillStyle = cap; c.fillRect(x - w * .44, y - hgt, w * .86, hgt * .07);
  c.fillStyle = band;
  for (let k = 1; k < 5; k++) c.fillRect(x - w * .46, y - hgt * (1 - k * .16), w * .93, Math.max(1, hgt * .018));
}
function crystal(c, x, y, hgt, h) {
  halo(c, x, y - hgt * .5, hgt * 1.6, h, .32);
  [[-.5, .55, -.35], [0, 1, 0], [.45, .7, .3]].forEach(([dx, s, tilt]) => {
    const bx = x + dx * hgt * .5, th = hgt * s, hw = hgt * .13;
    c.fillStyle = glow(h, .95); c.beginPath();
    c.moveTo(bx - hw, y); c.lineTo(bx + tilt * th * .5, y - th); c.lineTo(bx + hw, y); c.fill();
    c.fillStyle = "rgba(255,255,255,.4)"; c.beginPath();
    c.moveTo(bx - hw, y); c.lineTo(bx + tilt * th * .5, y - th); c.lineTo(bx - hw * .2, y); c.fill();
  });
}
function spikes(c, lw, y, dir, n, minH, maxH, color, seed) {
  const r = rng(seed); c.fillStyle = color;
  for (let k = 0; k < n; k++) {
    const x = r() * lw, hh = minH + r() * (maxH - minH), hw = hh * (.1 + r() * .12);
    c.beginPath(); c.moveTo(x - hw, y); c.lineTo(x + (r() - .5) * hw, y + dir * hh); c.lineTo(x + hw, y); c.fill();
  }
}
function cypress(c, x, y, hgt, trunk, leaf, moss) {
  const r = rng(x * 3 + hgt);
  c.fillStyle = trunk; c.beginPath();
  c.moveTo(x - hgt * .14, y); c.quadraticCurveTo(x - hgt * .04, y - hgt * .16, x - hgt * .035, y - hgt * .8);
  c.lineTo(x + hgt * .035, y - hgt * .8); c.quadraticCurveTo(x + hgt * .04, y - hgt * .16, x + hgt * .14, y); c.fill();
  c.fillStyle = leaf;
  for (let k = 0; k < 8; k++) { c.beginPath(); c.ellipse(x + (r() - .5) * hgt * .6, y - hgt * (.78 + r() * .2), hgt * (.16 + r() * .12), hgt * (.05 + r() * .05), 0, 0, 6.283); c.fill(); }
  c.strokeStyle = moss; c.lineWidth = Math.max(1, hgt * .012); c.lineCap = "round";
  for (let k = 0; k < 12; k++) { const mx = x + (r() - .5) * hgt * .66, my = y - hgt * (.74 + r() * .1); c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + (r() - .5) * hgt * .03, my + hgt * (.08 + r() * .2)); c.stroke(); }
}
function column(c, x, y, w, hgt, body, shade, whole) {
  c.fillStyle = body; c.fillRect(x - w / 2, y - hgt, w, hgt);
  c.fillStyle = shade; for (let k = 0; k < 3; k++) c.fillRect(x - w / 2 + w * (.16 + k * .28), y - hgt, Math.max(1, w * .1), hgt);
  c.fillStyle = body; c.fillRect(x - w * .72, y - w * .3, w * 1.44, w * .3);
  if (whole) { c.fillRect(x - w * .78, y - hgt - w * .36, w * 1.56, w * .36); c.fillStyle = shade; c.fillRect(x - w * .6, y - hgt, w * 1.2, Math.max(1, w * .1)); }
  else { c.beginPath(); c.moveTo(x - w / 2, y - hgt); c.lineTo(x - w * .2, y - hgt - w * .3); c.lineTo(x + w * .1, y - hgt - w * .05); c.lineTo(x + w / 2, y - hgt - w * .22); c.lineTo(x + w / 2, y - hgt); c.fill(); }
}
function tower(c, x, y, w, hgt, body, r, lit, litP, dim, u, cs = 1) {
  c.fillStyle = body; c.fillRect(x, y - hgt, w, hgt + u * 60);
  const cw = Math.max(1, u * .9 * cs), ch = Math.max(1, u * 1.3 * cs);
  for (let yy = y - hgt + ch; yy < y + u * 12; yy += ch * 1.8) for (let xx = x + cw * .8; xx < x + w - cw * 1.2; xx += cw * 1.7) {
    const on = r() < litP; if (!on && !dim) { r(); continue; }
    c.fillStyle = on ? lit[(r() * lit.length) | 0] : (r(), dim); c.fillRect(xx, yy, cw, ch);
  }
}
// where a point painted on the nearest layer sits on screen right now (f = fraction of that layer's width)
const nearX = f => (W + PAD * 2) * f - PAD - (ptrS.x - .5) * 2 * PAD;

// ------------------------------------------------------------ the ten spots. each returns [{depth, paint(c,lw,lh,hz,u)}], and may set live()
const SPOTS = {
  rock() {
    live = (t, u, hz) => {
      const r = rng(5);
      for (let k = 0; k < 26; k++) {           // drifting dust
        const sp = .3 + r() * .7, x = ((r() * W + t * 14 * sp * u * .2) % (W + 40)) - 20, y = hz + (r() - .3) * u * 34 + Math.sin(t * .7 + k) * u;
        dot(x, y, u * (.15 + r() * .28), `rgba(255,225,180,${.12 + r() * .25})`);
      }
      const tx = ((t * u * 3.2) % (W + u * 30)) - u * 15, ty = hz + u * 21 - Math.abs(Math.sin(t * 2.2)) * u * 3.4;   // tumbleweed
      g.strokeStyle = land("#8a6a3c"); g.lineWidth = Math.max(1, u * .22);
      for (let k = 0; k < 6; k++) { const a = t * 3 + k * 1.05; g.beginPath(); g.ellipse(tx, ty, u * 1.7, u * (.5 + (k % 3) * .55), a, 0, 6.283); g.stroke(); }
    };
    return [
      { depth: 0, paint: paintSky },
      { depth: .2, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz - u * 3 - Math.round(fbm(x / (u * 26), 3, 3) * 5) / 5 * u * 20, land("#b5653f", .15));
        ridge(c, lw, lh, x => hz - u * 1 - Math.round(fbm(x / (u * 18), 8, 3) * 6) / 6 * u * 11, land("#9c4f33", .3));
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        const r = rng(21);
        for (let k = 0; k < 6; k++) {
          const x = lw * (.04 + k * .19) + r() * u * 8, hh = u * (16 + r() * 22), w = u * (9 + r() * 12);
          butte(c, x, hz + u * 6, w, hh, land("#b85a36", .55), land("#e08a55", .55), land("#8c3f2a", .55));
        }
        // a natural arch
        const ax = lw * .3, ay = hz + u * 7; c.fillStyle = land("#a84e30", .6);
        c.beginPath(); c.moveTo(ax - u * 13, ay); c.lineTo(ax - u * 11, ay - u * 13); c.quadraticCurveTo(ax, ay - u * 19, ax + u * 12, ay - u * 12);
        c.lineTo(ax + u * 14, ay); c.lineTo(ax + u * 8, ay); c.quadraticCurveTo(ax, ay - u * 16, ax - u * 7, ay); c.fill();
        ridge(c, lw, lh, x => hz + u * 5 - fbm(x / (u * 30), 14, 2) * u * 3, land("#c98a52", .6));
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz + u * 16 - fbm(x / (u * 40), 2, 3) * u * 5, land("#d09a5c"));
        const gr = c.createLinearGradient(0, hz + u * 14, 0, lh);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(60,20,10,.55)"); c.fillStyle = gr; c.fillRect(0, hz + u * 10, lw, lh);
        const r = rng(33);
        c.strokeStyle = land("#9a6a3a"); c.lineWidth = Math.max(1, u * .14);        // cracked earth
        for (let k = 0; k < 70; k++) {
          let x = r() * lw, y = hz + u * (18 + r() * 60);
          c.beginPath(); c.moveTo(x, y);
          for (let j = 0; j < 4; j++) { x += (r() - .5) * u * 9; y += r() * u * 2.2; c.lineTo(x, y); } c.stroke();
        }
        for (let k = 0; k < 9; k++) {                                              // column cacti
          const x = r() * lw, y = hz + u * (16 + r() * 22), hh = u * (5 + r() * 8), w = hh * .2, col = land("#3f7a4a");
          c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y - hh, w, hh, w / 2); c.fill();
          c.beginPath(); c.roundRect(x - w * 1.9, y - hh * .62, w * .7, hh * .34, w / 3); c.fill(); c.fillRect(x - w * 1.9, y - hh * .36, w * 1.6, w * .6);
          c.beginPath(); c.roundRect(x + w * 1.2, y - hh * .8, w * .7, hh * .36, w / 3); c.fill(); c.fillRect(x + w * .3, y - hh * .52, w * 1.6, w * .6);
        }
        for (let k = 0; k < 22; k++) {                                             // boulders
          const x = r() * lw, y = hz + u * (17 + r() * 50), s = u * (1 + r() * 3.4);
          c.fillStyle = land("#8e5536"); c.beginPath(); c.ellipse(x, y, s * 1.4, s, 0, Math.PI, 0); c.fill();
          c.fillStyle = land("#c98a5a"); c.beginPath(); c.ellipse(x - s * .3, y - s * .1, s * .8, s * .7, 0, Math.PI, 0); c.fill();
        }
      } },
    ];
  },

  oasis() {
    live = (t, u, hz) => {
      const py = hz + u * 20, r = rng(9);
      g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = Math.max(1, u * .16);     // pond ripples
      for (let k = 0; k < 14; k++) {
        const x = W * (.2 + r() * .6) + Math.sin(t * .5 + k) * u * 2, y = py + (r() - .5) * u * 9, w = u * (2 + r() * 6) * (.7 + .3 * Math.sin(t * 1.3 + k * 2));
        g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.stroke();
      }
      const fire = time !== "day";
      for (let k = 0; k < 22; k++) {                                                  // fireflies / heat glints
        const x = r() * W + Math.sin(t * .4 + k * 1.7) * u * 5, y = hz + u * (2 + r() * 28) + Math.cos(t * .6 + k) * u * 2.4;
        const a = .25 + .75 * Math.max(0, Math.sin(t * (1 + r()) + k * 3));
        if (fire) { halo(g, x, y, u * 1.8, "#e8ff80", a * .5); dot(x, y, u * .22, `rgba(240,255,150,${a})`); }
        else dot(x, y, u * .16, `rgba(255,255,255,${a * .5})`);
      }
    };
    return [
      { depth: 0, paint: paintSky },
      { depth: .2, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz - u * 2 - fbm(x / (u * 60), 4, 2) * u * 14, land("#e8c48a", .1));
        ridge(c, lw, lh, x => hz + u * 1 - (Math.sin(x / (u * 22)) * .5 + .5) * u * 7 - fbm(x / (u * 30), 6, 2) * u * 4, land("#e0b070", .32));
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz + u * 7 - (Math.sin(x / (u * 31) + 1.4) * .5 + .5) * u * 6, land("#d9a25e", .6));
        const r = rng(41);
        for (let k = 0; k < 9; k++) palm(c, lw * (.08 + r() * .84), hz + u * (6 + r() * 2), u * (9 + r() * 8), (r() - .5) * .6, land("#2f5f44", .6));
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz + u * 13 - fbm(x / (u * 50), 7, 2) * u * 3, land("#efc98a"));
        const px = lw / 2, py = hz + u * 20;
        c.fillStyle = land("#7fd0a8"); c.beginPath(); c.ellipse(px, py, lw * .37, u * 8.4, 0, 0, 6.283); c.fill();   // wet rim
        const gr = c.createLinearGradient(0, py - u * 8, 0, py + u * 8);
        gr.addColorStop(0, css(mix(sky[2], [40,170,190], .5))); gr.addColorStop(1, css(mix(sky[0], [10,70,120], .6)));
        c.fillStyle = gr; c.beginPath(); c.ellipse(px, py, lw * .355, u * 7.6, 0, 0, 6.283); c.fill();
        const gs = c.createLinearGradient(0, py + u * 8, 0, lh);
        gs.addColorStop(0, "rgba(0,0,0,0)"); gs.addColorStop(1, "rgba(70,40,10,.5)"); c.fillStyle = gs; c.fillRect(0, py, lw, lh);
        const r = rng(52);
        c.strokeStyle = land("#3f8a55"); c.lineWidth = Math.max(1, u * .22);                                          // reeds
        for (let k = 0; k < 90; k++) {
          const a = r() * 6.283, x = px + Math.cos(a) * lw * .36, y = py + Math.sin(a) * u * 8, hh = u * (1.5 + r() * 3.5);
          c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - .5) * u, y - hh * .6, x + (r() - .5) * u * 2, y - hh); c.stroke();
        }
        [[.05, 30, .3], [.13, 22, -.2], [.9, 28, -.35], [.97, 20, .15]].forEach(([fx_, hh, ln]) =>
          palm(c, lw * fx_, hz + u * 24, u * hh, ln, land("#1f4a38")));
        for (let k = 0; k < 40; k++) {                                                                                // dune ripples
          const x = r() * lw, y = py + u * (12 + r() * 50), w = u * (4 + r() * 12);
          c.strokeStyle = land("#d9aa66"); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - u * .9, x + w, y); c.stroke();
        }
      } },
    ];
  },

  cave() {
    const GEMS = ["#5ff0ff", "#c08cff", "#7dffb6"];
    live = (t, u, hz) => {
      const r = rng(17);
      for (let k = 0; k < 9; k++) {                                // crystal breathing
        const x = W * (.06 + r() * .88), y = hz + u * (4 + r() * 22);
        halo(g, x, y, u * (7 + r() * 5), GEMS[k % 3], .1 + .12 * (.5 + .5 * Math.sin(t * (.6 + r()) + k)));
      }
      for (let k = 0; k < 7; k++) {                                // drips and their rings
        const x = W * (.1 + r() * .8), ph = (t * (.25 + r() * .2) + r()) % 1, top = u * (8 + r() * 14), bot = hz + u * (18 + r() * 8);
        if (ph < .6) dot(x, top + (bot - top) * (ph / .6) ** 2, u * .28, "rgba(190,240,255,.85)");
        else { const q = (ph - .6) / .4; g.strokeStyle = `rgba(190,240,255,${.6 * (1 - q)})`; g.lineWidth = Math.max(1, u * .15); g.beginPath(); g.ellipse(x, bot, u * 4 * q, u * 1.1 * q, 0, 0, 6.283); g.stroke(); }
      }
      for (let k = 0; k < 30; k++) {                               // motes in the light shaft
        const x = W * (.5 + (r() - .5) * .3) + Math.sin(t * .3 + k) * u * 3, y = (r() * H + t * u * (.4 + r())) % (hz + u * 10);
        dot(x, y, u * .14, `rgba(255,250,220,${.15 + r() * .3})`);
      }
    };
    return [
      { depth: 0, paint(c, lw, lh, hz, u) {
        paintSky(c, lw, lh, hz, u);
        const lc = time === "day" ? "#fff4c8" : time === "dusk" ? "#ffa25e" : "#9cc0ff";
        halo(c, lw / 2, hz * .52, u * 46, lc, .5);
        c.fillStyle = glow(lc, .9); c.beginPath(); c.ellipse(lw / 2, hz * .5, u * 9, u * 13, 0, 0, 6.283); c.fill();   // the mouth of the cave
        const sh = c.createLinearGradient(0, hz * .5, 0, hz + u * 20);                                              // light shaft
        sh.addColorStop(0, glow(lc, .32)); sh.addColorStop(1, glow(lc, 0));
        c.fillStyle = sh; c.beginPath(); c.moveTo(lw / 2 - u * 8, hz * .5); c.lineTo(lw / 2 + u * 8, hz * .5);
        c.lineTo(lw / 2 + u * 30, hz + u * 22); c.lineTo(lw / 2 - u * 30, hz + u * 22); c.fill();
        ridge(c, lw, lh, x => hz * .78 - Math.abs(x - lw / 2) * .34 + fbm(x / (u * 9), 2, 3) * u * 9, "rgba(8,6,24,.55)");
      } },
      { depth: .25, paint(c, lw, lh, hz, u) {
        const col = land("#3a2c6a"), r = rng(61);
        c.fillStyle = col; c.fillRect(0, 0, lw, u * 5);
        spikes(c, lw, u * 5, 1, 34, u * 5, u * 22, col, 62);
        for (let k = 0; k < 7; k++) {                              // far columns
          const x = lw * (.02 + r() * .96), w = u * (3 + r() * 5);
          if (Math.abs(x - lw / 2) < u * 20) continue;
          c.beginPath(); c.moveTo(x - w * 1.6, 0); c.quadraticCurveTo(x - w * .5, hz * .5, x - w * 1.4, hz + u * 8);
          c.lineTo(x + w * 1.4, hz + u * 8); c.quadraticCurveTo(x + w * .5, hz * .5, x + w * 1.6, 0); c.fill();
        }
        ridge(c, lw, lh, x => hz + u * 3 - fbm(x / (u * 14), 5, 3) * u * 7, col);
      } },
      { depth: .55, paint(c, lw, lh, hz, u) {
        const col = land("#2a1f52"), r = rng(71);
        c.fillStyle = col; c.fillRect(0, 0, lw, u * 2.5);
        spikes(c, lw, u * 2.5, 1, 22, u * 8, u * 30, col, 72);
        spikes(c, lw, hz + u * 12, -1, 18, u * 5, u * 17, col, 73);
        ridge(c, lw, lh, x => hz + u * 10 - fbm(x / (u * 20), 9, 3) * u * 5, col);
        for (let k = 0; k < 9; k++) crystal(c, lw * (.05 + r() * .9), hz + u * (7 + r() * 5), u * (3 + r() * 5), GEMS[k % 3]);
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        const col = land("#171033"), r = rng(81);
        ridge(c, lw, lh, x => hz + u * 17 - fbm(x / (u * 30), 12, 3) * u * 4, col);
        const pg = c.createLinearGradient(0, hz + u * 18, 0, hz + u * 30);                                         // still pool
        pg.addColorStop(0, "rgba(60,200,230,.5)"); pg.addColorStop(1, "rgba(40,60,160,.18)");
        c.fillStyle = pg; c.beginPath(); c.ellipse(lw / 2, hz + u * 24, lw * .34, u * 6.5, 0, 0, 6.283); c.fill();
        [0, 1].forEach(side => {                                   // foreground pillars
          const x = side ? lw - u * 4 : u * 4; c.fillStyle = "#0c0820";
          c.beginPath(); c.moveTo(x - u * 16, 0); c.quadraticCurveTo(x + (side ? -1 : 1) * u * 2, lh * .5, x - u * 18, lh); c.lineTo(x + u * 18, lh);
          c.quadraticCurveTo(x - (side ? -1 : 1) * u * 2, lh * .5, x + u * 16, 0); c.fill();
        });
        spikes(c, lw, 0, 1, 12, u * 10, u * 26, "#0c0820", 82);
        for (let k = 0; k < 8; k++) crystal(c, lw * (.08 + r() * .84), hz + u * (30 + r() * 40), u * (4 + r() * 7), GEMS[(k + 1) % 3]);
      } },
    ];
  },

  frost() {
    live = (t, u, hz) => {
      if (time === "night") {                                      // aurora curtains
        for (let b = 0; b < 3; b++) for (let x = 0; x < W; x += Math.max(2, u * .9)) {
          const y = hz * (.16 + b * .1) + Math.sin(x / (u * 22) + t * .25 + b * 2) * u * 5 + Math.sin(x / (u * 7) - t * .4) * u * 1.4;
          const hh = u * (9 + 5 * Math.sin(x / (u * 13) + t * .5 + b)), gr = g.createLinearGradient(0, y, 0, y + hh);
          gr.addColorStop(0, glow(["#63ffb0", "#5fd8ff", "#c08cff"][b], 0)); gr.addColorStop(.3, glow(["#63ffb0", "#5fd8ff", "#c08cff"][b], .16)); gr.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = gr; g.fillRect(x, y, Math.max(2, u * .9) + 1, hh);
        }
      }
      const r = rng(23);
      for (let k = 0; k < 90; k++) {                               // snowfall
        const sp = .4 + r() * .9, x = (r() * W + Math.sin(t * .5 + k) * u * 3 + t * u * 1.5) % W, y = (r() * H + t * u * 5 * sp) % H;
        dot(x, y, u * (.14 + sp * .2), `rgba(255,255,255,${.35 + sp * .5})`);
      }
    };
    const peaks = (c, lw, lh, base, amp, sc, seed, body, snow, u) => {
      const f = x => base - (1 - Math.abs((x / sc + h1(Math.floor(x / sc + .5) + seed) * .4) % 1 - .5) * 2) * amp * (.5 + h1(Math.floor(x / sc) + seed * 3) * .5) - fbm(x / (u * 6), seed, 2) * u * 2;
      ridge(c, lw, lh, f, body);
      ridge(c, lw, lh, x => { const y = f(x); return y < base - amp * .42 ? y : lh + 9; }, snow);
      ridge(c, lw, lh, x => Math.max(f(x) + u * 1.2, base - amp * .42 + Math.sin(x / (u * 2.2)) * u * 1.6), body);
    };
    return [
      { depth: 0, paint: paintSky },
      { depth: .2, paint(c, lw, lh, hz, u) { peaks(c, lw, lh, hz + u * 2, u * 34, u * 44, 3, land("#5a7fb8", .15), land("#f4fbff", .3), u); } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        peaks(c, lw, lh, hz + u * 6, u * 20, u * 30, 9, land("#3f66a4", .5), land("#e8f6ff", .6), u);
        const r = rng(91);
        for (let k = 0; k < 26; k++) pine(c, r() * lw, hz + u * (6 + r() * 3), u * (5 + r() * 6), land("#24506a", .6), land("#eaf6ff", .7));
        ridge(c, lw, lh, x => hz + u * 7 - fbm(x / (u * 30), 4, 2) * u * 3, land("#d4ecfa", .6));
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz + u * 14 - fbm(x / (u * 44), 6, 3) * u * 6, land("#f2faff"));
        const gr = c.createLinearGradient(0, hz + u * 12, 0, lh);
        gr.addColorStop(0, "rgba(120,170,230,0)"); gr.addColorStop(1, "rgba(40,80,150,.5)"); c.fillStyle = gr; c.fillRect(0, hz + u * 8, lw, lh);
        c.fillStyle = land("#9fd8f0"); c.beginPath(); c.ellipse(lw / 2, hz + u * 21, lw * .3, u * 6, 0, 0, 6.283); c.fill();        // frozen pond
        c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = Math.max(1, u * .15);
        const r = rng(95);
        for (let k = 0; k < 14; k++) { const x = lw / 2 + (r() - .5) * lw * .5, y = hz + u * (18 + r() * 6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + u * (2 + r() * 5), y + (r() - .5) * u * 1.4); c.stroke(); }
        for (let k = 0; k < 16; k++) {                             // ice spires
          const x = r() * lw, y = hz + u * (15 + r() * 30), hh = u * (5 + r() * 16), hw = hh * .16;
          if (Math.abs(x - lw / 2) < lw * .3 && y < hz + u * 28) continue;
          c.fillStyle = land("#8fd0f2"); c.beginPath(); c.moveTo(x - hw, y); c.lineTo(x + hw * .3, y - hh); c.lineTo(x + hw, y); c.fill();
          c.fillStyle = land("#e6f8ff"); c.beginPath(); c.moveTo(x - hw, y); c.lineTo(x + hw * .3, y - hh); c.lineTo(x - hw * .1, y); c.fill();
        }
        [[.04, 30], [.11, 20], [.93, 26]].forEach(([f, hh]) => pine(c, lw * f, hz + u * 26, u * hh, land("#173a52"), land("#f4fbff")));
      } },
    ];
  },

  grove() {
    live = (t, u, hz) => {
      const r = rng(29), night = time === "night";
      for (let k = 0; k < 36; k++) {
        const sp = .4 + r() * .8;
        if (night) {
          const x = r() * W + Math.sin(t * .4 + k * 1.3) * u * 6, y = hz + u * (-6 + r() * 34) + Math.cos(t * .5 + k) * u * 3, a = Math.max(0, Math.sin(t * (.8 + r()) + k * 2));
          halo(g, x, y, u * 2, "#d8ff70", a * .5); dot(x, y, u * .22, `rgba(235,255,140,${a})`);
        } else {                                                   // petals on the breeze
          const x = (r() * W + t * u * 4 * sp) % (W + 20) - 10, y = (r() * H * .9 + t * u * 1.6 * sp + Math.sin(t + k) * u * 2) % H;
          g.fillStyle = k % 3 ? "rgba(255,190,215,.75)" : "rgba(255,245,200,.75)";
          g.beginPath(); g.ellipse(x, y, u * .5, u * .25, t * sp + k, 0, 6.283); g.fill();
        }
      }
    };
    return [
      { depth: 0, paint: paintSky },
      { depth: .2, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz - u * 4 - fbm(x / (u * 50), 3, 3) * u * 22, land("#5f9e7a", .12));
        ridge(c, lw, lh, x => hz - fbm(x / (u * 36), 7, 2) * u * 11, land("#4c9a5e", .32));
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        const r = rng(101);
        for (let k = 0; k < 44; k++) {
          const x = r() * lw, y = hz + u * (4 + r() * 3);
          if (r() < .4) pine(c, x, y, u * (7 + r() * 8), land("#2c6a4a", .55));
          else tree(c, x, y, u * (7 + r() * 7), land("#5a4030", .55), land("#3a8a4c", .55), land("#58a85a", .55));
        }
        ridge(c, lw, lh, x => hz + u * 5 - fbm(x / (u * 34), 5, 2) * u * 3, land("#5cae58", .6));
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz + u * 12 - fbm(x / (u * 46), 8, 3) * u * 5, land("#6cc25a"));
        const gr = c.createLinearGradient(0, hz + u * 12, 0, lh);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(10,50,30,.6)"); c.fillStyle = gr; c.fillRect(0, hz + u * 8, lw, lh);
        const r = rng(111);
        c.fillStyle = land("#e2d2a4"); c.beginPath();              // a worn footpath
        c.moveTo(lw * .46, hz + u * 12); c.quadraticCurveTo(lw * .4, hz + u * 30, lw * .2, lh); c.lineTo(lw * .44, lh);
        c.quadraticCurveTo(lw * .52, hz + u * 30, lw * .5, hz + u * 12); c.fill();
        c.lineWidth = Math.max(1, u * .2);
        for (let k = 0; k < 420; k++) {                            // grass blades
          const x = r() * lw, y = hz + u * (12 + r() * 70), hh = u * (.8 + r() * 2);
          c.strokeStyle = land(r() < .5 ? "#3f9a48" : "#8bd86a"); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * u, y - hh); c.stroke();
        }
        const FL = ["#ff7aa8", "#ffe066", "#ffffff", "#b48cff"];
        for (let k = 0; k < 130; k++) { const x = r() * lw, y = hz + u * (13 + r() * 70); disc(c, x, y, u * (.25 + r() * .3), land(FL[k % 4])); disc(c, x, y, u * .1, land("#ffb020")); }
        tree(c, lw * .08, hz + u * 26, u * 40, land("#4a3224"), land("#2f7a44"), land("#4c9c50"));
        tree(c, lw * .95, hz + u * 30, u * 34, land("#4a3224"), land("#2a6e40"), land("#47964c"));
        for (let k = 0; k < 8; k++) {                              // mossy stones
          const x = r() * lw, y = hz + u * (16 + r() * 40), s = u * (1 + r() * 2.4);
          c.fillStyle = land("#7c8a86"); c.beginPath(); c.ellipse(x, y, s * 1.5, s, 0, Math.PI, 0); c.fill();
          c.fillStyle = land("#62b060"); c.beginPath(); c.ellipse(x, y - s * .55, s * 1.1, s * .4, 0, Math.PI, 0); c.fill();
        }
      } },
    ];
  },

  tide() {
    live = (t, u, hz) => {
      const r = rng(37);
      for (let k = 0; k < 70; k++) {                               // sun on the swell
        const d = r(), y = hz + u * .6 + d * d * u * 17, w = u * (1 + d * 6), x = (r() * W + Math.sin(t * .6 + k) * u * 3 * d + t * u * d * 2) % W;
        g.fillStyle = `rgba(255,255,255,${(.12 + .4 * Math.max(0, Math.sin(t * 1.4 + k * 1.9))) * (.4 + d * .6)})`;
        g.fillRect(x, y, w, Math.max(1, u * .16));
      }
      const sy = hz + u * 20 + Math.sin(t * .8) * u * 1.1;        // surf line breathing on the sand
      g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = Math.max(1, u * .5); g.beginPath();
      for (let x = 0; x <= W; x += 6) { const y = sy + Math.sin(x / (u * 9) + t * .9) * u * .8 + Math.sin(x / (u * 3.1) - t) * u * .3; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      if (time === "night") {                                      // lighthouse sweep
        const lx = W * .84, ly = hz - u * 14.5, a = Math.sin(t * .5) * .9 + Math.PI;
        const gr = g.createRadialGradient(lx, ly, 0, lx, ly, W * .7);
        gr.addColorStop(0, "rgba(255,240,180,.42)"); gr.addColorStop(1, "rgba(255,240,180,0)"); g.fillStyle = gr;
        g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, W * .7, a - .09, a + .09); g.fill();
      } else for (let k = 0; k < 5; k++) {                         // gulls
        const x = (r() * W + t * u * (3 + k)) % (W + 40) - 20, y = hz * (.3 + r() * .4) + Math.sin(t + k) * u * 2, fl = Math.sin(t * 5 + k) * u * .6;
        g.strokeStyle = time === "day" ? "rgba(255,255,255,.85)" : "rgba(40,30,60,.8)"; g.lineWidth = Math.max(1, u * .2);
        g.beginPath(); g.moveTo(x - u * 1.4, y - fl); g.quadraticCurveTo(x - u * .6, y - u * .5, x, y); g.quadraticCurveTo(x + u * .6, y - u * .5, x + u * 1.4, y - fl); g.stroke();
      }
    };
    return [
      { depth: 0, paint(c, lw, lh, hz, u) {
        paintSky(c, lw, lh, hz, u);
        const gr = c.createLinearGradient(0, hz, 0, hz + u * 24);
        gr.addColorStop(0, css(mix(sky[2], [30,120,170], .45))); gr.addColorStop(1, css(mix(sky[0], [8,60,110], .5)));
        c.fillStyle = gr; c.fillRect(0, hz, lw, lh);
      } },
      { depth: .2, paint(c, lw, lh, hz, u) {
        const isl = (cx, w, hh, s) => { c.fillStyle = land("#4f7f8a", .15); c.beginPath(); c.moveTo(cx - w, hz + u);
          for (let x = -w; x <= w; x += 2) c.lineTo(cx + x, hz + u - Math.max(0, 1 - (x / w) ** 2) * hh * (.7 + fbm((cx + x) / (u * 5), s, 2) * .6)); c.lineTo(cx + w, hz + u); c.fill(); };
        isl(lw * .2, u * 16, u * 7, 3); isl(lw * .56, u * 9, u * 4, 8);
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        const r = rng(121);
        [[.3, 5, 15], [.37, 3, 9], [.66, 4, 12]].forEach(([f, w, hh]) => {                     // sea stacks
          const x = lw * f; c.fillStyle = land("#5c5a70", .55); c.beginPath();
          c.moveTo(x - u * w, hz + u * 5); c.lineTo(x - u * w * .7, hz - u * hh * .7); c.lineTo(x - u * w * .2, hz - u * hh); c.lineTo(x + u * w * .6, hz - u * hh * .86); c.lineTo(x + u * w, hz + u * 5); c.fill();
          c.fillStyle = land("#6aa860", .55); c.fillRect(x - u * w * .3, hz - u * hh, u * w * .9, u * .9);
          c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(x, hz + u * 5, u * w * 1.3, u * .7, 0, 0, 6.283); c.fill();
        });
        const hx = lw * .86;                                                                    // headland + lighthouse
        c.fillStyle = land("#4a6a58", .55); c.beginPath(); c.moveTo(hx - u * 26, hz + u * 6); c.quadraticCurveTo(hx - u * 10, hz - u * 8, hx + u * 2, hz - u * 6);
        c.lineTo(lw, hz - u * 9); c.lineTo(lw, hz + u * 6); c.fill();
        const lx = hx - u * 2, by = hz - u * 6;
        c.fillStyle = land("#f4f0e6", .7); c.beginPath(); c.moveTo(lx - u * 1.4, by); c.lineTo(lx - u * .9, by - u * 8); c.lineTo(lx + u * .9, by - u * 8); c.lineTo(lx + u * 1.4, by); c.fill();
        c.fillStyle = land("#d8483e", .7); c.fillRect(lx - u * 1.2, by - u * 3.4, u * 2.4, u * 1.4); c.fillRect(lx - u * 1.2, by - u * 9.6, u * 2.4, u * .8);
        c.fillStyle = time === "day" ? land("#bfe6ff", .7) : "#fff0b0"; c.fillRect(lx - u * .8, by - u * 8.9, u * 1.6, u * 1.1);
        if (time !== "day") halo(c, lx, by - u * 8.4, u * 7, "#fff0b0", .6);
        for (let k = 0; k < 4; k++) disc(c, r() * lw, hz + u * 3, u * .01, "#fff");
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz + u * 21 + Math.sin(x / (u * 9)) * u * .8 - fbm(x / (u * 40), 3, 2) * u * 2, land("#f0dcae"));
        const gr = c.createLinearGradient(0, hz + u * 22, 0, lh);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(40,50,90,.5)"); c.fillStyle = gr; c.fillRect(0, hz + u * 20, lw, lh);
        const r = rng(131);
        for (let k = 0; k < 9; k++) {                              // tide pools
          const x = r() * lw, y = hz + u * (28 + r() * 50), w = u * (3 + r() * 6);
          c.fillStyle = land("#8a8698"); c.beginPath(); c.ellipse(x, y, w * 1.25, w * .5, 0, 0, 6.283); c.fill();
          c.fillStyle = css(mix(sky[1], [40,160,190], .55)); c.beginPath(); c.ellipse(x, y, w, w * .36, 0, 0, 6.283); c.fill();
        }
        for (let k = 0; k < 60; k++) { const x = r() * lw, y = hz + u * (24 + r() * 70); disc(c, x, y, u * (.2 + r() * .35), land(["#fff4e0", "#f0a890", "#b8a0d8"][k % 3])); }   // shells
        c.lineWidth = Math.max(1, u * .22);
        [[.03, 1], [.1, 1], [.92, 1], [.98, 1]].forEach(([f]) => {                              // dune grass
          for (let k = 0; k < 26; k++) { const x = lw * f + (r() - .5) * u * 12, y = hz + u * (26 + r() * 4), hh = u * (3 + r() * 6);
            c.strokeStyle = land(r() < .5 ? "#7ea858" : "#c8d890"); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - .5) * u * 2, y - hh * .7, x + (r() - .5) * u * 5, y - hh); c.stroke(); }
        });
        [[.22, 4], [.7, 5.5], [.78, 3]].forEach(([f, s]) => {                                   // shore rocks
          const x = lw * f, y = hz + u * 23; c.fillStyle = land("#55546a"); c.beginPath(); c.ellipse(x, y, u * s * 1.5, u * s, 0, Math.PI, 0); c.fill();
          c.fillStyle = land("#8886a0"); c.beginPath(); c.ellipse(x - u * s * .3, y - u * s * .15, u * s * .9, u * s * .65, 0, Math.PI, 0); c.fill();
        });
      } },
    ];
  },

  ember() {
    live = (t, u, hz) => {
      const r = rng(43), ly = hz + u * 20;
      for (let k = 0; k < 30; k++) {                               // the flow, crawling
        const x = (r() * W + t * u * (.6 + r() * 1.6)) % W, y = ly + (r() - .5) * u * 5, w = u * (2 + r() * 7);
        g.fillStyle = `rgba(255,${205 + r() * 50 | 0},110,${.12 + .4 * Math.max(0, Math.sin(t * 1.2 + k * 2.1))})`;
        g.fillRect(x, y, w, Math.max(1, u * .3));
      }
      halo(g, W * .3, hz - u * 29, u * (15 + Math.sin(t * .9) * 2.5), "#ff7a2a", .3);   // the crater breathing
      for (let k = 0; k < 46; k++) {                               // embers on the updraft
        const sp = .4 + r() * .9, x = r() * W + Math.sin(t * .8 + k) * u * 3, y = H - ((r() * H + t * u * 6 * sp) % H);
        dot(x, y, u * (.14 + r() * .2), `rgba(255,${140 + r() * 90 | 0},40,${.3 + .6 * Math.abs(Math.sin(t * 2 + k))})`);
      }
    };
    return [
      { depth: 0, paint: paintSky },
      { depth: .2, paint(c, lw, lh, hz, u) {
        const vx = lw * .3, top = hz - u * 30, base = hz + u * 4, r = rng(141);
        for (let k = 0; k < 30; k++) {                             // the plume, leaning downwind
          c.fillStyle = `rgba(${time === "day" ? "70,58,66" : "34,22,32"},${.1 + r() * .14})`;
          c.beginPath(); c.ellipse(vx + k * u * 1.9 + (r() - .5) * u * 5, top - u * (2 + k * 1.05), u * (3 + k * .55), u * (2.4 + k * .3), 0, 0, 6.283); c.fill();
        }
        c.fillStyle = land("#3a2a30", .2); c.beginPath();
        c.moveTo(vx - u * 46, base); c.quadraticCurveTo(vx - u * 16, hz - u * 12, vx - u * 6, top); c.lineTo(vx + u * 6, top + u * .8);
        c.quadraticCurveTo(vx + u * 18, hz - u * 10, vx + u * 50, base); c.fill();
        halo(c, vx, top, u * 13, "#ff7a2a", .75);
        c.strokeStyle = glow("#ff8a30", .95); c.lineCap = "round"; c.lineWidth = Math.max(1, u * .7);
        c.beginPath(); c.moveTo(vx - u * 2, top + u); c.quadraticCurveTo(vx - u * 6, hz - u * 14, vx - u * 15, hz - u * 1); c.stroke();
        c.lineWidth = Math.max(1, u * .45);
        c.beginPath(); c.moveTo(vx + u * 3, top + u * 1.2); c.quadraticCurveTo(vx + u * 9, hz - u * 15, vx + u * 13, hz - u * 5); c.stroke();
        ridge(c, lw, lh, x => hz - u * 1 - fbm(x / (u * 20), 5, 3) * u * 11, land("#4a3238", .32));
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        const f = x => hz + u * 7 - Math.abs(fbm(x / (u * 13), 9, 4) - .5) * u * 26, r = rng(151);
        ridge(c, lw, lh, f, land("#2e2428", .6));
        c.strokeStyle = glow("#ff6a20", .85); c.lineWidth = Math.max(1, u * .28); c.lineCap = "round";   // fissures
        for (let k = 0; k < 16; k++) {
          let x = r() * lw, y = f(x) + u * (1 + r() * 3);
          c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - .5) * u * 3; y += u * (1 + r() * 2); c.lineTo(x, y); } c.stroke();
        }
        for (let k = 0; k < 5; k++) {                              // basalt organ pipes
          const bx = lw * (.06 + k * .22) + r() * u * 8;
          for (let j = 0; j < 7; j++) {
            const hh = u * (5 + r() * 12), w = u * 1.7, x = bx + j * w;
            c.fillStyle = land(j % 2 ? "#3a3036" : "#463a42", .6); c.fillRect(x, hz + u * 8 - hh, w + 1, hh + u * 4);
            c.fillStyle = land("#5a4c54", .6); c.fillRect(x, hz + u * 8 - hh, w + 1, Math.max(1, u * .4));
          }
        }
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        const ly = hz + u * 20, r = rng(161);
        ridge(c, lw, lh, x => hz + u * 13 - fbm(x / (u * 40), 2, 3) * u * 4, land("#3a2e30"));
        const gl = c.createLinearGradient(0, ly - u * 16, 0, ly); gl.addColorStop(0, glow("#ff6a20", 0)); gl.addColorStop(1, glow("#ff6a20", .4));
        c.fillStyle = gl; c.fillRect(0, ly - u * 16, lw, u * 16);
        const lg = c.createLinearGradient(0, ly - u * 5, 0, ly + u * 6); lg.addColorStop(0, "#ffe070"); lg.addColorStop(.4, "#ff7a1a"); lg.addColorStop(1, "#b8300a");
        ridge(c, lw, lh, x => ly - u * 4 + Math.sin(x / (u * 11)) * u * 1.1 + fbm(x / (u * 7), 4, 2) * u * 1.4, lg);
        for (let k = 0; k < 40; k++) { c.fillStyle = "rgba(40,22,22,.8)"; c.beginPath(); c.ellipse(r() * lw, ly + (r() - .3) * u * 5, u * (.8 + r() * 2.6), u * (.3 + r() * .5), 0, 0, 6.283); c.fill(); }
        ridge(c, lw, lh, x => ly + u * 5 + Math.sin(x / (u * 14) + 2) * u * 1.3 - fbm(x / (u * 9), 6, 2) * u * 2, land("#2a2024"));
        const gr = c.createLinearGradient(0, ly + u * 4, 0, lh); gr.addColorStop(0, "rgba(255,90,20,.16)"); gr.addColorStop(.25, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(10,0,0,.6)");
        c.fillStyle = gr; c.fillRect(0, ly + u * 2, lw, lh);
        c.strokeStyle = glow("#ff5a14", .5); c.lineWidth = Math.max(1, u * .2);
        for (let k = 0; k < 40; k++) { let x = r() * lw, y = ly + u * (9 + r() * 55); c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (r() - .5) * u * 8; y += r() * u * 2; c.lineTo(x, y); } c.stroke(); }
        [[.0, 1], [.9, 1]].forEach(([fx_]) => { for (let j = 0; j < 8; j++) {
          const hh = u * (10 + r() * 24), w = u * 2.6, x = lw * fx_ + j * w;
          c.fillStyle = j % 2 ? "#1c1518" : "#261c20"; c.fillRect(x, ly + u * 12 - hh, w + 1, hh + lh);
          c.fillStyle = "#3a2c30"; c.fillRect(x, ly + u * 12 - hh, w + 1, Math.max(1, u * .5));
        } });
        for (let k = 0; k < 18; k++) { const x = r() * lw, y = ly + u * (9 + r() * 50), s = u * (1 + r() * 3); c.fillStyle = land("#1e1618"); c.beginPath(); c.ellipse(x, y, s * 1.4, s, 0, Math.PI, 0); c.fill(); c.fillStyle = land("#4a3a3c"); c.beginPath(); c.ellipse(x - s * .3, y - s * .1, s * .8, s * .7, 0, Math.PI, 0); c.fill(); }
      } },
    ];
  },

  marsh() {
    live = (t, u, hz) => {
      const r = rng(47);
      for (let k = 0; k < 7; k++) {                                // mist lying on the water
        const x = ((r() * W + t * u * (.6 + r())) % (W * 1.4)) - W * .2, y = hz + u * (3 + r() * 20), w = u * (30 + r() * 40), hh = u * (2 + r() * 3);
        const gr = g.createRadialGradient(x, y, 0, x, y, w); gr.addColorStop(0, "rgba(220,235,225,.16)"); gr.addColorStop(1, "rgba(220,235,225,0)");
        g.save(); g.translate(x, y); g.scale(1, hh / w); g.translate(-x, -y); g.fillStyle = gr; g.fillRect(x - w, y - w, w * 2, w * 2); g.restore();
      }
      for (let k = 0; k < 6; k++) {                                // rings where something surfaced
        const x = W * (.1 + r() * .8), y = hz + u * (12 + r() * 30), q = (t * (.14 + r() * .1) + r()) % 1;
        g.strokeStyle = `rgba(210,240,225,${.45 * (1 - q)})`; g.lineWidth = Math.max(1, u * .15); g.beginPath(); g.ellipse(x, y, u * 6 * q, u * 1.5 * q, 0, 0, 6.283); g.stroke();
      }
      for (let k = 0; k < 30; k++) {
        const x = r() * W + Math.sin(t * .4 + k * 1.3) * u * 6, y = hz + u * (-8 + r() * 36) + Math.cos(t * .5 + k) * u * 3;
        if (time === "day") dot(x, y, u * .16, `rgba(170,240,255,${.3 + .4 * Math.abs(Math.sin(t * 3 + k))})`);
        else { const a = Math.max(0, Math.sin(t * (.8 + r()) + k * 2)); halo(g, x, y, u * 2, "#d8ff70", a * .5); dot(x, y, u * .22, `rgba(235,255,140,${a})`); }
      }
      if (time === "night") for (let k = 0; k < 3; k++) {          // will-o'-the-wisps
        const x = W * (.2 + k * .3) + Math.sin(t * .3 + k * 2) * u * 8, y = hz + u * (6 + k * 3) + Math.sin(t * .9 + k) * u * 2;
        halo(g, x, y, u * 6, "#9fe8ff", .4); dot(x, y, u * .5, "rgba(220,250,255,.95)");
      }
    };
    return [
      { depth: 0, paint: paintSky },
      { depth: .2, paint(c, lw, lh, hz, u) {
        ridge(c, lw, lh, x => hz - u * 6 - fbm(x / (u * 9), 3, 3) * u * 12, land("#5a8070", .1));
        ridge(c, lw, lh, x => hz - u * 1 - fbm(x / (u * 6), 7, 3) * u * 9, land("#3f6a54", .28));
        const gr = c.createLinearGradient(0, hz - u * 8, 0, hz + u * 3); gr.addColorStop(0, css(sky[2], 0)); gr.addColorStop(1, css(sky[2], .7));
        c.fillStyle = gr; c.fillRect(0, hz - u * 8, lw, u * 11);
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        const wg = c.createLinearGradient(0, hz + u * 2, 0, hz + u * 40);
        wg.addColorStop(0, css(mix(sky[2], [60,110,95], .55))); wg.addColorStop(1, css(mix(sky[0], [20,50,45], .7)));
        c.fillStyle = wg; c.fillRect(0, hz + u * 2, lw, lh);
        const r = rng(171);
        for (let k = 0; k < 10; k++) {
          const x = lw * (.03 + k * .105) + r() * u * 5, y = hz + u * (3 + r() * 4), hh = u * (18 + r() * 20);
          c.fillStyle = "rgba(10,24,20,.28)"; c.fillRect(x - hh * .04, y, hh * .08, hh * .5);                       // reflection
          cypress(c, x, y, hh, land("#4a4034", .5), land("#33523a", .5), land("#8aa070", .55));
        }
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        const r = rng(181);
        for (let k = 0; k < 9; k++) {                              // hummocks
          const x = r() * lw, y = hz + u * (11 + r() * 50), w = u * (8 + r() * 16);
          c.fillStyle = land("#2c4034"); c.beginPath(); c.ellipse(x, y + u * .6, w * 1.05, w * .2, 0, 0, 6.283); c.fill();
          c.fillStyle = land("#52703c"); c.beginPath(); c.ellipse(x, y, w, w * .17, 0, Math.PI, 0); c.fill();
          c.strokeStyle = land("#7a9a50"); c.lineWidth = Math.max(1, u * .2);
          for (let j = 0; j < 14; j++) { const gx = x + (r() - .5) * w * 1.6, hh = u * (1 + r() * 2.4); c.beginPath(); c.moveTo(gx, y - u * .4); c.lineTo(gx + (r() - .5) * u, y - u * .4 - hh); c.stroke(); }
        }
        for (let k = 0; k < 60; k++) {                             // lily pads
          const x = r() * lw, y = hz + u * (9 + r() * 66), w = u * (.9 + r() * 1.6) * (1 + (y - hz) / (u * 70));
          c.fillStyle = land(k % 2 ? "#5c9a4c" : "#4a8444"); c.beginPath(); c.ellipse(x, y, w, w * .34, 0, .5, 6.1); c.lineTo(x, y); c.fill();
          if (k % 5 === 0) { disc(c, x + w * .2, y - w * .2, w * .3, land(k % 10 ? "#ff9ac0" : "#fff6e0")); disc(c, x + w * .2, y - w * .2, w * .1, land("#ffd23a")); }
        }
        for (let k = 0; k < 70; k++) {                             // cattails
          const x = (k < 35 ? r() * .3 : .7 + r() * .3) * lw, y = hz + u * (14 + r() * 40), hh = u * (5 + r() * 8), tx = x + (r() - .5) * u * 2;
          c.strokeStyle = land("#6a8a48"); c.lineWidth = Math.max(1, u * .25); c.beginPath(); c.moveTo(x, y); c.lineTo(tx, y - hh); c.stroke();
          c.strokeStyle = land("#5a3c28"); c.lineWidth = Math.max(1, u * .7); c.lineCap = "round"; c.beginPath(); c.moveTo(tx, y - hh); c.lineTo(tx - (tx - x) * .18, y - hh * .82); c.stroke();
        }
        c.fillStyle = land("#6a543e");                              // a boardwalk heading out
        for (let k = 0; k < 14; k++) {
          const q = k / 14, y = lh - (lh - hz - u * 16) * (1 - (1 - q) ** 1.6) , w = u * (26 - q * 19), x = lw * (.5 + q * .07);
          c.fillStyle = land(k % 2 ? "#7a6248" : "#6a543e"); c.fillRect(x - w / 2, y - u * (2.6 - q * 1.9), w, u * (2.2 - q * 1.6));
        }
        cypress(c, lw * .05, hz + u * 34, u * 62, "#1c241c", land("#22382a"), land("#6a8058"));
        cypress(c, lw * .96, hz + u * 30, u * 54, "#1c241c", land("#22382a"), land("#6a8058"));
        const gr = c.createLinearGradient(0, hz + u * 20, 0, lh); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(4,16,12,.6)"); c.fillStyle = gr; c.fillRect(0, hz + u * 20, lw, lh);
      } },
    ];
  },

  ruins() {
    const cloud = () => css(mix(sky[2], [255,255,255], time === "night" ? .2 : .62));
    live = (t, u, hz) => {
      const r = rng(53);
      for (let k = 0; k < 9; k++) {                                // cloud wisps sliding past below
        const x = ((r() * W + t * u * (1 + r() * 1.5)) % (W * 1.5)) - W * .25, y = hz + u * (5 + r() * 8), w = u * (14 + r() * 22);
        g.fillStyle = css(mix(sky[2], [255,255,255], time === "night" ? .25 : .7), .2);
        for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + j * w * .3, y + (j % 2) * u, w * .4, u * (1.4 + j % 2), 0, 0, 6.283); g.fill(); }
      }
      for (let k = 0; k < 5; k++) {                                // stones that never came down
        const x = W * (.08 + r() * .84), y = hz - u * (10 + r() * 26) + Math.sin(t * .6 + k * 2) * u * 1.2, s = u * (1.2 + r() * 2.2);
        g.fillStyle = land("#8a8478", .6); g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * .3, y + s * 1.5); g.lineTo(x + s * .4, y + s * 1.1); g.lineTo(x + s, y); g.fill();
        g.fillStyle = land("#8fb070", .6); g.fillRect(x - s * 1.06, y - s * .22, s * 2.12, s * .3);
      }
      for (let k = 0; k < 30; k++) {
        const x = r() * W + Math.sin(t * .3 + k) * u * 4, y = (r() * H + H - t * u * (.5 + r())) % H % H;
        dot(x, (y + H) % H, u * .15, `rgba(255,244,190,${.2 + .5 * Math.abs(Math.sin(t + k))})`);
      }
    };
    return [
      { depth: 0, paint: paintSky },
      { depth: .2, paint(c, lw, lh, hz, u) {
        [[.14, 9, 12], [.62, 6, 8], [.88, 11, 15]].forEach(([f, w, top], i) => {     // far islands adrift
          const x = lw * f, y = hz - u * top;
          c.fillStyle = land("#7a8490", .15); c.beginPath(); c.moveTo(x - u * w, y); c.lineTo(x - u * w * .3, y + u * w * 1.3); c.lineTo(x + u * w * .25, y + u * w * .9); c.lineTo(x + u * w, y); c.fill();
          c.fillStyle = land("#8fb070", .2); c.beginPath(); c.ellipse(x, y, u * w * 1.04, u * w * .13, 0, 0, 6.283); c.fill();
          for (let k = 0; k < 3; k++) column(c, x + (k - 1) * u * w * .45, y, u * .9, u * (2.5 + ((k + i) % 3) * 1.6), land("#d8d2bc", .2), land("#b8b296", .2), (k + i) % 3 === 2);
        });
        ridge(c, lw, lh, x => hz + u * 3 - fbm(x / (u * 14), 3, 3) * u * 9 - Math.abs(Math.sin(x / (u * 9))) * u * 2, cloud());
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        const r = rng(191), by = hz + u * 7;
        c.fillStyle = land("#b8b296", .55); c.fillRect(0, by - u * 1.2, lw, u * 4);                 // the terrace
        c.fillStyle = land("#d8d2bc", .55); c.fillRect(0, by - u * 1.2, lw, u * .6);
        for (let k = 0; k < 13; k++) {
          const x = lw * (.03 + k * .08), mid = k === 6 || k === 7, whole = mid || r() < .4, hh = u * (whole ? 24 : 5 + r() * 14);
          column(c, x, by - u * 1.2, u * 2.4, hh, land("#d8d2bc", .58), land("#b0aa8e", .58), whole);
        }
        const x1 = lw * (.03 + 6 * .08), x2 = lw * (.03 + 7 * .08), ty = by - u * 1.2 - u * 24 - u * .86;      // the gate
        c.fillStyle = land("#d8d2bc", .58); c.fillRect(x1 - u * 3, ty - u * 2.4, x2 - x1 + u * 6, u * 2.4);
        c.beginPath(); c.moveTo(x1 - u * 3.6, ty - u * 2.4); c.lineTo((x1 + x2) / 2, ty - u * 7.5); c.lineTo(x2 + u * 3.6, ty - u * 2.4); c.fill();
        c.fillStyle = land("#b0aa8e", .58); c.fillRect(x1 - u * 3, ty - u * 2.4, x2 - x1 + u * 6, u * .5);
        c.strokeStyle = land("#4c9c50", .6); c.lineWidth = Math.max(1, u * .4); c.lineCap = "round";                   // ivy
        for (let k = 0; k < 16; k++) { const x = lw * (.03 + ((r() * 13) | 0) * .08) + (r() - .5) * u * 2, y = by - u * (2 + r() * 16); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + u, y + u * 2, x + (r() - .5) * u * 2, y + u * (3 + r() * 4)); c.stroke(); }
        ridge(c, lw, lh, x => hz + u * 9 - fbm(x / (u * 12), 8, 3) * u * 5 - Math.abs(Math.sin(x / (u * 7) + 1)) * u * 1.5, cloud());
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        const r = rng(201);
        ridge(c, lw, lh, x => hz + u * 13 - fbm(x / (u * 40), 8, 2) * u * 2, land("#8fb070"));
        for (let k = 0; k < 46; k++) {                             // flagstones, foreshortened
          const d = r(), y = hz + u * (15 + d * 64), w = u * (4 + d * 12), x = r() * lw;
          c.fillStyle = land(k % 2 ? "#c9c4a6" : "#b8b296"); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + u * .3); c.lineTo(x + w * 1.1, y + w * .3); c.lineTo(x - w * .1, y + w * .28); c.fill();
        }
        c.lineWidth = Math.max(1, u * .2);
        for (let k = 0; k < 300; k++) { const x = r() * lw, y = hz + u * (13 + r() * 70), hh = u * (.8 + r() * 2); c.strokeStyle = land(r() < .5 ? "#6fa058" : "#a8d880"); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * u, y - hh); c.stroke(); }
        for (let k = 0; k < 60; k++) { const x = r() * lw, y = hz + u * (14 + r() * 70); disc(c, x, y, u * (.22 + r() * .25), land(k % 2 ? "#ffffff" : "#ffe9a0")); }
        column(c, lw * .07, hz + u * 40, u * 11, u * 46, land("#cfc8b0"), land("#a8a288"), false);
        c.fillStyle = land("#cfc8b0"); c.beginPath(); c.roundRect(lw * .8, hz + u * 30, u * 26, u * 9, u * 4.5); c.fill();     // a fallen drum
        c.fillStyle = land("#a8a288"); c.beginPath(); c.ellipse(lw * .8 + u * 4.5, hz + u * 34.5, u * 3.4, u * 4.5, 0, 0, 6.283); c.fill();
        for (let k = 0; k < 4; k++) c.fillRect(lw * .8 + u * (9 + k * 4), hz + u * 30.6, Math.max(1, u * .5), u * 7.8);
        const gr = c.createLinearGradient(0, hz + u * 16, 0, lh); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(30,40,70,.5)"); c.fillStyle = gr; c.fillRect(0, hz + u * 14, lw, lh);
      } },
    ];
  },

  neon() {
    const LIT = ["#ffd890", "#fff0c0", "#9ad8ff", "#ffb0e0"], litP = () => time === "day" ? 0 : time === "dusk" ? .34 : .52;
    live = (t, u, hz) => {
      const r = rng(59);
      if (Math.floor(t / 1.6 * 2) % 2 === 0) { const x = nearX(.87), y = hz - u * 27; halo(g, x, y, u * 4, "#ff2a2a", .7); dot(x, y, u * .5, "#ff6a6a"); }   // mast lamp
      const fl = t % 5.3 > 5 && (t * 16 | 0) % 2 ? .1 : .34 + Math.sin(t * 3) * .05;                                                                     // sign buzzing
      halo(g, nearX(.2), hz - u * 9, u * 20, "#ff3ad0", time === "day" ? fl * .3 : fl);
      if (time === "night") {
        g.strokeStyle = "rgba(170,200,255,.4)"; g.lineWidth = 1; g.beginPath();
        for (let k = 0; k < 110; k++) { const x = (r() * W * 1.2 - t * u * 9) % W, y = (r() * H + t * u * (70 + r() * 30)) % H, xx = (x + W) % W; g.moveTo(xx, y); g.lineTo(xx - u * .5, y + u * 2.4); }
        g.stroke();
        for (let k = 0; k < 2; k++) {                              // searchlights
          const x = W * (k ? .68 : .36), a = -Math.PI / 2 + Math.sin(t * .3 + k * 2) * .5, gr = g.createLinearGradient(x, hz, x + Math.cos(a) * H * .7, hz + Math.sin(a) * H * .7);
          gr.addColorStop(0, "rgba(207,224,255,.2)"); gr.addColorStop(1, "rgba(207,224,255,0)"); g.fillStyle = gr;
          g.beginPath(); g.moveTo(x, hz); g.arc(x, hz, H * .7, a - .05, a + .05); g.fill();
        }
      } else for (let k = 0; k < 18; k++) dot((r() * W + t * u * 2) % W, hz + u * (-30 + r() * 50) + Math.sin(t + k) * u, u * .13, "rgba(255,255,255,.3)");
    };
    return [
      { depth: 0, paint(c, lw, lh, hz, u) {
        paintSky(c, lw, lh, hz, u);
        if (time !== "day") { const gr = c.createLinearGradient(0, hz - u * 26, 0, hz + u * 6); gr.addColorStop(0, glow("#ff3ad0", 0)); gr.addColorStop(1, glow("#ff5ac0", .4)); c.fillStyle = gr; c.fillRect(0, hz - u * 26, lw, u * 32); }
      } },
      { depth: .2, paint(c, lw, lh, hz, u) {
        const r = rng(211);
        for (let x = -u * 2; x < lw; ) { const w = u * (3 + r() * 5); tower(c, x, hz + u * 4, w, u * (8 + r() * 26), land("#3a4a6a", .14), r, LIT, litP() * .5, null, u, .5); x += w + u * r() * 1.5; }
      } },
      { depth: .5, paint(c, lw, lh, hz, u) {
        const r = rng(221), NE = ["#ff3ad0", "#3af0ff", "#ffe14a", "#7dffb6"];
        for (let x = -u * 3, k = 0; x < lw; k++) {
          const w = u * (7 + r() * 8), hh = u * (16 + r() * 34), body = land(k % 2 ? "#2a3050" : "#343a5c", .5);
          tower(c, x, hz + u * 8, w, hh, body, r, LIT, litP(), time === "day" ? land("#7a9ac0", .5) : "rgba(10,14,34,.5)", u);
          const top = hz + u * 8 - hh;
          if (k % 3 === 0) { const col = NE[k % 4]; halo(c, x + w / 2, top, u * 6, col, time === "day" ? .15 : .5); c.fillStyle = glow(col, time === "day" ? .6 : 1); c.fillRect(x, top - u * .5, w, Math.max(1, u * .6)); }
          if (k % 3 === 1) { c.fillStyle = body; c.fillRect(x + w * .3, top - u * 3, w * .4, u * 3); c.fillRect(x + w * .48, top - u * 10, Math.max(1, u * .4), u * 7); }
          if (k % 4 === 2) {                                       // a vertical sign down the side
            const col = NE[(k + 1) % 4], sx = x + w * .12, sy = top + u * 4; halo(c, sx + u, sy + u * 6, u * 9, col, time === "day" ? .12 : .45);
            c.fillStyle = "#12142a"; c.fillRect(sx - u * .3, sy - u * .3, u * 2.6, u * 12.6); c.fillStyle = glow(col, time === "day" ? .6 : 1);
            for (let j = 0; j < 5; j++) c.fillRect(sx + u * .3, sy + u * (.4 + j * 2.4), u * 1.4, u * 1.6);
          }
          x += w + u * r() * 3;
        }
      } },
      { depth: 1, paint(c, lw, lh, hz, u) {
        const r = rng(231), fy = hz + u * 14, lit = time !== "day";
        c.fillStyle = land("#3c4050"); c.fillRect(0, fy, lw, lh);                                    // the roof
        c.fillStyle = land("#4a5064"); c.fillRect(0, fy - u * 4, lw, u * 4.4);                       // parapet
        c.fillStyle = land("#5c6278"); c.fillRect(0, fy - u * 4, lw, u * .7);
        c.fillStyle = glow("#3af0ff", lit ? 1 : .7); c.fillRect(0, fy - u * 4.5, lw, Math.max(1, u * .45));
        if (lit) { const gr = c.createLinearGradient(0, fy - u * 9, 0, fy - u * 4); gr.addColorStop(0, glow("#3af0ff", 0)); gr.addColorStop(1, glow("#3af0ff", .3)); c.fillStyle = gr; c.fillRect(0, fy - u * 9, lw, u * 5); }
        c.strokeStyle = "rgba(0,0,0,.22)"; c.lineWidth = Math.max(1, u * .15);                       // seams
        for (let k = 1; k < 9; k++) { const y = fy + u * (k * k * 1.1); c.beginPath(); c.moveTo(0, y); c.lineTo(lw, y); c.stroke(); }
        for (let k = -8; k < 9; k++) { c.beginPath(); c.moveTo(lw / 2 + k * u * 9, fy); c.lineTo(lw / 2 + k * u * 40, lh); c.stroke(); }
        for (let k = 0; k < 10; k++) {                             // puddles holding the signs' colours
          const x = r() * lw, y = fy + u * (6 + r() * 60), w = u * (4 + r() * 10);
          c.fillStyle = glow(k % 2 ? "#ff3ad0" : "#3af0ff", lit ? .22 : .08); c.beginPath(); c.ellipse(x, y, w, w * .2, 0, 0, 6.283); c.fill();
          c.fillStyle = "rgba(255,255,255,.12)"; c.beginPath(); c.ellipse(x - w * .2, y - w * .03, w * .5, w * .06, 0, 0, 6.283); c.fill();
        }
        const sx = lw * .2, sy = hz - u * 9;                         // the sign on its frame
        c.fillStyle = land("#23263a"); c.fillRect(sx - u * 11, sy + u * 6, u * .8, u * 14); c.fillRect(sx + u * 10.2, sy + u * 6, u * .8, u * 14);
        c.fillStyle = "#12142a"; c.fillRect(sx - u * 14, sy - u * 7, u * 28, u * 14);
        c.strokeStyle = glow("#ff3ad0", lit ? 1 : .7); c.lineWidth = Math.max(1, u * .5); c.strokeRect(sx - u * 12.8, sy - u * 5.8, u * 25.6, u * 11.6);
        c.strokeStyle = glow("#3af0ff", lit ? 1 : .7); c.beginPath(); c.arc(sx, sy, u * 3.6, 0, 6.283); c.moveTo(sx - u * 3.6, sy); c.lineTo(sx + u * 3.6, sy); c.stroke();
        c.beginPath(); c.arc(sx, sy, u * 1, 0, 6.283); c.stroke();
        c.fillStyle = glow("#ffe14a", lit ? 1 : .7); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) c.fillRect(sx + s * u * (6 + k * 2) - u * .7, sy - u * .4, u * 1.4, u * .8);
        const tx = lw * .62;                                         // water tank
        c.fillStyle = land("#23263a"); for (const s of [-1, 1]) c.fillRect(tx + s * u * 4 - u * .4, fy - u * 12, u * .8, u * 12);
        c.fillStyle = land("#7a5a48"); c.fillRect(tx - u * 5.5, fy - u * 22, u * 11, u * 10.5);
        c.fillStyle = land("#5a4034"); for (let k = 1; k < 6; k++) c.fillRect(tx - u * 5.5 + k * u * 1.83, fy - u * 22, Math.max(1, u * .3), u * 10.5);
        c.fillStyle = land("#4a3a34"); c.beginPath(); c.moveTo(tx - u * 6.2, fy - u * 22); c.lineTo(tx, fy - u * 27); c.lineTo(tx + u * 6.2, fy - u * 22); c.fill();
        const ax = lw * .87;                                         // mast
        c.fillStyle = land("#9aa0b8"); c.fillRect(ax - u * .25, hz - u * 26, u * .5, u * 40);
        for (let k = 0; k < 3; k++) c.fillRect(ax - u * (3 - k * .8), hz - u * (10 + k * 5), u * (6 - k * 1.6), u * .35);
        for (let k = 0; k < 5; k++) {                              // air handlers
          const x = lw * [.36, .47, .74, .93, .03][k], y = fy + u * (2 + k % 3 * 2), w = u * (8 + k % 2 * 3), hh = u * 5.5;
          c.fillStyle = land("#6a7088"); c.fillRect(x, y - hh, w, hh); c.fillStyle = land("#8088a0"); c.fillRect(x, y - hh, w, u * .8);
          c.fillStyle = land("#23263a"); for (let j = 0; j < 4; j++) c.fillRect(x + u, y - hh + u * (1.6 + j * .9), w - u * 2, Math.max(1, u * .35));
        }
        const gr = c.createLinearGradient(0, fy + u * 6, 0, lh); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(8,4,26,.6)"); c.fillStyle = gr; c.fillRect(0, fy, lw, lh);
      } },
    ];
  },
};

// ------------------------------------------------------------ rasterising
function dot(x, y, r, color) {
  g.fillStyle = color;
  if (fx === "ps1") { const s = Math.max(1, Math.round(r * 2)); g.fillRect(Math.round(x), Math.round(y), s, s); }
  else { g.beginPath(); g.arc(x, y, Math.max(.5, r), 0, 6.283); g.fill(); }
}
const BAYER = [0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5];
function crunch(cv) {            // 16 levels a channel with ordered dither, 1-bit alpha
  const c = cv.getContext("2d"), im = c.getImageData(0, 0, cv.width, cv.height), d = im.data, w = cv.width;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (d[i + 3] < 128) { d[i + 3] = 0; continue; }
    d[i + 3] = 255;
    const th = (BAYER[(p % w & 3) + ((p / w | 0) & 3) * 4] / 16 - .5) * 17;
    for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, Math.round((d[i + k] + th) / 17) * 17));
  }
  c.putImageData(im, 0, 0);
}
function build() {
  env = A.state.env; time = A.state.time; fx = A.state.fx;
  S = fx === "ps1" ? Math.max(3, Math.round(innerWidth / 270)) : fx === "gc" ? 2 : (innerWidth * innerHeight > 2.6e6 ? 1.5 : 1);
  W = Math.ceil(innerWidth / S); H = Math.ceil(innerHeight / S);
  cvs.width = W; cvs.height = H;
  g.imageSmoothingEnabled = fx !== "ps1";
  PAD = Math.ceil(W * .05); LH = Math.ceil(H * 1.14);
  sky = SKY[env][time].map(hex);
  live = null;
  const hz = H * .56, u = H / 100;
  layers = SPOTS[env]().map(L => {
    const cv = document.createElement("canvas");
    cv.width = W + PAD * 2; cv.height = LH;
    const c = cv.getContext("2d");
    L.paint(c, cv.width, LH, hz, u);
    if (fx === "ps1") crunch(cv);
    return { cv, depth: L.depth };
  });
  built = [env, time, fx, innerWidth, innerHeight].join("|");
}
function frame(t) {
  if ([A.state.env, A.state.time, A.state.fx, innerWidth, innerHeight].join("|") !== built) build();
  ptrS.x += (ptr.x - ptrS.x) * .06; ptrS.y += (ptr.y - ptrS.y) * .06;
  const sc = Math.min(1, scrollY / Math.max(1, innerHeight * 1.5));
  g.clearRect(0, 0, W, H);
  for (const L of layers) {
    const ox = -PAD - (ptrS.x - .5) * 2 * PAD * L.depth, oy = -(sc * (LH - H)) * L.depth - (ptrS.y - .5) * H * .012 * L.depth;
    g.drawImage(L.cv, fx === "ps1" ? Math.round(ox) : ox, fx === "ps1" ? Math.round(oy) : oy);
  }
  if (live) { g.save(); g.translate(0, -(sc * (LH - H))); live(t, H / 100, H * .56); g.restore(); }
  const v = g.createLinearGradient(0, 0, 0, H);          // legibility scrim, heavier as the report scrolls in
  v.addColorStop(0, `rgba(6,8,20,${.18 + sc * .3})`); v.addColorStop(1, `rgba(6,8,20,${.34 + sc * .34})`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

let last = 0, raf = 0;
function loop(now) {
  raf = requestAnimationFrame(loop);
  if (document.hidden || now - last < (fx === "ps1" ? 66 : 33)) return;
  last = now; frame(now / 1000);
}
function once() { frame(reduce ? 4 : performance.now() / 1000); }
if (reduce) {
  once();
  addEventListener("scroll", once, { passive: true });
  addEventListener("resize", once);
  A.on("state", once);
} else {
  addEventListener("pointermove", e => { ptr.x = e.clientX / innerWidth; ptr.y = e.clientY / innerHeight; }, { passive: true });
  raf = requestAnimationFrame(loop);
}
})();

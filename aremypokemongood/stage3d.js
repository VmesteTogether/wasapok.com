/* ARE MY POKÉMON GOOD? — the 3D field spot.
   An orbitable low-poly diorama (ten original venues × three hours) where the party stands as
   paper-thin sprites that turn to face the camera and show their backs when you walk behind them.
   ERA switch: MODERN = native antialiased; GAMECUBE = 480-line buffer with soft bloom;
   PS1 = 240-line buffer, 15-bit dithered colour and vertex snapping. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

let A, host, renderer, scene, camera, controls, world = null, rt, postScene, postCam, postMat;
let running = false, visible = true, raf = 0, builtKey = "", monKey = "";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const SNAP = { value: new THREE.Vector2(0, 0) };
const mons = [];                    // {slot, group, mesh, shadow, front, back, hopT, facingBack, sparkle}
const tickers = [];                 // per-venue animation callbacks (t, dt)
const DAIS_Y = .36;
const F = 1.6;                       // field scale: the ground and scenery grow, the party keeps its size
const LF = F * F * .8;               // local lights reach further to match

// ------------------------------------------------------------ palette
const SKY = {
  rock:  { day:["#3f8fd8","#9cc9ea","#f3dcb4"], dusk:["#3b2a66","#d0527a","#ffb35a"], night:["#070b24","#1a2152","#4a3a6e"] },
  oasis: { day:["#2a86d6","#86cdea","#fbe9b8"], dusk:["#2b2f77","#c85a8e","#ffc071"], night:["#050a22","#122250","#2f4a78"] },
  cave:  { day:["#0b0920","#141034","#1c1640"], dusk:["#0d0820","#1a0e30","#24123a"], night:["#06061a","#0c0c2c","#12143a"] },
  frost: { day:["#5aa7e6","#b9e0f5","#eef8ff"], dusk:["#3a3f8a","#b77ab8","#ffd0c0"], night:["#040a1e","#0c2244","#1d4a66"] },
  grove: { day:["#3d9be0","#a4dcf2","#e8f7c8"], dusk:["#3a2f70","#e0667a","#ffd08a"], night:["#060c22","#12284a","#27506a"] },
  tide:  { day:["#2f8ee0","#8fd3f0","#e2f6f4"], dusk:["#2c2a6c","#e06080","#ffbe78"], night:["#04081c","#0e1e48","#24406c"] },
  ember: { day:["#5c4a56","#c0745c","#f0b478"], dusk:["#2a1028","#a02c2c","#ff7a30"], night:["#0a0410","#2c0c1a","#5c1c16"] },
  marsh: { day:["#5f93a4","#a8c8b8","#dce8c8"], dusk:["#2a3050","#8a5a7a","#e8a878"], night:["#060c14","#10242a","#1e4038"] },
  ruins: { day:["#2a6ad8","#7ab8f0","#e6f2ff"], dusk:["#3a2a7a","#e0709a","#ffd0a0"], night:["#04061c","#141a50","#3a3a80"] },
  neon:  { day:["#4a8ad0","#a0c8e8","#e8e4d8"], dusk:["#2a1a5a","#d04a8a","#ffa860"], night:["#05041a","#1a0c40","#4a1a5a"] },
};
const LIGHT = {
  day:   { hemi: 2.4, sun: "#fff1d0", sunI: 2.6, dir: [.5, 1, .45],  tint: "#ffffff" },
  dusk:  { hemi: 1.5, sun: "#ff9a58", sunI: 2.4, dir: [.9, .32, -.3], tint: "#ffd9c4" },
  night: { hemi: 1.0, sun: "#9db8ff", sunI: 1.1, dir: [.5, .8, .45],  tint: "#a9b6ee" },
};
const VENUE = {
  rock:  { ground: ["#c98a52", "#a85a36"], dais: "#b9683f", ring: "#ffd23a" },
  oasis: { ground: ["#efc98a", "#d9a25e"], dais: "#e6cf9c", ring: "#46e0c8" },
  cave:  { ground: ["#2a1f52", "#3a2c6a"], dais: "#4a4470", ring: "#c08cff" },
  frost: { ground: ["#f2faff", "#c4e2f6"], dais: "#bfe3f5", ring: "#5fd8ff" },
  grove: { ground: ["#6cc25a", "#3f9a48"], dais: "#9aa392", ring: "#d8ff70" },
  tide:  { ground: ["#f0dcae", "#d8bf88"], dais: "#b9b3a6", ring: "#ff7a6a" },
  ember: { ground: ["#3a2e30", "#5c3a2e"], dais: "#514648", ring: "#ff8a2a" },
  marsh: { ground: ["#52703c", "#39492c"], dais: "#7c7e66", ring: "#9dff8a" },
  ruins: { ground: ["#8fb070", "#c9c4a6"], dais: "#d8d2bc", ring: "#ffe9a0" },
  neon:  { ground: ["#3c4050", "#2a2c3a"], dais: "#565c72", ring: "#ff3ad0" },
};

// ------------------------------------------------------------ noise
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 | 0, ((s ^ (s >>> 13)) >>> 0) / 4294967296)); }
const h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
function n2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return (h2(ix, iy) * (1 - ux) + h2(ix + 1, iy) * ux) * (1 - uy) + (h2(ix, iy + 1) * (1 - ux) + h2(ix + 1, iy + 1) * ux) * uy;
}
const fbm = (x, y) => n2(x, y) * .55 + n2(x * 2.1, y * 2.1) * .3 + n2(x * 4.3, y * 4.3) * .15;
const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------ materials
let grain = null;
function grainTex() {
  if (grain) return grain;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), r = rng(77), im = g.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) { const v = 200 + r() * 55 | 0; im.data[i*4] = im.data[i*4+1] = im.data[i*4+2] = v; im.data[i*4+3] = 255; }
  g.putImageData(im, 0, 0);
  grain = new THREE.CanvasTexture(c);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.colorSpace = THREE.SRGBColorSpace;
  return grain;
}
function snapPatch(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uSnap = SNAP;
    s.vertexShader = s.vertexShader.replace("void main() {", "uniform vec2 uSnap;\nvoid main() {").replace("#include <project_vertex>",
      "#include <project_vertex>\n if (uSnap.x > 0.) { vec4 sp = gl_Position; sp.xy = floor(sp.xy / sp.w * uSnap + .5) / uSnap * sp.w; gl_Position = sp; }");
  };
  return m;
}
const matCache = new Map();
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (matCache.has(k)) return matCache.get(k);
  const m = o.glow
    ? new THREE.MeshBasicMaterial({ color, transparent: o.opacity != null, opacity: o.opacity ?? 1, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !o.add, side: o.side ?? THREE.FrontSide, fog: !o.add })
    : new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: o.opacity != null, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vc, map: o.grain ? grainTex() : null });
  snapPatch(m); matCache.set(k, m); return m;
}
function add(geo, mat, x = 0, y = 0, z = 0, parent = world) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
}
// jitter a geometry's vertices so nothing looks machined
function rough(geo, amt, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = h2(p.getX(i) * 3.1 + seed, p.getY(i) * 2.7 + p.getZ(i) * 1.9) - .5;
    p.setXYZ(i, p.getX(i) * (1 + k * amt), p.getY(i) * (1 + k * amt * .5), p.getZ(i) * (1 + k * amt));
  }
  geo.computeVertexNormals(); return geo;
}

// ------------------------------------------------------------ terrain
function heightAt(env, x, z) {
  const r = Math.hypot(x, z), out = sstep(8, 15, r);
  switch (env) {
    case "rock":  return out * (fbm(x * .07, z * .07) * 5 + Math.round(fbm(x * .03 + 9, z * .03) * 4) * 1.4 * sstep(18, 30, r));
    case "oasis": return -1.0 * sstep(6, 7.5, r) * (1 - sstep(10.5, 13.5, r)) + sstep(11, 17, r) * (Math.sin(x * .22 + z * .1) * 1.1 + fbm(x * .06, z * .06) * 4.5);
    case "cave":  return out * fbm(x * .12, z * .12) * 3.2;
    case "frost": return out * (fbm(x * .06, z * .06) * 4 + sstep(22, 36, r) * 5);
    case "grove": return out * (fbm(x * .05, z * .05) * 5.5 - 1 + sstep(24, 38, r) * 4);
    case "tide":  return -2.6 * sstep(8.5, 17, r) + fbm(x * .15, z * .15) * .35 * sstep(6, 9, r);
    case "ember": return -1.5 * sstep(7.4, 8.8, r) * (1 - sstep(11.5, 13.5, r)) + sstep(12.5, 19, r) * (fbm(x * .08, z * .08) * 5 + .6) + sstep(22, 38, r) * 11;
    case "marsh": return out * ((fbm(x * .13, z * .13) - .52) * 2.6 + sstep(28, 42, r) * 3);
    case "ruins": return fbm(x * .14, z * .14) * .5 * sstep(7, 10, r) * (1 - sstep(13, 16, r)) - sstep(15.5, 20, r) * 26;
    case "neon":  return -sstep(17, 19, r) * 40;
  }
  return 0;
}
function buildGround(env) {
  const geo = new THREE.PlaneGeometry(120, 120, 60, 60).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const [c1, c2] = VENUE[env].ground.map(c => new THREE.Color(c)), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = heightAt(env, x, z);
    p.setY(i, y);
    c.copy(c1).lerp(c2, Math.min(1, Math.max(0, fbm(x * .15 + 4, z * .15) * 1.3 - .15 + y * .05)));
    if (env === "oasis" && y < -.3) c.lerp(new THREE.Color("#7fb68a"), .6);
    if (env === "tide" && y < -.2) c.lerp(new THREE.Color("#c9a877"), .5);
    if (env === "ember" && y < -.35) c.lerp(new THREE.Color("#a8360c"), .7);
    if (env === "marsh" && y < -.1) c.lerp(new THREE.Color("#2c4034"), .6);
    if (env === "ruins" && y < -1) c.lerp(new THREE.Color("#8a8478"), .85);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const g = add(geo, M("#ffffff", { vc: 1, grain: 1 }));
  geo.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 40; });
  return g;
}
// place n things on a ring, on the terrain
function scatter(env, n, rMin, rMax, seed, fn) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = rMin + r() * (rMax - rMin), x = Math.cos(a) * d, z = Math.sin(a) * d;
    fn(x, heightAt(env, x, z), z, r, i);
  }
}

// ------------------------------------------------------------ props
function boulder(x, y, z, s, color, seed) {
  const m = add(rough(new THREE.IcosahedronGeometry(s, 0), .5, seed), M(color, { grain: 1 }), x, y + s * .3, z);
  m.rotation.set(seed, seed * 2, 0); m.scale.y = .7; return m;
}
function palm3(x, y, z, hgt, r) {
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  const lean = (r() - .5) * 1.2, dir = r() * 6.283;
  for (let k = 0; k < 6; k++) {
    const f = k / 6, seg = add(new THREE.CylinderGeometry(.16 - f * .06, .19 - f * .06, hgt / 6 + .05, 5), M("#8a6844"), Math.cos(dir) * lean * f * f * hgt * .3, hgt * (f + 1 / 12), Math.sin(dir) * lean * f * f * hgt * .3, g);
    seg.rotation.z = -lean * f * .35;
  }
  const top = new THREE.Group(); top.position.set(Math.cos(dir) * lean * hgt * .3, hgt, Math.sin(dir) * lean * hgt * .3); g.add(top);
  for (let k = 0; k < 8; k++) {
    const piv = new THREE.Group(); piv.rotation.y = k * .785 + r() * .3; top.add(piv);
    const leaf = add(new THREE.ConeGeometry(.42, hgt * .55, 4).translate(0, hgt * .275, 0), M(k % 2 ? "#2f7a4c" : "#3f9558", { side: THREE.DoubleSide }), 0, 0, 0, piv);
    leaf.scale.z = .12; leaf.rotation.z = -1.15 - r() * .5;
  }
  tickers.push(t => { top.rotation.z = Math.sin(t * .8 + x) * .05; });
}
function pine3(x, y, z, hgt, snow) {
  add(new THREE.CylinderGeometry(hgt * .04, hgt * .06, hgt * .2, 5), M("#5a4030"), x, y + hgt * .1, z);
  for (let k = 0; k < 3; k++) {
    add(new THREE.ConeGeometry(hgt * (.3 - k * .07), hgt * .42, 6), M(k % 2 ? "#2c6a4a" : "#24583e"), x, y + hgt * (.36 + k * .22), z);
    if (snow) add(new THREE.ConeGeometry(hgt * (.2 - k * .05), hgt * .2, 6), M("#f4fbff"), x, y + hgt * (.48 + k * .22), z);
  }
}
function tree3(x, y, z, hgt, seed) {
  add(new THREE.CylinderGeometry(hgt * .05, hgt * .08, hgt * .5, 5), M("#5a4030"), x, y + hgt * .25, z);
  const r = rng(seed);
  for (let k = 0; k < 3; k++)
    add(rough(new THREE.IcosahedronGeometry(hgt * (.26 + r() * .1), 0), .3, seed + k), M(["#3a8a4c", "#4c9c50", "#2f7a44"][k]), x + (r() - .5) * hgt * .3, y + hgt * (.58 + k * .12), z + (r() - .5) * hgt * .3);
}
function butte3(x, y, z, w, hgt, seed) {
  const cols = ["#b85a36", "#9c4a30", "#c8683f", "#e08a55"];
  let yy = y - 1;
  for (let k = 0; k < 4; k++) {
    const hh = (hgt + 1) * [.4, .25, .22, .13][k], rb = w * (1 - k * .13), rt_ = w * (1 - k * .13 - .09);
    const m = add(rough(new THREE.CylinderGeometry(rt_, rb, hh, 7), .18, seed + k), M(cols[k], { grain: 1 }), x, yy + hh / 2, z);
    m.rotation.y = seed + k; yy += hh;
  }
}
function crystal3(x, y, z, s, color, r) {
  for (let k = 0; k < 3; k++) {
    const m = add(new THREE.OctahedronGeometry(s * (.35 + r() * .3), 0), M(color, { glow: 1 }), x + (r() - .5) * s, y + s * .6, z + (r() - .5) * s);
    m.scale.y = 2.6; m.rotation.set((r() - .5) * .7, r() * 3, (r() - .5) * .7);
  }
  add(new THREE.SphereGeometry(s * 2.2, 8, 6), M(color, { glow: 1, add: 1, opacity: .07 }), x, y + s * .7, z);
}

function deadTree3(x, y, z, hgt, r) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = r() * 6.283; world.add(g);
  add(new THREE.CylinderGeometry(hgt * .03, hgt * .07, hgt, 5), M("#1e1a1c"), 0, hgt / 2, 0, g);
  for (let k = 0; k < 4; k++) {
    const len = hgt * (.25 + r() * .3), b = add(new THREE.CylinderGeometry(hgt * .012, hgt * .03, len, 4).translate(0, len / 2, 0), M("#1e1a1c"), 0, hgt * (.45 + k * .13), 0, g);
    b.rotation.set(0, k * 1.9 + r(), .7 + r() * .5); b.rotation.order = "YXZ";
  }
}
function cypress3(x, y, z, hgt, r) {
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  add(new THREE.CylinderGeometry(hgt * .045, hgt * .12, hgt * .8, 6), M("#4a4034"), 0, hgt * .4, 0, g);
  for (let k = 0; k < 5; k++) {                                  // flared root legs
    const a = k * 1.257 + r(), leg = add(new THREE.CylinderGeometry(hgt * .02, hgt * .035, hgt * .3, 4), M("#3e3428"), Math.cos(a) * hgt * .11, hgt * .08, Math.sin(a) * hgt * .11, g);
    leg.rotation.set(Math.sin(a) * .55, 0, -Math.cos(a) * .55);
  }
  const top = new THREE.Group(); top.position.y = hgt * .8; g.add(top);
  for (let k = 0; k < 4; k++) {
    const m = add(rough(new THREE.IcosahedronGeometry(hgt * (.2 + r() * .12), 0), .3, k + x), M(["#3c5a3a", "#2c4a34", "#476a40", "#335238"][k]), (r() - .5) * hgt * .4, (r() - .3) * hgt * .16, (r() - .5) * hgt * .4, top);
    m.scale.y = .5;
  }
  for (let k = 0; k < 7; k++) {                                  // hanging moss
    const a = r() * 6.283, d = hgt * (.12 + r() * .22), len = hgt * (.14 + r() * .2);
    add(new THREE.BoxGeometry(.07, len, .07), M("#8aa070"), Math.cos(a) * d, -len / 2 - hgt * .02, Math.sin(a) * d, top);
  }
  tickers.push(t => { top.rotation.z = Math.sin(t * .6 + x) * .025; });
}
function column3(x, y, z, hgt, whole, seed) {
  const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  add(new THREE.BoxGeometry(1.7, .35, 1.7), M("#c9c4a6", { grain: 1 }), 0, .17, 0, g);
  const n = Math.max(1, Math.round(hgt / 1.5));
  for (let k = 0; k < n; k++)
    add(new THREE.CylinderGeometry(.56, .6, hgt / n, 10), M(k % 2 ? "#d8d2bc" : "#cfc8b0", { grain: 1 }), (h2(seed, k) - .5) * .07, .35 + hgt / n * (k + .5), (h2(k, seed) - .5) * .07, g).rotation.y = seed + k;
  if (whole) { add(new THREE.BoxGeometry(1.6, .3, 1.6), M("#d8d2bc", { grain: 1 }), 0, .5 + hgt, 0, g); add(new THREE.CylinderGeometry(.8, .58, .3, 10), M("#cfc8b0", { grain: 1 }), 0, .35 + hgt - .15, 0, g); }
  else add(rough(new THREE.IcosahedronGeometry(.5, 0), .5, seed), M("#cfc8b0", { grain: 1 }), .1, .3 + hgt, 0, g).scale.y = .5;
  return g;
}
const winMats = new Map();
function windowMat(time) {                                       // one tiling sheet of lit and unlit windows per hour
  if (winMats.has(time)) return winMats.get(time);
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), r = rng(time.length * 31 + 5), LIT = ["#ffd890", "#fff0c0", "#9ad8ff", "#ffb0e0"];
  g.fillStyle = "#000"; g.fillRect(0, 0, 64, 64);
  const p = time === "day" ? 0 : time === "dusk" ? .38 : .56;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = r() < p ? LIT[(r() * 4) | 0] : time === "day" ? "#3c5a78" : "#0c1020";
    g.fillRect(x * 8 + 2, y * 8 + 2, 5, 5);
  }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const m = snapPatch(new THREE.MeshLambertMaterial({ color: "#3a4058", emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: time === "day" ? .55 : 1, flatShading: true }));
  winMats.set(time, m); return m;
}
function tower3(x, z, w, d, top, time, r) {
  const hgt = top + 42, geo = new THREE.BoxGeometry(w, hgt, d), uv = geo.attributes.uv;
  const nu = Math.max(1, Math.round(Math.max(w, d) / 2.4)) / 8, nv = Math.max(1, Math.round(hgt / 2.6)) / 8;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * nu, uv.getY(i) * nv);
  add(geo, windowMat(time), x, top - hgt / 2, z).rotation.y = Math.atan2(x, z);
  if (r() < .6) {                                                // a lit crown
    const col = ["#ff3ad0", "#3af0ff", "#ffe14a", "#7dffb6"][(r() * 4) | 0];
    add(new THREE.BoxGeometry(w + .3, .35, d + .3), M(col, { glow: 1 }), x, top + .2, z).rotation.y = Math.atan2(x, z);
  }
  if (r() < .35) add(new THREE.CylinderGeometry(.08, .16, 7, 4), M("#8088a0"), x, top + 3.5, z);
}

// ------------------------------------------------------------ particles
function particles(n, box, color, size, vel, wobble, additive, seed) {
  const r = rng(seed), base = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) base.set([(r() - .5) * box[0], r() * box[1], (r() - .5) * box[2]], i * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3));
  const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: additive ? .95 : .8, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; world.add(pts);
  if (reduce) return pts;
  tickers.push(t => {
    const p = geo.attributes.position.array;
    for (let i = 0; i < n; i++) {
      const j = i * 3, ph = i * 1.7;
      p[j]     = ((base[j] + vel[0] * t + box[0] * 50.5) % box[0]) - box[0] / 2 + Math.sin(t * .7 + ph) * wobble;
      p[j + 1] = ((base[j + 1] + vel[1] * t) % box[1] + box[1]) % box[1] + Math.cos(t * .9 + ph) * wobble * .5;
      p[j + 2] = ((base[j + 2] + vel[2] * t + box[2] * 50.5) % box[2]) - box[2] / 2 + Math.cos(t * .6 + ph) * wobble;
    }
    geo.attributes.position.needsUpdate = true;
    if (additive) mat.opacity = .55 + .4 * Math.sin(t * 2.3);
  });
  return pts;
}

// ------------------------------------------------------------ world
function buildWorld() {
  const env = A.state.env, time = A.state.time, L = LIGHT[time], sky = SKY[env][time].map(c => new THREE.Color(c)), V = VENUE[env];
  if (world) { scene.remove(world); world.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  tickers.length = 0;
  world = new THREE.Group(); world.scale.setScalar(F); scene.add(world);
  const cave = env === "cave", marsh = env === "marsh";
  scene.background = sky[2].clone();
  scene.fog = new THREE.Fog(sky[2].clone(), (cave ? 14 : marsh ? 13 : 26) * F, (cave ? 44 : marsh ? 56 : 78) * F);

  // sky dome, graded by height
  const dome = new THREE.SphereGeometry(90, 24, 14), dp = dome.attributes.position, dc = new Float32Array(dp.count * 3), tmp = new THREE.Color();
  for (let i = 0; i < dp.count; i++) {
    const h = Math.max(0, dp.getY(i) / 90);
    tmp.copy(sky[2]).lerp(sky[1], Math.min(1, h * 2.6)).lerp(sky[0], sstep(.3, .9, h));
    dc.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  dome.setAttribute("color", new THREE.BufferAttribute(dc, 3));
  world.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));

  const sunDir = new THREE.Vector3(...L.dir).normalize();
  world.add(new THREE.HemisphereLight(sky[1], new THREE.Color(V.ground[1]), L.hemi * (cave ? .55 : 1)));
  const sun = new THREE.DirectionalLight(L.sun, L.sunI * (cave ? .35 : 1)); sun.position.copy(sunDir).multiplyScalar(30); world.add(sun);
  if (!cave) {
    const disc = add(new THREE.CircleGeometry(time === "dusk" ? 7 : 4.5, 24), new THREE.MeshBasicMaterial({ color: time === "night" ? "#eef3ff" : time === "dusk" ? "#ffd9a0" : "#fffbe6", fog: false }));
    disc.position.copy(sunDir).multiplyScalar(84); disc.lookAt(0, 0, 0);
    const hal = add(new THREE.CircleGeometry(time === "dusk" ? 24 : 15, 24), new THREE.MeshBasicMaterial({ color: L.sun, fog: false, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }));
    hal.position.copy(sunDir).multiplyScalar(85); hal.lookAt(0, 0, 0);
    if (time !== "day") {
      const n = time === "night" ? 500 : 120, sp = new Float32Array(n * 3), r = rng(5);
      for (let i = 0; i < n; i++) { const a = r() * 6.283, e = Math.asin(.08 + r() * .9); sp.set([Math.cos(a) * Math.cos(e) * 86, Math.sin(e) * 86, Math.sin(a) * Math.cos(e) * 86], i * 3); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
      world.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: "#ffffff", size: .9, sizeAttenuation: true, fog: false, transparent: true, opacity: .9 })));
    }
  }

  buildGround(env);

  // the dais: a worn stone platform with a lit rim — where the party stands
  add(rough(new THREE.CylinderGeometry(5.9, 6.3, .5, 28), .03, 1), M(V.dais, { grain: 1 }), 0, DAIS_Y - .25, 0);
  add(new THREE.CylinderGeometry(4.6, 4.6, .04, 28), M(V.dais, { grain: 1 }), 0, DAIS_Y + .012, 0);
  const ring = add(new THREE.TorusGeometry(5.25, .07, 5, 48).rotateX(Math.PI / 2), M(V.ring, { glow: 1, opacity: .9 }), 0, DAIS_Y + .04, 0);
  const ring2 = add(new THREE.TorusGeometry(4.62, .03, 4, 48).rotateX(Math.PI / 2), M(V.ring, { glow: 1, opacity: .5 }), 0, DAIS_Y + .04, 0);
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    add(new THREE.BoxGeometry(.5, .5, .32), M(V.dais, { grain: 1 }), Math.cos(a) * 6.05, DAIS_Y - .05, Math.sin(a) * 6.05).rotation.y = -a;
  }
  tickers.push(t => { ring.scale.setScalar(1 + Math.sin(t * 1.6) * .004); ring2.rotation.y = t * .1; });

  if (env === "rock") {
    scatter(env, 11, 19, 40, 3, (x, y, z, r, i) => butte3(x, y, z, 3 + r() * 4, 6 + r() * 11, i * 7.3));
    scatter(env, 26, 8, 22, 4, (x, y, z, r, i) => boulder(x, y, z, .4 + r() * 1.3, r() < .5 ? "#8e5536" : "#b9683f", i));
    scatter(env, 12, 11, 24, 6, (x, y, z, r) => {
      const hh = 1.4 + r() * 1.8;
      add(new THREE.CylinderGeometry(.17, .2, hh, 6), M("#3f7a4a"), x, y + hh / 2, z);
      add(new THREE.CylinderGeometry(.11, .11, hh * .4, 5), M("#3f7a4a"), x + .36, y + hh * .62, z);
      add(new THREE.CylinderGeometry(.11, .11, hh * .3, 5), M("#3f7a4a"), x - .34, y + hh * .5, z);
      add(new THREE.BoxGeometry(.9, .13, .13), M("#3f7a4a"), x, y + hh * .42, z);
    });
    const arch = add(rough(new THREE.TorusGeometry(4.2, 1.1, 5, 9, Math.PI), .25, 2), M("#a84e30", { grain: 1 }), -13, heightAt(env, -13, -11) - .4, -11); arch.rotation.y = .6;
    particles(140, [44, 7, 44], "#ffe2b4", .09, [.9, .02, .25], .4, false, 8);
  }
  if (env === "oasis") {
    const water = add(new THREE.CircleGeometry(13.2, 40).rotateX(-Math.PI / 2), M("#2fb6c4", { opacity: .78 }), 0, -.22, 0);
    const sheen = add(new THREE.RingGeometry(6.5, 7.1, 40).rotateX(-Math.PI / 2), M("#ffffff", { glow: 1, opacity: .35 }), 0, -.2, 0);
    tickers.push(t => { water.position.y = -.22 + Math.sin(t * .9) * .025; sheen.scale.setScalar(1 + (t * .12 % 1) * .8); sheen.material.opacity = .35 * (1 - (t * .12 % 1)); });
    scatter(env, 13, 12.8, 17, 12, (x, y, z, r) => palm3(x, y, z, 3.6 + r() * 3, r));
    scatter(env, 60, 11.6, 13.4, 13, (x, y, z, r) => { const m = add(new THREE.ConeGeometry(.05, .7 + r() * .9, 3), M("#3f8a55"), x, y + .35, z); m.rotation.z = (r() - .5) * .4; });
    scatter(env, 10, 14, 26, 14, (x, y, z, r, i) => boulder(x, y, z, .4 + r() * .8, "#c9a070", i));
    particles(90, [34, 5, 34], A.state.time === "day" ? "#ffffff" : "#e8ff80", A.state.time === "day" ? .06 : .16, [.1, .05, .06], .9, A.state.time !== "day", 9);
  }
  if (cave) {
    const shell = add(rough(new THREE.SphereGeometry(30, 18, 12), .12, 4), M("#2a1f52", { side: THREE.BackSide, grain: 1 }), 0, 2, 0); shell.scale.y = .62;
    const lc = time === "day" ? "#fff4c8" : time === "dusk" ? "#ffa25e" : "#9cc0ff";
    add(new THREE.CircleGeometry(3.4, 14).rotateX(Math.PI / 2), M(lc, { glow: 1 }), 2, 19.2, -3);
    const shaft = add(new THREE.CylinderGeometry(3.2, 6.4, 19, 16, 1, true), M(lc, { glow: 1, add: 1, opacity: .1, side: THREE.DoubleSide }), 1, 9.8, -1.5);
    const key = new THREE.SpotLight(lc, 260 * LF, 40 * F, .5, .7, 1.4); key.position.set(2, 19, -3); key.target.position.set(0, 0, 0); world.add(key, key.target);
    tickers.push(t => { shaft.material.opacity = .08 + Math.sin(t * .7) * .025; });
    scatter(env, 46, 3, 24, 21, (x, _y, z, r) => { const hh = 1.5 + r() * 6, top = 2 + 18.6 * Math.sqrt(Math.max(.05, 1 - (x * x + z * z) / 900)); add(new THREE.ConeGeometry(.3 + r() * .5, hh, 5).rotateX(Math.PI), M("#3a2c6a", { grain: 1 }), x, top - hh / 2, z); });
    scatter(env, 30, 8, 24, 22, (x, y, z, r) => { const hh = .8 + r() * 3.6; add(new THREE.ConeGeometry(.3 + r() * .5, hh, 5), M("#3a2c6a", { grain: 1 }), x, y + hh / 2 - .1, z); });
    const GEMS = ["#5ff0ff", "#c08cff", "#7dffb6"];
    scatter(env, 12, 7.6, 15, 23, (x, y, z, r, i) => {
      crystal3(x, y, z, .5 + r() * .7, GEMS[i % 3], r);
      if (i < 4) { const pl = new THREE.PointLight(GEMS[i % 3], 26 * LF, 13 * F, 1.6); pl.position.set(x, y + 1.2, z); world.add(pl); tickers.push(t => { pl.intensity = (22 + Math.sin(t * 1.3 + i * 2) * 9) * LF; }); }
    });
    add(new THREE.CircleGeometry(4.2, 20).rotateX(-Math.PI / 2), M("#3cc8e6", { glow: 1, opacity: .4 }), -9.5, heightAt(env, -9.5, 5) + .25, 5).scale.z = .6;
    particles(60, [3, 18, 3], "#bfeaff", .09, [0, -6, 0], .0, false, 10).position.set(-9.5, 0, 5);
    particles(90, [22, 12, 22], "#fff6d8", .05, [.04, .1, .03], .6, true, 11);
  }
  if (env === "frost") {
    scatter(env, 12, 30, 48, 31, (x, y, z, r, i) => {
      const hh = 14 + r() * 14, w = 7 + r() * 5;
      add(rough(new THREE.ConeGeometry(w, hh, 6), .22, i), M("#5a7fb8", { grain: 1 }), x, y + hh / 2 - 2, z);
      add(rough(new THREE.ConeGeometry(w * .46, hh * .44, 6), .22, i), M("#f4fbff"), x, y + hh * .79 - 2, z);
    });
    scatter(env, 22, 8.4, 20, 32, (x, y, z, r) => {
      const hh = 1.2 + r() * 4.6, m = add(new THREE.ConeGeometry(hh * .17, hh, 4), M("#9fd8f0", { opacity: .82 }), x, y + hh / 2 - .1, z);
      m.rotation.set((r() - .5) * .3, r() * 3, (r() - .5) * .3);
    });
    scatter(env, 26, 11, 28, 33, (x, y, z, r) => pine3(x, y, z, 2.4 + r() * 3, true));
    add(new THREE.CircleGeometry(3.6, 18).rotateX(-Math.PI / 2), M("#9fd8f0", { opacity: .8 }), 9.5, .04, 4).scale.z = .7;
    if (time === "night") {
      ["#63ffb0", "#5fd8ff", "#c08cff"].forEach((col, b) => {
        const geo = new THREE.PlaneGeometry(90, 13, 48, 1), rib = add(geo, M(col, { glow: 1, add: 1, opacity: .16, side: THREE.DoubleSide }), 0, 30 + b * 6, -44 + b * 7);
        const p = geo.attributes.position, bx = Float32Array.from(p.array);
        tickers.push(t => { for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(bx[i * 3] * .12 + t * .35 + b * 2) * 5 + Math.sin(bx[i * 3] * .31 - t * .5) * 1.6); p.needsUpdate = true; rib.material.opacity = .12 + Math.sin(t * .5 + b) * .05; });
      });
    }
    particles(420, [40, 16, 40], "#ffffff", .13, [.5, -1.6, .2], .5, false, 12);
  }
  if (env === "grove") {
    scatter(env, 54, 10, 34, 41, (x, y, z, r, i) => r() < .35 ? pine3(x, y, z, 3 + r() * 4, false) : tree3(x, y, z, 3 + r() * 3.6, i * 3 + 1));
    scatter(env, 14, 7.4, 18, 42, (x, y, z, r, i) => { boulder(x, y, z, .35 + r() * .7, "#7c8a86", i); add(new THREE.SphereGeometry(.3 + r() * .3, 5, 3), M("#62b060"), x, y + .5, z).scale.y = .4; });
    const fr = rng(43), n = 520, fp = new Float32Array(n * 3), fc = new Float32Array(n * 3), FL = ["#ff7aa8", "#ffe066", "#ffffff", "#b48cff"].map(c => new THREE.Color(c));
    for (let i = 0; i < n; i++) { const a = fr() * 6.283, d = 6.8 + fr() * 17, x = Math.cos(a) * d, z = Math.sin(a) * d; fp.set([x, heightAt(env, x, z) + .14, z], i * 3); const c = FL[i % 4]; fc.set([c.r, c.g, c.b], i * 3); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(fp, 3)); fg.setAttribute("color", new THREE.BufferAttribute(fc, 3));
    world.add(new THREE.Points(fg, new THREE.PointsMaterial({ size: .16, vertexColors: true })));
    scatter(env, 160, 6.6, 20, 44, (x, y, z, r) => { add(new THREE.ConeGeometry(.07, .35 + r() * .5, 3), M(r() < .5 ? "#3f9a48" : "#8bd86a"), x, y + .2, z); });
    if (time === "night") particles(110, [34, 5, 34], "#d8ff70", .17, [.08, .04, .05], 1.1, true, 13);
    else particles(130, [36, 9, 36], "#ffc0d6", .1, [.8, -.35, .3], .7, false, 13);
  }
  if (env === "tide") {
    const sg = new THREE.PlaneGeometry(200, 200, 44, 44).rotateX(-Math.PI / 2), sea = add(sg, M("#2a8fc4", { opacity: .86 }), 0, -.55, 0), sp = sg.attributes.position;
    if (!reduce) tickers.push(t => { for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i); sp.setY(i, Math.sin(x * .16 + t * 1.1) * .16 + Math.cos(z * .2 + t * .8) * .13); } sp.needsUpdate = true; sg.computeVertexNormals(); });
    const foam = add(new THREE.RingGeometry(10.2, 10.7, 48).rotateX(-Math.PI / 2), M("#ffffff", { glow: 1, opacity: .7 }), 0, -.36, 0);
    tickers.push(t => { foam.scale.setScalar(1 + Math.sin(t * .8) * .035); });
    scatter(env, 9, 24, 44, 51, (x, _y, z, r, i) => {
      const hh = 5 + r() * 9, w = 1.6 + r() * 2.4;
      add(rough(new THREE.CylinderGeometry(w * .55, w, hh, 6), .3, i), M("#5c5a70", { grain: 1 }), x, hh / 2 - 2.4, z);
      add(new THREE.CylinderGeometry(w * .6, w * .6, .22, 6), M("#6aa860"), x, hh - 2.36, z);
    });
    scatter(env, 12, 6.8, 9.4, 52, (x, y, z, r, i) => boulder(x, y, z, .3 + r() * .7, "#77758c", i));
    const lx = -17, lz = -15;                                    // lighthouse on its own rock
    add(rough(new THREE.CylinderGeometry(3.2, 4.6, 3.2, 7), .2, 9), M("#55546a", { grain: 1 }), lx, .3, lz);
    add(new THREE.CylinderGeometry(.8, 1.2, 6.4, 10), M("#f4f0e6"), lx, 5.1, lz);
    add(new THREE.CylinderGeometry(1.0, 1.08, 1.1, 10), M("#d8483e"), lx, 4.4, lz);
    add(new THREE.CylinderGeometry(.62, .62, .9, 8), M("#fff0b0", { glow: 1 }), lx, 8.75, lz);
    add(new THREE.ConeGeometry(.95, .8, 8), M("#d8483e"), lx, 9.6, lz);
    if (time !== "day") {
      const piv = new THREE.Group(); piv.position.set(lx, 8.75, lz); world.add(piv);
      add(new THREE.ConeGeometry(3, 34, 10, 1, true).rotateZ(Math.PI / 2).translate(17, 0, 0), M("#fff0b0", { glow: 1, add: 1, opacity: .13, side: THREE.DoubleSide }), 0, 0, 0, piv);
      tickers.push(t => { piv.rotation.y = t * .5; });
    }
    particles(70, [30, 2.4, 30], "#ffffff", .08, [.3, .5, .2], .4, false, 14);
  }
  if (env === "ember") {
    add(new THREE.RingGeometry(6.5, 14.4, 48).rotateX(-Math.PI / 2), M("#ff5a14", { glow: 1 }), 0, -.55, 0);
    const hot = add(new THREE.RingGeometry(7.6, 13, 48).rotateX(-Math.PI / 2), M("#ffd23a", { glow: 1, add: 1, opacity: .3 }), 0, -.53, 0);
    const crust = new THREE.Group(); world.add(crust);                                  // cooled plates drifting on the flow
    scatter(env, 30, 8.2, 12.6, 61, (x, _y, z, r, i) => { const m = add(rough(new THREE.CylinderGeometry(.5 + r() * .9, .5 + r() * .9, .1, 5), .4, i), M("#2a2024"), x, -.5, z, crust); m.rotation.y = r() * 6; });
    tickers.push(t => { crust.rotation.y = t * .025; hot.material.opacity = .22 + Math.sin(t * 1.1) * .1; });
    const vx = -24, vz = -31, vy = heightAt(env, vx, vz) - 3;                            // the volcano on the rim
    add(rough(new THREE.CylinderGeometry(3.6, 17, 24, 9), .2, 6), M("#33282c", { grain: 1 }), vx, vy + 12, vz);
    add(new THREE.CircleGeometry(3.3, 9).rotateX(-Math.PI / 2), M("#ff7a2a", { glow: 1 }), vx, vy + 24.05, vz);
    add(new THREE.SphereGeometry(7, 10, 8), M("#ff7a2a", { glow: 1, add: 1, opacity: .14 }), vx, vy + 25, vz);
    const flow = add(new THREE.BoxGeometry(.9, 22, .3), M("#ff8a30", { glow: 1 }), vx + 4.6, vy + 13.6, vz + 7.6); flow.rotation.set(.5, .54, 0); flow.rotation.order = "YXZ";
    particles(70, [9, 20, 9], "#5a4a50", .9, [.5, 2.2, .2], 1.2, false, 62).position.set(vx, vy + 24, vz);
    scatter(env, 15, 14, 25, 63, (x, y, z, r) => {                                      // basalt columns
      for (let k = 0; k < 5; k++) { const hh = 1 + r() * 4.4; add(new THREE.CylinderGeometry(.5, .5, hh, 6), M(k % 2 ? "#2e2a30" : "#3c3438", { grain: 1 }), x + (r() - .5) * 1.8, y + hh / 2 - .3, z + (r() - .5) * 1.8); }
    });
    scatter(env, 22, 13.5, 27, 64, (x, y, z, r, i) => boulder(x, y, z, .4 + r() * 1.2, "#2a2226", i));
    scatter(env, 9, 14.5, 25, 65, (x, y, z, r) => deadTree3(x, y, z, 3 + r() * 3, r));
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094 + .5, pl = new THREE.PointLight("#ff6a20", 30 * LF, 17 * F, 1.6); pl.position.set(Math.cos(a) * 10, .8, Math.sin(a) * 10); world.add(pl);
      tickers.push(t => { pl.intensity = (26 + Math.sin(t * 2.1 + k * 2) * 8 + Math.sin(t * 5.3 + k) * 3) * LF; });
    }
    particles(170, [42, 11, 42], "#ffb040", .11, [.15, 1.3, .1], .5, true, 66);
    particles(110, [44, 12, 44], "#9a8a8a", .07, [.4, -.5, .2], .6, false, 67);
  }
  if (marsh) {
    const water = add(new THREE.CircleGeometry(72, 40).rotateX(-Math.PI / 2), M("#2f5a50", { opacity: .84 }), 0, -.2, 0);
    tickers.push(t => { water.position.y = -.2 + Math.sin(t * .6) * .015; });
    scatter(env, 28, 10, 36, 71, (x, y, z, r) => cypress3(x, Math.max(y, -.5), z, 4.5 + r() * 5, r));
    scatter(env, 110, 8.6, 26, 72, (x, y, z, r, i) => {                                 // lily pads on open water
      if (y > -.32) return;
      const pad = add(new THREE.CircleGeometry(.28 + r() * .34, 7, 0, 5.6).rotateX(-Math.PI / 2), M(i % 2 ? "#5c9a4c" : "#4a8444", { side: THREE.DoubleSide }), x, -.17, z); pad.rotation.y = r() * 6;
      if (i % 4 === 0) add(new THREE.ConeGeometry(.12, .2, 5).rotateX(Math.PI), M(i % 8 ? "#ff9ac0" : "#fff6e0"), x, -.05, z);
    });
    scatter(env, 120, 7.6, 22, 73, (x, y, z, r) => {                                    // cattails along the shallows
      if (y > .25 || y < -.6) return;
      const hh = 1 + r() * 1.3;
      add(new THREE.CylinderGeometry(.025, .035, hh, 4), M("#6a8a48"), x, Math.max(y, -.2) + hh / 2, z).rotation.z = (r() - .5) * .2;
      add(new THREE.CylinderGeometry(.07, .07, .32, 5), M("#5a3c28"), x, Math.max(y, -.2) + hh, z);
    });
    const ba = .62, bx = Math.cos(ba), bz = Math.sin(ba);                               // a boardwalk out over the water
    for (let k = 0; k < 17; k++) {
      const d = 6.5 + k * .56, pr = h2(k, 3);
      add(new THREE.BoxGeometry(.44, .08, 1.7), M(k % 2 ? "#7a6248" : "#6a543e", { grain: 1 }), bx * d, .14 + pr * .03, bz * d).rotation.y = -ba + (pr - .5) * .12;
      if (k % 4 === 1) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.08, .08, 1.5, 5), M("#4a3a2c"), bx * d - bz * s * .8, -.4, bz * d + bx * s * .8);
    }
    const lx = bx * 16.2 - bz * .9, lz = bz * 16.2 + bx * .9, warm = time === "day" ? "#fff2c0" : "#ffc870";
    add(new THREE.CylinderGeometry(.07, .09, 2.6, 5), M("#4a3a2c"), lx, .9, lz);
    add(new THREE.BoxGeometry(.34, .42, .34), M(warm, { glow: 1 }), lx, 2.3, lz);
    add(new THREE.ConeGeometry(.34, .25, 4), M("#3a2c22"), lx, 2.63, lz).rotation.y = .785;
    if (time !== "day") {
      const pl = new THREE.PointLight("#ffb860", 34 * LF, 15 * F, 1.5); pl.position.set(lx, 2.3, lz); world.add(pl);
      tickers.push(t => { pl.intensity = (30 + Math.sin(t * 3.1) * 4) * LF; });
    }
    for (let k = 0; k < 12; k++) {                                                      // mist banks lying on the water
      const a = h2(k, 9) * 6.283, d = 9 + h2(9, k) * 22, m = add(new THREE.CircleGeometry(4 + h2(k, k) * 5, 12).rotateX(-Math.PI / 2), M("#dcebe0", { glow: 1, opacity: .1, side: THREE.DoubleSide }), Math.cos(a) * d, .3 + k * .07, Math.sin(a) * d);
      m.scale.z = .5; const x0 = m.position.x;
      tickers.push(t => { m.position.x = x0 + Math.sin(t * .08 + k) * 4; });
    }
    if (time === "day") particles(60, [34, 3, 34], "#9ff0ff", .07, [.5, .02, .3], 1.4, false, 74);
    else particles(130, [38, 4.5, 38], "#d8ff70", .16, [.06, .03, .05], 1.1, true, 74);
    if (time === "night") for (let k = 0; k < 3; k++) {                                 // will-o'-the-wisps
      const a = k * 2.2 + 1.9, d = 11 + k * 2.5, wisp = add(new THREE.SphereGeometry(.22, 6, 5), M("#9fe8ff", { glow: 1 }), Math.cos(a) * d, 1, Math.sin(a) * d);
      add(new THREE.SphereGeometry(.8, 8, 6), M("#9fe8ff", { glow: 1, add: 1, opacity: .16 }), 0, 0, 0, wisp);
      const pl = new THREE.PointLight("#7fd8ff", 12 * LF, 9 * F, 1.6); wisp.add(pl);
      tickers.push(t => { wisp.position.y = 1 + Math.sin(t * .9 + k * 2) * .45; wisp.position.x = Math.cos(a + Math.sin(t * .2 + k) * .25) * d; wisp.position.z = Math.sin(a + Math.sin(t * .2 + k) * .25) * d; });
    }
  }
  if (env === "ruins") {
    const cc = "#" + sky[2].clone().lerp(new THREE.Color("#ffffff"), time === "night" ? .22 : .6).getHexString();
    add(new THREE.CircleGeometry(96, 32).rotateX(-Math.PI / 2), M(cc, { glow: 1 }), 0, -9.5, 0);       // the cloud sea
    const puffs = new THREE.Group(); world.add(puffs);
    scatter(env, 54, 19, 74, 81, (x, _y, z, r, i) => { const m = add(rough(new THREE.IcosahedronGeometry(4 + r() * 7, 1), .25, i), M(time === "night" ? "#8a90c8" : "#ffffff"), x, -9.5 + r() * 2.4, z, puffs); m.scale.y = .32; });
    tickers.push(t => { puffs.rotation.y = t * .008; });
    for (let k = 0; k < 11; k++) {                                                      // a broken colonnade
      const a = k / 11 * 6.283 + .28, whole = [0, 3, 4, 8].includes(k);
      if (k === 6) continue;
      column3(Math.cos(a) * 11.6, heightAt(env, Math.cos(a) * 11.6, Math.sin(a) * 11.6) - .1, Math.sin(a) * 11.6, whole ? 5.6 : 1.2 + h2(k, 2) * 3, whole, k);
    }
    for (const s of [-1, 1]) column3(s * 2.6, heightAt(env, s * 2.6, -13.2) - .1, -13.2, 6.2, true, s + 20);  // the gate
    add(new THREE.BoxGeometry(7.4, .8, 1.7), M("#d8d2bc", { grain: 1 }), 0, 7.2, -13.2);
    const ped = add(new THREE.ConeGeometry(3.9, 1.7, 4), M("#cfc8b0", { grain: 1 }), 0, 8.45, -13.2); ped.rotation.y = .785; ped.scale.z = .32;
    scatter(env, 3, 8, 13, 82, (x, y, z, r, i) => { const m = add(new THREE.CylinderGeometry(.56, .6, 2.6 + r() * 1.6, 10).rotateZ(Math.PI / 2), M("#cfc8b0", { grain: 1 }), x, y + .5, z); m.rotation.y = r() * 3; });
    scatter(env, 26, 6.9, 14, 83, (x, y, z, r) => { const m = add(new THREE.BoxGeometry(1 + r() * 1.2, .08, 1 + r() * 1.2), M(r() < .5 ? "#c9c4a6" : "#b8b296", { grain: 1 }), x, y + .03, z); m.rotation.y = r() * 3; });
    scatter(env, 130, 6.6, 15.4, 84, (x, y, z, r) => { add(new THREE.ConeGeometry(.07, .35 + r() * .5, 3), M(r() < .5 ? "#6fa058" : "#a8d880"), x, y + .2, z); });
    scatter(env, 12, 20, 46, 85, (x, _y, z, r, i) => {                                  // drifting islets
      const s = 1.2 + r() * 3.4, g = new THREE.Group(); g.position.set(x, -3 + r() * 16, z); world.add(g);
      add(rough(new THREE.ConeGeometry(s, s * 2.2, 6).rotateX(Math.PI), .3, i), M("#8a8478", { grain: 1 }), 0, -s * 1.1, 0, g);
      add(new THREE.CylinderGeometry(s * 1.04, s, .3, 6), M("#8fb070"), 0, .1, 0, g);
      if (i % 3 === 0) { add(new THREE.CylinderGeometry(.3, .33, s * 1.2, 8), M("#d8d2bc"), s * .2, s * .6 + .2, 0, g); }
      else if (i % 3 === 1) add(rough(new THREE.IcosahedronGeometry(s * .55, 0), .3, i), M("#4c9c50"), 0, s * .5, 0, g);
      const y0 = g.position.y; tickers.push(t => { g.position.y = y0 + Math.sin(t * .5 + i * 1.7) * .5; g.rotation.y = t * .03 * (i % 2 ? 1 : -1); });
    });
    particles(130, [38, 11, 38], "#fff2b0", .08, [.2, .12, .1], .8, true, 86);
  }
  if (env === "neon") {
    const lit = time !== "day";
    add(new THREE.CylinderGeometry(16.7, 16.7, 1, 40, 1, true), M("#4a5064", { side: THREE.DoubleSide, grain: 1 }), 0, .5, 0);   // parapet
    add(new THREE.TorusGeometry(16.7, .09, 4, 56).rotateX(Math.PI / 2), M("#3af0ff", { glow: 1 }), 0, 1.06, 0);
    scatter(env, 8, 9, 15, 91, (x, y, z, r) => {                                        // air handlers
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = r() * 3; world.add(g);
      add(new THREE.BoxGeometry(1.8, 1.1, 1.3), M("#6a7088", { grain: 1 }), 0, .55, 0, g);
      const fan = add(new THREE.CylinderGeometry(.48, .48, .06, 8), M("#23263a"), 0, 1.12, 0, g); add(new THREE.BoxGeometry(.9, .03, .12), M("#9aa0b8"), 0, .05, 0, fan);
      tickers.push(t => { fan.rotation.y = t * 7; });
    });
    scatter(env, 6, 8, 15.5, 92, (x, y, z, r) => { const hh = .7 + r() * 1.2; add(new THREE.CylinderGeometry(.17, .17, hh, 6), M("#8088a0"), x, hh / 2, z); add(new THREE.SphereGeometry(.24, 6, 4), M("#8088a0"), x, hh, z); });
    const tx = -11, tz = -8.5;                                                          // water tank
    for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(.09, .09, 2.2, 4), M("#3a3e4c"), tx + (k & 1 ? 1.1 : -1.1), 1.1, tz + (k & 2 ? 1.1 : -1.1));
    add(new THREE.CylinderGeometry(1.8, 1.8, 2.8, 12), M("#7a5a48", { grain: 1 }), tx, 3.6, tz);
    add(new THREE.ConeGeometry(2, 1.1, 12), M("#4a3a34"), tx, 5.55, tz);
    const ax = 11, az = -10;                                                            // mast with a warning lamp
    add(new THREE.CylinderGeometry(.07, .15, 10, 5), M("#9aa0b8"), ax, 5, az);
    for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(1.5 - k * .4, .06, .06), M("#9aa0b8"), ax, 5.5 + k * 1.6, az);
    const lamp = add(new THREE.SphereGeometry(.2, 6, 5), M("#ff2a2a", { glow: 1 }), ax, 10.1, az);
    add(new THREE.SphereGeometry(.7, 8, 6), M("#ff2a2a", { glow: 1, add: 1, opacity: .22 }), 0, 0, 0, lamp);
    tickers.push(t => { lamp.visible = t % 1.6 < .8; });
    const bz_ = -15.2;                                                                  // the sign
    for (const s of [-3, 3]) add(new THREE.CylinderGeometry(.12, .12, 3.4, 5), M("#3a3e4c"), s - 3, 1.7, bz_);
    add(new THREE.BoxGeometry(8.4, 3.5, .25), M("#16182a"), -3, 4.9, bz_);
    const sign = [add(new THREE.BoxGeometry(7.6, .16, .1), M("#ff3ad0", { glow: 1 }), -3, 6.2, bz_ + .2), add(new THREE.BoxGeometry(7.6, .16, .1), M("#ff3ad0", { glow: 1 }), -3, 3.6, bz_ + .2)];
    const ball = new THREE.Group(); ball.position.set(-3, 4.9, bz_ + .2); world.add(ball);
    add(new THREE.TorusGeometry(.95, .08, 5, 24), M("#3af0ff", { glow: 1 }), 0, 0, 0, ball); add(new THREE.BoxGeometry(1.9, .1, .08), M("#3af0ff", { glow: 1 }), 0, 0, 0, ball); add(new THREE.TorusGeometry(.26, .07, 4, 12), M("#3af0ff", { glow: 1 }), 0, 0, 0, ball);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) sign.push(add(new THREE.BoxGeometry(.5, .14, .08), M("#ffe14a", { glow: 1 }), -3 + s * (1.9 + k * .75), 4.9, bz_ + .2));
    tickers.push(t => { ball.visible = !(t % 5.3 > 5 && t * 16 % 2 < 1); sign.forEach((m, i) => { if (i > 1) m.visible = (t * 2.4 | 0) % 4 >= (i - 2) % 3; }); });
    const p1 = new THREE.PointLight("#ff3ad0", (lit ? 46 : 16) * LF, 17 * F, 1.5); p1.position.set(-3, 4.4, bz_ + 2.4); world.add(p1);
    const p2 = new THREE.PointLight("#3af0ff", (lit ? 30 : 8) * LF, 16 * F, 1.5); p2.position.set(9, 2.4, 8); world.add(p2);
    scatter(env, 30, 27, 62, 93, (x, _y, z, r) => tower3(x, z, 6 + r() * 7, 6 + r() * 6, -22 + r() * 46, time, r));
    add(new THREE.CircleGeometry(100, 24).rotateX(-Math.PI / 2), M(lit ? "#3a1838" : "#5a6070", { glow: 1 }), 0, -39.5, 0);    // street haze far below
    if (time === "night") {
      for (let k = 0; k < 2; k++) {                                                     // searchlights across the district
        const piv = new THREE.Group(); piv.position.set(k ? 34 : -38, -4, k ? -40 : -26); world.add(piv);
        add(new THREE.ConeGeometry(4.5, 80, 10, 1, true).rotateX(Math.PI).translate(0, 40, 0), M("#cfe0ff", { glow: 1, add: 1, opacity: .09, side: THREE.DoubleSide }), 0, 0, 0, piv);
        tickers.push(t => { piv.rotation.z = Math.sin(t * .3 + k * 2) * .5; piv.rotation.x = Math.cos(t * .23 + k) * .35; });
      }
      particles(420, [40, 18, 40], "#a8c8ff", .06, [.3, -15, .1], 0, false, 94);
    } else particles(60, [40, 10, 40], "#ffffff", .05, [.3, .05, .1], .6, false, 94);
  }
  const ps1 = A.state.fx === "ps1";
  grainTex().magFilter = ps1 ? THREE.NearestFilter : THREE.LinearFilter; grainTex().needsUpdate = true;
  controls.maxDistance = (cave ? 15 : 23) * F;
  if (camera.position.length() > controls.maxDistance - 2) camera.position.setLength(controls.maxDistance - 2);
  builtKey = env + time;
  tintMons(); scalePoints();
}

// ------------------------------------------------------------ the party
function loadImg(urls) {
  return new Promise(res => {
    const img = new Image(); img.crossOrigin = "anonymous"; let k = 0;
    img.onload = () => res(img);
    img.onerror = () => { k++; k < urls.length ? img.src = urls[k] : res(null); };
    img.src = urls[0];
  });
}
// crop a sprite to its opaque pixels so its feet sit on the ground
async function spriteTex(urls) {
  const img = await loadImg(urls);
  if (!img) return null;
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  try {
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  } catch (e) { x0 = y0 = 0; x1 = c.width - 1; y1 = c.height - 1; }
  if (x1 <= x0 || y1 <= y0) { x0 = y0 = 0; x1 = c.width - 1; y1 = c.height - 1; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = document.createElement("canvas"); out.width = w; out.height = h;
  out.getContext("2d").drawImage(c, x0, y0, w, h, 0, 0, w, h);
  const tex = new THREE.CanvasTexture(out); tex.colorSpace = THREE.SRGBColorSpace;
  const smooth = A.isSmooth(img.src) && A.state.fx !== "ps1";
  tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; tex.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; tex.generateMipmaps = smooth;
  return { tex, aspect: w / h, tall: Math.max(.36, Math.min(1, h / img.naturalHeight)) };
}
const spotPos = s => [(s[0] - 50) / 50 * 4.5 * F, (s[1] - 58) / 50 * 4.3 * F];
function tintMons() { const c = new THREE.Color(LIGHT[A.state.time].tint); if (A.state.env === "cave") c.multiplyScalar(.86); mons.forEach(m => m.mesh.material.color.copy(c)); }
function placeMons() { const sp = A.getSpots(); mons.forEach(m => { const [x, z] = spotPos(sp[m.slot]); m.group.position.set(x, DAIS_Y * F + .03, z); }); }

let syncGen = 0;
async function syncMons() {
  const party = A.party(), st = A.curStyle();
  const key = party.map(m => m ? m.id + (m.shiny ? "s" : "") : "-").join(".") + "|" + st.key + "|" + (A.state.fx === "ps1");
  if (key === monKey) { placeMons(); return; }
  monKey = key; const gen = ++syncGen;
  mons.splice(0).forEach(m => { scene.remove(m.group); m.front?.tex.dispose(); m.back?.tex.dispose(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); });
  const shadowGeo = new THREE.CircleGeometry(.5, 16).rotateX(-Math.PI / 2);
  await Promise.all(party.map(async (pm, slot) => {
    if (!pm) return;
    const p = A.byId.get(pm.id), hasBack = !!(st.back || st.backPath);
    const [front, back] = await Promise.all([
      spriteTex(A.spriteChain(p, { shiny: pm.shiny, still: 1 })),
      hasBack ? spriteTex(A.spriteChain(p, { shiny: pm.shiny, still: 1, back: 1 })) : null,
    ]);
    if (gen !== syncGen || !front) return;
    const hgt = .7 + front.tall * 1.5, group = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0),
      snapPatch(new THREE.MeshBasicMaterial({ map: front.tex, transparent: true, alphaTest: .35, side: THREE.DoubleSide })));
    mesh.scale.set(hgt * front.aspect, hgt, 1); mesh.userData.slot = slot;
    const shadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: .3, depthWrite: false }));
    shadow.scale.set(hgt * front.aspect * .9, 1, hgt * .34); shadow.position.y = .012;
    group.add(shadow, mesh);
    const mon = { slot, group, mesh, shadow, front, back, hgt, hopT: -1, facingBack: false, shiny: pm.shiny, sparkle: null };
    if (pm.shiny) {
      const n = 10, sp = new Float32Array(n * 3), sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
      mon.sparkle = new THREE.Points(sg, new THREE.PointsMaterial({ color: "#fff2a0", size: .14, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      group.add(mon.sparkle);
    }
    scene.add(group); mons.push(mon);
  }));
  if (gen !== syncGen) return;
  placeMons(); tintMons(); scalePoints();
}
function hop(slot) { const m = mons.find(q => q.slot === slot); if (m) m.hopT = 0; }

function animateMons(t, dt) {
  for (const m of mons) {
    const gp = m.group.position;
    m.mesh.rotation.y = Math.atan2(camera.position.x - gp.x, camera.position.z - gp.z);
    const behind = camera.position.z - gp.z;                       // the party faces +z, toward the default camera
    const wantBack = m.back ? (m.facingBack ? behind < 1.2 : behind < -1.2) : false;
    if (wantBack !== m.facingBack) {
      m.facingBack = wantBack; const s = wantBack ? m.back : m.front;
      m.mesh.material.map = s.tex; const hh = .7 + s.tall * 1.5; m.mesh.userData.w = hh * s.aspect; m.mesh.userData.h = hh;
    }
    const baseH = m.mesh.userData.h ?? m.hgt, baseW = m.mesh.userData.w ?? m.hgt * m.front.aspect;
    let y = 0, sq = 1 + (reduce ? 0 : Math.sin(t * 2.2 + m.slot * 1.3) * .022);
    if (m.hopT >= 0) {
      m.hopT += dt; const k = m.hopT / .5;
      if (k >= 1) m.hopT = -1; else { y = Math.sin(k * Math.PI) * .85; sq = 1 + Math.sin(k * Math.PI * 2) * .14; }
    }
    m.mesh.position.y = y; m.mesh.scale.set(baseW / sq, baseH * sq, 1);
    m.shadow.material.opacity = .3 * (1 - y * .6); m.shadow.scale.x = baseW * .9 * (1 - y * .3);
    if (m.sparkle) {
      const p = m.sparkle.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = t * 1.4 + i * .63, r = baseW * .55 + Math.sin(t * 2 + i) * .1; p.setXYZ(i, Math.cos(a) * r, ((t * .5 + i * .1) % 1) * baseH * 1.1, Math.sin(a) * r); }
      p.needsUpdate = true;
    }
  }
}

// ------------------------------------------------------------ era pipeline
const POST_FRAG = `
uniform sampler2D tD; uniform vec2 uRes; uniform float uMode; varying vec2 vUv;
float b2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float b4(vec2 a) { return b2(.5 * a) * .25 + b2(a); }
vec3 srgb(vec3 c) { return pow(max(c, 0.), vec3(1. / 2.2)); }
void main() {
  vec3 c = texture2D(tD, vUv).rgb;
  if (uMode > 1.5) {                       // PS1: 15-bit colour, ordered dither
    c = srgb(c);
    c += (b4(vUv * uRes) - .5) / 22.;
    c = floor(c * 31. + .5) / 31.;
  } else {                                 // GameCube: soft glow off the bright parts, a little extra colour
    vec3 bl = vec3(0.);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * .7854;
      vec2 o = vec2(cos(a), sin(a)) / uRes;
      bl += max(texture2D(tD, vUv + o * 2.5).rgb - .62, 0.) + max(texture2D(tD, vUv + o * 6.).rgb - .62, 0.) * .6;
    }
    c = srgb(c + bl * .16);
    float l = dot(c, vec3(.299, .587, .114));
    c = mix(vec3(l), c, 1.16);
    vec2 q = vUv - .5; c *= 1. - dot(q, q) * .35;
  }
  gl_FragColor = vec4(c, 1.);
}`;
function applyFx() {
  const fx = A.state.fx, w = Math.max(2, host.clientWidth), h = Math.max(2, host.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (rt) { rt.dispose(); rt = null; }
  if (fx === "modern") { SNAP.value.set(0, 0); scalePoints(); return; }
  const lines = fx === "ps1" ? 240 : 480, rw = Math.max(2, Math.round(lines * w / h));
  rt = new THREE.WebGLRenderTarget(rw, lines, { minFilter: fx === "ps1" ? THREE.NearestFilter : THREE.LinearFilter, magFilter: fx === "ps1" ? THREE.NearestFilter : THREE.LinearFilter, depthBuffer: true });
  postMat.uniforms.tD.value = rt.texture; postMat.uniforms.uRes.value.set(rw, lines); postMat.uniforms.uMode.value = fx === "ps1" ? 2 : 1;
  SNAP.value.set(fx === "ps1" ? rw / 2 : 0, fx === "ps1" ? lines / 2 : 0);
  if (grain) { grain.magFilter = fx === "ps1" ? THREE.NearestFilter : THREE.LinearFilter; grain.needsUpdate = true; }
  scalePoints();
}
function scalePoints() {
  const k = rt ? rt.height / (Math.max(2, host.clientHeight) * renderer.getPixelRatio()) : 1;
  scene.traverse(o => { if (o.isPoints) { o.userData.base ??= o.material.size; o.material.size = o.userData.base * k; } });
}
function render() {
  if (rt) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); }
  else renderer.render(scene, camera);
}

// ------------------------------------------------------------ loop
let lastT = 0;
function loop(now) {
  raf = requestAnimationFrame(loop);
  const t = now / 1000, dt = Math.min(.05, t - lastT || .016);
  if (A.state.fx === "ps1" && t - lastT < 1 / 31) return;         // period frame-rate
  lastT = t;
  if (A.state.env + A.state.time !== builtKey) buildWorld();
  controls.update();
  for (const fn of tickers) fn(t, dt);
  animateMons(t, dt);
  render();
}
function setRunning() {
  const want = visible && !document.hidden && !host.hidden;
  if (want && !running) { running = true; lastT = 0; raf = requestAnimationFrame(loop); }
  else if (!want && running) { running = false; cancelAnimationFrame(raf); }
}

export function init(ampg, hostEl) {
  A = ampg; host = hostEl;
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 1, .1, 300);
  camera.position.set(0, 6, 19.5);
  controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: .08, enablePan: false, minDistance: 6, maxDistance: 23 * F,
    minPolarAngle: .55, maxPolarAngle: 1.5, autoRotate: !reduce, autoRotateSpeed: .55, rotateSpeed: .7, zoomSpeed: .8 });
  controls.target.set(0, 1.7, 0);

  postScene = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postMat = new THREE.ShaderMaterial({ uniforms: { tD: { value: null }, uRes: { value: new THREE.Vector2(320, 240) }, uMode: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: POST_FRAG, depthTest: false, depthWrite: false });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

  applyFx(); buildWorld(); syncMons();

  // tap (not drag) a party member to call it
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), el = renderer.domElement;
  const hit = e => {
    const r = el.getBoundingClientRect();
    v2.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, camera);
    const h = ray.intersectObjects(mons.map(m => m.mesh), false)[0];
    return h ? h.object.userData.slot : -1;
  };
  let down = null;
  el.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY }; });
  el.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) { down = null; return; }
    down = null; const s = hit(e); if (s >= 0) A.pick(s);
  });
  el.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !e.buttons) el.style.cursor = hit(e) >= 0 ? "pointer" : "grab"; });

  A.on("pick", hop);
  A.on("party", syncMons); A.on("style", syncMons); A.on("spots", placeMons);
  A.on("fx", () => { applyFx(); monKey = ""; syncMons(); });
  A.on("spin", on => { controls.autoRotate = on; });
  A.on("visible", v => { visible = v; setRunning(); if (v) requestAnimationFrame(applyFx); });
  A.on("photo", () => {
    render();
    el.toBlob(b => {
      if (!b) { A.toast("SNAPSHOT FAILED"); return; }
      const a = document.createElement("a"); a.download = `field-spot-${A.state.env}.png`; a.href = URL.createObjectURL(b); a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); A.toast("SNAPSHOT SAVED"); A.blip(1320, .08, "triangle");
    }, "image/png");
  });
  new ResizeObserver(() => { if (!host.hidden && host.clientWidth) { applyFx(); if (!running) render(); } }).observe(host);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; setRunning(); }).observe(host);
  document.addEventListener("visibilitychange", setRunning);
  setRunning();
}

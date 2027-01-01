// Shaniwar Wada, hyper-detailed procedural rebuild (v46).
// Replaces the low-poly Wada_* / Gate_* / Grounds_Palace / Grounds_Fountains meshes on the `oldcity` map with:
//  - the fortification wall: dressed basalt to 4.2 m, Peshwa brick above (the 1732 order from Satara), a rampart
//    walk at 10.5 m, kangura merlons with loopholes, machicolation corbels, drain spouts, gun ports, putlog holes,
//    and two tiers of blind cusped arches on the inner face;
//  - nine bastions (buruj), battered, banded and crowned with merlons;
//  - Dilli Darwaza: the pointed arch between its two bastions, the teak doors with 72 twelve-inch steel spikes per
//    leaf in a 9 x 8 grid, iron straps and cone-headed bolts, the man-sized wicket door in the right leaf, and the
//    Nagarkhana gallery above with carved teak columns, cusped arches, balustrade, chhajja, tiled roof and the
//    Bhagwa flag;
//  - Mastani (Alibahadur), Khidki, Ganesh and Narayan (Jambhul) Darwazas;
//  - the palace plinths on their exact old footprints (so walking and step heights stay the same), moulded edges,
//    room foundations, column bases, steps, the four rampart stairs, the courtyard fountains, and the Hazari
//    Karanje: a 16-petal lotus with 16 jets per petal;
//  - gravel walks, kerbs, hedges and heritage lamps that glow at night.
import { Builder, Geo, M4, X, rng, cuspedArch, pointedArch, rectOpening, createMaterials, catenary, lowGeo } from "./heritage_kit.js?v=48.3";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;

// ------------------------------------------------------------------ site data (metres, world coords; north = -z)
const CENTRE = [6, 13];
// wall centre-line, clockwise from the north-west corner; the gap x=-8.7..10.7 on the north side is the Dilli Darwaza block
const WALL_RUNS = [
  [[-63.71, -64.2], [-8.7, -65.3]],
  [[10.7, -65.4], [72.84, -66.3]],
  [[72.84, -66.3], [75.03, -1.0]],
  [[75.03, -1.0], [74.42, 6.31]],
  [[74.42, 6.31], [74.89, 91.86]],
  [[74.89, 91.86], [-61.12, 92.78]],
  [[-61.12, 92.78], [-62.08, 21.68]],
  [[-62.08, 21.68], [-62.68, 12.96]],
  [[-62.68, 12.96], [-63.71, -64.2]],
];
const BASTIONS = [
  { c: [-67.95, -67.23], r: 7.1 }, { c: [77.31, -69.15], r: 6.3 }, { c: [79.69, 3.0], r: 6.05 },
  { c: [78.45, 94.15], r: 6.6 }, { c: [-65.4, 94.93], r: 6.05 }, { c: [-69.09, 17.73], r: 6.8 },
  { c: [7.5, 96.0], r: 5.2 }, // south bastion, the ninth
  { c: [-8.7, -70.4], r: 6.0, gate: true }, { c: [10.7, -71.0], r: 6.0, gate: true },
];
// minor gates: run index + world centre + name
const GATES = [
  { run: 1, at: [64.3, -66.2], name: "Mastani" },
  { run: 2, at: [74.0, -23.9], name: "Khidki" },
  { run: 4, at: [74.86, 81.2], name: "Ganesh" },
  { run: 5, at: [-26.0, 92.55], name: "Narayan" },
];
// rampart stairs (from the old model): rect + which end is high
const STAIRS = [
  { x0: -0.64, x1: 15.97, z0: 88.91, z1: 90.72, axis: "x", up: +1 },
  { x0: 71.25, x1: 73.04, z0: 39.21, z1: 55.82, axis: "z", up: -1 },
  { x0: -61.63, x1: -59.71, z0: -32.45, z1: -15.82, axis: "z", up: +1 },
  { x0: -60.06, x1: -58.13, z0: 48.92, z1: 65.54, axis: "z", up: +1 },
];
// palace plinths [x0, z0, x1, z1, top]
// the two garden plinths either side of the axis path are rebuilt from the Street View reference (Dec 2013):
// west = sunken court with stone balustrades (COURT), east = lawn with low rubble foundation walls
const COURT = { x0: -16, x1: 0, z0: -54, z1: -30, floor: -1.6 }; // aligned to the 8 m terrain grid so the ground hole is clean
const EAST_LAWN = [5.99, -50.39, 21.78, -27.65];
const RUINS = [27, -53, 70, -28.5]; // excavated floors east of the axis
const PATH = { x: 2.7, z0: -64.6, z1: -25.2 }; // raised rubble walk from the Dilli Darwaza to the Hazari Karanje court
const PLINTHS = [
  // central U-shaped halls around the Hazari Karanje court
  [-15.56, -25.13, 1.65, -18.3, 0.7], [-15.56, -18.3, -5.8, 1.7, 0.7], [-15.56, 1.7, 1.65, 9.25, 0.7],
  [4.84, -25.43, 22.2, -18.3, 0.7], [13.3, -18.3, 22.2, 1.7, 0.7], [4.84, 1.7, 22.2, 8.81, 0.7],
  [0.4, -10.93, 7.01, -4.61, 0.5], // fountain court
  [-15.37, 9.98, 24.06, 49.8, 0.7], // Thorlya Rayancha Diwankhana
  [-33.91, 23.65, -17.27, 64.85, 0.5], [-30.74, 9.43, -17.05, 22.07, 0.5],
  [-13.84, 55.76, 22.77, 68.58, 0.5], [-13.84, 68.58, -5.72, 82.18, 0.5], [15.27, 68.58, 22.77, 82.18, 0.5],
  [39.88, 19.79, 68.28, 46.86, 0.5], // Ganesh Rang Mahal
];
const PLATFORM = [[-5.34, 68.97, 14.89, 81.92, 0.9], [-4.43, 69.88, 13.97, 81.01, 1.3], [-3.51, 70.79, 13.06, 80.1, 1.7], [-2.6, 71.7, 12.15, 79.18, 2.1]];
const STEPS = [[21.61,8.86,23.82,9.19,0.14],[21.62,9.16,23.82,9.49,0.28],[21.62,9.46,23.83,9.79,0.42],[21.62,9.76,23.83,10.09,0.56],[24.55,20.73,24.88,22.93,0.14],[24.25,20.73,24.58,22.94,0.28],[23.95,20.74,24.28,22.94,0.42],[23.65,20.74,23.98,22.94,0.56],[24.77,39.7,25.09,41.9,0.14],[24.47,39.7,24.79,41.9,0.28],[24.17,39.7,24.49,41.91,0.42],[23.87,39.71,24.19,41.91,0.56],[24.79,41.5,25.12,43.7,0.14],[24.49,41.5,24.82,43.71,0.28],[24.19,41.51,24.51,43.71,0.42],[23.89,41.51,24.22,43.72,0.56],[-15.79,9.29,-13.59,9.61,0.14],[-15.79,9.59,-13.59,9.91,0.28],[-15.78,9.88,-13.58,10.21,0.42],[-15.78,10.19,-13.58,10.51,0.56],[2.88,9.07,5.08,9.4,0.14],[2.88,9.37,5.09,9.7,0.28],[2.89,9.67,5.09,10.0,0.42],[2.89,9.97,5.09,10.3,0.56],[-16.06,47.7,-15.74,49.9,0.14],[-15.76,47.69,-15.44,49.9,0.28],[-15.46,47.69,-15.14,49.89,0.42],[-15.16,47.69,-14.84,49.89,0.56],[-16.26,23.26,-15.94,25.46,0.14],[-15.96,23.26,-15.64,25.46,0.28],[-15.66,23.26,-15.34,25.46,0.42],[-15.36,23.25,-15.04,25.46,0.56],[-16.27,21.7,-15.95,23.9,0.14],[-15.97,21.7,-15.65,23.9,0.28],[-15.67,21.69,-15.35,23.9,0.42],[-15.37,21.69,-15.05,23.9,0.56],[-16.39,15.92,-16.05,18.13,0.14],[-16.09,15.92,-15.75,18.12,0.28],[-15.79,15.91,-15.45,18.12,0.42],[-15.49,15.91,-15.15,18.11,0.56],[24.85,47.0,25.18,49.2,0.14],[24.55,47.0,24.88,49.21,0.28],[24.25,47.01,24.58,49.21,0.42],[23.95,47.01,24.28,49.21,0.56],[68.77,39.02,69.08,41.22,0.12],[68.47,39.02,68.78,41.22,0.25],[68.17,39.02,68.48,41.23,0.38],[68.7,18.76,69.01,20.96,0.12],[68.4,18.76,68.71,20.96,0.25],[68.1,18.76,68.41,20.96,0.38],[44.84,20.55,45.15,22.75,0.12],[45.15,20.55,45.45,22.75,0.25],[45.45,20.55,45.75,22.75,0.38],[22.65,-23.13,22.98,-20.92,0.14],[22.35,-23.12,22.68,-20.92,0.28],[22.05,-23.12,22.38,-20.92,0.42],[21.75,-23.12,22.08,-20.91,0.56],[21.03,9.46,23.23,9.79,0.14],[21.02,9.16,23.23,9.49,0.28],[21.02,8.86,23.22,9.19,0.42],[21.02,8.56,23.22,8.89,0.56],[-15.78,10.05,-13.58,10.37,0.14],[-15.79,9.75,-13.58,10.07,0.28],[-15.79,9.45,-13.59,9.77,0.42],[-15.79,9.15,-13.59,9.47,0.56],[-16.66,-22.58,-16.34,-20.38,0.14],[-16.36,-22.58,-16.04,-20.38,0.28],[-16.06,-22.59,-15.74,-20.38,0.42],[-15.76,-22.59,-15.44,-20.38,0.56],[-34.74,22.79,-34.42,25.0,0.12],[-34.44,22.79,-34.12,24.99,0.25],[-34.14,22.79,-33.82,24.99,0.38]];
const FOUNTAINS = [
  { c: [-23.76, 15.45], r: 2.9, floor: 0.5 },
];
const HAZARI = { c: [3.7, -7.77], r: 3.05, floor: 0.5 };

function columnBases() {
  const out = [];
  const grid = (xs, zs, top) => { for (const x of xs) for (const z of zs) out.push([x + 0.275, z + 0.275, top]); };
  const range = (a, step, n) => Array.from({ length: n }, (_, k) => +(a + step * k).toFixed(2));
  grid([-32.2, -29.0, -25.8, -22.6, -19.4], range(27.39, 3.2, 12), 0.72);
  grid([-29.03, -19.43], [13.41, 16.62, 19.82], 0.72);
  grid([-25.83, -22.63], [19.82], 0.72);
  grid([-13.85, -10.65, -7.45], range(-21.81, 3.2, 10), 0.92);
  grid([-4.25], [6.99, 3.79, -21.81], 0.92); grid([-1.05], [-21.81], 0.92);
  grid([6.55, 9.75], [-22.25], 0.92); grid([12.95], [6.55, 3.35, -22.25], 0.92);
  grid([16.15, 19.35], range(-22.25, 3.2, 10), 0.92);
  grid([41.58, 44.78], range(25.4, 3.2, 7), 0.72);
  grid(range(47.98, 3.2, 6), range(22.2, 3.2, 8), 0.72);
  return out;
}

// ------------------------------------------------------------------ shapes
function kanguraPoly() { // lotus-bud merlon outline, width 0.9, height 1.05
  const right = [[0.45, 0], [0.45, 0.5], [0.42, 0.62], [0.34, 0.76], [0.22, 0.88], [0.1, 0.97], [0, 1.06]];
  const left = right.slice(0, -1).reverse().map(([x, y]) => [-x, y]);
  return [...right, ...left];
}
const KANGURA = Geo.slab(kanguraPoly(), 0.7);
const KANGURA_SMALL = Geo.slab(kanguraPoly().map(([x, y]) => [x * 0.7, y * 0.75]), 0.45);
function hipRoof(w, d, h, ridge) {
  // hip roof over a w x d rectangle, ridge along x of length `ridge`, apex height h; normals per face
  const g = { p: [], n: [], u: [], i: [] };
  const hx = w / 2, hz = d / 2, rx = ridge / 2;
  const A = [-hx, 0, hz], B = [hx, 0, hz], C = [hx, 0, -hz], D = [-hx, 0, -hz], E = [-rx, h, 0], F = [rx, h, 0];
  const face = (pts) => {
    const k = g.p.length / 3;
    const a = pts[0], b = pts[1], c = pts[2];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    // uv: along eave (x or z) and up the slope
    const ax = Math.abs(nx) > Math.abs(nz) ? 2 : 0;
    for (const q of pts) { g.p.push(...q); g.n.push(nx, ny, nz); const slope = ax === 0 ? Math.hypot(q[1], hz - Math.abs(q[2])) : Math.hypot(q[1], hx - Math.abs(q[0])); g.u.push(q[ax], slope); }
    if (pts.length === 4) g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else g.i.push(k, k + 1, k + 2);
  };
  face([A, B, F, E]); face([C, D, E, F]); face([B, C, F]); face([D, A, E]);
  return g;
}
function skirt(w0, d0, w1, d1, drop) { // sloping eave band between an inner and an outer rectangle, both sides rendered
  const g = { p: [], n: [], u: [], i: [] };
  const I = [[-w0 / 2, 0, d0 / 2], [w0 / 2, 0, d0 / 2], [w0 / 2, 0, -d0 / 2], [-w0 / 2, 0, -d0 / 2]];
  const O = [[-w1 / 2, -drop, d1 / 2], [w1 / 2, -drop, d1 / 2], [w1 / 2, -drop, -d1 / 2], [-w1 / 2, -drop, -d1 / 2]];
  for (let k = 0; k < 4; k++) {
    const a = O[k], bb = O[(k + 1) % 4], c = I[(k + 1) % 4], d = I[k];
    const ux = bb[0] - a[0], uz = bb[2] - a[2], L = Math.hypot(ux, uz);
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = -(0 * vz - uz * vy), ny = -(uz * vx - ux * vz), nz = -(ux * vy - 0 * vx); const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const slope = Math.hypot(vx, vy, vz);
    for (const [q, uu, vv] of [[a, 0, 0], [bb, L, 0], [c, L, slope], [d, 0, slope]]) { g.p.push(...q); g.n.push(nx, ny, nz); g.u.push(uu, vv); }
    const base = g.p.length / 3 - 4;
    g.i.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2);
  }
  return g;
}
function flagGeo(w, h, waves = 2.2, amp = 0.18) { // Bhagwa: two stacked swallow-tail pennants, waving
  const g = { p: [], n: [], u: [], i: [] };
  const cols = 14;
  const add = (y0, y1, yTip) => {
    const k = g.p.length / 3;
    for (let c = 0; c <= cols; c++) {
      const t = c / cols, x = t * w, z = Math.sin(t * PI * waves) * amp * t;
      const top = y1 + (yTip - y1) * t, bot = y0 + (yTip - y0) * t;
      g.p.push(x, top, z, x, bot, z); g.n.push(0, 0, 1, 0, 0, 1); g.u.push(x, top, x, bot);
    }
    for (let c = 0; c < cols; c++) { const a = k + c * 2; g.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  };
  add(h * 0.5, h, h * 0.62); add(0, h * 0.5, h * 0.12);
  return g;
}

// ------------------------------------------------------------------ main
export function buildShaniwarWada(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality });
  const b = new Builder();
  const r = rng(1732);
  const hi = quality >= 1;

  // generic pieces cached once
  const spike = Geo.prism(0.042, 0.002, 0.3, 8, { cap: false });
  const boss = Geo.lathe([[0.075, 0], [0.08, 0.02], [0.05, 0.045], [0.001, 0.05]], 10);
  const stud = Geo.lathe([[0.034, 0], [0.034, 0.012], [0.02, 0.03], [0.001, 0.045]], 8);
  const corbel = Geo.box(0.2, 0.38, 0.32);
  const bracket = Geo.slab([[0, 0], [0.12, 0], [0.12, 0.08], [0.5, 0.42], [0.5, 0.5], [0.0, 0.5]], 0.12);
  const baluster = Geo.lathe([[0.04, 0], [0.04, 0.06], [0.025, 0.08], [0.05, 0.25], [0.025, 0.42], [0.035, 0.5], [0.02, 0.6], [0.04, 0.66], [0.04, 0.7]], 8);

  // ---------------------------------------------------------- wall runs
  const NICHE = {};
  const inStair = (x, z, pad = 1.2) => STAIRS.some((s) => x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad);
  const runFrames = WALL_RUNS.map(([A, B]) => {
    const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz);
    const a = Math.atan2(-dz, dx);
    const mid = [(A[0] + B[0]) / 2 - CENTRE[0], (A[1] + B[1]) / 2 - CENTRE[1]];
    const out = Math.sin(a) * mid[0] + Math.cos(a) * mid[1] > 0;
    const m = X(Tr(A[0], 0, A[1]), RY(a), out ? M4.I() : S(1, 1, -1));
    const world = (x, z) => { // local (x along, z outward) -> world xz
      const zz = out ? z : -z;
      return [A[0] + Math.cos(a) * x + Math.sin(a) * zz, A[1] - Math.sin(a) * x + Math.cos(a) * zz];
    };
    return { A, B, L, a, m, out, world };
  });
  const gateGaps = runFrames.map(() => []);
  for (const g of GATES) {
    const f = runFrames[g.run];
    const dx = g.at[0] - f.A[0], dz = g.at[1] - f.A[1];
    const x = (dx * (f.B[0] - f.A[0]) + dz * (f.B[1] - f.A[1])) / f.L;
    g.local = x; g.frame = f;
    gateGaps[g.run].push([x - 3.5, x + 3.5]);
  }

  function parapet(x0, x1, { merlons = true } = {}) {
    const w = x1 - x0, xc = (x0 + x1) / 2;
    b.box("brick", w, 1.1, 0.7, Tr(xc, 10.5, 1.15));
    b.box("paleStone", w + 0.02, 0.1, 0.8, Tr(xc, 11.6, 1.15));
    b.box("brick", w, 0.5, 0.35, Tr(xc, 10.5, -1.33));
    b.box("paleStone", w, 0.07, 0.42, Tr(xc, 11.0, -1.33));
    b.box("basaltRough", w, 0.04, 2.2, Tr(xc, 10.49, -0.2)); // rampart walk paving
    // machicolation band + corbels
    b.box("paleStone", w, 0.45, 0.22, Tr(xc, 10.05, 1.58));
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.8) b.add("paleStone", corbel, Tr(x, 9.66, 1.62));
    if (merlons) for (let x = x0 + 0.65; x < x1 - 0.4; x += 1.3) {
      b.add("brick", KANGURA, Tr(x, 11.7, 1.5));
      b.box("dark", 0.11, 0.34, 0.74, Tr(x, 11.86, 1.15));
    }
  }

  function wallPiece(f, x0, x1) {
    const w = x1 - x0, xc = (x0 + x1) / 2;
    if (w <= 0.05) return;
    b.box("basalt", w, 5.2, 3.0, Tr(xc, -1, 0));
    b.box("basalt", w, 1.4, 0.32, Tr(xc, -1, 1.62)); // plinth course
    b.box("basalt", w, 1.2, 0.2, Tr(xc, -1, -1.58));
    b.box("paleStone", w, 0.22, 0.26, Tr(xc, 4.2, 1.6)); // string courses
    b.box("paleStone", w, 0.1, 0.14, Tr(xc, 4.42, 1.55));
    b.box("brick", w, 6.3, 2.92, Tr(xc, 4.2, 0));
    parapet(x0, x1);
    // loopholes (upper, brick) and gun ports (lower, stone) with dressed frames
    for (let x = x0 + 1.6; x < x1 - 0.8; x += 3.2) {
      b.box("paleStone", 0.42, 1.0, 0.06, Tr(x, 7.85, 1.47));
      b.box("dark", 0.14, 0.72, 0.06, Tr(x, 8.0, 1.5));
    }
    for (let x = x0 + 3.2; x < x1 - 1.2; x += 6.4) {
      b.box("paleStone", 0.6, 0.6, 0.06, Tr(x, 1.8, 1.47));
      b.box("dark", 0.36, 0.36, 0.06, Tr(x, 1.92, 1.5));
    }
    // drain spouts
    for (let x = x0 + 6; x < x1 - 3; x += 12) b.box("paleStone", 0.26, 0.2, 0.9, Tr(x, 10.25, 1.9));
    // putlog holes + patches of weathering on the brick
    const n = Math.floor(w / 3);
    for (let k = 0; k < n; k++) {
      const x = x0 + r() * w, y = 5 + r() * 4.8;
      b.box("dark", 0.13, 0.13, 0.05, Tr(x, y, 1.47));
    }
    // inner face: two tiers of blind cusped arches (skip where the rampart stairs run)
    const bay = 4.6;
    NICHE.low = NICHE.low || Geo.openingPanel(bay, 4.6, 0.45, cuspedArch(3.0, 2.1, 1.55, 7, 0.09), hi ? 40 : 24);
    NICHE.high = NICHE.high || Geo.openingPanel(bay, 5.4, 0.3, pointedArch(3.2, 2.6, 1.7), hi ? 28 : 16);
    const nb = Math.floor(w / bay);
    const off = (w - nb * bay) / 2;
    for (let k = 0; k < nb; k++) {
      const x = x0 + off + bay * (k + 0.5);
      const wp = f.world(x, -1.6);
      if (inStair(wp[0], wp[1])) continue;
      b.add("basalt", NICHE.low, Tr(x, -1, -1.725), RY(PI));
      b.box("basaltRough", 3.0, 3.6, 0.02, Tr(x, -1, -1.51));
      b.add("brick", NICHE.high, Tr(x, 4.45, -1.65), RY(PI));
      b.box("paleStone", bay, 0.14, 0.55, Tr(x, 3.6, -1.75));
    }
  }

  runFrames.forEach((f, idx) => {
    b.push(f.m);
    const gaps = gateGaps[idx].slice().sort((p, q) => p[0] - q[0]);
    let x = 0;
    for (const [g0, g1] of gaps) { wallPiece(f, x, g0); x = g1; }
    wallPiece(f, x, f.L);
    b.pop();
  });

  // ---------------------------------------------------------- minor gates
  function doorLeaves(w, spring, rise, z, { spikesRows = 5, spikesCols = 4, studRows = 4, wicket = false } = {}) {
    const out = pointedArch(w, spring, rise);
    const left = []; for (let k = 0; k <= 40; k++) { const p = out((k / 40) * 0.5); left.push([Math.min(p[0], -0.006), p[1]]); }
    left.push([-0.006, 0]);
    const leafL = left; const leafR = left.map(([x, y]) => [-x, y]).reverse();
    for (const leaf of [leafL, leafR]) b.add("teak", Geo.slab(leaf, 0.22), Tr(0, 0, z));
    // iron straps
    const hw = w / 2;
    for (let y = 0.5; y < spring + rise * 0.55; y += spring / 5) {
      const half = y <= spring ? hw : hw * Math.sqrt(Math.max(0, 1 - ((y - spring) / rise) ** 2));
      if (half < 0.2) continue;
      b.box("iron", half * 2 - 0.08, 0.12, 0.03, Tr(0, y, z + 0.015));
    }
    b.box("iron", 0.12, spring + rise * 0.9, 0.035, Tr(-0.07, 0, z + 0.017));
    b.box("iron", 0.12, spring + rise * 0.9, 0.035, Tr(0.07, 0, z + 0.017));
    // spikes in a grid on each leaf, at elephant-forehead height
    const y0 = spring * 0.42, y1 = spring * 0.95;
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < spikesRows; i++) for (let j = 0; j < spikesCols; j++) {
        const y = y0 + ((y1 - y0) * i) / Math.max(1, spikesRows - 1);
        const x = sgn * (0.2 + ((hw - 0.4) * j) / Math.max(1, spikesCols - 1));
        b.add("iron", boss, Tr(x, y, z + 0.02), RX(PI / 2));
        b.add("spike", spike, Tr(x, y, z + 0.06), RX(PI / 2));
      }
      for (let i = 0; i < studRows; i++) for (let j = 0; j < spikesCols + 1; j++) {
        const y = 0.35 + (y0 - 0.6) * (i / Math.max(1, studRows - 1));
        const x = sgn * (0.12 + ((hw - 0.24) * j) / spikesCols);
        b.add("iron", stud, Tr(x, y, z + 0.02), RX(PI / 2));
      }
    }
    if (wicket) { // man-sized door in the right leaf (seen from outside)
      const cx = hw * 0.5, ww = 0.95, hh = 1.75;
      b.box("iron", ww + 0.12, 0.08, 0.05, Tr(cx, 0.05, z + 0.03));
      b.box("iron", ww + 0.12, 0.08, 0.05, Tr(cx, hh, z + 0.03));
      b.box("iron", 0.08, hh, 0.05, Tr(cx - ww / 2 - 0.03, 0.05, z + 0.03));
      b.box("iron", 0.08, hh, 0.05, Tr(cx + ww / 2 + 0.03, 0.05, z + 0.03));
      b.box("dark", 0.02, hh - 0.05, 0.01, Tr(cx + ww / 2 - 0.02, 0.07, z + 0.03));
      b.add("iron", Geo.tube(Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * 2 * PI) * 0.07, Math.sin((k / 12) * 2 * PI) * 0.07, 0]), 0.012, 6, { capStart: false, capEnd: false }), Tr(cx - 0.3, 0.95, z + 0.06));
      for (const y of [0.3, 1.45]) b.box("iron", 0.45, 0.06, 0.03, Tr(cx + ww / 2 - 0.22, y, z + 0.06));
    }
  }

  for (const g of GATES) {
    const f = g.frame;
    b.push(f.m, Tr(g.local, 0, 0));
    const W = 7;
    // passage through the wall: stone mass with a pointed arch
    b.add("basalt", Geo.openingPanel(W, 11.5, 3.0, pointedArch(2.9, 3.9, 1.75), 40), Tr(0, -1, 0));
    // projecting dressed-stone frame (outer), with alfiz border and rosettes
    b.add("paleStone", Geo.openingPanel(5.4, 8.2, 0.5, pointedArch(3.5, 3.9, 2.1), 40), Tr(0, -1, 1.75));
    b.box("paleStone", 5.8, 0.3, 0.62, Tr(0, 7.2, 1.75));
    b.box("paleStone", 0.24, 7.0, 0.1, Tr(-2.2, 0, 2.03)); b.box("paleStone", 0.24, 7.0, 0.1, Tr(2.2, 0, 2.03));
    b.box("paleStone", 4.6, 0.24, 0.1, Tr(0, 6.4, 2.03));
    const ros = Geo.lathe([[0.36, 0], [0.38, 0.05], [0.3, 0.1], [0.18, 0.14], [0.08, 0.17], [0.001, 0.18]], 16);
    for (const sx of [-1.45, 1.45]) b.add("paleStone", ros, Tr(sx, 5.6, 2.05), RX(PI / 2));
    // inner frame
    b.add("basalt", Geo.openingPanel(4.8, 6.4, 0.3, pointedArch(3.3, 3.9, 1.9), 32), Tr(0, -1, -1.65));
    // doors recessed in the passage
    doorLeaves(2.86, 2.9, 1.72, 0.55, { spikesRows: 5, spikesCols: 4, studRows: 3, wicket: false });
    // jharokha balcony above the gate
    b.box("paleStone", 2.6, 0.18, 0.9, Tr(0, 7.6, 2.25));
    for (let x = -1.1; x <= 1.11; x += 0.55) b.add("paleStone", corbel, Tr(x, 7.25, 2.2));
    b.add("paleStone", Geo.openingPanel(2.4, 1.9, 0.12, cuspedArch(1.3, 0.85, 0.6, 5, 0.12), 28), Tr(0, 7.78, 2.6));
    b.box("window", 1.3, 1.45, 0.03, Tr(0, 7.78, 2.53));
    b.box("paleStone", 2.9, 0.08, 1.1, Tr(0, 9.7, 2.3));
    b.add("paleStone", Geo.lathe([[1.2, 0], [1.15, 0.3], [0.9, 0.7], [0.5, 0.95], [0.12, 1.08], [0.05, 1.3], [0.001, 1.32]], 16), Tr(0, 9.78, 1.9));
    b.add("goldSmooth", Geo.lathe([[0.06, 0], [0.09, 0.1], [0.05, 0.22], [0.02, 0.34], [0.001, 0.36]], 8), Tr(0, 11.1, 1.9));
    parapet(-W / 2, W / 2);
    b.pop();
  }

  // ---------------------------------------------------------- bastions
  for (const bs of BASTIONS) {
    const R0 = bs.r;
    b.push(Tr(bs.c[0], 0, bs.c[1]));
    const sides = hi ? 40 : 24;
    const Rt = R0 * 0.915;
    b.add("basalt", Geo.lathe([[R0 + 0.3, -1], [R0 + 0.3, 0.3], [R0 + 0.05, 0.45]], sides));
    b.add("basalt", Geo.lathe([[R0, 0.45], [R0 * 0.955, 4.2]], sides));
    b.add("paleStone", Geo.lathe([[R0 * 0.955 + 0.16, 4.2], [R0 * 0.955 + 0.16, 4.44], [R0 * 0.955 + 0.02, 4.5]], sides));
    b.add("brick", Geo.lathe([[R0 * 0.95, 4.5], [Rt, 10.0]], sides));
    const Rm = Rt + 0.26;
    b.add("paleStone", Geo.lathe([[Rt, 9.98], [Rm, 10.02], [Rm, 10.5]], sides, { smooth: false }));
    const nc = Math.floor((2 * PI * Rt) / 0.8);
    for (let k = 0; k < nc; k++) { const a = (k / nc) * 2 * PI; b.add("paleStone", corbel, RY(a), Tr(0, 9.62, Rt + 0.1)); }
    b.add("basaltRough", Geo.lathe([[Rm, 10.5], [0.01, 10.5]], sides));
    b.add("brick", Geo.lathe([[Rm, 10.5], [Rm, 11.6]], sides));
    b.add("brick", Geo.lathe([[Rm - 0.7, 11.6], [Rm - 0.7, 10.5]], sides));
    b.add("paleStone", Geo.lathe([[Rm + 0.05, 11.6], [Rm - 0.75, 11.6]], sides, { smooth: false }));
    const nm = Math.floor((2 * PI * Rm) / 1.3);
    for (let k = 0; k < nm; k++) {
      const a = (k / nm) * 2 * PI;
      b.add("brick", KANGURA, RY(a), Tr(0, 11.66, Rm - 0.02));
      b.add("dark", Geo.box(0.11, 0.34, 0.74), RY(a), Tr(0, 11.82, Rm - 0.37));
    }
    // loopholes in two tiers, gun ports below; putlog holes
    for (const [y, n, h, wdt] of [[7.6, 14, 0.75, 0.14], [5.4, 10, 0.55, 0.13], [1.9, 7, 0.38, 0.38]]) {
      const rr = y > 4.4 ? R0 * 0.95 - ((y - 4.5) / 5.5) * (R0 * 0.95 - Rt) : R0 - ((y - 0.45) / 3.75) * (R0 - R0 * 0.955);
      for (let k = 0; k < n; k++) {
        const a = ((k + (y > 6 ? 0.5 : 0)) / n) * 2 * PI;
        b.add("paleStone", Geo.box(wdt + 0.26, h + 0.26, 0.08), RY(a), Tr(0, y - 0.13, rr - 0.03));
        b.add("dark", Geo.box(wdt, h, 0.08), RY(a), Tr(0, y, rr - 0.0));
      }
    }
    for (let k = 0; k < 10; k++) { const a = r() * 2 * PI, y = 5 + r() * 4.5; const rr = R0 * 0.95 - ((y - 4.5) / 5.5) * (R0 * 0.95 - Rt); b.add("dark", Geo.box(0.13, 0.13, 0.06), RY(a), Tr(0, y, rr - 0.01)); }
    b.pop();
  }

  // ---------------------------------------------------------- Dilli Darwaza (gate block + doors + Nagarkhana)
  b.push(Tr(1.04, 0, -68.81), RY(PI)); // local +z = outward (north), local +x = right hand of a visitor arriving
  {
    const W = 19.4, D = 5.8;
    b.add("paleStone", Geo.openingPanel(W, 13.8, D, pointedArch(4.4, 6.0, 2.6), 56), Tr(0, -1, 0));
    // plinth band and string course matching the walls
    b.box("basalt", W + 0.3, 1.4, D + 0.3, Tr(0, -1, 0));
    // outer facade: deep recessed arch frame, alfiz, spandrel rosettes
    b.add("paleStone", Geo.openingPanel(8.0, 10.9, 0.5, pointedArch(5.6, 6.0, 3.3), 56), Tr(0, -1, D / 2 + 0.25));
    b.add("paleStone", Geo.openingPanel(6.6, 10.0, 0.3, pointedArch(4.9, 6.0, 2.95), 56), Tr(0, -1, D / 2 + 0.05));
    for (const sx of [-1, 1]) {
      b.box("paleStone", 0.3, 9.6, 0.14, Tr(sx * 3.75, 0, D / 2 + 0.57));
      b.box("paleStone", 0.16, 9.2, 0.1, Tr(sx * 3.45, 0.2, D / 2 + 0.55));
      const ros = Geo.lathe([[0.48, 0], [0.5, 0.06], [0.42, 0.12], [0.3, 0.18], [0.16, 0.22], [0.001, 0.24]], 20);
      b.add("paleStone", ros, Tr(sx * 2.55, 8.35, D / 2 + 0.52), RX(PI / 2));
      b.add("paleStone", Geo.lathe([[0.22, 0], [0.2, 0.08], [0.001, 0.12]], 12), Tr(sx * 2.55, 8.35, D / 2 + 0.74), RX(PI / 2));
    }
    b.box("paleStone", 7.8, 0.3, 0.16, Tr(0, 9.6, D / 2 + 0.57));
    b.box("paleStone", W + 0.4, 0.32, 0.5, Tr(0, 9.95, D / 2 + 0.05)); // cornice
    for (let x = -W / 2 + 0.4; x < W / 2; x += 0.7) b.add("paleStone", corbel, Tr(x, 9.6, D / 2 + 0.18));
    // row of five cusped windows above the arch, the middle one a jharokha
    for (let k = -2; k <= 2; k++) {
      const x = k * 3.1;
      if (k === 0) {
        b.box("paleStone", 2.6, 0.2, 1.0, Tr(x, 10.3, D / 2 + 0.5));
        for (let cx = -1.05; cx <= 1.06; cx += 0.525) b.add("paleStone", corbel, Tr(x + cx, 9.95, D / 2 + 0.5));
        b.add("paleStone", Geo.openingPanel(2.4, 2.1, 0.14, cuspedArch(1.4, 1.0, 0.65, 7, 0.12), 32), Tr(x, 10.5, D / 2 + 0.92));
        b.box("window", 1.4, 1.7, 0.03, Tr(x, 10.5, D / 2 + 0.84));
        b.box("paleStone", 2.9, 0.08, 1.25, Tr(x, 12.6, D / 2 + 0.55));
        for (let bx = -1.05; bx <= 1.06; bx += 0.21) b.add("paleStone", baluster, Tr(x + bx, 10.5, D / 2 + 0.95), S(0.6, 0.6, 0.6));
      } else {
        b.add("paleStone", Geo.openingPanel(1.8, 1.9, 0.14, cuspedArch(1.0, 0.95, 0.55, 5, 0.12), 28), Tr(x, 10.6, D / 2 + 0.07));
        b.box("window", 1.0, 1.5, 0.03, Tr(x, 10.6, D / 2 + 0.0));
      }
    }
    b.box("paleStone", W, 0.22, D + 0.2, Tr(0, 12.6, 0));
    // merlons on the gate roof either side of the Nagarkhana
    for (let x = -W / 2 + 0.6; x < W / 2 - 0.4; x += 1.3) { if (Math.abs(x) < 6.2) continue; b.add("paleStone", KANGURA, Tr(x, 12.82, D / 2 + 0.05)); b.add("paleStone", KANGURA, Tr(x, 12.82, -D / 2 + 0.65)); }
    // inner facade
    b.add("basalt", Geo.openingPanel(6.6, 9.8, 0.3, pointedArch(4.8, 6.0, 2.95), 48), Tr(0, -1, -D / 2 - 0.15));
    // the doors: teak, 72 spikes per leaf (9 rows x 8 columns), iron straps, cone-headed bolts, wicket door
    doorLeaves(4.38, 5.0, 2.6, 1.3, { spikesRows: 9, spikesCols: 8, studRows: 4, wicket: true });
    // guard niches in the passage walls
    for (const sx of [-1, 1]) {
      b.add("paleStone", Geo.openingPanel(1.8, 2.8, 0.2, cuspedArch(1.2, 1.4, 0.7, 5, 0.1), 24), Tr(sx * 2.21, 0, -0.9), RY(sx * -PI / 2));
      b.box("dark", 0.01, 2.0, 1.15, Tr(sx * 2.194, 0.05, -0.9));
    }

    // ------------------------------------------- Nagarkhana gallery
    const NW = 11.4, ND = 9.2, base = 12.82;
    b.box("paleStone", NW + 0.7, 0.35, ND + 0.7, Tr(0, base, 0));
    for (let x = -NW / 2; x <= NW / 2 + 0.01; x += 0.76) { b.add("carvedTeak", Geo.box(0.18, 0.42, 0.55), Tr(x, base - 0.4, ND / 2 + 0.25)); b.add("carvedTeak", Geo.box(0.18, 0.42, 0.55), Tr(x, base - 0.4, -ND / 2 - 0.25)); }
    const colH = 2.7, cy = base + 0.35;
    const colProf = [[0.16, 0], [0.16, 0.05], [0.12, 0.08], [0.15, 0.16], [0.17, 0.26], [0.12, 0.36], [0.1, 0.42], [0.115, 0.5], [0.105, 1.2], [0.092, 1.9], [0.085, 2.15], [0.1, 2.2], [0.09, 2.26], [0.14, 2.38], [0.19, 2.5], [0.2, 2.55], [0.001, 2.56]];
    const colGeo = Geo.lathe(colProf, hi ? 16 : 10);
    const ring = Geo.lathe([[0.125, 0], [0.13, 0.03], [0.125, 0.06]], 12);
    const cols = [];
    const nF = 7, bayF = NW / nF, nS = 5, bayS = ND / nS;
    for (let k = 0; k <= nF; k++) { cols.push([-NW / 2 + k * bayF, ND / 2]); cols.push([-NW / 2 + k * bayF, -ND / 2]); }
    for (let k = 1; k < nS; k++) { cols.push([-NW / 2, -ND / 2 + k * bayS]); cols.push([NW / 2, -ND / 2 + k * bayS]); }
    for (const [x, z] of cols) {
      b.box("paleStone", 0.4, 0.14, 0.4, Tr(x, cy, z));
      b.add("teak", colGeo, Tr(x, cy + 0.14, z));
      for (const y of [0.62, 1.0, 1.6]) b.add("goldSmooth", ring, Tr(x, cy + 0.14 + y, z));
      b.box("carvedTeak", 0.38, 0.14, 0.38, Tr(x, cy + 0.14 + colH - 0.14, z));
    }
    // cusped arches between the columns (front, back, sides)
    const archF = Geo.openingPanel(bayF, colH - 0.1, 0.12, cuspedArch(bayF - 0.32, 1.35, 0.75, 7, 0.11), hi ? 36 : 20);
    const archS = Geo.openingPanel(bayS, colH - 0.1, 0.12, cuspedArch(bayS - 0.32, 1.35, 0.75, 7, 0.11), hi ? 36 : 20);
    for (let k = 0; k < nF; k++) {
      const x = -NW / 2 + (k + 0.5) * bayF;
      b.add("carvedTeak", archF, Tr(x, cy + 0.14, ND / 2));
      b.add("carvedTeak", archF, Tr(x, cy + 0.14, -ND / 2));
    }
    for (let k = 0; k < nS; k++) {
      const z = -ND / 2 + (k + 0.5) * bayS;
      b.add("carvedTeak", archS, Tr(-NW / 2, cy + 0.14, z), RY(PI / 2));
      b.add("carvedTeak", archS, Tr(NW / 2, cy + 0.14, z), RY(PI / 2));
    }
    // balustrade on the front and sides
    const rail = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
      b.with([Tr(x0, cy, z0), RY(a)], () => {
        b.box("teak", L, 0.08, 0.14, Tr(L / 2, 0.0, 0));
        b.box("teak", L, 0.07, 0.16, Tr(L / 2, 0.78, 0));
        for (let s = 0.12; s < L - 0.08; s += 0.17) b.add("teak", baluster, Tr(s, 0.08, 0), S(1, 1, 1));
      });
    };
    for (let k = 0; k < nF; k++) rail(-NW / 2 + k * bayF + 0.2, ND / 2 + 0.02, -NW / 2 + (k + 1) * bayF - 0.2, ND / 2 + 0.02);
    for (let k = 0; k < nS; k++) { rail(-NW / 2 - 0.02, -ND / 2 + k * bayS + 0.2, -NW / 2 - 0.02, -ND / 2 + (k + 1) * bayS - 0.2); rail(NW / 2 + 0.02, -ND / 2 + k * bayS + 0.2, NW / 2 + 0.02, -ND / 2 + (k + 1) * bayS - 0.2); }
    // enclosed drum chamber inside, with lit windows
    b.box("plaster", NW - 2.4, colH, ND - 2.6, Tr(0, cy, 0));
    for (let k = -2; k <= 2; k++) {
      b.add("carvedTeak", Geo.openingPanel(1.3, 1.9, 0.08, cuspedArch(0.8, 1.0, 0.5, 5, 0.12), 20), Tr(k * 1.7, cy + 0.3, (ND - 2.6) / 2 + 0.04));
      b.box("window", 0.8, 1.45, 0.02, Tr(k * 1.7, cy + 0.3, (ND - 2.6) / 2 + 0.01));
    }
    // a pair of nagara drums and a shehnai stand, visible through the arches
    for (const sx of [-1.4, 1.4]) {
      b.add("bronze", Geo.lathe([[0.001, 0], [0.3, 0.05], [0.42, 0.22], [0.45, 0.4], [0.44, 0.45], [0.001, 0.46]], 16), Tr(sx, cy, ND / 2 - 1.0));
      b.add("cloth", Geo.lathe([[0.44, 0], [0.001, 0.01]], 16), Tr(sx, cy + 0.46, ND / 2 - 1.0));
    }
    // architrave, frieze, chhajja with struts
    const top = cy + 0.14 + colH;
    for (const z of [ND / 2, -ND / 2]) { b.box("teak", NW + 0.4, 0.26, 0.3, Tr(0, top, z)); b.box("carvedTeak", NW + 0.4, 0.3, 0.2, Tr(0, top + 0.26, z)); }
    for (const x of [NW / 2, -NW / 2]) { b.box("teak", 0.3, 0.26, ND + 0.4, Tr(x, top, 0)); b.box("carvedTeak", 0.2, 0.3, ND + 0.4, Tr(x, top + 0.26, 0)); }
    b.box("plaster", NW + 0.2, 0.12, ND + 0.2, Tr(0, top + 0.56, 0));
    // chhajja: a sloping tiled skirt on carved brackets all round
    b.add("roof", skirt(NW + 0.5, ND + 0.5, NW + 2.4, ND + 2.4, 0.55), Tr(0, top + 0.62, 0));
    for (let x = -NW / 2; x <= NW / 2 + 0.01; x += bayF) for (const sgn of [1, -1]) b.add("carvedTeak", bracket, Tr(x, top - 0.05, sgn * (ND / 2 + 0.12)), RY(sgn > 0 ? 0 : PI), RY(-PI / 2));
    for (let z = -ND / 2; z <= ND / 2 + 0.01; z += bayS) for (const sgn of [1, -1]) b.add("carvedTeak", bracket, Tr(sgn * (NW / 2 + 0.12), top - 0.05, z), RY(sgn * PI / 2), RY(-PI / 2));
    // tiled hip roof, ridge cap, finials, the Bhagwa flag
    const rb = top + 0.68;
    b.add("roof", hipRoof(NW + 0.9, ND + 0.9, 1.75, NW - ND + 1.2), Tr(0, rb, 0));
    const ridgeL = NW - ND + 1.2;
    b.add("roof", Geo.tube([[-ridgeL / 2, 0, 0], [ridgeL / 2, 0, 0]], 0.09, 8), Tr(0, rb + 1.75, 0));
    const kalash = Geo.lathe([[0.001, 0], [0.12, 0.02], [0.2, 0.14], [0.21, 0.24], [0.12, 0.36], [0.08, 0.4], [0.14, 0.46], [0.06, 0.56], [0.04, 0.72], [0.001, 0.8]], 12);
    for (const x of [-ridgeL / 2, ridgeL / 2]) b.add("goldSmooth", kalash, Tr(x, rb + 1.8, 0));
    b.add("goldSmooth", kalash, Tr(0, rb + 1.8, 0), S(1.4, 1.6, 1.4));
    b.add("iron", Geo.prism(0.04, 0.03, 5.2, 8), Tr(0, rb + 2.9, 0));
    b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.07, 0.05], [0.05, 0.14], [0.001, 0.2]], 8), Tr(0, rb + 8.1, 0));
    b.add("saffron", flagGeo(2.6, 1.7), Tr(0.03, rb + 6.3, 0), RY(-0.5));
  }
  b.pop();

  // ---------------------------------------------------------- rampart stairs
  for (const s of STAIRS) {
    const n = 50, rise = 10.5 / n;
    const along = s.axis === "x" ? s.x1 - s.x0 : s.z1 - s.z0;
    const run = along / n;
    const wdt = s.axis === "x" ? s.z1 - s.z0 : s.x1 - s.x0;
    for (let k = 0; k < n; k++) {
      const h = rise * (k + 1);
      const t = s.up > 0 ? k : n - 1 - k;
      const c = (s.axis === "x" ? s.x0 : s.z0) + run * (t + 0.5);
      if (s.axis === "x") b.box("basalt", run + 0.01, h, wdt, Tr(c, 0, (s.z0 + s.z1) / 2));
      else b.box("basalt", wdt, h, run + 0.01, Tr((s.x0 + s.x1) / 2, 0, c));
    }
    // parapet on the open side
    const L = along, hh = 10.5;
    const open = s.axis === "x" ? [s.x0, s.z0 - 0.1] : (s.x0 > 0 ? [s.x0 - 0.1, s.z0] : [s.x1 + 0.1, s.z0]);
    const seg = 10;
    for (let k = 0; k < seg; k++) {
      const t0 = k / seg, t1 = (k + 1) / seg;
      const y0 = hh * (s.up > 0 ? t0 : 1 - t1), y1 = hh * (s.up > 0 ? t1 : 1 - t0);
      const y = Math.max(y0, y1);
      if (s.axis === "x") b.box("brick", L / seg, y + 0.8, 0.3, Tr(open[0] + L * (t0 + t1) / 2, 0, open[1]));
      else b.box("brick", 0.3, y + 0.8, L / seg, Tr(open[0], 0, open[1] + L * (t0 + t1) / 2));
    }
  }

  // ---------------------------------------------------------- palace plinths
  for (const [x0, z0, x1, z1, top] of PLINTHS) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    b.box("basalt", w, top + 0.3, d, Tr(cx, -0.3, cz));
    b.box("basalt", w + 0.24, 0.2, d + 0.24, Tr(cx, -0.08, cz));
    b.box("paleStone", w + 0.14, 0.1, d + 0.14, Tr(cx, top - 0.1, cz));
    b.box("basalt", w + 0.06, 0.05, d + 0.06, Tr(cx, top - 0.18, cz));
    // kerb on top
    b.box("paleStone", w, 0.05, 0.35, Tr(cx, top, z0 + 0.175)); b.box("paleStone", w, 0.05, 0.35, Tr(cx, top, z1 - 0.175));
    b.box("paleStone", 0.35, 0.05, d - 0.7, Tr(x0 + 0.175, top, cz)); b.box("paleStone", 0.35, 0.05, d - 0.7, Tr(x1 - 0.175, top, cz));
    // room foundations (ruined wall stubs) on the larger plinths
    if (w > 9 && d > 9) {
      const nx = Math.round(w / 6.4), nz = Math.round(d / 6.4);
      for (let i = 1; i < nx; i++) {
        const x = x0 + (w * i) / nx;
        for (let j = 0; j < nz; j++) { if (r() < 0.25) continue; b.box("basaltRough", 0.55, 0.12 + r() * 0.28, d / nz - 1.4, Tr(x, top, z0 + (d * (j + 0.5)) / nz)); }
      }
      for (let j = 1; j < nz; j++) {
        const z = z0 + (d * j) / nz;
        for (let i = 0; i < nx; i++) { if (r() < 0.25) continue; b.box("basaltRough", w / nx - 1.4, 0.12 + r() * 0.28, 0.55, Tr(x0 + (w * (i + 0.5)) / nx, top, z)); }
      }
    }
  }
  for (const [x0, z0, x1, z1, top] of PLATFORM) {
    b.box("basalt", x1 - x0, top, z1 - z0, Tr((x0 + x1) / 2, 0, (z0 + z1) / 2));
    b.box("paleStone", x1 - x0 + 0.06, 0.06, z1 - z0 + 0.06, Tr((x0 + x1) / 2, top - 0.06, (z0 + z1) / 2));
  }
  for (const [x0, z0, x1, z1, top] of STEPS) b.box("paleStone", x1 - x0, top + 0.02, z1 - z0, Tr((x0 + x1) / 2, -0.02, (z0 + z1) / 2));
  // column bases: square plinth, lotus cushion and the charred stump of a teak pillar here and there
  const baseLathe = Geo.lathe([[0.22, 0], [0.24, 0.04], [0.2, 0.08], [0.17, 0.11], [0.19, 0.14], [0.13, 0.17], [0.12, 0.2]], hi ? 14 : 8);
  const stump = Geo.prism(0.12, 0.11, 1, 10);
  const fountainRects = [...FOUNTAINS, HAZARI].map((f) => [f.c[0] - f.r - 0.2, f.c[1] - f.r - 0.2, f.c[0] + f.r + 0.2, f.c[1] + f.r + 0.2]);
  for (const [x, z, top] of columnBases()) {
    if (fountainRects.some(([a, c, bb, d]) => x > a && x < bb && z > c && z < d)) continue;
    const plinthTop = top - 0.22;
    b.box("paleStone", 0.55, 0.12, 0.55, Tr(x, plinthTop, z));
    b.add("paleStone", baseLathe, Tr(x, plinthTop + 0.1, z));
    if (r() < 0.18) b.add("dark", stump, Tr(x, plinthTop + 0.3, z), S(1, 0.2 + r() * 0.6, 1));
  }

  // ---------------------------------------------------------- fountains
  const lobed = (R, n, depth) => (a) => R * (1 - depth + depth * Math.abs(Math.cos((a * n) / 2)));
  function lobedRing(rf, y, sides = 96) { const ring = []; for (let j = 0; j < sides; j++) { const a = (j / sides) * 2 * PI; const rr = rf(a); ring.push([Math.cos(a) * rr, y, -Math.sin(a) * rr]); } return ring; }
  function jetArc(p0, p1, h, segs = 10) {
    const pts = [];
    for (let k = 0; k <= segs; k++) { const t = k / segs; pts.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t + 4 * h * t * (1 - t), p0[2] + (p1[2] - p0[2]) * t]); }
    return pts;
  }
  function tank(f, lobes, rimH = 0.55) {
    const R = f.r, rf = lobed(R, lobes, 0.07), ri = lobed(R - 0.32, lobes, 0.07);
    b.push(Tr(f.c[0], f.floor, f.c[1]));
    b.add("paleStone", Geo.loft([lobedRing(rf, 0), lobedRing(rf, rimH)]));
    b.add("paleStone", Geo.loft([lobedRing(rf, rimH), lobedRing((a) => rf(a) + 0.06, rimH + 0.05), lobedRing(ri, rimH + 0.05)]));
    b.add("paleStone", Geo.loft([lobedRing(ri, rimH + 0.05), lobedRing(ri, 0.05)]));
    b.add("water", Geo.loft([lobedRing(ri, rimH - 0.15), lobedRing(() => 0.01, rimH - 0.15)]));
    b.add("basalt", Geo.loft([lobedRing((a) => rf(a) + 0.25, -0.02), lobedRing((a) => rf(a) + 0.25, 0.06), lobedRing(rf, 0.06)]));
    b.pop();
  }
  function petal(len, wid, lift, thick = 0.07, cup = 0.1) {
    const rings = [];
    const U = 12, V = 9;
    for (let i = 0; i <= U; i++) {
      const u = i / U, wv = wid * Math.pow(Math.sin(PI * Math.min(1, u * 0.92 + 0.04)), 0.7) * (1 - 0.35 * u * u) + 0.01;
      const y = lift * u * u;
      const ring = [];
      for (let j = 0; j <= V; j++) { const v = -1 + (2 * j) / V; ring.push([u * len, y + cup * v * v * (0.3 + u) + thick / 2, v * wv / 2]); }
      for (let j = V; j >= 0; j--) { const v = -1 + (2 * j) / V; ring.push([u * len, y + cup * v * v * (0.3 + u) - thick / 2, v * wv / 2]); }
      rings.push(ring);
    }
    return Geo.loftOut(rings, {});
  }
  for (const f of FOUNTAINS) {
    tank(f, 16);
    b.push(Tr(f.c[0], f.floor, f.c[1]));
    b.add("paleStone", Geo.lathe([[0.5, 0], [0.45, 0.3], [0.22, 0.42], [0.18, 0.8], [0.34, 0.9], [0.36, 0.98], [0.06, 1.04], [0.001, 1.08]], 20));
    const p8 = petal(0.55, 0.3, 0.12, 0.04, 0.05);
    for (let k = 0; k < 8; k++) b.add("paleStone", p8, RY((k / 8) * 2 * PI), Tr(0.15, 0.95, 0));
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; b.add("jet", Geo.tube(jetArc([0, 1.08, 0], [Math.cos(a) * 1.8, 0.4, -Math.sin(a) * 1.8], 0.7), 0.014, 5, { capStart: false, capEnd: false })); }
    b.add("jet", Geo.tube([[0, 1.05, 0], [0, 2.2, 0]], (t) => 0.03 * (1 - t) + 0.006, 6));
    b.pop();
  }
  // Hazari Karanje: lobed tank, 16 outer petals each carrying 16 jets, 16 inner petals, the bud and a tall centre jet
  {
    const f = HAZARI;
    tank(f, 16, 0.6);
    b.push(Tr(f.c[0], f.floor, f.c[1]));
    const water = 0.45;
    const outer = petal(1.85, 0.72, 0.28, 0.09, 0.12);
    const inner = petal(1.1, 0.55, 0.42, 0.08, 0.1);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * PI;
      b.add("paleStone", outer, RY(a), Tr(0.55, water - 0.05, 0));
      b.add("paleStone", inner, RY(a + PI / 16), Tr(0.35, water + 0.12, 0), RZ(0.28));
      // 16 jets per petal, 8 along each edge, arcing in towards the bud
      for (let j = 0; j < 16; j++) {
        const side = j < 8 ? -1 : 1, t = ((j % 8) + 0.6) / 8.4;
        const rr = 0.55 + t * 1.75, half = 0.36 * Math.pow(Math.sin(PI * Math.min(1, t * 0.92 + 0.04)), 0.7) * (1 - 0.35 * t * t);
        const lx = rr, lz = side * half, ly = water - 0.05 + 0.28 * t * t + 0.09;
        const wx = Math.cos(a) * lx + Math.sin(a) * lz, wz = -Math.sin(a) * lx + Math.cos(a) * lz;
        const tx = Math.cos(a) * 0.25, tz = -Math.sin(a) * 0.25;
        b.add("jet", Geo.tube(jetArc([wx, ly, wz], [tx, water + 0.9, tz], 0.9 + t * 1.6, hi ? 10 : 6), 0.011, hi ? 5 : 3, { capStart: false, capEnd: false }));
      }
    }
    b.add("paleStone", Geo.lathe([[0.42, water], [0.46, water + 0.2], [0.4, water + 0.5], [0.3, water + 0.75], [0.16, water + 0.95], [0.05, water + 1.05], [0.001, water + 1.08]], 24));
    for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * PI; b.add("goldSmooth", Geo.prism(0.018, 0.012, 0.2, 5), Tr(Math.cos(a) * 0.38, water + 0.55, -Math.sin(a) * 0.38)); }
    b.add("jet", Geo.tube([[0, water + 1.05, 0], [0, water + 5.4, 0]], (t) => 0.05 * (1 - t) + 0.01, 8));
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; b.add("jet", Geo.tube(jetArc([0, water + 5.35, 0], [Math.cos(a) * 2.2, water + 0.05, -Math.sin(a) * 2.2], 0.5, 10), 0.012, 4, { capStart: false, capEnd: false })); }
    b.pop();
  }

  // ---------------------------------------------------------- garden walks, kerbs, hedges, lamps
  const walk = (x0, z0, x1, z1) => {
    const w = x1 - x0, d = z1 - z0;
    b.box("gravel", w, 0.05, d, Tr((x0 + x1) / 2, -0.01, (z0 + z1) / 2));
    if (w > d) { b.box("paleStone", w, 0.1, 0.14, Tr((x0 + x1) / 2, -0.02, z0)); b.box("paleStone", w, 0.1, 0.14, Tr((x0 + x1) / 2, -0.02, z1)); }
    else { b.box("paleStone", 0.14, 0.1, d, Tr(x0, -0.02, (z0 + z1) / 2)); b.box("paleStone", 0.14, 0.1, d, Tr(x1, -0.02, (z0 + z1) / 2)); }
  };
  walk(-55, -58, 66, -54.5); // inner perimeter walk, north
  walk(-56.5, -54.5, -53, 86); walk(65.5, -54.5, 69, 86); walk(-53, 84.5, 65.5, 88);
  walk(26, -27, 29, 84.5); walk(29, -25.5, 69, -22.5); walk(-53, 4, -35, 7); walk(29, 80, 65.5, 83);
  const lampPost = Geo.lathe([[0.12, 0], [0.12, 0.3], [0.07, 0.36], [0.05, 0.5], [0.045, 2.6], [0.07, 2.7], [0.05, 2.78]], 8);
  const lantern = Geo.lathe([[0.08, 0], [0.16, 0.08], [0.16, 0.42], [0.2, 0.46], [0.1, 0.58], [0.02, 0.66], [0.001, 0.7]], 6);
  const lampAt = [];
  for (let x = -48; x < 66; x += 14) lampAt.push([x, -53.6]);
  for (let z = -40; z < 86; z += 14) lampAt.push([-52.2, z], [64.6, z]);
  for (const [x, z] of lampAt) {
    b.add("black", lampPost, Tr(x, 0, z));
    b.add("black", lantern, Tr(x, 2.78, z));
    b.add("lamp", Geo.prism(0.12, 0.12, 0.3, 6), Tr(x, 2.88, z));
  }
  // ---------------------------------------------------------- inner garden after the Street View reference
  // raised rubble walk on the axis: a wide rough base and a cambered cobbled crown, about 0.3 m above the lawn
  {
    const L = PATH.z1 - PATH.z0, cz = (PATH.z0 + PATH.z1) / 2;
    b.box("basaltRough", 2.8, 0.12, L, Tr(PATH.x, -0.05, cz));
    b.box("rubble", 2.3, 0.2, L, Tr(PATH.x, -0.02, cz));
    b.box("rubble", 1.75, 0.27, L, Tr(PATH.x, -0.02, cz));
    b.box("rubble", 1.1, 0.3, L, Tr(PATH.x, -0.02, cz));
    // loose edge stones where the crown meets the lawn
    for (let z = PATH.z0 + 0.5; z < PATH.z1; z += 0.55 + r() * 0.5) for (const sd of [-1, 1]) {
      const w = 0.22 + r() * 0.2;
      b.add("basaltRough", Geo.box(w, 0.1 + r() * 0.08, 0.25 + r() * 0.25), Tr(PATH.x + sd * (1.4 + r() * 0.08), -0.04, z), RY(r() * 0.6 - 0.3));
    }
  }
  // sunken court with a stone balustrade at lawn level and a balustraded tank on its floor
  const balustrade = (pts, y, { post = 2.3, h = 0.92 } = {}) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1], L = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bz - az), bx - ax);
      b.push(Tr(ax, y, az), RY(a));
      b.box("paleStone", L, 0.16, 0.3, Tr(L / 2, 0, 0)); // plinth rail
      b.box("paleStone", L, 0.1, 0.26, Tr(L / 2, h - 0.1, 0)); // hand rail
      b.box("paleStone", L + 0.04, 0.04, 0.3, Tr(L / 2, h, 0));
      const np = Math.max(1, Math.round(L / post));
      for (let i = 0; i <= np; i++) {
        const x = (L * i) / np;
        b.box("paleStone", 0.34, h + 0.08, 0.34, Tr(x, 0, 0));
        b.box("paleStone", 0.42, 0.08, 0.42, Tr(x, h + 0.08, 0));
        if (i < np) { const seg = L / np, nb = Math.max(1, Math.floor((seg - 0.34) / 0.24)); for (let j = 0; j < nb; j++) b.add("paleStone", baluster, Tr(x + 0.17 + (seg - 0.34) * (j + 0.5) / nb, 0.16, 0), S(0.95, (h - 0.27) / 0.7, 0.95)); }
      }
      b.pop();
    }
  };
  {
    const { x0, x1, z0, z1, floor } = COURT, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // retaining walls (dressed basalt) and coping at lawn level
    b.box("basalt", w, -floor + 0.15, 0.5, Tr(cx, floor, z0 + 0.25)); b.box("basalt", w, -floor + 0.15, 0.5, Tr(cx, floor, z1 - 0.25));
    b.box("basalt", 0.5, -floor + 0.15, d - 1, Tr(x0 + 0.25, floor, cz)); b.box("basalt", 0.5, -floor + 0.15, d - 1, Tr(x1 - 0.25, floor, cz));
    b.box("paleStone", w + 0.5, 0.12, 0.8, Tr(cx, 0.05, z0 + 0.15)); b.box("paleStone", w + 0.5, 0.12, 0.8, Tr(cx, 0.05, z1 - 0.15));
    b.box("paleStone", 0.8, 0.12, d - 0.5, Tr(x0 + 0.15, 0.05, cz)); b.box("paleStone", 0.8, 0.12, d - 0.5, Tr(x1 - 0.15, 0.05, cz));
    // court floor: cobbled margin and worn grass
    b.box("rubble", w - 1, 0.1, d - 1, Tr(cx, floor - 0.1, cz));
    b.box("lawn", w - 3.2, 0.04, d - 3.2, Tr(cx, floor, cz));
    // steps down on the axis side
    for (let k = 0; k < 6; k++) b.box("paleStone", 0.32 * (6 - k) + 0.3, floor * -((k + 1) / 7) + 0.0001, 2.4, Tr(x1 - 0.5 - (0.32 * (6 - k) + 0.3) / 2, floor, cz));
    const rim = 0.15;
    balustrade([[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x1 - 0.3, cz - 1.4]], rim);
    balustrade([[x1 - 0.3, cz + 1.4], [x1 - 0.3, z1 - 0.3], [x0 + 0.3, z1 - 0.3], [x0 + 0.3, z0 + 0.3]], rim);
    // inner tank: stone kerb, its own balustrade, dark water
    const ix0 = x0 + 3.4, ix1 = x1 - 3.6, iz0 = z0 + 3.6, iz1 = z1 - 3.6, iw = ix1 - ix0, id = iz1 - iz0, icx = (ix0 + ix1) / 2, icz = (iz0 + iz1) / 2;
    b.box("basalt", iw, 0.45, 0.45, Tr(icx, floor, iz0 + 0.22)); b.box("basalt", iw, 0.45, 0.45, Tr(icx, floor, iz1 - 0.22));
    b.box("basalt", 0.45, 0.45, id - 0.9, Tr(ix0 + 0.22, floor, icz)); b.box("basalt", 0.45, 0.45, id - 0.9, Tr(ix1 - 0.22, floor, icz));
    b.box("dark", iw - 0.9, 0.02, id - 0.9, Tr(icx, floor + 0.02, icz));
    b.box("water", iw - 0.9, 0.02, id - 0.9, Tr(icx, floor + 0.28, icz));
    balustrade([[ix0 + 0.2, iz0 + 0.2], [ix1 - 0.2, iz0 + 0.2], [ix1 - 0.2, iz1 - 0.2], [ix0 + 0.2, iz1 - 0.2], [ix0 + 0.2, iz0 + 0.2]], floor + 0.45, { h: 0.8 });
  }
  // east lawn: low rubble foundation walls of the lost halls, parallel to the axis like in the photo
  {
    const fw = (x0, z0, x1, z1, h) => { const w = Math.abs(x1 - x0) || 0.5, d = Math.abs(z1 - z0) || 0.5; b.box("rubble", w, h, d, Tr((x0 + x1) / 2, -0.03, (z0 + z1) / 2)); b.box("basaltRough", w + 0.12, 0.06, d + 0.12, Tr((x0 + x1) / 2, -0.03, (z0 + z1) / 2)); };
    const [ex0, ez0, ex1, ez1] = EAST_LAWN;
    for (const x of [ex0 + 0.4, ex0 + 4.2, ex0 + 8.1, ex1 - 3.6, ex1 - 0.4]) fw(x - 0.25, ez0 - 11, x + 0.25, ez1, 0.18 + r() * 0.2);
    for (const z of [ez0 + 0.3, ez0 + 7.6, ez0 + 15.2, ez1 - 0.3]) fw(ex0, z - 0.25, ex1, z + 0.25, 0.14 + r() * 0.16);
    for (const z of [-61.2, -55.8]) fw(ex0, z - 0.25, 24.5, z + 0.25, 0.16);
  }
  // excavated floors: broad basalt slabs at different levels with broken edges and wall stubs
  {
    const [rx0, rz0, rx1, rz1] = RUINS, rects = [[rx0, rz0, rx1, rz1]];
    for (let it = 0; it < 18; it++) {
      rects.sort((p, q) => (q[2] - q[0]) * (q[3] - q[1]) - (p[2] - p[0]) * (p[3] - p[1]));
      const [a0, c0, a1, c1] = rects.shift();
      if ((a1 - a0) > (c1 - c0)) { const m = a0 + (a1 - a0) * (0.35 + r() * 0.3); rects.push([a0, c0, m, c1], [m, c0, a1, c1]); }
      else { const m = c0 + (c1 - c0) * (0.35 + r() * 0.3); rects.push([a0, c0, a1, m], [a0, m, a1, c1]); }
    }
    for (const [a0, c0, a1, c1] of rects) {
      if (r() < 0.12) continue; // a patch of grass where the floor is gone
      const gap = 0.35 + r() * 0.5, w = a1 - a0 - gap, d = c1 - c0 - gap, cx = (a0 + a1) / 2, cz = (c0 + c1) / 2, h = 0.2 + r() * 0.75;
      b.box("basaltRough", w, h, d, Tr(cx, -0.05, cz));
      b.box("basalt", w - 0.2, 0.05, d - 0.2, Tr(cx, h - 0.05, cz));
      if (r() < 0.55) { const iw = w * (0.4 + r() * 0.35), idd = d * (0.4 + r() * 0.35); b.box("basaltRough", iw, 0.12 + r() * 0.2, idd, Tr(cx + (r() - 0.5) * (w - iw), h - 0.02, cz + (r() - 0.5) * (d - idd))); }
      // broken wall stubs along one edge
      if (r() < 0.5) { const n = 2 + Math.floor(r() * 4); for (let k = 0; k < n; k++) b.box("rubble", 0.55, 0.2 + r() * 0.45, 0.8 + r() * 1.6, Tr(a0 + gap / 2 + 0.3, h - 0.02, c0 + (d * (k + 0.5)) / n)); }
    }
  }
  // clipped yellow-green bushes on the lawns and big shrubs by the court
  {
    // lumpy clipped bush: a sphere with its vertices pushed in and out, flat bottom
    const bush = lowGeo.sphere(1, hi ? 14 : 9, hi ? 10 : 6);
    { const p = bush.p; if (p) for (let i = 0; i < p.length; i += 3) { const k = 1 + (Math.sin(p[i] * 7.1 + p[i + 2] * 5.3) * Math.sin(p[i + 1] * 6.7 + p[i] * 3.1)) * 0.07; p[i] *= k; p[i + 2] *= k; p[i + 1] = Math.max(-0.45, p[i + 1] * k); } }
    const spots = [[6.6, -58.5, 0.75], [7.2, -46.3, 0.9], [6.8, -33.5, 0.8], [10.5, -40, 0.6], [6.9, -27.9, 0.7], [23.6, -44, 1.1], [24.2, -34.5, 1.3], [-1.3, -58, 0.7], [-18.2, -40, 1.2], [-18.5, -31.5, 1.0], [25, -58.6, 1.4]];
    for (const [x, z, sc] of spots) b.add("shrub", bush, Tr(x, sc * 0.55, z), S(sc * (1 + r() * 0.2), sc * (0.78 + r() * 0.12), sc * (1 + r() * 0.2)));
  }

  // floodlight boxes at the bastion feet and before the Dilli Darwaza
  for (const bs of BASTIONS) {
    const a = Math.atan2(bs.c[1] - CENTRE[1], bs.c[0] - CENTRE[0]);
    const x = bs.c[0] + Math.cos(a) * (bs.r + 2), z = bs.c[1] + Math.sin(a) * (bs.r + 2);
    b.box("black", 0.5, 0.35, 0.4, Tr(x, 0, z));
    b.box("lamp", 0.42, 0.25, 0.05, Tr(x, 0.05, z - Math.sin(a) * 0.2), RY(-a));
  }

  const group = b.build(T, (k) => mats.get(k), "Shaniwar_Wada_HD");
  group.userData.tris = b.tris;
  group.userData.holes = [[COURT.x0 + 0.02, COURT.z0 + 0.02, COURT.x1 - 0.02, COURT.z1 - 0.02]]; // ground to cut open
  group.userData.noStep = [[COURT.x0, COURT.z0, COURT.x1, COURT.z1], EAST_LAWN]; // old invisible plinths to drop
  return { group, mats, tris: b.tris };
}

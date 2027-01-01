// Pu La Deshpande Udyan (the Okayama friendship garden, Sinhagad Road), v50, for the `pula` map.
// From the Street View notes: a long winding canal-like pond with stone-pitched banks and small round islets
// (one tree or clipped shrub each), little arched bridges and stepping-stone crossings, clipped round shrub
// mounds, tall narrow columnar conifers, thick bamboo groves, a single fountain jet, a pavilion with a dark
// pyramid roof, a black granite plaque boulder, a red brick building with round arches near the entrance,
// red laterite (murum) paths and stone lanterns.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=51.3";
import { ground as gh, stdMats, lampPost, waterLevels } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, RZ, S } = M4;
const PI = Math.PI;
const POND = [[-75.9,82.2],[-17.4,117.7],[-1.9,129.8],[5.4,144.7],[17.5,176.1],[19.7,209.8],[23.9,225.4],[41.3,266.5],[47.2,270.1],[53.1,268.3],[56.1,262.0],[54.7,223.5],[51.9,209.3],[45.9,196.0],[31.3,170.8],[9.6,142.4],[1.4,128.8],[-9.2,117.2],[-27.3,88.7],[-37.6,81.5],[-58.0,71.1],[-34.3,33.1],[-23.4,-0.5],[-9.5,-31.4],[-5.1,-47.0],[-4.1,-53.4],[-4.6,-55.0],[-3.5,-57.1],[0.7,-83.3],[11.7,-122.6],[-1.5,-133.5],[-9.4,-82.5],[-21.2,-48.0],[-25.5,-19.9],[-28.9,-8.9],[-45.0,25.9],[-69.8,60.4],[-86.8,39.1],[-99.9,25.5],[-125.8,18.7],[-151.7,14.3],[-153.3,15.0],[-138.5,32.2],[-111.5,44.0]];
const POND_TRI = [1,0,43,43,42,41,43,41,40,43,40,39,43,39,38,43,38,37,43,37,36,33,32,31,31,30,29,31,29,28,31,28,27,31,27,26,26,25,24,26,24,23,26,23,22,22,21,20,20,19,18,20,18,17,20,17,16,15,14,13,15,13,12,15,12,11,15,11,10,15,10,9,15,9,8,15,8,7,7,6,5,7,5,4,2,1,43,2,43,36,33,31,26,33,26,22,15,7,4,15,4,3,15,3,2,34,33,22,34,22,20,16,15,2,16,2,36,35,34,20,20,16,36,20,36,35]; // earcut of POND
const ISLETS = [[-52, 86, 4.5], [-14, -5, 3.2], [38, 238, 3.0], [-2, -55, 2.6]];
const GARDEN = [[-207,-23],[11,-243],[28,-231],[-22,-171],[67,-98],[95,-134],[119,-113],[94,-52],[41,-36],[24,9],[131,69],[75,277],[51,310],[22,310],[-176,92],[-140,55]];
const BRIDGES = [{ a: [-84.4, 42.1], b: [-100.3, 56.0], rise: 2.0, w: 2.4 }, { a: [25.8, 163.6], b: [15.0, 169.7], rise: 1.5, w: 2.0 }, { a: [-21.5, -46.0], b: [-6.5, -42.2], rise: 1.6, w: 2.0 }];
const STONES = [[[-14.1, 109.5], [-20.4, 115.9]], [[-10.1, -80.3], [-0.1, -78.1]]];
const JET = [-34, 96];
const PAVILION = { x: -118, z: 60, r: 0.72 };
const BOULDER = [-165, 0];
const BRICK = { x: -172, z: -28, r: -0.79 };
const BAMBOO = [[40, 250, 9], [70, 235, 8], [-130, 70, 7], [60, 110, 8], [-60, -80, 7], [20, -150, 7], [-100, 0, 6]];

function inPoly(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function distPoly(poly, x, z) {
  let d = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length], dx = x1 - x0, dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - x0 - dx * t, z - z0 - dz * t));
  }
  return d;
}
// the ring offset by d metres (positive = outward), using averaged edge normals
function offsetRing(ring, d) {
  let a = 0; for (let i = 0; i < ring.length; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length]; a += x0 * z1 - x1 * z0; }
  const sgn = a > 0 ? -1 : 1, n = ring.length;
  return ring.map((p, i) => {
    const q0 = ring[(i - 1 + n) % n], q1 = ring[(i + 1) % n];
    let e0x = p[0] - q0[0], e0z = p[1] - q0[1], e1x = q1[0] - p[0], e1z = q1[1] - p[1];
    const l0 = Math.hypot(e0x, e0z) || 1, l1 = Math.hypot(e1x, e1z) || 1;
    let nx = e0z / l0 + e1z / l1, nz = -(e0x / l0 + e1x / l1); const l = Math.hypot(nx, nz) || 1;
    nx = (nx / l) * sgn; nz = (nz / l) * sgn;
    return [p[0] + nx * d, p[1] + nz * d];
  });
}
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function shrub(b, x, z, r, key = "shrub") { const g = gh(x, z); b.add(key, Geo.lathe([[r, 0], [r * 1.05, r * 0.35], [r * 0.85, r * 0.75], [r * 0.45, r * 0.98], [0.001, r * 1.05]], 9), Tr(x, g - 0.05, z), S(1, 0.85, 1)); }
function conifer(b, x, z, h, y) {
  const g = y ?? gh(x, z), r = h * 0.13;
  b.add("bark", Geo.prism(0.12, 0.1, h * 0.2, 5), Tr(x, g, z));
  b.add("conifer", Geo.lathe([[r * 0.7, 0], [r, h * 0.2], [r * 0.95, h * 0.55], [r * 0.6, h * 0.82], [0.001, h]], 9), Tr(x, g + h * 0.1, z));
}
function lantern(b, x, z) { // a granite toro on the path side
  const g = gh(x, z);
  b.with([Tr(x, g - 0.3, z)], () => {
    b.add("granite", Geo.prism(0.45, 0.5, 0.55, 6)); b.add("granite", Geo.prism(0.22, 0.26, 0.9, 6), Tr(0, 0.25, 0));
    b.add("granite", Geo.prism(0.38, 0.3, 0.16, 6), Tr(0, 1.15, 0)); b.box("lamp", 0.42, 0.34, 0.42, Tr(0, 1.31, 0));
    b.add("granite", Geo.prism(0.62, 0.05, 0.32, 6), Tr(0, 1.65, 0)); b.add("granite", Geo.lathe([[0.1, 0], [0.08, 0.1], [0.001, 0.2]], 6), Tr(0, 1.95, 0));
  });
}

export function buildPulaGarden(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("shrub", { color: 0x3f6b2a, roughness: 0.95 });
  reg("shrubLight", { color: 0x6f8f34, roughness: 0.95 });
  reg("conifer", { color: 0x2b4a27, roughness: 0.95 });
  reg("bark", { color: 0x4a3626, roughness: 1 });
  reg("bamboo", { color: 0x7d9a3c, roughness: 0.6 });
  reg("bambooLeaf", { color: 0x4f7a2a, roughness: 0.9, side: T.DoubleSide });
  reg("granite", { color: 0x1c1c1e, roughness: 0.35, metalness: 0.1 });
  reg("pyramid", { color: 0x2a2c30, roughness: 0.55, metalness: 0.3 });
  reg("lacquer", { color: 0xa8321f, roughness: 0.5 });
  reg("bankStone", { color: 0x6e6860, roughness: 0.95 });
  reg("pondWater", { color: 0x2c4a3a, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.78, depthWrite: false, side: T.DoubleSide });
  reg("redBrick", { color: 0xa24a2e, roughness: 0.9 });
  reg("murum", { color: 0xa25a3a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const b = new Builder();
  let pondMesh = null;
  const lv = waterLevels("pula"); const W = lv.length ? lv[lv.length - 1] : -4.35;

  // ---------------------------------------------------------------- stone-pitched banks round the pond
  {
    const inner = offsetRing(POND, -0.8), outer = offsetRing(POND, 2.4);
    const ri = inner.map(([x, z]) => [x, W - 0.5, z]);
    const ro = outer.map(([x, z]) => [x, Math.max(W + 0.3, gh(x, z) + 0.06), z]);
    const lip = offsetRing(POND, 2.9).map(([x, z]) => [x, Math.max(W + 0.3, gh(x, z) + 0.03), z]);
    b.add("bankStone", Geo.loft([ri, ro], { closed: true, smooth: false }));
    b.add("granite", Geo.loft([ro, lip], { closed: true, smooth: false }));
    // rocks set along the bank: larger boulders at the bends
    if (hi) for (let i = 0; i < POND.length; i++) {
      const [x0, z0] = outer[i], [x1, z1] = outer[(i + 1) % outer.length], L = Math.hypot(x1 - x0, z1 - z0);
      for (let s = 0; s < L; s += 3.2) {
        const f = s / L, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, r = 0.35 + rnd() * 0.5;
        b.add(rnd() < 0.6 ? "basalt" : "bankStone", Geo.lathe([[r, 0], [r * 1.1, r * 0.4], [r * 0.7, r * 0.85], [0.001, r]], 6), Tr(x, Math.max(W + 0.2, gh(x, z) - 0.1), z), RY(rnd() * 6), S(1.2, 0.7, 0.9));
      }
    }
  }

  // ---------------------------------------------------------------- the water: dark green, glassy, reflecting the banks
  {
    const pos = [], n = [], uv = [];
    for (const [x, z] of POND) { pos.push(x, W + 0.03, z); n.push(0, 1, 0); uv.push(x / 8, z / 8); }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(POND_TRI.slice().reverse());
    pondMesh = new T.Mesh(g, mats.get("pondWater")); pondMesh.name = "PuLa_Pond"; pondMesh.renderOrder = 2;
  }

  // ---------------------------------------------------------------- islets, each with one tree or a clipped shrub
  ISLETS.forEach(([x, z, r], k) => {
    b.add("bankStone", Geo.lathe([[r + 0.6, -0.6], [r + 0.3, 0.2], [r, 0.35]], 20), Tr(x, W, z));
    b.add("lawn", Geo.lathe([[r, 0.34], [r * 0.7, 0.62], [0.001, 0.75]], 20), Tr(x, W, z));
    if (k % 2 === 0) conifer(b, x, z, 6 + k, W + 0.6);
    else b.add("shrub", Geo.lathe([[r * 0.55, 0], [r * 0.6, 0.5], [r * 0.4, 1.1], [0.001, 1.3]], 10), Tr(x, W + 0.6, z));
  });

  // ---------------------------------------------------------------- arched bridges: teak deck, red lacquer rails
  for (const br of BRIDGES) {
    const [ax, az] = br.a, [bx, bz] = br.b, L0 = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L0, uz = (bz - az) / L0;
    const A = [ax - ux * 2.5, az - uz * 2.5], B = [bx + ux * 2.5, bz + uz * 2.5], L = L0 + 5;
    const ya = Math.max(W + 0.5, gh(A[0], A[1])), yb = Math.max(W + 0.5, gh(B[0], B[1]));
    const rot = Math.atan2(-(B[1] - A[1]), B[0] - A[0]);
    b.with([Tr(A[0], 0, A[1]), RY(rot)], () => {
      const N = 18, deck = [], railL = [], railR = [];
      for (let k = 0; k <= N; k++) { const f = k / N, y = ya + (yb - ya) * f + Math.sin(f * PI) * br.rise; deck.push([f * L, y, 0]); railL.push([f * L, y + 1.0, -br.w / 2]); railR.push([f * L, y + 1.0, br.w / 2]); }
      const top = deck.map(([x, y]) => [[x, y, -br.w / 2], [x, y, br.w / 2]]), bot = deck.map(([x, y]) => [[x, y - 0.35, -br.w / 2], [x, y - 0.35, br.w / 2]]);
      b.add("teak", Geo.loft(top.map((p, i) => [p[0], p[1], bot[i][1], bot[i][0]]), { closed: true, smooth: false }));
      for (const rail of [railL, railR]) {
        b.add("lacquer", Geo.tube(rail, 0.06, 6));
        rail.forEach(([x, y, z], k) => { if (k % 3 === 0) b.add("lacquer", Geo.prism(0.07, 0.07, 1.05, 6), Tr(x, y - 1.05, z)); });
        const mid = rail.map(([x, y, z]) => [x, y - 0.5, z]); b.add("lacquer", Geo.tube(mid, 0.035, 5));
      }
      for (const f of [0, 1]) for (const z of [-br.w / 2, br.w / 2]) b.add("lacquer", Geo.prism(0.11, 0.11, 1.35, 8), Tr(f * L, (f ? yb : ya) - 0.1, z)); // end posts
      for (const f of [0, 1]) b.add("lacquer", Geo.lathe([[0.001, 0], [0.13, 0.05], [0.13, 0.12], [0.001, 0.3]], 8), Tr(f * L, (f ? yb : ya) + 1.25, -br.w / 2));
      b.add("bankStone", Geo.box(1.2, 1.6, br.w + 0.8), Tr(2.2, W - 0.9, 0)); b.add("bankStone", Geo.box(1.2, 1.6, br.w + 0.8), Tr(L - 2.2, W - 0.9, 0));
    });
  }

  // ---------------------------------------------------------------- stepping-stone crossings
  for (const [[ax, az], [bx, bz]] of STONES) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 1.05);
    for (let k = -1; k <= n + 1; k++) {
      const f = k / n, x = ax + (bx - ax) * f + Math.sin(k * 2.3) * 0.25, z = az + (bz - az) * f + Math.cos(k * 1.7) * 0.25;
      b.add("paleStone", Geo.prism(0.42 + (k % 3) * 0.06, 0.46, 0.9, 9), Tr(x, W - 0.7, z), RY(k));
    }
  }

  // ---------------------------------------------------------------- the single fountain jet
  {
    const [x, z] = JET;
    b.add("basalt", Geo.lathe([[0.9, -0.6], [0.8, 0.12], [0.45, 0.2]], 14), Tr(x, W, z));
    b.add("jet", Geo.lathe([[0.12, 0], [0.09, 2.5], [0.05, 5.2], [0.001, 6]], 10), Tr(x, W + 0.15, z));
    b.add("jet", Geo.lathe([[1.6, 0], [1.1, 0.35], [0.3, 0.6], [0.001, 0.65]], 16), Tr(x, W, z));
  }

  // ---------------------------------------------------------------- the pavilion: granite floor, teak posts, dark pyramid roof
  {
    const { x, z, r } = PAVILION, g = gh(x, z);
    b.with([Tr(x, g, z), RY(r)], () => {
      b.box("granite", 6.4, 0.5, 6.4, Tr(0, -0.2, 0)); b.box("paleStone", 1.6, 0.18, 0.6, Tr(0, -0.2, 3.5));
      for (const [px, pz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) { b.add("teak", Geo.prism(0.14, 0.14, 2.9, 8), Tr(px, 0.3, pz)); b.add("granite", Geo.prism(0.24, 0.24, 0.2, 8), Tr(px, 0.3, pz)); }
      for (const s of [-1, 1]) { b.box("teak", 5.6, 0.22, 0.2, Tr(0, 3.05, s * 2.6)); b.box("teak", 0.2, 0.22, 5.6, Tr(s * 2.6, 3.05, 0)); }
      b.box("teak", 5, 0.08, 0.5, Tr(0, 0.75, -2.4)); b.box("teak", 0.5, 0.08, 5, Tr(-2.4, 0.75, 0)); // benches
      b.add("pyramid", Geo.prism(5.6, 0.2, 2.5, 4), Tr(0, 3.25, 0), RY(PI / 4));
      b.add("pyramid", Geo.prism(5.7, 5.6, 0.12, 4), Tr(0, 3.15, 0), RY(PI / 4));
      b.add("bronze", Geo.lathe([[0.2, 0], [0.12, 0.3], [0.16, 0.45], [0.001, 0.9]], 8), Tr(0, 5.7, 0));
    });
  }

  // ---------------------------------------------------------------- the black granite plaque boulder
  {
    const [x, z] = BOULDER, g = gh(x, z);
    b.add("granite", Geo.lathe([[1.6, 0], [1.75, 0.5], [1.4, 1.2], [0.8, 1.6], [0.001, 1.75]], 9), Tr(x, g - 0.2, z), RY(0.5), S(1.3, 1, 0.8));
    b.box("bronze", 1.2, 0.7, 0.05, Tr(x + 0.9, g + 0.55, z + 1.3), RY(-0.45), RZ(0.05));
    for (let k = 0; k < 9; k++) shrub(b, x - 3 + (k % 3) * 1.6, z + 2.6 + Math.floor(k / 3) * 1.3, 0.6, "shrubLight");
  }

  // ---------------------------------------------------------------- the red brick building with round arches near the entrance
  {
    const { x, z, r } = BRICK, g = gh(x, z);
    b.with([Tr(x, g, z), RY(r)], () => {
      const Wd = 16, D = 8, H = 4.6;
      b.box("granite", Wd + 1, 0.45, D + 1, Tr(0, -0.3, 0));
      b.box("redBrick", Wd, 0.5, D, Tr(0, 0.15, 0));
      for (const s of [-1, 1]) b.box("redBrick", 0.6, H, D, Tr(s * (Wd / 2 - 0.3), 0.15, 0));
      b.box("redBrick", Wd, H, 0.6, Tr(0, 0.15, -D / 2 + 0.3));
      const n = 5, bay = (Wd - 1.2) / n;
      for (let k = 0; k <= n; k++) b.box("redBrick", 0.7, H * 0.62, 0.7, Tr(-Wd / 2 + 0.6 + k * bay, 0.15, D / 2 - 0.35));
      for (let k = 0; k < n; k++) { // a round arch over each bay of the front arcade
        const cx = -Wd / 2 + 0.6 + (k + 0.5) * bay, rr = bay / 2 - 0.35, y0 = 0.15 + H * 0.62, pts = [];
        for (let s = 0; s <= 12; s++) { const a = PI - (s / 12) * PI; pts.push([cx + Math.cos(a) * rr, y0 + Math.sin(a) * rr, D / 2 - 0.35]); }
        b.add("redBrick", Geo.tube(pts, 0.32, 6, { capStart: false, capEnd: false }));
        b.box("redBrick", bay, H - (H * 0.62 + rr) + 0.2, 0.7, Tr(cx, y0 + rr - 0.1, D / 2 - 0.35));
      }
      b.box("window", Wd - 2, 2.2, 0.08, Tr(0, 0.8, -D / 2 + 0.65));
      b.box("plaster", Wd + 0.6, 0.25, D + 0.6, Tr(0, H + 0.15, 0));
      b.add("roof", Geo.prism(Math.hypot(Wd, D) * 0.56, 0.2, 2.2, 4), Tr(0, H + 0.4, 0), RY(PI / 4), S(1, 1, D / Wd * 1.2));
    });
  }

  // ---------------------------------------------------------------- red laterite paths round the pond, stone lanterns
  {
    const a = offsetRing(POND, 3.2), c = offsetRing(POND, 5.6);
    const N = POND.length, segs = [];
    for (let i = 0; i < N; i++) {
      const [x0, z0] = a[i], [x1, z1] = a[(i + 1) % N], [u0, v0] = c[i], [u1, v1] = c[(i + 1) % N];
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3));
      for (let k = 0; k <= n; k++) { const f = k / n, px = x0 + (x1 - x0) * f, pz = z0 + (z1 - z0) * f, qx = u0 + (u1 - u0) * f, qz = v0 + (v1 - v0) * f; segs.push([[px, gh(px, pz) + 0.05, pz], [qx, gh(qx, qz) + 0.05, qz]]); }
    }
    const inside = ([p, q]) => inPoly(GARDEN, p[0], p[2]) && inPoly(GARDEN, q[0], q[2]);
    let run = [];
    const flush = () => { if (run.length > 1) b.add("murum", Geo.loft(run.map(([p, q]) => [p, q]), { closed: false, smooth: false })); run = []; };
    for (const s of segs) { if (inside(s)) run.push(s); else flush(); }
    flush();
    const lp = offsetRing(POND, 6.8);
    lp.forEach(([x, z], i) => { if (i % 4 === 1 && inPoly(GARDEN, x, z)) lantern(b, x, z); });
    const lq = offsetRing(POND, 8.5);
    lq.forEach(([x, z], i) => { if (i % 6 === 3 && inPoly(GARDEN, x, z)) lampPost(b, x, z, 3.8); });
  }

  // ---------------------------------------------------------------- clipped shrub mounds and columnar conifers on the lawns
  {
    let shr = 0, con = 0;
    const want = hi ? 340 : 190;
    for (let t = 0; t < 6000 && shr + con < want; t++) {
      const x = -207 + rnd() * 338, z = -243 + rnd() * 553;
      if (!inPoly(GARDEN, x, z) || inPoly(POND, x, z)) continue;
      const dp = distPoly(POND, x, z); if (dp < 7.5) continue;
      if (Math.hypot(x - PAVILION.x, z - PAVILION.z) < 7 || Math.hypot(x - BRICK.x, z - BRICK.z) < 14) continue;
      if (BAMBOO.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r + 2)) continue;
      if (dp < 22 && rnd() < 0.35) { conifer(b, x, z, 7 + rnd() * 5); con++; }
      else { const r = 0.7 + rnd() * 1.1; shrub(b, x, z, r, rnd() < 0.3 ? "shrubLight" : "shrub"); if (rnd() < 0.4) shrub(b, x + r * 1.3, z + r * 0.4, r * 0.7); shr++; }
    }
  }

  // ---------------------------------------------------------------- bamboo groves
  for (const [bx, bz, r] of BAMBOO) {
    if (!inPoly(GARDEN, bx, bz) || inPoly(POND, bx, bz)) continue;
    const n = hi ? 70 : 34;
    for (let k = 0; k < n; k++) {
      const a = rnd() * PI * 2, d = Math.sqrt(rnd()) * r, x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d;
      if (inPoly(POND, x, z) || distPoly(POND, x, z) < 2) continue;
      const h = 8 + rnd() * 4, lean = (d / r) * 0.12, dir = a, g = gh(x, z);
      const top = [x + Math.cos(dir) * lean * h, g + h, z + Math.sin(dir) * lean * h];
      b.add("bamboo", Geo.tube([[x, g - 0.2, z], [x + Math.cos(dir) * lean * h * 0.4, g + h * 0.5, z + Math.sin(dir) * lean * h * 0.4], top], 0.05 + rnd() * 0.03, 4));
      for (let l = 0; l < 7; l++) { // small drooping leaf tufts along the upper culm, tipped every way
        const f = 0.45 + l * 0.08, px = x + (top[0] - x) * f, py = g + h * f, pz = z + (top[2] - z) * f;
        b.add("bambooLeaf", Geo.lathe([[0.001, 0.1], [0.55, -0.15], [0.35, -0.55], [0.001, -0.7]], 5), Tr(px + Math.sin(l * 2.1 + k) * 0.5, py, pz + Math.cos(l * 1.7 + k) * 0.5), RY(rnd() * 6), RZ((rnd() - 0.5) * 0.9), S(1.4, 0.8, 0.6));
      }
    }
  }

  const group = b.build(T, (k) => mats.get(k), "PuLa_Garden_HD");
  if (pondMesh) group.add(pondMesh);
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

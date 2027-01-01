// Balewadi: Shree Shiv Chhatrapati Sports Complex (v50), for the `balewadi` map. From the Street View notes:
//  - the athletics stadium on a N-S axis: red eight-lane 400 m track round the football pitch, a bowl of terraced
//    seating in coloured blocks, the white curved cantilever roof over the west stand on tapered back masts,
//    four lattice floodlight masts at the corners;
//  - the equestrian statue of Shivaji Maharaj on a red granite plinth at the main roundabout.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=51.3";
import { ground as gh, stdMats, lampPost } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const C = { x: 67, z: 5, rot: 0.063 }; // pitch centre; local +z runs along the long axis (south)
const LS = 42.2, R0 = 37.5, LANES = 8, LW = 1.22; // track straight half-length, inner radius, lanes
const STATUE = [-40, -128];

// a point on the stadium-shaped path at offset r from the axis, t in [0,1) going round (starts on the east straight)
function sp(r, t) {
  const L = 4 * LS + 2 * PI * r, s = ((t % 1) + 1) % 1 * L;
  if (s < 2 * LS) return [r, -LS + s];
  if (s < 2 * LS + PI * r) { const a = (s - 2 * LS) / r; return [r * Math.cos(a), LS + r * Math.sin(a)]; }
  if (s < 4 * LS + PI * r) return [-r, LS - (s - 2 * LS - PI * r)];
  const a = PI + (s - 4 * LS - PI * r) / r; return [r * Math.cos(a), -LS + r * Math.sin(a)];
}
function ring(r, y, n = 120, t0 = 0, t1 = 1) { const out = []; for (let k = 0; k <= n; k++) { const [x, z] = sp(r, t0 + (t1 - t0) * (k / n)); out.push([x, y, z]); } return out; }
function trackTexture(T) { // red synthetic with white lane lines across the width (u across, v along)
  const c = document.createElement("canvas"); c.width = 512; c.height = 64; const g = c.getContext("2d");
  g.fillStyle = "#a8402e"; g.fillRect(0, 0, 512, 64);
  for (let k = 0; k < 1200; k++) { g.fillStyle = k % 2 ? "rgba(120,40,28,0.35)" : "rgba(196,92,70,0.3)"; g.fillRect((k * 53) % 512, (k * 29) % 64, 2, 2); }
  g.fillStyle = "#f3efe8"; for (let l = 0; l <= 8; l++) g.fillRect(Math.round(l * (511 / 8)) - (l === 8 ? 3 : 0), 0, 3, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

function horseAndRider(b, key) { // generic equestrian figure, facing local +x, rearing slightly
  b.add(key, Geo.lathe([[0.001, -1.2], [0.42, -1.0], [0.55, -0.4], [0.58, 0.3], [0.48, 0.9], [0.001, 1.15]], 12), Tr(0, 1.75, 0), RZ(-PI / 2 + 0.18), S(1, 1, 0.8)); // barrel
  b.add(key, Geo.tube([[0.9, 2.0, 0], [1.35, 2.7, 0], [1.55, 3.05, 0]], 0.26, 8)); // neck
  b.add(key, Geo.lathe([[0.001, 0], [0.2, 0.08], [0.22, 0.35], [0.13, 0.7], [0.001, 0.78]], 8), Tr(1.55, 3.1, 0), RZ(-PI / 2 - 0.9)); // head
  for (const s of [-1, 1]) b.add(key, Geo.prism(0.07, 0.04, 0.22, 5), Tr(1.52, 3.25, s * 0.09)); // ears
  for (const z of [-0.22, 0.22]) b.add(key, Geo.tube([[-0.85, 1.55, z], [-0.95, 0.8, z], [-0.9, 0.05, z]], 0.1, 6)); // hind legs
  b.add(key, Geo.tube([[0.85, 1.6, -0.22], [0.95, 0.8, -0.22], [0.9, 0.05, -0.22]], 0.095, 6)); // front leg down
  b.add(key, Geo.tube([[0.9, 1.65, 0.22], [1.3, 1.35, 0.22], [1.55, 1.55, 0.22]], 0.095, 6)); // front leg raised
  b.add(key, Geo.tube([[-1.15, 1.9, 0], [-1.5, 1.4, 0.05], [-1.55, 0.7, 0.08]], 0.1, 6)); // tail
  // rider: legs astride, torso, turban, the right arm raising a sword
  for (const z of [-0.42, 0.42]) b.add(key, Geo.tube([[0, 2.35, z * 0.6], [0.15, 1.95, z], [0.05, 1.45, z]], 0.1, 6));
  b.add(key, Geo.lathe([[0.26, 0], [0.3, 0.35], [0.27, 0.7], [0.16, 0.85]], 10), Tr(0, 2.3, 0));
  b.add(key, Geo.lathe([[0.001, 0], [0.13, 0.03], [0.14, 0.15], [0.001, 0.26]], 10), Tr(0.02, 3.15, 0));
  b.add(key, Geo.lathe([[0.15, 0], [0.18, 0.08], [0.14, 0.17], [0.001, 0.24]], 10), Tr(0.02, 3.35, 0)); // turban
  b.add(key, Geo.tube([[0.05, 3.0, -0.3], [0.25, 3.35, -0.45], [0.35, 3.8, -0.4]], 0.07, 6)); // sword arm
  b.add(key, Geo.tube([[0.36, 3.82, -0.4], [0.7, 4.9, -0.35]], 0.03, 4)); // sword
  b.add(key, Geo.tube([[0.05, 3.0, 0.3], [0.35, 2.7, 0.28], [0.75, 2.75, 0.1]], 0.07, 6)); // rein arm
}

function latticeMast(b, key, h) {
  const base = 1.6, top = 0.5, n = 14;
  const legs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (const [sx, sz] of legs) b.add(key, Geo.tube([[sx * base, 0, sz * base], [sx * top, h, sz * top]], 0.09, 5));
  for (let k = 0; k < n; k++) {
    const y0 = (k / n) * h, y1 = ((k + 1) / n) * h, w0 = base + (top - base) * (k / n), w1 = base + (top - base) * ((k + 1) / n);
    for (let i = 0; i < 4; i++) {
      const [ax, az] = legs[i], [bx, bz] = legs[(i + 1) % 4];
      b.add(key, Geo.tube([[ax * w0, y0, az * w0], [bx * w1, y1, bz * w1]], 0.04, 4));
      b.add(key, Geo.tube([[ax * w1, y1, az * w1], [bx * w1, y1, bz * w1]], 0.035, 4));
    }
  }
}

export function buildBalewadiStadium(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("track", { map: trackTexture(T), roughness: 0.85, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  reg("pitchGrass", { color: 0x4f8a3a, roughness: 0.95 });
  reg("stripeGrass", { color: 0x5d9a44, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  reg("terrace", { color: 0xbdb8ae, roughness: 0.9 });
  ["#c8312a", "#1f5fae", "#e2b21c", "#2f8a4a", "#e06a1f"].forEach((c, i) => reg("seat" + i, { color: new T.Color(c), roughness: 0.6 }));
  reg("roofWhite", { color: 0xf5f5f2, roughness: 0.5, metalness: 0.2, side: T.DoubleSide });
  reg("steelGrey", { color: 0xb8bcbf, roughness: 0.4, metalness: 0.6 });
  reg("floodHead", { color: 0xfffbe8, emissive: 0xfff3c8, emissiveIntensity: 0.9 });
  reg("redGranite", { color: 0x8a3a2e, roughness: 0.35, metalness: 0.1 });
  const b = new Builder();
  const G = gh(C.x, C.z); // the pad is flattened to one height in the terrain

  b.with([Tr(C.x, G, C.z), RY(C.rot)], () => {
    // ---------------------------------------------------------------- pitch, mown stripes
    b.box("pitchGrass", 2 * R0 - 1, 0.08, 2 * LS + 40, Tr(0, 0, 0));
    for (let k = -5; k <= 5; k += 2) b.box("stripeGrass", 70, 0.02, 9.5, Tr(0, 0.09, k * 9.5));
    // ---------------------------------------------------------------- the red track: a ribbon from the inner kerb out 8 lanes, then a run-off
    {
      const n = 160, inner = ring(R0, 0.1, n), outer = ring(R0 + LANES * LW, 0.1, n);
      const g = Geo.loft(inner.map((p, i) => [outer[i], p]), { closed: false, smooth: false });
      b.add("track", g);
      const apron = ring(R0 + LANES * LW + 3, 0.09, n);
      b.add("terrace", Geo.loft(outer.map((p, i) => [apron[i], [p[0], 0.08, p[2]]]), { closed: false, smooth: false }));
      b.add("whitePaint", Geo.tube(ring(R0 - 0.08, 0.16, n), 0.08, 4)); // the kerb
    }
    // ---------------------------------------------------------------- the seating bowl: front wall, 28 stepped rows in coloured blocks, back wall
    const rFront = R0 + LANES * LW + 3, rows = 28, tread = 0.85, rise = 0.42, yFront = 1.3;
    const rBack = rFront + rows * tread, yTop = yFront + rows * rise;
    {
      const n = 120;
      b.add("concrete", Geo.loft([ring(rFront, 0, n), ring(rFront, yFront, n)], { closed: false, smooth: false }));
      const sectors = 16;
      for (let sct = 0; sct < sectors; sct++) {
        const t0 = sct / sectors, t1 = (sct + 1) / sectors, key = "seat" + (sct % 5), m = 10;
        for (let r = 0; r < rows; r++) {
          const ra = rFront + r * tread, rb = ra + tread, ya = yFront + r * rise, yb = ya + rise;
          const k2 = (r % 6 === 5) ? "terrace" : key; // aisle-colour gangways every sixth row
          b.add("terrace", Geo.loft([ring(ra, ya, m, t0, t1), ring(ra, yb, m, t0, t1)], { closed: false, smooth: false }));
          b.add(k2, Geo.loft([ring(ra, yb, m, t0, t1), ring(rb, yb, m, t0, t1)], { closed: false, smooth: false }));
        }
      }
      b.add("concrete", Geo.loft([ring(rBack, yTop, n), ring(rBack, yTop + 1.2, n), ring(rBack + 0.4, yTop + 1.2, n), ring(rBack + 0.4, 0, n)], { closed: false, smooth: false }));
      // outer facade: pale concrete with dark openings at the concourse
      for (let k = 0; k < 64; k++) { const [x, z] = sp(rBack + 0.45, (k + 0.5) / 64); b.box("window", 2.2, 2.6, 0.08, Tr(x, 1.0, z), RY(Math.atan2(x, z))); }
    }
    // ---------------------------------------------------------------- the white cantilever roof over the west stand
    {
      const t0 = 0.5 + 0.02, t1 = 0.75 - 0.02 + 0.25 * 0; // the west straight runs t in [0.5 .. 0.5 + straight share]
      const L = 4 * LS + 2 * PI * rBack, tS = (2 * LS + PI * rBack) / L, tE = tS + (2 * LS) / L;
      const a0 = tS - 0.03, a1 = tE + 0.03, n = 40, prof = [[rBack + 2, yTop + 10.5], [rBack - 8, yTop + 9.6], [rBack - 18, yTop + 8.0], [rFront + 2, yTop + 6.4]];
      b.add("roofWhite", Geo.loft(prof.map(([r, y]) => ring(r, y, n, a0, a1)), { closed: false, smooth: true }));
      b.add("steelGrey", Geo.tube(ring(rFront + 2, yTop + 6.35, n, a0, a1), 0.18, 6)); // front edge beam
      for (let k = 0; k <= 10; k++) {
        const t = a0 + (a1 - a0) * (k / 10), [xb, zb] = sp(rBack + 3, t), [xf, zf] = sp(rFront + 2, t), [xm, zm] = sp(rBack - 8, t);
        b.add("steelGrey", Geo.tube([[xb, 0, zb], [xb, yTop + 14, zb]], 0.35, 8)); // tapered back mast (single radius, cheap)
        b.add("steelGrey", Geo.tube([[xb, yTop + 14, zb], [xm, yTop + 9.7, zm]], 0.06, 4)); // ties
        b.add("steelGrey", Geo.tube([[xb, yTop + 14, zb], [xf, yTop + 6.5, zf]], 0.06, 4));
      }
      void t0; void t1;
    }
    // ---------------------------------------------------------------- four lattice floodlight masts with lamp heads
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const x = sx * 60, z = sz * 104, h = 44;
      b.with([Tr(x, 0, z), RY(Math.atan2(-x, -z))], () => {
        b.add("concrete", Geo.prism(2.4, 2.6, 0.8, 8));
        latticeMast(b, "steelGrey", h);
        b.box("steelGrey", 7.5, 4.4, 0.4, Tr(0, h, 0.3));
        for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) b.box("floodHead", 0.9, 0.7, 0.2, Tr(-3.1 + c * 1.24, h + 0.35 + r * 1.0, 0.6), RX(0.35));
      });
    }
    // scoreboards and goal posts
    b.box("black", 14, 5, 0.6, Tr(0, yTop + 3.5, LS + rBack + 1.2)); for (const sx of [-5, 5]) b.box("steelGrey", 0.5, yTop + 3.5, 0.5, Tr(sx, 0, LS + rBack + 1.6));
    for (const s of [-1, 1]) { const z = s * (LS + 12); b.add("whitePaint", Geo.tube([[-3.66, 0, z], [-3.66, 2.44, z], [3.66, 2.44, z], [3.66, 0, z]], 0.06, 6)); }
  });

  // ---------------------------------------------------------------- the equestrian statue on its red granite plinth
  {
    const [x, z] = STATUE, g = gh(x, z);
    b.with([Tr(x, g, z)], () => {
      b.add("lawn", Geo.prism(9.5, 9.5, 0.35, 32));
      b.add("concrete", Geo.lathe([[9.6, 0], [9.6, 0.45], [9.2, 0.45]], 32));
      b.box("redGranite", 6.2, 1.0, 4.2, Tr(0, 0.3, 0)); b.box("redGranite", 5.2, 2.6, 3.2, Tr(0, 1.3, 0)); b.box("redGranite", 5.6, 0.4, 3.6, Tr(0, 3.9, 0));
      b.box("bronze", 2.4, 0.9, 0.05, Tr(0, 2.0, 1.62));
      b.with([Tr(0, 4.3, 0), RY(Math.atan2(-22 - x, -112 - z) - PI / 2 + 0.5), S(1.25, 1.25, 1.25)], () => horseAndRider(b, "bronze"));
    });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2 + 0.2; lampPost(b, x + Math.cos(a) * 8.6, z + Math.sin(a) * 8.6, 3.6, g + 0.35); }
  }

  const group = b.build(T, (k) => mats.get(k), "Balewadi_Stadium_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

// Temple kit: shared pieces for the hyper-detailed landmarks outside the old city (v47).
// Nagara / Bhumija shikharas, mouldings, chhatri kiosks, balustrades, statues and flags, all built with the
// heritage kit's Builder so each landmark stays one merged mesh per material. No image files, no blob: URLs.
import { Geo, M4, lowGeo } from "./heritage_kit.js?v=51.3";

const { T: Tr, RY, RZ, S } = M4;
const PI = Math.PI;
export const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// plan ring of a square (half-width a) with a central bhadra and pratiratha offsets, ordered like a lathe ring
export function planRing(a, y, { p1 = 0.14, p2 = 0.07, perSide = 28 } = {}) {
  const ring = [];
  const off = (s) => { const t = Math.abs(s); const b1 = 1 - smooth(0.26, 0.3, t), b2 = 1 - smooth(0.58, 0.62, t); return a * (p1 * b1 + p2 * (b2 - b1)); };
  const sides = [(s) => [a + off(s), -s * a], (s) => [s * a, -(a + off(s))], (s) => [-(a + off(s)), s * a], (s) => [-s * a, a + off(s)]];
  for (const f of sides) for (let k = 0; k < perSide; k++) { const s = -1 + (2 * k) / perSide; const [x, z] = f(s); ring.push([x, y, z]); }
  return ring;
}
// curvilinear Nagara spire: tiers (bhumi) every 1/levels of the height, each with a slightly recessed band
export function shikharaRings(a0, H, levels = 9, steps = 44, perSide = 28, taper = 0.6, bulge = 1.7) {
  const rings = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, lv = (t * levels) % 1, band = lv > 0.86 ? 0.965 : 1;
    const a = a0 * (1 - taper * Math.pow(t, bulge)) * band;
    rings.push(planRing(a, t * H, { perSide, p1: 0.14 * (1 - 0.3 * t), p2: 0.07 * (1 - 0.3 * t) }));
  }
  return rings;
}
export function amalakaGeo(R, h, ribs = 32) {
  const rings = [];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10, ang = -PI / 2 + t * PI, r0 = Math.cos(ang) * R + 0.02, y = (Math.sin(ang) * 0.5 + 0.5) * h, ring = [];
    for (let j = 0; j < ribs * 3; j++) { const a = (j / (ribs * 3)) * 2 * PI; const rr = r0 * (1 + 0.07 * Math.max(0, Math.cos(a * ribs))); ring.push([Math.cos(a) * rr, y, -Math.sin(a) * rr]); }
    rings.push(ring);
  }
  return Geo.loft(rings);
}
export const kalashGeo = () => Geo.lathe([[0.001, 0], [0.1, 0.02], [0.17, 0.12], [0.18, 0.22], [0.1, 0.32], [0.07, 0.36], [0.12, 0.42], [0.05, 0.52], [0.035, 0.68], [0.001, 0.76]], 14);

export function flagGeo(w = 1.6, h = 0.7) {
  const g = { p: [], n: [], u: [], i: [] };
  for (let k = 0; k <= 12; k++) { const t = k / 12; for (const q of [[t * w, h - 0.6 * h * t, Math.sin(t * 5) * 0.12 * t], [t * w, 0, Math.sin(t * 5) * 0.12 * t]]) { g.p.push(...q); g.n.push(0, 0, 1); g.u.push(q[0], q[1]); } }
  for (let k = 0; k < 12; k++) { const a = k * 2; g.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  return g;
}

// stepped plinth / wall mouldings (adhisthana): bands of [height, outset] from the bottom, on a rectangle
export function mouldedBase(b, key, w, d, bands, y0 = 0, accent) {
  let y = y0;
  for (const [h, o, k] of bands) { b.box(k || key, w + 2 * o, h, d + 2 * o, Tr(0, y, 0)); y += h; }
  if (accent) b.box(accent, w + 0.06, 0.06, d + 0.06, Tr(0, y - 0.03, 0));
  return y;
}

// full spire with urushringas climbing the faces, karnashringas on the corners, amalaka, kalash and flag.
// opts.bhumija: rows of miniature spirelets in the quadrants instead of the smooth Nagara body (Shinde temple)
export function shikhara(b, { key, gold = "goldSmooth", a, H, levels = 9, hi = true, bhumija = false, flag = "saffron", kalashScale = 2.4 }) {
  const mini = (s, lv = 5, st = hi ? 16 : 8, ps = hi ? 7 : 4) => Geo.loftOut(shikharaRings(a * s, H * s * 0.92, lv, st, ps));
  const am = (R, ribs = hi ? 16 : 10) => amalakaGeo(R, R * 0.5, ribs);
  const kal = kalashGeo();
  b.add(key, Geo.loftOut(shikharaRings(a, H, levels, hi ? 54 : 30, hi ? 28 : 14)));
  // tier bands
  for (let k = 1; k < levels; k++) {
    const t = k / levels - 0.02, aa = a * (1 - 0.6 * Math.pow(t, 1.7)), p = { p1: 0.14 * (1 - 0.3 * t), p2: 0.07 * (1 - 0.3 * t), perSide: hi ? 20 : 10 };
    b.add(key, Geo.loftOut([planRing(aa + 0.06, t * H - 0.06, p), planRing(aa + 0.06, t * H + 0.06, p)]));
  }
  // gavaksha (chaitya arch) medallions on every tier
  const gav = Geo.lathe([[0.2, 0], [0.21, 0.04], [0.15, 0.08], [0.07, 0.11], [0.001, 0.12]], hi ? 10 : 6);
  for (let k = 1; k < levels; k++) {
    const t = (k - 0.45) / levels, aa = a * (1 - 0.6 * Math.pow(t, 1.7)), p1 = 0.14 * (1 - 0.3 * t), p2 = 0.07 * (1 - 0.3 * t), sc = (a / 4.3) * (1 - t * 0.4);
    for (let f = 0; f < 4; f++) b.with([RY((f / 4) * 2 * PI)], () => {
      b.add(key, gav, Tr(aa * (1 + p1), t * H, 0), RZ(-PI / 2), S(sc * 1.4));
      for (const sz of [-1, 1]) b.add(key, gav, Tr(aa * (1 + p2), t * H, sz * aa * 0.45), RZ(-PI / 2), S(sc));
    });
  }
  const miniA = mini(0.42), miniB = mini(0.3), miniC = mini(0.22), miniD = mini(0.14, 3, hi ? 7 : 5, 3);
  const amA = am(a * 0.42 * 0.42), amB = am(a * 0.3 * 0.42), amC = am(a * 0.22 * 0.42), amD = am(a * 0.14 * 0.42, 6);
  for (let k = 0; k < 4; k++) b.with([RY((k / 4) * 2 * PI)], () => {
    b.add(key, miniA, Tr(a * 0.93, 0, 0)); b.add(key, amA, Tr(a * 0.93, H * 0.42 * 0.92, 0)); b.add(gold, kal, Tr(a * 0.93, H * 0.42 * 0.92 + a * 0.09, 0), S(a * 0.19));
    b.add(key, miniB, Tr(a * 0.83, H * 0.3, 0)); b.add(key, amB, Tr(a * 0.83, H * 0.3 + H * 0.3 * 0.92, 0)); b.add(gold, kal, Tr(a * 0.83, H * 0.576 + a * 0.06, 0), S(a * 0.14));
    for (const sz of [-1, 1]) {
      b.add(key, miniC, Tr(a * 0.98, 0, sz * a * 0.98)); b.add(key, amC, Tr(a * 0.98, H * 0.22 * 0.92, sz * a * 0.98)); b.add(gold, kal, Tr(a * 0.98, H * 0.2 + a * 0.05, sz * a * 0.98), S(a * 0.11));
      if (bhumija) {
        // Bhumija: vertical chains of spirelets filling each quadrant between the central band and the corner
        for (let r = 0; r < 5; r++) {
          const t = 0.12 + r * 0.15, aa = a * (1 - 0.6 * Math.pow(t, 1.7));
          for (const f of [0.55, 0.78]) {
            const s = 1 - t * 0.7;
            b.with([Tr(aa * 1.02, t * H, sz * aa * f), S(s)], () => { b.add(key, miniD); b.add(key, amD, Tr(0, H * 0.14 * 0.92, 0)); });
          }
        }
      }
    }
  });
  // griva, amalaka, kalash, flag
  const topA = a * 0.4;
  b.add(key, Geo.lathe([[topA * 0.9, 0], [topA * 0.7, 0.3 * a / 4.3], [topA * 0.6, 0.45 * a / 4.3]], 24), Tr(0, H, 0));
  b.add(key, amalakaGeo(topA * 1.05, 0.95 * a / 4.3, hi ? 32 : 18), Tr(0, H + 0.42 * a / 4.3, 0));
  b.add(key, Geo.lathe([[topA * 0.6, 0], [topA * 0.4, 0.15], [topA * 0.45, 0.25]], 16), Tr(0, H + 1.35 * a / 4.3, 0));
  const ky = H + 1.6 * a / 4.3;
  b.add(gold, kal, Tr(0, ky, 0), S(kalashScale * a / 4.3, kalashScale * 1.15 * a / 4.3, kalashScale * a / 4.3));
  if (flag) {
    b.add("iron", Geo.prism(0.035, 0.03, 3.2 * a / 4.3, 8), Tr(0, ky + 0.76 * kalashScale * 1.15 * a / 4.3, 0));
    b.add(flag, flagGeo(1.6 * a / 4.3, 0.7 * a / 4.3), Tr(0.03, ky + 0.76 * kalashScale * 1.15 * a / 4.3 + 2.4 * a / 4.3, 0), RY(-0.6));
  }
  return ky;
}

// temple wall (mandovara) on a square sanctum: pilastered offsets, niches with deities, kumbha and kalasha mouldings
export function mandovara(b, { key, dark = "dark", a, h, hi = true, niches = true, statueKey }) {
  const p1 = 0.14, p2 = 0.07;
  b.add(key, Geo.loftOut([planRing(a, 0, { p1, p2 }), planRing(a, h, { p1, p2 })], { smooth: false }));
  // kumbha (pot) and kalasha mouldings at the foot, kapota (cornice) at the top
  for (const [y, hh, o] of [[0, 0.25, 0.14], [0.25, 0.18, 0.08], [0.43, 0.12, 0.11], [h - 0.35, 0.15, 0.1], [h - 0.2, 0.2, 0.22]]) {
    b.add(key, Geo.loftOut([planRing(a + o, y, { p1, p2 }), planRing(a + o, y + hh, { p1, p2 })], { smooth: false }));
    b.add(key, Geo.loftOut([planRing(a + o, y + hh, { p1, p2 }), planRing(a * 0.2, y + hh, { p1, p2 })], { smooth: false }));
  }
  // two string courses
  for (const y of [h * 0.42, h * 0.62]) b.add(key, Geo.loftOut([planRing(a + 0.05, y, { p1, p2 }), planRing(a + 0.05, y + 0.08, { p1, p2 })]));
  if (!niches) return;
  // niches (devakoshtha) on three bhadras with a small deity figure; the fourth (front) is left for the door
  for (let f = 1; f < 4; f++) b.with([RY((f / 4) * 2 * PI)], () => {
    const x = a * (1 + p1) + 0.02;
    b.box(dark, 0.06, h * 0.32, a * 0.36, Tr(x - 0.02, h * 0.22, 0));
    b.box(key, 0.2, 0.12, a * 0.46, Tr(x, h * 0.22 - 0.12, 0));
    b.box(key, 0.2, 0.14, a * 0.46, Tr(x, h * 0.54, 0));
    for (const sz of [-1, 1]) b.add(key, Geo.prism(0.07, 0.07, h * 0.32, 6), Tr(x + 0.04, h * 0.22, sz * a * 0.2));
    figure(b, statueKey || key, x - 0.02, h * 0.22, 0, h * 0.28 / 1.8, hi);
    // little sikhara-like pediment over the niche
    b.add(key, Geo.loftOut(shikharaRings(a * 0.14, h * 0.2, 3, 6, 4)), Tr(x, h * 0.56, 0));
  });
}

// a standing figure about 1.8 m tall at scale 1 (statues on parapets, deities in niches)
export function figure(b, key, x, y, z, s = 1, hi = true) {
  const sides = hi ? 7 : 5;
  b.with([Tr(x, y, z), S(s)], () => {
    b.add(key, Geo.lathe([[0.28, 0], [0.3, 0.1], [0.22, 0.12]], sides));
    b.add(key, Geo.lathe([[0.2, 0.12], [0.24, 0.5], [0.19, 0.95], [0.22, 1.2], [0.25, 1.38], [0.12, 1.46]], sides));
    b.add(key, lowGeo.sphere(0.13, sides, 6), Tr(0, 1.6, 0));
    b.add(key, Geo.lathe([[0.09, 0], [0.05, 0.14], [0.001, 0.22]], sides), Tr(0, 1.72, 0));
    for (const sx of [-1, 1]) b.add(key, Geo.prism(0.05, 0.045, 0.6, 6), Tr(sx * 0.26, 0.8, 0), RZ(sx * 0.12));
  });
}

// open pavilion: 4 pillars, a chhajja, a ribbed dome and a finial. size = side length
export function chhatriKiosk(b, { key, domeKey, goldKey = "goldSmooth", x = 0, y = 0, z = 0, size = 2, h = 2.2, hi = true }) {
  const sides = hi ? 20 : 10, r = size / 2;
  b.with([Tr(x, y, z)], () => {
    b.box(key, size + 0.2, 0.2, size + 0.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(key, Geo.lathe([[0.1, 0], [0.1, 0.15], [0.07, 0.2], [0.06, h - 0.25], [0.09, h - 0.15], [0.12, h]], 8), Tr(sx * (r - 0.12), 0.2, sz * (r - 0.12)));
    // chhajja: thin sloping eave
    b.add(key, Geo.lathe([[r * 1.45, 0], [r * 1.1, 0.22], [r * 0.9, 0.26]], 4, { phase: PI / 4, smooth: false }), Tr(0, h + 0.2, 0));
    b.box(key, size, 0.25, size, Tr(0, h + 0.46, 0));
    const dome = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10; const ang = t * PI / 2; dome.push([Math.max(0.001, Math.cos(ang) * r * 0.82 * (1 + 0.12 * Math.sin(t * PI))), Math.sin(ang) * r * 0.95]); }
    b.add(domeKey || key, Geo.lathe(dome, sides), Tr(0, h + 0.71, 0));
    b.add(goldKey, kalashGeo(), Tr(0, h + 0.71 + r * 0.92, 0), S(r * 0.7));
  });
}

// balustrade along +x from 0..len: plinth rail, lathe-turned balusters, coping
export function balustrade(b, key, len, h = 0.9, { spacing = 0.34, hi = true } = {}) {
  b.box(key, len, 0.12, 0.3, Tr(len / 2, 0, 0));
  b.box(key, len, 0.1, 0.34, Tr(len / 2, h - 0.1, 0));
  if (!hi) { b.box(key, len, h - 0.22, 0.12, Tr(len / 2, 0.12, 0)); return; }
  const bal = Geo.lathe([[0.06, 0], [0.045, 0.2], [0.08, 0.42], [0.04, 0.62], [0.05, h - 0.22]], 5);
  const n = Math.max(1, Math.floor(len / spacing));
  for (let k = 0; k < n; k++) b.add(key, bal, Tr((k + 0.5) * (len / n), 0.12, 0));
}

export function hipRoofGeo(w, d, h) {
  const g = { p: [], n: [], u: [], i: [] };
  const x = w / 2, z = d / 2, r = Math.max(0, (w - d) / 2);
  const P = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [-r, h, 0], [r, h, 0]];
  const faces = [[0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4]];
  for (const f of faces) {
    const base = g.p.length / 3; const a = P[f[0]], b = P[f[1]], c = P[f[2]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
    for (const k of f) { g.p.push(...P[k]); g.n.push(...n); g.u.push(P[k][0] + P[k][2], P[k][1] * 1.4); }
    g.i.push(base, base + 1, base + 2); if (f.length === 4) g.i.push(base, base + 2, base + 3);
  }
  return g;
}

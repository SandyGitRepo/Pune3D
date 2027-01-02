// Named office buildings for the v50+ places (Hinjewadi IT park, Magarpatta Cybercity), rebuilt from their real
// OpenStreetMap footprints so people can tell which building is which:
//  - curtain-wall / cladding facades from one small canvas tile per style (UVs in metres, so bays and floors line up),
//  - a granite plinth, a parapet, the building's name as plain-text letters on the roof edge that faces the road,
//  - an entrance canopy with glass doors and steps down to the road, flower beds along the front,
//  - a gate sign (or a Cybercity-style totem) near the road.
// Footprints, ground levels and the entrance edge come from <place>/hd_buildings.json, written by
// tools/newplace/build_place.py from the place's `hd_buildings` config. Names are plain text, never logos.
import { Geo, M4 } from "./heritage_kit.js?v=51.3";
import { ground as gh } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, RX } = M4;
const PI = Math.PI;

// wall: base colour, glass colour, spandrel colour, mullion colour, bay width (m), floor height (m), glass share of the floor
export const STYLES = {
  skyblue:   { glass: "#4f89c8", glass2: "#3c73b0", band: "#3a6aa2", mull: "#d8dee4", bay: 1.5, floor: 3.8, share: 0.95, cap: 0xe9e7e1, rough: 0.12, metal: 0.55, signCol: "#0e3a6b" }, // Magarpatta: sky-blue reflective glass
  infosys:   { glass: "#5d96a3", glass2: "#4b8190", band: "#e6e0d2", mull: "#a9a79f", bay: 1.8, floor: 3.9, share: 0.72, cap: 0xd9ccb2, rough: 0.5, metal: 0.15, signCol: "#0f5aa6" },
  infosysB1: { glass: "#2d4a72", glass2: "#253f63", band: "#e3d6bb", mull: "#cbbd9f", bay: 3.0, floor: 3.9, share: 0.58, cap: 0xe3d6bb, rough: 0.5, metal: 0.2, signCol: "#0f5aa6" },
  teal:      { glass: "#3f8d92", glass2: "#347b80", band: "#f1f3f2", mull: "#dfe6e6", bay: 1.6, floor: 3.9, share: 0.86, cap: 0xf1f3f2, rough: 0.18, metal: 0.45, signCol: "#0b3b6f" },
  stonebrown:{ glass: "#24385a", glass2: "#1d2f4d", band: "#b59a7a", mull: "#8c7458", bay: 2.2, floor: 3.6, share: 0.42, cap: 0xb59a7a, rough: 0.7, metal: 0.1, signCol: "#f7941d" },
  podium:    { glass: "#2b3d52", glass2: "#243446", band: "#e9e7e1", mull: "#c9c6bd", bay: 3.0, floor: 3.6, share: 0.36, cap: 0xeeece6, rough: 0.6, metal: 0.1, signCol: "#1a1a1a" },
  whiteglass:{ glass: "#2f4a5c", glass2: "#28404f", band: "#eeeeea", mull: "#d4d6d4", bay: 2.4, floor: 3.9, share: 0.6, cap: 0xf0f0ec, rough: 0.35, metal: 0.25, signCol: "#1a3a6e" },
  blueglass: { glass: "#2e5c8a", glass2: "#26507a", band: "#27486b", mull: "#a9b4bf", bay: 1.5, floor: 3.9, share: 0.85, cap: 0xb8c0c8, rough: 0.18, metal: 0.5, signCol: "#ffffff" },
  greyglass: { glass: "#35444f", glass2: "#2c3a44", band: "#b8bcc0", mull: "#9ca3a8", bay: 2.0, floor: 3.9, share: 0.62, cap: 0xc2c5c8, rough: 0.3, metal: 0.3, signCol: "#f07f1e" },
  beige:     { glass: "#3d5563", glass2: "#334a57", band: "#d8c7a6", mull: "#a79b84", bay: 2.6, floor: 3.6, share: 0.5, cap: 0xd8c7a6, rough: 0.6, metal: 0.1, signCol: "#7a1f12" },
  concrete:  { glass: "#34495a", glass2: "#2c3e4c", band: "#bdb8ae", mull: "#8d887e", bay: 3.2, floor: 3.8, share: 0.5, cap: 0xbdb8ae, rough: 0.8, metal: 0.05, signCol: "#1c4c8c" },
  terracotta:{ glass: "#3b4f5a", glass2: "#324550", band: "#b5643f", mull: "#8a4a2e", bay: 2.4, floor: 3.6, share: 0.5, cap: 0xc9b08a, rough: 0.7, metal: 0.05, signCol: "#fff2d8" },
};

function facadeTex(T, st, small) {
  const n = small ? 128 : 256, c = document.createElement("canvas"); c.width = n; c.height = n; const g = c.getContext("2d");
  const gh_ = Math.round(n * st.share), y0 = Math.round((n - gh_) * 0.35);
  g.fillStyle = st.band; g.fillRect(0, 0, n, n);
  const grd = g.createLinearGradient(0, y0, 0, y0 + gh_); grd.addColorStop(0, st.glass); grd.addColorStop(1, st.glass2);
  g.fillStyle = grd; g.fillRect(0, y0, n, gh_);
  g.fillStyle = "rgba(255,255,255,0.10)"; g.beginPath(); g.moveTo(n * 0.15, y0 + gh_); g.lineTo(n * 0.45, y0); g.lineTo(n * 0.6, y0); g.lineTo(n * 0.3, y0 + gh_); g.fill(); // a sky streak
  g.fillStyle = st.mull; const mw = Math.max(2, n / 48);
  g.fillRect(0, 0, mw, n); g.fillRect(n - mw, 0, mw, n); g.fillRect(0, y0 - mw / 2, n, mw); g.fillRect(0, y0 + gh_ - mw / 2, n, mw);
  if (st.share > 0.8) g.fillRect(n / 2 - mw / 2, 0, mw, n);
  g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, y0 + gh_ - mw * 2, n, mw); // the sill shadow
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = small ? 2 : 8;
  t.repeat.set(1 / st.bay, 1 / st.floor); return t;
}

function signTex(T, text, col, small) {
  const h = small ? 128 : 192, font = (fs) => `700 ${fs}px Inter, "Segoe UI", Arial, sans-serif`;
  const m = document.createElement("canvas").getContext("2d"); m.font = font(h * 0.8);
  const tw = Math.ceil(m.measureText(text).width) + h * 0.3;
  const c = document.createElement("canvas"); c.width = Math.min(2048, tw); c.height = h; const g = c.getContext("2d");
  g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "middle"; g.font = font(h * 0.8);
  g.fillText(text, c.width / 2, h * 0.54, c.width - h * 0.2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return { t, aspect: c.width / h };
}
function boardTex(T, text, sub, bg, fg, small) {
  const w = small ? 256 : 512, h = w / 2, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  let fs = h * 0.26; g.font = `700 ${fs}px Inter, "Segoe UI", Arial, sans-serif`;
  while (g.measureText(text).width > w * 0.9 && fs > 8) { fs -= 1; g.font = `700 ${fs}px Inter, "Segoe UI", Arial, sans-serif`; }
  g.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
  if (sub) { g.font = `500 ${h * 0.12}px Inter, "Segoe UI", Arial, sans-serif`; g.globalAlpha = 0.8; g.fillText(sub, w / 2, h * 0.72); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

function loadJSON(url) { try { const x = new XMLHttpRequest(); x.open("GET", url, false); x.send(); if (x.status === 200) return JSON.parse(x.responseText); } catch {} return []; }

// a wall band along the ring from y0 to y1 (uv in metres, u along the ring, v up from vBase); inner=true faces inward too
function wallBand(ring, y0, y1, vBase, inner = false, ccwSign = 1) {
  const g = { p: [], n: [], u: [], i: [] }; let s = 0;
  const quad = (a, c, n, u0, u1, flip) => {
    const k = g.p.length / 3;
    g.p.push(a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y1, a[1]);
    for (let q = 0; q < 4; q++) g.n.push(n[0], 0, n[1]);
    g.u.push(u0, y0 - vBase, u1, y0 - vBase, u1, y1 - vBase, u0, y1 - vBase);
    // front face is counter-clockwise seen from outside: check (c-a) x up against n
    const cx = -(c[1] - a[1]), cz = c[0] - a[0]; const ok = (cx * n[0] + cz * n[1]) > 0;
    if (ok !== flip) g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else g.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
  };
  for (let j = 0; j < ring.length; j++) {
    const a = ring[j], c = ring[(j + 1) % ring.length], ex = c[0] - a[0], ez = c[1] - a[1], L = Math.hypot(ex, ez) || 1;
    const n = [ccwSign * ez / L, -ccwSign * ex / L];
    quad(a, c, n, s, s + L, false);
    if (inner) quad(a, c, [-n[0], -n[1]], s, s + L, true);
    s += L;
  }
  return g;
}
const area2 = (r) => { let a = 0; for (let j = 0; j < r.length; j++) { const p = r[j], q = r[(j + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
const centroid = (r) => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
const shrink = (r, d) => { const [cx, cz] = centroid(r); return r.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x - (dx / l) * d, z - (dz / l) * d]; }); };

// Build every named office of a place into Builder b. Returns the list of records (for labels / tests).
export function buildOffices(T, b, mats, place, { quality = 1 } = {}) {
  const recs = loadJSON(`${place}/hd_buildings.json`);
  if (!recs.length) return recs;
  const small = quality < 1 || !!window.__quality?.fast;
  const reg = (k, o) => { if (!mats.has?.(k)) mats.register(k, new T.MeshStandardMaterial(o)); };
  const std = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("plinthGranite", { color: 0x5b5753, roughness: 0.45, metalness: 0.1 });
  reg("lobbyGlass", { color: 0x1d2a33, roughness: 0.08, metalness: 0.7 });
  reg("canopySteel", { color: 0xc7ccd0, roughness: 0.35, metalness: 0.7 });
  reg("stepStone", { color: 0xb9b3a7, roughness: 0.75 });
  reg("roofGrey", { color: 0x9c9a94, roughness: 0.92 });
  reg("bedSoil", { color: 0x4a3524, roughness: 1 });
  reg("bedLeaf", { color: 0x3f7a35, roughness: 0.85 });
  reg("bedFlower", { color: 0xd23a7a, roughness: 0.7 });
  reg("bedFlower2", { color: 0xf2b531, roughness: 0.7 });
  reg("totem", { color: 0x2a3440, roughness: 0.4, metalness: 0.4 });
  reg("eggGlass", { color: 0x6a9ad4, roughness: 0.15, metalness: 0.5 });
  reg("finConcrete", { color: 0xd9d8d2, roughness: 0.75 });
  reg("domeGlass", { color: 0x8fb4c8, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.75 });
  for (const [k, st] of Object.entries(STYLES)) if (recs.some((r) => (r.style || "beige") === k || (k === "podium" && r.portal))) {
    std("fac_" + k, { map: facadeTex(T, st, small), roughness: st.rough, metalness: st.metal });
    std("cap_" + k, { color: st.cap, roughness: 0.7 });
  }
  recs.forEach((r, i) => {
    const st = STYLES[r.style] || STYLES.beige, key = r.style in STYLES ? r.style : "beige";
    const ring = r.ring, sgn = area2(ring) > 0 ? 1 : -1;
    const floor = r.g1 + 0.6, levels = r.levels || 6, top = floor + levels * st.floor, par = 1.1;
    if (r.egg) { // an ovoid blue-glass building (Infosys Phase 1): ellipsoid fitted to the footprint's main axes
      const [cx, cz] = centroid(ring); let sxx = 0, szz = 0, sxz = 0;
      for (const [x, z] of ring) { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); }
      const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(ang), uz = Math.sin(ang);
      let ea = 1, eb = 1; for (const [x, z] of ring) { const a_ = Math.abs((x - cx) * ux + (z - cz) * uz), b_ = Math.abs(-(x - cx) * uz + (z - cz) * ux); ea = Math.max(ea, a_); eb = Math.max(eb, b_); }
      ea *= 0.92; eb *= 0.92; const H = r.egg;
      const prof = Array.from({ length: 13 }, (_, k) => { const t = -0.35 + (k / 12) * (PI / 2 + 0.35); return [Math.max(0.001, Math.cos(t)), Math.sin(t) - Math.sin(-0.35)]; });
      const hy = 1 - Math.sin(-0.35);
      b.add("plinthGranite", Geo.lathe([[1.06, 0], [1.06, 1], [0.001, 1]], 32), Tr(cx, r.g0 - 0.4, cz), RY(-ang), M4.S(ea, floor - r.g0 + 0.4, eb)); // oval podium
      b.add("eggGlass", Geo.lathe(prof, small ? 20 : 36), Tr(cx, floor, cz), RY(-ang), M4.S(ea, H / hy, eb));
      for (let k = 0; k < (small ? 6 : 12); k++) { const t = (k / (small ? 6 : 12)) * PI * 2; b.add("canopySteel", Geo.tube(prof.map(([q, y]) => [Math.cos(t) * q * 1.004, y, Math.sin(t) * q * 1.004]), 0.012, 4), Tr(cx, floor, cz), RY(-ang), M4.S(ea, H / hy, eb)); }
      if (r.totem !== false) { /* the gate sign still goes out below */ }
      r._egg = true;
    }
    if (!r._egg) {
    // walls: granite plinth, facade, parapet (both faces), roof
    b.add("plinthGranite", wallBand(ring, r.g0 - 0.4, floor, 0, false, sgn));
    b.add("fac_" + key, wallBand(ring, floor, top, floor - st.floor * 0.35, false, sgn));
    b.add("cap_" + key, wallBand(ring, top, top + par, 0, true, sgn));
    b.add("roofGrey", Geo.slab(ring.map(([x, z]) => [x, -z]), 0, { back: false, sides: false }), Tr(0, top, 0), RX(-PI / 2));
    b.add("cap_" + key, wallBand(ring, top + par, top + par + 0.12, 0, false, sgn)); // coping lip
    if (r.overhang) { const ov = shrink(ring, -r.overhang); b.add("cap_" + key, Geo.slab(ov.map(([x, z]) => [x, -z]), 0.45, { back: true, sides: true }), Tr(0, top + par + 0.12, 0), RX(-PI / 2)); }
    if (r.dome) { // a glass dome over the atrium
      const [cx, cz] = centroid(ring), rad = r.dome;
      b.add("canopySteel", Geo.prism(rad + 0.4, rad + 0.4, 1.0, 24), Tr(cx, top, cz));
      b.add("domeGlass", Geo.lathe(Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * PI / 2; return [Math.max(0.001, rad * Math.cos(a)), rad * 0.8 * Math.sin(a)]; }), small ? 16 : 28), Tr(cx, top + 1.0, cz));
      for (let k = 0; k < 8; k++) b.add("canopySteel", Geo.tube(Array.from({ length: 7 }, (_, q) => { const a = (q / 6) * PI / 2; return [Math.cos((k / 8) * 2 * PI) * rad * Math.cos(a) * 1.01, rad * 0.8 * Math.sin(a) * 1.01, Math.sin((k / 8) * 2 * PI) * rad * Math.cos(a) * 1.01]; }), 0.06, 4), Tr(cx, top + 1.0, cz));
    }
    if (r.crown) { // a lighter glass crown / plant room set back on the roof
      const cr = shrink(ring, r.crown);
      b.add("fac_" + key, wallBand(cr, top, top + 3.6, top, false, sgn));
      b.add("roofGrey", Geo.slab(cr.map(([x, z]) => [x, -z]), 0, { back: false, sides: false }), Tr(0, top + 3.6, 0), RX(-PI / 2));
    }
    if (r.fins) { // a concrete column frame standing in front of the glass (Magarpatta Cybercity double skin)
      for (let j = 0; j < ring.length; j++) {
        const p0 = ring[j], p1 = ring[(j + 1) % ring.length], ex = p1[0] - p0[0], ez = p1[1] - p0[1], L = Math.hypot(ex, ez); if (L < 4) continue;
        const nx = sgn * ez / L, nz = -sgn * ex / L, cnt = Math.max(1, Math.round(L / r.fins)), rot = Math.atan2(nx, nz);
        for (let k = 0; k <= cnt; k++) { const t = k / cnt, off = r.finW ? 0.35 : 0.9, x = p0[0] + ex * t + nx * off, z = p0[1] + ez * t + nz * off; b.box(r.finKey || "finConcrete", r.finW || 0.9, top + par - floor + 0.6, r.finD || 1.3, Tr(x, floor - 0.6, z), RY(rot)); }
        if (!r.finW) b.box("finConcrete", L + 0.9, 1.4, 1.3, Tr((p0[0] + p1[0]) / 2 + nx * 0.9, top + par - 1.4, (p0[1] + p1[1]) / 2 + nz * 0.9), RY(rot)); // the top beam
      }
    }
    } // !egg
    // the entrance edge
    const a = ring[r.door % ring.length], c = ring[(r.door + 1) % ring.length], ex = c[0] - a[0], ez = c[1] - a[1], L = Math.hypot(ex, ez) || 1;
    const nx = sgn * ez / L, nz = -sgn * ex / L, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, rot = Math.atan2(nx, nz);
    const d0 = r.portal ? 9 : 0;
    if (r.portal) b.with([Tr(mx, 0, mz), RY(rot)], () => { // Cybercity front: white stone podium wings and the tall entrance portal
      const ph = r.portal * 3.6, wl = Math.min(16, Math.max(9, L / 2 - 5.5));
      if (wl > 3) for (const s of [-1, 1]) {
        b.box("fac_podium", wl, ph + floor - (r.g0 - 0.4), d0, Tr(s * (5.5 + wl / 2), r.g0 - 0.4, d0 / 2)); // podium wing (UVs in metres)
        b.box("cap_podium", wl + 0.4, 0.5, d0 + 0.4, Tr(s * (5.5 + wl / 2), ph + floor, d0 / 2));
      }
      for (const s of [-1, 1]) b.box("cap_podium", 2.4, top - floor + par + 1.5, 3.2, Tr(s * 3.6, floor, d0 - 1.6)); // twin full-height piers
      b.box("lobbyGlass", 4.8, top - floor, 0.3, Tr(0, floor, d0 - 2.8)); // the recessed glass slot
      const y0 = top + par - 2.5, fw = 10.5, fh = 7.5, fd = 6.5, t = 1.1; // the hollow square box over the roofline
      b.with([Tr(0, y0, d0 - fd / 2 - 0.5)], () => {
        b.box("cap_podium", fw, t, fd, Tr(0, 0, 0)); b.box("cap_podium", fw, t, fd, Tr(0, fh - t, 0));
        for (const s of [-1, 1]) b.box("cap_podium", t, fh - 2 * t, fd, Tr(s * (fw / 2 - t / 2), t, 0));
      });
    });
    const gE = gh(mx + nx * (6 + d0), mz + nz * (6 + d0));
    b.with([Tr(mx + nx * d0, 0, mz + nz * d0), RY(rot)], () => { // local +z = out of the building, x along the front
      const cw = Math.min(10, L * 0.45);
      b.box("lobbyGlass", cw - 1, 4.0, 0.3, Tr(0, floor, 0.05));
      if (r.canopy) { // a big curved canopy over the lobby
        const cw2 = Math.min(L * 0.6, 18), pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([-cw2 / 2 + cw2 * t, 0, 0]); }
        b.add("canopyCol_" + i, Geo.lathe(Array.from({ length: 7 }, (_, k) => { const a = (k / 6) * PI; return [Math.max(0.001, 7 * Math.sin(a) * 0.5 + 0.2), 0.8 * Math.sin(a) + k * 0.001]; }), 24, { arc: PI, phase: 0 }), Tr(0, floor + 5.2, 0.2), M4.S(cw2 / 7, 1, 1.0));
        mats.register("canopyCol_" + i, new T.MeshStandardMaterial({ color: r.canopy, roughness: 0.5, metalness: 0.2, side: T.DoubleSide }));
        for (const sx of [-1, 1]) b.add("canopySteel", Geo.prism(0.2, 0.2, 5.2, 10), Tr(sx * cw2 * 0.4, floor, 3.2));
      } else b.box("canopySteel", cw + 1, 0.35, 4.2, Tr(0, floor + 4.2, 2.1));
      for (const s of [-1, 1]) b.add("canopySteel", Geo.prism(0.14, 0.14, 4.2, 8), Tr(s * (cw / 2), floor, 3.9));
      const rise = floor - gE, n = Math.max(1, Math.round(rise / 0.16)), h = rise / n;
      if (rise > 0.05) for (let k = 0; k < n; k++) b.box("stepStone", cw + 1.2, h * (n - k) + 0.3, 0.34, Tr(0, gE - 0.3, 0.32 + k * 0.34 + 0.17));
      b.box("stepStone", cw + 1.2, 0.3, 0.32, Tr(0, floor - 0.3, 0.16));
      // flower beds along the front, either side of the entrance
      if (!small) for (const s of [-1, 1]) {
        const bl = Math.max(0, L / 2 - cw / 2 - 2); if (bl < 2) continue;
        const bx = s * (cw / 2 + 1 + bl / 2), by = gh(mx + nx * 1.6, mz + nz * 1.6);
        b.box("bedSoil", bl, floor - by + 0.2, 1.6, Tr(bx, by - 0.2, 1.1));
        b.box("bedLeaf", bl - 0.2, 0.35, 1.4, Tr(bx, floor, 1.1));
        for (let k = 0; k < Math.floor(bl / 0.8); k++) b.add(k % 2 ? "bedFlower" : "bedFlower2", Geo.prism(0.16, 0.12, 0.18, 5), Tr(bx - bl / 2 + 0.4 + k * 0.8, floor + 0.35, 0.8 + (k % 3) * 0.3));
      }
    });
    // plain-text name letters on the parapet facing the road
    if (!r._egg) {
    const s = signTex(T, r.sign || r.name, st.signCol, small);
    const sh = Math.min(r.signH || 3.6, (L * 0.9) / s.aspect), sw = sh * s.aspect;
    std("sign_" + i, { map: s.t, transparent: true, alphaTest: 0.2, roughness: 0.5, emissive: 0xffffff, emissiveMap: s.t, emissiveIntensity: 0.25 });
    const so = r.portal ? Math.min(L / 2 + 8, 16) : 0; b.add("sign_" + i, Geo.panel(sw, sh), Tr(mx + nx * 0.4 + (ex / L) * so, top + par + 0.15, mz + nz * 0.4 + (ez / L) * so), RY(rot));
    }
    // a gate sign / totem near the road
    if (r.totem !== false) {
      const off = r.totemAt || [mx + nx * 12 + (ex / L) * (L * 0.35), mz + nz * 12 + (ez / L) * (L * 0.35)];
      const gy = gh(off[0], off[1]);
      std("board_" + i, { map: boardTex(T, r.board || r.name, r.sub || "", r.boardBg || "#1f2b36", r.boardFg || "#ffffff", small), roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.15, emissiveMap: null });
      mats.get("board_" + i).emissiveMap = mats.get("board_" + i).map;
      b.with([Tr(off[0], gy, off[1]), RY(rot)], () => {
        if (r.totem === "tall") { // Cybercity totem pole
          b.box(r.portal ? "cap_podium" : "totem", 1.3, 8.5, 0.7, Tr(0, 0, 0));
          for (const sd of [1, -1]) b.add("board_" + i, Geo.panel(1.1, 2.2), Tr(0, 5.6, sd * 0.36), RY(sd > 0 ? 0 : PI));
          b.box("canopySteel", 1.5, 0.15, 0.9, Tr(0, 8.5, 0));
        } else { // a low monument sign on a granite base
          b.box("plinthGranite", 4.6, 0.5, 0.9, Tr(0, -0.1, 0));
          b.box("totem", 4.2, 2.2, 0.5, Tr(0, 0.4, 0));
          for (const sd of [1, -1]) b.add("board_" + i, Geo.panel(4.0, 2.0), Tr(0, 0.5, sd * 0.26), RY(sd > 0 ? 0 : PI));
        }
      });
    }
  });
  return recs;
}

// Roadside detail for a planned township: painted kerbs (black and yellow), paver footpaths and bus shelters along
// the main roads within `radius` of (cx, cz). Roads come from <place>/wada_map.json ([x1,z1,x2,z2,width,type]).
function kerbTex(T) {
  const c = document.createElement("canvas"); c.width = 64; c.height = 16; const g = c.getContext("2d");
  g.fillStyle = "#f2c230"; g.fillRect(0, 0, 32, 16); g.fillStyle = "#1c1c1c"; g.fillRect(32, 0, 32, 16);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(0.5, 1); return t;
}
function paverTex(T) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "#9b8f82"; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? "#b3a595" : "#a7907e"; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(0.5, 0.5); return t;
}
export function buildRoadside(T, b, mats, place, { cx = 0, cz = 0, radius = 500, minW = 6, quality = 1 } = {}) {
  const m = loadJSON(`${place}/wada_map.json`); const roads = (m && m.roads) || [];
  const small = quality < 1 || !!window.__quality?.fast;
  mats.register("kerbPaint", new T.MeshStandardMaterial({ map: kerbTex(T), roughness: 0.8 }));
  mats.register("paver", new T.MeshStandardMaterial({ map: paverTex(T), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  if (!mats.has?.("canopySteel")) mats.register("canopySteel", new T.MeshStandardMaterial({ color: 0xc7ccd0, roughness: 0.35, metalness: 0.7 }));
  mats.register("shelterRoof", new T.MeshStandardMaterial({ color: 0x2f6f9f, roughness: 0.5, metalness: 0.3 }));
  let run = 0, n = 0;
  for (const r of roads) {
    const [x1, z1, x2, z2, w, ty] = r;
    if (ty !== 0 || w < minW) continue;
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    if (Math.hypot(mx - cx, mz - cz) > radius) continue;
    const L = Math.hypot(x2 - x1, z2 - z1); if (L < 3) continue;
    const ux = (x2 - x1) / L, uz = (z2 - z1) / L, rot = Math.atan2(ux, uz); // local z along the road
    for (const s of [-1, 1]) {
      const ox = -uz * s, oz = ux * s; // to this side
      const kx = mx + ox * (w / 2 + 0.15), kz = mz + oz * (w / 2 + 0.15), gk = gh(kx, kz);
      b.box("kerbPaint", 0.3, 0.42, L - 1.5, Tr(kx, gk - 0.22, kz), RY(rot));
      if (!small) { const fx = mx + ox * (w / 2 + 1.3), fz = mz + oz * (w / 2 + 1.3), gf = gh(fx, fz); b.box("paver", 2.0, 0.36, L - 1.5, Tr(fx, gf - 0.2, fz), RY(rot)); }
    }
    n++;
    run += L;
    if (w >= 9 && run > 260) { // a bus shelter on the left side
      run = 0;
      const sx = mx + uz * (w / 2 + 2.6), sz = mz - ux * (w / 2 + 2.6), gs = gh(sx, sz);
      b.with([Tr(sx, gs, sz), RY(rot)], () => {
        for (const e of [-2.6, 2.6]) b.add("canopySteel", Geo.prism(0.06, 0.06, 2.6, 6), Tr(0.7, 0, e));
        b.box("shelterRoof", 2.0, 0.12, 6.2, Tr(0.2, 2.6, 0));
        b.box("lobbyGlass", 0.05, 1.6, 5.4, Tr(0.95, 0.6, 0));
        b.box("canopySteel", 0.45, 0.06, 4.8, Tr(0.55, 0.45, 0)); // bench
      });
    }
  }
  return n;
}

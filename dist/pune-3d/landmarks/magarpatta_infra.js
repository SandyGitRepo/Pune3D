// Magarpatta roads and entrances (v51.6), from the Street View survey:
//  - the Inner Circle ring: a 3 m shrub median between the two carriageways with tall blue single-arm lamp poles,
//  - a low steel railing along the footpaths,
//  - the Aditi Garden entrance: a white colonnaded flat-roof pavilion on a raised plinth with broad steps and flags,
//    and a round paver island with a yellow-black kerb in front,
//  - the main gate on SH 27: two portal frames of thick terracotta piers under dark cantilever slabs, a security
//    cabin, and the long grey wall with MAGARPATTA CITY in plain grey letters on a dark stone base with a cascade.
import { Geo, M4 } from "./heritage_kit.js?v=51.3";
import { ground as gh } from "./newplace_kit.js?v=50.0";
const { T: Tr, RY } = M4;
const PI = Math.PI;

function loadJSON(url) { try { const x = new XMLHttpRequest(); x.open("GET", url, false); x.send(); if (x.status === 200) return JSON.parse(x.responseText); } catch {} return null; }
function letters(T, text, col) {
  const h = 128, c = document.createElement("canvas"), m = c.getContext("2d"); m.font = `800 ${h * 0.8}px Inter, "Segoe UI", Arial, sans-serif`;
  c.width = Math.ceil(m.measureText(text).width + h * 0.3); c.height = h; const g = c.getContext("2d");
  g.font = `800 ${h * 0.8}px Inter, "Segoe UI", Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "rgba(0,0,0,0.35)"; g.fillText(text, c.width / 2 + 4, h * 0.54 + 4); g.fillStyle = col; g.fillText(text, c.width / 2, h * 0.54);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return { t, aspect: c.width / h };
}

export function buildMagarpattaInfra(T, b, mats, { cx = -7, cz = 12, quality = 1 } = {}) {
  const small = quality < 1 || !!window.__quality?.fast;
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("medianShrub", { color: 0x3d6f30, roughness: 0.9 });
  reg("lampBlue", { color: 0x2c63b5, roughness: 0.45, metalness: 0.5 });
  reg("lampHead", { color: 0xfff1c9, emissive: 0xffd88a, emissiveIntensity: 0.6 });
  reg("railSteel", { color: 0x9aa0a4, roughness: 0.45, metalness: 0.6 });
  reg("pavWhite", { color: 0xf1efe9, roughness: 0.6 });
  reg("terracotta", { color: 0x9a5a3c, roughness: 0.8 });
  reg("slabDark", { color: 0x2f3032, roughness: 0.6 });
  reg("wallGrey", { color: 0xc3c5c4, roughness: 0.75 });
  reg("stoneDark", { color: 0x2d2b29, roughness: 0.5, metalness: 0.1 });
  reg("cascade", { color: 0xcfe6f0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.8 });
  reg("flagSaffron", { color: 0xf08a24, roughness: 0.7, side: T.DoubleSide });

  // ---------------------------------------------------------------- ring median, blue lamps, footpath railing
  const roads = (loadJSON("magarpatta/wada_map.json") || {}).roads || [];
  const ring = roads.filter((r) => r[5] === 0 && r[4] === 9 && Math.hypot((r[0] + r[2]) / 2 - cx, (r[1] + r[3]) / 2 - cz) < 340);
  const near = (x, z, self) => ring.some((q) => { if (q === self) return false; const dx = q[2] - q[0], dz = q[3] - q[1], l2 = dx * dx + dz * dz || 1; let t = ((x - q[0]) * dx + (z - q[1]) * dz) / l2; t = Math.max(0, Math.min(1, t)); return Math.hypot(q[0] + dx * t - x, q[1] + dz * t - z) < 2.0; });
  let acc = 0;
  for (const r of ring) {
    const [x1, z1, x2, z2, w] = r, L = Math.hypot(x2 - x1, z2 - z1); if (L < 3) continue;
    const ux = (x2 - x1) / L, uz = (z2 - z1) / L, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, rot = Math.atan2(ux, uz);
    for (const s of [-1, 1]) {
      const ox = -uz * s, oz = ux * s, px = mx + ox * (w + 3) , pz = mz + oz * (w + 3);
      // the other carriageway's centreline lies w + 3 m away on the median side; draw the median from the inner road only
      if (!near(px, pz, r)) continue;
      if (Math.hypot(mx - cx, mz - cz) > Math.hypot(px - cx, pz - cz)) continue;
      const qx = mx + ox * (w / 2 + 1.5), qz = mz + oz * (w / 2 + 1.5), g = gh(qx, qz);
      b.box("kerbPaint", 3.0, 0.3, L - 1, Tr(qx, g - 0.1, qz), RY(rot));
      b.box("medianShrub", 2.4, small ? 0.6 : 0.9, L - 1.6, Tr(qx, g + 0.2, qz), RY(rot));
      acc += L;
      if (acc > 32) { acc = 0;
        b.with([Tr(qx, g, qz), RY(rot)], () => {
          b.add("lampBlue", Geo.prism(0.13, 0.09, 10, 8), Tr(0, 0, 0));
          for (const a of [1, -1]) { b.box("lampBlue", 2.2, 0.1, 0.12, Tr(a * 1.1, 9.8, 0)); b.box("lampHead", 0.7, 0.18, 0.35, Tr(a * 2.2, 9.65, 0)); }
        });
      }
    }
    if (!small) for (const s of [-1, 1]) { // low steel railing at the outer edge of the paver footpath
      const ox = -uz * s, oz = ux * s, fx = mx + ox * (w / 2 + 2.45), fz = mz + oz * (w / 2 + 2.45);
      if (near(mx + ox * (w + 3), mz + oz * (w + 3), r)) continue; // not on the median side
      const g = gh(fx, fz); b.box("railSteel", 0.06, 0.06, L - 1.6, Tr(fx, g + 0.85, fz), RY(rot));
      for (let k = 0; k <= Math.floor(L / 3); k++) { const t = -L / 2 + 0.8 + k * 3; if (t > L / 2 - 0.8) break; b.box("railSteel", 0.06, 0.9, 0.06, Tr(fx + ux * t, gh(fx + ux * t, fz + uz * t), fz + uz * t)); }
    }
  }

  // ---------------------------------------------------------------- Aditi Garden entrance pavilion and island
  {
    const x = 160, z = 14, g = gh(x, z);
    b.with([Tr(x, g, z), RY(PI / 2)], () => { // local +z = east, toward the ring road
      b.box("pavWhite", 18, 1.2, 12, Tr(0, 0, 0)); // raised plinth
      for (let k = 0; k < 4; k++) b.box("pavWhite", 8, 0.3 * (4 - k), 0.5, Tr(0, 0, 6.25 + k * 0.5)); // broad steps
      b.box("lobbyGlass", 13, 3.6, 7, Tr(0, 1.2, -0.5));
      for (let i = 0; i <= 6; i++) for (const zz of [-5, 5]) b.add("pavWhite", Geo.prism(0.18, 0.18, 4.2, 10), Tr(-8 + i * (16 / 6), 1.2, zz));
      for (const xx of [-8, 8]) for (let j = 1; j < 4; j++) b.add("pavWhite", Geo.prism(0.18, 0.18, 4.2, 10), Tr(xx, 1.2, -5 + j * 2.5));
      b.box("pavWhite", 18.6, 0.5, 11.6, Tr(0, 5.4, 0)); // flat roof
      for (const xx of [-7, -3.5, 3.5, 7]) { b.add("railSteel", Geo.prism(0.05, 0.04, 8, 6), Tr(xx, 0, 9.5)); b.box("flagSaffron", 1.4, 0.9, 0.02, Tr(xx + 0.72, 7.0, 9.5)); }
    });
    const ix = 178, iz = 14, gi = gh(ix, iz);
    b.add("kerbPaint", Geo.prism(4.8, 4.8, 0.4, 24), Tr(ix, gi - 0.2, iz));
    b.add("paver", Geo.prism(4.5, 4.5, 0.42, 24), Tr(ix, gi - 0.2, iz));
    b.add("railSteel", Geo.prism(0.08, 0.08, 6, 6), Tr(ix, gi, iz)); b.box("slabDark", 0.4, 0.3, 0.3, Tr(ix, gi + 5.9, iz + 0.2)); // CCTV pole
  }

  // ---------------------------------------------------------------- main gate on SH 27
  {
    const gx = 612, gz = 40, rot = PI / 2; // the gate road runs east-west here; local +z = east (out to SH 27)
    const g = gh(gx, gz);
    b.with([Tr(gx, g, gz), RY(rot)], () => {
      for (const [ox, wd] of [[-5.6, 9], [5.6, 9]]) { // entry and exit portals (local x across the road)
        for (const s of [-1, 1]) b.box("terracotta", 1.6, 6.2, 1.6, Tr(ox + s * (wd / 2 + 0.8), 0, 0));
        b.box("slabDark", wd + 6, 0.6, 7, Tr(ox, 6.2, -0.5));
      }
      b.box("pavWhite", 3, 2.8, 3, Tr(0, 0, -6)); b.box("slabDark", 3.8, 0.25, 3.8, Tr(0, 2.8, -6)); // security cabin on the island
      b.box("lobbyGlass", 3.05, 1.0, 2.2, Tr(0, 1.2, -6));
    });
    // the name wall beside the gate, along SH 27 (north of the gate)
    const wx = 632, wz = 8, wr = 0; const gw = gh(wx, wz);
    const L = letters(T, "MAGARPATTA CITY", "#8e9294");
    mats.register("gateLetters", new T.MeshStandardMaterial({ map: L.t, transparent: true, alphaTest: 0.3, roughness: 0.5, metalness: 0.3 }));
    b.with([Tr(wx, gw, wz), RY(PI / 2 + wr)], () => { // the face looks east, out to the highway
      b.box("stoneDark", 34, 0.9, 2.2, Tr(0, 0, 0.4));
      b.box("wallGrey", 34, 3.6, 0.8, Tr(0, 0.9, -0.2));
      for (let k = 0; k < 6; k++) b.box("wallGrey", 0.25, 3.0, 0.15, Tr(-15 + k * 6, 1.2, 0.26)); // panel joints
      b.add("gateLetters", Geo.panel(2.0 * L.aspect, 2.0), Tr(0, 1.7, 0.32));
      b.box("cascade", 30, 0.7, 0.05, Tr(0, 0.15, 1.52)); // the water cascade down the stone base
    });
  }
}

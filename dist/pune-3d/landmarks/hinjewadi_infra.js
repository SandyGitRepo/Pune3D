// Hinjewadi roadside infrastructure (v51.6), from the Street View survey:
//  - Pune Metro Line 3 viaduct along Phase 2 Rd: grey piers with hammerhead caps, a box-girder deck with parapets,
//    the elevated Shivaji Chowk station box. Centreline and ground heights come from hinjewadi/metro_viaduct.json.
//  - the foot-over bridge by the Infosys / TCS Circle: two steel lattice stair towers and a black box-truss deck
//    wrapped in billboard panels (generic colours, no brands).
// Cheap on purpose: a few hundred boxes, three materials.
import { Geo, M4 } from "./heritage_kit.js?v=51.3";
import { ground as gh } from "./newplace_kit.js?v=50.0";
const { T: Tr, RY, RX } = M4;
const PI = Math.PI;

function loadJSON(url) { try { const x = new XMLHttpRequest(); x.open("GET", url, false); x.send(); if (x.status === 200) return JSON.parse(x.responseText); } catch {} return null; }

function billboardTex(T) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 64; const g = c.getContext("2d");
  const cols = [["#d9332b", "#ffffff"], ["#f2c230", "#1a1a1a"], ["#1f5fa8", "#ffffff"], ["#2f8f4a", "#ffffff"]];
  cols.forEach(([bg, fg], i) => {
    g.fillStyle = bg; g.fillRect(i * 128, 0, 128, 64); g.fillStyle = fg;
    g.fillRect(i * 128 + 12, 16, 70, 10); g.fillRect(i * 128 + 12, 34, 100, 7); g.fillRect(i * 128 + 12, 46, 50, 6);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(i * 128 + 126, 0, 2, 64);
  });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export function buildHinjewadiInfra(T, b, mats, { quality = 1 } = {}) {
  const small = quality < 1 || !!window.__quality?.fast;
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("metroConcrete", { color: 0xbdbab3, roughness: 0.85 });
  reg("metroDark", { color: 0x5a5d60, roughness: 0.7 });
  reg("trussBlack", { color: 0x1d1f21, roughness: 0.55, metalness: 0.4 });
  reg("latticeSteel", { color: 0x8e969b, roughness: 0.45, metalness: 0.6 });
  reg("billboard", { map: billboardTex(T), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.08 });
  mats.get("billboard").emissiveMap = mats.get("billboard").map;

  // ---------------------------------------------------------------- metro viaduct
  const mv = loadJSON("hinjewadi/metro_viaduct.json");
  if (mv) {
    const DECK = 12.5, W = 9.2, SPAN = 30;
    for (const line of mv.lines) {
      // deck level follows the ground smoothly (running mean), piers every SPAN metres along the line
      const n = line.length, top = line.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - 6); k <= Math.min(n - 1, i + 6); k++) { s += line[k][2]; c++; } return s / c + DECK; });
      let acc = SPAN / 2;
      for (let i = 0; i < n - 1; i++) {
        const [x0, z0] = line[i], [x1, z1] = line[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue;
        const rot = Math.atan2(x1 - x0, z1 - z0), y = (top[i] + top[i + 1]) / 2, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        b.with([Tr(mx, 0, mz), RY(rot)], () => { // local z along the line
          b.box("metroConcrete", W * 0.55, 2.0, L + 0.05, Tr(0, y - 2.2, 0)); // box girder
          b.box("metroConcrete", W, 0.35, L + 0.05, Tr(0, y - 0.35, 0)); // deck slab with wings
          for (const s of [-1, 1]) b.box("metroConcrete", 0.25, 1.15, L + 0.05, Tr(s * (W / 2 - 0.12), y, 0)); // parapets
          if (!small) for (const s of [-1, 1]) b.box("metroDark", 0.15, 0.18, L + 0.05, Tr(s * 0.75, y, 0)); // rails
        });
        acc += L;
        while (acc >= SPAN) { // a pier at the point SPAN back along this segment
          acc -= SPAN; const t = 1 - acc / L; if (t < 0 || t > 1) continue;
          const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t, g = gh(px, pz), yt = top[i] + (top[i + 1] - top[i]) * t;
          b.with([Tr(px, 0, pz), RY(rot)], () => {
            b.box("metroConcrete", 2.0, yt - 2.2 - 1.6 - (g - 0.5), 2.6, Tr(0, g - 0.5, 0));
            b.add("metroConcrete", Geo.prism(1, 1, 1.6, 4), Tr(0, yt - 3.8, 0), RY(PI / 4), M4.S(W * 0.5, 1, 1.9)); // hammerhead cap
          });
        }
      }
    }
    for (const st of mv.stations || []) { // elevated station box astride the line
      const line = mv.lines.flat(); let best = null;
      for (let i = 0; i < line.length - 1; i++) { const d = Math.hypot(line[i][0] - st.x, line[i][1] - st.z); if (!best || d < best.d) best = { d, i }; }
      if (!best) continue;
      const [x0, z0] = line[best.i], [x1, z1] = line[Math.min(line.length - 1, best.i + 1)], rot = Math.atan2(x1 - x0, z1 - z0), g = gh(x0, z0);
      b.with([Tr(x0, g, z0), RY(rot)], () => {
        b.box("metroConcrete", 22, 1.0, 120, Tr(0, 7.0, 0)); // concourse floor
        b.box("lobbyGlass", 21, 4.2, 118, Tr(0, 8.0, 0));
        b.box("metroConcrete", 24, 0.6, 124, Tr(0, 12.2, 0)); // platform level
        b.add("metroDark", Geo.lathe([[12.5, 0], [11, 2.2], [0.001, 3.2]], 4, { phase: PI / 4 }), Tr(0, 17.5, 0), M4.S(1.15, 1, 5.2)); // roof
        for (let k = 0; k < 6; k++) for (const s of [-1, 1]) b.box("metroConcrete", 1.6, 17.5, 1.6, Tr(s * 9.5, 0, -50 + k * 20));
        for (const s of [-1, 1]) b.box("latticeSteel", 3.0, 0.3, 14, Tr(s * 14, 3.5, 40), RX(-0.5)); // stairs down to the road
      });
    }
  }

  // ---------------------------------------------------------------- foot-over bridge by the Infosys / TCS Circle
  {
    const cx = 20, cz = 437, nx = 0.49, nz = 0.87, span = 36, rot = Math.atan2(nx, nz); // local z = across the road
    const gA = gh(cx - nx * span / 2, cz - nz * span / 2), gB = gh(cx + nx * span / 2, cz + nz * span / 2), deck = Math.max(gA, gB) + 6.5;
    b.with([Tr(cx, 0, cz), RY(rot)], () => {
      for (const [s, g] of [[-1, gA], [1, gB]]) { // lattice towers with stair flights
        const z = s * span / 2, h = deck - g + 3.2;
        for (const lx of [-1.6, 1.6]) for (const lz of [-1.6, 1.6]) b.box("latticeSteel", 0.22, h, 0.22, Tr(lx, g, z + lz));
        for (let k = 0; k < Math.floor(h / 1.6); k++) for (const side of [[0, -1.6, 3.4, 0.08], [0, 1.6, 3.4, 0.08]]) b.box("latticeSteel", side[2], 0.08, side[3], Tr(0, g + 0.8 + k * 1.6, z + side[1]));
        b.box("latticeSteel", 2.2, 0.2, 9, Tr(3.0, g + (deck - g) / 2 - 0.1, z), RX(s * Math.atan2(deck - g, 9)));
        b.box("trussBlack", 4.0, 0.15, 4.0, Tr(0, g + h, z)); // tower cap
      }
      b.box("trussBlack", 3.2, 0.25, span, Tr(0, deck - 0.25, 0)); // walkway
      for (const s of [-1, 1]) { // box truss sides wrapped in billboards
        b.box("trussBlack", 0.2, 0.25, span, Tr(s * 1.6, deck + 2.6, 0));
        for (let k = 0; k <= 12; k++) b.box("trussBlack", 0.15, 2.6, 0.15, Tr(s * 1.6, deck, -span / 2 + k * (span / 12)));
        b.add("billboard", Geo.panel(span * 0.9, 2.1), Tr(s * 1.72, deck + 0.3, 0), RY(s * PI / 2));
      }
      b.box("trussBlack", 3.4, 0.12, span, Tr(0, deck + 2.85, 0)); // roof sheet
    });
  }
}

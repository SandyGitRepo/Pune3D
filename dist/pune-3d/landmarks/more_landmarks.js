// More Pune landmarks (v49), from the Street View / photo notes of 2025-26:
//  - National War Memorial, Camp: red granite shaft ~20 m splitting at the top into two blades, stepped square
//    plinth, black plaque, bronze flame bowl, a row of flag masts, a grey granite plaza ringed by battlemented red
//    sandstone walls with small chhatri turrets on the piers, potted palms.
//  - Omkareshwar temple, Deccan (1740s): a paved court ringed by a one-storey cloister (grey-white walls, red doors,
//    red and orange frieze with white scalloped trim); a small dark basalt sanctum with a red upper band and a bulbous
//    ribbed golden dome with kalash and red parapet; a tall grey multi-tier shikhara with a red top; fire altar.
//  - Pataleshwar caves (8th c.): a court cut 4-5 m into basalt with rock steps; the round Nandi mandapa, a disc-shaped
//    rock canopy ~8 m across on 16 square pillars with bracket capitals on a round stepped plinth; a cave verandah of
//    square pillars behind; chisel-marked walls, banyans on the rim. (The court is built up as a rock rim because the
//    map ground cannot be dug.)
//  - Savitribai Phule Pune University main building (1864-71): Italian Gothic, warm grey-brown ashlar with buff
//    dressings, central square tower with an octagonal top stage, pyramidal cap and spire, hipped red-tile corner
//    pavilions, ground-floor arcade of round arches on paired columns, round-headed upper windows.
import { Builder, Geo, M4, createMaterials, pointedArch } from "./heritage_kit.js?v=46.0";
import { shikhara, balustrade, hipRoofGeo, chhatriKiosk } from "./temple_kit.js?v=47.0";
import { createGothic } from "./gothic_kit.js?v=49.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const tint = (mats, base, col, key) => { const m = mats.get(base).clone(); m.color.setHex(col); mats.register(key, m); return key; };
const flagTex = (T, draw) => { const c = document.createElement("canvas"); c.width = 192; c.height = 128; draw(c.getContext("2d"), 192, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
function indiaFlag(ctx, w, h) {
  ctx.fillStyle = "#ff9933"; ctx.fillRect(0, 0, w, h / 3); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, h / 3, w, h / 3); ctx.fillStyle = "#138808"; ctx.fillRect(0, (2 * h) / 3, w, h / 3);
  ctx.strokeStyle = "#000080"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w / 2, h / 2, h / 7, 0, 2 * PI); ctx.stroke();
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * PI; ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + Math.cos(a) * h / 7, h / 2 + Math.sin(a) * h / 7); ctx.stroke(); }
}
const SERVICE = [["#e8232a", "#0b2a6f", "#63b8e8"], ["#0b2a6f", "#ffffff", "#0b2a6f"], ["#63b8e8", "#0b2a6f", "#63b8e8"]];
function serviceFlag(i) { return (ctx, w, h) => { const c = SERVICE[i % 3]; for (let k = 0; k < 3; k++) { ctx.fillStyle = c[k]; ctx.fillRect(0, (k * h) / 3, w, h / 3); } ctx.fillStyle = "#f2c21b"; ctx.beginPath(); ctx.arc(w * 0.3, h / 2, h * 0.16, 0, 2 * PI); ctx.fill(); }; }
// a cloth flag: a slightly waved quad strip
function flagGeo(w, h) {
  const g = { p: [], n: [], u: [], i: [] }, n = 8;
  for (let k = 0; k <= n; k++) { const x = (k / n) * w, z = Math.sin(k * 0.9) * 0.12 * (k / n); g.p.push(x, 0, z, x, h, z); g.n.push(0, 0, 1, 0, 0, 1); g.u.push(k / n, 0, k / n, 1); }
  for (let k = 0; k < n; k++) { const a = k * 2; g.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
  return g;
}

// ===================================================================== National War Memorial (camp)
export function buildWarMemorial(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  const granite = new T.MeshStandardMaterial({ color: 0x8e3a33, roughness: 0.32, metalness: 0.05 }); mats.register("wmGranite", granite);
  const grey = tint(mats, "paleStone", 0xb8b4ae, "wmGrey"), sand = tint(mats, "paleStone", 0xd08a62, "wmSand");
  mats.register("wmPlaque", new T.MeshStandardMaterial({ color: 0x101012, roughness: 0.15, metalness: 0.3 }));
  const flags = [indiaFlag, serviceFlag(0), serviceFlag(1), serviceFlag(2)].map((d, i) => { const t = flagTex(T, d); return mats.register("wmFlag" + i, new T.MeshStandardMaterial({ map: t, roughness: 0.8, side: T.DoubleSide })); });
  const R = 19;
  // plaza: a round grey granite floor with a darker radial pattern
  b.add(grey, Geo.lathe([[0.001, 0], [R, 0], [R, 0.25], [0.001, 0.25]], hi ? 64 : 32));
  for (let k = 0; k < 16; k++) b.box("basalt", 0.25, 0.02, R - 4, Tr(0, 0.25, 0), RY((k / 16) * 2 * PI), Tr(0, 0, (R - 4) / 2 + 3));
  b.add("basalt", Geo.lathe([[R - 2.2, 0.25], [R - 1.8, 0.25], [R - 1.8, 0.27], [R - 2.2, 0.27]], hi ? 64 : 32));
  // ring wall: red sandstone, battlemented, with chhatri turrets on the piers and a gate opening to the south (+z)
  const segs = 24;
  for (let k = 0; k < segs; k++) {
    const a0 = (k / segs) * 2 * PI, a1 = ((k + 1) / segs) * 2 * PI;
    const am = (a0 + a1) / 2, len = 2 * R * Math.sin(PI / segs);
    const gate = Math.abs(Math.sin(am)) < 0.2 && Math.cos(am) > 0;
    b.with([RY(am), Tr(0, 0, R)], () => {
      if (!gate) {
        b.box(sand, len, 1.5, 0.6, Tr(0, 0.25, 0));
        for (let m = 0; m < 3; m++) b.box(sand, len / 6, 0.45, 0.6, Tr(-len / 2 + (m * 2 + 0.5) * (len / 6), 1.75, 0));
        b.box(sand, len + 0.1, 0.12, 0.75, Tr(0, 1.75, 0));
      }
    });
    b.with([RY(a0), Tr(0, 0, R)], () => {
      b.box(sand, 1.1, 2.4, 1.1, Tr(0, 0.25, 0));
      if (hi || k % 2 === 0) chhatriKiosk(b, { key: sand, domeKey: sand, goldKey: "gold", y: 2.65, size: 1.0, h: 1.0, hi });
    });
  }
  // the memorial: stepped plinth, black plaque, tapering granite shaft splitting into two blades
  b.with([Tr(0, 0.25, -3)], () => {
    for (const [s, h] of [[9, 0.4], [7.6, 0.4], [6.2, 0.4], [4.8, 0.9]]) { b.box(grey, s, h, s); b.push(Tr(0, h, 0)); }
    for (let k = 0; k < 4; k++) b.pop();
    const y0 = 2.1;
    b.add("wmPlaque", Geo.panel(2.4, 1.1), Tr(0, 0.9, 2.42));
    // shaft: a tapered square prism in two halves with a slot opening in the top third
    const H = 20;
    for (const s of [-1, 1]) {
      const rings = [];
      const prof = [[0, 1.2, 1.2], [H * 0.62, 0.78, 0.9], [H, 0.02, 0.42]];
      for (const [y, hw, hd] of prof) {
        const x0 = s > 0 ? (y > H * 0.6 ? 0.18 : 0) : -hw, x1 = s > 0 ? hw : (y > H * 0.6 ? -0.18 : 0);
        rings.push([[x0, y, hd], [x1, y, hd], [x1, y, -hd], [x0, y, -hd]]);
      }
      // blades: outer edge leans in to a point, the inner edge stays vertical
      rings[2] = s > 0 ? [[0.18, H, 0.4], [0.5, H, 0.4], [0.5, H, -0.4], [0.18, H, -0.4]] : [[-0.5, H, 0.4], [-0.18, H, 0.4], [-0.18, H, -0.4], [-0.5, H, -0.4]];
      b.add("wmGranite", Geo.loft(rings, { smooth: false, capStart: false, capEnd: true }), Tr(0, y0, 0));
      b.add("wmGranite", Geo.lathe([[0.001, 0], [0.42, 0], [0.001, 1.6]], 4, { phase: PI / 4 }), Tr(s * 0.34, y0 + H, 0), S(0.5, 1, 1));
    }
    // emblem: a gilt ring and crossed swords on the front face
    b.add("gold", Geo.lathe([[0.42, -0.04], [0.52, 0], [0.52, 0.06], [0.42, 0.1]], 24), Tr(0, y0 + 5, 1.05), RX(PI / 2));
    for (const s of [-1, 1]) b.box("gold", 0.06, 1.3, 0.05, Tr(0, y0 + 4.4, 1.1), RZ(s * 0.6));
  });
  // bronze flame bowl on a pedestal in front
  b.with([Tr(0, 0.25, 5)], () => {
    b.box(grey, 1.2, 0.9, 1.2);
    b.add("bronze", Geo.lathe([[0.001, 0], [0.3, 0.05], [0.75, 0.45], [0.8, 0.55], [0.001, 0.5]], 20), Tr(0, 0.9, 0));
    const flame = new T.MeshStandardMaterial({ color: 0xffa030, emissive: 0xff7a10, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 }); mats.register("wmFlame", flame);
    b.add("wmFlame", Geo.lathe([[0.45, 0], [0.32, 0.4], [0.12, 0.9], [0.001, 1.3]], 10), Tr(0, 1.35, 0));
  });
  // row of flag masts behind the memorial
  for (let k = 0; k < 7; k++) {
    const x = (k - 3) * 2.6, h = k === 3 ? 14 : 10;
    b.add("spike", Geo.lathe([[0.09, 0], [0.05, h], [0.001, h + 0.2]], 8), Tr(x, 0.25, -11));
    b.add("wmFlag" + (k === 3 ? 0 : 1 + (k % 3)), flagGeo(k === 3 ? 3 : 2, k === 3 ? 2 : 1.35), Tr(x + 0.08, 0.25 + h - (k === 3 ? 2.1 : 1.45), -11));
  }
  // potted palms on the ring
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 2 * PI + 0.13; if (Math.cos(a) > 0.9) continue;
    b.with([Tr(Math.sin(a) * (R - 3), 0.25, Math.cos(a) * (R - 3))], () => {
      b.add("terracotta" in {} ? "brick" : "brick", Geo.lathe([[0.3, 0], [0.45, 0.7], [0.001, 0.7]], 10));
      b.add("teak", Geo.tube([[0, 0.6, 0], [0.05, 2.2, 0.03]], 0.08, 5));
      for (let f = 0; f < 8; f++) b.add("leaf", Geo.tube([[0, 2.2, 0], [Math.cos(f) * 0.6, 2.5, Math.sin(f) * 0.6], [Math.cos(f) * 1.1, 2.1, Math.sin(f) * 1.1]], 0.07, 3));
    });
  }
  return { group: b.build(T, (k) => mats.get(k), "HD_WarMemorial"), mats, tris: b.tris, foot: [[0, 0, 0, R + 1, R + 1]] };
}

// ===================================================================== Omkareshwar temple (deccan)
export function buildOmkareshwar(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  const lime = tint(mats, "plaster", 0xe8e4dc, "omLime"), red = tint(mats, "templeStone", 0xb8402a, "omRed"), grey = tint(mats, "templeStone", 0x9c9890, "omGrey");
  mats.register("omDoor", new T.MeshStandardMaterial({ color: 0x9c1f16, roughness: 0.6 }));
  mats.register("omOrange", new T.MeshStandardMaterial({ color: 0xe8772a, roughness: 0.7 }));
  // court (local: x along the court, door of the sanctum facing +x (east, toward the river ghats))
  const CX = 34, CZ = 13;
  b.add("marbleFloor" in {} ? "paleStone" : "paleStone", Geo.box(CX * 2, 0.15, CZ * 2), Tr(0, 0, 0));
  // cloister: one storey of cells with red doors, frieze of red/orange with white scallops, flat roof with parapet
  const cloister = (len, d) => {
    const n = Math.max(2, Math.round(len / 3.2)), bw = len / n;
    b.box(lime, len, 3.4, d, Tr(len / 2, 0, -d / 2));
    for (let k = 0; k < n; k++) {
      const x = (k + 0.5) * bw;
      b.box("omDoor", 1.1, 2.1, 0.08, Tr(x, 0.2, 0.02));
      b.box(lime, 1.4, 0.18, 0.15, Tr(x, 2.3, 0.05));
      if (hi) for (let s = 0; s < 5; s++) b.add(lime, Geo.lathe([[0.001, 0], [0.13, 0], [0.001, 0.001]], 8, { arc: PI }), Tr(x - bw / 2 + (s + 0.5) * (bw / 5), 2.98, 0.13), RX(PI / 2), RZ(PI));
    }
    b.box("omRed", len, 0.28, 0.12, Tr(len / 2, 3.0, 0.06));
    b.box("omOrange", len, 0.18, 0.12, Tr(len / 2, 2.82, 0.06));
    b.box(lime, len + 0.3, 0.2, d + 0.4, Tr(len / 2, 3.4, -d / 2));
    b.box("omRed", len, 0.6, 0.25, Tr(len / 2, 3.6, 0.05));
  };
  for (const [x, z, r, len] of [[-CX, CZ, 0, CX * 2], [CX, -CZ, PI, CX * 2], [CX, CZ, PI / 2, CZ * 2], [-CX, -CZ, -PI / 2, CZ * 2]])
    b.with([Tr(x, 0.15, z), RY(r)], () => cloister(len, 3.2));
  // sanctum with dome, and the shikhara on the hall behind
  b.with([Tr(0, 0.15, 0)], () => {
    for (const [s, h] of [[10, 0.5], [9.2, 0.35]]) { b.box("basalt", s, h, s); b.push(Tr(0, h, 0)); }
    b.pop(); b.pop();
    const y = 0.85;
    b.box("basaltRough", 7, 5.2, 7, Tr(0, y, 0));
    b.box("omRed", 7.3, 0.9, 7.3, Tr(0, y + 5.2, 0));
    for (let f = 0; f < 4; f++) b.with([RY((f * PI) / 2)], () => {
      b.box("basalt", 1.8, 3, 0.2, Tr(0, y + 0.5, 3.55));
      b.box("dark", 1.2, 2.5, 0.05, Tr(0, y + 0.6, 3.66));
      // red parapet with little merlons
      for (let m = -3; m <= 3; m++) b.box("omRed", 0.55, 0.55, 0.3, Tr(m, y + 6.1, 3.5));
    });
    // bulbous ribbed golden dome with kalash
    const rib = [], n = hi ? 48 : 24;
    const prof = [[2.4, 0], [2.9, 0.9], [2.9, 1.8], [2.3, 2.9], [1.2, 3.7], [0.35, 4.1], [0.001, 4.2]];
    b.add("goldSmooth", Geo.lathe(prof, n), Tr(0, y + 6.1, 0));
    if (hi) for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; b.add("gold", Geo.tube(prof.slice(0, 6).map(([r, h]) => [Math.cos(a) * (r + 0.04), h, Math.sin(a) * (r + 0.04)]), 0.06, 4), Tr(0, y + 6.1, 0)); }
    b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.35, 0.1], [0.5, 0.5], [0.2, 0.9], [0.3, 1.1], [0.001, 1.6]], 14), Tr(0, y + 10.3, 0));
    void rib;
    // the grey multi-tier shikhara behind (west), red top
    b.with([Tr(-8.5, y, 0)], () => {
      b.box(grey, 8, 6, 8);
      b.with([Tr(0, 6, 0)], () => shikhara(b, { key: "omGrey", gold: "goldSmooth", a: 3.6, H: 14, levels: 9, hi, kalashScale: 2.2 }));
      b.box("omRed", 3.2, 2.6, 3.2, Tr(0, 6 + 12.2, 0));
    });
    // fire altar in front
    b.with([Tr(7, 0, 0)], () => { b.box("basalt", 1.4, 0.6, 1.4); b.add("dark", Geo.box(0.9, 0.1, 0.9), Tr(0, 0.6, 0)); });
    // deepmala (lamp tower) in front of the sanctum
    b.with([Tr(11, 0, 4)], () => { b.add("basalt", Geo.lathe([[0.9, 0], [0.5, 7], [0.2, 7.6], [0.001, 7.8]], 12)); for (let r = 0; r < 9; r++) for (let k = 0; k < 8; k++) b.box("basalt", 0.15, 0.1, 0.35, Tr(0, 0.6 + r * 0.75, 0), RY((k / 8) * 2 * PI + r * 0.3), Tr(0, 0, 0.85 - r * 0.045)); });
  });
  return { group: b.build(T, (k) => mats.get(k), "HD_Omkareshwar"), mats, tris: b.tris };
}

// ===================================================================== Pataleshwar caves (deccan and coep maps)
export function buildPataleshwar(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  const rock = tint(mats, "basaltRough", 0x8a7f74, "ptRock");
  const RW = 17, RD = 13, H = 4.6;   // court half-size and the rim height
  // court floor (dressed rock) and the rim: chisel-marked walls, thicker on the cave (west, -x) side
  b.box("basalt", RW * 2, 0.15, RD * 2);
  for (const [x, z, w, d] of [[0, -RD - 2, RW * 2 + 8, 4], [0, RD + 2, RW * 2 + 8, 4], [RW + 2, 0, 4, RD * 2], [-RW - 5, 0, 10, RD * 2]]) {
    b.box("ptRock", w, H, d, Tr(x, 0, z));
    if (hi) for (let y = 0.4; y < H; y += 0.55) b.box("basaltRough", w + 0.02, 0.05, d + 0.02, Tr(x, y, z)); // chisel bands
  }
  // rock steps down into the court on the east side
  for (let k = 0; k < 9; k++) b.box("ptRock", 4, H - k * (H / 9), 0.5, Tr(RW + 2, 0, -RD + 2 + k * 0 ), Tr(0, 0, 0));
  for (let k = 0; k < 9; k++) b.box("basalt", 3.6, H - k * (H / 9), 0.45, Tr(RW + 0.2 - k * 0.45, 0, 0), RY(0));
  // cave verandah: square pillars with bracket capitals cut into the west wall, dark cells behind
  b.with([Tr(-RW, 0, 0)], () => {
    b.box("dark", 0.2, H - 1.2, RD * 1.5, Tr(-2.6, 0, 0));
    for (let k = -3; k <= 3; k++) {
      const z = k * 2.9;
      b.box("ptRock", 0.9, H - 1.3, 0.9, Tr(0, 0.15, z));
      b.box("ptRock", 1.3, 0.35, 1.3, Tr(0, H - 1.5, z));
      b.box("ptRock", 0.6, 0.6, 1.9, Tr(0, H - 1.15, z));
    }
    b.box("ptRock", 1.6, 1.0, RD * 1.6, Tr(0, H - 0.6, 0));
    b.box("window", 0.05, 1.8, 1.0, Tr(-2.45, 0.5, 0)); // the Shiva shrine lamp glow
  });
  // the round Nandi mandapa: stepped round plinth, 16 square pillars, a thick rock disc canopy
  b.with([Tr(3, 0.15, 0)], () => {
    for (const [r, h] of [[5.2, 0.35], [4.8, 0.35], [4.4, 0.3]]) { b.add("ptRock", Geo.lathe([[r, 0], [r, h], [0.001, h]], hi ? 40 : 20)); b.push(Tr(0, h, 0)); }
    for (let k = 0; k < 3; k++) b.pop();
    const y = 1.0, ph = 2.5;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * PI, r = k % 2 ? 3.6 : 3.75;
      b.with([Tr(Math.cos(a) * r, y, Math.sin(a) * r), RY(-a)], () => {
        b.box("ptRock", 0.42, ph, 0.42);
        b.box("ptRock", 0.55, 0.22, 0.55, Tr(0, ph - 0.3, 0));
        b.box("ptRock", 0.95, 0.2, 0.35, Tr(0, ph - 0.08, 0)); // bracket capital
      });
    }
    b.add("ptRock", Geo.lathe([[0.001, 0], [4.0, 0], [4.3, 0.35], [4.25, 1.0], [0.001, 1.0]], hi ? 48 : 24), Tr(0, y + ph + 0.1, 0));
    // Nandi, seated, facing the cave
    b.with([Tr(0, y, 0), RY(PI)], () => {
      b.add("basalt", Geo.box(1.0, 0.7, 1.9));
      b.add("basalt", Geo.lathe([[0.001, 0], [0.5, 0.05], [0.55, 0.45], [0.001, 0.75]], 10), Tr(0, 0.55, 0), S(1, 0.8, 1.6));
      b.add("basalt", Geo.box(0.5, 0.55, 0.7), Tr(0, 0.95, 0.9));
      for (const s of [-1, 1]) b.add("basalt", Geo.tube([[s * 0.15, 1.45, 0.8], [s * 0.3, 1.7, 0.75]], 0.05, 4));
    });
  });
  return { group: b.build(T, (k) => mats.get(k), "HD_Pataleshwar"), mats, tris: b.tris };
}

// ===================================================================== University main building
export function buildUniversity(T, { quality = 1 } = {}) {
  const k = createGothic(T, { quality, palette: "basalt", prefix: "un" });
  const st = [{ h: 5.6, type: "arcade" }, { h: 5.2, type: "twin" }, { h: 4.2, type: "win" }];
  // the long west front (the lawn side) and a parallel back range, joined by end blocks
  k.range({ x: -284.5, z: -752, rot: PI / 2, L: 78, Dp: 15, storeys: st, roof: 4, top: "balustrade", bw: 4.4, rose: false });
  k.range({ x: -263, z: -752, rot: PI / 2, L: 70, Dp: 13, storeys: st.slice(0, 2), roof: 3.5, top: "balustrade", bw: 4.4, rose: false, backRich: false });
  for (const z of [-794, -709]) k.range({ x: -274, z, L: 38, Dp: 12, storeys: st.slice(0, 2), roof: 3.5, top: "balustrade", bw: 4.4, rose: false });
  // corner pavilions with hipped tile roofs (as towers with pyramid caps)
  for (const z of [-789, -715]) k.tower({ x: -292.5, z, w: 9, stages: [5.6, 5.2, 4.2, 2.5], top: "pyramid", quoins: true });
  // the central tower: square shaft, clock, octagonal top stage, cap and spire
  k.tower({ x: -293, z: -752, w: 9.5, stages: [5.6, 5.2, 4.2, 5, 5], clock: 3, belfry: 4, top: "oct", spireH: 11, quoins: true });
  k.porch({ x: -297.8, z: -752, rot: -PI / 2, w: 6, d: 4.5, h: 5, style: "tuscan" });
  return k.build("HD_University");
}

// ===================================================================== Maratha wadas: Kesari Wada, Mahatma Phule Wada
// A wada range: basalt plinth, lime-plastered walls, a ground-floor verandah on teak posts with cusped brackets,
// upper floors with teak jharokha balconies and shuttered windows, a deep tiled roof. Faces +z.
function wadaRange(b, { len, d, storeys = 2, h = 3.4, hi = true, gate = false, plasterKey = "plaster" }) {
  const P = 0.9; // plinth
  b.box("basalt", len + 0.4, P, d + 0.4, Tr(0, 0, 0));
  b.box("basaltRough", len + 0.6, 0.12, d + 0.6, Tr(0, P - 0.12, 0));
  const nb = Math.max(2, Math.round(len / 2.6)), bw = len / nb;
  let y = P;
  for (let s = 0; s < storeys; s++) {
    const wallZ = s === 0 ? d / 2 - 2.2 : d / 2 - 0.2;
    b.box(plasterKey, len, h, d - (d / 2 - wallZ) - 0.2, Tr(0, y, -(d / 2 - wallZ) / 2 - 0.1));
    for (let k = 0; k < nb; k++) {
      const x = -len / 2 + (k + 0.5) * bw;
      const mid = gate && s === 0 && k === Math.floor(nb / 2);
      if (mid) continue;
      // carved teak door / windows with shutters on the wall line
      b.box("teak", bw * 0.42, h * (s === 0 ? 0.7 : 0.55), 0.08, Tr(x, y + (s === 0 ? 0 : h * 0.25), wallZ + 0.02));
      b.box("window", bw * 0.3, h * (s === 0 ? 0.55 : 0.42), 0.02, Tr(x, y + (s === 0 ? 0.3 : h * 0.3), wallZ + 0.07));
      if (hi) for (let r = 1; r < 5; r++) b.box("teak", bw * 0.3, 0.03, 0.04, Tr(x, y + (s === 0 ? 0.3 : h * 0.3) + r * h * 0.1, wallZ + 0.09));
      if (s > 0 && k % 2 === 1) { // jharokha balcony
        b.box("carvedTeak", bw * 0.8, 0.18, 0.9, Tr(x, y + 0.2, wallZ + 0.45));
        b.box("carvedTeak", bw * 0.8, 0.7, 0.06, Tr(x, y + 0.38, wallZ + 0.88));
        for (const sx of [-1, 1]) b.box("teak", 0.1, h * 0.6, 0.1, Tr(x + sx * bw * 0.38, y + 0.38, wallZ + 0.85));
        b.box("roof", bw * 0.9, 0.08, 1.1, Tr(x, y + h * 0.85, wallZ + 0.5), RX(0.35));
      }
    }
    if (s === 0) { // verandah: teak posts on basalt bases, brackets, beam
      for (let k = 0; k <= nb; k++) {
        const x = -len / 2 + k * bw;
        b.box("basalt", 0.42, 0.3, 0.42, Tr(x, y, d / 2 - 0.3));
        b.add("teak", Geo.lathe([[0.13, 0], [0.11, 0.3], [0.1, h - 0.6], [0.16, h - 0.45], [0.14, h - 0.25]], hi ? 8 : 6), Tr(x, y + 0.3, d / 2 - 0.3));
        if (hi) for (const sx of [-1, 1]) b.add("carvedTeak", Geo.slab([[0, 0], [0.55, 0], [0.55, 0.12], [0.1, 0.45], [0, 0.45]], 0.12), Tr(x, y + h - 0.6, d / 2 - 0.24), RY(sx > 0 ? 0 : PI), Tr(0, 0, 0));
      }
      b.box("carvedTeak", len, 0.3, 0.3, Tr(0, y + h - 0.3, d / 2 - 0.3));
      b.box("paleStone", len, 0.06, 2.2, Tr(0, y, d / 2 - 1.1));
    }
    b.box("teak", len + 0.2, 0.22, d + 0.2, Tr(0, y + h, 0)); // floor beam band
    y += h + 0.22;
  }
  // roof: a tiled hip roof with deep eaves
  b.add("roof", hipRoofGeo(len + 1.6, d + 1.6, Math.min(3.2, d * 0.28)), Tr(0, y, 0));
  b.add("roof", Geo.tube([[-(len - d) / 2, 0, 0], [(len - d) / 2, 0, 0]], 0.1, 6), Tr(0, y + Math.min(3.2, d * 0.28), 0));
  if (gate) { // the wada's great gate: basalt jambs, a cusped arch, iron-studded teak doors with a wicket
    b.with([Tr(0, P, d / 2 + 0.2)], () => {
      for (const sx of [-1, 1]) b.box("basalt", 1.2, h + 0.8, 1.6, Tr(sx * 2.1, 0, -0.6));
      b.box("basalt", 5.4, 0.8, 1.6, Tr(0, h, -0.6));
      b.box("carvedTeak", 3.0, h - 0.2, 0.2, Tr(0, 0, -0.8));
      if (hi) for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) b.box("spike", 0.08, 0.08, 0.08, Tr(-1.25 + c * 0.5, 0.35 + r * 0.5, -0.66));
      b.box("dark", 0.9, 1.6, 0.05, Tr(0.55, 0.05, -0.68));
    });
  }
  return y;
}
// a standing bronze figure in a dhoti and coat with a pheta/pagadi, on a pedestal
function statue(b, { h = 2.2, key = "bronze", ped = 2.2 }) {
  b.box("paleStone", 1.6, ped * 0.2, 1.6);
  b.box("basalt", 1.2, ped * 0.8, 1.2, Tr(0, ped * 0.2, 0));
  b.box("paleStone", 1.4, 0.15, 1.4, Tr(0, ped, 0));
  b.with([Tr(0, ped + 0.15, 0), S(h / 1.8, h / 1.8, h / 1.8)], () => {
    for (const sx of [-1, 1]) b.add(key, Geo.lathe([[0.09, 0], [0.11, 0.8]], 8), Tr(sx * 0.11, 0, 0));
    b.add(key, Geo.lathe([[0.22, 0], [0.24, 0.45], [0.2, 0.62], [0.001, 0.66]], 10), Tr(0, 0.75, 0), S(1, 1, 0.7));
    for (const sx of [-1, 1]) b.add(key, Geo.tube([[sx * 0.24, 1.3, 0], [sx * 0.3, 1.0, 0.05], [sx * 0.28, 0.8, 0.12]], 0.055, 6));
    b.add(key, Geo.lathe([[0.001, 0], [0.1, 0.02], [0.12, 0.14], [0.08, 0.24], [0.001, 0.26]], 10), Tr(0, 1.38, 0));
    b.add(key, Geo.lathe([[0.13, 0], [0.15, 0.08], [0.11, 0.16], [0.001, 0.18]], 12), Tr(0, 1.58, 0), S(1, 1, 1.15)); // pagadi
  });
}

export function buildKesariWada(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  const pl = mats.get("plaster").clone(); pl.color.setHex(0xf2e6cc); mats.register("kwPlaster", pl);
  // the 3-storey front range on the street (north, -z) with the great gate; the local frame faces +z, so turn it
  b.with([Tr(0, 0, -25.5), RY(PI)], () => wadaRange(b, { len: 50, d: 14, storeys: 3, h: 3.4, hi, gate: true, plasterKey: "kwPlaster" }));
  // the back range (the Kesari press and the Tilak museum), facing the court
  b.with([Tr(7.5, 0, 9.5), RY(PI)], () => wadaRange(b, { len: 26, d: 14, storeys: 2, h: 3.5, hi, plasterKey: "kwPlaster" }));
  // the court: stone paving, a lawn square, the Lokmanya Tilak statue
  b.box("paleStone", 46, 0.12, 20, Tr(0, 0, -7.5));
  b.box("lawn", 12, 0.16, 8, Tr(0, 0, -7.5));
  b.with([Tr(0, 0.16, -7.5)], () => statue(b, { h: 2.4 }));
  // a compound wall along the open sides of the court
  for (const [x, z, l, r] of [[-24, -7.5, 20, PI / 2], [24, -7.5, 20, PI / 2]]) b.with([Tr(x, 0, z), RY(r)], () => { b.box("kwPlaster", l, 2.4, 0.45); b.box("roof", l + 0.4, 0.12, 0.8, Tr(0, 2.4, 0)); });
  return { group: b.build(T, (k) => mats.get(k), "HD_KesariWada"), mats, tris: b.tris };
}

export function buildPhuleWada(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  const pl = mats.get("plaster").clone(); pl.color.setHex(0xd8ae78); mats.register("pwPlaster", pl);
  // the single-storey house: verandah on teak posts toward the garden (north, -z), tiled roof
  b.with([Tr(0, 0, 5), RY(PI)], () => wadaRange(b, { len: 10, d: 14, storeys: 1, h: 3.2, hi, plasterKey: "pwPlaster" }));
  // the front garden: lawn, paths, the memorial statue of Jyotirao and Savitribai Phule on a plinth
  b.box("lawn", 10, 0.12, 9, Tr(0, 0, -8));
  b.box("paleStone", 1.6, 0.14, 9, Tr(0, 0, -8));
  b.with([Tr(-2.6, 0.12, -8)], () => statue(b, { h: 1.9, ped: 1.6 }));
  b.with([Tr(2.6, 0.12, -8)], () => statue(b, { h: 1.75, ped: 1.6 }));
  // compound wall with a gate to the lane
  for (const [x, z, l, r] of [[-5.3, -3, 24, PI / 2], [5.3, -3, 24, PI / 2], [-3.2, -14.8, 4, 0], [3.2, -14.8, 4, 0]]) b.with([Tr(x, 0, z), RY(r)], () => { b.box("pwPlaster", l, 1.8, 0.35); b.box("roof", l + 0.2, 0.1, 0.6, Tr(0, 1.8, 0)); });
  for (const sx of [-1, 1]) b.box("basalt", 0.6, 2.4, 0.6, Tr(sx * 1.2, 0, -14.8));
  return { group: b.build(T, (k) => mats.get(k), "HD_PhuleWada"), mats, tris: b.tris };
}

// ===================================================================== FTII campus (ftii map)
// Street View / photo notes: the old Prabhat Studio blocks are 2-floor colonial-industrial buildings with brick-red
// walls and cream window and door frames, a long upper verandah on slim posts with a white and blue-green timber
// railing, a low-pitched grey tin roof with wide eaves, tall cream shuttered windows below, red kerbs and planters.
// A newer 4-5 floor brick-red block with white bands stands behind a lawn whose centrepiece is a tall twisted bronze
// film-strip sculpture on a round black plinth. Positions are on the open campus ground (no imagery of the layout).
function studioBlock(b, { len, d, hi }) {
  const nb = Math.max(3, Math.round(len / 3.6)), bw = len / nb, G = 4.4, U = 3.8;
  b.box("ftRed", len, G + U, d, Tr(0, 0, -1.2));
  b.box("ftCream", len + 0.2, 0.5, d + 0.2, Tr(0, 0, -1.2));                      // plinth band
  for (let k = 0; k < nb; k++) {
    const x = -len / 2 + (k + 0.5) * bw;
    // tall shuttered ground-floor windows / doors in cream frames
    b.box("ftCream", 1.5, 3.1, 0.1, Tr(x, 0.6, d / 2 - 1.15));
    b.box("window", 1.1, 2.7, 0.05, Tr(x, 0.8, d / 2 - 1.08));
    if (hi) for (let l = 1; l < 8; l++) b.box("ftCream", 1.1, 0.04, 0.06, Tr(x, 0.8 + l * 0.33, d / 2 - 1.04));
    // upper doors onto the verandah
    b.box("ftCream", 1.3, 2.6, 0.1, Tr(x, G + 0.2, d / 2 - 1.15));
    b.box("window", 0.9, 2.2, 0.05, Tr(x, G + 0.35, d / 2 - 1.08));
  }
  // upper verandah: slab, slim posts, white rails with blue-green balusters
  b.box("ftCream", len, 0.22, 2.4, Tr(0, G, d / 2 - 0.2 + 0.0));
  for (let k = 0; k <= nb; k++) {
    const x = -len / 2 + k * bw;
    b.box("ftCream", 0.18, U, 0.18, Tr(x, G + 0.22, d / 2 + 0.8));
    b.box("ftCream", 0.22, G, 0.22, Tr(x, 0, d / 2 + 0.8));
  }
  b.box("ftCream", len, 0.08, 0.14, Tr(0, G + 1.15, d / 2 + 0.85));
  if (hi) { const n = Math.floor(len / 0.18); const g = Geo.box(0.05, 0.85, 0.05); for (let k = 0; k < n; k++) b.add("ftTeal", g, Tr(-len / 2 + (k + 0.5) * (len / n), G + 0.3, d / 2 + 0.85)); }
  else b.box("ftTeal", len, 0.85, 0.05, Tr(0, G + 0.3, d / 2 + 0.85));
  // low-pitched grey tin roof with wide eaves (corrugation as ribs)
  b.add("ftTin", hipRoofGeo(len + 2.4, d + 3.6, 1.4), Tr(0, G + U, 0));
  // red kerb and low red planter walls along the front
  b.box("ftRed", len + 2, 0.45, 0.35, Tr(0, 0, d / 2 + 2.6));
  b.box("leaf", len, 0.5, 0.9, Tr(0, 0.2, d / 2 + 3.3));
}
export function buildFTII(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  tint(mats, "plaster", 0xa8432f, "ftRed"); tint(mats, "plaster", 0xf3e7c9, "ftCream");
  mats.register("ftTeal", new T.MeshStandardMaterial({ color: 0x3f8f86, roughness: 0.6 }));
  mats.register("ftTin", new T.MeshStandardMaterial({ color: 0x8e9499, roughness: 0.45, metalness: 0.55 }));
  const gh = window.__groundH || (() => 0);
  const g0 = Math.min(gh(745, 745), gh(792, 705), gh(700, 760), gh(765, 760));
  const at = (x, z, r, fn) => b.with([Tr(x, gh(x, z) - g0, z), RY(r)], fn);
  at(745, 745, 0, () => studioBlock(b, { len: 42, d: 13, hi }));
  at(792, 705, PI / 2, () => studioBlock(b, { len: 32, d: 13, hi }));
  // the newer 5-floor academic / hostel block
  at(700, 760, 0, () => {
    const L = 40, D = 15, fh = 3.3, n = 5;
    b.box("ftRed", L, fh * n + 0.6, D);
    for (let f = 0; f <= n; f++) b.box("ftCream", L + 0.2, 0.3, D + 0.2, Tr(0, f * fh, 0));
    for (let f = 0; f < n; f++) for (let k = 0; k < 12; k++) for (const s of [-1, 1]) {
      const x = -L / 2 + (k + 0.5) * (L / 12);
      b.box("window", 1.4, 1.6, 0.05, Tr(x, f * fh + 0.9, s * (D / 2 + 0.02)));
      b.box("ftCream", 1.6, 0.12, 0.2, Tr(x, f * fh + 0.8, s * (D / 2 + 0.05)));
    }
    b.box("ftCream", L + 0.4, 0.9, D + 0.4, Tr(0, fh * n + 0.6, 0));
  });
  // the lawn with the twisted bronze film-strip sculpture on a round black plinth
  at(765, 760, 0, () => {
    b.add("lawn", Geo.lathe([[0.001, 0], [9, 0], [9, 0.1], [0.001, 0.1]], hi ? 40 : 20));
    b.add("leaf", Geo.lathe([[4.2, 0], [4.2, 0.5], [3.9, 0.55], [3.6, 0.5], [3.6, 0]], hi ? 32 : 16));
    b.add("black", Geo.lathe([[0.001, 0], [2.0, 0], [2.0, 0.9], [1.8, 1.0], [0.001, 1.0]], 24));
    const strip = [], n = hi ? 60 : 30;
    for (let k = 0; k <= n; k++) { const t = k / n, a = t * PI * 3.2, r = 0.9 * (1 - t * 0.5); strip.push([Math.cos(a) * r, 1 + t * 7.5, Math.sin(a) * r]); }
    b.add("bronze", Geo.tube(strip, 0.22, 6));
    const strip2 = strip.map(([x, y, z]) => [-x * 0.8, y * 0.92 + 0.3, -z * 0.8]);
    b.add("bronze", Geo.tube(strip2, 0.16, 6));
    for (let k = 0; k < 10; k++) { const p = strip[k * 6] || strip[n]; b.box("bronze", 0.5, 0.36, 0.06, Tr(p[0], p[1], p[2]), RY(k * 0.9)); } // film frames
    b.add("bronze", lowGeo2(0.45), Tr(0, 8.7, 0));
  });
  // black granite memorial stone and the arrow-and-reel sculpture in front of the old studio
  at(735, 756, 0, () => {
    b.box("black", 1.6, 1.2, 0.35, Tr(0, 0, 0), RX(-0.2));
    b.with([Tr(5, 0, 0)], () => {
      b.add("iron", Geo.lathe([[1.0, -0.08], [1.08, 0], [1.08, 0.16], [1.0, 0.24]], 24), Tr(0, 1.9, 0), RX(PI / 2));
      for (let k = 0; k < 5; k++) b.box("iron", 0.06, 1.0, 0.06, Tr(0, 1.9, 0), RZ((k / 5) * 2 * PI), Tr(0, 0, 0));
      b.box("iron", 0.08, 3.4, 0.08, Tr(0.8, 0, 0), RZ(-0.5));
      b.add("iron", Geo.lathe([[0.2, 0], [0.001, 0.5]], 4), Tr(-0.9, 3.0, 0), RZ(-0.5));
      b.box("basalt", 1.2, 0.4, 1.2);
    });
  });
  return { group: b.build(T, (k) => mats.get(k), "HD_FTII"), mats, tris: b.tris, g0 };
}
const lowGeo2 = (r) => Geo.lathe([[0.001, -r], [r, -r * 0.2], [r * 0.8, r * 0.5], [0.001, r]], 8);

// ===================================================================== Empress Garden and the Race Course (empress map)
// Photo notes (2021-22): a long low colonial nursery pavilion with a red Mangalore-tile gable roof, a raised
// clerestory tier, a verandah on slim white cast-iron posts with curved brackets and a white iron railing, dark timber
// walls; a round plant bed with a white stone birdbath; a musical fountain (a row of jets in a rectangular pool with a
// steel railing); a white geodesic dome frame for the flower shows; show beds in circles and crescents edged with
// stone; a small white footbridge. The Race Course grandstand had no usable photos: its form here (tiered stand under
// a cantilevered roof on cast-iron columns, facing the home straight) is a guess from the usual colonial pattern.
function geodesic(b, key, R, hi) { // a lattice hemisphere: rings and meridians of thin tubes
  const rings = hi ? 7 : 5, mer = hi ? 20 : 12;
  for (let i = 1; i <= rings; i++) { const a = (i / (rings + 1)) * (PI / 2), pts = []; for (let k = 0; k <= mer * 2; k++) { const t = (k / (mer * 2)) * 2 * PI; pts.push([Math.cos(t) * R * Math.cos(a), R * Math.sin(a), Math.sin(t) * R * Math.cos(a)]); } b.add(key, Geo.tube(pts, 0.06, 4)); }
  b.add(key, Geo.lathe([[R + 0.1, 0], [R + 0.1, 0.15], [R - 0.1, 0.15], [R - 0.1, 0]], mer * 2));
  for (let k = 0; k < mer; k++) { const t = (k / mer) * 2 * PI, pts = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * (PI / 2); pts.push([Math.cos(t) * R * Math.cos(a), R * Math.sin(a), Math.sin(t) * R * Math.cos(a)]); } b.add(key, Geo.tube(pts, 0.06, 4)); }
  for (let k = 0; k < mer; k++) { const t = ((k + 0.5) / mer) * 2 * PI, pts = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * (PI / 2) * 0.85; const tt = t + (i % 2 ? 0.5 : -0.5) * (PI / mer); pts.push([Math.cos(tt) * R * Math.cos(a), R * Math.sin(a), Math.sin(tt) * R * Math.cos(a)]); } b.add(key, Geo.tube(pts, 0.04, 3)); }
}
export function buildEmpressGarden(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  mats.register("emWhite", new T.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5, metalness: 0.2 }));
  mats.register("emTimber", new T.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.75 }));
  mats.register("emSteel", new T.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.25, metalness: 0.9 }));
  const flowers = [0xd81b60, 0xff9800, 0xffd21a, 0xc62828, 0x8e24aa, 0xf06292].map((c, i) => { mats.register("emF" + i, new T.MeshStandardMaterial({ color: c, roughness: 0.8, emissive: c, emissiveIntensity: 0.06 })); return "emF" + i; });
  const gh = window.__groundH || (() => 0);
  const g0 = gh(162, -111);
  const at = (x, z, r, fn) => b.with([Tr(x, gh(x, z) - g0, z), RY(r)], fn);
  // --- the nursery pavilion
  at(150, -128, 0.1, () => {
    const L = 34, D = 9, H = 3.6;
    b.box("basalt", L + 1, 0.45, D + 3.4, Tr(0, 0, 0.9));
    b.box("emTimber", L, H, D, Tr(0, 0.45, 0));
    const nb = 11;
    for (let k = 0; k < nb; k++) { const x = -L / 2 + (k + 0.5) * (L / nb); b.box("window", 1.2, 1.8, 0.05, Tr(x, 1.3, D / 2 + 0.02)); b.box("emWhite", 1.4, 0.1, 0.12, Tr(x, 3.15, D / 2 + 0.05)); }
    // verandah on slim white cast-iron posts with curved brackets and a white railing
    for (let k = 0; k <= nb; k++) {
      const x = -L / 2 + k * (L / nb);
      b.add("emWhite", Geo.lathe([[0.08, 0], [0.06, 0.2], [0.05, H - 0.4], [0.09, H - 0.25]], 8), Tr(x, 0.45, D / 2 + 2.6));
      if (hi) for (const s of [-1, 1]) { const pts = []; for (let q = 0; q <= 8; q++) { const a = (q / 8) * (PI / 2); pts.push([x + s * (1 - Math.cos(a)) * 0.9, 0.45 + H - 0.9 + Math.sin(a) * 0.8, D / 2 + 2.6]); } b.add("emWhite", Geo.tube(pts, 0.035, 4)); }
    }
    b.box("emWhite", L, 0.12, 0.12, Tr(0, 0.45 + H - 0.12, D / 2 + 2.6));
    b.box("emWhite", L, 0.06, 0.06, Tr(0, 1.35, D / 2 + 2.6));
    if (hi) { const n = Math.floor(L / 0.2); const g = Geo.box(0.03, 0.8, 0.03); for (let k = 0; k < n; k++) if (k % 14 > 2) b.add("emWhite", g, Tr(-L / 2 + (k + 0.5) * (L / n), 0.55, D / 2 + 2.6)); }
    // red tile gable roof over hall + verandah, with a raised clerestory tier and vents
    b.with([Tr(0, 0.45 + H, 1.3)], () => {
      const span = D + 2.6 + 1.4, rise = 2.2, sl = Math.hypot(span / 2, rise) + 0.2, ang = Math.atan2(rise, span / 2);
      for (const s of [-1, 1]) b.add("roof", Geo.box(L + 1, 0.14, sl), Tr(0, rise, 0), RX(s * ang), Tr(0, 0, (s * sl) / 2));
      b.box("emTimber", L - 4, 1.0, 2.2, Tr(0, rise - 0.3, 0));
      for (let k = 0; k < 10; k++) for (const s of [-1, 1]) b.box("emWhite", 1.6, 0.5, 0.05, Tr(-L / 2 + 3 + (k + 0.5) * ((L - 6) / 10), rise + 0.05, s * 1.12));
      for (const s of [-1, 1]) b.add("roof", Geo.box(L - 3, 0.12, 1.9), Tr(0, rise + 1.1, 0), RX(s * 0.5), Tr(0, 0, s * 0.95));
    });
  });
  // --- round plant bed with the birdbath, in front of the pavilion
  at(150, -110, 0, () => {
    b.add("paleStone", Geo.lathe([[5.2, 0], [5.2, 0.3], [4.9, 0.3], [4.9, 0.05], [0.001, 0.05]], hi ? 40 : 20));
    b.add("lawn", Geo.lathe([[0.001, 0], [4.9, 0], [4.9, 0.12], [0.001, 0.12]], 24));
    for (let k = 0; k < (hi ? 160 : 60); k++) { const a = k * 2.399, r = 1.6 + (k % 7) * 0.45; b.add(flowers[k % 6], Geo.lathe([[0.001, 0], [0.22, 0.1], [0.001, 0.32]], 5), Tr(Math.cos(a) * r, 0.12, Math.sin(a) * r)); }
    b.add("marble", Geo.lathe([[0.4, 0], [0.25, 0.2], [0.18, 0.9], [0.9, 1.05], [0.95, 1.2], [0.001, 1.15]], 18), Tr(0, 0.12, 0));
    b.add("water", Geo.lathe([[0.001, 0], [0.85, 0], [0.85, 0.02], [0.001, 0.02]], 18), Tr(0, 1.27, 0));
  });
  // --- musical fountain: rectangular pool, a row of jets, steel railing
  at(190, -95, -0.3, () => {
    const L = 24, D = 6;
    b.box("paleStone", L + 1, 0.6, D + 1);
    b.box("water", L, 0.05, D, Tr(0, 0.52, 0));
    for (let k = 0; k < 11; k++) { const x = -L / 2 + 1.2 + k * ((L - 2.4) / 10), h = 2.5 + 2.5 * Math.abs(Math.sin(k * 0.8)); b.add("jet", Geo.lathe([[0.22, 0], [0.08, h * 0.7], [0.18, h], [0.001, h + 0.2]], 8), Tr(x, 0.55, 0)); }
    for (const [w, d, x, z] of [[L + 2, 0.05, 0, D / 2 + 1], [L + 2, 0.05, 0, -D / 2 - 1], [0.05, D + 2, L / 2 + 1, 0], [0.05, D + 2, -L / 2 - 1, 0]]) { b.box("emSteel", w, 0.05, d || 0.05, Tr(x, 1.05, z)); b.box("emSteel", w, 0.05, d || 0.05, Tr(x, 0.6, z)); }
    for (let k = 0; k <= 12; k++) for (const s of [-1, 1]) b.box("emSteel", 0.05, 1.05, 0.05, Tr(-L / 2 - 1 + k * ((L + 2) / 12), 0, s * (D / 2 + 1)));
  });
  // --- geodesic dome frame for the flower shows
  at(125, -85, 0, () => { geodesic(b, "emWhite", 9, hi); b.box("lawn", 16, 0.1, 16); for (let k = 0; k < 40; k++) { const a = k * 2.399, r = 1 + (k % 9) * 0.8; b.add(flowers[(k + 2) % 6], Geo.lathe([[0.001, 0], [0.35, 0.2], [0.001, 0.6]], 6), Tr(Math.cos(a) * r, 0.1, Math.sin(a) * r)); } });
  // --- show beds: circles and crescents edged with stone
  for (const [x, z, r, cres] of [[175, -125, 3.5, 0], [185, -135, 3, 1], [168, -140, 2.8, 0], [200, -120, 3.2, 1], [138, -100, 2.6, 0]]) at(x, z, cres ? 0.7 : 0, () => {
    const arc = cres ? PI * 1.2 : 2 * PI;
    b.add("paleStone", Geo.lathe([[r + 0.25, 0], [r + 0.25, 0.25], [r, 0.25], [r, 0]], 24, { arc }));
    for (let k = 0; k < (hi ? 50 : 20); k++) { const a = (k / 50) * arc, rr = r * (0.3 + ((k * 7) % 10) / 14); b.add(flowers[k % 6], Geo.lathe([[0.001, 0], [0.25, 0.12], [0.001, 0.4]], 5), Tr(Math.cos(a) * rr, 0, -Math.sin(a) * rr)); }
  });
  // --- small white railing footbridge over a channel
  at(205, -150, 0.4, () => {
    b.box("water", 3, 0.05, 14, Tr(0, -0.3, 0));
    b.box("basalt", 3.2, 0.3, 14, Tr(0, -0.6, 0), Tr(-1.75, 0, 0)); b.box("basalt", 0.4, 0.5, 14, Tr(1.75, -0.6, 0));
    const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push([-3 + 6 * t, Math.sin(t * PI) * 0.6, 0]); }
    b.add("paleStone", Geo.tube(pts, 0.35, 6));
    for (const s of [-1, 1]) { b.add("emWhite", Geo.tube(pts.map(([x, y]) => [x, y + 1.0, s * 0.8]), 0.04, 4)); for (let k = 0; k <= 10; k++) b.box("emWhite", 0.04, 1.0, 0.04, Tr(pts[k][0], pts[k][1], s * 0.8)); }
  });
  return { group: b.build(T, (k) => mats.get(k), "HD_EmpressGarden"), mats, tris: b.tris };
}

export function buildGrandstand(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality }), hi = quality >= 1, b = new Builder();
  tint(mats, "plaster", 0xf1e8d6, "gsCream");
  mats.register("gsGreen", new T.MeshStandardMaterial({ color: 0x24573e, roughness: 0.55 }));
  mats.register("gsSeat", new T.MeshStandardMaterial({ color: 0x1f6f4a, roughness: 0.6 }));
  const L = 70, D = 20;
  // the stand faces +z (the loader turns it east to the home straight): a two-storey cream base with arches
  b.box("gsCream", L, 4.2, 8, Tr(0, 0, -D / 2 + 4));
  for (let k = 0; k < 16; k++) { const x = -L / 2 + (k + 0.5) * (L / 16); b.add("gsCream", Geo.openingPanel(L / 16, 4.2, 0.4, pointedArch(2.2, 2.2, 1.1), 14), Tr(x, 0, -D / 2 + 8.2)); b.box("window", 2.2, 3.2, 0.05, Tr(x, 0.1, -D / 2 + 7.9)); }
  // raked seating: 14 tiers with green bench rows
  for (let t = 0; t < 14; t++) { const z = -D / 2 + 8.5 + t * 0.8, y = 4.2 - (t * 4.0) / 14; b.box("gsCream", L - 2, 0.4, 0.8, Tr(0, y, z - 0.4 - 0)); void y; }
  for (let t = 0; t < 14; t++) { const z = D / 2 - 1 - t * 0.8, y = 0.6 + t * 0.42; b.box("gsCream", L - 2, y, 0.8, Tr(0, 0, z)); b.box("gsSeat", L - 3, 0.12, 0.35, Tr(0, y + 0.3, z - 0.15)); }
  // cast-iron columns and the cantilevered roof
  for (let k = 0; k <= 10; k++) { const x = -L / 2 + 1 + k * ((L - 2) / 10); b.add("gsGreen", Geo.lathe([[0.16, 0], [0.12, 0.3], [0.1, 10.5], [0.18, 10.8]], 8), Tr(x, 0, -D / 2 + 2)); b.add("gsGreen", Geo.tube([[x, 10.8, -D / 2 + 2], [x, 11.4, -D / 2 + 8], [x, 10.6, D / 2 + 1]], 0.08, 4)); }
  b.add("roof", Geo.box(L + 1, 0.15, D + 2), Tr(0, 11.2, 0), RX(0.06));
  b.box("gsGreen", L + 1, 0.7, 0.15, Tr(0, 10.5, D / 2 + 1));
  if (hi) for (let k = 0; k < 70; k++) b.box("gsCream", 0.35, 0.5, 0.05, Tr(-L / 2 + 0.5 + k, 10.6, D / 2 + 1.1)); // valance scallops
  // clock turret on the roof and the winning post in front
  b.with([Tr(0, 11.3, -D / 2 + 3)], () => { b.box("gsCream", 3, 3, 3); b.add("roof", hipRoofGeo(3.6, 3.6, 2.0), Tr(0, 3, 0)); b.add("window", Geo.panel(1.6, 1.6), Tr(0, 0.7, 1.52)); });
  b.box("cloth", 0.25, 3.5, 0.25, Tr(18, 0, D / 2 + 14)); b.add("redCloth", Geo.lathe([[0.001, 0], [0.5, 0], [0.5, 0.1], [0.001, 0.1]], 16), Tr(18, 3.5, D / 2 + 14), RX(PI / 2));
  return { group: b.build(T, (k) => mats.get(k), "HD_Grandstand"), mats, tris: b.tris };
}

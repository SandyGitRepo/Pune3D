// Cerebrum IT Park, Kalyani Nagar: hyper-detailed procedural rebuild (v49) for the `kalyani` map.
// Three towers in a line along the internal road, then a bungalow, as Sandeep describes the real site:
//  - B1 (2006): 2 basements + G + 7, ~52,000 sq ft a floor (8 bays of 8.4 m). From Street View: giant round columns
//    carrying closed pediments on the wings, and a round domed tower with a balcony at the corner between them.
//  - B2: 2B + G + 7, ~33,000 sq ft a floor. After the leasing photograph (ENN ENN): stone-clad, a two-storey arched
//    glazed entrance in the centre, a balustraded band over the first floor, giant pilasters on the two projecting
//    wings, each wing crowned by a pediment with a cartouche, arched windows on the top floor, a ribbed dome on a
//    drum over the centre, a small stone kiosk by the entrance, stairs and a ramp with rails in front.
//  - B3 (Street View, Jan 2025): two pedimented wings on giant columns with the round domed tower between them,
//    balconies with balustrades, big square gridded windows, arched ground floor; the DMart store on its ground floor.
//  - a two-storey bungalow with a tiled hip roof, verandah and garden wall at the east end of the line.
// The towers stand on stone plinths set at the high side of the sloping ground, so steps lead up to every door,
// and a terrace with steps runs along the lawn side. Forecourts, parking, gates, guard cabins, lamps, benches,
// planters, a tea stall, bike stands and a bus shelter fill the empty ground around them.
// World coordinates of the place (metres, north = -z). Canvas textures only (no blob:), fine under the site CSP.
import { Builder, Geo, M4, pointedArch, createMaterials, rng } from "./heritage_kit.js?v=46.0";
import { balustrade, hipRoofGeo, chhatriKiosk } from "./temple_kit.js?v=47.0";
import { buildKalyaniStage2, CYBAGE_CLIP } from "./kalyani_stage2.js?v=49.1";
export { CYBAGE_CLIP };

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;

// footprints from the map (wada_map.json buildings); the front is the edge facing the internal road (north)
export const TOWERS = [
  { name: "B1", poly: [149, 198, 134, 269, 196, 282, 211, 211], floors: 7, curved: false, pediments: true, dome: false, tower: true },
  { name: "B2", poly: [228, 288, 238, 239, 297, 251, 287, 300], floors: 7, curved: false, pediments: true, dome: true },
  { name: "B3", poly: [314, 302, 328, 234, 386, 248, 376, 316], floors: 8, curved: false, pediments: true, dome: false, tower: true, dmart: true },
];
export const BUNGALOW = { x: 406, z: 345 }; // Mulik villa
export const CAMPUS_CLIP = (x, z) => x > 120 && x < 400 && z > 185 && z < 350; // old Cerebrum + old DMart meshes
const GF = 5.2, FH = 3.75, BAY = 4.2;

// local frame of a footprint: origin at the centre, +x along the front, +z out of the front
function frameOf(poly) {
  const P = []; for (let k = 0; k < 8; k += 2) P.push([poly[k], poly[k + 1]]);
  const cx = P.reduce((s, p) => s + p[0], 0) / 4, cz = P.reduce((s, p) => s + p[1], 0) / 4;
  let best = null;
  for (let k = 0; k < 4; k++) {
    const a = P[k], c = P[(k + 1) % 4], mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (!best || mz < best.mz) best = { a, c, mx, mz, k };
  }
  let ex = best.c[0] - best.a[0], ez = best.c[1] - best.a[1];
  // +z local (= (-ez, ex) rotated) must point away from the centre
  let nx = -ez, nz = ex;
  if (nx * (best.mx - cx) + nz * (best.mz - cz) < 0) { ex = -ex; ez = -ez; nx = -nx; nz = -nz; }
  const W = Math.hypot(ex, ez);
  const th = Math.atan2(-ez, ex); // RY(th) maps local +x to (cos th, -sin th)
  const D = 2 * Math.hypot(best.mx - cx, best.mz - cz);
  const back = P[(best.k + 2) % 4], back2 = P[(best.k + 3) % 4];
  const W2 = Math.hypot(back[0] - back2[0], back[1] - back2[1]);
  return { cx, cz, th, W: (W + W2) / 2, D };
}

export function buildCerebrumCampus(T, { quality = 1, groundH } = {}) {
  const gh = (x, z) => { const h = groundH ? groundH(x, z) : 0; return Number.isFinite(h) ? h : 0; };
  const mats = createMaterials(T, { quality });
  const hi = quality >= 1;
  const R = rng(4109);
  const std = (o) => new T.MeshStandardMaterial(o);
  const reg = (k, m) => mats.register(k, m);
  // stone cladding: warm buff sandstone, lighter trims, dark rusticated base
  const clad = mats.get("plaster").clone(); clad.color.setHex(0xd8cebd); reg("clad", clad);
  const trim = mats.get("plaster").clone(); trim.color.setHex(0xf1ece2); reg("trim", trim);
  clad.map = null; trim.map = null; if (clad.normalScale) clad.normalScale.set(0.35, 0.35);
  const base = mats.get("paleStone").clone(); base.color.setHex(0xcfc4b2); reg("cladDark", base);
  reg("frame", std({ color: 0xeeebe3, roughness: 0.5, metalness: 0.1 }));
  reg("winLit", mats.nightOf(std({ color: 0x1d2a36, roughness: 0.12, metalness: 0.55, emissive: 0xffd9a0, emissiveIntensity: 0 }), 0, 1.25));
  reg("winDark", std({ color: 0x24323f, roughness: 0.1, metalness: 0.6, envMapIntensity: 1.2 }));
  reg("curtain", mats.nightOf(std({ color: 0x5d7f95, roughness: 0.08, metalness: 0.7, emissive: 0xfff0d0, emissiveIntensity: 0 }), 0, 0.9));
  const deck = mats.get("plaster").clone(); deck.color.setHex(0x9a968e); reg("deck", deck);
  reg("tealTile", std({ color: 0x3fb2c4, roughness: 0.3, metalness: 0.05 }));
  reg("tank", std({ color: 0x1c1c1c, roughness: 0.6 }));
  reg("metal", std({ color: 0xb8bcbf, roughness: 0.4, metalness: 0.7 }));
  reg("paintW", std({ color: 0xf1efe8, roughness: 0.7 }));
  reg("solar", std({ color: 0x1b2a4a, roughness: 0.15, metalness: 0.6 }));
  reg("rail", std({ color: 0xc9ccce, roughness: 0.25, metalness: 0.9 }));
  reg("asphalt", std({ color: 0x3b3b3d, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  reg("paver", std({ color: 0xa4958a, roughness: 0.9, map: mats.get("marbleFloor").map, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  reg("stripe", std({ color: 0xf4f1e6, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  reg("kerb", std({ color: 0x8f8c86, roughness: 0.9 }));
  reg("kerbY", std({ color: 0xd9b92a, roughness: 0.8 }));
  reg("shrub", std({ color: 0x3f7a2e, roughness: 0.9 }));
  reg("shrub2", std({ color: 0x2d5e26, roughness: 0.9 }));
  reg("flowers", std({ color: 0xd8386a, roughness: 0.8 }));
  reg("soil", std({ color: 0x5a4030, roughness: 1 }));
  reg("tileRoof", mats.get("roof"));
  reg("cream", (() => { const m = mats.get("plaster").clone(); m.color.setHex(0xf6ead0); return m; })());
  reg("shutter", std({ color: 0x2f5d4a, roughness: 0.7 }));
  reg("redPaint", std({ color: 0xb8322a, roughness: 0.6 }));
  reg("bluePaint", std({ color: 0x1f4f8a, roughness: 0.6 }));
  reg("yellowPaint", std({ color: 0xe0b52a, roughness: 0.6 }));
  reg("tyre", std({ color: 0x141414, roughness: 0.9 }));
  reg("carGlass", std({ color: 0x1a2530, roughness: 0.1, metalness: 0.5 }));
  const carCols = [0xf2f2f0, 0xc0c4c8, 0x2a2d33, 0x8a1c1c, 0x3a5a8a, 0x6b6e70, 0xd8d2c0];
  carCols.forEach((c, k) => reg("car" + k, std({ color: c, roughness: 0.3, metalness: 0.6 })));

  // painted signboards
  const sign = (key, text, { w = 512, h = 128, bg = "#0f2a4a", fg = "#f5f1e6", font = "bold 74px Georgia, serif", night = 0.9, border = null } = {}) => {
    const c = mats.canvas ? document.createElement("canvas") : document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d");
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); }
    g.fillStyle = fg; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 4);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = std({ map: t, roughness: 0.5, transparent: !bg, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05 });
    mats.nightOf(m, 0.05, night); reg(key, m); return key;
  };
  const letters = (key, text, color = "#c9a44c") => sign(key, text, { w: 1024, h: 256, bg: null, fg: color, font: "bold 190px Georgia, serif", night: 0.6 });

  const b = new Builder();
  const SAMP = hi ? 24 : 12;
  const winGeo = (w, h) => Geo.panel(w, h);

  // ------------------------------------------------------------ small kit
  const stepRun = (key, x, z, w, rise, { tread = 0.32, cheek = true, rails = true, lamps = false } = {}) => {
    // a flight in the current frame: top at y=0, z=0; descends towards +z by `rise`
    if (rise < 0.12) return 0;
    const n = Math.ceil(rise / 0.165), r = rise / n;
    for (let k = 0; k < n; k++) b.box(key, w, r * (n - k) + 0.6, tread, Tr(x, -rise - 0.6, z + tread * (k + 0.5)));
    // nosing lines
    if (hi) for (let k = 0; k < n; k++) b.box("cladDark", w, 0.03, 0.04, Tr(x, -r * (k + 1) + 0.0, z + tread * k + 0.02));
    const L = n * tread;
    if (cheek) for (const s of [-1, 1]) {
      const cx = x + s * (w / 2 + 0.2);
      // stepped cheek wall
      for (let k = 0; k < n; k += 2) b.box("clad", 0.4, r * (n - k) + 0.75, Math.min(2, n - k) * tread, Tr(cx, -rise - 0.6, z + tread * (k + Math.min(2, n - k) / 2)));
      if (lamps) { lampPost(cx, -rise, z + L - 0.2, 3.2); }
    }
    if (rails) for (const s of [-1, 1]) {
      const rx = x + s * (w / 2 - 0.1);
      const path = [[rx, 0.95, z - 0.2], [rx, 0.95 - rise, z + L]];
      b.add("rail", Geo.tube(path, 0.03, 6));
      for (let k = 0; k <= n; k += 3) b.add("rail", Geo.tube([[rx, -r * k, z + tread * k], [rx, -r * k + 0.95, z + tread * k]], 0.02, 5));
    }
    if (w > 9 && rails) { // a middle rail on a wide flight
      b.add("rail", Geo.tube([[x, 0.95, z - 0.2], [x, 0.95 - rise, z + L]], 0.03, 6));
    }
    return L;
  };
  const lampPost = (x, y, z, h = 4.5, twin = false) => {
    b.add("black", Geo.prism(0.09, 0.06, h, 8), Tr(x, y, z));
    b.add("black", Geo.prism(0.16, 0.12, 0.35, 8), Tr(x, y, z));
    const heads = twin ? [[-0.5, 0], [0.5, 0]] : [[0, 0]];
    for (const [dx, dz] of heads) {
      if (twin) b.box("black", 1.1, 0.05, 0.05, Tr(x, y + h - 0.05, z));
      b.add("lamp", Geo.lathe([[0.001, 0], [0.16, 0.05], [0.2, 0.3], [0.12, 0.45], [0.001, 0.5]], 10), Tr(x + dx, y + h, z + dz));
      b.add("black", Geo.prism(0.2, 0.05, 0.12, 10), Tr(x + dx, y + h + 0.48, z + dz));
    }
  };
  const bench = (x, y, z, rot) => b.with([Tr(x, y, z), RY(rot)], () => {
    for (const s of [-0.75, 0.75]) b.box("iron", 0.06, 0.42, 0.5, Tr(s, 0, 0));
    for (let k = 0; k < 3; k++) b.box("teak", 1.8, 0.04, 0.13, Tr(0, 0.42, -0.18 + k * 0.16));
    for (let k = 0; k < 2; k++) b.box("teak", 1.8, 0.11, 0.035, Tr(0, 0.55 + k * 0.16, -0.26), RX(-0.2));
  });
  const planter = (x, y, z, w = 1.2, d = 1.2) => {
    b.box("trim", w, 0.6, d, Tr(x, y, z)); b.box("soil", w - 0.12, 0.02, d - 0.12, Tr(x, y + 0.58, z));
    const n = Math.max(1, Math.round(w * d * 2));
    for (let k = 0; k < n; k++) {
      const sx = (R() - 0.5) * (w - 0.4), sz = (R() - 0.5) * (d - 0.4), s = 0.28 + R() * 0.2;
      b.add(R() < 0.5 ? "shrub" : "shrub2", Geo.lathe([[0.001, 0], [s, s * 0.4], [s * 0.85, s * 1.1], [0.001, s * 1.5]], 7), Tr(x + sx, y + 0.58, z + sz));
    }
    if (R() < 0.5) b.add("flowers", Geo.lathe([[0.001, 0], [0.2, 0.1], [0.001, 0.25]], 6), Tr(x, y + 0.9, z));
  };
  const bollard = (x, y, z) => { b.add("black", Geo.prism(0.1, 0.09, 0.9, 8), Tr(x, y, z)); b.add("kerbY", Geo.prism(0.101, 0.101, 0.08, 8), Tr(x, y + 0.7, z)); };
  const shrubRow = (x0, z0, x1, z1, y) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.9));
    for (let k = 0; k <= n; k++) {
      const t = k / n, s = 0.45 + R() * 0.15;
      b.add(k % 2 ? "shrub" : "shrub2", Geo.lathe([[0.001, 0], [s, s * 0.5], [s * 0.9, s * 1.1], [0.001, s * 1.4]], 7), Tr(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t));
    }
  };

  // ------------------------------------------------------------ one window bay piece, face frame (+z out)
  const windowAt = (x, y, w, h, { arched = false, lit = null, hood = null } = {}) => {
    const key = (lit ?? R() < 0.55) ? "winLit" : "winDark";
    if (arched) {
      const outline = pointedArch(w, h - w / 2, w / 2);
      const pts = []; for (let s = 0; s <= SAMP; s++) pts.push(outline(s / SAMP));
      b.add(key, Geo.slab(pts, 0.02, { back: false, sides: false }), Tr(x, y, 0.03));
      // voussoir ring and keystone
      const segs = hi ? 9 : 5, rad = w / 2 + 0.12, spring = y + h - w / 2;
      for (let k = 0; k <= segs; k++) { const t = (k / segs) * PI; b.box("trim", 0.18, 0.22, 0.1, Tr(x - Math.cos(t) * rad, spring + Math.sin(t) * rad - 0.11, 0.05), RZ(t - PI / 2)); }
      b.box("trim", 0.28, 0.42, 0.14, Tr(x, spring + rad - 0.15, 0.06));
      b.box("frame", 0.06, h - w / 2, 0.06, Tr(x, y, 0.06));
      b.box("frame", w, 0.05, 0.06, Tr(x, y + h - w / 2, 0.06));
    } else {
      b.add(key, winGeo(w, h), Tr(x, y, 0.03));
      b.add("frame", Geo.frame(w + 0.1, h + 0.08, 0.08, w - 0.02, h), Tr(x, y, 0.05));
      for (let k = 1; k < 3; k++) b.box("frame", 0.05, h, 0.05, Tr(x - w / 2 + (w * k) / 3, y, 0.08)); // mullions
      b.box("clad", w + 0.5, 0.02, 0.35, Tr(x, y - 0.04, -0.15)); // reveal floor reads as depth
      for (const s of [-1, 1]) b.box("clad", 0.12, h, 0.3, Tr(x + s * (w / 2 + 0.06), y, 0.0));
      b.box("frame", w, 0.04, 0.05, Tr(x, y + h * 0.72, 0.08)); // transom
      // stone surround
      b.box("trim", w + 0.36, 0.12, 0.2, Tr(x, y - 0.14, 0.08)); // sill
      b.box("trim", w + 0.3, 0.16, 0.14, Tr(x, y + h + 0.02, 0.06)); // lintel
      if (hood === "tri") {
        const hw = w / 2 + 0.3;
        b.with([Tr(x, y + h + 0.18, 0.08)], () => {
          b.box("trim", Math.hypot(hw, 0.45) + 0.05, 0.1, 0.22, Tr(-hw / 2, 0.2, 0), RZ(Math.atan2(0.45, hw)));
          b.box("trim", Math.hypot(hw, 0.45) + 0.05, 0.1, 0.22, Tr(hw / 2, 0.2, 0), RZ(-Math.atan2(0.45, hw)));
        });
      } else if (hood === "flat") {
        b.box("trim", w + 0.6, 0.12, 0.3, Tr(x, y + h + 0.2, 0.1));
        for (const s of [-1, 1]) b.box("trim", 0.14, 0.32, 0.22, Tr(x + s * (w / 2 + 0.2), y + h - 0.1, 0.08));
      }
    }
  };

  // dentilled cornice along a face, at height y, length L (face frame)
  const cornice = (L, y, depth = 0.6, big = true) => {
    b.box("trim", L + depth * 2, 0.18, depth * 0.5, Tr(0, y, depth * 0.25));
    b.box("trim", L + depth * 2, 0.22, depth * 0.8, Tr(0, y + 0.18, depth * 0.4));
    b.box("trim", L + depth * 2.2, 0.16, depth, Tr(0, y + 0.4, depth * 0.5));
    if (big && hi) { const n = Math.floor(L / 0.45); for (let k = 0; k < n; k++) b.box("trim", 0.16, 0.14, 0.2, Tr(-L / 2 + (k + 0.5) * (L / n), y + 0.04, depth * 0.5 + 0.02)); }
  };
  const stringCourse = (L, y, d = 0.18) => { b.box("trim", L + 0.2, 0.22, d, Tr(0, y, d / 2)); b.box("trim", L + 0.3, 0.06, d + 0.06, Tr(0, y + 0.22, (d + 0.06) / 2)); };
  const pilaster = (x, y0, y1, w = 0.9, d = 0.35) => {
    b.box("clad", w, y1 - y0, d, Tr(x, y0, d / 2));
    b.box("trim", w + 0.2, 0.45, d + 0.1, Tr(x, y0, (d + 0.1) / 2)); // base
    b.box("trim", w + 0.3, 0.2, d + 0.18, Tr(x, y1 - 0.6, (d + 0.18) / 2)); // capital bands
    b.box("trim", w + 0.5, 0.35, d + 0.28, Tr(x, y1 - 0.35, (d + 0.28) / 2));
    if (hi) for (let k = -1; k <= 1; k++) b.box("cladDark", 0.08, y1 - y0 - 1.2, 0.04, Tr(x + k * w * 0.28, y0 + 0.55, d + 0.01)); // flutes
  };

  // free-standing round column of the giant order, standing proud of the wall (face frame)
  const giantColumn = (x, y0, y1, zOut = 1.3) => {
    const h = y1 - y0, r = 0.42;
    b.box("trim", 1.15, 0.5, 1.15, Tr(x, y0, zOut)); // plinth block
    b.add("trim", Geo.lathe([[r + 0.14, 0], [r + 0.14, 0.12], [r + 0.06, 0.22], [r + 0.08, 0.3], [r, 0.38], [r, h * 0.33], [r * 0.9, h - 0.95], [r * 0.9 + 0.05, h - 0.85], [r * 0.9, h - 0.8], [r + 0.12, h - 0.45], [r + 0.2, h - 0.5 + 0.05]], hi ? 20 : 10, { capEnd: true }), Tr(x, y0 + 0.5, zOut));
    b.box("trim", 1.2, 0.35, 1.2, Tr(x, y1 - 0.02, zOut)); // abacus
    if (hi) for (const s of [-1, 1]) b.add("trim", Geo.lathe([[0.001, -0.05], [0.16, 0], [0.16, 0.1], [0.001, 0.15]], 10), Tr(x + s * 0.5, y1 - 0.15, zOut + 0.52), RX(PI / 2)); // volutes
    b.box("clad", 0.7, h + 0.2, zOut, Tr(x, y0 + 0.3, zOut / 2)); // respond on the wall behind
  };

  // ------------------------------------------------------------ one facade of a tower, in its face frame
  // L: length; floors; role: "front" | "back" | "side"; spec: tower spec
  const facade = (L, top, nFl, role, spec) => {
    const nb = Math.max(3, Math.round(L / BAY)), bw = L / nb;
    const yTop = GF + nFl * FH;
    const wings = spec.pediments && role === "front" ? [[-L / 2, -L / 2 + bw * 5], [L / 2 - bw * 5, L / 2]] : [];
    const centre = role === "front" ? [-bw * 1.5, bw * 1.5] : role === "back" ? [-bw * 1, bw * 1] : null;
    // ground storey: rusticated bands
    for (let y = 0.6; y < GF - 0.3; y += 0.62) b.box("cladDark", L, 0.05, 0.05, Tr(0, y, 0.02));
    b.box("cladDark", L + 0.3, 0.6, 0.12, Tr(0, 0, 0.06)); // skirting
    stringCourse(L, GF - 0.1, 0.25);
    // first floor band with balustrade on front and back
    const yBal = GF + FH;
    stringCourse(L, yBal - 0.1, 0.5);
    if (role !== "side") b.with([Tr(-L / 2 + 0.2, yBal + 0.14, 0.42)], () => balustrade(b, "trim", L - 0.4, 0.85, { hi, spacing: hi ? 0.42 : 0.6 }));
    cornice(L, yTop - 0.1, 0.7, true);
    // parapet
    b.box("clad", L + 1.2, 1.2, 0.35, Tr(0, yTop + 0.45, 0.35));
    b.box("trim", L + 1.3, 0.12, 0.45, Tr(0, yTop + 1.65, 0.33));
    for (let k = 0; k <= nb; k += 2) b.box("trim", 0.5, 1.3, 0.5, Tr(-L / 2 + k * bw, yTop + 0.45, 0.4)); // parapet piers
    // bays
    for (let i = 0; i < nb; i++) {
      const x = -L / 2 + bw * (i + 0.5);
      const inCentre = centre && x > centre[0] && x < centre[1];
      const inWing = wings.some(([a, c]) => x > a && x < c);
      if (inCentre && role === "front" && !spec.curved) continue; // the arched entrance bay is built separately
      if (inCentre && spec.curved && role === "front") continue;
      // ground floor: arched windows (doors in the centre of the back face)
      if (inCentre && role === "back") {
        b.add("curtain", winGeo(bw - 0.8, GF - 1.2), Tr(x, 0.05, 0.03));
        b.add("frame", Geo.frame(bw - 0.6, GF - 1.1, 0.12, bw - 0.8, GF - 1.2), Tr(x, 0.05, 0.05));
        b.box("trim", bw - 0.2, 0.35, 1.6, Tr(x, GF - 1.15, 0.8)); // canopy
      } else windowAt(x, 0.9, Math.min(1.9, bw - 1.2), GF - 1.9, { arched: true });
      // first floor: wide windows
      windowAt(x, GF + 0.7, bw - 1.1, 1.8, { lit: null });
      // typical floors
      for (let f = 2; f <= nFl; f++) {
        const y = GF + (f - 1) * FH + 0.85;
        const last = f === nFl;
        windowAt(x, y, Math.min(2.1, bw - 1.3), last ? 2.4 : 2.15, { arched: last && role !== "side" || (last && spec.name === "B2"), hood: !last && f === 2 ? (i % 2 ? "tri" : "flat") : null });
        if (hi && !last) b.box("trim", Math.min(1.7, bw - 1.6) + 0.5, 0.16, 0.14, Tr(x, y - 0.62, 0.07)); // apron panel
      }
      // vertical lesenes between bays (not in wings where giant pilasters stand)
      if (!inWing && i > 0) b.box("clad", 0.5, yTop - GF - 0.2, 0.14, Tr(-L / 2 + bw * i, GF + 0.15, 0.07));
    }
    // corner quoins
    for (const s of [-1, 1]) for (let y = 0; y < yTop - 0.4; y += 0.9) b.box("trim", 1.1 - (Math.round(y / 0.9) % 2) * 0.35, 0.78, 0.12, Tr(s * (L / 2 - 0.45), y, 0.06));
    // wings: projecting frontispieces with giant pilasters and pediments
    for (const [a, c] of wings) {
      const ww = c - a, mx = (a + c) / 2;
      b.box("clad", ww, yTop - GF - 0.1, 0.6, Tr(mx, GF + 0.1, -0.1)); // the projection (behind the window plane it reads as a deeper reveal)
      for (let k = 0; k <= 5; k++) giantColumn(a + 0.6 + ((ww - 1.2) * k) / 5, yBal + 1.0, yTop - 0.15, 1.35);
      // entablature band over the wing
      b.box("trim", ww + 0.8, 0.9, 0.9, Tr(mx, yTop - 0.15, 0.45));
      // pediment: tympanum, raking cornices, cartouche
      const pw = ww + 0.8, ph = pw * 0.2;
      b.with([Tr(mx, yTop + 0.75, 0.9)], () => {
        b.add("clad", Geo.slab([[-pw / 2 + 0.3, 0], [pw / 2 - 0.3, 0], [0, ph - 0.25]], 0.9));
        const ang = Math.atan2(ph, pw / 2), len = Math.hypot(pw / 2, ph) + 0.3;
        for (const s of [-1, 1]) {
          b.box("trim", len, 0.3, 1.2, Tr(s * pw / 4, ph / 2 - 0.15, -0.5), RZ(-s * ang));
          b.box("trim", len, 0.12, 1.35, Tr(s * pw / 4, ph / 2 + 0.12, -0.52), RZ(-s * ang));
        }
        b.box("trim", pw + 0.3, 0.3, 1.3, Tr(0, -0.05, -0.55));
        // cartouche with garlands
        b.add("trim", Geo.lathe([[0.001, 0], [1.3, 0.05], [1.35, 0.25], [1.0, 0.3], [0.001, 0.35]], hi ? 24 : 12), Tr(0, ph * 0.42, 0.02), RX(PI / 2));
        for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const t = k / 5; b.box("trim", 0.45, 0.3, 0.2, Tr(s * (1.5 + t * pw * 0.25), ph * 0.38 - Math.sin(t * PI) * 0.45 * 0 + t * 0.1, 0.05)); }
        for (const s of [-1, 0, 1]) b.add("trim", Geo.lathe([[0.001, 0], [0.22, 0.1], [0.28, 0.45], [0.12, 0.7], [0.18, 0.85], [0.001, 1.1]], 10), Tr(s * (pw / 2 - 0.2) * (s ? 1 : 0), s ? 0.1 : ph + 0.05, -0.45)); // acroteria urns
      });
    }
    return { nb, bw, yTop };
  };

  // ------------------------------------------------------------ rooftop kit (roof frame: y=0 at roof deck)
  const rooftop = (W, D, spec) => {
    const rr = rng(spec.name.charCodeAt(1) * 31);
    // lift machine rooms and stair heads
    for (const [x, z, w, d] of [[-W * 0.22, -D * 0.1, 8, 6], [W * 0.22, -D * 0.1, 8, 6], [0, D * 0.3, 6, 5]]) {
      b.box("clad", w, 3.6, d, Tr(x, 0, z)); b.box("trim", w + 0.4, 0.25, d + 0.4, Tr(x, 3.6, z));
      b.box("teak", 1.0, 2.1, 0.08, Tr(x, 0, z + d / 2 + 0.02));
      for (const s of [-1, 1]) b.box("winDark", 1.0, 0.6, 0.04, Tr(x + s * (w / 2 - 1.2), 2.4, z + d / 2 + 0.02));
    }
    // black overhead water tanks on steel stands
    for (let k = 0; k < 6; k++) {
      const x = -W * 0.35 + (k % 3) * 3.2, z = D * 0.32 + Math.floor(k / 3) * 3.3;
      b.box("metal", 2.6, 0.9, 2.6, Tr(x, 0, z));
      b.add("tank", Geo.lathe([[0.001, 0], [1.1, 0.02], [1.15, 0.3], [1.15, 1.6], [1.0, 1.9], [0.35, 2.05], [0.35, 2.2], [0.001, 2.2]], hi ? 16 : 10), Tr(x, 0.9, z));
      if (hi) for (let r = 0; r < 4; r++) b.add("tank", Geo.prism(1.18, 1.18, 0.06, 16), Tr(x, 1.3 + r * 0.35, z));
    }
    // AC condensers in rows, with fans
    for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) {
      const x = W * 0.05 + k * 1.6, z = D * 0.15 + r * 2.2;
      b.box("paintW", 1.3, 1.1, 0.8, Tr(x, 0.2, z)); b.box("metal", 1.3, 0.2, 0.8, Tr(x, 0, z));
      b.add("black", Geo.prism(0.42, 0.42, 0.03, 12), Tr(x - 0.2, 1.31, z));
    }
    // solar panels on tilted racks
    for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) {
      const x = -W * 0.38 + k * 2.2, z = -D * 0.38 + r * 2.6;
      b.box("metal", 0.08, 0.9, 0.08, Tr(x - 0.9, 0, z + 0.5)); b.box("metal", 0.08, 0.9, 0.08, Tr(x + 0.9, 0, z + 0.5));
      b.box("solar", 2.0, 0.05, 1.6, Tr(x, 0.6, z), RX(0.3));
    }
    // DG exhaust stacks, a dish, a mast with an aviation light
    for (let k = 0; k < 3; k++) b.add("metal", Geo.prism(0.25, 0.25, 4 + k * 0.5, 10), Tr(W * 0.38, 0, -D * 0.3 + k * 1.2));
    b.with([Tr(W * 0.3, 0, D * 0.38)], () => { b.add("metal", Geo.prism(0.08, 0.08, 1.4, 8)); b.add("paintW", Geo.lathe([[0.001, 0], [0.9, 0.25], [0.95, 0.3]], 16), Tr(0, 1.4, 0), RX(0.9)); });
    b.add("metal", Geo.prism(0.1, 0.04, 9, 6), Tr(-W * 0.22, 3.85, -D * 0.1));
    b.add("bulb", Geo.lathe([[0.001, 0], [0.15, 0.1], [0.001, 0.25]], 8), Tr(-W * 0.22, 12.85, -D * 0.1));
    void rr;
  };

  // ------------------------------------------------------------ dome on drum (B2), roof frame
  const dome = (x, z) => b.with([Tr(x, 0, z)], () => {
    const Rd = 7.2;
    b.box("clad", 18, 2.4, 18); b.box("trim", 18.6, 0.35, 18.6, Tr(0, 2.4, 0));
    b.add("clad", Geo.prism(Rd + 0.6, Rd + 0.6, 1.2, 40), Tr(0, 2.75, 0));
    b.add("clad", Geo.prism(Rd, Rd, 5.2, 40), Tr(0, 3.9, 0));
    const nc = hi ? 20 : 12;
    for (let k = 0; k < nc; k++) {
      const a = (k / nc) * 2 * PI, cx = Math.cos(a) * (Rd + 0.35), cz = -Math.sin(a) * (Rd + 0.35);
      b.add("trim", Geo.lathe([[0.3, 0], [0.3, 0.25], [0.24, 0.35], [0.22, 4.3], [0.32, 4.6], [0.34, 4.8]], 10), Tr(cx, 3.95, cz));
      const wa = a + PI / nc, wx = Math.cos(wa) * (Rd + 0.02), wz = -Math.sin(wa) * (Rd + 0.02);
      b.with([Tr(wx, 4.9, wz), RY(wa + PI / 2)], () => { const o = pointedArch(1.1, 2.2, 0.55); const pts = []; for (let s = 0; s <= 12; s++) pts.push(o(s / 12)); b.add("winLit", Geo.slab(pts, 0.02, { back: false, sides: false })); });
    }
    b.add("trim", Geo.prism(Rd + 0.9, Rd + 0.9, 0.5, 40), Tr(0, 8.9, 0));
    const prof = []; for (let k = 0; k <= 12; k++) { const t = (k / 12) * (PI / 2); prof.push([Math.cos(t) * (Rd + 0.2), Math.sin(t) * Rd * 0.92]); }
    prof[prof.length - 1][0] = 1.2;
    b.add("clad", Geo.lathe(prof, hi ? 48 : 24, { capEnd: true }), Tr(0, 9.4, 0));
    if (hi) for (let k = 0; k < 16; k++) { // ribs
      const a = (k / 16) * 2 * PI, pts = [];
      for (let j = 0; j <= 10; j++) { const t = (j / 10) * (PI / 2) * 0.93, r = Math.cos(t) * (Rd + 0.32); pts.push([Math.cos(a) * r, 9.4 + Math.sin(t) * Rd * 0.92 + 0.05, -Math.sin(a) * r]); }
      b.add("trim", Geo.tube(pts, 0.14, 5));
    }
    // lantern
    const ly = 9.4 + Rd * 0.92 - 0.3;
    b.add("trim", Geo.prism(1.5, 1.5, 0.35, 16), Tr(0, ly, 0));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI; b.add("trim", Geo.prism(0.12, 0.12, 2.0, 8), Tr(Math.cos(a) * 1.2, ly + 0.35, -Math.sin(a) * 1.2)); }
    b.add("winLit", Geo.prism(1.0, 1.0, 2.0, 16), Tr(0, ly + 0.35, 0));
    b.add("clad", Geo.lathe([[1.55, 0], [1.4, 0.3], [0.9, 0.9], [0.3, 1.3], [0.001, 1.4]], 16), Tr(0, ly + 2.35, 0));
    b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.18, 0.1], [0.22, 0.35], [0.08, 0.6], [0.05, 1.6], [0.001, 1.9]], 10), Tr(0, ly + 3.7, 0));
  });

  // ------------------------------------------------------------ one tower
  const towers = [];
  const buildTower = (spec) => {
    const fr = frameOf(spec.poly);
    const { cx, cz, th } = fr;
    const W = fr.W, D = fr.D;
    const toW = (lx, lz) => [cx + lx * Math.cos(th) + lz * Math.sin(th), cz - lx * Math.sin(th) + lz * Math.cos(th)];
    // floor level: 0.9 m above the highest ground under the footprint
    let gmax = -Infinity, gmin = Infinity;
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const [x, z] = toW(-W / 2 + (W * i) / 8, -D / 2 + (D * j) / 8); const h = gh(x, z); gmax = Math.max(gmax, h); gmin = Math.min(gmin, h); }
    const fy = gmax + 0.9;
    const gl = (lx, lz) => { const [x, z] = toW(lx, lz); return gh(x, z) - fy; };
    const nFl = spec.floors, yTop = GF + nFl * FH;
    towers.push({ spec, fr, fy, toW, yTop, W, D });
    b.with([Tr(cx, fy, cz), RY(th)], () => {
      // podium of rusticated dark stone reaching below the lowest ground
      const pd = gmin - fy - 1.5;
      b.box("cladDark", W + 0.9, -pd, D + 0.9, Tr(0, pd, 0));
      b.box("trim", W + 1.2, 0.2, D + 1.2, Tr(0, -0.2, 0));
      if (hi) for (let y = pd + 1.5; y < -0.3; y += 0.55) { b.box("basalt", W + 0.95, 0.06, 0.03, Tr(0, y, D / 2 + 0.45)); b.box("basalt", W + 0.95, 0.06, 0.03, Tr(0, y, -D / 2 - 0.45)); }
      // the body
      b.box("clad", W, yTop, D);
      b.box("deck", W - 0.5, 0.05, D - 0.5, Tr(0, yTop, 0));
      // facades: front (+z), back (-z), sides
      const faces = [
        { role: "front", L: W, m: [Tr(0, 0, D / 2)] },
        { role: "back", L: W, m: [Tr(0, 0, -D / 2), RY(PI)] },
        { role: "side", L: D, m: [Tr(W / 2, 0, 0), RY(PI / 2)] },
        { role: "side", L: D, m: [Tr(-W / 2, 0, 0), RY(-PI / 2)] },
      ];
      for (const f of faces) b.with(f.m, () => facade(f.L, yTop, nFl, f.role, spec));
      // the entrance bay on the front
      b.with([Tr(0, 0, D / 2)], () => {
        const bw = W / Math.max(3, Math.round(W / BAY));
        if (spec.tower) {
          // entrance at the foot of the round tower: glazed doors, a deep canopy on columns, the building name
          const Rt = 5.6;
          b.add("curtain", winGeo(3.6, 3.6), Tr(0, 0.05, 0.6 + Rt + 0.03));
          b.add("frame", Geo.frame(3.9, 3.8, 0.12, 3.6, 3.6), Tr(0, 0.05, 0.6 + Rt + 0.06));
          b.box("trim", 7.5, 0.45, 4.2, Tr(0, 4.3, 0.6 + Rt + 1.9));
          for (const s of [-1, 1]) b.add("trim", Geo.lathe([[0.3, 0], [0.3, 0.25], [0.22, 0.4], [0.2, 3.6], [0.3, 3.85], [0.36, 4.0]], 12), Tr(s * 3.2, 0.3, 0.6 + Rt + 3.6));
          b.with([Tr(-3.7, 4.75, 0.6 + Rt + 3.9)], () => balustrade(b, "trim", 7.4, 0.8, { hi }));
          b.add(letters("s" + spec.name, spec.name.split("").join(" ")), Geo.panel(3.2, 0.8), Tr(0, 4.35, 0.6 + Rt + 4.02));
          b.add(sign("sCer" + spec.name, "CEREBRUM IT PARK", { w: 1024, h: 128, bg: null, fg: "#b8923a", font: "bold 88px Georgia, serif" }), Geo.panel(6, 0.75), Tr(0, GF + 0.3, 0.6 + Rt + 0.05));
        } else if (!spec.curved) {
          // B2: two-storey round arch, glazed, flanked by rusticated piers, with a keystone and a tall arched window bay above
          const aw = bw * 2.2, ah = GF + FH - 0.6, spring = ah - aw / 2;
          const panel = Geo.openingPanel(bw * 3, GF + FH + 0.3, 1.4, pointedArch(aw, spring, aw / 2), SAMP * 2);
          b.add("clad", panel, Tr(0, 0, 0.7));
          const o = pointedArch(aw, spring, aw / 2), pts = []; for (let s = 0; s <= SAMP * 2; s++) pts.push(o(s / (SAMP * 2)));
          b.add("curtain", Geo.slab(pts, 0.02, { back: false, sides: false }), Tr(0, 0, 0.05));
          for (let k = 1; k < 5; k++) b.box("frame", 0.08, spring + Math.sqrt(Math.max(0, (aw / 2) ** 2 - (aw / 2 - (aw * k) / 5) ** 2)), 0.08, Tr(-aw / 2 + (aw * k) / 5, 0, 0.08));
          for (let k = 1; k < 4; k++) b.box("frame", aw, 0.08, 0.08, Tr(0, (spring * k) / 3, 0.08));
          const segs = hi ? 17 : 9, rad = aw / 2 + 0.35;
          for (let k = 0; k <= segs; k++) { const t = (k / segs) * PI; b.box("trim", 0.42, 0.7, 0.3, Tr(-Math.cos(t) * rad, spring + Math.sin(t) * rad - 0.35, 1.45), RZ(t - PI / 2)); }
          b.box("trim", 0.7, 1.2, 0.45, Tr(0, spring + rad - 0.5, 1.5));
          for (const s of [-1, 1]) { b.box("cladDark", 1.2, spring, 0.5, Tr(s * (aw / 2 + 0.6), 0, 1.5)); b.box("trim", 1.5, 0.35, 0.7, Tr(s * (aw / 2 + 0.6), spring - 0.35, 1.5)); }
          // glazed bay above, under the dome
          for (let f = 2; f <= nFl; f++) {
            const y = GF + (f - 1) * FH + 0.7;
            if (f === nFl) windowAt(0, y, bw * 1.6, 2.6, { arched: true, lit: true });
            else { b.add("curtain", winGeo(bw * 2.2, 2.4), Tr(0, y, 0.6)); b.add("frame", Geo.frame(bw * 2.3, 2.5, 0.1, bw * 2.2, 2.4), Tr(0, y, 0.62)); for (let k = 1; k < 5; k++) b.box("frame", 0.06, 2.4, 0.06, Tr(-bw * 1.1 + (bw * 2.2 * k) / 5, y, 0.66)); }
          }
          for (const s of [-1, 1]) pilaster(s * bw * 1.5, GF + FH + 0.3, yTop - 0.15, 0.9, 0.6);
          b.box("clad", bw * 3, yTop - GF - FH, 0.55, Tr(0, GF + FH + 0.3, 0));
          b.box("trim", bw * 3.4, 0.6, 1.4, Tr(0, GF + FH - 0.3, 0.7)); // balcony slab over the arch
          b.with([Tr(-bw * 1.6, GF + FH + 0.3, 1.3)], () => balustrade(b, "trim", bw * 3.2, 0.9, { hi }));
          // "B2" and the park name over the arch
          b.add(letters("sB2", "B 2"), Geo.panel(4.2, 1.05), Tr(0, spring + rad + 0.2, 1.75));
        } else {
          // B1 / B3: a curved glass entrance bay (as in the B1 plan), three storeys, with a canopy
          const r = bw * 1.6, segs = hi ? 18 : 9, hh = GF + FH * 2;
          const ring = (rad, y0, y1, key, thick = false) => {
            for (let k = 0; k < segs; k++) {
              const a0 = (k / segs) * PI, a1 = ((k + 1) / segs) * PI, am = (a0 + a1) / 2;
              const x = -Math.cos(am) * rad, z = Math.sin(am) * rad * 0.55;
              const len = 2 * rad * Math.sin((a1 - a0) / 2) * 1.02;
              const ang = Math.atan2(Math.sin(a1) * 0.55 - Math.sin(a0) * 0.55, -Math.cos(a1) + Math.cos(a0));
              b.box(key, len, y1 - y0, thick ? 0.5 : 0.04, Tr(x, y0, z), RY(-ang));
            }
          };
          ring(r, 0, hh, "curtain");
          for (let k = 0; k <= 6; k++) ring(r + 0.04, (hh * k) / 6 - 0.05, (hh * k) / 6 + 0.05, "frame");
          for (let k = 0; k <= segs; k += 2) { const a = (k / segs) * PI; b.box("frame", 0.08, hh, 0.08, Tr(-Math.cos(a) * (r + 0.05), 0, Math.sin(a) * (r + 0.05) * 0.55)); }
          ring(r + 0.3, hh, hh + 0.6, "trim", true);
          b.add("clad", Geo.slab((() => { const p = []; for (let k = 0; k <= segs; k++) { const a = (k / segs) * PI; p.push([-Math.cos(a) * (r + 0.6), Math.sin(a) * (r + 0.6) * 0.55]); } return p; })(), 0.5), Tr(0, hh + 0.6, 0), RX(PI / 2));
          // canopy on two columns
          b.box("trim", bw * 3.2, 0.45, 5.0, Tr(0, 4.1, r * 0.55 + 2.2));
          for (const s of [-1, 1]) b.add("trim", Geo.lathe([[0.35, 0], [0.35, 0.3], [0.26, 0.45], [0.24, 3.4], [0.34, 3.65], [0.4, 3.8]], 12), Tr(s * bw * 1.3, 0.3, r * 0.55 + 4.2));
          b.add(letters("s" + spec.name, spec.name.split("").join(" ")), Geo.panel(3.6, 0.9), Tr(0, 4.2, r * 0.55 + 4.71));
          b.add(sign("sCer" + spec.name, "CEREBRUM IT PARK", { w: 1024, h: 128, bg: null, fg: "#c9a44c", font: "bold 88px Georgia, serif" }), Geo.panel(bw * 3, 0.38), Tr(0, hh + 0.66, r * 0.55 + 0.62));
        }
      });
      // a terrace along the back (lawn side) at floor level, with a balustrade and steps down to the lawn
      b.with([Tr(0, 0, -D / 2), RY(PI)], () => {
        const TD = 4.5;
        b.box("marbleFloor", W - 2, 0.02, TD, Tr(0, 0, TD / 2));
        const lo = Math.min(gl(-W / 2, -D / 2 - TD), gl(W / 2, -D / 2 - TD), gl(0, -D / 2 - TD)) - 1.0;
        b.box("cladDark", W - 1.6, -lo, 0.5, Tr(0, lo, TD)); // retaining wall
        for (const s of [-1, 1]) b.box("cladDark", 0.5, -lo, TD, Tr(s * (W / 2 - 0.8), lo, TD / 2));
        const sw = 6;
        b.with([Tr(-W / 2 + 0.8, 0, TD)], () => balustrade(b, "trim", W / 2 - 0.8 - sw / 2, 0.9, { hi, spacing: 0.5 }));
        b.with([Tr(sw / 2, 0, TD)], () => balustrade(b, "trim", W / 2 - 0.8 - sw / 2, 0.9, { hi, spacing: 0.5 }));
        const rise = -gl(0, -D / 2 - TD - 2.5);
        stepRun("trim", 0, TD, sw, rise, { lamps: true });
        for (let k = -2; k <= 2; k++) if (k) planter(k * W * 0.2, 0, TD - 0.9, 1.4, 1.0);
        for (let k = -3; k <= 3; k += 2) bench(k * W * 0.11, 0, 1.2, PI);
      });
      // front steps up to the entrance, lamp posts, ramp with rails
      b.with([Tr(0, 0, D / 2)], () => {
        const bw = W / Math.max(3, Math.round(W / BAY));
        const z0 = spec.tower ? 0.6 + 5.6 + 4.2 : spec.curved ? bw * 1.6 * 0.55 + 4.7 : 1.9;
        b.box("marbleFloor", bw * 4, 0.03, z0, Tr(0, -0.02, z0 / 2));
        const rise = -gl(0, D / 2 + z0 + 1.5);
        const L = stepRun("trim", 0, z0, bw * 3.4, rise, { lamps: true });
        // a ramp with rails alongside (1:12)
        const rl = Math.max(0.1, rise) * 12, rx = bw * 3.4 / 2 + 2.6;
        if (rise > 0.15 && rise < 1.3) {
          b.with([Tr(rx, 0, z0)], () => {
            const sl = Math.atan2(rise, rl);
            b.box("trim", 1.8, 0.25, Math.hypot(rl, rise), Tr(0, -rise / 2 - 0.12, rl / 2), RX(sl));
            b.box("cladDark", 1.8, rise + 0.6, 0.6, Tr(0, -rise - 0.6, 0.3));
            for (const s of [-1, 1]) b.add("rail", Geo.tube([[s * 0.85, 0.95, 0], [s * 0.85, 0.95 - rise, rl]], 0.03, 6));
          });
        }
        for (const s of [-1, 1]) { bollard(s * (bw * 2), -rise, z0 + L + 1.2); bollard(s * (bw * 2.5), -rise, z0 + L + 1.2); }
        if (spec.name === "B2") {
          chhatriKiosk(b, { key: "clad", domeKey: "clad", goldKey: "goldSmooth", x: -bw * 3.6, y: 0, z: z0 - 0.8, size: 2.6, h: 3.2, hi });
          // flag mast with the tricolour
          b.add("metal", Geo.prism(0.1, 0.05, 12, 8), Tr(bw * 4.2, -rise, z0 + L + 3));
          const fl = document.createElement("canvas"); fl.width = 96; fl.height = 64; const g = fl.getContext("2d");
          g.fillStyle = "#ff9933"; g.fillRect(0, 0, 96, 22); g.fillStyle = "#ffffff"; g.fillRect(0, 21, 96, 22); g.fillStyle = "#138808"; g.fillRect(0, 42, 96, 22);
          g.strokeStyle = "#000080"; g.lineWidth = 2; g.beginPath(); g.arc(48, 32, 9, 0, 2 * PI); g.stroke();
          const ft = new T.CanvasTexture(fl); ft.colorSpace = T.SRGBColorSpace;
          reg("flag", std({ map: ft, roughness: 0.8, side: T.DoubleSide }));
          b.add("flag", Geo.panel(2.4, 1.6), Tr(bw * 4.2 + 1.2, -rise + 10.2, z0 + L + 3), RY(0.15));
        }
      });
      // round domed corner tower with a balcony (B1 and the DMart building)
      if (spec.tower) b.with([Tr(0, 0, D / 2 + 0.6)], () => {
        const Rt = 5.6, th2 = yTop + 2.5, segs = hi ? 40 : 20;
        b.add("clad", Geo.prism(Rt, Rt, th2, segs), Tr(0, 0, 0));
        for (let y = 0.6; y < GF - 0.3; y += 0.62) b.add("cladDark", Geo.prism(Rt + 0.03, Rt + 0.03, 0.05, segs), Tr(0, y, 0));
        for (const y of [GF - 0.1, GF + FH - 0.1, yTop - 0.1]) { b.add("trim", Geo.prism(Rt + 0.25, Rt + 0.25, 0.28, segs), Tr(0, y, 0)); b.add("trim", Geo.prism(Rt + 0.45, Rt + 0.45, 0.16, segs), Tr(0, y + 0.28, 0)); }
        // balcony ring at the second floor with balusters
        b.add("trim", Geo.prism(Rt + 1.3, Rt + 1.3, 0.3, segs), Tr(0, GF + FH, 0));
        const nbal = hi ? 90 : 36, bal = Geo.lathe([[0.06, 0], [0.045, 0.2], [0.08, 0.42], [0.04, 0.62], [0.05, 0.75]], 5);
        for (let k = 0; k < nbal; k++) { const a = (k / nbal) * 2 * PI; if (Math.sin(a) > 0.1) continue; b.add("trim", bal, Tr(Math.cos(a) * (Rt + 1.1), GF + FH + 0.3, -Math.sin(a) * (Rt + 1.1))); }
        b.add("trim", Geo.prism(Rt + 1.2, Rt + 1.2, 0.1, segs), Tr(0, GF + FH + 1.05, 0));
        // windows around the outer half, per floor (arched at ground and top)
        const nw = 7;
        for (let f = 0; f <= nFl; f++) for (let k = 0; k < nw; k++) {
          const a = PI + (k / (nw - 1)) * PI; // round the front half
          const y = f === 0 ? 0.9 : GF + (f - 1) * FH + 0.85;
          b.with([Tr(Math.cos(a) * Rt, 0, -Math.sin(a) * Rt), RY(a + PI / 2)], () => windowAt(0, y, 1.3, f === 0 ? GF - 1.9 : f === nFl ? 2.3 : 2.0, { arched: f === 0 || f === nFl }));
        }
        // drum, dome and finial
        b.add("trim", Geo.prism(Rt + 0.5, Rt + 0.5, 0.4, segs), Tr(0, th2, 0));
        b.add("clad", Geo.prism(Rt - 0.6, Rt - 0.6, 1.6, segs), Tr(0, th2 + 0.4, 0));
        const prof = []; for (let k = 0; k <= 12; k++) { const t = (k / 12) * (PI / 2); prof.push([Math.max(0.6, Math.cos(t) * (Rt - 0.4)), Math.sin(t) * (Rt - 0.6) * 0.95]); }
        b.add("clad", Geo.lathe(prof, segs, { capEnd: true }), Tr(0, th2 + 2.0, 0));
        b.add("trim", Geo.prism(Rt - 0.2, Rt - 0.2, 0.25, segs), Tr(0, th2 + 2.0, 0));
        b.add("trim", Geo.lathe([[0.9, 0], [0.9, 0.5], [0.5, 0.9], [0.55, 1.3], [0.2, 1.7], [0.001, 2.2]], 14), Tr(0, th2 + 2.0 + (Rt - 0.6) * 0.95 - 0.1, 0));
      });
      if (spec.dmart) b.with([Tr(0, 0, D / 2)], () => {
        // the store front: glazed, a green-and-yellow DMart fascia, a deep canopy
        b.add("curtain", winGeo(W * 0.26, GF - 1.2), Tr(W * 0.3, 0.05, 0.4));
        b.add(sign("sDMart", "DMart", { w: 1024, h: 256, bg: "#0b7a3b", fg: "#ffd21a", font: "bold 190px Arial, sans-serif", night: 1.2 }), Geo.panel(8, 2.0), Tr(W * 0.3, GF + 0.15, 0.8));
        b.box("trim", W * 0.3, 0.35, 3.0, Tr(W * 0.3, GF - 1.5, 1.5));
        for (let k = -3; k <= 3; k++) b.box("rail", 0.05, 1.0, 0.05, Tr(W * 0.3 + k * 2.2, 0, 3.2)); // trolley bay rails
      });
      // roof
      b.with([Tr(0, yTop + 0.05, 0)], () => { rooftop(W - 4, D - 4, spec); if (spec.dome) dome(0, D * 0.18); });
    });
  };
  for (const s of TOWERS) buildTower(s);

  // ------------------------------------------------------------ draped paving (grid following the ground)
  const drape = (key, poly, lift = 0.06, cell = 3) => {
    // poly: [[x,z],...] world; a grid of quads inside the polygon, each vertex on the ground
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const inside = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
    const g = { p: [], n: [], u: [], i: [] };
    const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const ax = x0 + i * cell, az = z0 + j * cell, bx = Math.min(x1, ax + cell), bz = Math.min(z1, az + cell);
      if (!inside((ax + bx) / 2, (az + bz) / 2)) continue;
      const k = g.p.length / 3;
      for (const [x, z] of [[ax, az], [ax, bz], [bx, bz], [bx, az]]) { g.p.push(x, gh(x, z) + lift, z); g.n.push(0, 1, 0); g.u.push(x / 2, z / 2); }
      g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    if (g.i.length) b.add(key, g);
  };

  // ------------------------------------------------------------ parked cars (a detailed low-poly sedan / SUV)
  const car = (x, z, rot, k) => {
    const y = gh(x, z), suv = k % 3 === 0, col = "car" + (k % carCols.length);
    b.with([Tr(x, y, z), RY(rot)], () => {
      const L = suv ? 4.5 : 4.3, Wc = 1.78, H = suv ? 0.95 : 0.75;
      b.box(col, Wc, H, L, Tr(0, 0.32, 0));
      b.box(col, Wc - 0.12, suv ? 0.75 : 0.6, L * (suv ? 0.62 : 0.5), Tr(0, 0.32 + H, suv ? -0.2 : -0.1));
      b.box("carGlass", Wc - 0.08, (suv ? 0.6 : 0.48), L * (suv ? 0.58 : 0.46), Tr(0, 0.36 + H, suv ? -0.2 : -0.1));
      b.box("carGlass", Wc - 0.3, 0.42, 0.05, Tr(0, 0.38 + H, (suv ? -0.2 : -0.1) + L * (suv ? 0.31 : 0.25) + 0.01));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add("tyre", Geo.prism(0.33, 0.33, 0.24, hi ? 12 : 8), Tr(sx * (Wc / 2 - 0.12), 0.33, sz * L * 0.33), RZ(PI / 2), Tr(0, -0.12, 0));
      for (const sx of [-1, 1]) { b.box("lamp", 0.35, 0.12, 0.04, Tr(sx * 0.6, 0.7, L / 2)); b.box("redPaint", 0.35, 0.12, 0.04, Tr(sx * 0.6, 0.75, -L / 2 - 0.01)); }
      b.box("black", Wc + 0.02, 0.18, 0.1, Tr(0, 0.3, L / 2)); b.box("black", Wc + 0.02, 0.18, 0.1, Tr(0, 0.3, -L / 2));
    });
  };
  const parkingRow = (ax, az, bx, bz, side, startK, fill = 0.75) => {
    // bays along the segment a->b, cars facing `side` (+1 / -1 normal)
    const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 2.6);
    const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * side, nz = ux * side;
    const rot = Math.atan2(nx, nz);
    for (let k = 0; k <= n; k++) {
      const x = ax + ux * k * 2.6, z = az + uz * k * 2.6;
      // painted bay lines
      const y = gh(x, z) + 0.07;
      b.with([Tr(x, y, z), RY(rot)], () => b.box("stripe", 0.1, 0.01, 5.0, Tr(-1.3, 0, 2.5)));
      if (k < n && R() < fill) car(x + ux * 1.3 + nx * 2.6, z + uz * 1.3 + nz * 2.6, rot + (R() < 0.5 ? 0 : PI), startK + k);
    }
  };

  // forecourts in front of each tower: paving, parking rows, lamps and planters
  for (const t of towers) {
    const { toW, W, D } = t;
    const bw = W / Math.max(3, Math.round(W / BAY));
    const z0 = D / 2 + (t.spec.tower ? 0.6 + 5.6 + 4.2 : t.spec.curved ? bw * 1.6 * 0.55 + 4.7 : 1.9);
    const fw = [[-W / 2 - 2, z0], [W / 2 + 2, z0], [W / 2 + 2, z0 + 9], [-W / 2 - 2, z0 + 9]].map(([a, c]) => toW(a, c));
    drape("paver", fw, 0.06, 3);
    // lamp posts and planters along the forecourt edge
    for (let k = -2; k <= 2; k++) {
      const [x, z] = toW(k * W * 0.22, z0 + 8.4); lampPost(x, gh(x, z), z, 5.5, true);
      if (k) { const [px, pz] = toW(k * W * 0.22 + W * 0.11, z0 + 8.0); planter(px, gh(px, pz), pz, 1.6, 1.0); }
    }
    // parking along both sides of each tower
    for (const s of [-1, 1]) {
      const [ax, az] = toW(s * (W / 2 + 3.5), D / 2 - 2), [bx, bz] = toW(s * (W / 2 + 3.5), -D / 2 + 2);
      parkingRow(ax, az, bx, bz, s > 0 ? -1 : 1, Math.floor(R() * 7), 0.7);
    }
    // planting strip along the back terrace
    const [sx0, sz0] = toW(-W / 2 + 1, -D / 2 - 6.2), [sx1, sz1] = toW(W / 2 - 1, -D / 2 - 6.2);
    shrubRow(sx0, sz0, sx1, sz1, (gh(sx0, sz0) + gh(sx1, sz1)) / 2 - 0.1);
  }

  // campus gates on the main road, guard cabins with boom barriers
  // Kumar Cerebrum gates (from Street View): tall polished black granite pylons with bronze lanterns, ornate black
  // iron double gates with gilt spear tips and big gold rosette medallions, iron railings on a low red stone wall
  // with pink bougainvillea behind, a small gabled guard cabin and an EXIT board. Fences run along the road front.
  reg("granite", std({ color: 0x1c1a19, roughness: 0.22, metalness: 0.1 }));
  reg("redStone", std({ color: 0x8a4a3a, roughness: 0.85 }));
  reg("bougain", std({ color: 0xd9327a, roughness: 0.8 }));
  const pylon = (x, z, h = 4.2) => {
    b.box("granite", 1.5, 0.6, 1.5, Tr(x, -0.4, z)); b.box("granite", 1.2, h, 1.2, Tr(x, 0.2, z));
    b.box("granite", 1.45, 0.25, 1.45, Tr(x, h + 0.2, z)); b.add("granite", hipRoofGeo(1.5, 1.5, 0.45), Tr(x, h + 0.45, z));
    b.box("goldSmooth", 1.22, 0.04, 1.22, Tr(x, h - 0.2, z));
    // lantern
    b.add("black", Geo.prism(0.08, 0.08, 0.5, 8), Tr(x, h + 0.85, z));
    b.add("lamp", Geo.lathe([[0.15, 0], [0.32, 0.5], [0.34, 0.75], [0.001, 0.76]], 6), Tr(x, h + 1.3, z));
    b.add("black", Geo.lathe([[0.4, 0], [0.2, 0.3], [0.04, 0.45], [0.001, 0.55]], 6), Tr(x, h + 2.05, z));
  };
  const railing = (len, { tips = true, wall = true } = {}) => { // along +x from 0, in the current frame
    if (wall) { b.box("redStone", len, 0.55, 0.4, Tr(len / 2, -0.3, 0)); b.box("granite", len, 0.06, 0.45, Tr(len / 2, 0.25, 0)); }
    const n = Math.floor(len / 0.16);
    for (let k = 0; k < n; k++) { b.box("iron", 0.025, 1.25, 0.025, Tr((k + 0.5) * (len / n), 0.3, 0)); if (tips && hi && k % 2 === 0) b.add("goldSmooth", Geo.prism(0.04, 0.001, 0.12, 4), Tr((k + 0.5) * (len / n), 1.55, 0)); }
    b.box("iron", len, 0.05, 0.05, Tr(len / 2, 0.45, 0)); b.box("iron", len, 0.05, 0.05, Tr(len / 2, 1.45, 0));
  };
  const rosette = (x, y, z, r = 0.75) => {
    b.add("goldSmooth", Geo.lathe([[r, 0], [r, 0.05], [r - 0.08, 0.06], [0.001, 0.06]], 24, { capStart: true }), Tr(x, y, z), RX(PI / 2));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI; b.box("black", r * 1.6, 0.03, 0.03, Tr(x, y, z + 0.04), RZ(a)); }
  };
  const gate = (x, z, rot, name) => {
    const y = gh(x, z);
    b.with([Tr(x, y, z), RY(rot)], () => {
      for (const s of [-1, 1]) pylon(s * 4.6, 0);
      // double gate leaves, half open, ornate top scroll and rosettes
      for (const s of [-1, 1]) b.with([Tr(s * 3.95, 0, 0), RY(s * -0.5)], () => b.with([RY(s < 0 ? 0 : PI)], () => {
        b.with([Tr(0, 0.05, 0)], () => railing(3.9, { wall: false }));
        b.box("iron", 3.9, 0.06, 0.06, Tr(1.95, 0.08, 0));
        b.box("iron", 0.06, 2.0, 0.06, Tr(0.03, 0, 0)); b.box("iron", 0.06, 2.0, 0.06, Tr(3.87, 0, 0));
        b.box("iron", Math.hypot(3.8, 1.3), 0.04, 0.04, Tr(1.95, 0.85, 0), RZ(Math.atan2(1.3, 3.8))); // diagonal brace
        for (let k = 0; k < 7; k++) { const t = k / 6; b.box("goldSmooth", 0.2, 0.12, 0.03, Tr(0.3 + t * 3.3, 1.65 + Math.sin(t * PI) * 0.5, 0.03), RZ(t * 2)); }
        rosette(1.95, 1.0, 0.05);
      }));
      // fences along the road, both sides
      for (const s of [-1, 1]) b.with([Tr(s * 5.2, 0, 0), RY(s < 0 ? PI : 0)], () => {
        railing(34);
        for (let k = 6; k <= 34; k += 7) b.box("granite", 0.6, 2.0, 0.6, Tr(k, -0.3, 0));
        for (let k = 0; k < 40; k++) for (let q = 0; q < 2; q++) { const px = 0.3 + k * 0.85, sz = 0.3 + R() * 0.22; b.add(k % 3 ? "bougain" : "shrub", Geo.lathe([[0.001, 0], [sz, sz * 0.5], [sz * 0.9, sz * 1.3], [0.001, sz * 1.8]], 7), Tr(px, 0.2, -1.0 + R() * 0.3)); }
      });
      b.add(sign("sGate" + name, name, { w: 1024, h: 128, bg: "#1c1a19", fg: "#d9b65a", font: "bold 78px Georgia, serif", border: "#b8923a" }), Geo.panel(4.6, 0.58), Tr(-4.6 - 0.62, 2.6, 0), RY(-PI / 2));
      // guard cabin with a gabled tiled roof, and the EXIT board
      b.with([Tr(7.6, 0, -4)], () => {
        b.box("cream", 3.2, 2.7, 2.6); b.add("tileRoof", hipRoofGeo(3.8, 3.2, 1.1), Tr(0, 2.7, 0));
        b.box("winDark", 1.0, 1.0, 0.03, Tr(-0.7, 1.1, 1.31)); b.box("winDark", 1.0, 1.0, 0.03, Tr(0.7, 1.1, 1.31));
        b.box("frame", 1.1, 0.06, 0.05, Tr(-0.7, 2.1, 1.33)); b.box("frame", 1.1, 0.06, 0.05, Tr(0.7, 2.1, 1.33));
        b.box("teak", 0.03, 2.0, 0.85, Tr(-1.61, 0, 0.4));
      });
      b.add(sign("sExit", "EXIT", { w: 256, h: 128, bg: "#d01f25", fg: "#ffffff", font: "bold 90px Arial, sans-serif" }), Geo.panel(1.0, 0.5), Tr(3.0, 1.2, 0.05));
      b.box("kerbY", 8, 0.08, 0.5, Tr(0, 0, -5)); // speed breaker inside
    });
  };
  gate(183, 191, -0.2, "CEREBRUM IT PARK  ·  B1");
  gate(286, 209, -0.2, "CEREBRUM IT PARK  ·  B2");
  gate(352, 224, -0.22, "CEREBRUM IT PARK  ·  B3");

  // a tea stall (tapri) and a bike stand by the B1 gate, a bus shelter on the main road
  b.with([Tr(207, gh(207, 190), 190), RY(-0.2)], () => {
    b.box("bluePaint", 2.4, 1.0, 1.2); b.box("teak", 2.5, 0.06, 1.3, Tr(0, 1.0, 0));
    for (const s of [-1, 1]) b.box("iron", 0.05, 2.3, 0.05, Tr(s * 1.15, 0, -0.55));
    b.box("redCloth", 3.0, 0.04, 2.0, Tr(0, 2.3, 0.2), RX(-0.2));
    b.add(sign("sChai", "AMRUTTULYA  ·  चहा", { w: 512, h: 96, bg: "#f4c542", fg: "#7a1010", font: "bold 50px sans-serif" }), Geo.panel(2.4, 0.45), Tr(0, 1.4, 0.62));
    for (let k = 0; k < 5; k++) b.add("metal", Geo.prism(0.04, 0.05, 0.1, 8), Tr(-0.8 + k * 0.35, 1.06, 0.2));
    for (const s of [-1, 1]) { b.add("redPaint", Geo.prism(0.2, 0.2, 0.45, 10), Tr(s * 2.2, 0, 1.6)); }
  });
  for (let k = 0; k < 10; k++) { // two-wheelers parked in a row
    const x = 212 + k * 1.0, z = 199 + k * 0.2, y = gh(x, z);
    b.with([Tr(x, y, z), RY(-0.2 + PI / 2)], () => {
      for (const s of [-1, 1]) b.add("tyre", Geo.prism(0.3, 0.3, 0.1, 10), Tr(s * 0.65, 0.3, 0), RX(PI / 2), Tr(0, -0.05, 0));
      b.box("car" + (k % carCols.length), 1.1, 0.35, 0.3, Tr(0, 0.45, 0)); b.box("black", 0.6, 0.12, 0.28, Tr(-0.1, 0.8, 0));
      b.box("metal", 0.05, 0.5, 0.6, Tr(0.6, 0.7, 0));
    });
  }
  b.with([Tr(246, gh(246, 180), 180), RY(-0.2)], () => {
    b.box("metal", 6, 0.08, 2.2, Tr(0, 2.7, 0)); b.box("bluePaint", 6.2, 0.3, 2.3, Tr(0, 2.8, 0));
    for (const s of [-1, 1]) { b.box("metal", 0.1, 2.7, 0.1, Tr(s * 2.9, 0, -0.9)); b.box("metal", 0.1, 2.7, 0.1, Tr(s * 2.9, 0, 0.9)); }
    b.box("glass", 6, 1.8, 0.03, Tr(0, 0.6, -1.0)); b.box("teak", 5, 0.06, 0.45, Tr(0, 0.5, -0.6));
    b.add(sign("sBus", "PMPML  ·  Kalyani Nagar", { w: 512, h: 96, bg: "#1f4f8a", fg: "#ffffff", font: "bold 44px sans-serif" }), Geo.panel(3.6, 0.5), Tr(0, 2.95, 1.16));
  });

  // street food stalls with red umbrellas outside the B3 gate (as in Street View) and handcarts
  for (let k = 0; k < 6; k++) {
    const x = 330 + k * 4.2, z = 217 + k * 0.95, y = gh(x, z), rot = -0.22;
    b.with([Tr(x, y, z), RY(rot)], () => {
      b.box(k % 2 ? "bluePaint" : "yellowPaint", 2.0, 0.95, 1.0); b.box("metal", 2.1, 0.05, 1.1, Tr(0, 0.95, 0));
      for (const sx of [-0.8, 0.8]) for (const sz of [-0.35, 0.35]) b.add("tyre", Geo.prism(0.22, 0.22, 0.08, 8), Tr(sx, 0.22, sz * 1.5), RX(PI / 2));
      b.add("metal", Geo.prism(0.03, 0.03, 2.3, 6), Tr(0, 0.95, 0));
      b.add("redCloth", Geo.lathe([[1.5, 0], [1.2, 0.2], [0.001, 0.55]], 10), Tr(0, 3.0, 0));
      for (let j = 0; j < 6; j++) b.add(j % 2 ? "marigold" : "paintW", Geo.prism(0.12, 0.12, 0.25, 8), Tr(-0.75 + j * 0.3, 1.0, 0.1));
    });
  }
  // open car park east of B3, beside the north-south arm of Cybage Tower Rd (about 60 cars); between it and B3
  // the ground stays a bare dirt plot, as it is on site
  {
    // the old base ground has a sunken hole here (also in ?hd=0): cover it with the bare dirt plot
    if (!mats.has || !mats.has("dirtPlot")) reg("dirtPlot", std({ color: 0xb59a80, roughness: 1 }));
    { const ys = [[384, 240], [417.5, 240], [384, 318], [417.5, 318]].map(([x, z]) => gh(x, z)); const yt = Math.min(...ys) + 0.03;
      for (let z = 240; z < 318; z += 6) { const y = Math.max(gh(384, z), gh(417.5, z), gh(384, z + 6), gh(417.5, z + 6)) + 0.03;
        b.box("dirtPlot", 33.5, 3, 6, Tr(400.75, y - 3, z + 3)); } void yt; }
    const lot = [[418, 242], [466, 244], [458, 312], [418, 312]];
    drape("asphalt", lot, 0.05, 4);
    for (let r = 0; r < 3; r++) {
      const zz = 246 + r * 22;
      parkingRow(420, zz, 458 - r * 2, zz + 0.4, 1, r * 5, 0.85);
      parkingRow(420, zz + 11, 457 - r * 2, zz + 11.4, -1, r * 7 + 2, 0.8);
    }
    for (let k = 0; k < 3; k++) { const x = 424 + k * 15, z = 244.5; lampPost(x, gh(x, z), z, 7, true); }
    for (let k = 0; k < 3; k++) { const x = 424 + k * 14, z = 310; lampPost(x, gh(x, z), z, 7, true); }
  }

  // ------------------------------------------------------------ Mulik villa, the bungalow south-east of B3
  // A walled compound about 70 x 50 m. The house stands at the west end (about 37 x 43 m), two to three stepped
  // storeys with terraces, cream walls and flat roofs; a lawn to the east, a 4 x 8 m pool near the east wall, and
  // a small outbuilding. Nothing of it is visible from a public street, so the details are typical of such homes.
  {
    const C = [[384, 320], [456, 320], [448, 370], [384, 370]];
    const hx = 406, hz = 345, hW = 37, hD = 43;
    let gmax = -Infinity, gmin = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const h = gh(hx + i * hW / 2, hz + j * hD / 2); gmax = Math.max(gmax, h); gmin = Math.min(gmin, h); }
    const fy = gmax + 0.6;
    const glassRail = (len) => { b.add("glass", Geo.panel(len, 1.05), Tr(len / 2, 0, 0)); b.add("rail", Geo.tube([[0, 1.08, 0], [len, 1.08, 0]], 0.03, 6)); };
    b.with([Tr(hx, fy, hz)], () => {
      b.box("cladDark", hW + 0.8, fy - gmin + 1.0, hD + 0.8, Tr(0, gmin - fy - 1.0, 0));
      // stepped storeys: [w, d, x offset, z offset, height]
      const lv = [[hW, hD, 0, 0, 3.8], [hW - 9, hD - 8, -4.5, -2, 3.5], [hW - 20, hD - 20, -8, -4, 3.3]];
      let y = 0;
      lv.forEach(([w, d, ox, oz, h], k) => {
        b.box("cream", w, h, d, Tr(ox, y, oz));
        b.box("trim", w + 0.8, 0.3, d + 0.8, Tr(ox, y + h, oz)); // thin flat roof slab with a deep edge
        // big glazed openings with timber louvres, on each face
        for (const [L, m] of [[w, [Tr(ox, y, oz + d / 2)]], [w, [Tr(ox, y, oz - d / 2), RY(PI)]], [d, [Tr(ox + w / 2, y, oz), RY(PI / 2)]], [d, [Tr(ox - w / 2, y, oz), RY(-PI / 2)]]]) b.with(m, () => {
          const n = Math.max(2, Math.floor(L / 6));
          for (let i = 0; i < n; i++) {
            const x = -L / 2 + (L * (i + 0.5)) / n;
            b.add("curtain", Geo.panel(3.6, h - 1.0), Tr(x, 0.3, 0.03));
            b.add("frame", Geo.frame(3.7, h - 0.9, 0.08, 3.6, h - 1.0), Tr(x, 0.3, 0.05));
            if ((i + k) % 2) for (let j = 0; j < 9; j++) b.box("teak", 0.08, h - 1.0, 0.12, Tr(x - 1.6 + j * 0.4, 0.3, 0.2));
          }
        });
        // terrace railings on the setback of the storey above
        if (k > 0) {
          const [pw, pd, px, pz] = lv[k - 1];
          b.with([Tr(px - pw / 2 + 0.3, y + 0.3, pz + pd / 2 - 0.3)], () => glassRail(pw - 0.6));
          b.with([Tr(px + pw / 2 - 0.3, y + 0.3, pz + pd / 2 - 0.3), RY(PI / 2)], () => glassRail(pd - 0.6));
          b.box("marbleFloor", pw - 0.6, 0.02, pd - 0.6, Tr(px, y + 0.31, pz));
        }
        y += h + 0.3;
      });
      // roof-top pergola, water tanks, solar heater
      b.with([Tr(-8, y, -4)], () => {
        for (const sx of [-3, 3]) for (const sz of [-2.5, 2.5]) b.box("trim", 0.25, 2.6, 0.25, Tr(sx, 0, sz));
        for (let j = 0; j < 12; j++) b.box("teak", 6.6, 0.12, 0.18, Tr(0, 2.6, -2.7 + j * 0.5));
        b.add("tank", Geo.lathe([[0.001, 0], [0.7, 0.02], [0.72, 1.2], [0.001, 1.3]], 12), Tr(4.5, 0, 2));
        b.box("solar", 2.0, 0.05, 1.2, Tr(4.5, 1.0, -1.5), RX(0.35));
      });
      // porch on the north side with steps
      b.with([Tr(-6, 0, -hD / 2)], () => {
        b.box("trim", 8, 0.35, 4.5, Tr(0, 3.2, -2.25));
        for (const s of [-1, 1]) b.box("cream", 0.5, 3.2, 0.5, Tr(s * 3.6, 0, -4.2));
        b.box("carvedTeak", 2.2, 2.8, 0.08, Tr(0, 0, 0.0));
        const rise = fy - gh(hx - 6, hz - hD / 2 - 6);
        b.with([Tr(0, 0, -4.5), RY(PI)], () => stepRun("granite", 0, 0, 5, rise, { cheek: true, rails: false }));
      });
    });
    // compound wall with a gate on the north side
    for (let k = 0; k < 4; k++) {
      const [ax, az] = C[k], [cx2, cz2] = C[(k + 1) % 4];
      const Ls = Math.hypot(cx2 - ax, cz2 - az), n = Math.ceil(Ls / 3);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n; if (k === 0 && Math.abs(t * Ls - 14) < 3.5) continue;
        const px = ax + (cx2 - ax) * t, pz = az + (cz2 - az) * t, py = gh(px, pz);
        b.with([Tr(px, py, pz), RY(Math.atan2(-(cz2 - az), cx2 - ax))], () => { b.box("cream", Ls / n + 0.02, 2.9, 0.25, Tr(0, -0.5, 0)); b.box("trim", Ls / n + 0.05, 0.1, 0.35, Tr(0, 2.4, 0)); b.box("cream", 0.45, 3.1, 0.45, Tr(-Ls / n / 2, -0.5, 0)); });
      }
    }
    b.with([Tr(398, gh(398, 320), 320)], () => {
      for (const s of [-1, 1]) { b.box("granite", 1.0, 3.2, 1.0, Tr(s * 3.6, -0.3, 0)); b.add("lamp", Geo.lathe([[0.001, 0], [0.25, 0.1], [0.28, 0.5], [0.001, 0.7]], 10), Tr(s * 3.6, 2.9, 0)); }
      for (let k = 0; k < 24; k++) b.box("iron", 0.04, 2.3, 0.04, Tr(-3 + k * 0.26, 0, 0));
      b.box("iron", 6.2, 0.08, 0.08, Tr(0, 2.3, 0)); b.box("goldSmooth", 6.2, 0.05, 0.05, Tr(0, 2.0, 0));
    });
    // lawn, pool with a deck, outbuilding, drive
    drape("lawn", [[426, 322], [454, 322], [447, 368], [426, 368]], 0.08, 2);
    drape("paver", [[395, 321], [401, 321], [401, 323], [395, 323]], 0.1, 1);
    {
      const px = 439, pz = 350, y = Math.max(gh(px - 3.8, pz - 5.8), gh(px + 3.8, pz - 5.8), gh(px - 3.8, pz + 5.8), gh(px + 3.8, pz + 5.8)) + 0.25;
      b.box("marbleFloor", 7.5, 0.15 + 1.2, 11.5, Tr(px, y - 0.1 - 1.2, pz));
      b.box("tealTile", 4.3, 0.06, 8.3, Tr(px, y + 0.0, pz));
      b.box("water", 4, 0.04, 8, Tr(px, y + 0.02, pz));
      for (let k = 0; k < 3; k++) { b.with([Tr(px + 3.2, y + 0.05, pz - 3 + k * 2.5)], () => { b.box("paintW", 0.7, 0.3, 1.8); b.box("paintW", 0.7, 0.6, 0.1, Tr(0, 0.3, -0.85), RX(-0.6)); }); }
      b.add("membrane", Geo.lathe([[0.05, 0], [1.4, 0.35], [1.45, 0.4]], 8), Tr(px - 3, y + 2.2, pz + 4)); b.add("metal", Geo.prism(0.04, 0.04, 2.2, 6), Tr(px - 3, y, pz + 4));
    }
    b.with([Tr(440, gh(440, 328), 328)], () => { b.box("cream", 6, 3, 5); b.box("trim", 6.6, 0.25, 5.6, Tr(0, 3, 0)); b.box("teak", 1.0, 2.1, 0.05, Tr(0, 0, 2.52)); b.box("winDark", 1.4, 1.0, 0.04, Tr(1.8, 1.1, 2.52)); });
    for (const [a, c] of [[428, 324], [428, 366], [452, 325], [447, 366]]) planter(a, gh(a, c), c, 1.2, 1.2);
    const [cxv, czv] = [404, 318]; car(cxv + 6, czv + 6, PI / 2, 2);
  }

  // stage 2: Cybage campus and the housing societies (shares this builder and its kit)
  let st2 = null;
  try {
    st2 = buildKalyaniStage2({ b, T, mats, gh, hi, reg, std, sign, stepRun, lampPost, bench, planter, bollard, shrubRow, drape, car, parkingRow, rooftop });
  } catch (e) { console.warn("Kalyani stage 2 skipped:", e); }
  const group = b.build(T, (k) => mats.get(k), "HD_Cerebrum");
  if (st2) for (const g of st2.groups) group.add(g);
  return { group, mats, tris: b.tris + (st2 ? st2.instTris : 0), towers, societies: st2?.societies };
}

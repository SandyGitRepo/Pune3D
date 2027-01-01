// Pune Junction railway station: hyper-detailed procedural rebuild (v49), for the `east` map.
// The present building was designed by P. Wilson in 1915 and opened on 27 July 1925 (Great Indian Peninsula Railway).
// Public descriptions (TOI 2009, Rail Enthusiasts' Society) give the form used here:
//  - a long, linear two-storey block of dressed and rusticated stone masonry;
//  - an accentuated central entrance block and enlarged terminal pavilions at both ends;
//  - a pitched Mangalore-tile roof on timber trusses, punctuated by clerestory openings;
//  - a facade of massive square stone piers framing rectangular openings on both floors, the upper openings split
//    by slender piers, a stone balustrade, and strong corner treatment;
//  - a porte-cochere with a tiled roof in front of the entrance; platform 1 runs along the back (north).
// Local frame: y = 0 is the forecourt level at the front wall, x runs along the building (east), the front faces +z
// (south, toward the forecourt). The loader places the origin at the centre of the old model's front wall.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=46.0";
import { balustrade, hipRoofGeo } from "./temple_kit.js?v=47.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;

const DEV = '"Noto Sans Devanagari", "Mangal", "Tiro Devanagari Marathi", sans-serif';
function textCanvas(T, w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
// Indian Railways station board: black letters on yellow, Marathi / Hindi / English
function drawBoard(ctx, w, h) {
  ctx.fillStyle = "#f2c21b"; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#111"; ctx.lineWidth = h * 0.05; ctx.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
  ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `bold ${Math.round(h * 0.42)}px ${DEV}`;
  ctx.fillText("पुणे जंक्शन", w * 0.25, h * 0.52);
  ctx.font = `bold ${Math.round(h * 0.42)}px "Arial Black", Arial, sans-serif`;
  ctx.fillText("PUNE JN.", w * 0.72, h * 0.54);
}
function drawClock(ctx, w, h) {
  const r = w / 2;
  ctx.fillStyle = "#d9d0c0"; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#f7f3e8"; ctx.beginPath(); ctx.arc(r, r, r * 0.98, 0, 2 * PI); ctx.fill();
  ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.arc(r, r, r * 0.92, 0, 2 * PI); ctx.stroke();
  ctx.fillStyle = "#1a1a1a"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${Math.round(r * 0.2)}px Georgia, serif`;
  const rn = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; ctx.fillText(rn[k], r + Math.sin(a) * r * 0.72, r - Math.cos(a) * r * 0.72); }
  for (let k = 0; k < 60; k++) { const a = (k / 60) * 2 * PI, l = k % 5 ? 0.04 : 0.09; ctx.lineWidth = k % 5 ? r * 0.012 : r * 0.03; ctx.beginPath(); ctx.moveTo(r + Math.sin(a) * r * 0.88, r - Math.cos(a) * r * 0.88); ctx.lineTo(r + Math.sin(a) * r * (0.88 - l), r - Math.cos(a) * r * (0.88 - l)); ctx.stroke(); }
  // 10:10, the way station clocks are photographed
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.moveTo(r, r); ctx.lineTo(r + Math.sin(-PI / 3) * r * 0.45, r - Math.cos(-PI / 3) * r * 0.45); ctx.stroke();
  ctx.lineWidth = r * 0.04; ctx.beginPath(); ctx.moveTo(r, r); ctx.lineTo(r + Math.sin(PI / 3) * r * 0.66, r - Math.cos(PI / 3) * r * 0.66); ctx.stroke();
  ctx.beginPath(); ctx.arc(r, r, r * 0.05, 0, 2 * PI); ctx.fill();
}

// Storey heights (metres)
const PLINTH = 0.75, G = 5.4, SC = 0.4, U = 4.5, CORN = 0.75, PARA = 1.0;
const EAVE = PLINTH + G + SC + U + CORN; // top of the cornice

export function buildPuneStation(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality });
  const hi = quality >= 1;
  // Street View 2026: cream walls with off-white dressings and balustrades, red Mangalore-tile hipped roofs
  const stone = mats.get("plaster").clone(); stone.color.setHex(0xf3e6c8); mats.register("psStone", stone);
  const dress = mats.get("plaster").clone(); dress.color.setHex(0xffffff); mats.register("psDress", dress);
  const rust = mats.get("paleStone").clone(); rust.color.setHex(0xe8dcc4); mats.register("psRust", rust);
  const mang = mats.get("roof").clone(); mang.color.setHex(0xffc2a4); mats.register("psTile", mang);
  const wood = new T.MeshStandardMaterial({ color: 0x3d2a1c, roughness: 0.7 }); mats.register("psWood", wood);
  const green = new T.MeshStandardMaterial({ color: 0x2e4a3a, roughness: 0.6 }); mats.register("psShutter", green);
  const boardTex = textCanvas(T, 1024, 160, drawBoard);
  mats.register("psBoard", new T.MeshStandardMaterial({ map: boardTex, roughness: 0.5, emissive: 0xffffff, emissiveMap: boardTex, emissiveIntensity: 0.08 }));
  mats.nightOf(mats.get("psBoard"), 0.08, 0.9);
  const clockTex = textCanvas(T, 512, 512, drawClock);
  mats.register("psClock", new T.MeshStandardMaterial({ map: clockTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: clockTex, emissiveIntensity: 0.05 }));
  mats.nightOf(mats.get("psClock"), 0.05, 1.1);
  const b = new Builder();

  // ------------------------------------------------------------- one facade run
  // A wall from x = 0..len at z = 0 facing +z, with the bay system of massive piers. `rich` adds the balustrades,
  // shutters and lamp brackets (the forecourt and end faces); the platform face gets plainer bays.
  const facade = (len, { rich = true, ground = true, upper = true, doors = false } = {}) => {
    const nb = Math.max(1, Math.round(len / 5.1)), bw = len / nb;
    const pier = Math.min(1.5, bw * 0.28), ow = bw - pier;
    // plinth: rusticated basalt with a moulded top
    b.box("psRust", len, PLINTH, 0.9, Tr(len / 2, 0, -0.2));
    b.box("psDress", len + 0.1, 0.12, 1.0, Tr(len / 2, PLINTH - 0.12, -0.2));
    let y = PLINTH;
    for (let k = 0; k < nb; k++) {
      const cx = (k + 0.5) * bw;
      // ground storey: rusticated frame with a rectangular opening, flat arch of voussoirs with keystone
      const oh = G - 1.3;
      if (ground) {
        b.add("psStone", Geo.frame(bw, G, 0.7, ow, oh, { bottom: false }), Tr(cx, y, -0.35));
        // voussoirs over the opening
        const nv = hi ? 9 : 5;
        for (let v = 0; v < nv; v++) {
          const t = (v + 0.5) / nv - 0.5, fan = t * 0.5;
          b.box(v === (nv - 1) / 2 ? "psDress" : "psStone", ow / nv * 0.96, v === (nv - 1) / 2 ? 0.95 : 0.75, 0.12, Tr(cx + t * ow, y + oh, 0.02), RZ(-fan * 0.35));
        }
        // the opening's infill: door or window in teak with fanlight, glazed (lit at night)
        b.box("window", ow - 0.1, oh - 0.1, 0.05, Tr(cx, y + 0.05, -0.55));
        const doorH = doors ? oh - 1.1 : oh - 1.0;
        b.box("psWood", ow, 0.18, 0.12, Tr(cx, y + doorH, -0.5));            // transom
        b.box("psWood", 0.14, oh, 0.12, Tr(cx - ow / 2 + 0.07, y, -0.5));
        b.box("psWood", 0.14, oh, 0.12, Tr(cx + ow / 2 - 0.07, y, -0.5));
        b.box("psWood", 0.1, doorH, 0.1, Tr(cx, y, -0.5));                   // meeting stile
        if (hi) for (let f = 1; f < 4; f++) b.box("psWood", 0.05, oh - doorH - 0.18, 0.08, Tr(cx - ow / 2 + (f * ow) / 4, y + doorH + 0.18, -0.5)); // fanlight bars
        if (!doors) { // window sill and iron grille in the lower part
          b.box("psDress", ow + 0.2, 0.14, 0.4, Tr(cx, y + 1.0, -0.2));
          if (hi) for (let g = 1; g < 9; g++) b.box("iron", 0.03, doorH - 1.1, 0.03, Tr(cx - ow / 2 + (g * ow) / 9, y + 1.14, -0.42));
          b.box("psStone", ow, 1.0, 0.5, Tr(cx, y, -0.3));
        }
        // rustication grooves on the pier faces: horizontal V-joints every 0.45 m
        if (hi && rich) for (let r = 1; r * 0.45 < G - 0.3; r++) for (const sx of [-1, 1]) b.box("psDress", pier * 0.5 - 0.06, 0.035, 0.02, Tr(cx + sx * (bw / 2 - pier / 4) , y + r * 0.45, 0.01));
      }
    }
    // massive square piers projecting at every bay line (full height of the ground storey)
    for (let k = 0; k <= nb; k++) {
      const px = k * bw, w = k === 0 || k === nb ? pier * 0.75 : pier;
      if (ground) b.box("psStone", w, G, 0.3, Tr(Math.min(len - w / 2, Math.max(w / 2, px)), y, 0.15));
    }
    y += G;
    // string course between the storeys
    b.box("psDress", len + 0.2, SC * 0.6, 0.9, Tr(len / 2, y, 0.05));
    b.box("psDress", len + 0.3, SC * 0.4, 1.0, Tr(len / 2, y + SC * 0.6, 0.05));
    y += SC;
    if (upper) for (let k = 0; k < nb; k++) {
      const cx = (k + 0.5) * bw, uh = U - 1.0;
      b.add("psStone", Geo.frame(bw, U, 0.6, ow, uh + 0.4), Tr(cx, y - 0.4, -0.3));
      // the slender pier that splits each upper opening, with a small capital
      b.box("psDress", 0.34, uh, 0.34, Tr(cx, y, -0.1));
      b.box("psDress", 0.5, 0.14, 0.46, Tr(cx, y + uh - 0.14, -0.1));
      // two tall windows with green louvred shutters folded back
      for (const sx of [-1, 1]) {
        const wx = cx + sx * (ow / 4 + 0.085), ww = ow / 2 - 0.34;
        b.box("window", ww, uh - 0.2, 0.05, Tr(wx, y + 0.1, -0.5));
        b.box("psWood", ww, 0.1, 0.1, Tr(wx, y + uh * 0.68, -0.45));
        b.box("psWood", 0.08, uh - 0.2, 0.1, Tr(wx, y + 0.1, -0.45));
        if (rich && hi) for (const ss of [-1, 1]) {
          b.box("psShutter", 0.05, uh * 0.66, ww / 2, Tr(wx + ss * (ww / 2 + 0.03), y + 0.15, -0.28 + ww / 4 * 0), RY(0));
          for (let l = 1; l < 10; l++) b.box("psWood", 0.06, 0.02, ww / 2, Tr(wx + ss * (ww / 2 + 0.03), y + 0.15 + (l * uh * 0.66) / 10, -0.28));
        }
      }
      // stone balustrade across the lower part of the opening
      if (rich) b.with([Tr(cx - ow / 2, y, 0.05)], () => balustrade(b, "psDress", ow, 0.95, { spacing: 0.3, hi }));
      else b.box("psStone", ow, 0.95, 0.3, Tr(cx, y, 0.05));
    }
    if (upper) for (let k = 0; k <= nb; k++) { // upper piers, lighter than the ground ones
      const px = k * bw, w = (k === 0 || k === nb ? pier * 0.75 : pier) * 0.9;
      b.box("psStone", w, U, 0.22, Tr(Math.min(len - w / 2, Math.max(w / 2, px)), y, 0.11));
      if (rich && hi) b.box("psDress", w + 0.12, 0.2, 0.34, Tr(Math.min(len - w / 2, Math.max(w / 2, px)), y + U - 0.5, 0.11)); // capital band
    }
    y += U;
    // cornice: architrave, frieze with dentils, projecting corona
    b.box("psDress", len + 0.2, 0.22, 0.7, Tr(len / 2, y, 0.05));
    b.box("psStone", len + 0.2, 0.25, 0.6, Tr(len / 2, y + 0.22, 0.0));
    if (hi && rich) { const nd = Math.floor(len / 0.35); const dg = Geo.box(0.16, 0.16, 0.16); for (let d = 0; d < nd; d++) b.add("psDress", dg, Tr((d + 0.5) * (len / nd), y + 0.3, 0.38)); }
    b.box("psDress", len + 0.9, 0.28, 1.35, Tr(len / 2, y + 0.47, 0.15));
    y += CORN;
    // parapet: solid with balustraded panels over alternate bays
    for (let k = 0; k < nb; k++) {
      const cx = (k + 0.5) * bw;
      if (rich && k % 2 === 1) b.with([Tr(cx - ow / 2, y, -0.1)], () => balustrade(b, "psDress", ow, PARA, { spacing: 0.3, hi }));
      else b.box("psStone", ow, PARA, 0.35, Tr(cx, y, -0.1));
    }
    for (let k = 0; k <= nb; k++) {
      const px = Math.min(len - 0.35, Math.max(0.35, k * bw));
      b.box("psStone", pier * 0.7, PARA + 0.15, 0.5, Tr(px, y, -0.1));
      b.box("psDress", pier * 0.8, 0.14, 0.6, Tr(px, y + PARA + 0.15, -0.1));
    }
    b.box("psDress", len, 0.1, 0.45, Tr(len / 2, y + PARA - 0.1, -0.1));
  };
  // quoins at a block corner: long-and-short dressed blocks, both faces
  const quoins = (x, z, sx, sz, h) => {
    for (let q = 0, y = PLINTH; y < h - 0.2; q++, y += 0.55) {
      const l = q % 2 ? 0.7 : 1.1;
      b.box("psDress", l, 0.5, 0.16, Tr(x + sx * (l / 2 - 0.02), y, z + sz * 0.08 + sz * 0.31));
      b.box("psDress", 0.16, 0.5, l, Tr(x + sx * 0.08 + sx * 0.31, y, z + sz * (l / 2 - 0.02)));
    }
  };

  // ------------------------------------------------------------- one block: 4 facades, floors, roof
  // rect x0..x1, z0..z1 (z1 = front). hide = sides not built (shared with a neighbour). roof = hip roof rise.
  const block = ({ x0, x1, z0, z1, hide = {}, roof = 4.5, extra = 0, rich = { f: true, b: false, e: true, w: true }, clere = false }) => {
    const w = x1 - x0, d = z1 - z0;
    b.with([Tr(0, extra, 0)], () => {
      if (!hide.f) b.with([Tr(x0, 0, z1)], () => facade(w, { rich: rich.f }));
      if (!hide.b) b.with([Tr(x1, 0, z0), RY(PI)], () => facade(w, { rich: rich.b }));
      if (!hide.e) b.with([Tr(x1, 0, z1), RY(PI / 2)], () => facade(d, { rich: rich.e }));
      if (!hide.w) b.with([Tr(x0, 0, z0), RY(-PI / 2)], () => facade(d, { rich: rich.w }));
      // core mass behind the facades (reads as the interior walls and floors through the windows)
      b.box("dark", w - 1.6, EAVE - 0.6, d - 1.6, Tr((x0 + x1) / 2, 0.2, (z0 + z1) / 2));
      b.box("psStone", w - 0.2, 0.3, d - 0.2, Tr((x0 + x1) / 2, EAVE - 0.3, (z0 + z1) / 2));
      for (const [x, z, sx, sz, f] of [[x0, z1, -1, 1, !hide.f && !hide.w], [x1, z1, 1, 1, !hide.f && !hide.e], [x0, z0, -1, -1, !hide.b && !hide.w], [x1, z0, 1, -1, !hide.b && !hide.e]])
        if (f) quoins(x, z, sx, sz, EAVE);
      // Mangalore-tile hip roof behind the parapet, with ridge and hip caps
      const ry = EAVE + 0.2, rw = w - 0.4, rd = d - 0.4;
      const along = rw >= rd;
      b.add("psTile", hipRoofGeo(along ? rw : rd, along ? rd : rw, roof), Tr((x0 + x1) / 2, ry, (z0 + z1) / 2), RY(along ? 0 : PI / 2));
      const rl = Math.abs(rw - rd);
      if (rl > 0.1) b.add("psTile", Geo.tube([[-rl / 2, 0, 0], [rl / 2, 0, 0]], 0.12, 6), Tr((x0 + x1) / 2, ry + roof + 0.02, (z0 + z1) / 2), RY(along ? 0 : PI / 2));
      // small gabled dormers on the forecourt slope (Street View)
      if (along && w > 14) {
        const half = rd / 2, nD = Math.floor((w - 6) / 9);
        for (let k = 0; k < nD; k++) {
          const dx = x0 + 3 + ((k + 0.5) * (w - 6)) / nD, t = 1.6, yy = ry + (roof * t) / half, dz = z1 - 0.2 - t;
          b.with([Tr(dx, yy - 0.2, dz)], () => {
            b.box("psStone", 1.6, 1.3, 1.6, Tr(0, 0, 0));
            b.box("window", 0.9, 0.85, 0.05, Tr(0, 0.15, 0.81));
            b.box("psDress", 1.1, 0.08, 0.1, Tr(0, 1.0, 0.82));
            b.add("psTile", Geo.slab([[-1.05, 0], [1.05, 0], [0, 0.85]], 2.2), Tr(0, 1.3, 1.0));
            b.add("psDress", Geo.slab([[-0.9, 0], [0.9, 0], [0, 0.7]], 0.06), Tr(0, 1.3, 0.86));
          });
        }
      }
      // clerestory monitor along the ridge: louvred openings under a small tiled roof
      if (clere && rl > 6) {
        const ml = rl - 2, mh = 1.3, mw = 2.6;
        b.with([Tr((x0 + x1) / 2, ry + roof - 0.5, (z0 + z1) / 2), RY(along ? 0 : PI / 2)], () => {
          b.box("psStone", ml, 0.3, mw + 0.2);
          const np = Math.floor(ml / 2.2);
          for (let k = 0; k <= np; k++) b.box("psWood", 0.2, mh, mw, Tr(-ml / 2 + (k * ml) / np, 0.3, 0));
          b.box("window", ml, mh - 0.1, mw - 0.3, Tr(0, 0.3, 0));
          if (hi) for (let k = 0; k < np; k++) for (let l = 1; l < 5; l++) for (const sz of [-1, 1])
            b.box("psWood", ml / np - 0.2, 0.05, 0.22, Tr(-ml / 2 + ((k + 0.5) * ml) / np, 0.3 + (l * mh) / 5, sz * (mw / 2 + 0.05)), RX(sz * 0.6));
          b.add("psTile", hipRoofGeo(ml + 1.2, mw + 1.4, 0.9), Tr(0, 0.3 + mh, 0));
        });
      }
    });
  };

  // ------------------------------------------------------------- the plan (local x from -76 to +76)
  const E0 = 12 - 13, E1 = 12 + 13;            // entrance block, centred on x = 12 (over the old porch)
  // long ranges either side of the entrance block
  block({ x0: -64, x1: E0, z0: -21, z1: 0, hide: { e: true, w: true }, roof: 4.6, clere: true });
  block({ x0: E1, x1: 64, z0: -21, z1: 0, hide: { e: true, w: true }, roof: 4.6, clere: true });
  // terminal pavilions: deeper, brought forward 2.5 m, a taller roof
  block({ x0: -76, x1: -64, z0: -22, z1: 2.5, roof: 5.8, rich: { f: true, b: false, e: true, w: true } });
  block({ x0: 64, x1: 76, z0: -22, z1: 2.5, roof: 5.8, rich: { f: true, b: false, e: true, w: true } });
  // central entrance block: brought forward 4 m, raised, steep roof, gable with the clock and the station board
  const EX = 1.6;
  block({ x0: E0, x1: E1, z0: -22, z1: 4, roof: 6.8, extra: EX, rich: { f: true, b: false, e: true, w: true } });
  // the raised plinth under the entrance block (EX) so its storeys stay level with the forecourt steps
  b.box("psRust", E1 - E0 + 0.6, EX, 26.6, Tr(12, 0, -9));
  // front pediment/gable on the entrance block: a stepped stone attic with the clock and the board
  const gy = EX + EAVE + PARA + 0.15;
  b.with([Tr(12, gy, 4.0)], () => {
    const gw = 11;
    b.add("psStone", Geo.slab([[-gw / 2, 0], [gw / 2, 0], [gw / 2, 1.6], [gw / 2 - 1.2, 1.6], [gw / 2 - 1.2, 3.2], [1.8, 3.2], [1.8, 4.6], [-1.8, 4.6], [-1.8, 3.2], [-gw / 2 + 1.2, 3.2], [-gw / 2 + 1.2, 1.6], [-gw / 2, 1.6]], 0.8), Tr(0, 0, 0.4));
    for (const [yy, ww] of [[1.6, gw + 0.3], [3.2, gw - 2.1], [4.6, 3.9]]) b.box("psDress", ww, 0.18, 1.0, Tr(0, yy, 0));
    b.add("psClock", Geo.panel(2.4, 2.4), Tr(0, 1.9, 0.46));
    b.add("psDress", Geo.lathe([[1.22, -0.08], [1.38, 0], [1.38, 0.12], [1.22, 0.2]], hi ? 32 : 16, { capStart: false }), Tr(0, 3.1, 0.35), RX(PI / 2));
    b.box("psDress", 1.2, 0.5, 0.6, Tr(0, 4.78, 0));                         // finial block
    b.add("psDress", Geo.lathe([[0.3, 0], [0.34, 0.2], [0.18, 0.55], [0.001, 0.9]], 12), Tr(0, 5.28, 0));
  });
  // ------------------------------------------------------------- porte-cochere with a tiled roof
  b.with([Tr(12, 0, 4)], () => {
    const pw = 14, pd = 10, ph = 5.4;
    // paving and steps up to the entrance plinth
    b.box("psRust", pw + 2, 0.18, pd, Tr(0, 0, pd / 2));
    for (let k = 0; k < 6; k++) b.box("psDress", pw - 2, EX - k * (EX / 6), 0.4, Tr(0, 0, 0.2 + k * 0.4));
    // four coupled stone piers at the corners
    for (const sx of [-1, 1]) for (const sz of [0.9, 1]) for (const dx of [0, 1]) {
      const x = sx * (pw / 2 - 0.6 - dx * 1.0), z = sz * (pd - 0.7);
      b.box("psRust", 0.9, 0.6, 0.9, Tr(x, 0.18, z));
      b.box("psStone", 0.7, ph - 0.9, 0.7, Tr(x, 0.78, z));
      b.box("psDress", 0.95, 0.3, 0.95, Tr(x, ph - 0.12, z));
    }
    // beam, frieze and cornice all round
    for (const [w, d, x, z] of [[pw, 0.8, 0, pd - 0.7], [0.8, pd, pw / 2 - 1.1, pd / 2], [0.8, pd, -pw / 2 + 1.1, pd / 2]]) {
      b.box("psStone", w, 0.9, d, Tr(x, ph + 0.18, z));
      b.box("psDress", w + 0.5, 0.25, d + 0.5, Tr(x, ph + 1.08, z));
    }
    // timber ceiling and the tiled hip roof with a gable toward the forecourt
    b.box("psWood", pw - 1.6, 0.12, pd - 0.4, Tr(0, ph + 0.9, pd / 2 - 0.1));
    b.add("psTile", hipRoofGeo(pw + 1.2, pd + 1.2, 2.6), Tr(0, ph + 1.32, pd / 2 - 0.2), RY(0));
    // the yellow station board standing on the porch cornice, facing the forecourt
    b.box("black", 12.3, 1.85, 0.1, Tr(0, ph + 1.33, pd - 0.35));
    b.add("psBoard", Geo.panel(12, 1.6), Tr(0, ph + 1.45, pd - 0.29));
    for (const sx of [-1, 1]) b.box("iron", 0.08, 1.9, 0.08, Tr(sx * 5.5, ph + 1.33, pd - 0.5));
    // hanging lanterns
    for (const sx of [-1, 1]) {
      b.add("iron", Geo.tube([[0, 0, 0], [0, -1.1, 0]], 0.02, 4), Tr(sx * 3, ph + 0.9, pd / 2));
      b.add("lamp", Geo.lathe([[0.001, -0.35], [0.2, -0.25], [0.22, 0.05], [0.12, 0.2], [0.001, 0.22]], 8), Tr(sx * 3, ph - 0.5, pd / 2));
    }
  });

  // ------------------------------------------------------------- forecourt details along the front
  // lamp brackets on the ground-storey piers, drainpipes at the pavilion corners, benches under the entrance
  const lampG = Geo.lathe([[0.001, -0.22], [0.13, -0.15], [0.14, 0.05], [0.08, 0.14], [0.001, 0.16]], 8);
  for (const [x0, x1, z, ex] of [[-64, E0, 0, 0], [E1, 64, 0, 0]]) {
    const nb = Math.round((x1 - x0) / 5.1), bw = (x1 - x0) / nb;
    for (let k = 1; k < nb; k += 2) {
      const x = x0 + k * bw;
      b.box("iron", 0.06, 0.06, 0.6, Tr(x, ex + PLINTH + G - 1.6, z + 0.6));
      b.add("lamp", lampG, Tr(x, ex + PLINTH + G - 1.9, z + 0.85));
    }
  }
  for (const [x, z] of [[-63.6, 0.25], [63.6, 0.25], [-75.6, 2.75], [75.6, 2.75]]) b.add("iron", Geo.tube([[0, 0, 0], [0, EAVE, 0]], 0.08, 6), Tr(x, 0, z));
  // platform side: a cantilevered canopy on brackets over the doors of the booking halls (platform 1)
  b.with([Tr(0, 0, -21)], () => {
    b.box("psStone", 128, 0.25, 3.0, Tr(0, PLINTH + G - 0.6, -1.5));
    if (hi) for (let x = -62; x <= 62; x += 5.1) b.add("iron", Geo.tube([[0, 0, 0], [0, -1.2, -0.2], [0, -0.1, -2.8]], 0.05, 4), Tr(x, PLINTH + G - 0.6, 0));
  });

  const group = b.build(T, (k) => mats.get(k), "HD_PuneStation");
  return { group, mats, tris: b.tris };
}

// Aga Khan Palace, hyper-detailed procedural rebuild (v47), for the `agakhan` map.
// Built 1892 by Sultan Muhammed Shah Aga Khan III. What is modelled (after Sahapedia's survey of the building):
//  - the corps de logis: three storeys of stuccoed brick on a low plinth of local trap, each storey stepping back,
//    wrapped by a 2.5 m arcaded verandah. Arches come in pairs with a round oculus in the shared spandrel; ground
//    storey columns are black stone on low pedestals, upper storeys have white columns on tall pedestals with
//    balustrades between them; pilasters without capitals mark the bays and a cornice marks each storey;
//  - the pitched roofs hidden behind a deep balustrade, gable finials;
//  - the entrance hall across the north end: tall pitched roof with white bargeboards, finials, a rose window in
//    each gable and round-headed windows with tracery;
//  - the porte cochere: three round arches to the north with H.H.A.K. medallions, four-centred carriage arches to
//    east and west, a balustraded top, and corner pavilions with hipped tiled roofs;
//  - the south wing, the entrance steps, lamps along the drive.
// Local frame: metres, y = 0 at the ground, +z = south along the long axis, +x = east. The loader places it.
import { Builder, Geo, M4, pointedArch, rectOpening, createMaterials } from "./heritage_kit.js?v=51.3";
import { balustrade, hipRoofGeo, kalashGeo, figure } from "./temple_kit.js?v=47.0";

const { T: Tr, RY, RX, S } = M4;
const PI = Math.PI;

// storey rectangles [x0, z0, x1, z1] (outer line of the verandah arcade), height of the storey
const PLINTH = 0.9;
const STOREYS = [
  { rects: [[-9.5, -26, 9.5, 34], [-18, 18, -9.5, 35.5]], h: 5.4 },
  { rects: [[-9.5, -26, 9.5, 34], [-18, 18, -9.5, 35.5]], h: 4.7 },
  { rects: [[-7.5, -14, 7.5, 16]], h: 4.4 },
];
const HALL = { x0: -9.5, x1: 9.5, z0: -36, z1: -26, h: 9.2 }; // entrance hall, ridge across (east-west)
const PORCH = { x0: -5.5, x1: 5.5, z0: -46, z1: -36, h: 6.2 };  // porte cochere
const VER = 2.5; // verandah depth

export function buildAgaKhanPalace(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality });
  const hi = quality >= 1;
  const stucco = mats.get("plaster").clone(); stucco.color.setHex(0xdcdddb); mats.register("stucco", stucco);
  const white = mats.get("plaster").clone(); white.color.setHex(0xfbf7ee); mats.register("whiteStucco", white);
  const green = new T.MeshStandardMaterial({ color: 0x2f5d4a, roughness: 0.7 }); mats.register("shutter", green);
  mats.register("akColumn", new T.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.4, metalness: 0.35 }));
  const plinthStone = mats.get("basaltRough").clone(); plinthStone.color.setHex(0x8a4f3c); mats.register("akPlinth", plinthStone);
  const b = new Builder();
  const SAMP = hi ? 28 : 14;

  // ----------------------------------------------------------------- plinth of trap, with a moulded edge
  const plinthRect = (x0, z0, x1, z1) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    b.box("akPlinth", w + 0.6, PLINTH + 2.5, d + 0.6, Tr(cx, -2.5, cz)); // foundation reaches below uneven ground
    b.box("basalt", w + 0.8, 0.14, d + 0.8, Tr(cx, PLINTH - 0.14, cz));
  };
  for (const r of STOREYS[0].rects) plinthRect(...r);
  plinthRect(HALL.x0, HALL.z0, HALL.x1, HALL.z1);
  plinthRect(PORCH.x0, PORCH.z0, PORCH.x1, PORCH.z1);

  // ----------------------------------------------------------------- arcade run along +x in a local frame
  // len: run length; h: storey height; ground: black columns + open; else white columns + balustrade
  const arcadeRun = (len, h, ground) => {
    const pairW = 6.4, nPairs = Math.max(1, Math.round(len / pairW)), pw = len / nPairs, aw = pw / 2;
    const colW = 0.42, open = aw - colW, spring = h * (ground ? 0.56 : 0.58), rise = open / 2;
    const outline = pointedArch(open, spring, rise); // rise = half width: a true round arch
    const panel = Geo.openingPanel(aw, h - 0.55, 0.5, outline, SAMP);
    const colH = spring - (ground ? 0.5 : 1.0);
    const col = Geo.lathe([[0.17, 0], [0.17, 0.14], [0.13, 0.2], [0.12, colH - 0.35], [0.15, colH - 0.25], [0.2, colH - 0.08], [0.22, colH]], hi ? 12 : 8);
    for (let p = 0; p < nPairs; p++) {
      const x0 = p * pw;
      for (let a = 0; a < 2; a++) {
        const cx = x0 + aw * (a + 0.5);
        b.add("stucco", panel, Tr(cx, 0, 0));
        // smooth plastered voussoirs + keystone around the arch, in white
        const rad = rise + 0.22, segs = hi ? 14 : 7;
        for (let k = 0; k <= segs; k++) {
          const t = (k / segs) * PI, x = cx - Math.cos(t) * rad, y = spring + Math.sin(t) * rad;
          b.box("whiteStucco", 0.2, 0.2, 0.08, Tr(x, y - 0.1, 0.27), M4.RZ(t - PI / 2));
        }
        b.box("whiteStucco", 0.3, 0.42, 0.12, Tr(cx, spring + rise + 0.05, 0.28));
        // columns at both jambs (engaged, in front of the pier)
        for (const sx of [-1, 1]) {
          const jx = cx + sx * (open / 2 + colW / 2 - 0.05);
          const base = ground ? 0.5 : 1.0;
          b.box(ground ? "basalt" : "whiteStucco", 0.46, base, 0.46, Tr(jx, 0, 0.12));
          b.add("akColumn", col, Tr(jx, base, 0.12)); // Street View 2026: slender near-black cast columns on every floor
        }
        if (!ground) { b.with([Tr(cx - open / 2 + 0.05, 0, 0.05)], () => balustrade(b, "whiteStucco", open - 0.1, 1.0, { hi })); }
      }
      // oculus in the shared spandrel of the pair, with a white ring
      const ox = x0 + aw, oy = spring + rise * 0.85;
      b.add("dark", Geo.prism(0.34, 0.34, 0.02, hi ? 16 : 8), Tr(ox, oy, 0.24), RX(PI / 2));
      b.add("whiteStucco", Geo.lathe([[0.36, 0], [0.46, 0], [0.46, 0.08], [0.36, 0.08]], hi ? 16 : 8), Tr(ox, oy, 0.2), RX(PI / 2));
      // pilaster (no capital, no base) between pairs
      b.box("stucco", 0.5, h - 0.55, 0.62, Tr(x0, 0, 0.02));
    }
    b.box("stucco", 0.5, h - 0.55, 0.62, Tr(len, 0, 0.02));
    // cornice band marking the storey
    b.box("whiteStucco", len + 0.6, 0.18, 0.9, Tr(len / 2, h - 0.55, 0.1));
    b.box("stucco", len + 0.4, 0.3, 0.7, Tr(len / 2, h - 0.37, 0.05));
    b.box("whiteStucco", len + 0.7, 0.08, 1.0, Tr(len / 2, h - 0.08, 0.1));
  };

  // inner wall behind the verandah, with doors / windows every bay, green louvred shutters
  const innerWall = (len, h, ground) => {
    b.box("stucco", len, h, 0.35, Tr(len / 2, 0, 0));
    const n = Math.max(1, Math.round(len / 3.2));
    for (let k = 0; k < n; k++) {
      const cx = (k + 0.5) * (len / n), dw = 1.2, dh = ground ? 3.0 : 2.6;
      b.box("dark", dw, dh, 0.06, Tr(cx, 0.1, 0.18));
      b.box("shutter", dw * 0.48, dh, 0.05, Tr(cx - dw * 0.27, 0.1, 0.24));
      b.box("shutter", dw * 0.48, dh, 0.05, Tr(cx + dw * 0.27, 0.1, 0.24));
      b.box("whiteStucco", dw + 0.3, 0.2, 0.14, Tr(cx, dh + 0.1, 0.22));
      b.box("whiteStucco", dw + 0.2, 0.5, 0.08, Tr(cx, dh + 0.3, 0.2)); // fanlight hood
    }
  };

  // ----------------------------------------------------------------- storeys
  let y = PLINTH;
  STOREYS.forEach((st, si) => {
    const ground = si === 0;
    for (const [x0, z0, x1, z1] of st.rects) {
      const w = x1 - x0, d = z1 - z0;
      // four faces: run frames (origin at the face's left end, +x along the face, +z outward)
      const faces = [
        [Tr(x0, y, z1), RY(0), w],          // south face, runs +x
        [Tr(x1, y, z1), RY(PI / 2), d],     // east face, runs -z
        [Tr(x1, y, z0), RY(PI), w],         // north face, runs -x
        [Tr(x0, y, z0), RY(-PI / 2), d],    // west face, runs +z
      ];
      for (const [tr, ry, len] of faces) b.with([tr, ry], () => {
        arcadeRun(len, st.h, ground);
        b.with([Tr(VER, 0, -VER)], () => innerWall(len - 2 * VER, st.h - 0.4, ground));
      });
      // verandah floor (marble-ish tiles) and the storey slab / ceiling
      b.box("marbleFloor", w - 0.2, 0.06, d - 0.2, Tr((x0 + x1) / 2, y, (z0 + z1) / 2));
      b.box("stucco", w - 2 * VER, st.h - 0.4, d - 2 * VER, Tr((x0 + x1) / 2, y, (z0 + z1) / 2)); // rooms (solid core)
      b.box("whiteStucco", w + 0.2, 0.3, d + 0.2, Tr((x0 + x1) / 2, y + st.h - 0.3, (z0 + z1) / 2));
    }
    y += st.h;
  });
  // roofs: pitched, hidden behind a deep balustrade with urn finials on the piers
  const roofTop = (rects, y0, pitch = 2.4) => {
    for (const [x0, z0, x1, z1] of rects) {
      const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const along = d > w;
      if (pitch > 0) b.add("roof", hipRoofGeo(along ? d - 1 : w - 1, along ? w - 1 : d - 1, pitch), Tr(cx, y0, cz), RY(along ? PI / 2 : 0));
      else b.box("gravel", w - 0.4, 0.06, d - 0.4, Tr(cx, y0, cz)); // flat terrace
      const rails = [[Tr(x0, y0, z1), RY(0), w], [Tr(x1, y0, z1), RY(PI / 2), d], [Tr(x1, y0, z0), RY(PI), w], [Tr(x0, y0, z0), RY(-PI / 2), d]];
      for (const [tr, ry, len] of rails) b.with([tr, ry], () => {
        b.box("whiteStucco", len, 0.35, 0.5, Tr(len / 2, 0, 0));
        b.with([Tr(0, 0.35, 0)], () => balustrade(b, "whiteStucco", len, 1.15, { hi }));
        const n = Math.max(1, Math.round(len / 3.2));
        for (let k = 0; k <= n; k++) {
          const x = (k * len) / n;
          b.box("whiteStucco", 0.5, 1.6, 0.5, Tr(x, 0.2, 0));
          b.add("whiteStucco", Geo.lathe([[0.001, 0], [0.16, 0.05], [0.22, 0.22], [0.12, 0.42], [0.08, 0.48], [0.12, 0.56], [0.001, 0.72]], hi ? 10 : 6), Tr(x, 1.8, 0));
        }
      });
    }
  };
  roofTop(STOREYS[0].rects, PLINTH + STOREYS[0].h + STOREYS[1].h, 0); // first-floor roof around the stepped-back top
  roofTop(STOREYS[2].rects, y, 3.0);
  // gable finials at the ends of the top ridge
  for (const z of [-12, 14]) b.add("whiteStucco", Geo.lathe([[0.2, 0], [0.2, 0.5], [0.3, 0.7], [0.1, 1.2], [0.15, 1.35], [0.001, 2.0]], 10), Tr(0, y + 3.0, z));

  // ----------------------------------------------------------------- entrance hall (ridge east-west)
  {
    const { x0, x1, z0, z1, h } = HALL, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const wallH = h - 2.2;
    b.box("paleStone", w, wallH, d, Tr(cx, PLINTH, cz)); // coursed ashlar
    // round-headed windows with tracery on the long (north) wall, between buttress pilasters
    for (let k = 0; k < 5; k++) {
      const x = x0 + 1.9 + k * ((w - 3.8) / 4);
      b.with([Tr(x, PLINTH + 1.2, z0 - 0.02), RY(PI)], () => {
        const win = Geo.openingPanel(1.9, 4.2, 0.3, pointedArch(1.3, 2.9, 0.65), SAMP);
        b.add("whiteStucco", win);
        b.box("glass", 1.3, 3.5, 0.03, Tr(0, 0, -0.08));
        b.box("whiteStucco", 0.06, 3.5, 0.08, Tr(0, 0, 0.02)); // mullion
        b.add("whiteStucco", Geo.lathe([[0.001, 0], [0.22, 0], [0.22, 0.05], [0.001, 0.05]], 10), Tr(0, 3.15, 0.04), RX(PI / 2)); // tracery roundel
      });
      b.box("paleStone", 0.5, wallH, 0.7, Tr(x + (w - 3.8) / 8, PLINTH, z0 - 0.1));
    }
    // pitched roof, ridge along x, gables to east and west with white bargeboards, rose window and finials
    const rh = 3.6, half = d / 2 + 0.6;
    const roofGeo = { p: [], n: [], u: [], i: [] };
    const pushQ = (A, B, C, D, n) => { const k = roofGeo.p.length / 3; roofGeo.p.push(...A, ...B, ...C, ...D); for (let q = 0; q < 4; q++) roofGeo.n.push(...n); roofGeo.u.push(0, 0, w + 1, 0, w + 1, half * 1.4, 0, half * 1.4); roofGeo.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const L = w / 2 + 0.5, sl = Math.hypot(rh, half);
    pushQ([-L, 0, half], [L, 0, half], [L, rh, 0], [-L, rh, 0], [0, half / sl, rh / sl]);
    pushQ([L, 0, -half], [-L, 0, -half], [-L, rh, 0], [L, rh, 0], [0, half / sl, -rh / sl]);
    b.add("roof", roofGeo, Tr(cx, PLINTH + wallH, cz));
    for (const sx of [-1, 1]) {
      const gx = cx + sx * (w / 2);
      // gable triangle
      const tri = Geo.slab([[-d / 2, 0], [d / 2, 0], [0, rh]], 0.4);
      b.add("paleStone", tri, Tr(gx, PLINTH + wallH, cz), RY(sx * PI / 2));
      // bargeboards
      for (const sz of [-1, 1]) b.box("whiteStucco", 0.12, 0.35, sl + 0.5, Tr(gx + sx * 0.25, PLINTH + wallH + rh / 2 - 0.1, cz + sz * half / 2), RX(sz * Math.atan2(rh, half)));
      // rose window
      b.add("whiteStucco", Geo.lathe([[0.55, 0], [0.75, 0], [0.75, 0.12], [0.55, 0.12]], hi ? 20 : 10), Tr(gx + sx * 0.22, PLINTH + wallH + 1.2, cz), M4.RZ(sx * PI / 2));
      b.add("glass", Geo.prism(0.56, 0.56, 0.02, hi ? 20 : 10), Tr(gx + sx * 0.2, PLINTH + wallH + 1.2, cz), M4.RZ(sx * PI / 2));
      for (let k = 0; k < 8; k++) b.box("whiteStucco", 0.04, 1.1, 0.04, Tr(gx + sx * 0.23, PLINTH + wallH + 0.65, cz), RX((k / 8) * PI));
      b.add("whiteStucco", Geo.lathe([[0.2, 0], [0.2, 0.4], [0.28, 0.6], [0.1, 1.0], [0.13, 1.15], [0.001, 1.8]], 10), Tr(gx, PLINTH + wallH + rh, cz));
    }
    // clerestory strip under the eaves
    for (let k = 0; k < 9; k++) b.box("glass", 0.9, 0.6, 0.04, Tr(x0 + 1.5 + k * ((w - 3) / 8), PLINTH + wallH - 0.9, z1 + 0.02));
  }

  // ----------------------------------------------------------------- porte cochere
  {
    const { x0, x1, z0, z1, h } = PORCH, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // north face: three round arches on ornamented columns, medallion over each
    b.with([Tr(x1, PLINTH, z0), RY(PI)], () => {
      const aw = w / 3;
      for (let k = 0; k < 3; k++) {
        const ax = aw * (k + 0.5);
        b.add("stucco", Geo.openingPanel(aw, h, 0.8, pointedArch(aw - 0.7, 2.8, (aw - 0.7) / 2), SAMP), Tr(ax, 0, 0));
        b.add("whiteStucco", Geo.lathe([[0.001, 0], [0.38, 0], [0.42, 0.06], [0.001, 0.1]], 16), Tr(ax, 2.8 + (aw - 0.7) / 2 + 0.75, 0.42), RX(PI / 2));
        b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.25, 0], [0.25, 0.03], [0.001, 0.03]], 16), Tr(ax, 2.8 + (aw - 0.7) / 2 + 0.75, 0.47), RX(PI / 2)); // H.H.A.K. medallion
        for (const sx of [-1, 1]) b.add("whiteStucco", Geo.lathe([[0.2, 0], [0.2, 0.3], [0.15, 0.4], [0.14, 2.3], [0.2, 2.45], [0.28, 2.8]], 12), Tr(ax + sx * (aw / 2 - 0.35), 0, 0.45));
      }
      b.box("whiteStucco", w + 0.6, 0.3, 1.2, Tr(w / 2, h, 0.1));
      b.with([Tr(0, h + 0.3, 0.3)], () => balustrade(b, "whiteStucco", w, 1.1, { hi }));
    });
    // east and west faces: wide four-centred carriage arches with tracery in the head
    for (const sx of [-1, 1]) b.with([Tr(cx + sx * w / 2, PLINTH, cz), RY(sx * PI / 2)], () => {
      b.add("stucco", Geo.openingPanel(d, h, 0.8, pointedArch(d - 2.4, 2.6, 1.6), SAMP), Tr(0, 0, 0));
      for (let k = -2; k <= 2; k++) b.box("whiteStucco", 0.06, 1.4, 0.06, Tr(k * 0.9, 2.7, 0.2));
      b.with([Tr(-d / 2, h + 0.3, 0.3)], () => balustrade(b, "whiteStucco", d, 1.1, { hi }));
      b.box("whiteStucco", d + 0.6, 0.3, 1.2, Tr(0, h, 0.1));
    });
    // buttresses with coping at the four corners, and corner pavilions with hipped tiled roofs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = cx + sx * (w / 2 + 0.2), pz = cz + sz * (d / 2 + 0.2);
      b.box("stucco", 1.8, h + 0.3, 1.8, Tr(px, PLINTH, pz));
      b.box("whiteStucco", 2.0, 0.2, 2.0, Tr(px, PLINTH + h + 0.3, pz));
      // pavilion: four columns, eave, hipped tile roof, finial
      for (const qx of [-0.7, 0.7]) for (const qz of [-0.7, 0.7]) b.add("whiteStucco", Geo.prism(0.1, 0.09, 1.8, 8), Tr(px + qx, PLINTH + h + 0.5, pz + qz));
      b.box("whiteStucco", 2.1, 0.15, 2.1, Tr(px, PLINTH + h + 2.3, pz));
      b.add("roof", hipRoofGeo(2.5, 2.5, 1.3), Tr(px, PLINTH + h + 2.45, pz));
      b.add("whiteStucco", Geo.lathe([[0.1, 0], [0.14, 0.25], [0.05, 0.5], [0.001, 0.8]], 8), Tr(px, PLINTH + h + 3.7, pz));
    }
    // porch ceiling and floor, the low stair up to the plinth and the three multifoil inner arches
    b.box("whiteStucco", w, 0.3, d, Tr(cx, PLINTH + h - 0.3, cz));
    b.box("gravel", w + 4, 0.05, d, Tr(cx, 0.0, cz));
    for (let k = 0; k < 4; k++) b.box("basalt", w - 1, 0.22, 0.4, Tr(cx, k * 0.22, z1 - 1.2 + k * 0.4));
  }

  // ----------------------------------------------------------------- forecourt: drive, lamps, fountain
  b.box("gravel", 12, 0.05, 40, Tr(0, 0.0, -66));
  for (let z = -84; z < -48; z += 8) for (const sx of [-1, 1]) {
    b.add("black", Geo.lathe([[0.12, 0], [0.12, 0.3], [0.07, 0.36], [0.05, 0.5], [0.045, 3.0], [0.08, 3.1]], 8), Tr(sx * 7, 0, z));
    b.add("lamp", lowGeoSphere(0.22), Tr(sx * 7, 3.3, z));
  }
  b.add("paleStone", Geo.lathe([[3.2, 0], [3.2, 0.5], [2.9, 0.55], [2.9, 0.2], [0.001, 0.2]], hi ? 32 : 16), Tr(0, 0, -62));
  b.add("water", Geo.prism(2.9, 2.9, 0.02, hi ? 32 : 16), Tr(0, 0.4, -62));
  b.add("paleStone", Geo.lathe([[0.5, 0], [0.3, 0.5], [0.25, 1.4], [0.9, 1.6], [0.9, 1.75], [0.15, 1.8], [0.001, 2.4]], 16), Tr(0, 0.2, -62));
  // Mahatma Gandhi bust on a pedestal by the entrance (the palace is now a Gandhi memorial)
  b.box("marble", 1.0, 1.4, 1.0, Tr(-9, 0, -50));
  figure(b, "bronze", -9, 1.4, -50, 0.5, hi);

  void kalashGeo; void rectOpening;
  const group = b.build(T, (k) => mats.get(k), "AgaKhan_Palace_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

function lowGeoSphere(r) {
  const prof = []; for (let k = 0; k <= 6; k++) { const a = -PI / 2 + (k / 6) * PI; prof.push([Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r]); }
  return Geo.lathe(prof, 8);
}

// Shinde Chhatri, Wanowrie: hyper-detailed procedural rebuild (v47), for the `wanowrie` map.
// The memorial of Mahadji Shinde (d. 1794) and the Shiva temple beside it, on their OpenStreetMap footprints:
//  - the Shiva temple: black-stone sanctum base and walls with niches, and a tall Bhumija-Nagara shikhara in
//    yellow sandstone: a beehive spire with chains of miniature spirelets, urushringas, amalaka and gilt kalash;
//    an antarala and a small pillared mukhamandapa facing east toward the chhatri;
//  - the chhatri hall (mandapa): yellow sandstone in the Anglo-Rajasthani manner, on a black plinth, pilastered
//    walls with two tiers of cusped arched windows glazed in coloured glass, a deep chhajja, a parapet lined with
//    carved stone figures, domed corner kiosks, a raised central dome over the samadhi, and the entrance porch;
//  - the linking passage, a Nandi, lamps and the forecourt paving.
// World coordinates of the wanowrie scene (metres, north = -z), y = 0 at the ground under the temple.
import { Builder, Geo, M4, cuspedArch, pointedArch, createMaterials } from "./heritage_kit.js?v=46.0";
import { shikhara, mandovara, mouldedBase, figure, chhatriKiosk, balustrade, kalashGeo, planRing } from "./temple_kit.js?v=47.0";

const { T: Tr, RY, RX, S } = M4;
const PI = Math.PI;

const TEMPLE = { cx: -8.2, cz: -3.65, a: 3.1 };      // sanctum centre and half-width
const HALL = { x0: 2.8, x1: 16.4, z0: -9.8, z1: 1.6 }; // chhatri hall
const PL = 1.3; // plinth height

export function buildShindeChhatri(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality });
  const hi = quality >= 1;
  const sand = mats.get("paleStone").clone(); sand.color.setHex(0xf6d9a4); mats.register("sandstone", sand);
  const sandFine = mats.get("templeStone").clone(); sandFine.color.setHex(0xf7d69c); mats.register("sandFine", sandFine);
  const blackStone = mats.get("basalt").clone(); blackStone.color.setHex(0x8a8580); mats.register("blackStone", blackStone);
  const stained = new T.MeshStandardMaterial({ color: 0x3a6fa8, emissive: 0x5a3a90, emissiveIntensity: 0.15, roughness: 0.2, metalness: 0.1 });
  mats.register("stained", stained); mats.nightOf(stained, 0.15, 1.4);
  const stainedR = new T.MeshStandardMaterial({ color: 0xb8342c, emissive: 0xb03a10, emissiveIntensity: 0.15, roughness: 0.2 });
  mats.register("stainedR", stainedR); mats.nightOf(stainedR, 0.15, 1.4);
  const b = new Builder();
  const SAMP = hi ? 32 : 14;

  // ----------------------------------------------------------------- Shiva temple
  b.with([Tr(TEMPLE.cx, 0, TEMPLE.cz)], () => {
    const a = TEMPLE.a;
    // jagati: broad stepped platform under sanctum + porch
    b.box("blackStone", 11, 3.0, 12.2, Tr(1.0, -2.6, 0));
    b.box("blackStone", 11.3, 0.14, 12.5, Tr(1.0, 0.26, 0));
    // adhisthana mouldings of the sanctum (offset plan)
    let y = 0.4;
    for (const [h, o] of [[0.3, 0.5], [0.22, 0.38], [0.25, 0.3], [0.18, 0.42], [0.35, 0.24]]) {
      b.add("blackStone", Geo.loftOut([planRing(a + o, y), planRing(a + o, y + h)], { smooth: false }));
      b.add("blackStone", Geo.loftOut([planRing(a + o, y + h), planRing(0.2, y + h)], { smooth: false }));
      y += h;
    }
    // walls: black stone with niches holding yellow-stone deities
    b.with([Tr(0, y, 0)], () => mandovara(b, { key: "blackStone", a, h: 4.6, hi, statueKey: "sandFine" }));
    y += 4.6;
    // the spire
    b.with([Tr(0, y, 0)], () => shikhara(b, { key: "sandFine", gold: "goldSmooth", a: a * 1.02, H: 17.5, levels: 11, hi, bhumija: true, kalashScale: 2.6 }));
    // door on the east face with a carved frame
    b.box("dark", 0.1, 2.5, 1.3, Tr(a * 1.14 + 0.02, 1.9, 0));
    for (let k = 0; k < 3; k++) b.box("sandFine", 0.14, 2.9 - k * 0.15, 0.18, Tr(a * 1.14 + 0.08, 1.9, (k % 2 ? 1 : -1) * (0.75 + k * 0.16)));
    b.box("sandFine", 0.18, 0.4, 2.1, Tr(a * 1.14 + 0.08, 4.4, 0));
    figure(b, "vermilion", a * 1.14 + 0.12, 4.42, 0, 0.18, hi); // Ganesha on the lintel (lalatabimba)
    // antarala + mukhamandapa: four carved pillars, a sloped chhajja and a small roof spire (sukanasa)
    b.with([Tr(a + 2.6, 1.5, 0)], () => {
      b.box("blackStone", 4.2, 0.2, 5.2, Tr(0, 0, 0));
      const pil = Geo.lathe([[0.22, 0], [0.22, 0.4], [0.16, 0.5], [0.16, 0.9], [0.2, 1.0], [0.13, 1.1], [0.13, 2.3], [0.18, 2.45], [0.26, 2.7], [0.3, 2.8]], 8, { phase: PI / 8 });
      for (const sx of [-1.6, 1.6]) for (const sz of [-2.1, 2.1]) b.add("sandFine", pil, Tr(sx, 0.2, sz));
      b.box("sandFine", 4.0, 0.4, 5.0, Tr(0, 3.0, 0));
      b.add("sandFine", Geo.lathe([[3.6, 0], [2.6, 0.6], [2.4, 0.7]], 4, { phase: PI / 4, smooth: false }), Tr(0, 3.4, 0));
      b.with([Tr(-0.4, 4.1, 0)], () => shikhara(b, { key: "sandFine", a: 1.5, H: 4.2, levels: 5, hi, flag: null, kalashScale: 2.0 }));
      // steps down to the court
      for (let k = 0; k < 5; k++) b.box("blackStone", 0.42, 1.3 - k * 0.26, 2.6, Tr(2.3 + k * 0.42, -1.3, 0));
    });
  });
  // Nandi facing the sanctum
  b.with([Tr(TEMPLE.cx + 10.2, 0.6, TEMPLE.cz), RY(PI)], () => {
    b.box("blackStone", 1.6, 0.6, 1.0, Tr(0, -0.6, 0));
    b.add("blackStone", Geo.lathe([[0.001, 0], [0.38, 0.1], [0.42, 0.5], [0.3, 0.75], [0.001, 0.8]], 12), Tr(0, 0, 0), M4.RZ(PI / 2), S(1.3, 1.0, 1.0));
    b.add("blackStone", Geo.lathe([[0.001, 0], [0.2, 0.05], [0.18, 0.35], [0.001, 0.42]], 10), Tr(-0.75, 0.55, 0), M4.RZ(PI / 2.4));
  });

  // ----------------------------------------------------------------- the chhatri hall
  const { x0, x1, z0, z1 } = HALL, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const H1 = 5.4, H2 = 4.0; // lower and upper registers
  // plinth with mouldings and a black-and-white chequer floor edge
  b.box("blackStone", W + 1.2, PL + 2.5, D + 1.2, Tr(cx, -2.5, cz));
  b.box("blackStone", W + 1.5, 0.16, D + 1.5, Tr(cx, PL - 0.16, cz));
  b.box("sandstone", W, H1 + H2, D, Tr(cx, PL, cz)); // solid core of the hall
  // facade treatment on all four sides
  const faces = [[Tr(x0, PL, z1), RY(0), W], [Tr(x1, PL, z1), RY(PI / 2), D], [Tr(x1, PL, z0), RY(PI), W], [Tr(x0, PL, z0), RY(-PI / 2), D]];
  for (const [tr, ry, len] of faces) b.with([tr, ry], () => {
    const nb = Math.max(2, Math.round(len / 2.6)), bw = len / nb;
    for (let k = 0; k < nb; k++) {
      const x = (k + 0.5) * bw;
      // lower register: tall cusped arch window with coloured glass and a carved hood
      b.add("sandFine", Geo.openingPanel(bw, H1, 0.35, cuspedArch(bw * 0.55, H1 * 0.5, bw * 0.3, 7, 0.08), SAMP), Tr(x, 0, 0.2));
      b.box(k % 2 ? "stainedR" : "stained", bw * 0.56, H1 * 0.78, 0.03, Tr(x, 0.0, 0.05));
      for (let m = 1; m < 4; m++) b.box("iron", 0.03, H1 * 0.78, 0.03, Tr(x - bw * 0.28 + m * bw * 0.14, 0, 0.08));
      b.box("sandFine", bw * 0.7, 0.18, 0.5, Tr(x, H1 * 0.84, 0.3)); // drip hood
      // jharokha-style balcony under each upper window
      b.box("sandFine", bw * 0.6, 0.18, 0.7, Tr(x, H1 + 0.05, 0.45));
      b.with([Tr(x - bw * 0.3, H1 + 0.23, 0.75)], () => balustrade(b, "sandFine", bw * 0.6, 0.6, { spacing: 0.22, hi }));
      for (let m = 0; m < 3; m++) b.add("sandFine", Geo.lathe([[0.05, 0], [0.12, 0.05], [0.06, 0.22]], 6), Tr(x - bw * 0.2 + m * bw * 0.2, H1 - 0.2, 0.6)); // brackets
      // upper register: pointed arch window
      b.add("sandFine", Geo.openingPanel(bw, H2, 0.35, pointedArch(bw * 0.45, H2 * 0.5, bw * 0.27), SAMP), Tr(x, H1, 0.2));
      b.box("stained", bw * 0.46, H2 * 0.8, 0.03, Tr(x, H1, 0.05));
      // pilasters with bell capitals between bays
      b.box("sandFine", 0.34, H1 + H2, 0.5, Tr(k * bw, 0, 0.25));
      b.add("sandFine", Geo.lathe([[0.2, 0], [0.32, 0.25], [0.35, 0.35]], 8, { phase: PI / 4 }), Tr(k * bw, H1 - 0.35, 0.35));
    }
    b.box("sandFine", 0.34, H1 + H2, 0.5, Tr(len, 0, 0.25));
    // mouldings: plinth band, floor band, chhajja
    b.box("sandFine", len + 0.4, 0.3, 0.7, Tr(len / 2, 0, 0.3));
    b.box("sandFine", len + 0.3, 0.2, 0.6, Tr(len / 2, H1 - 0.1, 0.3));
    b.add("sandFine", Geo.slab([[0, 0], [1.2, -0.45], [1.2, -0.55], [0, -0.2]], len + 1.4), Tr(-0.7, H1 + H2 + 0.15, 0.35), RY(-PI / 2), M4.RY(0));
  });
  // chhajja all round (sloping eave slab) and parapet with statues
  const top = PL + H1 + H2;
  b.box("sandFine", W + 0.6, 0.35, D + 0.6, Tr(cx, top + 0.3, cz));
  const rails = [[Tr(x0 - 0.2, top + 0.65, z1 + 0.2), RY(0), W + 0.4], [Tr(x1 + 0.2, top + 0.65, z1 + 0.2), RY(PI / 2), D + 0.4], [Tr(x1 + 0.2, top + 0.65, z0 - 0.2), RY(PI), W + 0.4], [Tr(x0 - 0.2, top + 0.65, z0 - 0.2), RY(-PI / 2), D + 0.4]];
  for (const [tr, ry, len] of rails) b.with([tr, ry], () => {
    balustrade(b, "sandFine", len, 1.0, { spacing: 0.32, hi });
    const n = Math.max(2, Math.round(len / 1.3));
    for (let k = 0; k <= n; k++) {
      const x = (k * len) / n;
      b.box("sandFine", 0.4, 1.15, 0.4, Tr(x, 0, 0));
      figure(b, "sandFine", x, 1.15, 0, 0.55, hi); // the carved figures along the roof edge
    }
  });
  // corner kiosks and the central dome over the samadhi
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chhatriKiosk(b, { key: "sandFine", x: cx + sx * (W / 2 - 0.9), y: top + 0.65, z: cz + sz * (D / 2 - 0.9), size: 1.8, h: 2.0, hi });
  b.with([Tr(cx, top + 0.65, cz)], () => {
    b.add("sandFine", Geo.prism(2.6, 2.6, 1.6, 8, { phase: PI / 8, smooth: false }));
    for (let k = 0; k < 8; k++) b.with([RY((k / 8) * 2 * PI + PI / 8)], () => b.add("sandFine", Geo.openingPanel(1.8, 1.5, 0.2, pointedArch(0.9, 0.6, 0.45), 16), Tr(2.42, 0, 0), RY(PI / 2)));
    const dome = []; for (let k = 0; k <= 14; k++) { const t = k / 14, ang = t * PI / 2; dome.push([Math.max(0.001, Math.cos(ang) * 2.5 * (1 + 0.1 * Math.sin(t * PI))), 1.6 + Math.sin(ang) * 2.9]); }
    b.add("sandFine", Geo.lathe(dome, hi ? 32 : 16));
    b.add("sandFine", Geo.lathe([[0.001, 0], [0.5, 0.05], [0.6, 0.25], [0.3, 0.45], [0.001, 0.5]], 16), Tr(0, 4.45, 0)); // inverted lotus
    b.add("goldSmooth", kalashGeo(), Tr(0, 4.9, 0), S(1.6));
  });
  // entrance porch on the north face: steps, two columns, a cusped arch and a small dome
  b.with([Tr(cx, 0, z0 - 1.6)], () => {
    for (let k = 0; k < 5; k++) b.box("blackStone", 3.4, PL - k * 0.26, 0.4, Tr(0, 0, -1.6 - k * 0.4 + 0.8));
    b.box("blackStone", 3.6, PL, 3.0, Tr(0, 0, 0.5));
    b.add("sandFine", Geo.openingPanel(3.6, 4.6, 0.5, cuspedArch(2.2, 2.6, 1.1, 9, 0.09), SAMP), Tr(0, PL, -0.9), RY(PI));
    for (const sx of [-1, 1]) b.add("sandFine", Geo.lathe([[0.2, 0], [0.2, 0.4], [0.14, 0.5], [0.14, 2.3], [0.2, 2.45], [0.26, 2.7]], 10), Tr(sx * 1.25, PL, -1.3));
    b.box("sandFine", 3.9, 0.3, 3.2, Tr(0, PL + 4.6, 0.4));
    chhatriKiosk(b, { key: "sandFine", y: PL + 4.9, z: 0.4, size: 2.2, h: 1.6, hi });
  });
  // passage linking hall and temple porch
  b.box("blackStone", 3.2, 1.5, 4.6, Tr(0.4, 0, -4.3));
  b.box("sandstone", 3.2, 3.6, 0.35, Tr(0.4, 1.5, -6.5));
  b.box("sandstone", 3.2, 3.6, 0.35, Tr(0.4, 1.5, -2.1));
  b.box("sandFine", 3.6, 0.3, 4.9, Tr(0.4, 5.1, -4.3));
  // forecourt: black-and-white chequered paving, lamp posts
  b.box("marbleFloor", 34, 0.04, 30, Tr(2, 0.0, -4));
  for (const [lx, lz] of [[-14, -16], [-14, 9], [20, -16], [20, 9], [3, -17], [3, 10]]) {
    b.add("black", Geo.lathe([[0.12, 0], [0.12, 0.3], [0.07, 0.36], [0.05, 0.5], [0.045, 2.8], [0.08, 2.9]], 8), Tr(lx, 0, lz));
    b.add("lamp", Geo.lathe([[0.08, 0], [0.18, 0.1], [0.18, 0.4], [0.02, 0.6]], 6), Tr(lx, 2.9, lz));
  }
  void mouldedBase; void RX;
  const group = b.build(T, (k) => mats.get(k), "Shinde_Chhatri_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

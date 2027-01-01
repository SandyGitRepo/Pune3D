// Sarasbaug Ganpati (Talyatla Ganpati) temple: hyper-detailed procedural rebuild (v48.2), for the `south` map.
// Built by Sawai Madhavrao Peshwa in 1784 on the island of the Parvati lake (the lake is now the Sarasbaug garden
// and the island a raised platform reached by wide steps). The 1969-77 renovation gave it the present form:
//  - garbhagriha with the Siddhivinayak idol, under a 36 ft (~11 m) Maratha shikhara studded with tiers of small
//    arched niches (68 arches, carved with bow-and-arrow and serpent motifs);
//  - red-painted pillars and cusped (multifoil) arches in the sabhamandap in front, with two side halls;
//  - marble floor and steps, hanging lanterns and bells, a mushak (Ganesha's mouse) facing the sanctum,
//    elephants flanking the steps and deity figures in the wall niches.
// Local frame: y = 0 is the court floor, origin = sanctum centre, the door faces +z (the loader turns it east).
import { Builder, Geo, M4, createMaterials, cuspedArch, lowGeo } from "./heritage_kit.js?v=46.0";
import { shikhara, mandovara, planRing, figure, chhatriKiosk, kalashGeo, flagGeo } from "./temple_kit.js?v=47.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;

export function buildSarasbaugTemple(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality });
  const hi = quality >= 1;
  const red = mats.get("templeStone").clone(); red.color.setHex(0xc0553a); mats.register("sbRed", red);
  const redDeep = mats.get("templeStone").clone(); redDeep.color.setHex(0x9c3a26); mats.register("sbRedDeep", redDeep);
  const lime = mats.get("templeStone").clone(); lime.color.setHex(0xf6efe2); mats.register("sbLime", lime);
  const pillarRed = new T.MeshStandardMaterial({ color: 0xa3281c, roughness: 0.55, metalness: 0 }); mats.register("sbPillar", pillarRed);
  const b = new Builder();
  const A = 2.7;            // sanctum half-width (wall line)
  const PL = 0.9;           // platform height above the court

  // ---- platform (jagati): moulded basalt base, marble top, wide marble steps on three sides of the hall
  const pw = 17, pd0 = -5.2, pd1 = 15.5;   // platform x -8.5..8.5, z -5.2..15.5
  const pc = (pd0 + pd1) / 2, pdd = pd1 - pd0;
  b.box("basalt", pw, PL, pdd, Tr(0, 0, pc));
  for (const [y, h, o] of [[0, 0.18, 0.18], [0.18, 0.12, 0.08], [PL - 0.16, 0.16, 0.12]]) b.box("basalt", pw + o * 2, h, pdd + o * 2, Tr(0, y, pc));
  b.box("marbleFloor", pw - 0.1, 0.03, pdd - 0.1, Tr(0, PL, pc));
  // front steps (toward +z) and side steps into the side halls
  for (let k = 0; k < 4; k++) b.box("marble", 7.2, PL - k * 0.225, 0.34, Tr(0, 0, pd1 + 0.17 + k * 0.34));
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) b.box("marble", 0.34, PL - k * 0.225, 4.2, Tr(sx * (pw / 2 + 0.17 + k * 0.34), 0, 9.5));

  // ---- garbhagriha: stepped plinth, pilastered wall with niches, shikhara with tiers of arched niches
  const y0 = PL;
  b.with([Tr(0, y0, 0)], () => {
    let y = 0;
    for (const [h, o, k] of [[0.22, 0.42, "basalt"], [0.16, 0.32, "sbLime"], [0.24, 0.26, "sbRed"], [0.12, 0.36, "sbLime"], [0.26, 0.2, "sbRed"]]) {
      b.add(k, Geo.loftOut([planRing(A + o, y), planRing(A + o, y + h)], { smooth: false }));
      b.add(k, Geo.loftOut([planRing(A + o, y + h), planRing(0.2, y + h)], { smooth: false }));
      y += h;
    }
    const wallH = 4.2;
    b.with([Tr(0, y, 0), RY(-PI / 2)], () => mandovara(b, { key: "sbRed", a: A, h: wallH, hi, statueKey: "sbLime" }));
    // a lime band with a running relief frieze of serpents (naga coils) at the top of the wall
    for (let f = 0; f < 4; f++) b.with([RY((f / 4) * 2 * PI)], () => {
      const n = hi ? 9 : 5;
      for (let k = 0; k < n; k++) {
        const zz = -A * 0.9 + (k + 0.5) * (1.8 * A) / n;
        b.add("sbLime", Geo.lathe([[0.001, 0], [0.09, 0.02], [0.07, 0.1], [0.001, 0.14]], 6), Tr(A * 1.15 + 0.02, y + wallH - 0.62, zz), RZ(-PI / 2), S(1, 1, 1.6));
      }
    });
    y += wallH;
    // shikhara, 11 m: red with lime mouldings, amalaka, gilt kalash and saffron flag
    b.with([Tr(0, y, 0)], () => shikhara(b, { key: "sbRed", gold: "gold", a: A * 1.02, H: 11, levels: 9, hi, kalashScale: 2.4 }));
    // tiers of small arched niches all round the spire (the "68 arches"), each a lime cusped arch with a dark recess
    // and a bow-and-arrow relief on alternate tiers
    const archG = Geo.openingPanel(0.62, 0.78, 0.08, cuspedArch(0.42, 0.36, 0.22, 5, 0.05), hi ? 24 : 12);
    let count = 0;
    for (let t = 0; t < 4; t++) {
      const frac = 0.08 + t * 0.2, aa = A * 1.02 * (1 - 0.6 * Math.pow(frac, 1.7)), per = Math.max(2, 5 - t);
      for (let f = 0; f < 4; f++) b.with([RY((f / 4) * 2 * PI)], () => {
        for (let k = 0; k < per; k++) {
          if (count >= 68) return;
          const zz = (k - (per - 1) / 2) * (aa * 1.5 / per) * 1.15, xx = aa * 1.1 + 0.08, yy = y + frac * 11;
          b.add("sbLime", archG, Tr(xx, yy, zz), RY(PI / 2));
          b.box("dark", 0.04, 0.5, 0.36, Tr(xx - 0.05, yy + 0.02, zz));
          if (t % 2 === 0) { // bow and arrow
            b.add("gold", Geo.tube([[0, 0.1, -0.12], [0, 0.25, -0.05], [0, 0.28, 0.05], [0, 0.1, 0.13]].map(([a0, a1, a2]) => [a0, a1, a2]), 0.012, 4), Tr(xx + 0.02, yy + 0.05, zz));
            b.box("gold", 0.02, 0.012, 0.3, Tr(xx + 0.02, yy + 0.2, zz));
          } else { // serpent: a rising coil
            const coil = []; for (let s = 0; s <= 10; s++) { const a = s * 0.9; coil.push([0, 0.08 + s * 0.045, Math.sin(a) * 0.07]); }
            b.add("sbLime", Geo.tube(coil, 0.018, 4), Tr(xx + 0.03, yy, zz));
          }
          count++;
        }
      });
    }
    // door on +z: silver-clad frame, Ganesha relief on the lintel, dwarapalas either side
    const fz = A * 1.14 + 0.03, dh = 2.5;
    b.box("dark", 1.2, dh, 0.1, Tr(0, 0, fz));
    b.box("silver", 1.55, 0.18, 0.18, Tr(0, dh, fz + 0.05));
    for (const sx of [-1, 1]) b.box("silver", 0.18, dh + 0.18, 0.18, Tr(sx * 0.69, 0, fz + 0.05));
    b.with([Tr(0, dh + 0.2, fz + 0.1)], () => ganeshaRelief(b, 0.55));
    for (const sx of [-1, 1]) figure(b, "sbLime", sx * 1.25, 0.05, fz + 0.25, 0.95, hi);
    b.add("marble", Geo.box(1.3, 0.2, 0.6), Tr(0, -0.05, fz + 0.3));
  });

  // ---- sabhamandap: 3 x 4 bays of red pillars with cusped arches, flat lime roof with parapet and corner kiosks
  const hx = 5.6, hz0 = A * 1.15 + 0.2, hz1 = 14.6, colH = 3.9;
  const cols = [-hx, -hx / 3, hx / 3, hx];
  const rows = [hz0 + 0.3, hz0 + (hz1 - hz0) * 0.36, hz0 + (hz1 - hz0) * 0.68, hz1];
  const pillar = Geo.lathe([[0.26, 0], [0.26, 0.35], [0.2, 0.45], [0.17, 0.6], [0.17, 0.9], [0.22, 1.0], [0.15, 1.12], [0.14, colH - 0.75],
    [0.2, colH - 0.6], [0.14, colH - 0.45], [0.22, colH - 0.2], [0.3, colH]], hi ? 12 : 8, { phase: PI / 12 });
  const base = Geo.box(0.62, 0.35, 0.62);
  for (const x of cols) for (const z of rows) {
    b.add("marble", base, Tr(x, PL, z));
    b.add("sbPillar", pillar, Tr(x, PL + 0.02, z));
    b.add("gold", Geo.lathe([[0.001, 0], [0.2, 0.02], [0.24, 0.1], [0.001, 0.12]], 8), Tr(x, PL + 0.95, z)); // brass band
  }
  // cusped arches between the pillars on the outer lines (long sides and front)
  const arch = (w) => Geo.openingPanel(w, 1.5, 0.3, cuspedArch(w - 0.5, 0.35, (w - 0.5) / 2, 7, 0.09), hi ? 40 : 18);
  const archTop = PL + colH - 1.5;
  for (let k = 0; k < rows.length - 1; k++) {
    const w = rows[k + 1] - rows[k], zc = (rows[k] + rows[k + 1]) / 2;
    for (const sx of [-1, 1]) b.add("sbRedDeep", arch(w), Tr(sx * hx, archTop, zc), RY(PI / 2));
  }
  for (let k = 0; k < cols.length - 1; k++) {
    const w = cols[k + 1] - cols[k];
    b.add("sbRedDeep", arch(w), Tr((cols[k] + cols[k + 1]) / 2, archTop, hz1));
  }
  // beam, lime cornice bands, roof slab, parapet with a row of small arches and kalash finials, corner kiosks
  const roofY = PL + colH;
  b.box("sbRed", hx * 2 + 0.7, 0.45, hz1 - hz0 + 0.7, Tr(0, roofY, (hz0 + hz1) / 2));
  b.box("sbLime", hx * 2 + 1.1, 0.14, hz1 - hz0 + 1.1, Tr(0, roofY + 0.45, (hz0 + hz1) / 2));
  b.box("sbLime", hx * 2 + 1.5, 0.12, hz1 - hz0 + 1.5, Tr(0, roofY + 0.59, (hz0 + hz1) / 2));
  const pp = [[-hx - 0.6, hz1 + 0.6, hx + 0.6, hz1 + 0.6], [-hx - 0.6, hz0 - 0.3, -hx - 0.6, hz1 + 0.6], [hx + 0.6, hz0 - 0.3, hx + 0.6, hz1 + 0.6]];
  const mini = Geo.openingPanel(0.5, 0.7, 0.18, cuspedArch(0.34, 0.2, 0.17, 5, 0.04), hi ? 16 : 10);
  for (const [x0, z0, x1, z1] of pp) {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0) - PI / 2;
    b.with([Tr(x0, roofY + 0.71, z0), RY(ang)], () => {
      const n = Math.floor(len / 0.5);
      for (let k = 0; k < n; k++) b.add("sbLime", mini, Tr(0.25 + k * (len / n), 0, 0));
      b.box("sbLime", len, 0.12, 0.26, Tr(len / 2, 0.7, 0));
      for (let k = 0; k <= Math.floor(len / 1.6); k++) b.add("gold", kalashGeo(), Tr(k * (len / Math.floor(len / 1.6)), 0.82, 0), S(0.4));
    });
  }
  for (const sx of [-1, 1]) for (const z of [hz0 + 0.2, hz1 + 0.4])
    chhatriKiosk(b, { key: "sbLime", domeKey: "sbRed", goldKey: "gold", x: sx * (hx + 0.3), y: roofY + 0.71, z, size: 1.5, h: 1.5, hi });
  // a low ribbed dome over the centre of the hall
  b.add("sbRed", Geo.lathe([[2.4, 0], [2.35, 0.35], [2.0, 1.0], [1.3, 1.55], [0.5, 1.85], [0.001, 1.9]], hi ? 32 : 16), Tr(0, roofY + 0.71, (hz0 + hz1) / 2));
  b.add("gold", kalashGeo(), Tr(0, roofY + 2.6, (hz0 + hz1) / 2), S(1.6));

  // ---- side halls: lower, three bays each, opening onto the side steps
  for (const sx of [-1, 1]) {
    const x0 = sx * (hx + 0.7), x1 = sx * 8.2, zA = 6.0, zB = 13.0, h2 = 3.2;
    for (const x of [x1]) for (const z of [zA, (zA + zB) / 2, zB]) { b.add("marble", base, Tr(x, PL, z)); b.add("sbPillar", pillar, Tr(x, PL, z), S(0.9, h2 / colH, 0.9)); }
    b.box("sbRed", Math.abs(x1 - x0) + 0.6, 0.4, zB - zA + 0.6, Tr((x0 + x1) / 2, PL + h2, (zA + zB) / 2));
    b.box("sbLime", Math.abs(x1 - x0) + 0.9, 0.12, zB - zA + 0.9, Tr((x0 + x1) / 2, PL + h2 + 0.4, (zA + zB) / 2));
    for (let k = 0; k < 2; k++) {
      const zc = zA + (k + 0.5) * (zB - zA) / 2;
      b.add("sbRedDeep", Geo.openingPanel(3.5, 1.3, 0.25, cuspedArch(3.0, 0.3, 1.5, 7, 0.08), hi ? 36 : 16), Tr(x1, PL + h2 - 1.3, zc), RY(PI / 2));
    }
  }

  // ---- lanterns and bells hanging in the hall
  const lantern = Geo.lathe([[0.001, 0], [0.12, 0.05], [0.16, 0.2], [0.12, 0.38], [0.05, 0.45], [0.001, 0.47]], 8);
  for (const x of [-hx * 2 / 3, 0, hx * 2 / 3]) for (const z of [rows[1] - 1.5, rows[2] - 1.5, rows[3] - 1.5]) {
    b.add("iron", Geo.prism(0.01, 0.01, 0.9, 4), Tr(x, roofY - 0.9, z));
    b.add("bulb", lantern, Tr(x, roofY - 1.37, z));
  }
  for (const sx of [-1, 1]) b.add("bronze", Geo.lathe([[0.001, 0], [0.24, 0.03], [0.19, 0.28], [0.1, 0.45], [0.001, 0.5]], 12), Tr(sx * 1.1, roofY - 1.1, hz1 - 0.4));

  // ---- sculpture: the mushak facing the sanctum, elephants flanking the front steps
  b.with([Tr(0, PL + 0.03, rows[1] + 0.8), RY(PI)], () => mushak(b));
  for (const sx of [-1, 1]) b.with([Tr(sx * 4.4, 0, pd1 + 0.9), RY(sx > 0 ? -0.15 : 0.15)], () => elephant(b, hi));

  // ---- toran strings with small saffron and white flags, from the spire to the hall roof corners
  const top = [0, y0 + 0.55 + 4.2 + 8.5, 0];
  const flag = flagGeo(0.28, 0.18);
  for (const [tx, tz] of [[-hx - 0.6, hz1 + 0.6], [hx + 0.6, hz1 + 0.6], [-hx - 0.6, hz0 - 0.3], [hx + 0.6, hz0 - 0.3], [-6, -4.8], [6, -4.8]]) {
    const end = [tx, roofY + 1.4, tz], pts = [];
    for (let s = 0; s <= 12; s++) { const t = s / 12; pts.push([top[0] + (end[0] - top[0]) * t, top[1] + (end[1] - top[1]) * t - Math.sin(t * PI) * 0.9, top[2] + (end[2] - top[2]) * t]); }
    b.add("iron", Geo.tube(pts, 0.012, 3, { capStart: false, capEnd: false }));
    for (let s = 1; s < 12; s++) b.add(s % 2 ? "saffron" : "cloth", flag, Tr(pts[s][0], pts[s][1] - 0.2, pts[s][2]), RY(Math.atan2(end[0] - top[0], end[2] - top[2]) + PI / 2));
  }

  const group = b.build(T, (k) => mats.get(k), "Sarasbaug_Temple_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

// Ganesha relief over the door: seated figure with belly, four arms, elephant head, trunk curling right
function ganeshaRelief(b, s) {
  b.with([S(s)], () => {
    b.add("gold", Geo.lathe([[0.001, 0], [0.5, 0.05], [0.52, 0.12], [0.001, 0.16]], 16), Tr(0, 0, 0), RX(PI / 2)); // lotus seat
    b.add("vermilion", lowGeo.sphere(0.34, 10, 8), Tr(0, 0.42, 0.05), S(1, 1.05, 0.7));            // belly
    b.add("vermilion", lowGeo.sphere(0.26, 10, 8), Tr(0, 0.86, 0.02), S(1.1, 1, 0.8));             // head
    for (const sx of [-1, 1]) b.add("vermilion", lowGeo.sphere(0.2, 8, 6), Tr(sx * 0.3, 0.9, -0.02), S(0.4, 1.1, 0.9)); // ears
    b.add("vermilion", Geo.tube([[0, 0.78, 0.2], [0.02, 0.6, 0.27], [0.1, 0.48, 0.28], [0.18, 0.5, 0.25]], 0.055, 6), Tr(0, 0, 0)); // trunk, right-turned
    for (const sx of [-1, 1]) for (const [ay, ar] of [[0.55, 0.5], [0.75, 0.9]])
      b.add("vermilion", Geo.prism(0.05, 0.04, 0.32, 6), Tr(sx * 0.32, ay, 0), RZ(-sx * ar));
    b.add("gold", Geo.lathe([[0.001, 0], [0.14, 0.02], [0.1, 0.2], [0.001, 0.32]], 10), Tr(0, 1.06, 0)); // crown
  });
}

// Ganesha's mouse, with a modak between its front paws
function mushak(b) {
  b.add("bronze", lowGeo.sphere(0.32, 12, 8), Tr(0, 0.3, 0), S(0.75, 0.8, 1.2));
  b.add("bronze", lowGeo.sphere(0.18, 10, 8), Tr(0, 0.5, 0.36), S(0.85, 0.85, 1.2));
  b.add("bronze", Geo.lathe([[0.08, 0], [0.04, 0.14], [0.001, 0.2]], 8), Tr(0, 0.48, 0.52), RX(PI / 2));
  for (const sx of [-1, 1]) b.add("bronze", lowGeo.sphere(0.07, 8, 6), Tr(sx * 0.11, 0.66, 0.32), S(1, 1, 0.4));
  b.add("bronze", Geo.tube([[0, 0.2, -0.35], [0, 0.1, -0.6], [0.15, 0.05, -0.8]], 0.03, 5));
  b.add("gold", Geo.lathe([[0.001, 0], [0.06, 0.02], [0.05, 0.07], [0.001, 0.12]], 8), Tr(0, 0.2, 0.52));
  b.box("marble", 0.8, 0.08, 1.3, Tr(0, -0.03, 0));
}

// a caparisoned stone elephant standing on a pedestal, trunk lowered
function elephant(b, hi) {
  const sd = hi ? 12 : 8;
  b.box("basalt", 1.6, 0.6, 2.6);
  b.box("marble", 1.7, 0.08, 2.7, Tr(0, 0.6, 0));
  b.with([Tr(0, 0.68, 0)], () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add("sbLime", Geo.lathe([[0.2, 0], [0.19, 0.6], [0.2, 0.9]], sd), Tr(sx * 0.4, 0, sz * 0.7));
    b.add("sbLime", lowGeo.sphere(0.7, sd, 10), Tr(0, 1.35, 0), S(0.85, 0.75, 1.35));                 // body
    b.add("redCloth", lowGeo.sphere(0.72, sd, 10), Tr(0, 1.4, 0), S(0.88, 0.5, 1.0));                // caparison
    b.add("sbLime", lowGeo.sphere(0.45, sd, 8), Tr(0, 1.75, 1.05), S(0.95, 1, 0.9));                 // head
    for (const sx of [-1, 1]) b.add("sbLime", Geo.box(0.06, 0.6, 0.5), Tr(sx * 0.42, 1.45, 1.0), RY(sx * 0.4)); // ears
    b.add("sbLime", Geo.tube([[0, 1.6, 1.42], [0, 1.2, 1.55], [0, 0.6, 1.5], [0, 0.25, 1.62]], 0.13, 8)); // trunk
    for (const sx of [-1, 1]) b.add("marble", Geo.tube([[sx * 0.2, 1.45, 1.35], [sx * 0.26, 1.3, 1.65], [sx * 0.22, 1.35, 1.85]], 0.04, 6)); // tusks
    b.add("gold", Geo.lathe([[0.001, 0], [0.16, 0.05], [0.12, 0.15], [0.001, 0.2]], 10), Tr(0, 2.15, 1.0)); // head ornament
  });
}

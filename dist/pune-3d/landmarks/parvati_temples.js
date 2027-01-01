// Parvati Hill temples: hyper-detailed procedural rebuild (v47), for the `south` map.
// Peshwa Nanasaheb's temple complex of 1749 on the summit (about 640 m above sea level). Each shrine of the old
// model is rebuilt in place, on the same plinth footprint, in the Maratha Devali-Nagara manner:
//  - Shri Devdeveshwar (Shiva), the principal temple: a jagati platform of black trap, moulded adhisthana,
//    pilastered walls with deity niches, a curvilinear shikhara with urushringas and karnashringas, amalaka and a
//    gilt kalash with a saffron flag; a pillared sabhamandap with a stepped Maratha roof, and the Nandi mandap in
//    front with its own small dome;
//  - the four corner shrines of the panchayatan, the Vishnu and Vitthal temples, two smaller outer shrines and the
//    Kartikeya temple at the west end of the summit, with a deepmala (lamp tower) inside the east gate.
// World coordinates of the south scene (metres, north = -z). Each temple stands on the lowest ground under its
// plinth, read from the terrain height function passed in by the loader.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=46.0";
import { shikhara, mandovara, planRing, chhatriKiosk, kalashGeo, figure } from "./temple_kit.js?v=47.0";

const { T: Tr, RY, S } = M4;
const PI = Math.PI;

// plinth rect [x0, z0, x1, z1] (the old model's), sanctum centre, half-width, spire height, mandapa depth, facing.
// Layout read from the old model: the Devdeveshwar panchayatan sits inside the walled court (x -539..-500,
// z 152..186), facing east to the gate, with the Nandi pavilion in front and four corner shrines; the Vishnu and
// Vitthal temples stand on long plinths to the south-west, the Kartikeya temple at the west end of the summit.
// Which deity each of the smaller outer shrines holds is approximate.
export const PARVATI_TEMPLES = [
  { id: "devdeveshwar", rect: [-524.6, 166.4, -517.1, 175.9], sanctum: [-522.4, 171.15], a: 2.9, H: 12.5, mandapa: 0, face: "x", main: true, noSteps: true }, // the Nandi pavilion plinth abuts it
  { id: "corner-nw", rect: [-536.9, 180.0, -532.7, 184.2], sanctum: [-534.8, 182.1], a: 1.6, H: 4.4, face: "x" },
  { id: "corner-ne", rect: [-506.3, 180.0, -502.1, 184.2], sanctum: [-504.2, 182.1], a: 1.6, H: 4.4, face: "x" },
  { id: "corner-se", rect: [-506.3, 154.4, -502.1, 158.6], sanctum: [-504.2, 156.5], a: 1.6, H: 4.4, face: "x" },
  { id: "corner-sw", rect: [-536.9, 154.4, -532.7, 158.6], sanctum: [-534.8, 156.5], a: 1.6, H: 4.4, face: "x" },
  { id: "vitthal", rect: [-558.4, 190.1, -548.1, 206.8], sanctum: [-553.25, 195.4], a: 3.5, H: 11.5, mandapa: 4.6, face: "z" },
  { id: "vishnu", rect: [-570.7, 190.1, -560.8, 206.8], sanctum: [-565.75, 195.6], a: 3.4, H: 10.2, mandapa: 4.4, face: "z" },
  { id: "shrine-s", rect: [-530.0, 190.9, -515.7, 198.7], sanctum: [-522.85, 194.8], a: 2.5, H: 6.8, face: "z" },
  { id: "shrine-sw", rect: [-562.4, 208.3, -546.4, 214.4], sanctum: [-554.4, 211.4], a: 1.9, H: 5.2, face: "z" },
  { id: "kartikeya", rect: [-625.7, 271.4, -610.9, 284.7], sanctum: [-618.3, 278.05], a: 4.2, H: 12.5, face: "z", main: true },
];
export const NANDI_MANDAP = { rect: [-518.6, 163.9, -509.4, 174.7], c: [-514.0, 169.3] };
export const DEEPMALA = [-503.95, 163.35]; // where the old model has its lamp tower, inside the east gate

export function buildParvatiTemples(T, { quality = 1, groundH } = {}) {
  const mats = createMaterials(T, { quality });
  const hi = quality >= 1;
  const stone = mats.get("basalt").clone(); stone.color.setHex(0xd6cdc0); mats.register("templeGrey", stone);
  const spire = mats.get("templeStone").clone(); spire.color.setHex(0xe4ddd0); mats.register("spireLime", spire);
  const b = new Builder();
  const gmin = (x0, z0, x1, z1) => {
    if (!groundH) return 0;
    let m = Infinity;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) m = Math.min(m, groundH(x0 + ((x1 - x0) * i) / 4, z0 + ((z1 - z0) * j) / 4));
    return Number.isFinite(m) ? m : 0;
  };

  const temple = (t) => {
    const [x0, z0, x1, z1] = t.rect, gy = gmin(x0, z0, x1, z1);
    const [sx, sz] = t.sanctum, a = t.a, fx = t.face === "x";
    const front = fx ? x1 - sx : z1 - sz; // sanctum centre to the front edge of the platform
    // jagati: the platform, reaching down into the slope
    b.box("basalt", x1 - x0, 4.0, z1 - z0, Tr((x0 + x1) / 2, gy - 3.2, (z0 + z1) / 2));
    b.box("basalt", x1 - x0 + 0.3, 0.16, z1 - z0 + 0.3, Tr((x0 + x1) / 2, gy + 0.8, (z0 + z1) / 2));
    const y0 = gy + 0.96;
    b.with([Tr(sx, y0, sz), RY(fx ? PI / 2 : 0)], () => { // local +z = the door side
      let y = 0;
      for (const [h, o] of [[0.28, 0.45], [0.2, 0.34], [0.24, 0.26], [0.16, 0.38], [0.3, 0.2]]) {
        b.add("templeGrey", Geo.loftOut([planRing(a + o, y), planRing(a + o, y + h)], { smooth: false }));
        b.add("templeGrey", Geo.loftOut([planRing(a + o, y + h), planRing(0.2, y + h)], { smooth: false }));
        y += h;
      }
      const wallH = a * 1.05;
      b.with([Tr(0, y, 0), RY(-PI / 2)], () => mandovara(b, { key: "templeGrey", a, h: wallH, hi: hi && !!t.main, statueKey: "templeGrey" })); // door face toward +z
      y += wallH;
      b.with([Tr(0, y, 0)], () => shikhara(b, { key: "spireLime", gold: "gold", a: a * 1.02, H: t.H, levels: Math.round(t.H / 1.3), hi: hi && !!t.main, kalashScale: 2.6 }));
      // doorway on the +z face
      const fz = a * 1.14 + 0.02, dh = Math.min(2.4, wallH * 0.7);
      b.box("dark", a * 0.42, dh, 0.1, Tr(0, 1.2, fz));
      for (const s of [-1, 1]) b.box("templeGrey", 0.18, dh + 0.3, 0.2, Tr(s * (a * 0.21 + 0.1), 1.2, fz + 0.06));
      b.box("templeGrey", a * 0.42 + 0.6, 0.3, 0.22, Tr(0, 1.2 + dh + 0.1, fz + 0.06));
      b.box("silver", a * 0.4, dh * 0.95, 0.04, Tr(0, 1.2, fz + 0.02));
      // steps from the jagati down to the court, on the front (+z) edge of the platform
      if (!t.noSteps) for (let k = 0; k < 4; k++) b.box("basalt", a * 0.9, 0.96 - k * 0.24, 0.36, Tr(0, -0.96, front + 0.18 + k * 0.36));
      if (t.mandapa) {
        // sabhamandap: 12 pillars, a parapet, the stepped Maratha roof with a small ribbed dome and kalash
        const md = t.mandapa, mz0 = a * 1.15, mz1 = mz0 + md, mw = a * 1.9;
        b.box("templeGrey", mw, 0.5, md, Tr(0, 0, (mz0 + mz1) / 2));
        const pil = Geo.lathe([[0.2, 0], [0.2, 0.45], [0.14, 0.55], [0.14, 0.95], [0.18, 1.05], [0.12, 1.15], [0.12, 2.5], [0.17, 2.65], [0.25, 2.9], [0.28, 3.0]], 8, { phase: PI / 8 });
        for (let i = 0; i < 4; i++) for (const zz of [mz0 + 0.4, (mz0 + mz1) / 2, mz1 - 0.4]) {
          const xx = -mw / 2 + 0.35 + (i * (mw - 0.7)) / 3;
          if (i > 0 && i < 3 && zz !== mz1 - 0.4) continue;
          b.add("templeGrey", pil, Tr(xx, 0.5, zz));
        }
        // brackets + beams
        b.box("templeGrey", mw, 0.45, md, Tr(0, 3.5, (mz0 + mz1) / 2));
        for (let k = 0; k < 4; k++) b.box("templeGrey", mw + 0.4 - k * 0.5, 0.32, md + 0.4 - k * 0.5, Tr(0, 3.95 + k * 0.32, (mz0 + mz1) / 2));
        b.add("templeGrey", Geo.lathe([[mw * 0.35, 0], [mw * 0.34, 0.4], [mw * 0.28, 1.0], [mw * 0.17, 1.5], [0.2, 1.75], [0.001, 1.8]], hi ? 24 : 12), Tr(0, 5.23, (mz0 + mz1) / 2));
        b.add("gold", kalashGeo(), Tr(0, 7.0, (mz0 + mz1) / 2), S(1.5));
        // low parapet (kakshasana) between the outer pillars with carved panels
        for (const s of [-1, 1]) b.box("templeGrey", 0.25, 0.8, md - 0.8, Tr(s * (mw / 2 - 0.35), 0.5, (mz0 + mz1) / 2));
        // entry steps
        for (let k = 0; k < 2; k++) b.box("basalt", mw * 0.5, 0.5 - k * 0.25, 0.32, Tr(0, 0, mz1 + 0.16 + k * 0.32));
        // bells at the entrance
        for (const s of [-1, 1]) b.add("bronze", Geo.lathe([[0.001, 0], [0.18, 0.02], [0.14, 0.2], [0.08, 0.35], [0.001, 0.38]], 10), Tr(s * 0.6, 2.7, mz1 - 0.3));
      }
    });
  };
  for (const t of PARVATI_TEMPLES) temple(t);

  // Nandi mandap: open domed pavilion in front of the Devdeveshwar, the Nandi facing the sanctum (west)
  {
    const [x0, z0, x1, z1] = NANDI_MANDAP.rect, gy = gmin(x0, z0, x1, z1), [cx, cz] = NANDI_MANDAP.c;
    b.box("basalt", x1 - x0, 3.8, z1 - z0, Tr(cx, gy - 3.0, cz));
    b.box("basalt", x1 - x0 + 0.3, 0.16, z1 - z0 + 0.3, Tr(cx, gy + 0.8, cz));
    chhatriKiosk(b, { key: "templeGrey", domeKey: "gold", goldKey: "gold", x: cx, y: gy + 0.96, z: cz, size: 5.2, h: 3.2, hi });
    b.with([Tr(cx, gy + 1.36, cz)], () => {
      b.box("basalt", 1.8, 0.35, 1.0);
      b.add("basalt", Geo.lathe([[0.001, 0], [0.38, 0.1], [0.42, 0.55], [0.3, 0.85], [0.001, 0.9]], 12), Tr(0.45, 0.78, 0), M4.RZ(PI / 2), S(1.2, 1.0, 1.0));
      b.add("basalt", Geo.lathe([[0.001, 0], [0.2, 0.05], [0.18, 0.35], [0.001, 0.42]], 10), Tr(-0.6, 1.05, 0), M4.RZ(PI / 2.4));
      for (const s2 of [-1, 1]) b.add("basalt", Geo.prism(0.06, 0.02, 0.25, 6), Tr(-0.75, 1.35, s2 * 0.12));
    });
    for (let k = 0; k < 3; k++) b.box("basalt", 2.4, 0.96 - k * 0.32, 0.34, Tr(x1 + 0.17 + k * 0.34, gy, cz), RY(PI / 2));
  }
  // deepmala: tapering lamp tower studded with brackets for oil lamps, just inside the east gate
  {
    const [dx, dz] = DEEPMALA, dy = gmin(dx - 1, dz - 1, dx + 1, dz + 1);
    b.add("templeGrey", Geo.lathe([[1.0, -1.5], [1.0, 0.5], [0.75, 0.6], [0.55, 6.5], [0.7, 6.7], [0.2, 7.2], [0.001, 7.4]], hi ? 12 : 8), Tr(dx, dy, dz));
    for (let r = 0; r < 12; r++) {
      const yy = 0.9 + r * 0.48, rr = 0.75 - r * 0.017;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * 2 * PI + (r % 2) * PI / 8;
        b.box("templeGrey", 0.14, 0.1, 0.3, Tr(dx + Math.cos(ang) * rr, dy + yy, dz - Math.sin(ang) * rr), RY(ang));
        b.add("bulb", Geo.prism(0.05, 0.03, 0.08, 5), Tr(dx + Math.cos(ang) * (rr + 0.16), dy + yy + 0.1, dz - Math.sin(ang) * (rr + 0.16)));
      }
    }
  }
  void figure;
  const group = b.build(T, (k) => mats.get(k), "Parvati_Temples_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

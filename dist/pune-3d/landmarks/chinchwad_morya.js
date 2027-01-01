// Chinchwad: Morya Gosavi Samadhi Mandir on the east bank of the Pavana (v50), for the `chinchwad` map.
// From the Street View notes: a low square black basalt samadhi shrine at the water's edge; two or three spires in
// white, pink and red (18-22 m); pillared halls; a black basalt court with a 6-7 m deepmal; a walled enclosure with
// a gateway to the town; stone ghats stepping down to the river. The best view is from the west bank.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=46.0";
import { shikhara, mandovara } from "./temple_kit.js?v=47.0";
import { ground as gh, stdMats, waterLevels, deepmal, lampPost, seeded } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, RX, S } = M4;
const PI = Math.PI;

export function buildChinchwadMorya(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const tint = (src, key, hex) => { const m = mats.get(src).clone(); m.color.setHex(hex); mats.register(key, m); };
  tint("templeStone", "spireWhite", 0xffffff);
  tint("templeStone", "spirePink", 0xf1b3bd);
  tint("templeStone", "spireRed", 0xc9553f);
  tint("basalt", "blackStone", 0x6e6a64);
  mats.register("oilLamp", new T.MeshStandardMaterial({ color: 0xffc766, emissive: 0xff9a2a, emissiveIntensity: 0.8 }));
  const b = new Builder(), rnd = seeded(31);
  const lv = waterLevels("chinchwad"); const W = Number.isFinite(lv[1]) ? lv[1] : -5.9;
  const G = gh(8, 0); // the court sits on a levelled pad

  b.with([Tr(0, G, 0)], () => {
    // ---------------------------------------------------------------- the black basalt court and its enclosure wall
    b.box("blackStone", 46, 0.35, 44, Tr(9, -0.25, 0));
    for (const s of [-1, 1]) b.box("basalt", 46, 3.2, 1.0, Tr(9, 0, s * 21.5));
    b.box("basalt", 1.0, 3.2, 44, Tr(31.5, 0, 0));
    for (let k = 0; k < 24; k++) for (const s of [-1, 1]) b.add("basalt", Geo.lathe([[0.35, 0], [0.3, 0.35], [0.001, 0.6]], 6), Tr(-13 + k * 1.9, 3.2, s * 21.5)); // merlons
    // the east gateway (nagarkhana) with a drum gallery over the arch
    b.with([Tr(31.5, 0, 0)], () => {
      for (const s of [-1, 1]) b.box("basalt", 3.0, 7.2, 3.2, Tr(0, 0, s * 3.4));
      b.box("basalt", 3.0, 2.2, 3.8, Tr(0, 5.0, 0));
      b.box("dark", 3.1, 4.6, 3.4, Tr(0, 0, 0));
      b.box("teak", 3.4, 2.4, 10, Tr(0, 7.2, 0)); b.add("roof", Geo.prism(7.5, 0.3, 1.8, 4), Tr(0, 9.6, 0), RY(PI / 4), S(0.45, 1, 1.35));
      for (let k = 0; k < 6; k++) b.box("dark", 0.08, 1.0, 0.8, Tr(1.72, 7.8, -3.75 + k * 1.5));
    });

    // ---------------------------------------------------------------- the samadhi shrine at the water's edge: low, square, black
    b.with([Tr(-6.5, 0.1, 0)], () => {
      b.box("blackStone", 8.4, 0.9, 8.4); b.box("basalt", 7.4, 3.2, 7.4, Tr(0, 0.9, 0));
      for (const [x, z] of [[-3.7, -3.7], [3.7, -3.7], [-3.7, 3.7], [3.7, 3.7]]) b.add("basalt", Geo.prism(0.35, 0.35, 3.4, 8), Tr(x, 0.9, z));
      b.box("basalt", 8.2, 0.4, 8.2, Tr(0, 4.1, 0));
      b.add("basalt", Geo.lathe([[3.2, 0], [3.0, 0.8], [2.2, 1.7], [1.0, 2.2], [0.001, 2.35]], 8, { phase: PI / 8 }), Tr(0, 4.5, 0)); // low stepped dome
      b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.2, 0.1], [0.22, 0.4], [0.08, 0.7], [0.001, 0.9]], 10), Tr(0, 6.85, 0));
      b.box("dark", 0.08, 2.1, 1.3, Tr(3.72, 1.0, 0)); b.box("vermilion", 0.06, 0.5, 1.5, Tr(3.75, 3.2, 0));
    });

    // ---------------------------------------------------------------- the spires: white (main Ganesh shrine), pink, red
    const spires = [{ x: 7, z: -1, a: 3.3, wall: 4.6, H: 14.8, key: "spireWhite" }, { x: 16, z: -6, a: 2.6, wall: 4.0, H: 11.5, key: "spirePink" }, { x: 17, z: 7, a: 2.1, wall: 3.4, H: 9.2, key: "spireRed" }];
    for (const s of spires) b.with([Tr(s.x, 0.1, s.z)], () => {
      b.box("blackStone", s.a * 2 + 1.6, 0.9, s.a * 2 + 1.6);
      b.with([Tr(0, 0.9, 0)], () => mandovara(b, { key: s.key, a: s.a, h: s.wall, hi: hi && s.H > 12, niches: s.H > 10, statueKey: "vermilion" }));
      b.with([Tr(0, 0.9 + s.wall, 0)], () => shikhara(b, { key: s.key, gold: "goldSmooth", a: s.a * 1.02, H: s.H, levels: Math.round(s.H / 1.5), hi: hi && s.H > 12, kalashScale: 2.2 }));
    });
    // a pillared hall (sabhamandap) in front of the main shrine, open on three sides, black stone
    b.with([Tr(0, 0.1, -1)], () => {
      b.box("blackStone", 10, 0.6, 9, Tr(-1.5 + 7 - 7, 0, 0));
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.add("basalt", Geo.lathe([[0.22, 0.6], [0.22, 1.3], [0.3, 1.45], [0.2, 1.6], [0.22, 3.6], [0.34, 3.85]], 8), Tr(-5.5 + i * 2.6 + 7 - 7, 0, -3.2 + j * 3.2));
      b.box("basalt", 10.6, 0.45, 9.4, Tr(0, 3.85, 0)); b.box("basalt", 9.4, 0.35, 8.2, Tr(0, 4.3, 0));
    });

    // ---------------------------------------------------------------- the deepmal, tulsi vrindavan, bell, lamps
    deepmal(b, "basalt", 25, 0.1, 9, 6.6, "oilLamp");
    deepmal(b, "basalt", 25, 0.1, -9, 6.2, "oilLamp");
    b.with([Tr(24, 0.1, 0)], () => { b.box("basalt", 1.6, 1.3, 1.6); b.add("leaf", Geo.lathe([[0.001, 0], [0.5, 0.3], [0.3, 0.9], [0.001, 1.1]], 8), Tr(0, 1.3, 0)); });
    for (let k = 0; k < 8; k++) b.add("marigold", Geo.prism(0.06, 0.06, 0.06, 5), Tr(30.2, 4.4 - Math.sin((k / 7) * PI) * 0.7, -2.6 + k * 0.75));

    // ---------------------------------------------------------------- the ghats: stone steps down to the Pavana along the bank
    const top = 0, bottom = W - G - 0.35, n = Math.max(4, Math.round((top - bottom) / 0.32)), tread = 1.05;
    for (let k = 0; k < n; k++) {
      const y = top - (k + 1) * ((top - bottom) / n), x = -12.5 - k * tread;
      b.box("paleStone", tread + 0.05, y - bottom + 1.2, 80, Tr(x, bottom - 1.2, 2));
    }
    for (const z of [-38, -14, 14, 38]) b.box("basalt", n * tread + 1, 0.5, 2.2, Tr(-12.5 - (n * tread) / 2, top - 0.2, z)); // dividing walls
    for (let k = 0; k < 6; k++) { const z = -35 + k * 14; b.box("teak", 2.4, 0.6, 1.0, Tr(-12.5 - n * tread - 0.6, bottom + 0.2, z + rnd())); } // small offerings platforms
  });
  for (const [x, z] of [[-12, -30], [-12, 30], [-12, 0]]) lampPost(b, x, z, 4.2, G);

  const group = b.build(T, (k) => mats.get(k), "Chinchwad_Morya_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

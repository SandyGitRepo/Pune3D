// Hinjewadi Phase 1 (v50), for the `hinjewadi` map. From the Street View notes:
//  - Mhatoba Mandir, the village temple the IT park grew around: a dark stone sanctum with a Nagara spire about
//    15 m tall, a pillared mandap, all on a green-painted plinth; a deepmal and frangipani trees in the court;
//  - the IT campuses' flat roofs carry solar arrays (from roof_solar.json written by the generator).
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=51.3";
import { shikhara, mandovara } from "./temple_kit.js?v=47.0";
import { ground as gh, stdMats, seeded, deepmal, frangipani, lampPost } from "./newplace_kit.js?v=50.0";
import { buildOffices } from "./office_kit.js?v=51.8";
import { buildHinjewadiInfra } from "./hinjewadi_infra.js?v=51.6";

const { T: Tr, RY, RX, S } = M4;
const PI = Math.PI;
const TEMPLE = { x: -42, z: 71 }; // the building runs W-E, the door faces east (+x)

function roofs() { try { const x = new XMLHttpRequest(); x.open("GET", "hinjewadi/roof_solar.json", false); x.send(); if (x.status === 200) return JSON.parse(x.responseText); } catch {} return []; }

export function buildHinjewadiMhatoba(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("plinthGreen", { color: 0x2f7a4a, roughness: 0.7 });
  reg("solar", { color: 0x1b2a44, roughness: 0.18, metalness: 0.6 });
  reg("solarFrame", { color: 0xb9bec2, roughness: 0.4, metalness: 0.7 });
  reg("chafaBark", { color: 0x8a8578, roughness: 0.9 });
  reg("chafaLeaf", { color: 0x3c6e2c, roughness: 0.8, side: T.DoubleSide });
  reg("chafaFlower", { color: 0xfff6e0, emissive: 0x403820, emissiveIntensity: 0.3, roughness: 0.6 });
  reg("oilLamp", { color: 0xffc766, emissive: 0xff9a2a, emissiveIntensity: 0.8 });
  const b = new Builder(), rnd = seeded(23);

  // ---------------------------------------------------------------- Mhatoba Mandir
  {
    const { x, z } = TEMPLE, g = gh(x, z);
    b.with([Tr(x, g, z)], () => {
      // court paving and the green plinth
      b.box("paleStone", 46, 0.2, 32, Tr(4, -0.1, 0));
      b.box("plinthGreen", 30, 1.1, 20, Tr(0, 0, 0));
      b.box("basalt", 30.4, 0.18, 20.4, Tr(0, 1.1, 0));
      for (let k = 0; k < 4; k++) b.box("basalt", 1.0, 0.28, 5, Tr(15.5 + k * 0.5, 1.1 - (k + 1) * 0.28, 0)); // steps up on the east
      // the sanctum (west) with its spire
      b.with([Tr(-9, 1.28, 0)], () => {
        mandovara(b, { key: "basalt", a: 3.3, h: 4.6, hi, statueKey: "basalt" });
        b.with([Tr(0, 4.6, 0)], () => shikhara(b, { key: "basalt", gold: "goldSmooth", a: 3.4, H: 9.6, levels: 7, hi, kalashScale: 2.2 }));
      });
      // antarala and the mandap: dark stone walls with windows, a flat roof and a low stepped parapet
      b.box("basalt", 3, 4.2, 5.2, Tr(-4.6, 1.28, 0));
      b.with([Tr(3.5, 1.28, 0)], () => {
        const L = 13, W = 11, H = 4.4;
        for (const s of [-1, 1]) {
          b.box("basalt", L, H, 0.6, Tr(0, 0, s * (W / 2 - 0.3)));
          for (let k = 0; k < 4; k++) b.box("dark", 1.2, 1.6, 0.08, Tr(-4.5 + k * 3, 1.3, s * (W / 2 - 0.02)));
        }
        b.box("basalt", L + 0.8, 0.45, W + 0.8, Tr(0, H, 0));
        for (let k = 0; k < 3; k++) b.box("basalt", L + 0.2 - k * 1.6, 0.35, W + 0.2 - k * 1.6, Tr(0, H + 0.45 + k * 0.35, 0));
        b.add("basalt", Geo.lathe([[2.2, 0], [2.0, 0.9], [1.3, 1.8], [0.001, 2.2]], 16), Tr(0, H + 1.5, 0)); // low dome over the hall
        b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.18, 0.1], [0.2, 0.35], [0.06, 0.6], [0.001, 0.8]], 10), Tr(0, H + 3.7, 0));
        // open pillared porch on the east
        for (const zz of [-3.6, -1.2, 1.2, 3.6]) {
          b.add("basalt", Geo.prism(0.32, 0.32, 0.4, 8), Tr(L / 2 + 0.2, 0, zz));
          b.add("basalt", Geo.lathe([[0.24, 0.4], [0.24, 1.2], [0.3, 1.35], [0.2, 1.5], [0.22, 3.6], [0.36, 3.9]], 8), Tr(L / 2 + 0.2, 0, zz));
        }
        b.box("basalt", 1.0, 0.5, W, Tr(L / 2 + 0.2, 3.9, 0));
        b.box("vermilion", 0.06, 2.6, 1.6, Tr(-L / 2 + 0.35, 0, 0)); // the painted shrine door seen through the hall
        for (let k = 0; k < 10; k++) b.add("marigold", Geo.prism(0.06, 0.06, 0.06, 5), Tr(L / 2 + 0.2, 3.5 - Math.sin((k / 9) * PI) * 0.6, -3.6 + k * 0.8)); // toran
      });
      // brass bell on its frame in front of the porch
      b.add("iron", Geo.tube([[13.4, 1.3, -1.4], [13.4, 3.4, -1.4], [13.4, 3.4, 1.4], [13.4, 1.3, 1.4]], 0.06, 6));
      b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.16, 0.02], [0.2, 0.3], [0.08, 0.4], [0.001, 0.42]], 10), Tr(13.4, 2.7, 0));
    });
    deepmal(b, "basalt", x + 24, g - 0.05, z + 5, 6.2, "oilLamp");
    for (const [dx, dz, s] of [[20, -11, 1.1], [23, 12, 0.95], [-20, -12, 1.0], [8, -14, 0.85], [8, 14, 0.9]]) frangipani(b, rnd, x + dx, z + dz, s);
    for (const [dx, dz] of [[26, -14], [26, 14], [-22, 14]]) lampPost(b, x + dx, z + dz, 4);
  }

  // ---------------------------------------------------------------- solar arrays on the campus roofs
  for (const [cx, cz, w, d, rot, top] of roofs()) {
    b.with([Tr(cx, top + 0.9, cz), RY(rot)], () => {
      const W = w - 5, D = d - 5, rowD = 1.9, gap = 1.4, n = Math.floor(D / (rowD + gap));
      if (W < 6 || n < 1) return;
      for (let r = 0; r < n; r++) {
        const zz = -D / 2 + r * (rowD + gap) + rowD / 2;
        b.with([Tr(0, 0.55, zz), RX(-0.3)], () => { b.box("solar", W, 0.05, rowD); if (hi) for (let k = 0; k <= Math.floor(W / 1.05); k++) b.box("solarFrame", 0.03, 0.055, rowD, Tr(-W / 2 + k * 1.05, 0.002, 0)); });
        for (const xx of [-W / 2 + 0.3, 0, W / 2 - 0.3]) b.box("solarFrame", 0.08, 0.8, 0.08, Tr(xx, 0, zz + 0.6));
      }
    });
  }

  buildOffices(T, b, mats, "hinjewadi", { quality }); // the named IT campus buildings
  buildHinjewadiInfra(T, b, mats, { quality }); // metro viaduct and the circle foot-over bridge
  const group = b.build(T, (k) => mats.get(k), "Hinjewadi_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

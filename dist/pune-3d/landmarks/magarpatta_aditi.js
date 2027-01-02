// Magarpatta City: Aditi Garden (v50), for the `magarpatta` map. From the Street View notes:
//  - the pale green water tower (~35 m) with two stacked disc tanks on a tapered shaft, a gallery and a warning light;
//  - the bronze tiered fountain in the middle of the oval lawn, in a round stone basin;
//  - the herringbone brick walk round the oval, with benches and lamps;
//  - white steel pergolas over a brick path, and a small white domed kiosk.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=51.3";
import { ground as gh, stdMats, lampPost } from "./newplace_kit.js?v=50.0";
import { buildOffices, buildRoadside } from "./office_kit.js?v=51.6";
import { buildMagarpattaInfra } from "./magarpatta_infra.js?v=51.6";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const TOWER = [30, -40];
const FOUNTAIN = [-10, 20];
const OVAL = { cx: -10, cz: 20, rx: 74, rz: 52 };
const PERGOLA = [[40, 102], [95, 58]];
const KIOSK = [-60, 92];

function brickTexture(T) { // herringbone brick paving
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#8d5a44"; g.fillRect(0, 0, 256, 256);
  const cols = ["#a4603f", "#9a5538", "#b06d4a", "#94563c", "#a86a4c"];
  for (let y = -64; y < 320; y += 32) for (let x = -64; x < 320; x += 32) {
    for (const [dx, dy, w, h] of [[0, 0, 30, 14], [16, 16, 14, 30]]) { g.fillStyle = cols[((x + y * 3 + dx) / 16 & 7) % cols.length]; g.fillRect(x + dx + ((y / 32) & 1) * 16, y + dy, w, h); }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(0.6, 0.6); return t;
}

export function buildMagarpattaAditi(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("towerGreen", { color: 0xbcd6c0, roughness: 0.7 });
  reg("towerBand", { color: 0x8fb39a, roughness: 0.7 });
  reg("redLight", { color: 0xff2a1a, emissive: 0xff2a1a, emissiveIntensity: 1.2 });
  reg("steelWhite", { color: 0xf4f4f1, roughness: 0.35, metalness: 0.4 });
  reg("herring", { map: brickTexture(T), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  reg("stoneCoping", { color: 0xd8d2c4, roughness: 0.8 });
  reg("creeper", { color: 0x4d7b33, roughness: 0.9, side: T.DoubleSide });
  const b = new Builder();

  // ---------------------------------------------------------------- the water tower
  {
    const [x, z] = TOWER, g = gh(x, z);
    b.with([Tr(x, g, z)], () => {
      b.add("concrete", Geo.prism(4.2, 4.2, 0.6, 24));
      b.add("towerGreen", Geo.lathe([[2.6, 0.6], [2.2, 8], [1.9, 18], [1.8, 23.5]], 24)); // tapered shaft
      for (const y of [6, 12, 18]) b.add("towerBand", Geo.lathe([[2.55 - y * 0.03, y], [2.6 - y * 0.03, y + 0.35]], 24));
      b.box("black", 0.9, 2.1, 0.1, Tr(0, 0.6, 2.55)); // door
      for (let k = 0; k < 5; k++) b.box("window", 0.35, 0.8, 0.06, Tr(0, 4 + k * 4, 2.45 - k * 0.12), RY(PI * 0.15 * (k % 2 ? 1 : -1)));
      // lower disc tank, a waist, the upper disc, the gallery and the light
      b.add("towerGreen", Geo.lathe([[1.8, 23.3], [5.5, 24.6], [7.4, 26.2], [7.5, 26.9], [6.8, 27.6], [2.4, 28.2]], 36));
      b.add("towerBand", Geo.lathe([[7.52, 26.2], [7.6, 26.9]], 36));
      b.add("towerGreen", Geo.lathe([[2.4, 28.1], [2.2, 29.4]], 24));
      b.add("towerGreen", Geo.lathe([[2.2, 29.3], [4.8, 30.2], [6.3, 31.6], [6.35, 32.2], [5.6, 32.9], [1.5, 33.6], [0.001, 33.7]], 36));
      b.add("towerBand", Geo.lathe([[6.37, 31.6], [6.45, 32.2]], 36));
      const rail = []; for (let k = 0; k <= 40; k++) { const a = (k / 40) * PI * 2; rail.push([Math.cos(a) * 7.2, 28.6, Math.sin(a) * 7.2]); }
      b.add("greyPipe", Geo.tube(rail, 0.04, 5));
      for (let k = 0; k < 20; k++) { const a = (k / 20) * PI * 2; b.add("greyPipe", Geo.prism(0.03, 0.03, 1.0, 5), Tr(Math.cos(a) * 7.2, 27.6, Math.sin(a) * 7.2)); }
      b.add("greyPipe", Geo.prism(0.06, 0.06, 1.6, 6), Tr(0, 33.6, 0));
      b.add("redLight", Geo.lathe([[0.001, 0], [0.2, 0.1], [0.001, 0.4]], 8), Tr(0, 35.2, 0));
      for (let y = 0.8; y < 23; y += 0.45) b.box("greyPipe", 0.5, 0.04, 0.04, Tr(0, y, -2.5 + y * 0.03)); // ladder rungs
    });
  }

  // ---------------------------------------------------------------- the tiered bronze fountain
  {
    const [x, z] = FOUNTAIN, g = gh(x, z);
    b.with([Tr(x, g, z)], () => {
      b.add("stoneCoping", Geo.lathe([[7.2, -0.1], [7.2, 0.55], [7.6, 0.6], [7.6, 0.72], [6.9, 0.72], [6.9, 0.2]], 48));
      b.add("water", Geo.prism(6.9, 6.9, 0.45, 48));
      b.add("herring", Geo.lathe([[7.6, 0.04], [10.5, 0.04]], 48)); // brick apron
      b.add("bronze", Geo.lathe([[1.0, 0], [0.7, 0.4], [0.45, 0.9], [0.5, 1.3]], 16)); // plinth
      const tiers = [[2.6, 1.4], [1.7, 2.6], [0.95, 3.6]];
      tiers.forEach(([r, y], i) => {
        b.add("bronze", Geo.lathe([[0.35 - i * 0.07, y - 1.0], [0.28 - i * 0.05, y - 0.2], [r * 0.5, y - 0.05], [r, y + 0.25], [r - 0.08, y + 0.3], [0.001, y + 0.1]], 24));
        b.add("water", Geo.prism(r - 0.1, r - 0.1, 0.02, 24), Tr(0, y + 0.22, 0));
        b.add("jet", Geo.lathe([[r + 0.02, y + 0.26], [r + 0.2, y - 0.2], [r + 0.35, y - 0.6 - i * 0.2]], 24, { capStart: false, capEnd: false })); // the falling sheet
      });
      b.add("bronze", Geo.lathe([[0.2, 3.7], [0.12, 4.3], [0.25, 4.5], [0.001, 4.9]], 12)); // finial
      b.add("jet", Geo.lathe([[0.06, 4.9], [0.04, 6.2], [0.001, 6.6]], 8));
      if (hi) for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2; b.add("jet", Geo.tube([[Math.cos(a) * 6.6, 0.5, Math.sin(a) * 6.6], [Math.cos(a) * 5.2, 1.6, Math.sin(a) * 5.2], [Math.cos(a) * 3.9, 0.5, Math.sin(a) * 3.9]], 0.04, 4)); }
    });
  }

  // ---------------------------------------------------------------- the herringbone brick walk round the oval, benches, lamps
  {
    const N = 96, inner = [], outer = [];
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * PI * 2, cx = OVAL.cx, cz = OVAL.cz;
      const xi = cx + Math.cos(a) * OVAL.rx, zi = cz + Math.sin(a) * OVAL.rz, xo = cx + Math.cos(a) * (OVAL.rx + 3.2), zo = cz + Math.sin(a) * (OVAL.rz + 3.2);
      inner.push([xi, gh(xi, zi) + 0.05, zi]); outer.push([xo, gh(xo, zo) + 0.05, zo]);
    }
    b.add("herring", Geo.loft(inner.map((p, i) => [p, outer[i]]), { closed: false, smooth: false }));
    const curbI = inner.map(([x, y, z]) => [x, y + 0.08, z]), curbO = outer.map(([x, y, z]) => [x, y + 0.08, z]);
    b.add("stoneCoping", Geo.tube(curbI, 0.1, 4)); b.add("stoneCoping", Geo.tube(curbO, 0.1, 4));
    for (let k = 0; k < N; k += 8) {
      const a = (k / N) * PI * 2, r = 1.0;
      const x = OVAL.cx + Math.cos(a) * (OVAL.rx + 4.6), z = OVAL.cz + Math.sin(a) * (OVAL.rz + 4.6), g = gh(x, z);
      b.with([Tr(x, g, z), RY(-a + PI / 2)], () => { // a park bench facing the lawn
        b.box("teak", 1.8, 0.06, 0.45, Tr(0, 0.45, 0)); b.box("teak", 1.8, 0.4, 0.05, Tr(0, 0.55, -0.22), RX(-0.15));
        for (const s of [-0.8, 0.8]) b.box("black", 0.06, 0.45, 0.45, Tr(s, 0, 0));
      });
      if (k % 16 === 4) lampPost(b, OVAL.cx + Math.cos(a) * (OVAL.rx + 5.5), OVAL.cz + Math.sin(a) * (OVAL.rz + 5.5), 4.2);
      void r;
    }
  }

  // ---------------------------------------------------------------- white steel pergola over a brick path
  {
    const [[ax, az], [bx, bz]] = PERGOLA, L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(-(bz - az), bx - ax);
    const g = gh((ax + bx) / 2, (az + bz) / 2);
    b.with([Tr(ax, g, az), RY(rot)], () => { // local +x along the walk
      b.add("herring", Geo.box(L, 0.05, 3.6), Tr(L / 2, 0, 0));
      for (let x = 0; x <= L; x += 3) {
        for (const z of [-1.9, 1.9]) b.add("steelWhite", Geo.prism(0.08, 0.08, 2.8, 8), Tr(x, 0, z));
        const arch = []; for (let k = 0; k <= 10; k++) { const t = k / 10, a = PI * t; arch.push([x, 2.8 + Math.sin(a) * 0.6, -1.9 + t * 3.8]); }
        b.add("steelWhite", Geo.tube(arch, 0.06, 6));
      }
      for (let k = 0; k <= 6; k++) { const t = k / 6, a = PI * t, y = 2.8 + Math.sin(a) * 0.6 + 0.07, zz = -1.9 + t * 3.8; b.add("steelWhite", Geo.tube([[0, y, zz], [L, y, zz]], 0.035, 5)); }
      if (hi) for (let x = 1.5; x < L; x += 3) b.add("creeper", Geo.lathe([[0.001, 0], [1.2, -0.3], [0.8, -0.8], [0.001, -1.0]], 7), Tr(x, 3.45, (x * 7) % 3 - 1.5), S(1.3, 0.6, 1.0));
    });
  }

  // ---------------------------------------------------------------- the white domed kiosk
  {
    const [x, z] = KIOSK, g = gh(x, z);
    b.with([Tr(x, g, z)], () => {
      b.add("stoneCoping", Geo.prism(4.2, 4.4, 0.5, 8), RY(PI / 8));
      for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; b.add("whitePaint", Geo.lathe([[0.2, 0], [0.16, 0.2], [0.15, 3.0], [0.22, 3.2]], 10), Tr(Math.cos(a) * 3.4, 0.5, Math.sin(a) * 3.4)); }
      b.add("whitePaint", Geo.prism(4.0, 4.0, 0.45, 8), Tr(0, 3.7, 0), RY(PI / 8));
      b.add("whitePaint", Geo.lathe([[3.6, 0], [3.4, 1.2], [2.6, 2.3], [1.3, 3.0], [0.001, 3.2]], 24), Tr(0, 4.15, 0));
      b.add("bronze", Geo.lathe([[0.15, 0], [0.1, 0.5], [0.2, 0.7], [0.001, 1.1]], 8), Tr(0, 7.3, 0));
    });
  }

  buildOffices(T, b, mats, "magarpatta", { quality }); // Cybercity towers and other named buildings
  buildRoadside(T, b, mats, "magarpatta", { cx: -7, cz: 12, radius: 520, quality }); // kerbs, footpaths, bus shelters
  buildMagarpattaInfra(T, b, mats, { cx: -7, cz: 12, quality }); // ring median and blue lamps, garden entrance, main gate
  const group = b.build(T, (k) => mats.get(k), "Magarpatta_Aditi_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

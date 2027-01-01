// Khadakwasla Dam (v50), for the `khadakwasla` map: hyper-detailed procedural build on the OpenStreetMap dam line.
//  - the masonry gravity dam of 1879: dressed basalt upstream face, battered downstream face, crest road with a
//    basalt parapet on the lake side and a pipe railing on the valley side, lamp posts;
//  - the spillway at the west end where the Mutha leaves: 11 vertical lift gates between cream concrete piers, a
//    hoist beam and winch houses, the bridge deck, the gate house; the overflow pours down stepped black basalt
//    in white cascades (animated foam), into a churning pool;
//  - Chowpatty on the Sinhagad road: rubble retaining wall, yellow pipe railing, snack stalls under tin roofs and
//    tarps, parked bikes, lamps and the beach.
// World coordinates of the khadakwasla scene (metres, x east, z south, y up, 0 = ground at the map origin).
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=51.3";
import { hipRoofGeo } from "./temple_kit.js?v=47.0";

const { T: Tr, RY } = M4;
export const KH = {
  W: 5.87,              // lake level (terrain/khadakwasla_terrain.json water_levels[0])
  line: [[-533.1, -131.3], [-438.8, -107.7], [77.4, 21.9], [437.3, 240.3], [499.1, 294.5], [519.8, 317.8], [540.7, 337.5]],
  spill: [-505, -375],  // spillway span, as x range along the first two segments
};
let CREST = KH.W + 3.4;
const CW = 7.0;
// lake and river levels from the place's terrain file (cached by the terrain loader too)
export function waterLevels(place) {
  try {
    const x = new XMLHttpRequest(); x.open("GET", `terrain/${place}_terrain.json`, false); x.send();
    if (x.status === 200) return JSON.parse(x.responseText).water_levels || [];
  } catch {}
  return [];
}

export function buildKhadakwaslaDam(T, { quality = 1 } = {}) {
  const lv = waterLevels("khadakwasla");
  if (Number.isFinite(lv[0])) KH.W = lv[0];
  const riverW = Number.isFinite(lv[1]) ? lv[1] : KH.W - 12;
  CREST = KH.W + 3.4;
  const hi = quality >= 1;
  const gh = (x, z) => { const f = window.__groundH; const h = f ? f(x, z) : 0; return Number.isFinite(h) ? h : 0; };
  const mats = createMaterials(T, { quality });
  const cream = mats.get("plaster").clone(); cream.color.setHex(0xf0e2c0); mats.register("cream", cream);
  const asphalt = new T.MeshStandardMaterial({ color: 0x4b4945, roughness: 0.95 }); mats.register("asphalt", asphalt);
  const gateSteel = new T.MeshStandardMaterial({ color: 0x4f5a52, roughness: 0.55, metalness: 0.6 }); mats.register("gateSteel", gateSteel);
  const yellowPipe = new T.MeshStandardMaterial({ color: 0xd9b21f, roughness: 0.5, metalness: 0.3 }); mats.register("yellowPipe", yellowPipe);
  const greyPipe = new T.MeshStandardMaterial({ color: 0x9aa09c, roughness: 0.45, metalness: 0.6 }); mats.register("greyPipe", greyPipe);
  const tin = new T.MeshStandardMaterial({ color: 0x8e9597, roughness: 0.42, metalness: 0.7, side: T.DoubleSide }); mats.register("tin", tin);
  const sand = new T.MeshStandardMaterial({ color: 0xb39a74, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.register("sand", sand);
  const tarps = [0x1f5fa8, 0xc23b22, 0x2f7d3a, 0xe0a21c, 0x6b3fa0].map((c, i) => { const m = new T.MeshStandardMaterial({ color: c, roughness: 0.8, side: T.DoubleSide }); mats.register("tarp" + i, m); return "tarp" + i; });
  const bikeCols = [0x1a1a1a, 0x8a1010, 0x16357a, 0xd0d0d0].map((c, i) => { const m = new T.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.5 }); mats.register("bike" + i, m); return "bike" + i; });
  // foam: streaky white water on a canvas, scrolled down the steps every frame
  const fc = mats.canvas ? mats.canvas(256, 512) : Object.assign(document.createElement("canvas"), { width: 256, height: 512 });
  { const g = fc.getContext("2d"); g.fillStyle = "rgba(235,242,245,0.55)"; g.fillRect(0, 0, 256, 512);
    for (let k = 0; k < 900; k++) { const x = Math.random() * 256, y = Math.random() * 512, l = 20 + Math.random() * 90, a = 0.25 + Math.random() * 0.6;
      g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 6, y + l); g.stroke(); }
    for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(120,140,145,${0.15 + Math.random() * 0.2})`; g.fillRect(Math.random() * 256, Math.random() * 512, 2 + Math.random() * 8, 8 + Math.random() * 30); } }
  const foamTex = new T.CanvasTexture(fc); foamTex.wrapS = foamTex.wrapT = T.RepeatWrapping; foamTex.colorSpace = T.SRGBColorSpace;
  const foam = new T.MeshStandardMaterial({ map: foamTex, transparent: true, opacity: 0.92, roughness: 0.35, emissive: 0x9fb4bb, emissiveIntensity: 0.18, depthWrite: false, side: T.DoubleSide });
  mats.register("foam", foam);
  const foamPool = foam.clone(); foamPool.opacity = 0.42; foamPool.emissiveIntensity = 0.05; mats.register("foamPool", foamPool);

  const b = new Builder();
  const L = KH.line;
  // stations every ~6 m along the dam line, with the upstream (lake) normal
  const st = [];
  for (let i = 0; i < L.length - 1; i++) {
    const [x0, z0] = L[i], [x1, z1] = L[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / 6));
    const tx = (x1 - x0) / len, tz = (z1 - z0) / len;
    for (let k = 0; k < n; k++) { const f = k / n; st.push({ x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, tx, tz }); }
    if (i === L.length - 2) st.push({ x: x1, z: z1, tx, tz });
  }
  for (const s of st) { s.ux = -s.tz; s.uz = s.tx; } // upstream unit normal (toward the lake, +z side of the line)
  const inSpill = (s) => s.x > KH.spill[0] && s.x < KH.spill[1];
  const P = (s, o, y) => [s.x + s.ux * o, y, s.z + s.uz * o]; // o > 0 toward the lake
  const toeY = (s, o) => Math.min(CREST - 2, gh(s.x + s.ux * o, s.z + s.uz * o) - 1.2);

  // ---------------------------------------------------------------- the masonry dam (runs either side of the spillway)
  const runs = []; let cur = [];
  for (const s of st) { if (inSpill(s)) { if (cur.length) runs.push(cur); cur = []; } else cur.push(s); }
  if (cur.length) runs.push(cur);
  for (const run of runs) {
    if (run.length < 2) continue;
    const rings = run.map((s) => {
      const ty = toeY(s, -CW - 8), batter = (CREST - ty) * 0.72;
      return [P(s, 0.6, KH.W - 7), P(s, 0.0, KH.W - 0.4), P(s, 0.0, CREST + 1.05), P(s, -0.55, CREST + 1.05), P(s, -0.55, CREST),
              P(s, -CW + 0.2, CREST), P(s, -CW, CREST - 0.35), P(s, -CW - batter * 0.55, ty + (CREST - ty) * 0.42), P(s, -CW - batter, ty)];
    });
    // loft with rings as cross-sections: transpose into strips along the dam
    const N = rings[0].length;
    for (let j = 0; j < N - 1; j++) {
      const key = j === 4 ? "asphalt" : j === 1 || j === 2 ? "basalt" : j === 0 ? "basaltRough" : "basalt";
      const strip = [run.map((_, r) => rings[r][j]), run.map((_, r) => rings[r][j + 1])];
      b.add(key, Geo.loft(strip, { closed: false, smooth: false }));
    }
    // downstream pipe railing on the crest, lamp posts, string courses on the downstream face
    const rail = run.map((s) => P(s, -CW + 0.35, CREST + 1.0)), rail2 = run.map((s) => P(s, -CW + 0.35, CREST + 0.55));
    b.add("greyPipe", Geo.tube(rail, 0.04, 6)); b.add("greyPipe", Geo.tube(rail2, 0.035, 6));
    run.forEach((s, r) => {
      if (r % 1 === 0) b.add("greyPipe", Geo.prism(0.045, 0.045, 1.05, 6), Tr(...P(s, -CW + 0.35, CREST)));
      if (r % 8 === 4) {
        const [x, , z] = P(s, -CW + 0.6, CREST);
        b.add("black", Geo.lathe([[0.14, 0], [0.14, 0.35], [0.08, 0.45], [0.06, 0.6], [0.055, 6.6], [0.1, 6.7]], 8), Tr(x, CREST, z));
        b.box("black", 0.08, 0.08, 1.3, Tr(x, CREST + 6.55, z), RY(Math.atan2(s.ux, s.uz)), Tr(0, 0, 0.55));
        b.add("lamp", Geo.lathe([[0.02, 0], [0.22, 0.05], [0.24, 0.16], [0.02, 0.28]], 8), Tr(x + s.ux * 1.1, CREST + 6.32, z + s.uz * 1.1));
      }
      if (hi && r % 3 === 0) { // coping blocks on the parapet (dressed stones read in close-ups)
        b.box("basaltRough", 1.9, 0.14, 0.75, Tr(...P(s, -0.27, CREST + 1.05)), RY(Math.atan2(-s.tz, s.tx)));
      }
    });
    for (const f of [0.28, 0.6]) {
      const band = run.map((s) => { const ty = toeY(s, -CW - 8), bt = (CREST - ty) * 0.72, y = CREST - (CREST - ty) * f; return P(s, -CW - bt * f * 1.02 - 0.05, y); });
      b.add("basaltRough", Geo.tube(band, 0.22, 4));
    }
  }

  // ---------------------------------------------------------------- spillway: 11 gates between 12 piers
  const sp = st.filter(inSpill);
  const a0 = sp[0], a1 = sp[sp.length - 1];
  const sx = a1.x - a0.x, sz = a1.z - a0.z, SL = Math.hypot(sx, sz), tx = sx / SL, tz = sz / SL, ux = -tz, uz = tx;
  const rot = Math.atan2(-tz, tx); // local +x along the spillway, local +z toward the lake
  const bedY = riverW - 0.6;
  const OGEE = KH.W - 0.35, BAYS = 11, PIER = 2.4, BAY = (SL - PIER * (BAYS + 1)) / BAYS;
  b.with([Tr(a0.x, 0, a0.z), RY(rot)], () => {
    // ogee crest block and the stepped chute down to the pool (14 steps)
    b.box("cream", SL, OGEE - (KH.W - 9), 10, Tr(SL / 2, KH.W - 9, 2));
    const steps = 14, drop = OGEE - bedY, rise = drop / steps;
    for (let k = 0; k < steps; k++) {
      const y = OGEE - (k + 1) * rise, z = -3 - k * 2.6;
      b.box("basalt", SL, rise + 0.02 + (bedY < y ? y - bedY : 0) * 0 + 0.6, 2.7, Tr(SL / 2, y - 0.6, z - 1.3));
      if (hi) for (let q = 0; q < SL; q += 3.1) b.box("basaltRough", 0.9 + (q * 7 % 5) * 0.2, 0.35, 0.7, Tr(q + 1, y + 0.02, z - 0.6 - ((q * 13) % 3) * 0.3));
    }
    // the foam sheet follows the steps' nosings; the pool at the foot churns
    const sheet = [], sheet2 = [];
    for (let k = 0; k < steps; k++) { // skim each tread, then leap off its nosing as a short white curtain
      const top = OGEE - k * rise + 0.02, z = -3 - k * 2.6;
      for (const [zz, yy] of [[z + 0.02, top + 0.16], [z - 2.25, top + 0.2], [z - 2.6, top - rise * 0.55]]) { sheet.push([0.3, yy, zz]); sheet2.push([SL - 0.3, yy, zz]); }
    }
    b.add("foam", Geo.loft([sheet, sheet2], { closed: false, smooth: true }));
    b.add("foam", Geo.loft([[[0.3, OGEE + 0.12, 3], [0.3, OGEE + 0.18, -3]], [[SL - 0.3, OGEE + 0.12, 3], [SL - 0.3, OGEE + 0.18, -3]]], { closed: false }));
    const poolZ = -3 - steps * 2.6;
    b.add("foamPool", Geo.loft([[[-6, riverW + 0.08, poolZ + 1], [-10, riverW + 0.06, poolZ - 26]], [[SL + 6, riverW + 0.08, poolZ + 1], [SL + 10, riverW + 0.06, poolZ - 26]]], { closed: false }));
    b.box("basaltRough", SL + 4, 3, 4, Tr(SL / 2, riverW - 2.6, poolZ - 1)); // stilling basin sill
    // training walls each side of the chute
    for (const xw of [-0.8, SL + 0.8]) b.box("basalt", 1.6, CREST - bedY + 1, 12 + steps * 2.6, Tr(xw, bedY - 1, -(steps * 2.6) / 2));
    // piers, gates, hoist beam, winch houses, deck
    for (let k = 0; k <= BAYS; k++) {
      const x = PIER / 2 + k * (PIER + BAY);
      b.box("cream", PIER, CREST + 7.5 - (KH.W - 8), 13, Tr(x, KH.W - 8, 1.5));
      b.add("cream", Geo.prism(PIER / 2, PIER / 2, CREST + 7.5 - OGEE, 10, { cap: true }), Tr(x, OGEE, 8)); // rounded nose on the lake side
      b.box("black", 0.25, 9, 0.3, Tr(x + (k < BAYS ? PIER / 2 + 0.1 : -PIER / 2 - 0.1), OGEE, 4.8)); // gate slots
      if (k < BAYS) {
        const gx = x + PIER / 2 + BAY / 2, open = 1.2 + ((k * 37) % 5) * 0.35;
        b.box("gateSteel", BAY - 0.15, 6.2, 0.45, Tr(gx, OGEE + open, 4.8));
        if (hi) for (let r = 0; r < 5; r++) b.box("gateSteel", BAY - 0.25, 0.14, 0.75, Tr(gx, OGEE + open + 0.5 + r * 1.3, 4.55)); // skin-plate stiffeners
        b.box("cream", BAY, 2.4, 3.6, Tr(gx, CREST + 7.5, 4.8)); // hoist beam
        b.box("cream", 3.2, 2.6, 3.2, Tr(gx, CREST + 9.9, 4.8));  // winch house
        b.add("roof", hipRoofGeo(3.8, 3.8, 1.1), Tr(gx, CREST + 12.5, 4.8));
        b.box("window", 0.9, 0.9, 0.06, Tr(gx, CREST + 10.9, 3.18));
        b.box("black", 0.05, 6.5, 0.05, Tr(gx - 1.2, CREST + 1.5, 4.8)); b.box("black", 0.05, 6.5, 0.05, Tr(gx + 1.2, CREST + 1.5, 4.8)); // hoist cables
      }
    }
    // road deck over the piers (the crest road crosses the spillway), with railings and lamps
    b.box("cream", SL, 0.9, CW, Tr(SL / 2, CREST - 0.9, -1.6));
    b.box("asphalt", SL, 0.06, CW - 1.2, Tr(SL / 2, CREST, -1.6));
    for (const zr of [-1.6 - CW / 2 + 0.2, -1.6 + CW / 2 - 0.2]) {
      b.add("greyPipe", Geo.tube([[0, CREST + 1.0, zr], [SL, CREST + 1.0, zr]], 0.045, 6));
      b.add("greyPipe", Geo.tube([[0, CREST + 0.5, zr], [SL, CREST + 0.5, zr]], 0.04, 6));
      for (let q = 0; q <= SL; q += 2.5) b.add("greyPipe", Geo.prism(0.045, 0.045, 1.0, 6), Tr(q, CREST, zr));
    }
    // gate house at the east end of the spillway (2 storeys, cream, tiled hip roof)
    b.with([Tr(SL + 9, gh(a1.x - ux * 6 + tx * 9, a1.z - uz * 6 + tz * 9) , -7)], () => {
      b.box("cream", 9, 7.2, 7);
      b.box("cream", 9.6, 0.3, 7.6, Tr(0, 3.5, 0));
      b.add("roof", hipRoofGeo(10.4, 8.2, 2.6), Tr(0, 7.2, 0));
      for (const [wx, wy] of [[-2.6, 1.3], [0, 1.3], [2.6, 1.3], [-2.6, 4.6], [0, 4.6], [2.6, 4.6]]) { b.box("window", 1.1, 1.5, 0.08, Tr(wx, wy, 3.52)); b.box("cream", 1.4, 0.12, 0.25, Tr(wx, wy - 0.06, 3.6)); }
      b.box("teak", 1.3, 2.3, 0.1, Tr(-4.52, 0, 0), RY(Math.PI / 2));
    });
  });

  // ---------------------------------------------------------------- Chowpatty on the Sinhagad road (lake side)
  const CH = [[612, 336], [700, 305], [790, 274]];
  for (let i = 0; i < CH.length - 1; i++) {
    const [x0, z0] = CH[i], [x1, z1] = CH[i + 1], len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len;
    const nx = dz, nz = -dx; // toward the lake (north of the road here)
    const r = Math.atan2(-dz, dx);
    const n = Math.ceil(len / 4);
    // rubble retaining wall and yellow pipe railing along the top, 11 m off the road centre
    const wall = [], top = [], mid = [];
    for (let k = 0; k <= n; k++) { const f = k / n, x = x0 + dx * len * f + nx * 11, z = z0 + dz * len * f + nz * 11, g = gh(x, z); wall.push([x, g, z]); top.push([x, g + 1.15, z]); mid.push([x, g + 0.7, z]); }
    for (let k = 0; k < n; k++) {
      const [xa, ya, za] = wall[k], [xb, yb, zb] = wall[k + 1], lo = Math.min(ya, yb) - 2.5, hgt = Math.max(ya, yb) + 0.2 - lo;
      b.box("basaltRough", 4.05, hgt, 0.7, Tr((xa + xb) / 2, lo, (za + zb) / 2), RY(r));
      b.add("yellowPipe", Geo.prism(0.05, 0.05, 1.0, 6), Tr(xa, ya + 0.2, za));
    }
    b.add("yellowPipe", Geo.tube(top, 0.05, 6)); b.add("yellowPipe", Geo.tube(mid, 0.045, 6));
    // the beach below the wall: a sand apron down to the water
    const bx = x0 + dx * len / 2 + nx * 24, bz = z0 + dz * len / 2 + nz * 24;
    b.box("sand", len + 6, 0.05, 24, Tr(bx, KH.W + 0.05, bz), RY(r));
    // stalls every ~11 m between the road and the wall
    for (let s = 6; s < len - 4; s += 10.5) {
      const x = x0 + dx * s + nx * 7.5, z = z0 + dz * s + nz * 7.5, g = gh(x, z), k = Math.round(s * 7 + i * 13);
      b.with([Tr(x, g, z), RY(r)], () => {
        for (const [px, pz] of [[-2.6, -1.8], [2.6, -1.8], [-2.6, 1.8], [2.6, 1.8]]) b.add("greyPipe", Geo.prism(0.05, 0.05, pz < 0 ? 2.9 : 2.5, 6), Tr(px, 0, pz));
        b.add("tin", Geo.loft([[[-3, 2.95, -2.2], [-3, 2.45, 2.2]], [[3, 2.95, -2.2], [3, 2.45, 2.2]]], { closed: false })); // sloping tin roof
        b.add(tarps[k % tarps.length], Geo.loft([[[-2.65, 2.85, 1.85], [-2.65, 1.6, 1.95]], [[2.65, 2.85, 1.85], [2.65, 1.6, 1.95]]], { closed: false })); // tarp flap toward the lake
        b.box("teak", 4.4, 0.95, 0.8, Tr(0, 0, -1.2)); // counter
        b.box("cream", 4.4, 0.06, 0.9, Tr(0, 0.95, -1.2));
        b.box("greyPipe", 0.6, 0.35, 0.6, Tr(-1.4, 0.95, -1.2)); // stove / pot
        b.box("lamp", 0.5, 0.18, 0.18, Tr(0, 2.6, -1.6));
        for (let c = 0; c < 4; c++) b.box(tarps[(k + c + 1) % tarps.length], 0.45, 0.45, 0.45, Tr(-1.6 + c * 1.1, 0, 0.9)); // plastic stools
      });
    }
    // parked bikes along the kerb on the stall side
    for (let s = 3; s < len - 2; s += 1.6 + ((s * 17) % 3) * 0.4) {
      const x = x0 + dx * s + nx * 4.2, z = z0 + dz * s + nz * 4.2, g = gh(x, z), c = bikeCols[Math.floor(s * 3) % bikeCols.length];
      b.with([Tr(x, g, z), RY(r + Math.PI / 2 + 0.35)], () => {
        b.add("black", Geo.prism(0.3, 0.3, 0.08, 10), Tr(-0.65, 0.3, 0), M4.RX(Math.PI / 2), Tr(0, -0.04, 0));
        b.add("black", Geo.prism(0.3, 0.3, 0.08, 10), Tr(0.65, 0.3, 0), M4.RX(Math.PI / 2), Tr(0, -0.04, 0));
        b.box(c, 1.1, 0.35, 0.3, Tr(0, 0.45, 0)); b.box("black", 0.7, 0.12, 0.28, Tr(-0.1, 0.82, 0)); b.box(c, 0.25, 0.5, 0.2, Tr(0.55, 0.55, 0));
        b.box("greyPipe", 0.05, 0.05, 0.7, Tr(0.62, 1.05, 0));
      });
    }
  }
  const group = b.build(T, (k) => mats.get(k), "Khadakwasla_Dam_HD");
  let last = performance.now();
  for (const m of group.children.filter((m) => /_foam(Pool)?$/.test(m.name))) {
    m.castShadow = false; m.renderOrder = 4;
    if (m.name.endsWith("_foam")) m.onBeforeRender = () => { const t = performance.now(); foamTex.offset.y += (t - last) * 0.00055; last = t; };
  }
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

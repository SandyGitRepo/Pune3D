// Koregaon Park (v50), for the `koregaon` map. From the Street View notes:
//  - Osho Teerth Park along the Muredha stream: thick bamboo groves 8-12 m tall, black basalt rocks along the
//    banks, little waterfalls over rock steps, plank bridges with rope rails, a paved walk, a metal seated-sage
//    statue on a black rock, the park's name boulder by the gate, and a low morning mist over the water;
//  - the German Bakery corner on North Main Road / A Lane: a wooden name board over a green grille, a tin awning,
//    the open-fronted cafe with its tables.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=46.0";
import { ground as gh, stdMats, waterLevels, mistLayers, seeded, bambooClump, boulder, lampPost } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const PARK = [[92,467],[30,466],[33,354],[39,272],[46,217],[51,140],[78,45],[118,-20],[148,-87],[161,-150],[180,-229],[271,-225],[255,-181],[233,-114],[214,-57],[191,-5],[171,9],[155,36],[123,75],[109,117],[109,151],[109,213],[109,262],[115,327],[104,378],[101,403],[118,427],[114,465]];
const STREAM = [[84,425],[71,307],[78,271],[90,227],[97,163],[97,118],[108,73],[135,39],[157,7],[171,-28],[197,-92],[186,-122],[215,-154],[233,-204],[199,-272]];
const SAGE = [140, -60];
const GATE_STONE = [75, 220];
const BAKERY = { x0: -290, x1: -276, z: -228 }; // the building's south face on North Main Road

function inPoly(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; }
function near(line, x, z) { // distance to the polyline, and the point/tangent at the closest spot
  let best = { d: 1e9 };
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, z0] = line[i], [x1, z1] = line[i + 1], dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)), px = x0 + dx * t, pz = z0 + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) { const L = Math.sqrt(L2); best = { d, px, pz, tx: dx / L, tz: dz / L }; }
  }
  return best;
}
function along(line, f) { // point and unit tangent at fraction f of the length
  const segs = []; let tot = 0;
  for (let i = 0; i < line.length - 1; i++) { const L = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]); segs.push(L); tot += L; }
  let s = f * tot;
  for (let i = 0; i < segs.length; i++) {
    if (s <= segs[i] || i === segs.length - 1) { const t = s / segs[i], [x0, z0] = line[i], [x1, z1] = line[i + 1]; return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, tx: (x1 - x0) / segs[i], tz: (z1 - z0) / segs[i] }; }
    s -= segs[i];
  }
}

function boardTexture(T) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 192; const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 192); grd.addColorStop(0, "#6b4424"); grd.addColorStop(1, "#4d2f18"); g.fillStyle = grd; g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = "rgba(0,0,0,0.25)"; for (let y = 24; y < 192; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y + 3); g.stroke(); }
  g.fillStyle = "#f4e3b5"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "700 96px Georgia, 'Times New Roman', serif"; g.fillText("German Bakery", 512, 92);
  g.font = "600 30px Inter, system-ui, sans-serif"; g.fillText("SINCE 1989  ·  KOREGAON PARK", 512, 160);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / 12, 1 / 1.6); return t;
}
function stoneTexture(T) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#2a2927"; g.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${90 + (k % 40)},${88 + (k % 30)},${84},0.18)`; g.fillRect((k * 97) % 512, (k * 57) % 256, 3, 2); }
  g.fillStyle = "#d8c28a"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "700 74px Georgia, serif"; g.fillText("OSHO TEERTH", 256, 104);
  g.font = "600 40px 'Noto Sans Devanagari', serif"; g.fillText("ओशो तीर्थ", 256, 176);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// a seated figure in meditation, facing local +z (an original, generic sage)
function sage(b, key) {
  b.add(key, Geo.lathe([[0.001, 0], [0.62, 0.02], [0.7, 0.16], [0.55, 0.3], [0.001, 0.32]], 14), S(1, 1, 0.82)); // crossed legs
  b.add(key, Geo.lathe([[0.3, 0.28], [0.36, 0.5], [0.34, 0.75], [0.26, 0.92], [0.12, 1.0]], 12), S(1, 1, 0.78)); // robed torso
  for (const s of [-1, 1]) b.add(key, Geo.tube([[s * 0.34, 0.9, 0], [s * 0.42, 0.62, 0.12], [s * 0.18, 0.4, 0.28]], 0.08, 6)); // arms to the lap
  b.add(key, Geo.lathe([[0.001, 0], [0.13, 0.03], [0.15, 0.14], [0.12, 0.26], [0.001, 0.3]], 12), Tr(0, 1.02, 0.02)); // head
  b.add(key, Geo.lathe([[0.12, 0], [0.08, -0.14], [0.001, -0.3]], 8), Tr(0, 1.1, 0.1), RX(-0.25)); // long beard
  b.add(key, Geo.lathe([[0.001, 0], [0.16, 0.04], [0.12, 0.1], [0.001, 0.12]], 10), Tr(0, 0.42, 0.26)); // hands in the lap
}

export function buildKoregaonPark(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("bamboo", { color: 0x869f3e, roughness: 0.6 });
  reg("bambooLeaf", { color: 0x4f7a2a, roughness: 0.9, side: T.DoubleSide });
  reg("granite", { color: 0x222224, roughness: 0.45 });
  reg("rock", { color: 0x3b3a37, roughness: 0.9 });
  reg("rock2", { color: 0x4d4a44, roughness: 0.95 });
  reg("metalSage", { color: 0x5b5146, roughness: 0.35, metalness: 0.85, emissive: 0x120c06, emissiveIntensity: 0.3 });
  reg("foam", { color: 0xf4f7f6, roughness: 0.3, transparent: true, opacity: 0.78, emissive: 0x9fb2b6, emissiveIntensity: 0.25, side: T.DoubleSide, depthWrite: false });
  reg("rope", { color: 0xb59a6a, roughness: 1 });
  reg("grille", { color: 0x1f6a3c, roughness: 0.5, metalness: 0.4 });
  reg("board", { map: boardTexture(T), roughness: 0.7 });
  reg("nameStone", { map: stoneTexture(T), roughness: 0.4 });
  reg("walk", { color: 0x9a8f7c, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const b = new Builder(), rnd = seeded(11);
  const lv = waterLevels("koregaon"); const W = lv.length > 1 ? lv[1] : -4.9;
  const inPark = (x, z) => inPoly(PARK, x, z);

  // ---------------------------------------------------------------- basalt rocks along both banks
  for (let i = 0; i < STREAM.length - 1; i++) {
    const [x0, z0] = STREAM[i], [x1, z1] = STREAM[i + 1], L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L;
    for (let s = 0; s < L; s += hi ? 2.2 : 3.5) for (const side of [-1, 1]) {
      const o = 2.6 + rnd() * 1.6, x = x0 + tx * s - tz * o * side, z = z0 + tz * s + tx * o * side;
      if (!inPark(x, z)) continue;
      boulder(b, rnd() < 0.5 ? "rock" : "rock2", x, z, 0.5 + rnd() * 0.9, rnd() * 6, Math.max(W, gh(x, z) - 0.2));
    }
  }

  // ---------------------------------------------------------------- little waterfalls: rock steps with white water
  for (const f of [0.42, 0.55, 0.68, 0.8]) {
    const p = along(STREAM, f), rot = Math.atan2(-p.tz, p.tx);
    b.with([Tr(p.x, W, p.z), RY(rot)], () => { // local +x downstream, z across
      for (let k = -3; k <= 3; k++) boulder(b, "rock", 0.3 * Math.sin(k), k * 1.0, 0.7 + (k % 2) * 0.25, k, 0.15);
      b.add("foam", Geo.loft([[[-0.5, 0.75, -2.8], [-0.5, 0.75, 2.8]], [[0.6, 0.1, -2.9], [0.6, 0.1, 2.9]], [[1.6, 0.02, -3.0], [1.6, 0.02, 3.0]]], { closed: false, smooth: true }));
      b.add("foam", Geo.prism(1.8, 2.4, 0.04, 14), Tr(2.6, 0.03, 0), S(1.2, 1, 1.4)); // foam pool
    });
  }

  // ---------------------------------------------------------------- plank bridges with rope rails
  for (const f of [0.35, 0.62, 0.86]) {
    const p = along(STREAM, f), rot = Math.atan2(-p.tz, p.tx) + PI / 2; // local +x across the stream
    const ya = Math.max(W + 0.6, gh(p.x - p.tz * 5, p.z + p.tx * 5) + 0.15), yb = Math.max(W + 0.6, gh(p.x + p.tz * 5, p.z - p.tx * 5) + 0.15), y = Math.max(ya, yb);
    b.with([Tr(p.x, y, p.z), RY(rot)], () => {
      for (let k = -17; k <= 17; k++) b.box("teak", 0.26, 0.07, 1.7, Tr(k * 0.29, 0, 0));
      for (const z of [-0.7, 0.7]) b.box("teak", 10, 0.18, 0.14, Tr(0, -0.2, z));
      for (const x of [-5, -2.5, 0, 2.5, 5]) for (const z of [-0.95, 0.95]) b.add("teak", Geo.prism(0.07, 0.07, 1.9, 6), Tr(x, -0.9, z));
      for (const z of [-0.95, 0.95]) { const rope = []; for (let k = 0; k <= 20; k++) { const x = -5 + k * 0.5; rope.push([x, 0.95 - 0.12 * Math.sin(((x + 5) % 2.5) / 2.5 * PI), z]); } b.add("rope", Geo.tube(rope, 0.025, 5)); }
    });
  }

  // ---------------------------------------------------------------- the paved walk along the east bank
  {
    const pts = [];
    for (let f = 0; f <= 1.0001; f += 0.006) {
      const p = along(STREAM, f), o = 9;
      const ax = p.x + p.tz * o, az = p.z - p.tx * o, bx = p.x + p.tz * (o + 2.2), bz = p.z - p.tx * (o + 2.2);
      pts.push(inPark(ax, az) && inPark(bx, bz) ? [[ax, gh(ax, az) + 0.05, az], [bx, gh(bx, bz) + 0.05, bz]] : null);
    }
    let run = [];
    const flush = () => { if (run.length > 1) b.add("walk", Geo.loft(run, { closed: false, smooth: false })); run = []; };
    for (const p of pts) { if (p) run.push(p); else flush(); }
    flush();
    pts.forEach((p, i) => { if (p && i % 18 === 9) lampPost(b, p[1][0] + 0.8, p[1][2], 3.6); });
  }

  // ---------------------------------------------------------------- bamboo groves: thick on both banks
  const skip = (x, z) => !inPark(x, z) || near(STREAM, x, z).d < 4.2 || Math.hypot(x - SAGE[0], z - SAGE[1]) < 9;
  for (let f = 0.01; f < 1; f += hi ? 0.025 : 0.03) {
    const p = along(STREAM, f);
    for (const side of [-1, 1]) {
      const o = 6 + rnd() * 5, x = p.x - p.tz * o * side, z = p.z + p.tx * o * side;
      if (side === -1 || rnd() < 0.55) bambooClump(b, rnd, x, z, 3 + rnd() * 2, hi ? 12 : 8, skip);
    }
  }

  // ---------------------------------------------------------------- the seated sage on a black rock
  {
    const [x, z] = SAGE, g = gh(x, z);
    b.add("granite", Geo.lathe([[1.7, 0], [1.8, 0.6], [1.45, 1.1], [1.0, 1.24], [0.001, 1.26]], 10), Tr(x, g - 0.2, z), S(1, 0.9, 0.85));
    b.with([Tr(x, g + 0.92, z), RY(Math.atan2(131 - x, -49 - z)), S(1.6, 1.6, 1.6)], () => sage(b, "metalSage"));
    for (let k = 0; k < 10; k++) { const a = k * 0.63; boulder(b, "rock2", x + Math.cos(a) * 4.2, z + Math.sin(a) * 4.2, 0.35 + (k % 3) * 0.15, a); }
  }

  // ---------------------------------------------------------------- the name boulder by the gate
  {
    const [x, z] = GATE_STONE, g = gh(x, z);
    b.add("granite", Geo.lathe([[1.9, 0], [2.0, 0.6], [1.6, 1.3], [0.9, 1.7], [0.001, 1.8]], 10), Tr(x, g - 0.2, z), RY(0.3), S(1.3, 0.9, 0.7));
    b.box("nameStone", 2.4, 1.2, 0.05, Tr(x - 0.1, g + 0.35, z - 1.35), RY(0.05), RX(-0.18));
  }

  // ---------------------------------------------------------------- German Bakery front on North Main Road
  {
    const { x0, x1, z } = BAKERY, cx = (x0 + x1) / 2, w = x1 - x0, g = gh(cx, z - 2);
    b.with([Tr(cx, g, z), RY(PI)], () => { // North Main Road is to the south (+z); local -z faces it
      b.box("board", 12, 1.6, 0.18, Tr(0, 3.2, -0.35));
      b.box("teak", 12.4, 0.12, 0.3, Tr(0, 4.8, -0.35)); b.box("teak", 12.4, 0.12, 0.3, Tr(0, 3.1, -0.35));
      for (let k = 0; k <= 24; k++) b.box("grille", 0.05, 2.6, 0.05, Tr(-6 + k * 0.5, 0.35, -0.5)); // green grille below the board
      for (const y of [0.35, 1.6, 2.9]) b.box("grille", 12, 0.07, 0.07, Tr(0, y, -0.5));
      b.box("grille", 1.4, 2.5, 0.06, Tr(4.6, 0.35, -0.9)); // the open gate
      b.add("tin", Geo.loft([[[-6.6, 3.05, -0.5], [-6.6, 2.55, -3.2]], [[6.6, 3.05, -0.5], [6.6, 2.55, -3.2]]], { closed: false }));
      for (const x of [-6.3, -2, 2, 6.3]) b.add("greyPipe", Geo.prism(0.05, 0.05, 2.55, 6), Tr(x, 0, -3.1));
      b.box("concrete", w + 1, 0.2, 3.4, Tr(0, 0, -1.9)); // the raised step in front
      for (let k = 0; k < 3; k++) { // tables and stools under the awning
        const tx = -4 + k * 3.6;
        b.add("teak", Geo.prism(0.45, 0.45, 0.05, 10), Tr(tx, 0.95, -2.0)); b.add("black", Geo.prism(0.04, 0.04, 0.75, 6), Tr(tx, 0.2, -2.0));
        for (const s of [-0.75, 0.75]) b.add("teak", Geo.prism(0.18, 0.18, 0.5, 8), Tr(tx + s, 0.2, -2.0));
      }
      b.box("lamp", 0.3, 0.3, 0.3, Tr(-5, 2.5, -1.2)); b.box("lamp", 0.3, 0.3, 0.3, Tr(5, 2.5, -1.2));
    });
  }

  const group = b.build(T, (k) => mats.get(k), "Koregaon_Park_HD");
  // a low morning mist over the stream garden
  group.add(mistLayers(T, { cx: 150, cz: 40, size: 520, levels: [W + 1.6, W + 3.4], opacity: 0.2, speed: 0.002 }));
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

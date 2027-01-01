// Sinhagad Fort (v50), for the `sinhagad` map: hyper-detailed procedural build on the OpenStreetMap fort outline.
//  - the curtain walls of dressed Deccan basalt along the cliff tops, rounded merlons, round bastions where the
//    outline turns (heights follow the raw DSM plateau, see raw_fort in tools/newplace/places.py);
//  - Kalyan Darwaza (south): twin round bastions ~11 m tall with a pointed-arch gate, teak door and rough steps;
//  - Pune Darwaza (north): a chain of three gates stepping down the zigzag path;
//  - Tanaji Malusare's samadhi: octagonal black-basalt chhatri, eight turned columns, cusped arches, sloping stone
//    roof with a deep eave, raised platform, memorial stone hung with marigold garlands; the red shrine with his
//    bust, a bronze statue and a carved relief wall;
//  - the plateau: stone-lined water tank, rubble walls of old buildings, the TV mast, pithla-bhakri stalls;
//  - valley mist: drifting cloud sheets far below the cliffs.
import { Builder, Geo, M4, createMaterials, pointedArch, cuspedArch } from "./heritage_kit.js?v=46.0";
import { kalashGeo, flagGeo } from "./temple_kit.js?v=47.0";
import { ground as gh, stdMats, stall, bike, lampPost, fortWall, mistLayers } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, RX, S } = M4;
const PI = Math.PI;
const RING = [[-391,-396],[-405,-358],[-405,-328],[-425,-290],[-451,-259],[-489,-234],[-514,-211],[-509,-191],[-475,-157],[-437,-117],[-405,-94],[-364,-72],[-328,-54],[-303,-36],[-294,-11],[-292,12],[-276,46],[-285,73],[-303,111],[-305,136],[-290,160],[-269,183],[-269,208],[-273,235],[-273,262],[-296,280],[-328,314],[-344,338],[-357,359],[-382,386],[-394,413],[-382,433],[-358,420],[-326,422],[-296,424],[-258,449],[-230,470],[-196,472],[-185,460],[-185,429],[-196,390],[-189,341],[-172,287],[-130,228],[-76,176],[-17,147],[26,120],[78,109],[151,97],[203,91],[246,91],[321,97],[387,86],[455,59],[509,50],[547,86],[574,83],[704,75],[768,68],[725,43],[691,19],[627,16],[591,14],[530,-11],[487,-40],[446,-67],[383,-86],[314,-126],[232,-169],[214,-189],[158,-238],[101,-256],[49,-286],[22,-279],[-26,-272],[-60,-272],[-124,-288],[-164,-310],[-192,-322],[-210,-364],[-217,-389],[-253,-380],[-266,-367],[-310,-374],[-373,-396]];
const KALYAN = { x: -178, z: 272 }, PUNE = { x: 410, z: -76 }, SAMADHI = { x: -84, z: 34 };
const TANK = [[-137.3, 82.7], [-127.2, 89.2], [-113.6, 89.5], [-104.6, 80.1], [-112.7, 68.9], [-126.6, 64.4], [-135.4, 67.9]];

export function buildSinhagadFort(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const blackStone = mats.get("basalt").clone(); blackStone.color.setHex(0x77726c); mats.register("blackStone", blackStone);
  const redPaint = new T.MeshStandardMaterial({ color: 0xb8321f, roughness: 0.55, metalness: 0.5 }); mats.register("redMast", redPaint);
  const whiteMast = new T.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.55, metalness: 0.5 }); mats.register("whiteMast", whiteMast);
  const b = new Builder();
  const tangentAt = (x, z) => { // direction of the nearest ring segment
    let best = 1e9, dir = [1, 0];
    for (let i = 0; i < RING.length; i++) {
      const [x0, z0] = RING[i], [x1, z1] = RING[(i + 1) % RING.length], dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz;
      const f = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)), d = Math.hypot(x0 + dx * f - x, z0 + dz * f - z);
      if (d < best) { best = d; const l = Math.sqrt(L2); dir = [dx / l, dz / l]; }
    }
    return dir;
  };

  // ---------------------------------------------------------------- curtain walls and bastions
  const nearGate = (x, z) => Math.hypot(x - KALYAN.x, z - KALYAN.z) < 11 || Math.hypot(x - PUNE.x, z - PUNE.z) < 16;
  fortWall(b, RING, { h: 4.6, t: 2.6, skip: nearGate, hi, key: "basalt", capKey: "basaltRough" });

  // ---------------------------------------------------------------- Kalyan Darwaza
  {
    const [tx, tz] = tangentAt(KALYAN.x, KALYAN.z), r = Math.atan2(-tz, tx), g = gh(KALYAN.x, KALYAN.z);
    b.with([Tr(KALYAN.x, g, KALYAN.z), RY(r)], () => {
      // local +x along the wall, +z outward (toward the cliff): pick the side that is lower
      const out = gh(KALYAN.x - tz * 10, KALYAN.z + tx * 10) < gh(KALYAN.x + tz * 10, KALYAN.z - tx * 10) ? 1 : -1;
      b.with([S(1, 1, out)], () => {
        for (const sx of [-5.4, 5.4]) {
          b.add("basalt", Geo.lathe([[3.9, -5], [3.25, 10.2], [3.4, 10.3], [3.4, 10.9]], hi ? 28 : 12), Tr(sx, 0, 1.2));
          b.add("basaltRough", Geo.lathe([[3.25, 0], [0.001, 0]], hi ? 28 : 12), Tr(sx, 10.2, 1.2));
          for (let m = 0; m < 14; m++) { const a = (m / 14) * PI * 2; b.add("basaltRough", Geo.lathe([[0.42, 0], [0.42, 0.62], [0.28, 0.85], [0.001, 0.95]], 8), Tr(sx + Math.cos(a) * 3.0, 10.9, 1.2 + Math.sin(a) * 3.0)); }
          for (const y of [3.2, 6.4]) b.add("basaltRough", Geo.lathe([[3.55 - y * 0.05, 0], [3.62 - y * 0.05, 0.2], [3.55 - y * 0.05, 0.4]], hi ? 28 : 12), Tr(sx, y, 1.2)); // string courses
          b.box("dark", 0.5, 0.9, 0.2, Tr(sx, 7.5, 1.2 + 3.15)); // loopholes
        }
        // the gate wall between the bastions, recessed, with a pointed arch
        b.add("basalt", Geo.openingPanel(7.2, 9.2, 2.2, pointedArch(3.0, 3.6, 1.7), hi ? 48 : 20), Tr(0, 0, 0.2));
        b.box("basaltRough", 7.6, 0.5, 2.5, Tr(0, 9.2, 0.2));
        for (let m = -3; m <= 3; m++) b.add("basaltRough", Geo.lathe([[0.42, 0], [0.42, 0.62], [0.28, 0.85], [0.001, 0.95]], 8), Tr(m * 1.05, 9.7, 1.0));
        b.add("teak", Geo.openingPanel(3.0, 5.3, 0.18, pointedArch(3.0, 3.6, 1.7), 8), Tr(0, 0, -0.9)); // (frame) + door leaves
        b.box("teak", 1.45, 3.6, 0.16, Tr(-0.76, 0, -0.95), RY(0.5)); b.box("teak", 1.45, 3.6, 0.16, Tr(0.76, 0, -0.95), RY(-0.5)); // doors ajar
        if (hi) for (let k = 0; k < 7; k++) for (const sx of [-1, 1]) b.add("iron", Geo.prism(0.07, 0.001, 0.16, 6), Tr(sx * (0.76 + 0.45 * Math.cos(0.5)) , 0.5 + k * 0.45, -0.75), RX(-PI / 2)); // door spikes
        // rough steps down the outside
        for (let k = 0; k < 9; k++) b.box("basaltRough", 4.2 - (k % 2) * 0.4, 0.6, 1.3, Tr(((k * 37) % 5 - 2) * 0.12, -0.42 * k - 0.6, 2.3 + k * 1.15));
        // ferns and small figs in the joints (bright green tufts)
        if (hi) for (let k = 0; k < 26; k++) { const a = k * 2.399, sx = k % 2 ? 5.4 : -5.4; b.add("leaf", Geo.prism(0.35, 0.001, 0.5, 5), Tr(sx + Math.cos(a) * 3.5, 1 + (k * 0.37) % 8, 1.2 + Math.sin(a) * 3.5)); }
      });
    });
  }

  // ---------------------------------------------------------------- Pune Darwaza: three gates down the zigzag path
  {
    const [tx, tz] = tangentAt(PUNE.x, PUNE.z), r = Math.atan2(-tz, tx);
    const nx = -tz, nz = tx; const out = gh(PUNE.x + nx * 20, PUNE.z + nz * 20) < gh(PUNE.x - nx * 20, PUNE.z - nz * 20) ? 1 : -1;
    for (let k = 0; k < 3; k++) {
      const off = k * 15 * out, along = (k % 2 ? 6 : -2), x = PUNE.x + nx * off + tx * along, z = PUNE.z + nz * off + tz * along, g = gh(x, z);
      b.with([Tr(x, g, z), RY(r + (k % 2 ? 0.25 : -0.2))], () => {
        b.add("basalt", Geo.openingPanel(10, 7.4 - k * 0.6, 2.4, pointedArch(3.2, 3.4, 1.6), hi ? 40 : 16), Tr(0, -2.5, 0));
        b.box("basaltRough", 10.4, 0.45, 2.7, Tr(0, 4.9 - k * 0.6, 0));
        for (let m = -4; m <= 4; m++) b.add("basaltRough", Geo.lathe([[0.4, 0], [0.4, 0.6], [0.27, 0.82], [0.001, 0.92]], 8), Tr(m * 1.1, 5.35 - k * 0.6, 0.8));
        for (const sx of [-6.2, 6.2]) b.add("basalt", Geo.lathe([[2.9, -4], [2.4, 6.5 - k * 0.5], [2.5, 6.9 - k * 0.5]], hi ? 20 : 10), Tr(sx, 0, 0.6));
        b.box("teak", 1.5, 3.3, 0.14, Tr(-1.2, -0.1, -0.6), RY(0.9)); b.box("teak", 1.5, 3.3, 0.14, Tr(1.2, -0.1, -0.6), RY(-0.9));
        // stepped path through the gate and on down
        for (let s = 0; s < 8; s++) b.box("basaltRough", 3.6, 0.5, 1.2, Tr(0, -0.35 * s - 0.5, 1.5 * out + s * 1.1 * out));
      });
      // short curtain walls to each side of the gate
      for (const sd of [-1, 1]) {
        const x0 = x + tx * 7.5 * sd, z0 = z + tz * 7.5 * sd, x1 = x + tx * 18 * sd + nx * 4 * out, z1 = z + tz * 18 * sd + nz * 4 * out;
        fortWall(b, [[x0, z0], [x1, z1]], { h: 4.2 - k * 0.4, t: 2.2, closed: false, hi, key: "basalt", capKey: "basaltRough" });
      }
    }
  }

  // ---------------------------------------------------------------- Tanaji Malusare's samadhi
  {
    const g = gh(SAMADHI.x, SAMADHI.z);
    b.with([Tr(SAMADHI.x, g, SAMADHI.z)], () => {
      b.add("blackStone", Geo.lathe([[5.6, -1.2], [5.6, 0.3], [4.4, 0.3], [4.4, 0.62], [3.35, 0.62], [3.35, 0.95]], 8, { phase: PI / 8, capEnd: true }));
      for (let s = 0; s < 4; s++) b.box("blackStone", 2.2, 0.16, 0.6 + s * 0.02, Tr(0, 0.16 * s, 5.9 - s * 0.35)); // front steps (south)
      const R = 2.05, top = 0.95 + 2.75;
      const col = Geo.lathe([[0.2, 0], [0.2, 0.3], [0.14, 0.38], [0.16, 0.6], [0.11, 0.75], [0.11, 1.7], [0.16, 1.85], [0.12, 2.0], [0.12, 2.35], [0.2, 2.55], [0.26, 2.75]], hi ? 12 : 8);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * PI * 2 + PI / 8;
        b.add("blackStone", col, Tr(Math.cos(a) * R, 0.95, Math.sin(a) * R));
        // cusped arch screen between this column and the next
        const a2 = a + PI / 8, cx = Math.cos(a2) * R * Math.cos(PI / 8), cz = Math.sin(a2) * R * Math.cos(PI / 8), w = 2 * R * Math.sin(PI / 8);
        b.add("blackStone", Geo.openingPanel(w, 2.75, 0.24, cuspedArch(w - 0.36, 1.55, 0.75, 7, 0.1), hi ? 40 : 16), Tr(cx, 0.95, cz), RY(PI / 2 - a2));
      }
      b.add("blackStone", Geo.lathe([[2.45, 0], [2.45, 0.32], [2.62, 0.38], [2.62, 0.5]], 8, { phase: PI / 8 }), Tr(0, top, 0)); // entablature
      // sloping octagonal roof, deep eave, a small inverted-lotus crown and the kalash
      b.add("blackStone", Geo.lathe([[3.25, 0], [3.2, 0.14], [2.2, 0.7], [1.05, 1.45], [0.75, 1.62]], 8, { phase: PI / 8 }), Tr(0, top + 0.5, 0));
      b.add("blackStone", Geo.lathe([[3.25, 0], [2.5, -0.12], [0.001, -0.12]], 8, { phase: PI / 8 }), Tr(0, top + 0.5, 0)); // soffit
      b.add("blackStone", Geo.lathe([[0.75, 0], [0.82, 0.12], [0.62, 0.3], [0.4, 0.42], [0.2, 0.5]], 16), Tr(0, top + 2.12, 0));
      b.add("goldSmooth", kalashGeo(), Tr(0, top + 2.6, 0), S(1.3));
      // memorial stone with marigold garlands and flowers heaped at its foot
      b.box("blackStone", 0.8, 1.15, 0.42, Tr(0, 0.95, 0));
      b.add("blackStone", Geo.lathe([[0.42, 0], [0.001, 0.22]], 8), Tr(0, 2.1, 0), S(1, 1, 0.5));
      for (let k = 0; k < 5; k++) {
        const pts = []; for (let j = 0; j <= 14; j++) { const a = (j / 14) * PI * 2; pts.push([Math.cos(a) * (0.52 + k * 0.02), 1.9 - k * 0.2 - Math.abs(Math.sin(a)) * 0.15, Math.sin(a) * (0.33 + k * 0.02)]); }
        b.add(k % 2 ? "marigoldY" : "marigold", Geo.tube(pts, 0.06, 6));
      }
      for (let k = 0; k < 18; k++) { const a = k * 2.4, rr = 0.55 + (k % 4) * 0.12; b.add(k % 3 ? "marigold" : "marigoldY", Geo.lathe([[0.08, 0], [0.11, 0.06], [0.001, 0.13]], 6), Tr(Math.cos(a) * rr, 0.95, Math.sin(a) * rr * 0.8)); }
      b.add("saffron", flagGeo(0.9, 0.5), Tr(0.3, top + 3.3, 0));
      b.add("black", Geo.prism(0.02, 0.02, 1.3, 5), Tr(0.3, top + 2.4, 0));
    });
    // the small red shrine with Tanaji's bust
    b.with([Tr(SAMADHI.x + 11, gh(SAMADHI.x + 11, SAMADHI.z + 6), SAMADHI.z + 6), RY(-0.4)], () => {
      b.box("blackStone", 3.4, 0.6, 3.4, Tr(0, -0.3, 0));
      b.box("vermilion", 2.6, 2.7, 2.6, Tr(0, 0.3, 0));
      b.box("dark", 1.2, 1.7, 0.05, Tr(0, 0.5, 1.31));
      b.add("vermilion", Geo.lathe([[1.5, 0], [1.5, 0.2], [1.1, 0.5], [0.4, 1.3], [0.08, 1.6]], 16), Tr(0, 3.0, 0));
      b.add("goldSmooth", kalashGeo(), Tr(0, 4.55, 0));
      b.add("black", Geo.lathe([[0.32, 0], [0.34, 0.35], [0.18, 0.5], [0.15, 0.62], [0.17, 0.8], [0.15, 0.95], [0.001, 1.0]], 12), Tr(0, 0.55, 0.9)); // bust
      b.add("redCloth", Geo.lathe([[0.19, 0], [0.22, 0.08], [0.2, 0.18], [0.001, 0.22]], 12), Tr(0, 1.47, 0.9)); // turban
    });
    // bronze statue of Tanaji with raised sword on a pedestal
    b.with([Tr(SAMADHI.x - 14, gh(SAMADHI.x - 14, SAMADHI.z + 10), SAMADHI.z + 10), RY(0.6)], () => {
      b.box("blackStone", 2.2, 2.2, 2.2); b.box("basaltRough", 2.5, 0.25, 2.5, Tr(0, 2.2, 0));
      b.with([Tr(0, 2.45, 0)], () => {
        for (const sx of [-0.2, 0.2]) b.add("bronze", Geo.lathe([[0.1, 0], [0.12, 0.45], [0.14, 0.9]], 8), Tr(sx, 0, sx * 0.6));
        b.add("bronze", Geo.lathe([[0.22, 0], [0.26, 0.3], [0.24, 0.62], [0.14, 0.72]], 10), Tr(0, 0.9, 0)); // torso
        b.add("bronze", Geo.lathe([[0.1, 0], [0.13, 0.1], [0.12, 0.24], [0.001, 0.3]], 10), Tr(0, 1.62, 0)); // head
        b.add("bronze", Geo.lathe([[0.15, 0], [0.17, 0.07], [0.001, 0.14]], 10), Tr(0, 1.88, 0)); // pagdi
        b.add("bronze", Geo.prism(0.05, 0.04, 0.7, 6), Tr(0.25, 1.55, 0), M4.RZ(-2.4)); // sword arm raised
        b.add("spike", Geo.prism(0.03, 0.005, 1.0, 4), Tr(0.72, 2.05, 0), M4.RZ(-0.5)); // the sword
        b.add("bronze", Geo.prism(0.26, 0.26, 0.04, 14), Tr(-0.3, 1.2, 0.05), RX(PI / 2)); // shield
      });
    });
    // carved relief wall
    b.with([Tr(SAMADHI.x - 4, gh(SAMADHI.x - 4, SAMADHI.z - 14), SAMADHI.z - 14)], () => {
      b.box("blackStone", 9, 3.6, 0.7, Tr(0, -1.4, 0));
      b.box("basaltRough", 9.4, 0.25, 0.9, Tr(0, 2.2, 0));
      if (hi) for (let k = 0; k < 5; k++) { b.box("dark", 1.5, 1.4, 0.1, Tr(-3.4 + k * 1.7, 0.5, 0.33)); b.add("bronze", Geo.lathe([[0.2, 0], [0.24, 0.5], [0.12, 0.8], [0.001, 1.0]], 8), Tr(-3.4 + k * 1.7, 0.6, 0.36), S(1, 1, 0.35)); }
    });
    for (const [lx, lz] of [[-7, 9], [7, 9], [-7, -7], [7, -7]]) lampPost(b, SAMADHI.x + lx, SAMADHI.z + lz, 3.2);
  }

  // ---------------------------------------------------------------- plateau: tank, ruins, TV mast, stalls
  {
    const lvl = Math.min(...TANK.map(([x, z]) => gh(x, z))) - 1.2;
    for (let i = 0; i < TANK.length; i++) {
      const [x0, z0] = TANK[i], [x1, z1] = TANK[(i + 1) % TANK.length], L = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(-(z1 - z0), x1 - x0);
      for (let s = 0; s < 4; s++) b.box("basaltRough", L + 1.2, 0.5, 0.9, Tr((x0 + x1) / 2, lvl - 2.2 + s * 0.55, (z0 + z1) / 2), RY(r), Tr(0, 0, -s * 0.5));
    }
    const rnd = (k) => { const s = Math.sin(k * 91.7) * 43758.5; return s - Math.floor(s); };
    for (let k = 0; k < 9; k++) { // rubble walls of old buildings
      const x = -200 + rnd(k) * 380, z = -200 + rnd(k + 9) * 300, w = 6 + rnd(k + 3) * 8, d = 5 + rnd(k + 5) * 6, r = rnd(k + 7) * PI;
      if (Math.hypot(x - SAMADHI.x, z - SAMADHI.z) < 30) continue;
      const g = gh(x, z);
      b.with([Tr(x, g, z), RY(r)], () => {
        const h = 0.7 + rnd(k + 11) * 1.1;
        b.box("basaltRough", w, h + 0.6, 0.7, Tr(0, -0.6, d / 2)); b.box("basaltRough", w, h * 0.6 + 0.6, 0.7, Tr(0, -0.6, -d / 2));
        b.box("basaltRough", 0.7, h + 0.6, d, Tr(w / 2, -0.6, 0)); b.box("basaltRough", 0.7, h * 0.8 + 0.6, d * 0.6, Tr(-w / 2, -0.6, -d * 0.2));
      });
    }
    // lattice TV mast near the summit, in red and white bands
    const mx = -20, mz = -75, my = gh(mx, mz), H = 72;
    for (let lv = 0; lv < H; lv += 4) {
      const w0 = 5.5 - (lv / H) * 4.2, w1 = 5.5 - ((lv + 4) / H) * 4.2, key = Math.floor(lv / 12) % 2 ? "whiteMast" : "redMast";
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(key, Geo.tube([[sx * w0 / 2, my + lv, sz * w0 / 2], [sx * w1 / 2, my + lv + 4, sz * w1 / 2]].map(([x, y, z]) => [x + mx, y, z + mz]), 0.09, 4, { capStart: false, capEnd: false }));
      if (hi) for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        b.add(key, Geo.tube([[mx + ax * w0 / 2, my + lv, mz + az * w0 / 2], [mx + bx * w1 / 2, my + lv + 4, mz + bz * w1 / 2]], 0.04, 3, { capStart: false, capEnd: false }));
        b.add(key, Geo.tube([[mx + bx * w0 / 2, my + lv, mz + bz * w0 / 2], [mx + ax * w1 / 2, my + lv + 4, mz + az * w1 / 2]], 0.04, 3, { capStart: false, capEnd: false }));
      }
    }
    b.box("concrete", 7, 3.2, 5, Tr(mx + 9, my, mz + 2)); b.box("concrete", 7.4, 0.2, 5.4, Tr(mx + 9, my + 3.2, mz + 2));
    b.box("bulb", 0.4, 0.4, 0.4, Tr(mx, my + H + 0.2, mz));
    // pithla-bhakri stalls on the path in from Pune Darwaza, and bikes at the parking
    for (let k = 0; k < 9; k++) { const f = k / 8, x = 330 - f * 130, z = -52 + f * 30; stall(b, x + 5, z + 5, Math.atan2(-30, -130) + PI, k); }
    for (let k = 0; k < 36; k++) bike(b, 548 + (k % 12) * 1.4, 30 + Math.floor(k / 12) * 3.2, PI / 2 + 0.3, k);
  }

  const group = b.build(T, (k) => mats.get(k), "Sinhagad_Fort_HD");
  // valley mist far below the cliffs (the valleys are 250-450 m below the plateau)
  group.add(mistLayers(T, { cx: 0, cz: 0, size: 5200, levels: [-205, -170, -140], opacity: 0.7 }));
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

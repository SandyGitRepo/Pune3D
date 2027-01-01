// Kalyani Nagar stage 2 (v49.1): the Cybage campus and the housing societies around Cybage Tower Rd.
// Called from kalyani_cerebrum.js with its drawing kit, so both stages share materials and one build.
//  - Cybage (from Sandeep's Street View, Jan 2025, and Devi Constructions' project notes): white office blocks with
//    dark ribbon windows, a grey ACP crown carrying the CYBAGE logo, white umbrella canopies at the drop-off,
//    a fountain in the turning circle, a drive lined with royal palms between two lawns, the entrance with a grey
//    ACP security cabin (सायबेज), a tall ACP pylon, a dark granite sign wall with steps and steel rails, and the
//    multi-level car park at the north end of the east block. Two 7-storey towers stand on the map's footprints.
//  - Housing societies on the empty plots near the campus (Kumar City, Kumar Sophronia, Kumar Kruti, Gera Harmony
//    and others): stilt-parking towers with balconies, grilled sliding windows, AC units, stair cores with jali,
//    overhead tanks, compound walls with a named gate arch and guard cabin, paved courts with parked cars and a
//    small garden with swings and a slide. Towers are instanced (four types), so they cost little to build.
import { Builder, Geo, M4, rng } from "./heritage_kit.js?v=51.3";
import { hipRoofGeo } from "./temple_kit.js?v=47.0";

const { T: Tr, RY, RX, RZ } = M4;
const PI = Math.PI;

export const CYBAGE_CLIP = (x, z) => x > 365 && x < 495 && z > 30 && z < 232;
const CY_WEST = [414, 164, 434, 149, 424, 135, 430, 131, 422, 121, 428, 117, 409, 91, 377, 114];
const CY_EAST = [468, 147, 475, 84, 439, 80, 435, 113, 443, 114, 442, 125, 449, 126, 447, 145];
// empty plots (x, z, w, d) found by rasterising the map's buildings, roads, lawns and water (5 m cells, 10 m clear)
const PLOTS = [
  [195, 360, 70, 70, "Satyam Apartments"], [270, 360, 70, 70, "Kumar City"], [480, 255, 70, 70, "Sopan Baug CHS"],
  [345, 400, 70, 70, "Gera Harmony"], [500, 180, 70, 70, "Marigold Residency"], [500, 105, 70, 70, "Kalyani Heights"],
  [480, 330, 70, 70, "Sopan Park CHS"], [420, 405, 70, 70, "Jasmine Garden"], [500, 30, 70, 70, "Sunshine Park CHS"],
  [-10, 65, 70, 70, "Kumar Sophronia"], [110, 435, 70, 65, "Shubham Residency"], [185, 435, 70, 65, "Ganga Kingston"],
  [260, 435, 70, 65, "Sai Sadan CHS"], [-30, -10, 70, 70, "Riverview Towers"],
];

// minimum-area rectangle of a polygon: { cx, cz, th, W, D } with local +x along W (RY(th) convention)
function obb(poly, shrink = 1) {
  const P = []; for (let k = 0; k < poly.length; k += 2) P.push([poly[k], poly[k + 1]]);
  let best = null;
  for (let k = 0; k < P.length; k++) {
    const a = P[k], c = P[(k + 1) % P.length], ang = Math.atan2(c[1] - a[1], c[0] - a[0]);
    const ux = Math.cos(ang), uz = Math.sin(ang);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of P) { const u = x * ux + z * uz, v = -x * uz + z * ux; x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v); }
    const area = (x1 - x0) * (z1 - z0);
    if (!best || area < best.area) {
      const um = (x0 + x1) / 2, vm = (z0 + z1) / 2;
      best = { area, cx: um * ux - vm * uz, cz: um * uz + vm * ux, th: -ang, W: (x1 - x0) * shrink, D: (z1 - z0) * shrink };
    }
  }
  return best;
}

export function buildKalyaniStage2(K) {
  const { b, T, mats, gh, hi, reg, std, sign, stepRun, lampPost, bench, planter, bollard, shrubRow, drape, car, parkingRow, rooftop } = K;
  const R = rng(777);
  reg("cyWhite", std({ color: 0xf3f3ef, roughness: 0.55 }));
  reg("acp", std({ color: 0xa9adb1, roughness: 0.35, metalness: 0.55 }));
  reg("acpDark", std({ color: 0x6d7276, roughness: 0.35, metalness: 0.55 }));
  reg("ribbon", mats.nightOf(std({ color: 0x1c2630, roughness: 0.08, metalness: 0.7, emissive: 0xe8f0ff, emissiveIntensity: 0 }), 0, 0.85));
  reg("ss", std({ color: 0xd6d9dc, roughness: 0.2, metalness: 0.95 }));
  reg("membrane", std({ color: 0xfbfbf8, roughness: 0.6, side: T.DoubleSide }));
  reg("concrete", std({ color: 0xb4b0a8, roughness: 0.95 }));
  reg("palmTrunk", std({ color: 0x9a948a, roughness: 0.9 }));
  reg("frond", std({ color: 0x3f7a2a, roughness: 0.8, side: T.DoubleSide }));
  reg("tarp", std({ color: 0x2a5aa8, roughness: 0.8, side: T.DoubleSide }));
  reg("greenNet", std({ color: 0x1f6a3a, roughness: 0.8, side: T.DoubleSide }));

  const logo = sign("sCyLogoTxt", "CYBAGE", { w: 1024, h: 256, bg: null, fg: "#1d2a3a", font: "bold 180px Arial, sans-serif", night: 0.3 });
  const logoW = sign("sCyLogoW", "CYBAGE", { w: 1024, h: 256, bg: null, fg: "#f4f6f8", font: "bold 180px Arial, sans-serif", night: 1.0 });

  // ---------------------------------------------------------------- Cybage office tower (ribbon windows)
  const cyTower = (o, floors, { mlp = 0 } = {}) => {
    const { cx, cz, th, W, D } = o;
    const toW = (lx, lz) => [cx + lx * Math.cos(th) + lz * Math.sin(th), cz - lx * Math.sin(th) + lz * Math.cos(th)];
    let gmax = -Infinity, gmin = Infinity;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const [x, z] = toW(-W / 2 + (W * i) / 6, -D / 2 + (D * j) / 6); const h = gh(x, z); gmax = Math.max(gmax, h); gmin = Math.min(gmin, h); }
    const fy = gmax + 0.75, GFc = 4.5, FHc = 3.6;
    const gl = (lx, lz) => { const [x, z] = toW(lx, lz); return gh(x, z) - fy; };
    // the multi-level car park takes `mlp` metres of the north (-z local) end
    const Dt = D - mlp, zt = mlp / 2; // tower depth and centre offset
    const yTop = GFc + floors * FHc;
    b.with([Tr(cx, fy, cz), RY(th)], () => {
      b.box("cladDark", W + 0.8, fy - gmin + 1.5, D + 0.8, Tr(0, gmin - fy - 1.5, 0));
      b.box("concrete", W + 1.0, 0.15, D + 1.0, Tr(0, -0.15, 0));
      b.with([Tr(0, 0, zt)], () => {
        // core body (recessed behind the ribbon windows)
        b.box("cyWhite", W - 0.8, yTop, Dt - 0.8);
        // ground floor: glass lobby, grey ACP fins
        b.box("curtain", W - 1.0, GFc - 0.4, Dt - 1.0, Tr(0, 0.05, 0));
        // floors: white spandrel bands with dark ribbon glass between, vertical mullions
        for (let f = 0; f <= floors; f++) {
          const y = GFc + f * FHc;
          b.box("cyWhite", W + 0.3, 1.25, Dt + 0.3, Tr(0, y - 0.55, 0));
          if (f < floors) {
            b.box("ribbon", W - 0.6, FHc - 1.25, Dt - 0.6, Tr(0, y + 0.7, 0));
            if (hi) {
              for (let x = -W / 2 + 1.5; x < W / 2 - 0.5; x += 1.5) for (const s of [-1, 1]) b.box("acpDark", 0.06, FHc - 1.25, 0.08, Tr(x, y + 0.7, s * (Dt / 2 - 0.28)));
              for (let z = -Dt / 2 + 1.5; z < Dt / 2 - 0.5; z += 1.5) for (const s of [-1, 1]) b.box("acpDark", 0.08, FHc - 1.25, 0.06, Tr(s * (W / 2 - 0.28), y + 0.7, z));
            }
          }
        }
        // white vertical fins at the corners and every 6 m on the long faces
        for (const s of [-1, 1]) for (const t of [-1, 1]) b.box("cyWhite", 1.2, yTop + 0.6, 1.2, Tr(s * (W / 2 - 0.3), 0, t * (Dt / 2 - 0.3)));
        for (let z = -Dt / 2 + 6; z < Dt / 2 - 3; z += 6) for (const s of [-1, 1]) b.box("cyWhite", 0.6, yTop - GFc, 0.5, Tr(s * (W / 2 + 0.1), GFc, z));
        // grey ACP crown with the logo on all four sides
        for (const s of [-1, 1]) { b.box("acp", W + 0.6, 3.2, 0.4, Tr(0, yTop + 0.4, s * (Dt / 2 + 0.1))); b.box("acp", 0.4, 3.2, Dt + 0.6, Tr(s * (W / 2 + 0.1), yTop + 0.4, 0)); }
        for (const s of [-1, 1]) { b.box("acpDark", W + 0.7, 0.2, 0.5, Tr(0, yTop + 3.6, s * (Dt / 2 + 0.1))); b.box("acpDark", 0.5, 0.2, Dt + 0.7, Tr(s * (W / 2 + 0.1), yTop + 3.6, 0)); }
        b.box("deck", W - 0.5, 0.05, Dt - 0.5, Tr(0, yTop, 0));
        for (let k = 0; k < 4; k++) {
          const faceL = k % 2 ? Dt : W, faceD = k % 2 ? W : Dt;
          b.add(logo, Geo.panel(Math.min(14, faceL * 0.6), 2.2), RY((k * PI) / 2), Tr(0, yTop + 0.9, faceD / 2 + 0.32));
        }
        b.with([Tr(0, yTop + 0.05, 0)], () => rooftop(W - 4, Dt - 4, { name: "C" + floors }));
        // entrance on the +z face: steps with steel rails, white umbrella canopies
        b.with([Tr(0, 0, Dt / 2)], () => {
          b.box("marbleFloor", 10, 0.03, 3, Tr(0, -0.02, 1.5));
          const rise = -gl(0, zt + Dt / 2 + 6);
          stepRun("granite", 0, 3, 6, rise, { cheek: true, rails: true });
          for (let k = -1; k <= 1; k++) umbrella(k * 6.5, -rise, 9, 3.2);
        });
      });
      if (mlp > 0) b.with([Tr(0, 0, -D / 2 + mlp / 2)], () => {
        // open-deck multi-level car park: 4 decks, spandrel panels, ramps and parked cars
        const decks = 4, dh = 3.1;
        for (let k = 0; k <= decks; k++) {
          b.box("concrete", W, 0.3, mlp, Tr(0, k * dh, 0));
          if (k > 0) for (const s of [-1, 1]) { b.box("acp", W + 0.2, 1.0, 0.2, Tr(0, k * dh + 0.3, s * mlp / 2)); b.box("acp", 0.2, 1.0, mlp, Tr(s * W / 2, k * dh + 0.3, 0)); }
        }
        for (let x = -W / 2 + 0.5; x <= W / 2; x += 8) for (let z = -mlp / 2 + 0.5; z <= mlp / 2; z += 8) b.box("concrete", 0.5, decks * dh, 0.5, Tr(x, 0, z));
        for (let k = 0; k < decks; k++) for (let c = 0; c < Math.floor(W / 2.7); c++) if (R() < 0.7) {
          const x = -W / 2 + 1.6 + c * 2.7, z = (c % 2 ? 1 : -1) * (mlp / 2 - 3.2);
          b.with([Tr(x, k * dh + 0.3, z), RY(PI / 2)], () => { b.box("car" + ((k + c) % 7), 1.7, 1.2, 4.2); b.box("carGlass", 1.6, 0.5, 2.0, Tr(0, 1.2, -0.2)); });
        }
        b.add(sign("sMLP", "P  ·  MULTI-LEVEL PARKING", { w: 1024, h: 128, bg: "#1f4f8a", fg: "#ffffff", font: "bold 70px Arial, sans-serif" }), Geo.panel(9, 1.1), Tr(0, decks * dh + 0.4, -mlp / 2 - 0.15), RY(PI));
      });
    });
    return { fy, toW };
  };
  const umbrella = (x, y, z, r) => {
    b.add("ss", Geo.prism(0.12, 0.1, 4.2, 10), Tr(x, y, z));
    b.add("membrane", Geo.lathe([[0.15, 0], [r * 0.5, 0.35], [r, 0.9], [r * 1.02, 0.95]], 6, { phase: PI / 6 }), Tr(x, y + 3.5, z));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * PI + PI / 6; b.add("ss", Geo.tube([[x, y + 3.5, z], [x + Math.cos(a) * r, y + 4.45, z - Math.sin(a) * r]], 0.03, 4)); }
  };
  const palm = (x, z, h = 11) => {
    const y = gh(x, z);
    b.add("palmTrunk", Geo.lathe([[0.32, 0], [0.26, 0.5], [0.22, h * 0.5], [0.26, h * 0.62], [0.2, h * 0.85], [0.17, h]], 8), Tr(x, y, z));
    b.add("frond", Geo.prism(0.24, 0.24, 1.2, 8), Tr(x, y + h - 0.6, z)); // crownshaft
    const nf = hi ? 12 : 8;
    for (let k = 0; k < nf; k++) {
      const a = (k / nf) * 2 * PI + R() * 0.3, droop = 0.25 + R() * 0.5, L = 3.6 + R() * 0.8;
      b.with([Tr(x, y + h + 0.5, z), RY(a), RZ(-droop)], () => {
        b.box("frond", L, 0.03, 0.08, Tr(L / 2, 0, 0));
        for (let j = 1; j < 8; j++) for (const s of [-1, 1]) b.box("frond", 0.9 * (1 - j / 10), 0.02, 0.14, Tr((L * j) / 8, -0.05 * j * 0.3, s * 0.3), RY(s * 0.7), RX(s * 0.3));
      });
    }
  };

  // the two towers (the east one with the car park at its north end)
  const w = obb(CY_WEST, 0.98), e = obb(CY_EAST, 0.98);
  // make local +z point south (towards the drive and the road) for the entrance
  const south = (o) => { if (Math.cos(o.th) < 0) { o.th += PI; } return o; };
  if (e.D < e.W) { [e.W, e.D] = [e.D, e.W]; e.th += PI / 2; }
  const cw = cyTower(south(w), 7);
  cyTower(south(e), 9, { mlp: 20 });
  // the west block's roof is covered in red-framed solar panels (seen from the satellite)
  reg("solarRed", std({ color: 0x8e2a22, roughness: 0.4, metalness: 0.3 }));
  b.with([Tr(w.cx, cw.fy + 4.5 + 7 * 3.6 + 0.1, w.cz), RY(w.th)], () => {
    for (let r = 0; r < Math.floor((w.D - 6) / 2.4); r++) for (let c = 0; c < Math.floor((w.W - 6) / 1.8); c++) {
      const x = -w.W / 2 + 3 + c * 1.8 + 0.9, z = -w.D / 2 + 3 + r * 2.4 + 1.2;
      if (Math.abs(x) < 3 && Math.abs(z) < 5) continue;
      b.box("solarRed", 1.7, 0.6, 0.1, Tr(x, 0, z + 0.9)); b.box("solar", 1.7, 0.04, 1.9, Tr(x, 0.45, z), RX(0.25));
    }
  });

  // turning circle with a fountain (the ring road in the map at 444, 164)
  {
    const x = 444.6, z = 164.6, y = gh(x, z);
    b.add("granite", Geo.prism(4.8, 4.8, 0.55, 32), Tr(x, y - 0.1, z));
    b.add("water", Geo.prism(4.4, 4.4, 0.05, 32), Tr(x, y + 0.38, z));
    b.add("cyWhite", Geo.lathe([[1.3, 0], [1.3, 0.5], [0.4, 0.7], [0.3, 1.6], [1.0, 1.75], [1.0, 1.9], [0.001, 1.95]], 20), Tr(x, y + 0.4, z));
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; b.add("jet", Geo.lathe([[0.05, 0], [0.12, 1.4], [0.001, 1.8]], 6), Tr(x + Math.cos(a) * 3.2, y + 0.42, z - Math.sin(a) * 3.2), RZ(Math.cos(a) * 0.25), RX(Math.sin(a) * 0.25)); }
    b.add("jet", Geo.lathe([[0.08, 0], [0.25, 2.2], [0.001, 3.2]], 8), Tr(x, y + 2.3, z));
    b.add(sign("sCyPlaque", "CYBAGE", { w: 512, h: 128, bg: "#1c1a19", fg: "#e8e8e8", font: "bold 90px Arial, sans-serif" }), Geo.panel(2.6, 0.65), Tr(x, y + 0.6, z + 4.85));
  }
  // the drive from the gate to the circle, lined with royal palms, lamps and a low hedge
  drape("paver", [[430.5, 226], [438.5, 227], [441, 170], [434, 169]], 0.06, 2);
  for (let k = 0; k < 7; k++) {
    const t = k / 6, zz = 222 - t * 48, xl = 429.5 + t * 3.6, xr = 439.5 + t * 2.4;
    palm(xl - 1.2, zz, 10 + R() * 3); palm(xr + 1.2, zz - 3, 10 + R() * 3);
    if (k % 2 === 0) { lampPost(xl - 0.2, gh(xl - 0.2, zz - 4), zz - 4, 5); }
  }
  shrubRow(428, 224, 431.5, 172, gh(430, 200) - 0.05);
  shrubRow(440.5, 225, 442.5, 174, gh(441, 200) - 0.05);

  // the entrance on Cybage Tower Rd (the road in the map runs 428,230 -> 465,236)
  {
    const gx = 434, gz = 229.5, y = gh(gx, gz), rot = -0.16;
    b.with([Tr(gx, y, gz), RY(rot)], () => {
      // grey ACP security cabin with the Marathi name, glass front
      b.with([Tr(-9, 0, -1)], () => {
        b.box("acp", 6.5, 3.4, 4.2); b.box("acpDark", 6.7, 0.15, 4.4, Tr(0, 3.4, 0));
        if (hi) for (let k = -2; k <= 2; k++) b.box("acpDark", 0.03, 3.4, 0.02, Tr(k * 1.3, 0, 2.11));
        b.box("ribbon", 4.2, 1.8, 0.03, Tr(-0.6, 0.9, 2.12)); b.box("ribbon", 0.03, 1.8, 2.4, Tr(3.26, 0.9, 0));
        b.add(sign("sCyMr", "सायबेज", { w: 512, h: 160, bg: null, fg: "#1f4f8a", font: "bold 110px sans-serif", night: 0.4 }), Geo.panel(2.2, 0.7), Tr(1.6, 2.5, 2.13));
        b.box("black", 0.1, 0.1, 0.5, Tr(-3.1, 3.2, 2.3)); // camera
      });
      // dark granite sign wall with CYBAGE letters, steps and steel rails up to the pedestrian gate
      b.with([Tr(-17, 0, 0)], () => {
        b.box("granite", 8, 2.2, 0.8, Tr(0, -0.3, 0));
        b.add(logoW, Geo.panel(6.2, 1.2), Tr(0, 0.6, 0.41));
        b.with([Tr(4.8, 0.9, 0), RY(PI)], () => stepRun("granite", 0, -0.6, 1.8, 0.9, { cheek: false, rails: true }));
        planter(0, -0.3, 1.2, 7.5, 0.9);
      });
      // the tall ACP pylon with the logo
      b.with([Tr(6.5, 0, 0)], () => {
        b.box("acp", 2.6, 7.5, 1.6); b.box("acpDark", 2.7, 0.15, 1.7, Tr(0, 7.5, 0));
        if (hi) for (let k = 1; k < 6; k++) b.box("acpDark", 2.62, 0.03, 1.62, Tr(0, k * 1.25, 0));
        b.add(logo, Geo.panel(2.3, 0.55), Tr(0, 4.2, 0.81));
        b.add(logo, Geo.panel(2.3, 0.55), Tr(0, 4.2, -0.81), RY(PI));
      });
      // boom barrier, sliding gate rail, bollards
      b.box("yellowPaint", 0.35, 1.0, 0.35, Tr(-4.6, 0, 1.5));
      for (let k = 0; k < 7; k++) b.box(k % 2 ? "paintW" : "redPaint", 0.6, 0.09, 0.09, Tr(-4.2 + k * 0.6, 0.95, 1.5));
      for (const s of [-5.2, 4.6]) bollard(s, 0, 3);
      // compound wall with mesh fencing either side
      for (const s of [-1, 1]) b.with([Tr(s > 0 ? 8.5 : -21.5, 0, 0)], () => {
        const L = s > 0 ? 28 : 30;
        b.box("cream", L, 1.2, 0.3, Tr(s * L / 2, -0.2, 0));
        b.box("iron", L, 0.05, 0.05, Tr(s * L / 2, 2.4, 0));
        for (let k = 0; k <= L; k += 2.5) b.box("iron", 0.06, 1.5, 0.06, Tr(s * k, 1.0, 0));
        if (hi) b.box("iron", L, 1.3, 0.01, Tr(s * L / 2, 1.05, 0));
      });
    });
    // roadside tea and snack stalls under blue tarps and green nets across the road (as in Street View)
    for (let k = 0; k < 4; k++) {
      const x = 448 + k * 4.5, z = 243 + k * 0.8, yy = gh(x, z);
      b.with([Tr(x, yy, z), RY(-0.16)], () => {
        for (const sx of [-1.6, 1.6]) for (const sz of [-1.2, 1.2]) b.box("teak", 0.08, 2.4, 0.08, Tr(sx, 0, sz));
        b.add(k % 2 ? "tarp" : "greenNet", Geo.panel(3.6, 2.8), Tr(0, 2.45, -1.4), RX(-PI / 2 + 0.12));
        b.box("teak", 2.8, 0.9, 0.9, Tr(0, 0, -0.6));
        for (let j = 0; j < 4; j++) b.add("metal", Geo.prism(0.05, 0.06, 0.12, 8), Tr(-1 + j * 0.6, 0.92, -0.6));
      });
    }
  }

  // Kumar Kruti society gate, opposite B3's east end north of the road: two white square pillars, a white guard
  // cabin between them, the orange society board. West of it, a green-and-white striped tin hoarding round a vacant plot.
  {
    const gx = 386, gz = 213, y = gh(gx, gz), rot = -0.22;
    b.with([Tr(gx, y, gz), RY(rot)], () => {
      for (const s of [-1, 1]) { b.box("paintW", 0.9, 2.6, 0.9, Tr(s * 4.2, -0.3, 0)); b.box("trim", 1.1, 0.2, 1.1, Tr(s * 4.2, 2.3, 0)); }
      b.box("paintW", 2.0, 2.4, 1.8, Tr(0, 0, -0.6)); b.box("paintW", 2.4, 0.15, 2.2, Tr(0, 2.4, -0.6));
      b.box("winDark", 1.2, 0.8, 0.03, Tr(0, 1.2, 0.31));
      b.add(sign("sKruti", "Kumar Kruti Co-Op Hsg Society Ltd", { w: 1024, h: 128, bg: "#e86a12", fg: "#ffffff", font: "bold 58px sans-serif" }), Geo.panel(3.0, 0.38), Tr(0, 2.6, 0.35));
      for (const s of [-1, 1]) for (let k = 0; k < 9; k++) b.box("iron", 0.04, 1.6, 0.04, Tr(s * (1.3 + k * 0.3), 0, 0));
    });
    reg("tinG", std({ color: 0x2e8a47, roughness: 0.5, metalness: 0.4, side: T.DoubleSide }));
    reg("tinW", std({ color: 0xf0f0ea, roughness: 0.5, metalness: 0.4, side: T.DoubleSide }));
    const H = [[324, 204], [377, 214], [372, 162], [326, 158]];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = H[k], [bx, bz] = H[(k + 1) % 4], Ls = Math.hypot(bx - ax, bz - az), n = Math.ceil(Ls / 1.0), rot = Math.atan2(-(bz - az), bx - ax);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        b.with([Tr(x, gh(x, z) - 0.2, z), RY(rot)], () => b.add(j % 2 ? "tinG" : "tinW", Geo.panel(Ls / n + 0.01, 3.2)));
        if (j % 3 === 0) b.with([Tr(x, gh(x, z) - 0.3, z), RY(rot)], () => b.box("iron", 0.06, 3.4, 0.06, Tr(0, 0, -0.08)));
      }
    }
  }
  // the divided road in front of the towers: a median kerb painted black and white, with low shrubs
  {
    reg("kerbB", std({ color: 0x1a1a1a, roughness: 0.7 }));
    const a = [145.5, 176.5], c = [381, 224.5], Ls = Math.hypot(c[0] - a[0], c[1] - a[1]), rot = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
    const n = Math.floor(Ls / 1.0);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t, y = gh(x, z);
      b.with([Tr(x, y, z), RY(rot)], () => { b.box(j % 2 ? "kerbB" : "paintW", 1.0, 0.32, 0.18, Tr(0, -0.05, 0.45)); b.box(j % 2 ? "kerbB" : "paintW", 1.0, 0.32, 0.18, Tr(0, -0.05, -0.45)); b.box("soil", 1.0, 0.22, 0.72, Tr(0, -0.05, 0)); });
      if (j % 2 === 0) b.add(j % 4 ? "shrub" : "shrub2", Geo.lathe([[0.001, 0], [0.35, 0.2], [0.3, 0.55], [0.001, 0.75]], 6), Tr(x, y + 0.15, z));
    }
  }

  // ---------------------------------------------------------------- housing societies
  // four instanced tower types: floors, width, depth, wall colour, accent colour
  const TYPES = [
    { floors: 7, W: 22, D: 15, wall: 0xf1e6cf, acc: 0xc8753a },
    { floors: 9, W: 20, D: 16, wall: 0xf4f0e8, acc: 0x6b7f96 },
    { floors: 11, W: 24, D: 15, wall: 0xeed9c4, acc: 0x8a4a3a },
    { floors: 8, W: 26, D: 14, wall: 0xe9ece6, acc: 0x4f7a5c },
    { floors: 11, W: 22, D: 16, wall: 0xe8c9bb, acc: 0x9a6a5a }, // Kumar Sophronia, pinkish beige
  ];
  const SGF = 3.2, SFH = 3.05;
  const typeGeo = TYPES.map((t, ti) => {
    const tb = new Builder();
    reg("socWall" + ti, (() => { const m = mats.get("plaster").clone(); m.map = null; m.color.setHex(t.wall); return m; })());
    reg("socAcc" + ti, std({ color: t.acc, roughness: 0.8 }));
    const wall = "socWall" + ti, acc = "socAcc" + ti;
    const { W, D, floors } = t, yTop = SGF + floors * SFH;
    // stilt floor: columns and a ceiling slab; the lift and stair core comes down to the ground
    for (let x = -W / 2 + 0.3; x <= W / 2; x += W / 5) for (let z = -D / 2 + 0.3; z <= D / 2; z += D / 3) tb.box("concrete", 0.5, SGF, 0.5, Tr(Math.min(x, W / 2 - 0.3), 0, Math.min(z, D / 2 - 0.3)));
    tb.box(wall, 4.2, SGF, 5, Tr(0, 0, 0)); tb.box("teak", 1.2, 2.1, 0.05, Tr(0, 0, 2.52));
    tb.box(wall, W, yTop - SGF, D, Tr(0, SGF, 0));
    tb.box("concrete", W + 0.2, 0.25, D + 0.2, Tr(0, SGF - 0.25, 0));
    // floor bands
    for (let f = 0; f <= floors; f++) tb.box(f === floors ? acc : wall, W + 0.15, 0.22, D + 0.15, Tr(0, SGF + f * SFH - 0.05, 0));
    tb.box("deck", W - 0.2, 0.02, D - 0.2, Tr(0, yTop + 0.17, 0));
    // faces: windows with grills, balconies on the long faces, AC units
    const faces = [[W, [Tr(0, 0, D / 2)], true], [W, [Tr(0, 0, -D / 2), RY(PI)], true], [D, [Tr(W / 2, 0, 0), RY(PI / 2)], false], [D, [Tr(-W / 2, 0, 0), RY(-PI / 2)], false]];
    for (const [L, m, long] of faces) tb.with(m, () => {
      const nb = Math.round(L / 3.4), bw = L / nb;
      for (let f = 0; f < floors; f++) for (let i = 0; i < nb; i++) {
        const x = -L / 2 + bw * (i + 0.5), y = SGF + f * SFH + 0.9;
        const balcony = long && (i % 3 === 1);
        if (balcony) {
          tb.box("concrete", bw + 0.3, 0.15, 1.3, Tr(x, y - 0.95, 0.65));
          tb.box("ribbon", bw - 0.6, 2.1, 0.02, Tr(x, y - 0.8, 0.02));
          tb.box("frame", bw - 0.5, 0.06, 0.06, Tr(x, y - 0.8 + 2.1, 0.04));
          tb.box("iron", bw + 0.3, 0.05, 0.05, Tr(x, y + 0.2, 1.28));
          for (let k = 0; k <= 3; k++) tb.box("iron", 0.03, 1.0, 0.03, Tr(x - bw / 2 - 0.1 + (k * (bw + 0.2)) / 3, y - 0.8, 1.28));
          tb.add("glass", Geo.panel(bw + 0.2, 0.9), Tr(x, y - 0.75, 1.28));
          tb.box(acc, 0.25, SFH, 1.3, Tr(x + bw / 2 + 0.05, y - 0.95, 0.65)); // balcony side wall
        } else {
          const ww = Math.min(1.8, bw - 1.0);
          tb.add("frame", Geo.panel(ww + 0.16, 1.5), Tr(x, y - 0.08, 0.015)); // white frame, the glass sits in front of it
          tb.add("ribbon", Geo.panel(ww, 1.34), Tr(x, y, 0.03));
          tb.add("frame", Geo.panel(0.05, 1.34), Tr(x, y, 0.035));
          tb.add("iron", Geo.panel(ww + 0.1, 0.03), Tr(x, y + 0.45, 0.16)); tb.add("iron", Geo.panel(ww + 0.1, 0.03), Tr(x, y + 0.9, 0.16)); // grill bars
          tb.box(wall, ww + 0.5, 0.1, 0.6, Tr(x, y + 1.5, 0.3)); // chajja (sunshade)
          if ((i + f) % 4 === 0) { tb.box("paintW", 0.8, 0.55, 0.3, Tr(x + ww / 2 + 0.55, y - 0.6, 0.17)); tb.add("black", Geo.prism(0.2, 0.2, 0.02, 8), Tr(x + ww / 2 + 0.55, y - 0.32, 0.33), RX(PI / 2)); }
        }
      }
      // vertical accent strip
      tb.box(acc, 0.8, yTop - SGF, 0.12, Tr(-L / 2 + 0.6, SGF, 0.06));
    });
    // stair core with jali on one short face
    tb.with([Tr(W / 2 + 1.4, 0, 0)], () => {
      tb.box(wall, 2.8, yTop + 2.6, 5);
      for (let y = 1; y < yTop; y += 0.5) tb.box("ribbon", 0.02, 0.25, 3.6, Tr(1.41, y, 0));
    });
    // roof: parapet, lift machine room, RCC overhead tank with black Sintex tanks, dish antennas
    tb.with([Tr(0, yTop, 0)], () => {
      for (const s of [-1, 1]) { tb.box(wall, W, 1.0, 0.2, Tr(0, 0, s * (D / 2 - 0.1))); tb.box(wall, 0.2, 1.0, D, Tr(s * (W / 2 - 0.1), 0, 0)); }
      tb.box(wall, 4.2, 2.8, 5, Tr(0, 0, 0));
      for (const s of [-1, 1]) tb.box("concrete", 0.4, 2.4, 0.4, Tr(-W / 4 + s * 2, 0, -D / 4)), tb.box("concrete", 0.4, 2.4, 0.4, Tr(-W / 4 + s * 2, 0, -D / 4 + 3.5));
      tb.box(wall, 5, 2.0, 4.5, Tr(-W / 4, 2.4, -D / 4 + 1.75));
      for (let k = 0; k < 3; k++) tb.add("tank", Geo.lathe([[0.001, 0], [0.75, 0.02], [0.78, 1.2], [0.5, 1.4], [0.001, 1.45]], 12), Tr(W / 4 - 2 + k * 1.8, 0, D / 4));
      for (let k = 0; k < 2; k++) tb.add("paintW", Geo.lathe([[0.001, 0], [0.45, 0.15], [0.5, 0.2]], 12), Tr(-W / 2 + 1.5 + k * 1.5, 1.2, D / 2 - 1.2), RX(1.0));
    });
    return { tb, t, yTop };
  });

  const instances = TYPES.map(() => []);
  const socPlaced = [];
  for (const [px, pz, pw, pd, name] of PLOTS) {
    const sr = rng(Math.round(px * 7 + pz * 13));
    const cx = px + pw / 2, cz = pz + pd / 2;
    // compound wall
    const wallSeg = (ax, az, bx, bz, gap) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 3), rot = Math.atan2(-(bz - az), bx - ax);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n; if (gap && Math.abs(t - 0.5) < 5 / L) continue;
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = gh(x, z);
        b.with([Tr(x, y, z), RY(rot)], () => {
          if (name === "Kumar Sophronia") { // iron fence on a stone plinth
            b.box("cladDark", L / n + 0.02, 1.2, 0.35, Tr(0, -0.5, 0)); b.box("cladDark", 0.45, 2.4, 0.45, Tr(-L / n / 2, -0.5, 0));
            for (let q = 0; q < 8; q++) b.box("iron", 0.03, 1.4, 0.03, Tr(-L / n / 2 + (q + 0.5) * (L / n / 8), 0.7, 0));
            b.box("iron", L / n, 0.05, 0.05, Tr(0, 2.05, 0));
          } else { b.box("cream", L / n + 0.02, 2.0, 0.23, Tr(0, -0.5, 0)); b.box("trim", L / n + 0.03, 0.08, 0.3, Tr(0, 1.5, 0)); b.box("cream", 0.35, 2.3, 0.35, Tr(-L / n / 2, -0.5, 0)); }
        });
      }
    };
    wallSeg(px, pz, px + pw, pz, false); wallSeg(px + pw, pz, px + pw, pz + pd, false);
    wallSeg(px + pw, pz + pd, px, pz + pd, true); wallSeg(px, pz + pd, px, pz, false);
    // gate arch with the society's name, guard cabin
    {
      const gx = cx, gz = pz + pd, y = gh(gx, gz);
      b.with([Tr(gx, y, gz)], () => {
        for (const s of [-1, 1]) { b.box("cream", 0.8, 4.2, 0.8, Tr(s * 3.6, -0.4, 0)); b.box("trim", 1.0, 0.2, 1.0, Tr(s * 3.6, 3.8, 0)); }
        b.box("cream", 8.0, 0.9, 0.6, Tr(0, 3.4, 0));
        b.add(sign("sSoc" + name, name, { w: 1024, h: 128, bg: "#7a1f1f", fg: "#f7e7b5", font: "bold 72px Georgia, serif", border: "#e0b84a" }), Geo.panel(6.6, 0.75), Tr(0, 3.47, 0.31));
        for (const s of [-1, 1]) for (let k = 0; k < 10; k++) b.box("iron", 0.04, 1.8, 0.04, Tr(s * (0.3 + k * 0.32), 0, 0));
        b.box("iron", 6.6, 0.05, 0.05, Tr(0, 1.8, 0)); b.box("iron", 6.6, 0.05, 0.05, Tr(0, 0.2, 0));
        b.with([Tr(6.2, 0, -2.2)], () => { b.box("cream", 2.2, 2.5, 2.2); b.add("tileRoof", hipRoofGeo(2.8, 2.8, 0.8), Tr(0, 2.5, 0)); b.box("winDark", 1.2, 0.9, 0.03, Tr(0, 1.1, 1.11)); });
      });
    }
    drape("paver", [[px + 2, pz + 2], [px + pw - 2, pz + 2], [px + pw - 2, pz + pd - 2], [px + 2, pz + pd - 2]], 0.05, 4);
    // towers: two or three, pick types, keep a court in the middle
    const nT = pw >= 70 && sr() < 0.55 ? 3 : 2;
    const slots = nT === 3 ? [[-18, -16], [18, -16], [0, 14]] : [[-16, -8], [17, 6]];
    const used = [];
    for (let k = 0; k < nT; k++) {
      const ti = name === "Kumar Sophronia" ? 4 : Math.floor(sr() * 4), t = TYPES[ti];
      const [ox, oz] = slots[k];
      const x = cx + ox, z = cz + oz, rot = sr() < 0.5 ? 0 : PI;
      let gmax = -Infinity, gmin = Infinity;
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const h = gh(x + (dx * t.W) / 2, z + (dz * t.D) / 2); gmax = Math.max(gmax, h); gmin = Math.min(gmin, h); }
      const fy = gmax + 0.45;
      instances[ti].push({ x, y: fy, z, rot });
      b.box("cladDark", t.W + 0.6, fy - gmin + 1.2, t.D + 0.6, Tr(x, gmin - 1.2, z)); // plinth to the ground
      const rise = fy - gh(x, z + t.D / 2 + 3);
      b.with([Tr(x, fy, z + (rot ? -1 : 1) * (t.D / 2)), RY(rot)], () => stepRun("trim", 0, 0, 3, rise, { cheek: false, rails: true }));
      used.push([x, z, t.W, t.D]);
    }
    // parked cars along the inside of the wall, a garden with swings and a slide, benches, lamps
    parkingRow(px + 4, pz + 4, px + pw - 4, pz + 4, 1, Math.floor(sr() * 7), 0.75);
    {
      const gx = nT === 3 ? cx : cx + 10, gz = nT === 3 ? cz - 2 : cz - 22, y = gh(gx, gz);
      drape("lawn", [[gx - 7, gz - 5], [gx + 7, gz - 5], [gx + 7, gz + 5], [gx - 7, gz + 5]], 0.08, 2);
      b.with([Tr(gx - 3, y, gz)], () => { // swings
        for (const s of [-1, 1]) { b.box("redPaint", 0.08, 2.4, 0.08, Tr(s * 1.6, 0, -0.6), RX(0.2)); b.box("redPaint", 0.08, 2.4, 0.08, Tr(s * 1.6, 0, 0.6), RX(-0.2)); }
        b.box("redPaint", 3.4, 0.08, 0.08, Tr(0, 2.3, 0));
        for (const s of [-0.7, 0.7]) { b.box("metal", 0.02, 1.8, 0.02, Tr(s - 0.2, 0.5, 0)); b.box("metal", 0.02, 1.8, 0.02, Tr(s + 0.2, 0.5, 0)); b.box("yellowPaint", 0.5, 0.05, 0.25, Tr(s, 0.5, 0)); }
      });
      b.with([Tr(gx + 3.5, y, gz)], () => { // slide
        b.box("bluePaint", 1.0, 1.6, 1.0); b.box("yellowPaint", 0.6, 0.05, 3.2, Tr(0, 0.8, 1.8), RX(0.5));
        for (let k = 0; k < 5; k++) b.box("metal", 0.5, 0.04, 0.2, Tr(0, k * 0.32, -0.7));
      });
      bench(gx, y, gz + 4, PI); bench(gx, y, gz - 4, 0);
      for (const s of [-1, 1]) lampPost(gx + s * 7.5, y, gz + 5, 4);
    }
    socPlaced.push({ name, px, pz, pw, pd, towers: used });
  }

  // instanced society towers
  const groups = [];
  if (!T.InstancedMesh || !T.Matrix4) return { groups, societies: socPlaced, instTris: 0 };
  typeGeo.forEach(({ tb }, ti) => {
    const list = instances[ti]; if (!list.length) return;
    const g = tb.build(T, (k) => mats.get(k), "HD_SocietyType" + ti);
    const inst = new T.Group(); inst.name = "HD_Societies_" + ti;
    for (const mesh of [...g.children]) {
      const im = new T.InstancedMesh(mesh.geometry, mesh.material, list.length);
      im.name = mesh.name; im.castShadow = mesh.castShadow; im.receiveShadow = true;
      const M = new T.Matrix4();
      list.forEach((p, i) => { M.makeRotationY(p.rot); M.setPosition(p.x, p.y, p.z); im.setMatrixAt(i, M); });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere?.();
      inst.add(im);
    }
    groups.push(inst);
  });
  const instTris = typeGeo.reduce((s, { tb }, ti) => s + tb.tris * instances[ti].length, 0);
  return { groups, societies: socPlaced, instTris };
}

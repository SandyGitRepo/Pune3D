// Pune 3D hyper-detailed near-LOD vehicles (v47.1). Original designs, no logos, no downloads.
// Curved lofted bodies, real tyres and alloys with brake discs and calipers, lamp clusters,
// Indian number plates, mirrors, wipers, grilles, interiors with drivers, helmeted riders.
// Built once per kind (geometry merged per material), instanced per vehicle with its own paint,
// lamps (for brake lights / indicators) and plate. Model space: +X forward, +Y up, +Z right.

import {
  kitInit, loft, sweep, lathe, flipZ, Parts, mergeGeos, circleProfile, rrectProfile,
  tyreTex, grilleTex, bodyDetailTex, plateTex, randomPlate, tailTex, headTex, destTex, fabricTex, grainTex,
} from "./hd_kit.js?v=49.0";

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
// piecewise-smooth interpolation through keyframes [[x, v], ...] (x ascending)
function kf(keys, x) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [x0, v0] = keys[i], [x1, v1] = keys[i + 1];
    if (x <= x1) return lerp(v0, v1, smooth((x - x0) / (x1 - x0 || 1)));
  }
  return keys[keys.length - 1][1];
}

// Lower-body cross-section: rounded superellipse with tumblehome and sill tuck
function bodyRing(x, yb, yt, w, n = 5, N = 40, tuckTop = 0.12, tuckBot = 0.1) {
  const pts = [], yc = (yb + yt) / 2, h = Math.max(0.01, (yt - yb) / 2);
  for (let k = 0; k <= N; k++) {
    const a = -Math.PI / 2 + (k / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let z = w * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const y = yc + h * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    const t = (y - yc) / h;
    z *= t > 0 ? 1 - tuckTop * t * t : 1 - tuckBot * t * t;
    pts.push([x, y, z]);
  }
  return pts;
}

// ---------------------------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------------------------
function buildWheelGeos(THREE, r, w, style) {
  // tyre: sidewall bulge + flat crown, around Y then turned so the axle is Z (outer face +Z)
  const rb = r * 0.64;
  const prof = [
    [rb, -w * 0.5], [r * 0.8, -w * 0.52], [r * 0.95, -w * 0.47], [r, -w * 0.36], [r, 0], [r, w * 0.36], [r * 0.95, w * 0.47], [r * 0.8, w * 0.52], [rb, w * 0.5],
  ];
  const tyre = lathe(prof, 32); tyre.rotateX(Math.PI / 2);
  const P = new Parts();
  // rim barrel + dished face
  const barrel = lathe([[rb * 1.0, w * 0.44], [rb * 0.98, -w * 0.4], [rb * 0.9, -w * 0.42]], 28); barrel.rotateX(Math.PI / 2); P.add("rim", barrel);
  const face = lathe([[rb * 1.0, w * 0.44], [rb * 0.86, w * 0.4], [rb * 0.3, w * 0.3], [rb * 0.22, w * 0.42], [0.001, w * 0.44]], 24); face.rotateX(Math.PI / 2); P.add("rimDark", face);
  const nSp = style === "steel" ? 0 : style === "sport" ? 10 : style === "moto" ? 0 : 5;
  for (let i = 0; i < nSp; i++) {
    const a = (i / nSp) * Math.PI * 2;
    const sp = new THREE.BoxGeometry(rb * (style === "sport" ? 0.1 : 0.2), rb * 0.78, w * 0.12);
    sp.translate(0, rb * 0.55, w * 0.44); sp.rotateZ(a); P.add("rim", sp);
  }
  if (style === "steel") { // steel wheel with cover
    const cov = lathe([[rb * 0.95, w * 0.45], [rb * 0.7, w * 0.5], [rb * 0.2, w * 0.52], [0.001, w * 0.52]], 24); cov.rotateX(Math.PI / 2); P.add("rim", cov);
    for (let i = 0; i < 8; i++) { const hole = new THREE.BoxGeometry(rb * 0.12, rb * 0.24, 0.01); hole.translate(0, rb * 0.62, w * 0.5); hole.rotateZ(i * Math.PI / 4); P.add("rimDark", hole); }
  }
  if (style === "moto") { // wire spokes
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, side = i % 2 ? 1 : -1;
      const sp = new THREE.CylinderGeometry(0.004, 0.004, rb * 0.92, 4);
      sp.translate(0, rb * 0.5, 0); sp.rotateX(side * 0.12); sp.rotateZ(a + 0.15); P.add("rim", sp);
    }
  }
  // hub cap + lug nuts
  const hub = new THREE.CylinderGeometry(rb * 0.2, rb * 0.22, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0, w * 0.47); P.add("rim", hub);
  if (style !== "moto") for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, lug = new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6).rotateX(Math.PI / 2);
    lug.translate(Math.cos(a) * rb * 0.3, Math.sin(a) * rb * 0.3, w * 0.48); P.add("rimDark", lug);
  }
  const rim = P.merged();
  // brake disc + caliper (do not spin)
  const B = new Parts();
  const disc = new THREE.CylinderGeometry(rb * 0.78, rb * 0.78, 0.02, 24).rotateX(Math.PI / 2).translate(0, 0, w * 0.1);
  B.add("disc", disc);
  const cal = new THREE.BoxGeometry(rb * 0.3, rb * 0.5, 0.07).translate(0, 0, w * 0.18); cal.rotateZ(-0.6); cal.translate(-rb * 0.42, rb * 0.36, 0);
  B.add("caliper", cal);
  const brake = B.merged();
  const mirror = (m) => { const o = new Map(); for (const [k, g] of m) o.set(k, flipZ(g)); return o; };
  return { R: { tyre, rim, brake }, L: { tyre: flipZ(tyre), rim: mirror(rim), brake: mirror(brake) }, r };
}

// Seated person (driver / passenger) facing +X; hands reach to (hx, hy) ahead
function addPerson(P, THREE, x, y, z, { helmet = false, lean = 0, hands = 0.38, armY = 0.34, legs = "seat", cloth = "cloth1" } = {}) {
  // torso
  { // rounded torso: superellipse rings from hips to shoulders, leaned forward/back by lean
    const H = [[0, 0.12, 0.17], [0.12, 0.11, 0.155], [0.3, 0.12, 0.19], [0.44, 0.11, 0.2], [0.5, 0.08, 0.15], [0.54, 0.04, 0.07]], rings = [];
    const cl = Math.cos(lean), sl = Math.sin(lean);
    for (const [h, d, w] of H) {
      const ring = [];
      for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a); const dx = d * Math.sign(c) * Math.pow(Math.abs(c), 0.6), dz = w * Math.sign(s2) * Math.pow(Math.abs(s2), 0.6); ring.push([x + dx * cl - h * sl, y + dx * sl + h * cl, z + dz]); }
      rings.push(ring);
    }
    P.add(cloth, loft(rings, { capStart: true, capEnd: true }));
  }
  const sh = new THREE.SphereGeometry(0.1, 10, 8); sh.scale(1.1, 0.8, 1.9); sh.translate(x - Math.sin(lean) * 0.48, y + 0.46 * Math.cos(lean), z); P.add(cloth, sh);
  // head + neck
  const hx = x - Math.sin(lean) * 0.6 + 0.02, hy = y + 0.66 * Math.cos(lean);
  const neck = new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8).translate(hx - 0.01, hy - 0.08, z); P.add("skin", neck);
  const head = new THREE.SphereGeometry(0.1, 14, 12); head.scale(1.05, 1.15, 0.92); head.translate(hx, hy + 0.04, z); P.add("skin", head);
  if (helmet) {
    const hel = new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62); hel.scale(1.08, 1.05, 1); hel.translate(hx - 0.01, hy + 0.03, z); P.add("helmet", hel);
    const vis = new THREE.SphereGeometry(0.138, 14, 8, -0.9, 1.8, Math.PI * 0.32, Math.PI * 0.24); vis.scale(1.08, 1.05, 1); vis.translate(hx - 0.01, hy + 0.03, z); P.add("visor", vis);
  } else {
    const hair = new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5); hair.scale(1.08, 1.0, 0.98); hair.translate(hx - 0.012, hy + 0.06, z); P.add("hair", hair);
  }
  // arms to the hands
  for (const s of [-1, 1]) {
    const sx = x - Math.sin(lean) * 0.44, sy = y + 0.42 * Math.cos(lean), sz = z + s * 0.19;
    const ex = x + hands, ey = y + armY, ez = z + s * 0.2;
    P.add(cloth, sweep([[sx, sy, sz], [lerp(sx, ex, 0.5), lerp(sy, ey, 0.5) - 0.06, lerp(sz, ez, 0.5)], [ex, ey, ez]], circleProfile(0.045, 8)));
    P.add("skin", new THREE.SphereGeometry(0.04, 8, 6).translate(ex + 0.02, ey, ez));
    if (legs === "seat") {
      P.add("trousers", sweep([[x, y + 0.02, z + s * 0.1], [x + 0.42, y + 0.04, z + s * 0.12], [x + 0.48, y - 0.38, z + s * 0.13]], circleProfile(0.065, 8)));
    } else if (legs === "astride") {
      P.add("trousers", sweep([[x, y + 0.02, z + s * 0.11], [x + 0.32, y - 0.02, z + s * 0.2], [x + 0.36, y - 0.42, z + s * 0.2]], circleProfile(0.068, 8)));
      P.add("shoe", new THREE.BoxGeometry(0.22, 0.08, 0.1).translate(x + 0.42, y - 0.45, z + s * 0.2));
    } else if (legs === "scooter") {
      P.add("trousers", sweep([[x, y + 0.02, z + s * 0.1], [x + 0.34, y + 0.0, z + s * 0.13], [x + 0.4, y - 0.38, z + s * 0.14]], circleProfile(0.068, 8)));
      P.add("shoe", new THREE.BoxGeometry(0.22, 0.08, 0.1).translate(x + 0.46, y - 0.42, z + s * 0.14));
    }
  }
}

// Seats for car interiors
function addSeat(P, THREE, x, y, z) {
  P.add("seat", sweep([[x - 0.02, y, z - 0.24], [x - 0.02, y, z + 0.24]], rrectProfile(0.48, 0.12, 0.04).map(([a, b]) => [b, a]), { up: [1, 0, 0] }));
  const back = new THREE.BoxGeometry(0.12, 0.6, 0.46); back.translate(0, 0.3, 0); back.rotateZ(0.2); back.translate(x - 0.24, y + 0.05, z); P.add("seat", back);
  const hr = new THREE.BoxGeometry(0.1, 0.16, 0.26); hr.translate(x - 0.36, y + 0.72, z); P.add("seat", hr);
}

function steeringWheel(P, THREE, x, y, z, r = 0.19) {
  const ring = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; ring.push([x + Math.sin(a) * r * 0.42, y + Math.cos(a) * r, z + Math.sin(a) * r * 0.9 * 0 + Math.sin(a) * 0]); }
  // a tilted ring in the x-y plane facing the driver
  const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; pts.push([x - Math.cos(a) * r * 0.35, y + Math.cos(a) * r * 0.94, z + Math.sin(a) * r]); }
  P.add("black", sweep(pts, circleProfile(0.018, 6), { capStart: false, capEnd: false }));
  P.add("black", new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10).rotateZ(Math.PI / 2 - 0.35).translate(x, y, z));
  void ring;
}

function plate(P, THREE, key, x, y, z, yaw, w = 0.52, h = 0.12) {
  const nx = Math.sin(yaw), nz = Math.cos(yaw);
  const g = new THREE.PlaneGeometry(w, h); g.rotateY(yaw); g.translate(x, y, z); P.add(key, g);
  const fr = new THREE.BoxGeometry(w + 0.024, h + 0.024, 0.014); fr.rotateY(yaw); fr.translate(x - nx * 0.008, y, z - nz * 0.008); P.add("black", fr);
}

// ---------------------------------------------------------------------------------------------
// CARS: hatch, sedan, supercar, suv4x4 / hero
// ---------------------------------------------------------------------------------------------
const CAR = {
  hatch: {
    L: 3.72, W: 1.68, H: 1.5, wr: 0.31, tw: 0.2, wx: [1.18, -1.18], wz: 0.74, clr: 0.18, style: "alloy",
    top: [[-1, 0.58], [-0.96, 0.9], [-0.9, 0.98], [-0.2, 0.96], [0.3, 0.95], [0.5, 0.86], [0.9, 0.74], [1, 0.56]],
    wid: [[-1, 0.7], [-0.93, 0.82], [-0.6, 0.84], [0.6, 0.84], [0.93, 0.8], [1, 0.66]],
    gh: { x0: 0.52, xA: 0.12, xC: -0.82, x1: -0.92, roof: 1.5, wRoofK: 0.8 },
    seams: [0.33, 0.55, 0.77], hood: 0.78, boot: 0.07, rearGlassSteep: true,
  },
  sedan: {
    L: 4.38, W: 1.76, H: 1.47, wr: 0.33, tw: 0.21, wx: [1.34, -1.34], wz: 0.78, clr: 0.17, style: "alloy",
    top: [[-1, 0.62], [-0.95, 0.92], [-0.6, 0.95], [-0.35, 0.96], [0.25, 0.96], [0.42, 0.88], [0.9, 0.76], [1, 0.58]],
    wid: [[-1, 0.72], [-0.93, 0.85], [-0.6, 0.88], [0.6, 0.88], [0.93, 0.84], [1, 0.68]],
    gh: { x0: 0.42, xA: 0.05, xC: -0.4, x1: -0.66, roof: 1.47, wRoofK: 0.78 },
    seams: [0.3, 0.5, 0.7], hood: 0.74, boot: 0.2,
  },
  supercar: {
    L: 4.35, W: 1.92, H: 1.16, wr: 0.34, tw: 0.27, wx: [1.38, -1.38], wz: 0.84, clr: 0.12, style: "sport",
    top: [[-1, 0.62], [-0.9, 0.82], [-0.5, 0.86], [-0.15, 0.82], [0.25, 0.74], [0.8, 0.6], [1, 0.42]],
    wid: [[-1, 0.8], [-0.9, 0.95], [-0.5, 0.98], [0.2, 0.93], [0.9, 0.86], [1, 0.7]],
    gh: { x0: 0.28, xA: -0.08, xC: -0.42, x1: -0.78, roof: 1.16, wRoofK: 0.72 },
    seams: [0.42, 0.62], hood: 0.7, boot: 0.13, wing: true,
  },
  suv4x4: {
    L: 4.5, W: 1.84, H: 1.92, wr: 0.42, tw: 0.27, wx: [1.32, -1.3], wz: 0.8, clr: 0.32, style: "steel",
    top: [[-1, 0.86], [-0.97, 1.12], [-0.9, 1.15], [0.3, 1.13], [0.5, 1.12], [0.92, 1.06], [1, 0.82]],
    wid: [[-1, 0.84], [-0.96, 0.9], [0.9, 0.9], [1, 0.84]],
    gh: { x0: 0.5, xA: 0.36, xC: -0.9, x1: -0.93, roof: 1.92, wRoofK: 0.9 },
    seams: [0.33, 0.56, 0.76], hood: 0.77, boot: 0.04, boxy: true,
  },
};
CAR.hero = { ...CAR.suv4x4, hero: true };
// Five-door off-roader: long boxy body, upright glass, flared black arches, tailgate spare, two-tone alloys
CAR.offroad5 = {
  ...CAR.suv4x4, L: 4.43, W: 1.87, H: 1.92, wr: 0.41, tw: 0.26, wx: [1.42, -1.42], wz: 0.8, style: "alloy",
  gh: { x0: 0.5, xA: 0.37, xC: -0.9, x1: -0.93, roof: 1.92, wRoofK: 0.9 },
  seams: [0.3, 0.52, 0.74], bullbar: false, step: true, darkRoof: true,
};
// Compact crossover SUV: tall hatch body, black arch cladding, roof rails
CAR.csuv = {
  L: 3.99, W: 1.79, H: 1.62, wr: 0.35, tw: 0.22, wx: [1.26, -1.26], wz: 0.78, clr: 0.24, style: "alloy",
  top: [[-1, 0.74], [-0.96, 1.02], [-0.9, 1.08], [-0.2, 1.06], [0.35, 1.05], [0.52, 0.98], [0.92, 0.86], [1, 0.68]],
  wid: [[-1, 0.74], [-0.93, 0.86], [-0.6, 0.88], [0.6, 0.88], [0.93, 0.84], [1, 0.7]],
  gh: { x0: 0.5, xA: 0.18, xC: -0.78, x1: -0.9, roof: 1.62, wRoofK: 0.8 },
  seams: [0.33, 0.55, 0.77], hood: 0.78, boot: 0.07, rearGlassSteep: true, cladding: true, rails: true,
};
// App taxi: a white sedan with a yellow (commercial) plate
CAR.taxi = { ...CAR.sedan, taxi: true };
// Large white van: short bonnet, tall roof, sliding side door
CAR.van = {
  L: 5.4, W: 1.98, H: 2.34, wr: 0.38, tw: 0.24, wx: [1.82, -1.62], wz: 0.86, clr: 0.24, style: "steel",
  top: [[-1, 1.0], [-0.98, 1.2], [-0.5, 1.22], [0.5, 1.22], [0.64, 1.18], [0.9, 1.02], [1, 0.78]],
  wid: [[-1, 0.88], [-0.97, 0.92], [0.85, 0.92], [1, 0.84]],
  gh: { x0: 0.66, xA: 0.5, xC: -0.96, x1: -0.975, roof: 2.34, wRoofK: 0.92 },
  seams: [0.28, 0.5, 0.78], hood: 0.82, boot: 0.02, boxy: true, bullbar: false, spare: false, step: false, rails: false, van: true,
};

function buildCarTemplate(THREE, kind) {
  const C = CAR[kind];
  const P = new Parts();
  const hl = C.L / 2;
  const X = (xn) => xn * hl;
  // --- lower body loft with wheel arches
  const xs = [];
  for (let i = 0; i <= 90; i++) xs.push(-1 + (2 * i) / 90);
  for (const wxp of C.wx) for (let t = -1.15; t <= 1.15; t += 0.08) xs.push((wxp + t * C.wr * 1.18) / hl);
  xs.sort((a, b) => a - b);
  const uniq = xs.filter((v, i) => i === 0 || v - xs[i - 1] > 0.004);
  const rings = [];
  const archR = C.wr * 1.14;
  for (const xn of uniq) {
    const x = X(xn);
    let yb = C.clr + (Math.abs(xn) > 0.88 ? (Math.abs(xn) - 0.88) * 2.2 * C.clr * 1.4 : 0);
    for (const wxp of C.wx) { const dx = x - wxp; if (Math.abs(dx) < archR) yb = Math.max(yb, C.wr + Math.sqrt(archR * archR - dx * dx) - 0.02); }
    const yt = kf(C.top, xn);
    const w = kf(C.wid, xn) * (C.W / 2) / 0.9 * 0.9;
    rings.push(bodyRing(x, Math.min(yb, yt - 0.05), yt, w, C.boxy ? 8 : 5, 44, C.boxy ? 0.05 : 0.12, C.boxy ? 0.04 : 0.1));
  }
  P.add("paint", loft(rings, { capStart: true, capEnd: true }));
  // surface point on the lower body at (x, angle a) pushed out by off; a = 0 is the right side, PI/2 the top
  const bodyAt = (x) => {
    const xn = Math.max(-1, Math.min(1, x / hl));
    let yb = C.clr + (Math.abs(xn) > 0.88 ? (Math.abs(xn) - 0.88) * 2.2 * C.clr * 1.4 : 0);
    const yt = kf(C.top, xn), w = kf(C.wid, xn) * (C.W / 2);
    return { yb: Math.min(yb, yt - 0.05), yt, w };
  };
  const nExp = C.boxy ? 8 : 5, tT = C.boxy ? 0.05 : 0.12, tB = C.boxy ? 0.04 : 0.1;
  const surfPt = (x, a, off) => {
    const { yb, yt, w } = bodyAt(x), yc = (yb + yt) / 2, h = (yt - yb) / 2, c = Math.cos(a), sn = Math.sin(a);
    let z = w * Math.sign(c) * Math.pow(Math.abs(c), 2 / nExp);
    const y = yc + h * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / nExp), t = (y - yc) / h;
    z *= t > 0 ? 1 - tT * t * t : 1 - tB * t * t;
    const dl = Math.hypot(z, (y - yc) * 1.2) || 1;
    return [x, y + ((y - yc) * 1.2 / dl) * off, z + (z / dl) * off];
  };
  // a lamp lens that hugs the body over x in [xa, xb], angle in [a0, a1] (right side; mirrored for s = -1)
  const lampPatch = (key, xa, xb, a0, a1, s, off = 0.006) => {
    const R = [];
    for (let i = 0; i <= 8; i++) {
      const x = lerp(xa, xb, i / 8), ring = [];
      for (let k = 0; k <= 8; k++) { const a = lerp(a0, a1, k / 8); ring.push(surfPt(x, s > 0 ? a : Math.PI - a, off)); }
      R.push(ring);
    }
    // add a thin rim so it reads as a separate part
    const out = [], inn = [];
    for (const ring of R) { out.push(ring); }
    P.add(key, loft(out));
    void inn;
  };
  // wheel-well liners (dark, hide the see-through under the arches)
  for (const wxp of C.wx) {
    const yTop = Math.min(C.wr + archR * 0.98, kf(C.top, wxp / hl) - 0.05), zl = C.W * 0.36, lr = [];
    for (const zz of [-zl, zl]) { const ring = []; for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI; ring.push([wxp + Math.cos(a) * archR * 0.98, C.wr + Math.sin(a) * (yTop - C.wr), zz]); } lr.push(ring); }
    P.add("black", loft(lr));
  }
  // underbody tray
  P.box("black", C.L * 0.86, 0.05, C.W * 0.8, 0, C.clr + 0.03, 0, 0, 0, 0, THREE);

  // --- greenhouse: glass loft + roof skin + pillars
  const G = C.gh;
  const gx = (t) => X(lerp(G.x0, G.x1, t));
  const gRings = [], rRings = [];
  const belt = (x) => kf(C.top, x / hl);
  const wAt = (x) => kf(C.wid, x / hl) * (C.W / 2);
  const roofY = (x) => {
    const xA = X(G.xA), xC = X(G.xC), x0 = X(G.x0), x1 = X(G.x1);
    if (x > xA) return lerp(G.roof - 0.02, belt(x0), Math.pow((x - xA) / (x0 - xA), 1.15));
    if (x < xC) return lerp(G.roof - 0.02, belt(x1), Math.pow((xC - x) / (xC - x1), C.rearGlassSteep || C.boxy ? 1.0 : 1.3));
    return G.roof - 0.02 + 0.015 * Math.sin(Math.PI * (x - xC) / (xA - xC));
  };
  const secAt = (x) => {
    const yb = belt(x) - 0.03, yr = Math.max(yb + 0.02, roofY(x));
    const wb = wAt(x) * (C.boxy ? 0.97 : 0.93), wr = Math.min(wb, wAt(x) * G.wRoofK);
    const rc = Math.min(0.08, (yr - yb) * 0.3);
    return { yb, yr, wb, wr, rc };
  };
  // shoulder point (edge between side glass and roof/windscreen), pushed outward by off
  const shoulder = (x, s, off = 0) => { const q = secAt(x); const a = Math.PI / 4; return [x, q.yr - q.rc + Math.sin(a) * q.rc + off * 0.7, s * (q.wr - (1 - Math.cos(a)) * q.rc + off * 0.7)]; };
  for (let i = 0; i <= 48; i++) {
    const x = gx(i / 48), { yb, yr, wb, wr, rc } = secAt(x);
    const ring = [[x, yb, 0], [x, yb, wb]];
    for (let k = 0; k <= 4; k++) { const a = (k / 4) * Math.PI / 2; ring.push([x, yr - rc + Math.sin(a) * rc, wr - (1 - Math.cos(a)) * rc]); }
    ring.push([x, yr, 0]);
    for (let k = 4; k >= 0; k--) { const a = (k / 4) * Math.PI / 2; ring.push([x, yr - rc + Math.sin(a) * rc, -(wr - (1 - Math.cos(a)) * rc)]); }
    ring.push([x, yb, -wb], [x, yb, 0]);
    gRings.push(ring);
  }
  P.add("glass", loft(gRings, { capStart: true, capEnd: true }));
  const xA = X(G.xA), x0 = X(G.x0), xC = X(G.xC), x1 = X(G.x1);
  // painted roof skin between the A and C pillar tops, wrapping over the shoulders
  for (let i = 0; i <= 20; i++) {
    const x = lerp(xC - 0.04, xA + 0.04, i / 20), { yr, wr, rc } = secAt(x), o = 0.014;
    const ring = [];
    for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI / 2; ring.push([x, yr - rc + Math.sin(a) * (rc + o), -(wr - rc + Math.cos(a) * (rc + o))]); }
    for (let k = 6; k >= 0; k--) { const a = (k / 6) * Math.PI / 2; ring.push([x, yr - rc + Math.sin(a) * (rc + o), wr - rc + Math.cos(a) * (rc + o)]); }
    ring.push([x, yr - rc - 0.01, wr - 0.02], [x, yr - rc - 0.01, -(wr - 0.02)], ring[0].slice());
    rRings.push(ring);
  }
  P.add(C.hero ? "paint2" : "paint", loft(rRings, { capStart: true, capEnd: true }));
  const sampleX = (xa, xb, n = 10) => { const o = []; for (let i = 0; i <= n; i++) o.push(lerp(xa, xb, i / n)); return o; };
  // side plate covering the side glass over [xa, xb] (C / D pillar, A-pillar root)
  const sidePlate = (xa, xb, key, s) => {
    const rings = [];
    for (const x of sampleX(xa, xb, 8)) {
      const { yb, yr, wb, wr, rc } = secAt(x), yt = yr - rc * 0.3, wt = wr - rc * 0.05;
      rings.push([[x, yb - 0.01, s * (wb + 0.003)], [x, yt, s * (wt + 0.003)], [x, yt, s * (wt + 0.016)], [x, yb - 0.01, s * (wb + 0.016)], [x, yb - 0.01, s * (wb + 0.003)]]);
    }
    P.add(key, loft(rings, { capStart: true, capEnd: true }));
  };
  for (const s of [-1, 1]) {
    // A and C pillars follow the real glass shoulder
    P.add("paint", sweep(sampleX(x0 - 0.01, xA - 0.02, 12).map((x) => shoulder(x, s, 0.01)), circleProfile(0.03, 8)));
    P.add("paint", sweep(sampleX(xC + 0.02, x1 + 0.01, 12).map((x) => shoulder(x, s, 0.01)), circleProfile(0.03, 8)));
    // black window frame along the roof edge
    P.add("black", sweep(sampleX(xA - 0.02, xC + 0.02, 12).map((x) => { const p = shoulder(x, s, 0.0); return [p[0], p[1] - 0.045, p[2] + s * 0.012]; }), rrectProfile(0.018, 0.02, 0.006)));
    // B pillar (black) and C pillar panel
    const xB = lerp(xA, xC, C.boxy ? 0.42 : 0.48);
    sidePlate(xB - 0.045, xB + 0.045, "black", s);
    const cEnd = kind === "hatch" || kind === "csuv" ? xC + 0.02 : kind === "sedan" || kind === "taxi" ? xC - 0.1 : kind === "supercar" ? xC - 0.02 : x1 + 0.14;
    sidePlate(x1 + 0.005, cEnd, C.hero ? "paint" : "paint", s);
    if (C.boxy) sidePlate(lerp(xB, xC, 0.55) - 0.03, lerp(xB, xC, 0.55) + 0.03, "black", s);
    const wb0 = secAt(x0).wb + 0.006, wb1 = secAt(x1).wb + 0.006;
    // window rubber along the belt + chrome strip
    P.add("black", sweep([[x0 - 0.02, belt(x0) + 0.0, s * (wb0 - 0.002)], [x1 + 0.04, belt(x1) + 0.0, s * (wb1 - 0.002)]], rrectProfile(0.02, 0.025, 0.006), { capStart: true, capEnd: true }));
    P.add("chrome", sweep([[lerp(x0, x1, 0.05), belt(x0) - 0.028, s * (wb0 + 0.002)], [lerp(x0, x1, 0.95), belt(x1) - 0.028, s * (wb1 + 0.002)]], rrectProfile(0.008, 0.012, 0.003)));
  }
  // windscreen and rear-glass frames (black ceramic border)
  P.add("black", sweep([[x0 + 0.01, belt(x0) + 0.005, -wAt(x0) * 0.85], [x0 + 0.01, belt(x0) + 0.005, wAt(x0) * 0.85]], rrectProfile(0.05, 0.02, 0.005)));

  // --- front: headlamps, grille, bumper, plate, fogs
  const xf = hl, yN = kf(C.top, 1) ;
  const wN = kf(C.wid, 0.98) * C.W / 2;
  const hy = yN - 0.08 - (C.boxy ? 0.05 : 0);
  for (const s of [-1, 1]) {
    if (C.boxy) { const lens = new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI); lens.rotateY(Math.PI / 2); lens.scale(0.08, 0.2, 0.2); lens.translate(xf - 0.03, hy, s * (wN - 0.28)); P.add("head", lens); }
    else {
      const hx0 = kind === "supercar" ? 0.42 : 0.3;
      lampPatch("head", xf - hx0, xf - 0.004, kind === "supercar" ? 0.55 : 0.35, kind === "supercar" ? 0.95 : 0.85, s);
      lampPatch("black", xf - hx0 - 0.02, xf - 0.002, kind === "supercar" ? 0.52 : 0.32, kind === "supercar" ? 0.98 : 0.88, s, 0.003);
      lampPatch("amber", xf - hx0 * 0.55, xf - 0.004, 0.12, 0.3, s);
    }
    if (C.boxy) { const ring = new THREE.CylinderGeometry(0.115, 0.115, 0.04, 20).rotateZ(Math.PI / 2).translate(xf - 0.03, hy, s * (wN - 0.28)); P.add("chrome", ring); }
    const drl = new THREE.BoxGeometry(0.03, 0.018, C.boxy ? 0.16 : 0.26); drl.rotateY(s * 0.3); drl.translate(xf - 0.03 - (C.boxy ? 0 : 0.05), hy - (C.boxy ? 0.14 : 0.06), s * (wN - 0.22)); P.add("head", drl);
    const ind = new THREE.BoxGeometry(0.04, 0.035, 0.08); ind.translate(xf - 0.05, hy - (C.boxy ? 0.14 : 0.1), s * (wN - 0.06)); P.add("amber", ind);
    const fog = new THREE.CylinderGeometry(0.04, 0.04, 0.03, 14).rotateZ(Math.PI / 2).translate(xf - 0.01, C.clr + 0.16, s * (wN - 0.18)); P.add("lens", fog);
    // side mirror
    const xm = x0 - 0.08, ym = belt(xm) + 0.1, zm = s * (wAt(xm) * 0.93 + 0.1);
    const mh = new THREE.SphereGeometry(0.5, 14, 10); mh.scale(0.12, 0.11, 0.2); mh.translate(xm, ym, zm); P.add("paint", mh);
    const mg = new THREE.PlaneGeometry(0.2, 0.1); mg.rotateY(-Math.PI / 2); mg.translate(xm - 0.061, ym, zm); P.add("mirror", mg);
    P.box("black", 0.08, 0.04, 0.1, xm + 0.02, ym - 0.05, s * (wAt(xm) * 0.93 + 0.04), 0, 0, 0, THREE);
    // door handles
    for (const u of C.seams.slice(0, -1)) {
      const xh = X(-1 + 2 * u) - 0.22, yh = belt(xh) - 0.12;
      const hw = wAt(xh) * (1 - 0.12 * 0.35) + 0.008;
      P.box("chrome", 0.16, 0.025, 0.025, xh, yh, s * hw, 0, 0, 0, THREE);
    }
    // side skirt
    P.add("black", sweep([[X(C.wx[1] / hl) + archR, C.clr + 0.04, s * (wAt(0) * 0.9)], [X(C.wx[0] / hl) - archR, C.clr + 0.04, s * (wAt(0) * 0.9)]], rrectProfile(0.06, 0.08, 0.02)));
    // rear lamps
    const ty = kf(C.top, -1) + (C.boxy ? -0.02 : 0.02) + (C.boxy ? 0.15 : 0.12) - 0.12;
    if (C.boxy) { lampPatch("tail", -hl + 0.004, -hl + 0.09, -0.05, 0.55, s); }
    else {
      lampPatch("tail", -hl + 0.004, -hl + (kind === "supercar" ? 0.22 : 0.32), kind === "supercar" ? 0.55 : 0.45, kind === "supercar" ? 0.9 : 0.92, s);
      lampPatch("black", -hl + 0.002, -hl + (kind === "supercar" ? 0.24 : 0.34), kind === "supercar" ? 0.52 : 0.42, kind === "supercar" ? 0.93 : 0.95, s, 0.003);
    }
    const ti = new THREE.BoxGeometry(0.03, 0.04, 0.09); ti.translate(-hl + 0.03, ty - (C.boxy ? 0.2 : 0.07), s * (kf(C.wid, -0.98) * C.W / 2 - 0.12)); P.add("amber", ti);
    const rv = new THREE.BoxGeometry(0.03, 0.035, 0.08); rv.translate(-hl + 0.03, C.clr + 0.2, s * 0.45); P.add("lens", rv);
  }
  // grille
  const gw = C.boxy ? wN * 1.05 : wN * 0.9, gh = C.boxy ? 0.3 : 0.14;
  const gr = new THREE.PlaneGeometry(gw, gh); gr.rotateY(Math.PI / 2); gr.translate(xf + 0.005, hy - (C.boxy ? 0.0 : 0.13), 0); P.add("grille", gr);
  P.add("chrome", sweep([[xf + 0.004, hy - (C.boxy ? 0 : 0.13) + gh / 2, -gw / 2], [xf + 0.004, hy - (C.boxy ? 0 : 0.13) + gh / 2, gw / 2]], circleProfile(0.01, 6)));
  // bumpers (wrap around the corners)
  const bump = (xe, yy, dir) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const t = -1 + i / 6, zz = t * (wN + 0.02); const bend = Math.pow(Math.abs(t), 4) * 0.2; pts.push([xe - dir * bend, yy, zz]); }
    P.add(C.boxy ? "black" : "paint", sweep(pts, rrectProfile(0.14, C.boxy ? 0.16 : 0.2, 0.05), { capStart: true, capEnd: true }));
  };
  bump(xf - 0.03, C.clr + 0.18, 1);
  bump(-hl + 0.03, C.clr + 0.2, -1);
  P.box("black", 0.04, 0.05, wN * 1.4, xf - 0.0, C.clr + 0.1, 0, 0, 0, 0, THREE);
  plate(P, THREE, "plate", xf + 0.045, C.clr + 0.24, 0, Math.PI / 2, 0.46, 0.11);
  plate(P, THREE, "plate", -hl - 0.045, C.clr + (C.boxy ? 0.45 : 0.42), 0, -Math.PI / 2, 0.46, 0.11);
  // exhaust
  P.add("chrome", new THREE.CylinderGeometry(0.035, 0.035, 0.1, 12).rotateZ(Math.PI / 2).translate(-hl + 0.01, C.clr + 0.06, -0.42));
  // wipers
  for (const s of [-0.35, 0.25]) P.box("black", 0.02, 0.015, 0.55, x0 - 0.05, belt(x0) + 0.03, s, 0, 0.15, 0.35, THREE);
  // antenna fin
  if (!C.boxy) { const fin = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); fin.scale(0.16, 0.07, 0.05); fin.translate(X(G.xC) + 0.05, G.roof, 0); P.add("black", fin); }
  // --- interior: dashboard, seats, steering wheel (right-hand drive), driver
  P.box("dash", 0.34, 0.16, C.W * 0.82, x0 - 0.2, belt(x0) - 0.08, 0, 0, 0, 0, THREE);
  const seatY = C.clr + (C.boxy ? 0.5 : kind === "supercar" ? 0.1 : 0.32);
  const xs1 = lerp(xA, xC, 0.22), xs2 = lerp(xA, xC, 0.85);
  addSeat(P, THREE, xs1, seatY, 0.38); addSeat(P, THREE, xs1, seatY, -0.38);
  if (kind !== "supercar") P.add("seat", sweep([[xs2 - 0.02, seatY, -0.62], [xs2 - 0.02, seatY, 0.62]], rrectProfile(0.48, 0.12, 0.04).map(([a, b]) => [b, a]), { up: [1, 0, 0] }));
  if (kind !== "supercar") { const bb = new THREE.BoxGeometry(0.12, 0.55, 1.24); bb.translate(0, 0.27, 0); bb.rotateZ(0.2); bb.translate(xs2 - 0.24, seatY + 0.05, 0); P.add("seat", bb); }
  steeringWheel(P, THREE, x0 - 0.45, belt(x0) - 0.02, 0.38);
  addPerson(P, THREE, xs1 - 0.12, seatY + 0.06, 0.38, { lean: kind === "supercar" ? 0.38 : 0.1, hands: x0 - 0.45 - (xs1 - 0.12) - 0.04, armY: belt(x0) - 0.02 - seatY - 0.06 });
  // --- kind extras
  if (C.wing) {
    P.box("black", 0.32, 0.03, C.W * 0.92, -hl + 0.2, kf(C.top, -1) + 0.32, 0, 0, 0, -0.08, THREE);
    for (const s of [-1, 1]) P.box("black", 0.16, 0.3, 0.04, -hl + 0.22, kf(C.top, -1) + 0.16, s * 0.6, 0, 0, 0.15, THREE);
    for (const s of [-1, 1]) P.box("black", 0.5, 0.08, 0.02, X(0.05), C.clr + 0.4, s * (wAt(0) * 0.97), 0, 0, 0, THREE); // side intakes
  }
  if (C.rails || C.cladding) for (const s of [-1, 1]) {
    if (C.rails) P.add("black", sweep([[X(G.xC) + 0.05, G.roof + 0.015, s * (wAt(0) * G.wRoofK - 0.08)], [X(G.xA) - 0.05, G.roof + 0.015, s * (wAt(0) * G.wRoofK - 0.08)]], rrectProfile(0.03, 0.04, 0.01)));
    if (C.cladding) for (const wxp of C.wx) { const arch = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); arch.push([wxp + Math.cos(a) * archR * 1.02, C.wr + Math.sin(a) * archR * 1.02, s * (wAt(wxp) * 0.97 + 0.015)]); } P.add("black", sweep(arch, rrectProfile(0.07, 0.03, 0.01))); }
  }
  if (C.boxy) {
    // roof rails, snorkel-free rugged bits, bull bar, side step, spare wheel
    for (const s of [-1, 1]) {
      if (C.rails !== false) P.add("black", sweep([[X(G.xC) + 0.05, G.roof + 0.06, s * (wAt(0) * G.wRoofK - 0.05)], [X(G.xA) - 0.05, G.roof + 0.06, s * (wAt(0) * G.wRoofK - 0.05)]], circleProfile(0.02, 6)));
      if (C.rails !== false) for (const t of [0.1, 0.5, 0.9]) P.box("black", 0.04, 0.06, 0.04, lerp(X(G.xC), X(G.xA), t), G.roof + 0.03, s * (wAt(0) * G.wRoofK - 0.05), 0, 0, 0, THREE);
      if (C.step !== false) P.box("black", 1.6, 0.04, 0.16, 0, C.clr + 0.02, s * (wAt(0) * 0.97 + 0.04), 0, 0, 0, THREE);
      if (C.van && s < 0) { P.box("black", 0.9, 0.015, 0.02, X(-1 + 2 * 0.5) + 0.1, belt(0) - 0.05, s * (wAt(0) * 0.985 + 0.006), 0, 0, 0, THREE); P.box("black", 0.015, 1.1, 0.02, X(-1 + 2 * 0.36), (C.clr + G.roof) / 2 - 0.1, s * (wAt(0) * 0.985 + 0.006), 0, 0, 0, THREE); } // sliding-door rail + shut line
      for (const wxp of C.wx) { // flared arch trims
        const arch = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); arch.push([wxp + Math.cos(a) * archR * 1.02, C.wr + Math.sin(a) * archR * 1.02, s * (wAt(wxp) * 0.99 + 0.02)]); }
        P.add("black", sweep(arch, rrectProfile(0.08, 0.04, 0.01)));
      }
    }
    if (C.bullbar !== false) P.add("chrome", sweep([[xf + 0.12, C.clr + 0.18, -wN * 0.6], [xf + 0.16, C.clr + 0.5, -wN * 0.5], [xf + 0.16, C.clr + 0.5, wN * 0.5], [xf + 0.12, C.clr + 0.18, wN * 0.6]], circleProfile(0.025, 8)));
  }
  if (C.boxy && C.spare !== false) {
    const spare = lathe([[0.25, -0.12], [0.36, -0.13], [0.38, 0], [0.36, 0.13], [0.25, 0.12]], 24); spare.rotateZ(Math.PI / 2); spare.translate(-hl - 0.15, C.clr + 0.62, 0); P.add("rubber", spare);
    const cover = new THREE.CylinderGeometry(0.33, 0.33, 0.03, 28).rotateZ(Math.PI / 2).translate(-hl - 0.28, C.clr + 0.62, 0); P.add("spare", cover);
  }
  if (C.hero) {
    // white stripe, roof rack with luggage and jerry cans, orange flag
    for (const s of [-1, 1]) P.add("paint2", sweep([[-hl + 0.1, kf(C.top, 0) - 0.18, s * (wAt(0) * 0.985)], [hl - 0.35, kf(C.top, 0) - 0.18, s * (wAt(0) * 0.985)]], rrectProfile(0.004, 0.06, 0.001)));
    const ry = G.roof + 0.14;
    for (const s of [-1, 1]) P.add("chrome", sweep([[X(G.xC), ry, s * 0.62], [X(G.xA), ry, s * 0.62]], circleProfile(0.018, 6)));
    for (let t = 0; t <= 4; t++) P.add("chrome", sweep([[lerp(X(G.xC), X(G.xA), t / 4), ry, -0.62], [lerp(X(G.xC), X(G.xA), t / 4), ry, 0.62]], circleProfile(0.015, 6)));
    P.box("luggage", 0.7, 0.32, 0.55, -0.3, ry + 0.17, 0.2, 0, 0.1, 0, THREE);
    P.box("luggage2", 0.5, 0.24, 0.42, 0.45, ry + 0.13, -0.18, 0, -0.2, 0, THREE);
    const bag = new THREE.CylinderGeometry(0.15, 0.15, 0.6, 14).rotateX(Math.PI / 2).translate(0.35, ry + 0.16, 0.3); P.add("luggage3", bag);
    for (const s of [-1, 1]) P.box("jerry", 0.32, 0.42, 0.14, -hl + 0.05, C.clr + 0.75, s * 0.55, 0, 0, 0, THREE);
  }
  return {
    parts: P.merged(), dims: { halfL: hl, halfW: C.W / 2, wr: C.wr },
    wheels: C.wx.flatMap((x, i) => [[x, C.wr, C.wz + C.tw * 0.5 - 0.02, i === 0], [x, C.wr, -(C.wz + C.tw * 0.5 - 0.02), i === 0]]),
    wheelGeo: buildWheelGeos(THREE, C.wr, C.tw, C.style),
    flag: C.hero ? { x: X(G.xA) + 0.1, y: G.roof + 0.1, z: 0.64 } : null,
    detail: { key: kind === "hero" ? "suv4x4" : kind === "taxi" ? "sedan" : kind, seams: C.seams, hood: C.hood, boot: C.boot },
  };
}

// ---------------------------------------------------------------------------------------------
// AUTO-RICKSHAW: black tub, yellow canvas hood, single front wheel, handlebar steering
// ---------------------------------------------------------------------------------------------
function buildAutoTemplate(THREE) {
  const P = new Parts();
  const wr = 0.24;
  // lower tub (black): from the rear to the front cowl
  const rings = [];
  for (let i = 0; i <= 40; i++) {
    const xn = -1 + (2 * i) / 40, x = xn * 1.28;
    const w = x > 0.45 ? lerp(0.6, 0.2, smooth(Math.min(1, (x - 0.45) / 0.75))) : lerp(0.64, 0.66, smooth((xn + 1) / 1.2));
    const yb = x > 0.6 ? lerp(0.3, 0.52, smooth((x - 0.6) / 0.68)) : 0.3;
    let yt = x > 0.5 ? lerp(0.78, 1.0, smooth((x - 0.5) / 0.6)) : 0.78;
    if (x > 1.1) yt = lerp(1.0, 0.86, (x - 1.1) / 0.18);
    const ybArch = [-0.82].reduce((m, wx) => (Math.abs(x - wx) < 0.3 ? Math.max(m, wr + Math.sqrt(0.09 - (x - wx) ** 2) - 0.02) : m), yb);
    rings.push(bodyRing(x, ybArch, yt, w, 6, 36, 0.1, 0.1));
  }
  P.add("black2", loft(rings, { capStart: true, capEnd: true }));
  // front cowl top in yellow and the mudguard over the front wheel
  const cowl = []; for (let i = 0; i <= 14; i++) { const x = 0.55 + (i / 14) * 0.65; cowl.push(bodyRing(x, lerp(0.78, 0.98, (x - 0.55) / 0.65) - 0.02, lerp(0.8, 1.0, (x - 0.55) / 0.65) + 0.05, lerp(0.58, 0.22, smooth((x - 0.55) / 0.65)) + 0.01, 6, 24, 0.1, 0.1).filter((p) => p[1] > lerp(0.78, 0.98, (x - 0.55) / 0.65) + 0.01)); }
  if (cowl.every((r) => r.length === cowl[0].length) && cowl[0].length > 2) P.add("paint", loft(cowl));
  const guard = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * 0.1 + (i / 12) * Math.PI * 0.8; guard.push([0.92 + Math.cos(a) * 0.3, wr + Math.sin(a) * 0.3, 0]); }
  P.add("black", sweep(guard, rrectProfile(0.02, 0.2, 0.01).map(([a, b]) => [b, a])));
  // canopy hood (yellow canvas) with a rounded top
  const hood = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, x = lerp(0.62, -1.24, t);
    const top = 1.74 - 0.05 * Math.pow(Math.abs(t - 0.4) * 1.6, 2);
    const w = 0.66 - (t < 0.08 ? (0.08 - t) * 1.2 : 0);
    const ring = [];
    const yBot = t > 0.55 ? lerp(1.2, 0.8, smooth((t - 0.55) / 0.45)) : 1.2; // rear sides come down, front stays open
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * Math.PI;
      const zz = Math.cos(a) * w, yy = top - (1 - Math.sin(a)) * 0.22;
      ring.push([x, yy, zz]);
    }
    ring.unshift([x, yBot, w]); ring.push([x, yBot, -w]);
    hood.push(ring);
  }
  P.add("hood", loft(hood, { capStart: false, capEnd: true }));
  P.box("glass", 0.02, 0.2, 0.62, -1.245, 1.42, 0, 0, 0, 0, THREE); // rear window in the hood
  // hood frame bars + front pillars
  for (const s of [-1, 1]) {
    P.add("chrome", sweep([[0.86, 0.98, s * 0.44], [0.66, 1.58, s * 0.6], [0.6, 1.66, s * 0.6]], circleProfile(0.02, 6)));
    P.add("black", sweep([[0.05, 0.78, s * 0.66], [0.05, 1.22, s * 0.66]], circleProfile(0.018, 6)));
    // grab bar at the passenger entry
    P.add("chrome", sweep([[-0.15, 0.9, s * 0.67], [-0.15, 1.18, s * 0.67]], circleProfile(0.014, 6)));
    // tail lamps + indicators
    P.box("tail", 0.03, 0.12, 0.1, -1.29, 0.62, s * 0.5, 0, 0, 0, THREE);
    P.box("amber", 0.03, 0.06, 0.08, -1.29, 0.48, s * 0.5, 0, 0, 0, THREE);
    P.box("amber", 0.05, 0.05, 0.06, 1.02, 0.98, s * 0.26, 0, 0, 0, THREE);
    // mirror on a stalk
    P.add("chrome", sweep([[0.7, 1.22, s * 0.38], [0.74, 1.34, s * 0.62]], circleProfile(0.01, 5)));
    const m = new THREE.CylinderGeometry(0.07, 0.07, 0.025, 14).rotateZ(Math.PI / 2).translate(0.74, 1.38, s * 0.64); P.add("black", m);
  }
  // windscreen with chrome frame and a wiper
  const ws = new THREE.PlaneGeometry(0.95, 0.58); ws.rotateY(Math.PI / 2); ws.rotateZ(0.34); ws.translate(0.76, 1.28, 0); P.add("glass", ws);
  P.add("chrome", sweep([[0.86, 0.99, -0.47], [0.66, 1.56, -0.47], [0.66, 1.56, 0.47], [0.86, 0.99, 0.47]], circleProfile(0.015, 6), { capStart: true, capEnd: true }));
  P.box("black", 0.02, 0.4, 0.015, 0.8, 1.18, 0.05, 0, 0, -0.34 + 0.9, THREE);
  // headlamp on the nose, meter, handlebar, seats
  const hl = new THREE.CylinderGeometry(0.075, 0.08, 0.06, 18).rotateZ(Math.PI / 2).translate(1.19, 0.93, 0); P.add("head", hl);
  P.add("chrome", new THREE.CylinderGeometry(0.09, 0.09, 0.03, 18).rotateZ(Math.PI / 2).translate(1.16, 0.93, 0));
  P.box("black", 0.12, 0.1, 0.16, 0.55, 1.2, 0.24, 0, 0, -0.3, THREE); // fare meter
  P.box("meterFace", 0.005, 0.05, 0.11, 0.61, 1.21, 0.24, 0, 0, -0.3, THREE);
  P.add("black", sweep([[0.48, 1.08, -0.3], [0.56, 1.1, -0.1], [0.56, 1.1, 0.1], [0.48, 1.08, 0.3]], circleProfile(0.016, 6)));
  P.box("seat", 0.36, 0.1, 0.5, 0.12, 0.86, 0, 0, 0, 0, THREE);
  P.box("seat", 0.4, 0.12, 1.2, -0.7, 0.84, 0, 0, 0, 0, THREE);
  P.box("seat", 0.1, 0.42, 1.2, -0.92, 1.08, 0, 0, 0, 0.12, THREE);
  P.box("black", 0.32, 0.26, 0.9, -1.1, 0.5, 0, 0, 0, 0, THREE); // engine cover
  plate(P, THREE, "plate", -1.3, 0.78, 0, -Math.PI / 2, 0.36, 0.1);
  plate(P, THREE, "plate", 1.24, 0.74, 0, Math.PI / 2, 0.3, 0.08);
  P.add("chrome", new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10).rotateZ(Math.PI / 2).translate(-1.25, 0.34, -0.36));
  addPerson(P, THREE, 0.06, 0.92, 0, { hands: 0.42, armY: 0.16, cloth: "khaki" });
  return {
    parts: P.merged(), dims: { halfL: 1.3, halfW: 0.68, wr },
    wheels: [[0.92, wr, 0.08, true, "front"], [-0.82, wr, 0.62, false], [-0.82, wr, -0.62, false]],
    wheelGeo: buildWheelGeos(THREE, wr, 0.14, "steel"),
    frontFork: true,
  };
}

// ---------------------------------------------------------------------------------------------
// CITY BUS (original rounded design, two-tone livery, no logos)
// ---------------------------------------------------------------------------------------------
function buildBusTemplate(THREE) {
  const P = new Parts();
  const L = 10.0, W = 2.5, H = 3.08, wr = 0.48, hl = L / 2, hw = W / 2;
  const WX = [2.85, -2.55], archR = 0.6;
  const yBelt = 1.28, yWinTop = 2.42;
  // plan-view corner rounding: half width at x (ends rounded with radius rc)
  const halfW = (x, rc = 0.34, inset = 0) => { const d = hl - Math.abs(x); return (d >= rc ? hw : hw - rc + Math.sqrt(Math.max(0, rc * rc - (rc - d) ** 2))) - inset; };
  const xsFull = (n, pad = 0) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push(-hl + pad + (2 * hl - 2 * pad) * (0.5 - 0.5 * Math.cos(Math.PI * t))); } return o; };
  // ---- lower body with wheel arches (main livery colour)
  {
    const xs = xsFull(70, 0.001); for (const wx of WX) for (let t = -1.1; t <= 1.1; t += 0.1) xs.push(wx + t * archR);
    xs.sort((a, b) => a - b);
    const rings = [];
    for (const x of xs.filter((v, i, a) => i === 0 || v - a[i - 1] > 0.004)) {
      let yb = 0.34; for (const wx of WX) if (Math.abs(x - wx) < archR) yb = Math.max(yb, wr + Math.sqrt(archR ** 2 - (x - wx) ** 2) - 0.04);
      rings.push(bodyRing(x, yb, yBelt, halfW(x), 10, 40, 0.0, 0.04));
    }
    P.add("paint", loft(rings, { capStart: true, capEnd: true }));
  }
  // ---- window band (glass) and roof (second colour) with a domed front and rear
  {
    const g = [], r = [];
    for (let i = 0; i <= 44; i++) { const x = lerp(-hl + 0.36, hl - 0.03, 0.5 - 0.5 * Math.cos(Math.PI * i / 44)); g.push(bodyRing(x, yBelt - 0.02, yWinTop + 0.02, halfW(x, 0.34, 0.025), 12, 40, 0.03, 0)); }
    P.add("glass", loft(g, { capStart: true, capEnd: true }));
    // solid rear wall (the rear corners are painted, with a small window set into the back)
    const rw = []; for (let i = 0; i <= 10; i++) { const x = lerp(-hl + 0.012, -hl + 0.37, i / 10); rw.push(bodyRing(x, yBelt - 0.03, yWinTop + 0.03, halfW(x, 0.34, 0.012), 12, 40, 0.03, 0)); }
    P.add("paint2", loft(rw, { capStart: true, capEnd: true }));
    for (const x of xsFull(44, 0.01)) {
      const d = hl - Math.abs(x), dome = d < 0.5 ? (0.5 - d) / 0.5 : 0;
      r.push(bodyRing(x, yWinTop, H - 0.16 * dome * dome, halfW(x, 0.34, 0.01), 7, 40, 0.22, 0.0));
    }
    P.add("paint2", loft(r, { capStart: true, capEnd: true }));
  }
  // ---- rain gutters along the roof edge, skirt rubbing strips, livery stripes
  for (const s of [-1, 1]) {
    P.add("chrome", sweep([[-hl + 0.35, yWinTop + 0.03, s * (hw + 0.006)], [hl - 0.35, yWinTop + 0.03, s * (hw + 0.006)]], rrectProfile(0.02, 0.03, 0.008)));
    P.add("black", sweep([[-hl + 0.3, 0.42, s * (hw + 0.01)], [WX[1] - archR - 0.04, 0.42, s * (hw + 0.01)]], rrectProfile(0.03, 0.1, 0.012)));
    P.add("black", sweep([[WX[1] + archR + 0.04, 0.42, s * (hw + 0.01)], [WX[0] - archR - 0.04, 0.42, s * (hw + 0.01)]], rrectProfile(0.03, 0.1, 0.012)));
    P.box("stripe", L - 0.9, 0.08, 0.008, 0, 1.15, s * (hw + 0.004), 0, 0, 0, THREE);
    P.box("stripe2", L - 0.9, 0.03, 0.008, 0, 1.03, s * (hw + 0.004), 0, 0, 0, THREE);
    // flared arch trims
    for (const wx of WX) { const a = []; for (let i = 0; i <= 18; i++) { const t = Math.PI * (i / 18); a.push([wx + Math.cos(t) * (archR + 0.02), wr + Math.sin(t) * (archR + 0.02) - 0.04, s * (hw + 0.012)]); } P.add("black", sweep(a, rrectProfile(0.05, 0.09, 0.015))); }
    // amber side marker lamps along the skirt
    for (const x of [-3.6, -1.3, 1.3, 4.2]) P.box("amber", 0.12, 0.05, 0.02, x, 0.56, s * (hw + 0.012), 0, 0, 0, THREE);
  }
  // ---- side windows: pillars, rubber frames, sliding-pane rails (both sides)
  const doorX = [3.75, -0.25], doorW = 1.05;
  const inDoor = (x, m = 0) => doorX.some((d) => Math.abs(x - d) < doorW / 2 + m);
  const pillarsX = []; for (let x = -hl + 0.45; x < hl - 1.3; x += 1.02) pillarsX.push(x);
  for (const s of [-1, 1]) {
    const z = s * (hw - 0.01);
    for (const x of pillarsX) if (!(s < 0 && inDoor(x, 0.06))) P.box("paint2", 0.11, yWinTop - yBelt, 0.035, x, (yBelt + yWinTop) / 2, z, 0, 0, 0, THREE);
    // windscreen A-pillar and the driver's window frame
    P.box("paint2", 0.14, yWinTop - yBelt, 0.035, hl - 0.38, (yBelt + yWinTop) / 2, z, 0, 0, 0, THREE);
    for (let i = 0; i < pillarsX.length; i++) {
      const xa = pillarsX[i] + 0.055, xb = (pillarsX[i + 1] ?? hl - 0.38) - 0.055, xm = (xa + xb) / 2, wdt = xb - xa;
      if (s < 0 && (inDoor(xa + 0.05, 0) || inDoor(xb - 0.05, 0))) continue;
      P.box("black", wdt, 0.025, 0.02, xm, yBelt + 0.03, s * (hw + 0.004), 0, 0, 0, THREE);
      P.box("black", wdt, 0.025, 0.02, xm, yWinTop - 0.04, s * (hw + 0.004), 0, 0, 0, THREE);
      P.box("black", wdt, 0.03, 0.025, xm, 1.98, s * (hw + 0.006), 0, 0, 0, THREE); // sliding-pane rail
      P.box("black", 0.025, yWinTop - 1.98 - 0.05, 0.02, xm, (1.98 + yWinTop) / 2 - 0.02, s * (hw + 0.006), 0, 0, 0, THREE); // pane split
    }
    // emergency exit marking on the right side
    if (s > 0) P.box("emergency", 0.8, 0.05, 0.006, -1.4, yBelt + 0.08, s * (hw + 0.012), 0, 0, 0, THREE);
  }
  // ---- doors on the kerb (left, -z) side: two glazed leaves, frame, steps, header lamp
  for (const dx of doorX) {
    const zS = -(hw + 0.012);
    P.box("black", doorW + 0.08, 0.06, 0.03, dx, 2.33, zS, 0, 0, 0, THREE);            // header
    for (const e of [-1, 1]) P.box("black", 0.05, 2.0, 0.03, dx + e * (doorW / 2 + 0.02), 1.35, zS, 0, 0, 0, THREE);
    for (const e of [-1, 1]) {
      const lx = dx + e * doorW / 4;
      P.box("doorPanel", doorW / 2 - 0.02, 1.98, 0.02, lx, 1.33, zS + 0.004, 0, 0, 0, THREE);
      P.box("doorGlass", doorW / 2 - 0.12, 0.78, 0.012, lx, 1.85, zS - 0.008, 0, 0, 0, THREE);
      P.box("doorGlass", doorW / 2 - 0.12, 0.62, 0.012, lx, 0.98, zS - 0.008, 0, 0, 0, THREE);
      P.box("chrome", 0.025, 0.5, 0.03, dx + e * 0.04, 1.35, zS - 0.02, 0, 0, 0, THREE);  // grab handle
    }
    P.box("black", doorW, 0.02, 0.025, dx, 1.42, zS - 0.01, 0, 0, 0, THREE);
    P.box("step", doorW - 0.04, 0.05, 0.3, dx, 0.32, zS + 0.16, 0, 0, 0, THREE);       // recessed steps
    P.box("step", doorW - 0.04, 0.05, 0.3, dx, 0.58, zS + 0.36, 0, 0, 0, THREE);
    P.box("amber", 0.2, 0.03, 0.03, dx, 2.39, zS, 0, 0, 0, THREE);
  }
  // side route board in the first window behind the front door
  P.box("destS", 0.9, 0.22, 0.012, 2.6, 2.22, -(hw + 0.006), 0, 0, 0, THREE);
  P.box("destS", 0.9, 0.22, 0.012, 2.6, 2.22, hw + 0.006, 0, Math.PI, 0, THREE);
  // ---- front: curved raked windscreen, lamps, bumper, grille, wipers, boards
  {
    const rows = [];
    for (let j = 0; j <= 10; j++) {
      const y = lerp(yBelt + 0.02, yWinTop + 0.04, j / 10), rake = (j / 10) * 0.12, row = [];
      for (let k = 0; k <= 16; k++) { const zz = lerp(-hw + 0.08, hw - 0.08, k / 16); row.push([hl + 0.012 - rake - 0.2 * Math.pow(Math.abs(zz) / hw, 4), y, zz]); }
      rows.push(row);
    }
    P.add("glass", loft(rows));
    P.add("black", sweep([[hl - 0.1, yBelt + 0.03, -hw + 0.06], [hl + 0.02, yBelt + 0.03, -0.6], [hl + 0.02, yBelt + 0.03, 0.6], [hl - 0.1, yBelt + 0.03, hw - 0.06]], rrectProfile(0.05, 0.05, 0.015)));
    P.box("black", 0.06, yWinTop - yBelt, 0.05, hl - 0.05, (yBelt + yWinTop) / 2 + 0.02, 0, 0, 0, -0.1, THREE); // centre split
    for (const s of [-1, 1]) { // long pantograph wipers
      P.box("black", 0.02, 0.9, 0.025, hl + 0.03, 1.72, s * 0.55, s * 0.55, 0, 0, THREE);
      P.box("black", 0.03, 0.1, 0.05, hl + 0.03, 1.32, s * 0.75, 0, 0, 0, THREE);
    }
  }
  P.box("dest", 0.03, 0.34, 2.0, hl - 0.02, 2.62, 0, 0, 0, 0, THREE);
  P.box("black", 0.04, 0.4, 2.1, hl - 0.03, 2.62, 0, 0, 0, 0, THREE);
  P.box("frontPanel", 0.03, 0.44, 1.5, hl + 0.005, 1.0, 0, 0, 0, 0, THREE); // dark lower front panel
  const gr = new THREE.PlaneGeometry(1.1, 0.22); gr.rotateY(Math.PI / 2); gr.translate(hl + 0.025, 0.98, 0); P.add("grille", gr);
  for (const s of [-1, 1]) {
    // twin headlamp clusters
    P.box("black", 0.03, 0.24, 0.46, hl + 0.01, 0.86, s * 0.92, 0, 0, 0, THREE);
    for (const dz of [0.8, 1.02]) { const l = new THREE.CylinderGeometry(0.085, 0.085, 0.04, 18).rotateZ(Math.PI / 2).translate(hl + 0.03, 0.86, s * dz); P.add("head", l); P.add("chrome", new THREE.CylinderGeometry(0.1, 0.1, 0.02, 18).rotateZ(Math.PI / 2).translate(hl + 0.02, 0.86, s * dz)); }
    P.box("amber", 0.04, 0.08, 0.2, hl + 0.02, 1.04, s * 0.95, 0, 0, 0, THREE);
    P.box("head", 0.04, 0.025, 0.3, hl + 0.02, 0.7, s * 0.9, 0, 0, 0, THREE); // LED DRL strip
    P.add("lens", new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14).rotateZ(Math.PI / 2).translate(hl + 0.16, 0.48, s * 0.95)); // fog lamps in the bumper
    for (const dz of [0.5, 1.0]) P.box("amber", 0.05, 0.04, 0.08, hl - 0.12, H - 0.03, s * dz, 0, 0, 0, THREE); // roof marker lamps
    // mirrors on long arms with a lower kerb mirror
    P.add("black", sweep([[hl - 0.15, 2.3, s * 1.1], [hl + 0.25, 2.5, s * 1.32], [hl + 0.38, 2.3, s * 1.38]], circleProfile(0.025, 6)));
    P.box("black", 0.08, 0.46, 0.24, hl + 0.4, 2.06, s * 1.38, 0, 0, 0, THREE);
    P.box("mirror", 0.01, 0.4, 0.2, hl + 0.35, 2.06, s * 1.38, 0, 0, 0, THREE);
    if (s < 0) P.box("black", 0.1, 0.16, 0.16, hl + 0.32, 1.7, s * 1.34, 0, 0, 0, THREE);
  }
  // bumpers with rubber strip and tow hook
  for (const [xe, dir] of [[hl + 0.08, 1], [-hl - 0.08, -1]]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = -1 + i / 6, zz = t * (hw + 0.03); pts.push([xe - dir * Math.pow(Math.abs(t), 6) * 0.28, 0.5, zz]); }
    P.add("black", sweep(pts, rrectProfile(0.2, 0.3, 0.06), { capStart: true, capEnd: true }));
    P.add("rubber", sweep(pts.map(([x, y, z]) => [x + dir * 0.1, 0.54, z * 0.97]), rrectProfile(0.04, 0.06, 0.015), { capStart: true, capEnd: true }));
    P.box("chrome", 0.12, 0.06, 0.1, xe + dir * 0.14, 0.36, 0.5, 0, 0, 0, THREE);
  }
  plate(P, THREE, "plate", hl + 0.2, 0.44, 0, Math.PI / 2, 0.52, 0.12);
  // ---- rear: small window, engine louvres, stacked lamp clusters, route board
  P.box("black", 0.02, 0.52, 1.72, -hl + 0.004, 1.95, 0, 0, 0, 0, THREE);
  P.box("glass", 0.02, 0.44, 1.62, -hl - 0.004, 1.95, 0, 0, 0, 0, THREE);
  P.box("destR", 0.03, 0.24, 0.6, -hl + 0.01, 2.62, 0, 0, 0, 0, THREE);
  P.box("black", 0.03, 0.62, 1.7, -hl - 0.004, 0.98, 0, 0, 0, 0, THREE);
  for (let k = 0; k < 9; k++) P.box("louvre", 0.05, 0.03, 1.6, -hl - 0.02, 0.72 + k * 0.065, 0, 0, 0, -0.5, THREE);
  for (const s of [-1, 1]) {
    P.box("black", 0.03, 0.7, 0.22, -hl - 0.005, 1.0, s * 1.04, 0, 0, 0, THREE);
    P.box("tail", 0.04, 0.22, 0.18, -hl - 0.015, 0.78, s * 1.04, 0, 0, 0, THREE);
    P.box("amber", 0.04, 0.16, 0.18, -hl - 0.015, 0.98, s * 1.04, 0, 0, 0, THREE);
    P.box("lens", 0.04, 0.1, 0.18, -hl - 0.015, 1.13, s * 1.04, 0, 0, 0, THREE);
    P.box("tail", 0.04, 0.06, 0.3, -hl - 0.015, 2.42, s * 0.75, 0, 0, 0, THREE); // high brake lamps
    P.add("chrome", sweep([[-hl - 0.02, 0.9, s * 0.86], [-hl - 0.06, 0.92, s * 0.86], [-hl - 0.06, 2.3, s * 0.86], [-hl - 0.02, 2.32, s * 0.86]], circleProfile(0.014, 6))); // rear grab/ladder rail
  }
  plate(P, THREE, "plate", -hl - 0.2, 0.52, 0, -Math.PI / 2, 0.52, 0.12);
  P.add("chrome", new THREE.CylinderGeometry(0.05, 0.05, 0.25, 12).rotateZ(Math.PI / 2).translate(-hl + 0.1, 0.3, 0.8)); // exhaust
  // ---- roof: AC pod with grilles and fans, hatches, antenna
  {
    const pod = [];
    for (let i = 0; i <= 14; i++) { const x = lerp(-2.0, 0.9, i / 14), e = Math.min(1, Math.min(x + 2.0, 0.9 - x) / 0.25); pod.push(bodyRing(x, H - 0.05, H + 0.2 * (0.6 + 0.4 * e), 0.85 * (0.85 + 0.15 * e), 6, 28, 0.25, 0)); }
    P.add("paint2", loft(pod, { capStart: true, capEnd: true }));
    for (const x of [-1.5, -0.55, 0.4]) { P.add("black", new THREE.CylinderGeometry(0.22, 0.22, 0.02, 20).translate(x, H + 0.205, 0)); P.add("louvre", new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10).translate(x, H + 0.21, 0)); }
    for (const s of [-1, 1]) for (let k = 0; k < 10; k++) P.box("black", 0.03, 0.1, 0.012, -1.8 + k * 0.27, H + 0.08, s * 0.86, 0, 0, 0, THREE);
    for (const x of [2.3, -3.5]) { P.box("paint2", 0.75, 0.07, 0.75, x, H + 0.02, 0, 0, 0, 0, THREE); P.box("glass", 0.55, 0.02, 0.55, x, H + 0.06, 0, 0, 0, 0, THREE); }
    P.add("black", new THREE.CylinderGeometry(0.008, 0.012, 0.35, 5).translate(3.6, H + 0.15, 0.3));
  }
  // ---- interior: floor, driver cab, seats with backs, grab rails, passengers
  P.box("floor", L - 0.5, 0.04, W - 0.16, 0, 0.62, 0, 0, 0, 0, THREE);
  P.box("dash", 0.55, 0.32, W * 0.9, hl - 0.42, 1.32, 0, 0, 0, 0, THREE);
  P.box("black", 0.04, 1.0, 0.9, hl - 1.6, 1.15, 0.7, 0, 0, 0, THREE); // cab partition
  P.box("seatBus", 0.5, 0.12, 0.5, hl - 1.15, 1.05, 0.72, 0, 0, 0, THREE);
  P.box("seatBus", 0.1, 0.6, 0.5, hl - 1.4, 1.38, 0.72, 0, 0, 0.12, THREE);
  steeringWheel(P, THREE, hl - 0.78, 1.55, 0.72, 0.24);
  P.add("black", new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8).rotateZ(Math.PI / 2 - 0.9).translate(hl - 0.62, 1.38, 0.72));
  addPerson(P, THREE, hl - 1.2, 1.12, 0.72, { hands: 0.42, armY: 0.42, cloth: "khaki" });
  const rowsX = []; for (let x = 2.75; x > -hl + 0.6; x -= 0.82) rowsX.push(x);
  const pax = [[0, -1, "clothA"], [1, 1, "clothB"], [2, -1, "clothC"], [4, 1, "clothD"], [5, -1, "clothB"], [6, 1, "clothA"], [7, -1, "clothC"]];
  rowsX.forEach((x, ri) => {
    for (const s of [-1, 1]) {
      if (s < 0 && inDoor(x, 0.2)) continue;
      const zc = s * 0.72;
      P.box("seatBus", 0.44, 0.1, 0.86, x, 1.02, zc, 0, 0, 0, THREE);
      P.box("seatBus", 0.08, 0.56, 0.86, x - 0.22, 1.33, zc, 0, 0, 0.1, THREE);
      P.box("chrome", 0.03, 0.03, 0.86, x - 0.26, 1.62, zc, 0, 0, 0, THREE); // seat-back grab bar
      P.box("black", 0.3, 0.38, 0.06, x - 0.02, 0.82, zc - s * 0.38, 0, 0, 0, THREE); // seat frame leg
      const p = pax.find((q) => q[0] === ri && q[1] === s);
      if (p) addPerson(P, THREE, x - 0.12, 1.08, zc + s * 0.18, { hands: 0.2, armY: 0.18, cloth: p[2] });
    }
  });
  for (const s of [-1, 1]) P.add("pole", sweep([[-hl + 0.6, 2.25, s * 0.5], [hl - 1.5, 2.25, s * 0.5]], circleProfile(0.018, 8))); // overhead rails
  for (const x of [3.2, 1.9, 0.5, -1.0, -2.4, -3.8]) P.add("pole", new THREE.CylinderGeometry(0.02, 0.02, 1.62, 8).translate(x, 1.44, (x > 0 ? -1 : 1) * 0.5));
  for (const x of [2.2, 1.2, -1.8, -2.9]) for (const s of [-1, 1]) { P.add("black", new THREE.CylinderGeometry(0.008, 0.008, 0.22, 5).translate(x, 2.13, s * 0.5)); P.add("pole", new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10).rotateX(Math.PI / 2).translate(x, 1.99, s * 0.5)); } // hanging straps
  for (const x of [3.0, 0.5, -2.0]) P.box("lightStrip", 1.6, 0.02, 0.12, x, yWinTop + 0.1, 0, 0, 0, 0, THREE); // ceiling lights
  return {
    parts: P.merged(), dims: { halfL: hl, halfW: hw + 0.05, wr },
    wheels: [[WX[0], wr, 1.04, true], [WX[0], wr, -1.04, true], [WX[1], wr, 1.04, false], [WX[1], wr, -1.04, false]],
    wheelGeo: buildWheelGeos(THREE, wr, 0.3, "steel"),
  };
}

// ---------------------------------------------------------------------------------------------
// TWO-WHEELERS: scooter and motorbike, with helmeted riders
// ---------------------------------------------------------------------------------------------
function buildScooterTemplate(THREE) {
  const P = new Parts();
  const wr = 0.25, fx = 0.64, rx = -0.56;
  // front apron/leg shield (lofted, curved)
  const ap = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, y = lerp(0.3, 1.02, t); const x = fx - 0.08 - Math.sin(t * Math.PI * 0.5) * 0.18 + 0.05 * t; ap.push([[x + 0.06, y, -0.2 + 0.04 * t], [x + 0.1, y, 0], [x + 0.06, y, 0.2 - 0.04 * t], [x - 0.04, y, 0.16], [x - 0.04, y, -0.16], [x + 0.06, y, -0.2 + 0.04 * t]]); }
  P.add("paint", loft(ap, { capStart: true, capEnd: true }));
  // floorboard + under-seat body
  P.box("black", 0.5, 0.06, 0.32, 0.12, 0.3, 0, 0, 0, 0, THREE);
  const rb = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18, x = lerp(-0.08, -0.9, t); const yt = lerp(0.7, 0.66, t) - Math.pow(t, 4) * 0.12; const yb = lerp(0.3, 0.5, smooth(t)); rb.push(bodyRing(x, yb, yt, lerp(0.19, 0.12, t * t), 4, 28, 0.2, 0.1)); }
  P.add("paint", loft(rb, { capStart: true, capEnd: true }));
  // seat
  const st = []; for (let i = 0; i <= 10; i++) { const t = i / 10, x = lerp(-0.08, -0.78, t); st.push(bodyRing(x, 0.68, 0.78 - Math.pow(Math.abs(t - 0.3), 2) * 0.06, 0.16 - t * 0.02, 4, 20, 0.35, 0)); }
  P.add("seat", loft(st, { capStart: true, capEnd: true }));
  // handlebar cowl with headlamp and mirrors, front fork, mudguard
  const hc = new THREE.SphereGeometry(0.5, 16, 12); hc.scale(0.24, 0.13, 0.34); hc.translate(fx - 0.12, 1.05, 0); P.add("paint", hc);
  const lamp = new THREE.SphereGeometry(0.5, 14, 10); lamp.scale(0.06, 0.08, 0.14); lamp.translate(fx + 0.0, 1.03, 0); P.add("head", lamp);
  for (const s of [-1, 1]) {
    P.add("black", sweep([[fx - 0.14, 1.06, s * 0.14], [fx - 0.2, 1.08, s * 0.32]], circleProfile(0.016, 6)));
    P.add("chrome", sweep([[fx - 0.14, 1.1, s * 0.22], [fx - 0.18, 1.28, s * 0.27]], circleProfile(0.007, 5)));
    const mi = new THREE.SphereGeometry(0.5, 10, 8); mi.scale(0.02, 0.06, 0.09); mi.translate(fx - 0.18, 1.31, s * 0.28); P.add("black", mi);
    P.box("amber", 0.04, 0.03, 0.05, fx - 0.0, 0.98, s * 0.15, 0, 0, 0, THREE);
    P.box("amber", 0.04, 0.03, 0.05, -0.9, 0.62, s * 0.1, 0, 0, 0, THREE);
    P.add("chrome", sweep([[fx - 0.02, 0.95, s * 0.06], [fx + 0.02, wr, s * 0.06]], circleProfile(0.018, 6)));
  }
  const mg = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.15 + (i / 10) * Math.PI * 0.7; mg.push([fx + Math.cos(a) * 0.3, wr + Math.sin(a) * 0.3, 0]); }
  P.add("paint", sweep(mg, rrectProfile(0.02, 0.13, 0.01).map(([a, b]) => [b, a])));
  P.box("tail", 0.04, 0.05, 0.14, -0.92, 0.66, 0, 0, 0, 0, THREE);
  P.add("chrome", sweep([[-0.5, 0.78, -0.17], [-0.82, 0.8, -0.15], [-0.82, 0.8, 0.15], [-0.5, 0.78, 0.17]], circleProfile(0.012, 6))); // grab rail
  P.add("black", new THREE.CylinderGeometry(0.045, 0.05, 0.36, 10).rotateZ(Math.PI / 2 - 0.15).translate(-0.6, 0.3, 0.16)); // exhaust
  plate(P, THREE, "plate", -0.93, 0.5, 0, -Math.PI / 2, 0.24, 0.1);
  addPerson(P, THREE, -0.32, 0.78, 0, { helmet: true, lean: 0.08, hands: 0.82, armY: 0.3, legs: "scooter" });
  return {
    parts: P.merged(), dims: { halfL: 0.92, halfW: 0.36, wr },
    wheels: [[fx, wr, 0.05, true], [rx, wr, 0.05, false]],
    wheelGeo: buildWheelGeos(THREE, wr, 0.1, "alloy"),
    two: true,
  };
}

function buildMotorbikeTemplate(THREE) {
  const P = new Parts();
  const wr = 0.32, fx = 0.72, rx = -0.7;
  // tank
  const tk = []; for (let i = 0; i <= 14; i++) { const t = i / 14, x = lerp(0.32, -0.12, t); tk.push(bodyRing(x, 0.78 - Math.sin(t * Math.PI) * 0.02, 0.98 + Math.sin(t * Math.PI) * 0.03, 0.15 * Math.sin(0.2 + t * 2.7) + 0.03, 3, 24, 0.3, 0.2)); }
  P.add("paint", loft(tk, { capStart: true, capEnd: true }));
  // seat + tail cowl
  const st = []; for (let i = 0; i <= 12; i++) { const t = i / 12, x = lerp(-0.1, -0.8, t); st.push(bodyRing(x, 0.82 + t * 0.06, 0.9 + t * 0.04, 0.14 - t * 0.06, 4, 20, 0.4, 0.1)); }
  P.add("seat", loft(st, { capStart: true, capEnd: true }));
  // frame, engine with fins, exhaust
  P.add("black", sweep([[0.42, 1.0, 0], [0.2, 0.72, 0], [-0.1, 0.45, 0], [-0.7, wr, 0]], circleProfile(0.025, 6)));
  P.add("black", sweep([[0.42, 1.0, 0], [-0.1, 0.82, 0], [-0.8, 0.88, 0]], circleProfile(0.022, 6)));
  P.box("engine", 0.34, 0.3, 0.24, 0.02, 0.5, 0, 0, 0, 0, THREE);
  for (let k = 0; k < 6; k++) P.box("engine", 0.2, 0.012, 0.3, 0.12, 0.56 + k * 0.035, 0, 0, 0, -0.35, THREE);
  P.box("black", 0.18, 0.18, 0.28, -0.18, 0.45, 0, 0, 0, 0, THREE);
  P.add("chrome", sweep([[0.18, 0.55, 0.1], [0.24, 0.34, 0.14], [0.0, 0.26, 0.18], [-0.45, 0.32, 0.18]], circleProfile(0.025, 8)));
  P.add("chrome", new THREE.CylinderGeometry(0.05, 0.045, 0.45, 12).rotateZ(Math.PI / 2 - 0.15).translate(-0.62, 0.38, 0.18));
  P.box("black", 0.55, 0.06, 0.03, -0.42, wr + 0.08, -0.1, 0, 0, 0.05, THREE); // chain guard
  // forks, handlebar, round headlamp, mirrors, fenders
  for (const s of [-1, 1]) {
    P.add("chrome", sweep([[fx - 0.2, 1.05, s * 0.09], [fx + 0.02, wr, s * 0.09]], circleProfile(0.02, 8)));
    P.add("black", sweep([[fx - 0.2, 1.1, 0], [fx - 0.26, 1.14, s * 0.2], [fx - 0.34, 1.16, s * 0.36]], circleProfile(0.013, 6)));
    P.add("chrome", sweep([[fx - 0.26, 1.15, s * 0.22], [fx - 0.3, 1.34, s * 0.27]], circleProfile(0.007, 5)));
    const mi = new THREE.SphereGeometry(0.5, 10, 8); mi.scale(0.02, 0.06, 0.08); mi.translate(fx - 0.3, 1.37, s * 0.28); P.add("black", mi);
    P.box("amber", 0.05, 0.03, 0.03, fx - 0.08, 1.0, s * 0.16, 0, 0, 0, THREE);
    P.box("amber", 0.05, 0.03, 0.03, -0.85, 0.86, s * 0.12, 0, 0, 0, THREE);
  }
  const hlp = new THREE.CylinderGeometry(0.085, 0.09, 0.08, 20).rotateZ(Math.PI / 2).translate(fx - 0.12, 1.02, 0); P.add("chrome", hlp);
  const lens = new THREE.SphereGeometry(0.085, 16, 10, 0, Math.PI); lens.rotateY(-Math.PI / 2); lens.scale(0.5, 1, 1); lens.translate(fx - 0.08, 1.02, 0); P.add("head", lens);
  const ff = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.2 + (i / 10) * Math.PI * 0.55; ff.push([fx + Math.cos(a) * 0.36, wr + Math.sin(a) * 0.36, 0]); }
  P.add("paint", sweep(ff, rrectProfile(0.015, 0.1, 0.006).map(([a, b]) => [b, a])));
  const rf = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.45 + (i / 10) * Math.PI * 0.45; rf.push([rx + Math.cos(a) * 0.38, wr + Math.sin(a) * 0.38, 0]); }
  P.add("black", sweep(rf, rrectProfile(0.015, 0.12, 0.006).map(([a, b]) => [b, a])));
  P.box("tail", 0.04, 0.05, 0.1, -0.9, 0.9, 0, 0, 0, 0, THREE);
  plate(P, THREE, "plate", -0.92, 0.72, 0, -Math.PI / 2, 0.22, 0.12);
  addPerson(P, THREE, -0.32, 0.9, 0, { helmet: true, lean: 0.32, hands: 0.66, armY: 0.24, legs: "astride", cloth: "jacket" });
  return {
    parts: P.merged(), dims: { halfL: 0.92, halfW: 0.36, wr },
    wheels: [[fx, wr, 0.0, true], [rx, wr, 0.0, false]],
    wheelGeo: buildWheelGeos(THREE, wr, 0.11, "moto"),
    two: true,
  };
}

// ---------------------------------------------------------------------------------------------
// Materials + instancing
// ---------------------------------------------------------------------------------------------
const TPL = new Map();
let SHARED = null;
function sharedMats(THREE, env) {
  if (SHARED) return SHARED;
  const Phys = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const S = (o) => new THREE.MeshStandardMaterial({ envMap: env || null, ...o });
  SHARED = {
    black: S({ color: 0x16181a, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }),
    black2: S({ color: 0x1c1e21, roughness: 0.38, metalness: 0.3 }),
    chrome: S({ color: 0xe8ecef, roughness: 0.12, metalness: 1.0, envMapIntensity: 1.6 }),
    rim: S({ color: 0xc9cfd5, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide, envMapIntensity: 1.3 }),
    rimDark: S({ color: 0x3b3f44, roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide }),
    rubber: S({ color: 0xffffff, map: tyreTex(THREE), roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide }),
    disc: S({ color: 0x8b8f93, roughness: 0.35, metalness: 0.85 }),
    caliper: S({ color: 0x2c3034, roughness: 0.4, metalness: 0.5 }),
    caliperRed: S({ color: 0xc8201b, roughness: 0.35, metalness: 0.3 }),
    glass: new Phys({ color: 0x0b141b, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.82, envMap: env || null, envMapIntensity: 1.6, depthWrite: false, ...(THREE.MeshPhysicalMaterial ? { clearcoat: 1, clearcoatRoughness: 0.03 } : {}) }),
    doorGlass: new Phys({ color: 0x18252d, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.7, envMap: env || null, depthWrite: false }),
    mirror: S({ color: 0xd8e0e6, roughness: 0.02, metalness: 1.0, envMapIntensity: 2 }),
    lens: S({ color: 0xf4f6f7, roughness: 0.1, metalness: 0.2, emissive: 0x222222 }),
    grille: S({ color: 0xffffff, map: grilleTex(THREE), roughness: 0.5, metalness: 0.4 }),
    dash: S({ color: 0x2a2b2d, map: grainTex(THREE), roughness: 0.8 }),
    seat: S({ color: 0x3a3632, map: grainTex(THREE), roughness: 0.9 }),
    seatBus: S({ color: 0x4d5f7a, roughness: 0.8 }),
    skin: S({ color: 0xa8714f, roughness: 0.7 }),
    hair: S({ color: 0x17120f, roughness: 0.9 }),
    cloth1: S({ color: 0xe9e4da, roughness: 0.9 }),
    khaki: S({ color: 0xa8926a, roughness: 0.9 }),
    jacket: S({ color: 0x2f3b4a, roughness: 0.8 }),
    trousers: S({ color: 0x2d3340, roughness: 0.9 }),
    shoe: S({ color: 0x1a1412, roughness: 0.7 }),
    helmet: S({ color: 0xf2f2f2, roughness: 0.25, metalness: 0.1 }),
    visor: S({ color: 0x111820, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.5 }),
    hood: S({ color: 0xf2c21a, map: fabricTex(THREE), roughness: 0.85, side: THREE.DoubleSide }),
    engine: S({ color: 0x8e9398, roughness: 0.45, metalness: 0.8 }),
    meterFace: S({ color: 0x223322, emissive: 0x33ff66, emissiveIntensity: 0.6 }),
    stripe: S({ color: 0xf2c21a, roughness: 0.5 }),
    stripe2: S({ color: 0xf2f2ee, roughness: 0.5 }),
    emergency: S({ color: 0xd42020, roughness: 0.5 }),
    doorPanel: S({ color: 0x2a2d30, roughness: 0.4, metalness: 0.5 }),
    step: S({ color: 0x3a3c3e, roughness: 0.9, metalness: 0.2 }),
    frontPanel: S({ color: 0x15181b, roughness: 0.3, metalness: 0.3 }),
    louvre: S({ color: 0x2b2e31, roughness: 0.6, metalness: 0.4 }),
    floor: S({ color: 0x4a4440, roughness: 0.95 }),
    pole: S({ color: 0xf2c21a, roughness: 0.35, metalness: 0.4 }),
    lightStrip: S({ color: 0xffffff, emissive: 0xfff4de, emissiveIntensity: 0.8 }),
    clothA: S({ color: 0x9b3a3a, roughness: 0.9 }),
    clothB: S({ color: 0x3f6b4a, roughness: 0.9 }),
    clothC: S({ color: 0xd9a441, roughness: 0.9 }),
    clothD: S({ color: 0x5d7ea6, roughness: 0.9 }),
    spare: S({ color: 0x111111, roughness: 0.6 }),
    luggage: S({ color: 0x7a5a3a, roughness: 0.85 }),
    luggage2: S({ color: 0x2f4a6a, roughness: 0.85 }),
    luggage3: S({ color: 0x8c2f2a, roughness: 0.9 }),
    jerry: S({ color: 0x4c6b2f, roughness: 0.6, metalness: 0.3 }),
  };
  return SHARED;
}

function template(THREE, kind) {
  const k = kind === "hero" ? "hero" : kind;
  if (TPL.has(k)) return TPL.get(k);
  kitInit(THREE);
  let t;
  if (k === "auto") t = buildAutoTemplate(THREE);
  else if (k === "bus") t = buildBusTemplate(THREE);
  else if (k === "scooter") t = buildScooterTemplate(THREE);
  else if (k === "motorbike") t = buildMotorbikeTemplate(THREE);
  else if (CAR[k]) t = buildCarTemplate(THREE, k);
  else t = null;
  TPL.set(k, t);
  return t;
}

// Build the shared per-kind templates during idle time so the first close-up doesn't hitch
export function hdPrewarm(THREE, kinds) {
  const list = [...new Set(kinds.filter((k) => hdSupported(k)))];
  const idle = typeof requestIdleCallback === "function" ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 60);
  const step = () => { const k = list.shift(); if (!k) return; try { template(THREE, k); sharedMats(THREE, null); } catch (e) { console.warn("HD prewarm failed", k, e); } idle(step); };
  idle(step);
}

export function hdSupported(kind) { return ["hero", "suv4x4", "hatch", "sedan", "supercar", "auto", "bus", "scooter", "motorbike", "offroad5", "csuv", "taxi", "van"].includes(kind); }

const HELMETS = [0xf2f2f2, 0x1d1f22, 0xc0282a, 0x2a5db0, 0xf2c21a];
const SHIRTS = [0xe9e4da, 0x5d7ea6, 0x9b3a3a, 0x3f6b4a, 0xd9a441, 0x6b4f8a, 0x222222];
const SKIN = [0x8d5a3b, 0xa8714f, 0xc58c63, 0x6e432b];
const BUS_ROUTES = [["2", "स्वारगेट Swargate"], ["11", "शिवाजीनगर Shivajinagar"], ["42", "कात्रज Katraj"], ["94", "हडपसर Hadapsar"], ["5", "डेक्कन Deccan"]];

// Build a per-vehicle HD rig: { group, body, wheels, steerPivots, lights, flag }
export function buildHDVehicle(THREE, kind, opts = {}) {
  const t = template(THREE, kind);
  if (!t) return null;
  const env = opts.envMap || null;
  const M = sharedMats(THREE, env);
  const Phys = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const group = new THREE.Group(); group.name = "hd-" + kind;
  const body = new THREE.Group(); group.add(body);
  // per-vehicle materials
  const det = t.detail ? bodyDetailTex(THREE, t.detail.key, t.detail.seams, t.detail.hood, t.detail.boot) : null;
  const paintCol = opts.color != null ? opts.color : kind === "auto" ? 0xf2c21a : 0xcccccc;
  const paint = new Phys({
    color: paintCol, map: det, roughness: kind === "supercar" ? 0.18 : 0.3, metalness: kind === "auto" || kind === "bus" ? 0.15 : 0.45,
    envMap: env, envMapIntensity: 1.1, ...(THREE.MeshPhysicalMaterial ? { clearcoat: kind === "bus" || kind === "auto" ? 0.4 : 0.9, clearcoatRoughness: 0.08 } : {}),
  });
  const paint2 = new Phys({ color: opts.color2 != null ? opts.color2 : 0xf1f3f5, roughness: 0.35, metalness: 0.2, envMap: env, ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.6, clearcoatRoughness: 0.1 } : {}) });
  const head = new THREE.MeshStandardMaterial({ color: 0xf6f8fa, map: headTex(THREE), emissive: 0xfff1cf, emissiveMap: headTex(THREE), emissiveIntensity: 0.4, roughness: 0.08, metalness: 0.3, envMap: env });
  const tail = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tailTex(THREE), emissive: 0xff2616, emissiveMap: tailTex(THREE), emissiveIntensity: 0.4, roughness: 0.15 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffa31f, emissive: 0xff8c10, emissiveIntensity: 0.3, roughness: 0.2 });
  const commercial = kind === "auto" || kind === "bus" || kind === "taxi";
  const plateM = new THREE.MeshStandardMaterial({ map: plateTex(THREE, opts.plate || randomPlate(), commercial), roughness: 0.5 });
  const skin = new THREE.MeshStandardMaterial({ color: SKIN[Math.floor(Math.random() * SKIN.length)], roughness: 0.7 });
  const cloth = new THREE.MeshStandardMaterial({ color: SHIRTS[Math.floor(Math.random() * SHIRTS.length)], roughness: 0.9 });
  const helmet = new THREE.MeshStandardMaterial({ color: HELMETS[Math.floor(Math.random() * HELMETS.length)], roughness: 0.25, metalness: 0.1, envMap: env });
  const mats = { ...M, paint, paint2, head, tail, amber, plate: plateM, skin, cloth1: cloth, jacket: kind === "motorbike" ? cloth : M.jacket, helmet };
  if (kind === "bus") {
    const [r, p] = BUS_ROUTES[Math.floor(Math.random() * BUS_ROUTES.length)];
    const dt = destTex(THREE, r, p);
    mats.dest = new THREE.MeshStandardMaterial({ color: 0x111111, map: dt, emissive: 0xffffff, emissiveMap: dt, emissiveIntensity: 1.0 });
    mats.destR = mats.dest;
    const ds = destTex(THREE, r, p.split(" ").pop());
    mats.destS = new THREE.MeshStandardMaterial({ color: 0x111111, map: ds, emissive: 0xffffff, emissiveMap: ds, emissiveIntensity: 0.9 });
  }
  if (kind === "supercar") mats.caliper = M.caliperRed;
  const castKeys = new Set(["paint", "paint2", "black", "black2", "hood", "seat", "luggage", "luggage2", "luggage3", "jerry", "engine", "cloth1", "khaki", "jacket", "helmet"]);
  for (const [key, geo] of t.parts) {
    const m = new THREE.Mesh(geo, mats[key] || M.black);
    m.castShadow = castKeys.has(key); m.receiveShadow = key !== "glass";
    if (key === "glass" || key === "doorGlass") m.renderOrder = 2;
    body.add(m);
  }
  // wheels
  const wheels = [], steerPivots = [];
  const WG = t.wheelGeo;
  for (const [x, y, z, front, tag] of t.wheels) {
    const side = z >= 0 ? WG.R : WG.L;
    const pivot = new THREE.Group(); pivot.position.set(x, y, z);
    const spin = new THREE.Group(); pivot.add(spin);
    const ty = new THREE.Mesh(side.tyre, M.rubber); ty.castShadow = true; spin.add(ty);
    for (const [k, g] of side.rim) spin.add(new THREE.Mesh(g, mats[k] || M.rim));
    if (!t.two && tag !== "front") for (const [k, g] of side.brake) pivot.add(new THREE.Mesh(g, mats[k] || M.disc));
    group.add(pivot);
    wheels.push(spin);
    if (front) steerPivots.push(pivot);
  }
  // hero flag (fluttered by the vehicle system)
  let flag = null;
  if (t.flag) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.62, 6), M.chrome);
    pole.position.set(t.flag.x, t.flag.y + 0.31, t.flag.z); body.add(pole);
    const fg = new THREE.PlaneGeometry(0.34, 0.2, 10, 2); fg.translate(-0.17, 0, 0);
    flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xf26b1d, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(t.flag.x, t.flag.y + 0.5, t.flag.z); body.add(flag);
  }
  return { group, body, wheels, steerPivots, lights: { head, amber, tail }, flag, dims: t.dims };
}

// ---------------------------------------------------------------------------------------------
// Static (parked) versions for instancing: one merged geometry per material group, wheels
// included, people left out unless asked. Groups: paint, paint2, dark, metal, glass, lampW,
// lampR, lampA, plate, hood.
// ---------------------------------------------------------------------------------------------
const PEOPLE_KEYS = new Set(["skin", "hair", "cloth1", "khaki", "jacket", "trousers", "shoe", "helmet", "visor", "clothA", "clothB", "clothC", "clothD"]);
const GROUP_OF = (k) => k === "paint" ? "paint" : k === "paint2" || k === "stripe2" ? "paint2" : k === "hood" ? "hood"
  : ["chrome", "rim", "disc", "engine", "mirror", "pole"].includes(k) ? "metal"
  : k === "glass" || k === "doorGlass" ? "glass" : k === "head" || k === "lens" || k === "lightStrip" ? "lampW"
  : k === "tail" || k === "emergency" ? "lampR" : k === "amber" || k === "stripe" ? "lampA" : k === "plate" ? "plate" : "dark";
const STATIC = new Map();
export function hdStaticParts(THREE, kind, { people = false, lean = 0 } = {}) {
  const key = kind + (people ? "+p" : "") + ":" + lean;
  if (STATIC.has(key)) return STATIC.get(key);
  const t = template(THREE, kind);
  if (!t) return null;
  const lists = new Map();
  const add = (g, geo) => { if (!lists.has(g)) lists.set(g, []); lists.get(g).push(geo); };
  for (const [k, geo] of t.parts) { if (!people && PEOPLE_KEYS.has(k)) continue; add(GROUP_OF(k), geo.clone()); }
  const WG = t.wheelGeo;
  for (const [x, y, z] of t.wheels) {
    const side = z >= 0 ? WG.R : WG.L;
    const place = (g) => g.clone().translate(x, y, z);
    add("dark", place(side.tyre));
    for (const [k, g] of side.rim) add(GROUP_OF(k), place(g));
    if (!t.two) for (const [k, g] of side.brake) add(GROUP_OF(k), place(g));
  }
  const out = new Map();
  for (const [g, list] of lists) { const m = mergeGeos(list); if (lean) m.rotateX(lean); out.set(g, m); }
  const res = { groups: out, dims: t.dims };
  STATIC.set(key, res);
  return res;
}

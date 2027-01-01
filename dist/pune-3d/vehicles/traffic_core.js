// Pune 3D traffic core (v47): smooth lane paths, vehicle physics and traffic rules.
//
//  - Every vehicle follows a smooth path: its left-hand lane on each road, joined at junctions
//    and bends by curves, so nothing snaps, spins or jumps at a node.
//  - Longitudinal physics: Intelligent Driver Model (IDM) car-following with per-class
//    acceleration, comfortable and emergency braking, headway and standstill gap.
//  - Cornering: speed is capped by lateral grip (v^2 * curvature <= aLat) looking ahead, so
//    vehicles brake before turns. Steering angle = atan(wheelbase * curvature).
//  - Rules: keep left (India), road speed limits by width, signals at main junctions
//    (red / amber / green, all-red clearance, stop lines), give way at unsignalled junctions
//    (main road first, then first come), never enter a junction it cannot clear.
//  - Obstacles: other vehicles, people, cows, parked vehicles and the walking player are
//    projected onto the path ahead; the vehicle follows or stops behind them.
//  - Footpaths: the lane stays on the asphalt, clear of the kerb, on every road.

export const KIND_PHYS = {
  //          a    b    T    s0   aLat  wb
  hero:     [1.8, 2.6, 1.3, 1.8, 2.4, 2.50],
  suv4x4:   [1.8, 2.6, 1.3, 1.8, 2.4, 2.50],
  sedan:    [2.0, 2.8, 1.2, 1.6, 2.7, 2.70],
  hatch:    [2.1, 2.8, 1.1, 1.5, 2.7, 2.40],
  supercar: [3.2, 3.4, 1.0, 1.6, 3.4, 2.60],
  auto:     [1.2, 2.2, 1.0, 1.2, 1.8, 1.90],
  bus:      [0.9, 1.8, 1.6, 2.2, 1.5, 5.60],
  scooter:  [2.2, 3.0, 0.8, 0.9, 3.0, 1.25],
  motorbike:[2.6, 3.2, 0.8, 0.9, 3.3, 1.40],
  bicycle:  [0.8, 2.0, 0.9, 0.8, 2.2, 1.05],
};
export const TWO_WHEEL = new Set(["scooter", "motorbike", "bicycle"]);

const SIG = { green: 13, amber: 3, allRed: 2 }; // seconds; cycle = 2 * (g + a + r)
const B_EMERG = 8.0;

// Road speed limit by carriageway width (m/s)
export function roadLimit(ew) {
  return ew >= 13 ? 13.9 : ew >= 9 ? 11.1 : ew >= 6.5 ? 8.6 : ew >= 5 ? 6.9 : 5.0;
}

export function asphaltHalf(G, e) {
  // OSM width includes kerb + footpath on fp roads
  return G.efp[e] ? G.ew[e] * 0.5 - 1.5 : G.ew[e] * 0.5 - 0.4;
}

export function laneOffset(G, e, hw, frac) {
  const ew = G.ew[e];
  const maxOuter = G.efp[e]
    ? Math.min(ew * 0.5 - 1.85, ew >= 10 ? 2.65 : ew * 0.5 - 1.40)
    : Math.min(ew * 0.5 - 1.55, ew >= 10 ? 3.00 : ew * 0.5 - 1.55); // no footpath: leave the edge to walkers
  const maxCenter = Math.max(hw + 0.06, maxOuter - hw - 0.06);
  const minCenter = Math.min(maxCenter, hw + 0.05);
  return Math.min(maxCenter, Math.max(minCenter, frac * ew * 0.5));
}

// ---------------------------------------------------------------------------------------------
// Network: drivable edges, junctions, signals
// ---------------------------------------------------------------------------------------------
export function buildNetwork(G, isEdgeBlocked) {
  const n = G.nodes, N = n.length / 3, E = G.ea.length;
  const drive = new Uint8Array(E);
  for (let e = 0; e < E; e++) drive[e] = G.ek[e] === 0 && G.ew[e] >= 4.0 && !(isEdgeBlocked && isEdgeBlocked(G, e)) ? 1 : 0;
  const deg = new Uint8Array(N);
  for (let e = 0; e < E; e++) if (drive[e]) { deg[G.ea[e]]++; deg[G.eb[e]]++; }

  const junctions = new Map(); // node -> junction
  for (let v = 0; v < N; v++) {
    if (deg[v] < 3) continue;
    const app = [];
    let maxW = 0;
    for (const e of G.adj[v]) {
      if (!drive[e]) continue;
      const o = G.ea[e] === v ? G.eb[e] : G.ea[e];
      const len = G.elen[e] || 1;
      // unit vector pointing from the junction out along this road
      app.push({ e, ux: (n[o * 3] - n[v * 3]) / len, uz: (n[o * 3 + 2] - n[v * 3 + 2]) / len, w: G.ew[e], phase: 0, lamps: -1 });
      maxW = Math.max(maxW, G.ew[e]);
    }
    const major = app.filter((a) => a.w >= 7.5).length;
    const j = {
      node: v, x: n[v * 3], y: n[v * 3 + 1], z: n[v * 3 + 2], app,
      R: Math.min(9, Math.max(3.2, maxW * 0.5 + 0.6)),
      maxW, signal: false, offset: Math.random() * 60, occ: [], approach: new Map(),
      major: major >= 2 ? new Set(app.filter((a) => a.w >= Math.min(9, maxW - 0.5)).map((a) => a.e)) : null,
    };
    junctions.set(v, j);
  }

  // Signals: busiest junctions (3+ wide approaches), spaced at least 70 m apart
  const cand = [...junctions.values()].filter((j) => j.app.filter((a) => a.w >= 7).length >= 3)
    .sort((a, b) => b.app.reduce((s, x) => s + x.w, 0) - a.app.reduce((s, x) => s + x.w, 0));
  const signals = [];
  for (const j of cand) {
    if (signals.some((s) => Math.hypot(s.x - j.x, s.z - j.z) < 70)) continue;
    // Close clusters of junction nodes (dual carriageways) are left unsignalled
    if ([...junctions.values()].some((o) => o !== j && Math.hypot(o.x - j.x, o.z - j.z) < 14)) continue;
    j.signal = true;
    // Two phases: the widest approach and the one opposite it go together
    const a0 = j.app.reduce((b, a) => (a.w > b.w ? a : b), j.app[0]);
    for (const a of j.app) {
      const dot = a.ux * a0.ux + a.uz * a0.uz;
      a.phase = Math.abs(dot) > 0.6 ? 0 : 1;
    }
    signals.push(j);
    if (signals.length >= 24) break;
  }
  return { drive, deg, junctions, signals };
}

// Signal state of phase p at junction j: 'G', 'A' or 'R'
export function signalState(j, p, t) {
  const cyc = 2 * (SIG.green + SIG.amber + SIG.allRed);
  let u = (t + j.offset) % cyc;
  if (p === 1) u = (u + SIG.green + SIG.amber + SIG.allRed) % cyc;
  if (u < SIG.green) return "G";
  if (u < SIG.green + SIG.amber) return "A";
  return "R";
}

// ---------------------------------------------------------------------------------------------
// Signal hardware: poles, heads, lamps (instanced) + stop lines and zebra crossings
// ---------------------------------------------------------------------------------------------
export function buildSignalVisuals(THREE, G, net, root) {
  const n = G.nodes;
  // road height along an approach, d metres out from the junction
  const yAlong = (j, a, d) => {
    const o = G.ea[a.e] === j.node ? G.eb[a.e] : G.ea[a.e];
    const len = G.elen[a.e] || 1;
    return j.y + (n[o * 3 + 1] - j.y) * Math.min(1, d / len);
  };
  const heads = [];
  for (const j of net.signals) {
    for (const a of j.app) {
      // Stop line sits at the junction box edge on the incoming lane; pole on the left kerb
      const sx = a.uz, sz = -a.ux; // left of traffic arriving (arriving dir = -u, left normal of -u)
      const lx = -a.uz, lz = a.ux;
      const halfA = Math.max(1.2, asphaltHalf(G, a.e));
      const d = j.R + 1.2;
      const px = j.x + a.ux * d + lx * (halfA + 0.55), pz = j.z + a.uz * d + lz * (halfA + 0.55);
      a.lamps = heads.length;
      heads.push({ j, a, px, pz, py: yAlong(j, a, d) + 0.12, yaw: Math.atan2(-a.uz, a.ux), sx, sz, halfA, d: j.R });
    }
  }
  if (!heads.length) return null;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.6, metalness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.5, metalness: 0.3 });
  const poleG = new THREE.CylinderGeometry(0.07, 0.09, 3.2, 8).translate(0, 1.6, 0);
  const bandG = new THREE.CylinderGeometry(0.095, 0.095, 0.5, 8).translate(0, 0.55, 0);
  const headG = new THREE.BoxGeometry(0.28, 0.92, 0.3).translate(0, 3.42, 0);
  const visorG = new THREE.BoxGeometry(0.34, 0.03, 0.2).translate(0.2, 0, 0);
  const lampG = new THREE.SphereGeometry(0.1, 10, 8);
  const M = heads.length;
  const poles = new THREE.InstancedMesh(poleG, poleMat, M);
  const bands = new THREE.InstancedMesh(bandG, stripeMat, M);
  const hdm = new THREE.InstancedMesh(headG, headMat, M);
  const visors = new THREE.InstancedMesh(visorG, headMat, M * 3);
  const lampCols = [0xff2a1a, 0xffb21a, 0x22e06a];
  const lamps = lampCols.map((c) => {
    const m = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), M);
    m.userData.on = new THREE.Color(c).multiplyScalar(1.6);
    m.userData.off = new THREE.Color(c).multiplyScalar(0.12);
    return m;
  });
  const dummy = new THREE.Object3D();
  heads.forEach((h, i) => {
    dummy.position.set(h.px, h.py, h.pz); dummy.rotation.set(0, h.yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix); bands.setMatrixAt(i, dummy.matrix); hdm.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 3; k++) {
      const ly = 3.72 - k * 0.3;
      // lamps face the arriving traffic (local +x after yaw)
      const fx = Math.cos(h.yaw), fz = -Math.sin(h.yaw);
      dummy.position.set(h.px + fx * 0.16, h.py + ly, h.pz + fz * 0.16); dummy.updateMatrix();
      lamps[k].setMatrixAt(i, dummy.matrix);
      lamps[k].setColorAt(i, lamps[k].userData.off);
      dummy.position.set(h.px, h.py + ly + 0.13, h.pz); dummy.updateMatrix();
      visors.setMatrixAt(i * 3 + k, dummy.matrix);
    }
  });
  for (const m of [poles, bands, hdm, visors, ...lamps]) { m.castShadow = m !== visors; m.receiveShadow = true; root.add(m); }

  // Painted stop lines + zebra crossings on each approach (slightly above the road)
  // worn road paint: blotchy canvas so stop lines and zebras look faded and scuffed by tyres
  let wornMap = null;
  if (typeof document !== "undefined" && THREE.CanvasTexture) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"); x.fillStyle = "#d8d6cf"; x.fillRect(0, 0, 128, 128);
    let sd = 7; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { const g = 70 + Math.floor(r() * 70); x.fillStyle = `rgba(${g},${g},${g + 4},${0.25 + r() * 0.5})`; x.beginPath(); x.ellipse(r() * 128, r() * 128, 2 + r() * 9, 1 + r() * 4, r() * 3, 0, 7); x.fill(); }
    wornMap = new THREE.CanvasTexture(c); wornMap.wrapS = wornMap.wrapT = THREE.RepeatWrapping; if (THREE.SRGBColorSpace) wornMap.colorSpace = THREE.SRGBColorSpace;
  }
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xcfccc2, map: wornMap, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const stripeG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const paints = [];
  for (const h of heads) {
    const { a, j } = h;
    const dStop = j.R + 0.2;
    // stop line across the incoming (left) half of the road
    const lx = -a.uz, lz = a.ux;
    const cx = j.x + a.ux * (dStop + 3.2) + lx * h.halfA * 0.5, cz = j.z + a.uz * (dStop + 3.2) + lz * h.halfA * 0.5;
    paints.push([cx, cz, h.halfA, 0.35, Math.atan2(-a.uz, a.ux) + Math.PI / 2, yAlong(j, a, dStop + 3.2)]);
    // zebra between the stop line and the junction box, full road width
    const nz = Math.max(3, Math.floor((h.halfA * 2) / 0.9));
    for (let k = 0; k < nz; k++) {
      const off = -h.halfA + (k + 0.5) * (h.halfA * 2 / nz);
      paints.push([j.x + a.ux * (dStop + 1.4) + lx * off, j.z + a.uz * (dStop + 1.4) + lz * off, 0.45, 2.4, Math.atan2(-a.uz, a.ux) + Math.PI / 2, yAlong(j, a, dStop + 1.4)]);
    }
  }
  const pm = new THREE.InstancedMesh(stripeG, paintMat, paints.length);
  paints.forEach(([x, z, w, l, yaw, y], i) => {
    dummy.position.set(x, y + 0.07, z); dummy.rotation.set(0, yaw, 0); dummy.scale.set(w, 1, l); dummy.updateMatrix();
    pm.setMatrixAt(i, dummy.matrix);
  });
  pm.receiveShadow = true; root.add(pm);

  return {
    heads, lamps,
    update(t) {
      heads.forEach((h, i) => {
        const s = signalState(h.j, h.a.phase, t);
        lamps[0].setColorAt(i, s === "R" ? lamps[0].userData.on : lamps[0].userData.off);
        lamps[1].setColorAt(i, s === "A" ? lamps[1].userData.on : lamps[1].userData.off);
        lamps[2].setColorAt(i, s === "G" ? lamps[2].userData.on : lamps[2].userData.off);
      });
      for (const l of lamps) l.instanceColor.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Per-vehicle lane path
// ---------------------------------------------------------------------------------------------
export function makePath() {
  return { x: [], y: [], z: [], s: [], k: [], ev: [], edge: [], base: 0, endNode: -1, lastE: -1, lastDir: 1 };
}

function pushPt(P, x, y, z, e) {
  const L = P.x.length;
  if (L) {
    const ds = Math.hypot(x - P.x[L - 1], z - P.z[L - 1]);
    if (ds < 0.05) return;
    P.s.push(P.s[L - 1] + ds);
  } else P.s.push(0);
  P.x.push(x); P.y.push(y); P.z.push(z); P.k.push(0); P.edge.push(e);
}

// Lane geometry of edge e travelled in direction dir
function laneOf(G, e, dir, off) {
  const n = G.nodes, len = G.elen[e] || 1;
  const a = dir > 0 ? G.ea[e] : G.eb[e], b = dir > 0 ? G.eb[e] : G.ea[e];
  const dx = (n[b * 3] - n[a * 3]) / len, dz = (n[b * 3 + 2] - n[a * 3 + 2]) / len;
  return { a, b, len, dx, dz, ax: n[a * 3] + dz * off, az: n[a * 3 + 2] - dx * off, ay: n[a * 3 + 1], by: n[b * 3 + 1] };
}

// Append the lane of (e, dir) from distance h0 to h1 (metres along the edge)
function appendLane(P, G, L, h0, h1, e, push) {
  const span = h1 - h0;
  if (span <= 0.01) return;
  const steps = Math.max(1, Math.ceil(span / 2.0));
  for (let i = 0; i <= steps; i++) {
    const h = h0 + span * (i / steps);
    let x = L.ax + L.dx * h, z = L.az + L.dz * h;
    if (push) { const p = push(x, z); x = p.x; z = p.z; }
    pushPt(P, x, L.ay + (L.by - L.ay) * (h / L.len), z, e);
  }
}

// Cubic Bezier corner from P0 (dir d0) to P1 (dir d1)
function appendCorner(P, x0, y0, z0, d0x, d0z, x1, y1, z1, d1x, d1z, e) {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const dot = d0x * d1x + d0z * d1z;
  const k = dot < -0.8 ? Math.max(1.6, dist * 0.9) : dist * (0.36 + 0.2 * (1 - dot) / 2); // ~circular arcs
  const c1x = x0 + d0x * k, c1z = z0 + d0z * k, c2x = x1 - d1x * k, c2z = z1 - d1z * k;
  const steps = Math.max(4, Math.ceil((dist + k) / 0.7));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const x = u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x1;
    const z = u * u * u * z0 + 3 * u * u * t * c1z + 3 * u * t * t * c2z + t * t * t * z1;
    pushPt(P, x, y0 + (y1 - y0) * t, z, e);
  }
}

// Turn type seen by a vehicle arriving with direction (dx,dz) and leaving with (ox,oz): L/S/R/U
export function turnType(dx, dz, ox, oz) {
  const dot = dx * ox + dz * oz, cr = dx * oz - dz * ox;
  if (dot < -0.85) return "U";
  if (dot > 0.6) return "S";
  // x right, z down(south); north = -z. cross>0 means turning to the right in this frame
  return cr > 0 ? "R" : "L";
}

// Extend the path of vehicle v along its route until it reaches `need` metres past v.s
export function extendPath(v, G, net, need, choose, push) {
  const P = v.path;
  let guard = 0;
  while ((P.s.length ? P.s[P.s.length - 1] : 0) < v.s + need && guard++ < 12) {
    const cur = v.route[v.route.length - 1];
    // choose the edge after cur
    const endNode = cur.dir > 0 ? G.eb[cur.e] : G.ea[cur.e];
    let nx = choose(v, cur.e, endNode);
    let ndir;
    if (nx < 0) { nx = cur.e; ndir = -cur.dir; } else ndir = G.ea[nx] === endNode ? 1 : -1;
    const off0 = laneOffset(G, cur.e, v.model.halfW, v.laneFrac);
    const off1 = laneOffset(G, nx, v.model.halfW, v.laneFrac);
    const L0 = laneOf(G, cur.e, cur.dir, off0), L1 = laneOf(G, nx, ndir, off1);
    const j = net.junctions.get(endNode);
    const tt = turnType(L0.dx, L0.dz, L1.dx, L1.dz);
    let tIn, tOut;
    if (tt === "U") {
      tIn = Math.min(1.0, L0.len * 0.3); tOut = Math.min(1.0, L1.len * 0.3);
    } else {
      // Corner trim so the turning arc never cuts the inside kerb: arc deviation from the lane
      // vertex is R(sec(θ/2) - 1) with R = t / tan(θ/2); keep it within the asphalt left inside.
      const dot = Math.max(-0.99, Math.min(1, L0.dx * L1.dx + L0.dz * L1.dz));
      const th = Math.acos(dot);
      const hw = v.model.halfW;
      const room = tt === "L"
        ? Math.min(asphaltHalf(G, cur.e) - off0, asphaltHalf(G, nx) - off1) - hw - 0.2
        : j ? Math.min(asphaltHalf(G, cur.e) + off0, asphaltHalf(G, nx) + off1) - hw - 0.4
          : Math.max(0.15, Math.min(off0, off1) - hw - 0.08); // right-hand bends: stay in our own half
      const dev = Math.max(0.12, room);
      const sec = 1 / Math.cos(th / 2) - 1;
      let t = sec > 1e-4 ? (dev * Math.tan(th / 2)) / sec : 99;
      t = Math.min(t, j ? j.R + 1.5 : 6);
      // but never tighter than the vehicle can physically turn
      const rMin = v.rMin || 4;
      t = Math.max(0.8, t, Math.min(rMin * Math.tan(th / 2), j ? 14 : 4));
      tIn = Math.min(t, L0.len * 0.45); tOut = Math.min(t, L1.len * 0.45);
    }
    const h0 = cur.h0 || 0, h1 = L0.len - tIn;
    if (!P.x.length) {
      let x = L0.ax + L0.dx * h0, z = L0.az + L0.dz * h0;
      if (push) { const p = push(x, z); x = p.x; z = p.z; }
      pushPt(P, x, L0.ay + (L0.by - L0.ay) * (h0 / L0.len), z, cur.e);
    }
    if (h1 > h0 + 0.05) appendLane(P, G, L0, h0, h1, cur.e, push);
    const sEnter = P.s[P.s.length - 1];
    let x0 = P.x[P.x.length - 1], z0 = P.z[P.z.length - 1];
    let x1 = L1.ax + L1.dx * tOut, z1 = L1.az + L1.dz * tOut;
    if (push) { const p = push(x1, z1); x1 = p.x; z1 = p.z; }
    const y0 = P.y[P.y.length - 1], y1 = L1.ay + (L1.by - L1.ay) * (tOut / L1.len);
    const i0 = P.x.length;
    appendCorner(P, x0, y0, z0, L0.dx, L0.dz, x1, y1, z1, L1.dx, L1.dz, nx);
    const sExit = P.s[P.s.length - 1];
    if (j) {
      const ap = j.app.find((a) => a.e === cur.e);
      P.ev.push({ j, tIn, fromE: cur.e, toE: nx, sEnter, sExit, i0, i1: P.x.length - 1, turn: tt, phase: ap ? ap.phase : 0, granted: false, major: j.major ? j.major.has(cur.e) : false });
    } else if (tt === "U" || tt === "L" || tt === "R") {
      P.ev.push({ j: null, fromE: cur.e, toE: nx, sEnter, sExit, i0, i1: P.x.length - 1, turn: tt, granted: true });
    }
    v.route.push({ e: nx, dir: ndir, h0: tOut });
    if (v.route.length > 6) v.route.shift();
  }
}

// Recompute curvature for points from index i0
export function computeCurvature(P, i0 = 1) {
  for (let i = Math.max(1, i0); i < P.x.length - 1; i++) {
    const ax = P.x[i] - P.x[i - 1], az = P.z[i] - P.z[i - 1];
    const bx = P.x[i + 1] - P.x[i], bz = P.z[i + 1] - P.z[i];
    const la = Math.hypot(ax, az) || 1e-6, lb = Math.hypot(bx, bz) || 1e-6;
    const cr = (ax * bz - az * bx) / (la * lb), dt = (ax * bx + az * bz) / (la * lb);
    P.k[i] = Math.atan2(cr, dt) / ((la + lb) * 0.5);
  }
}

// Drop consumed points far behind the vehicle (keeps arrays short)
export function trimPath(v) {
  const P = v.path;
  let cut = 0;
  while (cut < P.s.length - 4 && P.s[cut + 1] < v.s - 14) cut++;
  if (cut < 24) return;
  const s0 = P.s[cut];
  for (const key of ["x", "y", "z", "k", "edge"]) P[key].splice(0, cut);
  P.s.splice(0, cut);
  for (let i = 0; i < P.s.length; i++) P.s[i] -= s0;
  v.s -= s0;
  P.ev = P.ev.filter((ev) => ev.sExit - s0 > -30);
  for (const ev of P.ev) { ev.sEnter -= s0; ev.sExit -= s0; ev.i0 -= cut; ev.i1 -= cut; }
  if (v.hint != null) v.hint = Math.max(0, v.hint - cut);
}

// Sample the path at arclength s → {x,y,z,tx,tz,k,i}
export function samplePath(P, s, hint = 0) {
  const S = P.s, L = S.length;
  if (!L) return null;
  let i = Math.max(0, Math.min(L - 2, hint | 0));
  while (i > 0 && S[i] > s) i--;
  while (i < L - 2 && S[i + 1] < s) i++;
  const ds = (S[i + 1] - S[i]) || 1e-6;
  const t = Math.max(0, Math.min(1, (s - S[i]) / ds));
  const tx = (P.x[i + 1] - P.x[i]) / ds, tz = (P.z[i + 1] - P.z[i]) / ds;
  return {
    x: P.x[i] + (P.x[i + 1] - P.x[i]) * t, y: P.y[i] + (P.y[i + 1] - P.y[i]) * t, z: P.z[i] + (P.z[i + 1] - P.z[i]) * t,
    tx, tz, k: P.k[i] + (P.k[i + 1] - P.k[i]) * t, i, e: P.edge[i],
  };
}

// IDM acceleration
export function idm(v, v0, gap, dv, ph) {
  const [a, b, T, s0] = ph;
  const vv = Math.max(0, v);
  const sStar = s0 + Math.max(0, vv * T + (vv * dv) / (2 * Math.sqrt(a * b)));
  const free = 1 - Math.pow(vv / Math.max(0.1, v0), 4);
  const inter = gap < 90 ? (sStar / Math.max(0.05, gap)) ** 2 : 0;
  return a * (free - inter);
}
export { B_EMERG };

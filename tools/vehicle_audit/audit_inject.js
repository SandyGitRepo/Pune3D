// Vehicle behaviour audit. Injected into index.html by run_audit.js (not shipped in dist).
// Counts, over N simulated seconds: vehicle-vehicle overlaps, vehicles touching people,
// vehicles with a corner on the footpath / off the asphalt, and sudden jumps or spins.
window.__vehAudit = async function (seconds = 60, step = 1 / 30) {
  const V = window.__wadaVehicles;
  const G = V.graph;
  const n = G.nodes;
  // asphalt half width of a drivable edge (footpath roads lose ~1.5 m each side to kerb + footpath)
  const asph = (e) => (G.efp[e] ? G.ew[e] / 2 - 1.5 : G.ew[e] / 2 - 0.4);
  const grid = new Map();
  for (let e = 0; e < G.ea.length; e++) {
    if (G.ek[e] !== 0 || G.ew[e] < 3) continue;
    const a = G.ea[e], b = G.eb[e];
    const x0 = Math.min(n[a * 3], n[b * 3]) - 8, x1 = Math.max(n[a * 3], n[b * 3]) + 8;
    const z0 = Math.min(n[a * 3 + 2], n[b * 3 + 2]) - 8, z1 = Math.max(n[a * 3 + 2], n[b * 3 + 2]) + 8;
    for (let gx = Math.floor(x0 / 10); gx <= Math.floor(x1 / 10); gx++)
      for (let gz = Math.floor(z0 / 10); gz <= Math.floor(z1 / 10); gz++) {
        const k = gx + "," + gz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(e);
      }
  }
  function offRoad(x, z) { // >0 means metres outside asphalt
    let best = 99;
    for (const e of grid.get(Math.floor(x / 10) + "," + Math.floor(z / 10)) || []) {
      const a = G.ea[e], b = G.eb[e];
      const ax = n[a * 3], az = n[a * 3 + 2], dx = n[b * 3] - ax, dz = n[b * 3 + 2] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z) - asph(e);
      if (d < best) best = d;
    }
    return best;
  }
  const box = (v) => ({ x: v.x, z: v.z, hx: v.hx, hz: v.hz, L: v.model.halfL, W: v.model.halfW });
  function corners(b) {
    const sx = -b.hz, sz = b.hx, out = [];
    for (const [l, w] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) out.push([b.x + b.hx * b.L * l + sx * b.W * w, b.z + b.hz * b.L * l + sz * b.W * w]);
    return out;
  }
  function overlap(A, B, shrink) {
    const axes = [[A.hx, A.hz], [-A.hz, A.hx], [B.hx, B.hz], [-B.hz, B.hx]];
    const ca = corners(A), cb = corners(B);
    for (const [ax, az] of axes) {
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const [x, z] of ca) { const p = x * ax + z * az; a0 = Math.min(a0, p); a1 = Math.max(a1, p); }
      for (const [x, z] of cb) { const p = x * ax + z * az; b0 = Math.min(b0, p); b1 = Math.max(b1, p); }
      if (a1 - shrink < b0 || b1 - shrink < a0) return false;
    }
    return true;
  }
  const stats = { frames: 0, vehicleFrames: 0, overlapPairFrames: 0, overlapPairs: new Set(), pedHitFrames: 0, pedHitPairs: new Set(),
    footpathFrames: 0, footpathVehicles: new Set(), jumps: 0, spins: 0, redRuns: V.stats ? V.stats.redRuns : 0, movingFrac: 0 };
  const prev = new Map();
  const ex = { foot: [], jump: [], spin: [], ped: [], overlap: [] };
  let lastResp = V.stats ? V.stats.respawns + (V.stats.recycled || 0) + (V.stats.unlocked || 0) : 0;
  const peds = () => {
    const out = [];
    for (const p of (V.getPedestrians ? V.getPedestrians() : [])) if (p && !p.car && !p.still) out.push([p.rx, p.rz]);
    for (const c of (V.getCrowdObstacles ? V.getCrowdObstacles() : [])) if (c && !c.isCow) out.push([c.rx, c.rz]);
    return out;
  };
  const steps = Math.round(seconds / step);
  let moving = 0; const why = {};
  for (let i = 0; i < steps; i++) {
    V.update(step);
    if (i % 3) continue; // sample at 10 Hz
    stats.frames++;
    const vs = V.vehicles, bs = vs.map(box), P = peds();
    const respNow = V.stats ? V.stats.respawns + (V.stats.recycled || 0) + (V.stats.unlocked || 0) : 0, respawned = respNow !== lastResp; lastResp = respNow;
    for (let a = 0; a < vs.length; a++) {
      const v = vs[a], b = bs[a];
      stats.vehicleFrames++; if (v.v > 0.5) moving++; else { why[v.why || '?'] = (why[v.why || '?'] || 0) + 1; if (v.why === 'ped' && ex.ped.length < 10 && i % 60 === 0) ex.ped.push({ id: a, kind: v.kind, ...v.dbgPed }); }
      for (let c = a + 1; c < vs.length; c++) {
        if (Math.abs(bs[c].x - b.x) > 14 || Math.abs(bs[c].z - b.z) > 14) continue;
        if (overlap(b, bs[c], 0.05)) { stats.overlapPairFrames++; if (!stats.overlapPairs.has(a + "-" + c) && ex.overlap.length < 6) ex.overlap.push({ lat: [+(v.lat || 0).toFixed(2), +(vs[c].lat || 0).toFixed(2)], e: [v.e, vs[c].e], ew: [G.ew[v.e], G.ew[vs[c].e]], fw: +(((bs[c].x - b.x) * b.hx + (bs[c].z - b.z) * b.hz)).toFixed(2), side: +((-(bs[c].x - b.x) * b.hz + (bs[c].z - b.z) * b.hx)).toFixed(2), inJ: v.path ? [v.path.ev.some((q) => q.j && q.sEnter - 3 < v.s && q.sExit + 3 > v.s), vs[c].path.ev.some((q) => q.j && q.sEnter - 3 < vs[c].s && q.sExit + 3 > vs[c].s)] : null, pv: [prev.get(a) ? +prev.get(a).x.toFixed(1) : 0], a: v.kind, b: vs[c].kind, ia: a, ib: c, x: +b.x.toFixed(1), z: +b.z.toFixed(1), va: +v.v.toFixed(1), vb: +vs[c].v.toFixed(1), whyA: v.why, whyB: vs[c].why, la: v.leaderId, lb: vs[c].leaderId, dot: +(b.hx * bs[c].hx + b.hz * bs[c].hz).toFixed(2) }); stats.overlapPairs.add(a + "-" + c); }
      }
      for (const [px, pz] of P) {
        const dx = px - b.x, dz = pz - b.z;
        if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
        const f = dx * b.hx + dz * b.hz, s = -dx * b.hz + dz * b.hx;
        if (Math.abs(f) < b.L + 0.2 && Math.abs(s) < b.W + 0.2) { stats.pedHitFrames++; stats.pedHitPairs.add(a + "@" + px.toFixed(0) + "," + pz.toFixed(0)); }
      }
      let worst = -9;
      for (const [x, z] of corners(b)) worst = Math.max(worst, offRoad(x, z));
      if (worst > 0.25) { stats.footpathFrames++; stats.footpathVehicles.add(a);
        if (ex.foot.length < 12 && !ex.foot.some((q) => q.id === a)) ex.foot.push({ id: a, kind: v.kind, x: +b.x.toFixed(1), z: +b.z.toFixed(1), out: +worst.toFixed(2), e: v.e, ew: G.ew[v.e], fp: G.efp[v.e], v: +v.v.toFixed(1), inJ: v.path ? v.path.ev.some((q) => q.sEnter < v.s && q.sExit > v.s) : null }); }
      const pv = prev.get(a);
      if (pv) {
        const jump = Math.hypot(b.x - pv.x, b.z - pv.z);
        if (jump > Math.max(2.0, v.v * 0.1 * 3) && !respawned) { stats.jumps++; if (ex.jump.length < 8) ex.jump.push({ id: a, kind: v.kind, jump: +jump.toFixed(1), x: +b.x.toFixed(0), z: +b.z.toFixed(0) }); }
        const dot = b.hx * pv.hx + b.hz * pv.hz;
        if (dot < Math.cos(Math.PI / 3) && !respawned) { stats.spins++; if (ex.spin.length < 8) ex.spin.push({ id: a, kind: v.kind, dot: +dot.toFixed(2), v: +v.v.toFixed(1), x: +b.x.toFixed(0), z: +b.z.toFixed(0), turns: v.path ? v.path.ev.filter((q) => q.sEnter < v.s + 3 && q.sExit > v.s - 3).map((q) => q.turn).join("") : "" }); }
      }
      prev.set(a, { x: b.x, z: b.z, hx: b.hx, hz: b.hz });
    }
    if (i % 300 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  return {
    seconds, vehicles: V.vehicles.length, samples: stats.frames,
    overlapPairFrames: stats.overlapPairFrames, distinctOverlapPairs: stats.overlapPairs.size,
    pedHitFrames: stats.pedHitFrames, distinctPedHits: stats.pedHitPairs.size,
    footpathVehicleFrames: stats.footpathFrames, footpathPct: +(100 * stats.footpathFrames / stats.vehicleFrames).toFixed(2), footpathVehicles: stats.footpathVehicles.size,
    jumps: stats.jumps, spins: stats.spins, movingPct: +(100 * moving / stats.vehicleFrames).toFixed(1),
    redRuns: V.stats ? V.stats.redRuns - stats.redRuns : null, respawns: V.stats ? V.stats.respawns : null,
    stoppedBecause: why, examples: window.__auditVerbose ? ex : undefined,
  };
};

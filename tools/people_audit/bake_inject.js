// In-page: bake walking heights for the loaded place (page must be opened with ?walk=0). Needs surface_grid.js.
window.__bakeWalk = () => {
  const S = window.__surf, info = S.build(), dn = window.__wadaDnGet(), G = dn.G, N = G.nodes, ne = G.ea.length;
  const UP = 0.55;
  const waterAbove = (hs, y) => hs.some((h) => h.water && h.y > y + 0.05);
  // walker lanes, same offsets as viewer hb()
  const laneOff = (e) => {
    const w = G.ew[e], dy = Math.abs(N[G.eb[e] * 3 + 1] - N[G.ea[e] * 3 + 1]);
    let o = dy > 0.8 ? 0.5 : G.ek[e] !== 0 ? 0.5 : G.efp[e] ? Math.min(w / 2 - 0.25, Math.max(2.1, w / 2 - 0.65)) : Math.max(0.3, w / 2 - 0.95);
    o = Math.max(0.3, o); const o2 = Math.max(o + 0.35, w / 2 - 0.3);
    return [o, o2];
  };
  const off = new Uint32Array(ne + 1), lanes = new Float32Array(ne * 2), hs = [];
  let nan = 0, tot = 0, moved = 0, big = 0;
  for (let e = 0; e < ne; e++) {
    off[e] = hs.length;
    const a = G.ea[e], b = G.eb[e], len = G.elen[e] || 1, xa = N[a * 3], ya = N[a * 3 + 1], za = N[a * 3 + 2];
    const A = (N[b * 3] - xa) / len, Lz = (N[b * 3 + 2] - za) / len, yb = N[b * 3 + 1];
    const n = Math.max(2, Math.ceil(len) + 1), [o, o2] = laneOff(e); lanes[e * 2] = o; lanes[e * 2 + 1] = o2;
    const stair = Math.abs(yb - ya) > 0.8;
    const L = [-o2, -o, 0, o, o2], col = [];
    for (let k = 0; k < n; k++) {
      const t = (k / (n - 1)) * len, ref = ya + (yb - ya) * (k / (n - 1));
      const row = [];
      for (const lat of L) {
        const x = xa + A * t + Lz * lat, z = za + Lz * t - A * lat, H = S.hits(x, z);
        let best = null, bd = 1e9;
        for (const h of H) { if (h.water || h.ny < UP) continue; const d = h.y - ref; if (d > 2.0 || d < -3.5) continue; const s = Math.abs(d) + (d > 0.6 ? 0.5 : 0); if (s < bd) { bd = s; best = h; } }
        if (best) for (const h of H) if (!h.water && h.ny >= UP && h.y > best.y && h.y - best.y < (/^(City_Green|Ground_Terrain|City_Roads|Railway_Platforms)/.test(h.name) ? 1.6 : 0.75)) best = h; // visible top layer (road sunk under grass etc.)
        if (best && waterAbove(H, best.y)) best = null;
        row.push(best ? best.y : NaN);
      }
      col.push(row);
    }
    // median of 5 along each lane removes bollards, benches and kerb slivers (not on stairs)
    for (let l = 0; l < 5; l++) {
      const v = col.map((r) => r[l]);
      for (let k = 0; k < n; k++) {
        let y = v[k];
        if (!stair && n >= 5) { const w = []; for (let j = Math.max(0, k - 2); j <= Math.min(n - 1, k + 2); j++) if (v[j] === v[j]) w.push(v[j]); if (w.length >= 3) { w.sort((p, q) => p - q); y = w[w.length >> 1]; } }
        const ref = ya + (yb - ya) * (k / (n - 1));
        tot++; if (y !== y) nan++; else { if (Math.abs(y - ref) > 0.3) moved++; if (Math.abs(y - ref) > 1.0) big++; }
        col[k][l] = y;
      }
    }
    for (const r of col) for (const y of r) hs.push(y === y ? Math.round(y * 100) : -32768);
  }
  off[ne] = hs.length;
  // standing and seated people
  const still = {}; let sFix = 0, sDrop = 0, sBig = 0;
  for (const m of dn.movers) {
    if (!m.still || m.pi === undefined) continue;
    const H = S.hits(m.x, m.z), ref = m.y;
    let top = null;
    for (const h of H) { if (h.water || h.ny < UP) continue; if (h.y > ref + 4.5 || h.y < ref - 10) continue; top = h; break; }
    if (!top) top = H.find((h) => !h.water && h.ny >= UP) || null; // far off (e.g. generated maps): the top walkable surface
    if (!top) continue;                                               // nothing under them at all: leave as is
    if (waterAbove(H, top.y)) { still[m.pi] = null; sDrop++; continue; }
    still[m.pi] = Math.round(top.y * 100) / 100; sFix++; if (Math.abs(top.y - ref) > 0.5) sBig++;
  }
  const bin = new Uint8Array((ne + 1) * 4 + ne * 8 + hs.length * 2);
  new Uint32Array(bin.buffer, 0, ne + 1).set(off); new Float32Array(bin.buffer, (ne + 1) * 4, ne * 2).set(lanes);
  new Int16Array(bin.buffer, (ne + 1) * 4 + ne * 8, hs.length).set(hs);
  let s = ''; for (let i = 0; i < bin.length; i += 0x8000) s += String.fromCharCode.apply(null, bin.subarray(i, i + 0x8000));
  return { info, stats: { edges: ne, samples: tot, nan, moved, big, stillFixed: sFix, stillDropped: sDrop, stillMovedOver50cm: sBig },
    meta: { edges: ne, lanes: 5, still }, bin64: btoa(s) };
};

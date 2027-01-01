// Bake the road-facing building fronts along Chhatrapati Shivaji Maharaj Rd (Shaniwar Wada -> Dagdusheth) from the
// rendered City_Buildings meshes (most buildings there are generated filler, not in wada_map.json).
// Output: dist/pune-3d/landmarks/streetscape_facades.json = { road, fronts: [{side, a:[x,z], e:[x,z], n:[nx,nz], y0, y1}] }
// Usage: (in dist/) python3 -m http.server 8765 ; node tools/streetscape/bake_facades.js <out.json>
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto(`http://localhost:8765/pune-3d/index.html?place=oldcity&street=0`, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__wadaHD && window.__wadaHD.groups.length && window.__groundH, null, { timeout: 240000 });
  await p.waitForTimeout(8000);
  const res = await p.evaluate(() => {
    const ROADS = [
      { name: 'shivaji', dmin: 3, dmax: 17, pts: [[87.9,-65],[89.7,-24.1],[92.1,32.3],[95.2,94.8],[95.8,106.6],[95.9,128.7],[96.3,146.5],[97.2,187.6],[98,221.8],[98.3,247.9],[98.9,292.1],[99.1,356.3],[100,381.2]] },
      { name: 'kasba', dmin: 2, dmax: 9, pts: [[103.5,33.6],[131.2,36.9],[156.8,40],[175.2,43.5],[195,46.8]] },
    ];
    const ROAD = ROADS[0].pts; const allFronts = [];
    for (const RD of ROADS) { const ROAD = RD.pts;
    const SKIP = [[-80,87,-90,104],[103,183,70,103],[38,89,110,156],[66,96,296,358],[100,126,352,374]]; // fort, Lal Mahal, Nana Wada, Dagdusheth + forecourt, Bhide Wada
    const skip = (x, z) => SKIP.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
    // cumulative station along the road
    const S = [0]; for (let i = 1; i < ROAD.length; i++) S.push(S[i - 1] + Math.hypot(ROAD[i][0] - ROAD[i - 1][0], ROAD[i][1] - ROAD[i - 1][1]));
    const proj = (x, z) => { let best = { d: 1e9 }; for (let i = 0; i + 1 < ROAD.length; i++) { const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1]; const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); let t = ((x - ax) * dx + (z - az) * dz) / (L * L); const tc = Math.max(0, Math.min(1, t)); const px = ax + dx * tc, pz = az + dz * tc, d = Math.hypot(x - px, z - pz); if (d < best.d) best = { d, s: S[i] + tc * L, side: ((x - ax) * dz - (z - az) * dx) < 0 ? 'W' : 'E', px, pz, ux: dx / L, uz: dz / L, t }; } return best; };
    const at = (s) => { let i = 0; while (i < S.length - 2 && S[i + 1] < s) i++; const L = S[i + 1] - S[i], t = (s - S[i]) / L; const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1]; return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, ux: (bx - ax) / L, uz: (bz - az) / L }; };
    const { scene } = window.__wadaHD; const pieces = [];
    scene.traverse((o) => {
      if (!o.isMesh || !/^City_Buildings/.test(o.name)) return;
      o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements, g = o.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : null;
      const n = idx ? idx.length : pos.count; const W = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]]; };
      for (let k = 0; k < n; k += 3) {
        const A = W(idx ? idx[k] : k), B = W(idx ? idx[k+1] : k+1), C = W(idx ? idx[k+2] : k+2);
        const cx = (A[0]+B[0]+C[0])/3, cz = (A[2]+B[2]+C[2])/3; if (cx < 50 || cx > 150 || cz < -90 || cz > 400) continue;
        const ux = B[0]-A[0], uy = B[1]-A[1], uz = B[2]-A[2], vx = C[0]-A[0], vy = C[1]-A[1], vz = C[2]-A[2];
        let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) continue; nx/=l; ny/=l; nz/=l;
        if (Math.abs(ny) > 0.08) continue;
        const r = proj(cx, cz); if (r.d < RD.dmin || r.d > RD.dmax || r.t < 0 || r.t > 1) continue;
        const tx = r.px - cx, tz = r.pz - cz, tl = Math.hypot(tx, tz); if ((nx*tx + nz*tz) / tl < 0.8) continue;
        if (skip(cx, cz)) continue;
        const ss = [A, B, C].map((v) => proj(v[0], v[2]).s);
        pieces.push({ side: r.side, s0: Math.min(...ss), s1: Math.max(...ss), d: r.d, y0: Math.min(A[1], B[1], C[1]), y1: Math.max(A[1], B[1], C[1]), nx, nz });
      }
    });
    // frontmost wall per 0.5 m of station on each side, then merge runs with the same wall plane
    const fronts = [];
    for (const side of ['E', 'W']) {
      const P = pieces.filter((q) => q.side === side); const step = 0.5; let run = null;
      const flush = () => { if (run && run.s1 - run.s0 >= 2.5) fronts.push(run); run = null; };
      for (let s = 0; s < S[S.length - 1]; s += step) {
        let best = null; for (const q of P) if (q.s0 <= s && q.s1 >= s + step && (!best || q.d < best.d - 0.05)) best = q;
        if (!best) { flush(); continue; }
        // height of that wall column: union of pieces on the same plane covering s
        let y0 = best.y0, y1 = best.y1; for (const q of P) if (q.s0 <= s && q.s1 >= s + step && Math.abs(q.d - best.d) < 0.3) { y0 = Math.min(y0, q.y0); y1 = Math.max(y1, q.y1); }
        if (run && Math.abs(run.d - best.d) < 0.3 && Math.abs(run.y1 - y1) < 0.6) { run.s1 = s + step; run.y0 = Math.min(run.y0, y0); }
        else { flush(); run = { side, s0: s, s1: s + step, d: best.d, y0, y1, nx: best.nx, nz: best.nz }; }
      }
      flush();
    }
    const G = window.__groundH;
    const outF = fronts.map((f) => {
      const A = at(f.s0), B = at(f.s1); const sg = f.side === 'W' ? 1 : -1;
      // perpendicular to the road (pointing to the side), distance d
      const pa = [A.x - A.uz * f.d * sg, A.z + A.ux * f.d * sg], pb = [B.x - B.uz * f.d * sg, B.z + B.ux * f.d * sg];
      const gy = Math.min(G(pa[0], pa[1]), G(pb[0], pb[1]));
      return { road: RD.name, side: f.side, s: [+f.s0.toFixed(1), +f.s1.toFixed(1)], a: pa.map((v) => +v.toFixed(2)), e: pb.map((v) => +v.toFixed(2)), n: [+(sg * -A.uz * -1).toFixed(3) * 0 + +(A.uz * sg).toFixed(3), +(-A.ux * sg).toFixed(3)], d: +f.d.toFixed(2), y0: +Math.min(gy, f.y0).toFixed(2), y1: +f.y1.toFixed(2) };
    });
    allFronts.push(...outF); }
    return { road: ROAD, fronts: allFronts, pieces: 0 };
  });
  fs.writeFileSync(out, JSON.stringify({ road: res.road, fronts: res.fronts }));
  const F = res.fronts; console.log('pieces', res.pieces, 'fronts', F.length, 'E', F.filter(e => e.side === 'E').length, 'len', F.reduce((s, e) => s + e.s[1] - e.s[0], 0).toFixed(0));
  console.log(F.map(e => JSON.stringify(e)).join('\n'));
  await b.close();
})();

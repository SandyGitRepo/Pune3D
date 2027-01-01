// Bake the road-facing building fronts along FC Road and JM Road on the Deccan map (v52).
// Reads the rendered building meshes (City_Buildings_* filler and the Old_FCRoad / Old_JMRoad street blocks), keeps
// the vertical wall triangles that face the road within [dmin, dmax] of the centreline, and merges them into runs
// of one wall plane per side. Output is a JS module so the street builds synchronously with the other landmarks:
//   dist/pune-3d/landmarks/fcjm_fronts.js = export const FCJM = { roads: {fc:[[x,z]..], jm:[..]}, fronts: [..] }
// front = { road, side: 'L'|'R' (left/right of the digitised direction), s:[s0,s1] station, a:[x,z], e:[x,z],
//           n:[nx,nz] (out of the wall, towards the road), d (distance from centreline), y0 (lowest ground), y1 (top) }
// Usage: (in dist/) python3 -m http.server 8765 ; node tools/fcjm/bake_fronts.js
// Re-bake after any change to the Deccan buildings, ground heights or the centrelines in centrelines.json.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..');
  const C = JSON.parse(fs.readFileSync(path.join(__dirname, 'centrelines.json'), 'utf8'));
  const out = path.join(root, 'dist/pune-3d/landmarks/fcjm_fronts.js');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto(`http://localhost:8765/pune-3d/index.html?place=deccan&fcjm=0`, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__placeHD && window.__placeHD.groups.length && window.__groundH, null, { timeout: 300000 });
  await p.waitForTimeout(8000);
  let res = await p.evaluate((C) => {
    const ROADS = [{ name: 'fc', dmin: 5, dmax: 26, pts: C.fc }, { name: 'jm', dmin: 6, dmax: 28, pts: C.jm }];
    const { scene } = window.__placeHD; const G0 = window.__groundH;
    const tris = []; const occ = new Set(); const OC = 2;
    const mark = (A, B, Cc) => { const x0 = Math.min(A[0],B[0],Cc[0]), x1 = Math.max(A[0],B[0],Cc[0]), z0 = Math.min(A[2],B[2],Cc[2]), z1 = Math.max(A[2],B[2],Cc[2]); if (x1 - x0 > 80 || z1 - z0 > 80) return; for (let i = Math.floor(x0 / OC); i <= Math.floor(x1 / OC); i++) for (let j = Math.floor(z0 / OC); j <= Math.floor(z1 / OC); j++) occ.add(i + ',' + j); };
    scene.traverse((o) => {
      if (!o.isMesh) return; const front = /^City_Buildings/.test(o.name) || /^Old_(FCRoad|JMRoad)/.test(o.name);
      if (!front && !/^(Old_|HD_|Metro_Entr|Metro_Via|Grounds_Temples|Market_Bridge)/.test(o.name)) return;
      o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements, g = o.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : null;
      const n = idx ? idx.length : pos.count;
      const W = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]]; };
      for (let k = 0; k < n; k += 3) {
        const A = W(idx ? idx[k] : k), B = W(idx ? idx[k+1] : k+1), Cc = W(idx ? idx[k+2] : k+2);
        if (Math.max(A[1], B[1], Cc[1]) > G0(A[0], A[2]) + 1.0) mark(A, B, Cc);
        const ux = B[0]-A[0], uy = B[1]-A[1], uz = B[2]-A[2], vx = Cc[0]-A[0], vy = Cc[1]-A[1], vz = Cc[2]-A[2];
        let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) continue; nx/=l; ny/=l; nz/=l;
        if (Math.abs(ny) > 0.08 || !front) continue;
        tris.push([A, B, Cc, nx, nz]);
      }
    });
    const G = window.__groundH; const all = [];
    for (const RD of ROADS) {
      const P = RD.pts; const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i-1] + Math.hypot(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1]));
      const proj = (x, z) => { let best = { d: 1e9 }; for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i+1]; const dx = bx-ax, dz = bz-az, L = Math.hypot(dx, dz); const t = ((x-ax)*dx + (z-az)*dz) / (L*L); const tc = Math.max(0, Math.min(1, t)); const px = ax+dx*tc, pz = az+dz*tc, d = Math.hypot(x-px, z-pz); if (d < best.d) best = { d, s: S[i]+tc*L, side: ((x-ax)*dz - (z-az)*dx) < 0 ? 'L' : 'R', px, pz, t, i }; } return best; };
      const at = (s) => { let i = 0; while (i < S.length - 2 && S[i+1] < s) i++; const L = S[i+1]-S[i], t = (s-S[i])/L; const [ax, az] = P[i], [bx, bz] = P[i+1]; return { x: ax+(bx-ax)*t, z: az+(bz-az)*t, ux: (bx-ax)/L, uz: (bz-az)/L }; };
      const pieces = [];
      for (const [A, B, Cc, nx, nz] of tris) {
        const cx = (A[0]+B[0]+Cc[0])/3, cz = (A[2]+B[2]+Cc[2])/3;
        const r = proj(cx, cz); if (r.d < RD.dmin || r.d > RD.dmax) continue;
        if ((r.i === 0 && r.t < 0) || (r.i === P.length - 2 && r.t > 1)) continue;
        const tx = r.px-cx, tz = r.pz-cz, tl = Math.hypot(tx, tz); if ((nx*tx + nz*tz) / tl < 0.75) continue;
        const ss = [A, B, Cc].map((v) => proj(v[0], v[2]).s);
        pieces.push({ side: r.side, s0: Math.min(...ss), s1: Math.max(...ss), d: r.d, y0: Math.min(A[1], B[1], Cc[1]), y1: Math.max(A[1], B[1], Cc[1]) });
      }
      const fronts = []; const step = 0.5;
      for (const side of ['L', 'R']) {
        const Q = pieces.filter((q) => q.side === side); let run = null;
        // bucket pieces by station for speed
        const buck = new Map(); for (const q of Q) for (let k = Math.floor(q.s0 / step); k <= Math.floor(q.s1 / step); k++) { if (!buck.has(k)) buck.set(k, []); buck.get(k).push(q); }
        const flush = () => { if (run && run.s1 - run.s0 >= 3) fronts.push(run); run = null; };
        for (let s = 0; s < S[S.length-1]; s += step) {
          const cand = buck.get(Math.floor(s / step)) || [];
          let best = null; for (const q of cand) if (q.s0 <= s && q.s1 >= s + step && (!best || q.d < best.d - 0.05)) best = q;
          if (!best) { flush(); continue; }
          let y0 = best.y0, y1 = best.y1; for (const q of cand) if (q.s0 <= s && q.s1 >= s + step && Math.abs(q.d - best.d) < 0.3) { y0 = Math.min(y0, q.y0); y1 = Math.max(y1, q.y1); }
          if (run && Math.abs(run.d - best.d) < 0.35 && Math.abs(run.y1 - y1) < 0.6) { run.s1 = s + step; run.y0 = Math.min(run.y0, y0); }
          else { flush(); run = { side, s0: s, s1: s + step, d: best.d, y0, y1 }; }
        }
        flush();
      }
      for (const f of fronts) {
        // a straight wall between the two end stations (split long runs at road bends so the wall follows the road)
        const segs = []; let s0 = f.s0;
        for (let i = 1; i < S.length - 1; i++) if (S[i] > f.s0 + 1.5 && S[i] < f.s1 - 1.5) { segs.push([s0, S[i]]); s0 = S[i]; }
        segs.push([s0, f.s1]);
        for (const [sa, sb] of segs) {
          if (sb - sa < 2.5) continue;
          const A = at(sa), B = at(sb + 0.001 > S[S.length-1] ? sb : sb - 0.001); const sg = f.side === 'L' ? -1 : 1; // (uz,-ux) points to the 'R' side of proj()'s side test
          const lx = A.uz, lz = -A.ux; const ox = sg * lx, oz = sg * lz;
          const pa = [A.x + ox * f.d, A.z + oz * f.d]; const lx2 = B.uz, lz2 = -B.ux; const pb = [B.x + sg * lx2 * f.d, B.z + sg * lz2 * f.d];
          const gy = Math.min(G(pa[0], pa[1]), G(pb[0], pb[1]), G((pa[0]+pb[0])/2, (pa[1]+pb[1])/2));
          all.push({ road: RD.name, side: f.side, s: [+sa.toFixed(1), +sb.toFixed(1)], a: pa.map((v) => +v.toFixed(2)), e: pb.map((v) => +v.toFixed(2)), n: [+(-ox).toFixed(3), +(-oz).toFixed(3)], d: +f.d.toFixed(2), y0: +Math.min(gy, f.y0).toFixed(2), y1: +f.y1.toFixed(2), gy: +gy.toFixed(2) });
        }
      }
    }
    return { all, occ: [...occ] };
  }, C);
  const occ = res.occ; res = res.all;
  const txt = `// Baked by tools/fcjm/bake_fronts.js from the Deccan map's rendered buildings. Do not edit by hand.\nexport const FCJM = ${JSON.stringify({ roads: C, fronts: res })};\n`;
  fs.writeFileSync(out, txt);
  fs.writeFileSync(path.join(__dirname, 'occupancy.json'), JSON.stringify({ cell: 2, occ }));
  for (const r of ['fc', 'jm']) { const F = res.filter((f) => f.road === r); console.log(r, 'fronts', F.length, 'L', F.filter((f) => f.side === 'L').length, 'len', F.reduce((s, f) => s + f.s[1] - f.s[0], 0).toFixed(0)); }
  await b.close();
})();

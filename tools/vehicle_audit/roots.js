const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto(`http://localhost:8765/pune-3d/index.html?place=${process.argv[2]||'oldcity'}`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__wadaVehicles && window.__wadaVehicles.vehicles);
  await p.waitForTimeout(3000);
  const r = await p.evaluate(() => {
    const V = window.__wadaVehicles, vs = V.vehicles; const roots = {}, rootEx = [];
    for (let i = 0; i < 1800; i++) { V.update(1/30);
      if (i % 90) continue;
      for (const v of vs) { if (v.v > 0.3 || v.why !== 'veh') continue;
        let o = v, h = 0; const seen = new Set([v.id]);
        while (o.why === 'veh' && o.leaderId >= 0 && h++ < 30) { o = vs[o.leaderId]; if (seen.has(o.id)) { o = { why: 'CYCLE' + seen.size }; break; } seen.add(o.id); }
        const k = o.why + (o.v > 0.3 ? '(moving)' : ''); roots[k] = (roots[k] || 0) + 1;
        if (o.why === 'veh' && o.v > 0.3 && rootEx.length < 6) { const L = vs[v.leaderId]; rootEx.push({ me: v.kind, v: v.v.toFixed(2), leader: L.kind, lv: L.v.toFixed(2), d: Math.hypot(L.x - v.x, L.z - v.z).toFixed(1), dot: (L.hx * v.hx + L.hz * v.hz).toFixed(2), lat: v.lat.toFixed(2) }); }
      } }
    return { roots, rootEx, stats: V.stats };
  });
  console.log(JSON.stringify(r));
  await b.close();
})();

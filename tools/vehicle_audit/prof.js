const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 800, height: 450 } });
  await p.goto('http://localhost:8765/pune-3d/index.html?place=oldcity', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__wadaVehicles && window.__wadaVehicles.vehicles);
  await p.waitForTimeout(3000);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
  await p.evaluate(() => { const V = window.__wadaVehicles; for (let i = 0; i < 600; i++) V.update(1 / 60); });
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map(); const byId = new Map(profile.nodes.map(n => [n.id, n]));
  const dt = profile.timeDeltas; const counts = new Map();
  profile.samples.forEach((id, i) => counts.set(id, (counts.get(id) || 0) + (dt[i] || 0)));
  for (const [id, t] of counts) { const n = byId.get(id); const k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + t); }
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, t]) => (t / 1000).toFixed(0) + 'ms ' + k).join('\n'));
  await b.close();
})();

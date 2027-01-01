// Measures the cost of one vehicle update() call and draws a few screenshots.
const { chromium } = require('playwright');
(async () => {
  const place = process.argv[2] || 'oldcity', out = process.argv[3] || '/tmp/vt';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(`http://localhost:8765/pune-3d/index.html?place=${place}`, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__wadaVehicles && window.__wadaVehicles.vehicles);
  await p.waitForTimeout(3000);
  const r = await p.evaluate(() => {
    const V = window.__wadaVehicles; const t = [];
    for (let i = 0; i < 300; i++) { const a = performance.now(); V.update(1 / 60); t.push(performance.now() - a); }
    t.sort((x, y) => x - y);
    return { median: +t[150].toFixed(2), p95: +t[285].toFixed(2), signals: V.net.signals.length };
  });
  console.log(JSON.stringify({ place, updateMs: r }));
  await b.close();
})();

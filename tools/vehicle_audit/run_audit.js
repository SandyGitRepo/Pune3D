// Usage: node run_audit.js <place> [seconds] [port]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const place = process.argv[2] || 'oldcity', secs = +(process.argv[3] || 60), port = process.argv[4] || 8765;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || /vehicles/.test(m.text())) errs.push(m.text()); });
  await p.goto(`http://localhost:${port}/pune-3d/index.html?place=${place}`, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__wadaVehicles && window.__wadaVehicles.vehicles, null, { timeout: 240000 });
  await p.waitForTimeout(4000);
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'audit_inject.js'), 'utf8') });
  const r = await p.evaluate((s) => { window.__auditVerbose = true; return window.__vehAudit(s); }, secs);
  console.log(JSON.stringify({ place, ...r }));
  if (errs.length) console.log(errs.slice(0, 8).join('\n'));
  await b.close();
})();

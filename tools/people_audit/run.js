// node run.js <place> [hash] -> JSON audit of every person vs walkable surfaces
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const place = process.argv[2] || 'bund', port = 8765, shot = process.argv[3];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:${port}/pune-3d/index.html?place=${place}`, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__wadaDnGet && window.__wadaDnGet() && window.__wadaCrowd !== undefined, null, { timeout: 300000 });
  await p.waitForFunction(() => { let n = 0; window.__wadaScene.traverse((o) => { if (o.name === 'Ground_Terrain_Tile') n++; }); return n > 0; }, null, { timeout: 300000 }).catch(() => console.log('no terrain tiles'));
  await p.waitForTimeout(3000);
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'audit_inject.js'), 'utf8') });
  const r = await p.evaluate(() => window.__peopleAudit());
  fs.writeFileSync(`/tmp/audit_${place}.json`, JSON.stringify(r, null, 1));
  console.log(place, JSON.stringify({ meshes: r.meshes, counts: r.counts }));
  if (errs.length) console.log(errs.slice(0, 5).join('\n'));
  await b.close();
})();

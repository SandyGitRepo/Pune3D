// Usage: node bake_walk.js <place>  (static server on :8765 serving dist/ as /pune-3d/)
// Writes dist/pune-3d/<dir>/people_walk.json + .bin. Re-run after any change to ground, roads, bridges or the traffic graph.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const place = process.argv[2] || 'bund';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(`http://localhost:8765/pune-3d/index.html?place=${place}&walk=0`, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__wadaDnGet && window.__wadaDnGet() && window.__wadaScene, null, { timeout: 300000 });
  const hasT = JSON.parse(fs.readFileSync(path.join(__dirname, '../../dist/pune-3d/terrain/index.json'))).places.includes(place);
  if (hasT) await p.waitForFunction(() => { let n = 0; window.__wadaScene.traverse((o) => { if (o.name === 'Ground_Terrain_Tile') n++; }); return n > 0; }, null, { timeout: 300000 });
  // HD landmarks (temples, Cerebrum, station...) build after the ground: their steps and plinths are walkable too
  await p.waitForFunction(() => { const d = window.__wadaDagdusheth; return !d || d.loaded === true || (d.loaded && d.loaded.then === undefined); }, null, { timeout: 120000 }).catch(() => {});
  // some landmarks (Kalyani streets) build later from their own JSON: wait until the scene's mesh count stops changing
  { let last = -1, same = 0; for (let i = 0; i < 60 && same < 3; i++) { const n = await p.evaluate(() => { let n = 0; window.__wadaScene.traverse((o) => { if (o.isMesh) n++; }); return n; }); same = n === last ? same + 1 : 0; last = n; await p.waitForTimeout(5000); } }
  await p.waitForTimeout(10000);
  for (const f of ['surface_grid.js', 'bake_inject.js']) await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, f), 'utf8') });
  const r = await p.evaluate(() => window.__bakeWalk());
  const dir = path.join(__dirname, '../../dist/pune-3d', place === 'oldcity' ? '' : place);
  fs.writeFileSync(path.join(dir, 'people_walk.json'), JSON.stringify(r.meta));
  fs.writeFileSync(path.join(dir, 'people_walk.bin'), Buffer.from(r.bin64, 'base64'));
  console.log(place, JSON.stringify(r.info.names), JSON.stringify(r.stats));
  await b.close();
})();

// evalpage helper: screenshots near people. env SHOTS = JSON [[name, x,y,z, tx,ty,tz]] or auto
const fs = require('fs');
const place = process.argv[2];
let views = process.env.SHOTS ? JSON.parse(process.env.SHOTS) : null;
if (!views) {
  views = await page.evaluate(() => {
    const dn = window.__wadaDnGet(), ms = dn.movers.filter((m) => !m.car && !m.still);
    // densest walker spot
    const g = new Map(); for (const m of ms) { const k = Math.round(m.x / 15) + ',' + Math.round(m.z / 15); g.set(k, (g.get(k) || 0) + 1); }
    const best = [...g.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k.split(',').map((v) => +v * 15));
    return best.map(([x, z], i) => { const y = window.__groundH(x, z); return ['spot' + i, x + 9, y + 2.2, z + 9, x, y + 0.9, z]; });
  });
}
for (const v of views) {
  await page.evaluate((v) => { window.__wadaLook(v[1], v[2], v[3], v[4], v[5], v[6]); }, v);
  await page.waitForTimeout(5000);
  const st = await page.evaluate(() => window.__wadaHDPeople?.stats());
  const out = `/tmp/shot_${place}_${v[0]}.png`;
  await page.screenshot({ path: out });
  console.log(out, JSON.stringify(st), JSON.stringify(v));
}

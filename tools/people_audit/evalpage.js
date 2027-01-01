// node evalpage.js <place> <file.js>... : loads a place, keeps it open, runs each file's body (async fn) and prints JSON
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [place, ...files] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /terrain|people|crowd/.test(m.text())) errs.push(m.type()+': '+m.text()); });
  await p.goto(`http://localhost:${process.env.PORT||8765}/pune-3d/index.html${place.includes("=")?"?"+place:"?place="+place}`, { waitUntil: 'load', timeout: 120000 });
  await p.waitForFunction(() => window.__wadaDnGet && window.__wadaDnGet() && window.__wadaCrowd !== undefined, null, { timeout: 300000 });
  await p.waitForTimeout(8000);
  global.page = p;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    if (f.endsWith('.node.js')) { await eval('(async()=>{' + src + '})()'); continue; }
    const r = await p.evaluate(`(async()=>{${src}})()`);
    console.log(typeof r === 'string' ? r : JSON.stringify(r));
  }
  console.log(errs.slice(0, 12).join('\n'));
  await b.close();
})();

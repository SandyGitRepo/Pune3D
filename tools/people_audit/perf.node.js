// evalpage helper: CPU cost of the HD people update at the densest spot, and what is drawn
const r = await page.evaluate(async () => {
  const dn = window.__wadaDnGet(), ms = dn.movers.filter((m) => !m.car && !m.still);
  const g = new Map(); for (const m of ms) { const k = Math.round(m.x / 15) + ',' + Math.round(m.z / 15); g.set(k, (g.get(k) || 0) + 1); }
  const [x, z] = [...g.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map((v) => +v * 15), y = window.__groundH(x, z);
  window.__wadaLook(x + 9, y + 2.2, z + 9, x, y + 0.9, z);
  await new Promise((r) => setTimeout(r, 4000));
  const H = window.__wadaHDPeople, t = [];
  for (let i = 0; i < 200; i++) { const a = performance.now(); H.update(1 / 60); t.push(performance.now() - a); }
  t.sort((a, b) => a - b);
  let verts = 0; window.__wadaScene.traverse((o) => { if (o.isSkinnedMesh && o.visible && o.parent) verts += o.geometry.attributes.position.count; });
  return { stats: H.stats(), updateMs: { median: +t[100].toFixed(2), p95: +t[190].toFixed(2) }, skinnedVerts: verts };
});
console.log(JSON.stringify(r));

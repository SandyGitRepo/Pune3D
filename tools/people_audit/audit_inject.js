// Measures every person against the rendered walkable geometry under them.
window.__peopleAudit = () => {
  const scene = window.__wadaScene, dn = window.__wadaDnGet && window.__wadaDnGet();
  const THREE_R = scene.children.find(o=>o.isMesh)?.constructor; // unused
  const meshes = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible) return;
    let p = o, vis = true; while (p) { if (!p.visible) vis = false; p = p.parent; }
    if (!vis) return;
    let n = (o.material?.name || ''); for (let q = o; q; q = q.parent) n += '|' + (q.name || '');
    if (/crowd|vehicle|tree|Tree|Water|water|Sky|sky|cloud|Life_|Lamp|Character|people|Metro_Viaduct_?Pillar/i.test(n)) return;
    if (o.material && (o.material.transparent && o.material.opacity < 0.6)) return;
    meshes.push(o);
  });
  const rc = new window.__RC(); const down = new window.__V3(0, -1, 0); const org = new window.__V3();
  const out = [];
  const test = (kind, id, x, y, z) => {
    org.set(x, y + 40, z); rc.set(org, down); rc.far = 80;
    const hs = rc.intersectObjects(meshes, false);
    // surfaces within body height above feet => sunk; nearest below => gap
    let above = null, below = null;
    for (const h of hs) {
      const d = h.point.y - y;
      if (d > 0.12 && d < 1.7 && h.face && h.face.normal && Math.abs(h.face.normal.y) > 0.5 || (d > 0.12 && d < 1.7 && !h.face)) { if (above === null || d > above.d) above = { d, n: h.object.name }; }
      if (d <= 0.12) { if (!below || d > below.d) below = { d, n: h.object.name }; }
    }
    let st = 'ok';
    if (above) st = 'sunk'; else if (!below) st = 'nosurf'; else if (below.d < -0.35) st = 'float';
    const gh = window.__groundH ? window.__groundH(x, z) : y; if (st === 'ok' && y - gh > 1.5 && below) st = 'perched';
    out.push({ kind, id, x: +x.toFixed(1), y: +y.toFixed(2), z: +z.toFixed(1), st, above: above && +above.d.toFixed(2), an: above?.n, below: below && +below.d.toFixed(2), bn: below?.n });
  };
  if (dn) dn.movers.forEach((m, i) => { if (m.car) return; test(m.still ? 'still' : 'walker', i, m.rx ?? m.x, m.ry ?? m.y, m.rz ?? m.z); });
  const cr = window.__wadaCrowd; (cr?.agents || []).forEach((a, i) => test('crowd:' + a.kind, i, a.x, a.y, a.z));
  const c = {}; for (const o of out) { const k = o.kind.split(':')[0] + ':' + o.st; c[k] = (c[k] || 0) + 1; }
  return { meshes: meshes.length, counts: c, bad: out.filter(o => o.st !== 'ok') };
};

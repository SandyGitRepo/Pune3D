// v2 crown fill: extra leaf clusters spread over a dome around the branch tips, so a crown
// reads as one round, full volume (from the street and from the air) instead of flat shelves
// of leaves. Each added cluster is wired to the nearest limb, so it sways with that limb.

export function addCrownFill(THREE, leaves, spots, rng, opts) {
  if (!spots.length) return;
  const { count, cardSize, tintFn, domeBias = 0.35, shell = 0.78 } = opts;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of spots) {
    const p = s.p;
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
  }
  const c = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2 + (maxY - minY) * 0.08, (minZ + maxZ) / 2);
  const rx = (maxX - minX) / 2 + cardSize * 0.35;
  const rz = (maxZ - minZ) / 2 + cardSize * 0.35;
  const ry = Math.max(1.6, (maxY - minY) / 2 + cardSize * 0.45);
  const tint = new THREE.Color();
  const pos = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    // Upper dome is favoured; the underside stays more open so light still gets in
    const yN = Math.min(1, -domeBias + (1 + domeBias) * Math.sqrt(rng()));
    const a = rng() * Math.PI * 2;
    const rr = Math.sqrt(Math.max(0, 1 - yN * yN));
    dir.set(Math.cos(a) * rr, yN, Math.sin(a) * rr);
    const k = shell + (1 - shell) * rng();
    pos.set(c.x + dir.x * rx * k, c.y + dir.y * ry * k, c.z + dir.z * rz * k);
    let best = spots[0], bd = Infinity;
    for (const s of spots) {
      const d = s.p.distanceToSquared(pos);
      if (d < bd) { bd = d; best = s; }
    }
    const out = new THREE.Vector3(dir.x + (rng() - 0.5) * 0.7, dir.y * 0.6 + 0.25 + (rng() - 0.5) * 0.5, dir.z + (rng() - 0.5) * 0.7).normalize();
    tintFn(tint, rng);
    leaves.addLeafCard(THREE, pos.clone(), out, cardSize * (0.85 + rng() * 0.3), (rng() - 0.5) * 1.2, {
      canopyCenter: c, p1: best.p1, p2: pos.clone(), ph: best.ph + i * 0.37, edgeWeight: 0.7 + 0.3 * k, tint,
    });
  }
}

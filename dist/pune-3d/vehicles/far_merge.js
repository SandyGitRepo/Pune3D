// v51.2 far LOD for moving vehicles: beyond FAR_R the vehicle's own procedural model (about 66 separate meshes,
// one draw call each) is baked once into a single vertex-coloured mesh plus one unlit mesh for its lamps.
// Same shape and colours, two draw calls instead of ~66. Built lazily, a few per frame.
const shared = { mat: null, lamp: null };

export function farMaterials(THREE) {
  if (!shared.mat) {
    shared.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.2 });
    shared.lamp = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
  }
  return shared;
}

export function buildFarMerge(THREE, v) {
  const root = v.model.root, body = v.model.body, wheels = v.model.wheels || [];
  const skip = new Set([v.hd && v.hd.group, v.glbNear && v.glbNear.group, v.glbFar && v.glbFar.group, v.far && v.far.group].filter(Boolean));
  // rest pose, procedural rig shown
  const saved = { bv: body.visible, br: body.rotation.clone(), bp: body.position.y, w: wheels.map((w) => [w.visible, w.rotation.z]), rv: root.visible };
  body.visible = true; body.rotation.set(0, 0, 0); body.position.y = 0;
  for (const w of wheels) { w.visible = true; w.rotation.z = 0; }
  root.visible = true;
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const m = root.matrixWorld.clone();
  const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Color();
  const out = { P: [], N: [], C: [] }, lamp = { P: [], N: [], C: [] };
  const visit = (o) => {
    if (!o.visible || skip.has(o)) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes.position) {
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (mat && mat.visible !== false && !(mat.isMeshBasicMaterial && mat.transparent)) { // the soft ground shadow stays separate
        const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, vc = mat.vertexColors ? g.attributes.color : null, idx = g.index;
        m.multiplyMatrices(inv, o.matrixWorld);
        const lit = mat.emissive && (mat.emissiveIntensity || 0) * (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.3;
        const dst = lit ? lamp : out;
        if (lit) c.copy(mat.emissive); else if (mat.color) c.copy(mat.color); else c.setRGB(0.5, 0.5, 0.5);
        if (mat.transparent && !lit) c.multiplyScalar(0.6);
        const count = idx ? idx.count : pos.count;
        for (let k = 0; k < count; k++) {
          const i = idx ? idx.getX(k) : k;
          p.fromBufferAttribute(pos, i).applyMatrix4(m);
          dst.P.push(p.x, p.y, p.z);
          if (nor) { n.fromBufferAttribute(nor, i).transformDirection(m); dst.N.push(n.x, n.y, n.z); } else dst.N.push(0, 1, 0);
          if (vc) { e.fromBufferAttribute(vc, i); dst.C.push(c.r * e.r, c.g * e.g, c.b * e.b); } else dst.C.push(c.r, c.g, c.b);
        }
      }
    }
    for (const ch of o.children) visit(ch);
  };
  try { for (const ch of root.children) visit(ch); }
  finally {
    body.visible = saved.bv; body.rotation.copy(saved.br); body.position.y = saved.bp;
    wheels.forEach((w, i) => { w.visible = saved.w[i][0]; w.rotation.z = saved.w[i][1]; });
    root.visible = saved.rv;
  }
  if (!out.P.length) return null;
  const tmp = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), BG = tmp.constructor, BA = tmp.attributes.position.constructor;
  tmp.dispose();
  const mk = (d) => {
    const g = new BG();
    g.setAttribute("position", new BA(new Float32Array(d.P), 3));
    g.setAttribute("normal", new BA(new Float32Array(d.N), 3));
    g.setAttribute("color", new BA(new Float32Array(d.C), 3));
    g.computeBoundingSphere();
    return g;
  };
  const mats = farMaterials(THREE);
  const group = new THREE.Group();
  group.name = "far-lod";
  const mesh = new THREE.Mesh(mk(out), mats.mat);
  mesh.castShadow = false; mesh.receiveShadow = true;
  group.add(mesh);
  if (lamp.P.length) group.add(new THREE.Mesh(mk(lamp), mats.lamp));
  group.visible = false;
  root.add(group);
  return { group };
}

// Generic version for rigid procedural models (the crowd): bakes the visible meshes under root, in their
// current pose, into one vertex-coloured mesh (+ one unlit lamp mesh). Returns null for skinned models.
export function mergeRigid(THREE, root) {
  let skinned = false;
  root.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
  if (skinned) return null;
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const m = root.matrixWorld.clone();
  const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Color();
  const out = { P: [], N: [], C: [] }, lamp = { P: [], N: [], C: [] };
  const visit = (o) => {
    if (!o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && o.geometry && o.geometry.attributes.position) {
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (mat && mat.visible !== false && !(mat.isMeshBasicMaterial && mat.transparent)) {
        const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, vc = mat.vertexColors ? g.attributes.color : null, idx = g.index;
        m.multiplyMatrices(inv, o.matrixWorld);
        const lit = mat.emissive && (mat.emissiveIntensity || 0) * (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.3;
        const dst = lit ? lamp : out;
        if (lit) c.copy(mat.emissive); else if (mat.color) c.copy(mat.color); else c.setRGB(0.5, 0.5, 0.5);
        const count = idx ? idx.count : pos.count;
        for (let k = 0; k < count; k++) {
          const i = idx ? idx.getX(k) : k;
          p.fromBufferAttribute(pos, i).applyMatrix4(m);
          dst.P.push(p.x, p.y, p.z);
          if (nor) { n.fromBufferAttribute(nor, i).transformDirection(m); dst.N.push(n.x, n.y, n.z); } else dst.N.push(0, 1, 0);
          if (vc) { e.fromBufferAttribute(vc, i); dst.C.push(c.r * e.r, c.g * e.g, c.b * e.b); } else dst.C.push(c.r, c.g, c.b);
        }
      }
    }
    for (const ch of o.children) visit(ch);
  };
  const kids = root.children.slice();
  for (const ch of kids) visit(ch);
  if (!out.P.length) return null;
  const tmp = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), BG = tmp.constructor, BA = tmp.attributes.position.constructor;
  tmp.dispose();
  const mk = (d) => {
    const g = new BG();
    g.setAttribute("position", new BA(new Float32Array(d.P), 3));
    g.setAttribute("normal", new BA(new Float32Array(d.N), 3));
    g.setAttribute("color", new BA(new Float32Array(d.C), 3));
    g.computeBoundingSphere();
    return g;
  };
  const mats = farMaterials(THREE);
  const group = new THREE.Group();
  group.name = "far-lod";
  group.add(new THREE.Mesh(mk(out), mats.mat));
  if (lamp.P.length) group.add(new THREE.Mesh(mk(lamp), mats.lamp));
  group.visible = false;
  root.add(group);
  return { group, kids, kidVis: kids.map((k) => k.visible) };
}

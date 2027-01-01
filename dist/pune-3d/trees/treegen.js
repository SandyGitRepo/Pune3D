// TreeGen Studio trees for Pune 3D.
// The meshes and textures in ./tg/ were generated offline with TreeGen Studio's library
// (threejs-tree-gen v2.33.1, MIT licence, https://github.com/SamG-Coder/ProcThreeTree),
// "mobile" LOD profile, then packed small (16-bit positions/uvs, 8-bit normals/colours).
// Here they get the same per-vertex wind data as our own trees, so they use the shared
// elastic wind and tree lighting in wind.js. No blob: URLs (works with the site CSP).

import { patchTreeMaterial } from "./wind.js?v=47.2";

const BASE = new URL("./tg/", import.meta.url).href;
let _index = null;

function loadImage(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("image " + url));
    img.src = url;
  });
}

export async function treeGenIndex() {
  if (!_index) {
    _index = fetch(BASE + "index.json?v=47.2").then((r) => {
      if (!r.ok) throw new Error("treegen index " + r.status);
      return r.json();
    });
  }
  return _index;
}

function decodePart(THREE, buf, p) {
  const n = p.count;
  const qp = new Uint16Array(buf, p.pos, n * 3);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) { const k = i % 3; pos[i] = p.posMin[k] + (qp[i] / 65535) * p.posScale[k]; }
  const qn = new Int8Array(buf, p.nrm, n * 3);
  const nrm = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) nrm[i] = qn[i] / 127;
  const qu = new Uint16Array(buf, p.uv, n * 2);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n * 2; i++) { const k = i % 2; uv[i] = p.uvMin[k] + (qu[i] / 65535) * p.uvScale[k]; }
  const qc = new Uint8Array(buf, p.col, n * 3);
  const col = new Float32Array(n * 3);
  const cs = (p.colScale || 1) / 255;
  for (let i = 0; i < n * 3; i++) col[i] = qc[i] * cs;
  const idx = p.i32 ? new Uint32Array(buf, p.idx, p.index) : new Uint16Array(buf, p.idx, p.index);
  return { n, pos, nrm, uv, col, idx: Array.from(idx) };
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Per-vertex wind data in the format wind.js expects:
// aPivot1 = limb joint on the trunk, aPivot2 = leaf/frond base, aMeta = (level, flex, phase, edge)
function windAttributes(d, isLeaf, H, isPalm, crown) {
  const { n, pos, idx } = d;
  const p1 = new Float32Array(n * 3), p2 = new Float32Array(n * 3), meta = new Float32Array(n * 4);
  const forkY = isPalm ? crown.y : H * 0.34;
  let maxR = 1;
  for (let i = 0; i < n; i++) maxR = Math.max(maxR, Math.hypot(pos[i * 3], pos[i * 3 + 2]));

  if (!isLeaf) {
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const py = Math.min(y, forkY);
      p1[i * 3 + 1] = py; p2[i * 3 + 1] = py;
      const dist = Math.hypot(x, y - py, z);
      const flex = isPalm ? 0 : smooth(0, H * 0.55, dist);
      meta.set([isPalm ? 0 : 1, flex, x * 0.35 + z * 0.27, Math.min(1, Math.hypot(x, z) / maxR)], i * 4);
    }
    return { p1, p2, meta };
  }

  // Leaves: group each card/frond (connected component) so it moves as one piece
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let t = 0; t < idx.length; t += 3) {
    const a = find(idx[t]), b = find(idx[t + 1]), c = find(idx[t + 2]);
    if (a !== b) parent[b] = a;
    const a2 = find(a);
    if (a2 !== c) parent[c] = a2;
  }
  const base = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    const cur = base.get(r);
    if (cur === undefined) base.set(r, i);
    else if (isPalm) {
      // frond base = vertex closest to the crown
      const dc = (j) => Math.hypot(pos[j * 3] - crown.x, pos[j * 3 + 1] - crown.y, pos[j * 3 + 2] - crown.z);
      if (dc(i) < dc(cur)) base.set(r, i);
    } else if (pos[i * 3 + 1] < pos[cur * 3 + 1]) base.set(r, i);
  }
  let frondLen = 1;
  if (isPalm) for (let i = 0; i < n; i++) frondLen = Math.max(frondLen, Math.hypot(pos[i * 3] - crown.x, pos[i * 3 + 1] - crown.y, pos[i * 3 + 2] - crown.z));
  for (let i = 0; i < n; i++) {
    const b = base.get(find(i));
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    if (isPalm) {
      p1.set([crown.x, crown.y, crown.z], i * 3);
      p2.set([crown.x, crown.y, crown.z], i * 3);
      const fr = Math.min(1, Math.hypot(pos[i * 3] - crown.x, pos[i * 3 + 1] - crown.y, pos[i * 3 + 2] - crown.z) / frondLen);
      meta.set([4, fr, b * 0.131, fr], i * 4);
    } else {
      const py = Math.min(by, forkY);
      p1.set([0, py, 0], i * 3);
      p2.set([bx, by, bz], i * 3);
      const flex = smooth(0, H * 0.55, Math.hypot(bx, by - py, bz));
      meta.set([4, Math.max(0.35, flex), bx * 0.35 + bz * 0.27 + (b % 7) * 0.4, Math.min(1, Math.hypot(bx, bz) / maxR)], i * 4);
    }
  }
  return { p1, p2, meta };
}

function toGeometry(THREE, d, w) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(d.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(d.nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(d.uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(d.col, 3));
  g.setAttribute("aPivot1", new THREE.Float32BufferAttribute(w.p1, 3));
  g.setAttribute("aPivot2", new THREE.Float32BufferAttribute(w.p2, 3));
  g.setAttribute("aMeta", new THREE.Float32BufferAttribute(w.meta, 4));
  g.setIndex(d.idx);
  g.computeBoundingSphere();
  return g;
}

// Load one species: { near: {wood, leaf}, mid: {wood, leaf}, mats, height, source }
export async function loadTreeGenSpecies(THREE, wind, key) {
  const index = await treeGenIndex();
  const m = index.species?.[key];
  if (!m) throw new Error("treegen: no " + key);
  const dir = BASE + key + "/";
  const [buf, barkImg, barkN, leafImg] = await Promise.all([
    fetch(dir + "mesh.bin?v=47.2").then((r) => { if (!r.ok) throw new Error("mesh " + r.status); return r.arrayBuffer(); }),
    loadImage(dir + "bark.jpg?v=47.2"),
    loadImage(dir + "bark_n.jpg?v=47.2").catch(() => null),
    loadImage(dir + "leaf.png?v=47.2"),
  ]);
  const isPalm = key === "palm";
  const H = m.height || 11;
  const decoded = m.parts.map((p) => ({ p, d: decodePart(THREE, buf, p) }));
  // Palm crown = top of the trunk
  const crown = { x: 0, y: H * 0.85, z: 0 };
  if (isPalm) {
    const bark = decoded.find((e) => e.p.lod === "near" && e.p.name === "bark");
    if (bark) {
      let top = -1, ti = 0;
      for (let i = 0; i < bark.d.n; i++) if (bark.d.pos[i * 3 + 1] > top) { top = bark.d.pos[i * 3 + 1]; ti = i; }
      crown.x = bark.d.pos[ti * 3]; crown.y = top; crown.z = bark.d.pos[ti * 3 + 2];
    }
  }
  const out = { near: {}, mid: {}, height: H, source: m.source };
  for (const { p, d } of decoded) {
    const w = windAttributes(d, p.name === "leaf", H, isPalm, crown);
    out[p.lod][p.name === "leaf" ? "leaf" : "wood"] = toGeometry(THREE, d, w);
  }

  const tex = (img, srgb) => {
    const t = new THREE.CanvasTexture(img);
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  const barkMap = tex(barkImg, true), leafMap = tex(leafImg, true);
  const barkMat = patchTreeMaterial(THREE, new THREE.MeshStandardMaterial({
    map: barkMap, normalMap: barkN ? tex(barkN, false) : null, roughness: m.barkRough ?? 0.92, vertexColors: true,
  }), wind, key, { isLeaf: false });
  const barkDepth = patchTreeMaterial(THREE, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), wind, key, { isLeaf: false, depth: true });
  const leafMat = patchTreeMaterial(THREE, new THREE.MeshStandardMaterial({
    map: leafMap, alphaTest: m.alphaTest ?? 0.43, side: THREE.DoubleSide, roughness: m.leafRough ?? 0.7, vertexColors: true,
  }), wind, key, { isLeaf: true });
  const leafDepth = patchTreeMaterial(THREE, new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: m.alphaTest ?? 0.43,
  }), wind, key, { isLeaf: true, depth: true });
  out.mats = { barkMat, barkDepth, leafMat, leafDepth };
  return out;
}

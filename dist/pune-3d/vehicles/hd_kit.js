// Pune 3D vehicle HD kit (v47.1): geometry + canvas-texture helpers for the hyper-detailed
// near-LOD vehicles. Only uses classes that viewer.js already bundles (reached through
// BoxGeometry's prototype), and canvas textures only (no blob: URLs, CSP-safe).

let BG = null, BA = null;
export function kitInit(THREE) {
  if (BG) return;
  const g = new THREE.BoxGeometry(1, 1, 1);
  BG = Object.getPrototypeOf(THREE.BoxGeometry);
  BA = g.attributes.position.constructor;
  g.dispose();
}

// ---------------------------------------------------------------------------------------------
// Geometry builders
// ---------------------------------------------------------------------------------------------
function finish(pos, uv, idx, flipCheck) {
  const g = new BG();
  g.setAttribute("position", new BA(new Float32Array(pos), 3));
  g.setAttribute("uv", new BA(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (flipCheck) {
    const { vi, cx, cy, cz } = flipCheck;
    const nr = g.attributes.normal;
    const dx = pos[vi * 3] - cx, dy = pos[vi * 3 + 1] - cy, dz = pos[vi * 3 + 2] - cz;
    if (nr.getX(vi) * dx + nr.getY(vi) * dy + nr.getZ(vi) * dz < 0) {
      for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      g.setIndex(idx);
      g.computeVertexNormals();
    }
  }
  return g;
}

// Skin a list of rings (each an array of [x,y,z], same length). Normals point away from the ring centres.
export function loft(rings, { capStart = false, capEnd = false } = {}) {
  const R = rings.length, N = rings[0].length;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < R; i++) for (let k = 0; k < N; k++) {
    const p = rings[i][k]; pos.push(p[0], p[1], p[2]); uv.push(R > 1 ? i / (R - 1) : 0, N > 1 ? k / (N - 1) : 0);
  }
  for (let i = 0; i < R - 1; i++) for (let k = 0; k < N - 1; k++) {
    const a = i * N + k, b = (i + 1) * N + k;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const cap = (ring, rev) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    const base = pos.length / 3;
    pos.push(cx, cy, cz); uv.push(0.5, 0.5);
    for (const p of ring) { pos.push(p[0], p[1], p[2]); uv.push(0.5, 0.5); }
    for (let k = 0; k < ring.length - 1; k++) rev ? idx.push(base, base + 2 + k, base + 1 + k) : idx.push(base, base + 1 + k, base + 2 + k);
  };
  // orientation reference: a vertex on the middle ring vs that ring's centre
  const mi = Math.floor(R / 2), mk = Math.floor(N / 4);
  let cx = 0, cy = 0, cz = 0;
  for (const p of rings[mi]) { cx += p[0]; cy += p[1]; cz += p[2]; }
  cx /= N; cy /= N; cz /= N;
  const g0 = finish(pos.slice(), uv.slice(), idx.slice(), { vi: mi * N + mk, cx, cy, cz });
  const flipped = g0.index.array[1] !== idx[1];
  if (!capStart && !capEnd) return g0;
  g0.dispose();
  // rebuild with caps wound to match
  const sideTris = idx.length;
  if (capStart) cap(rings[0], !flipped);
  if (capEnd) cap(rings[R - 1], flipped);
  if (flipped) for (let i = 0; i < sideTris; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return finish(pos, uv, idx, null);
}

// Sweep a 2D profile [[px,py],...] along a 3D path [[x,y,z],...]
export function sweep(path, profile, { capStart = true, capEnd = true, up = [0, 1, 0] } = {}) {
  const rings = [];
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let ux = up[0], uy = up[1], uz = up[2];
    if (Math.abs(tx * ux + ty * uy + tz * uz) > 0.95) { ux = 1; uy = 0; uz = 0; if (Math.abs(tx) > 0.95) { ux = 0; uz = 1; } }
    // side = t x up, up2 = side x t
    let sx = ty * uz - tz * uy, sy = tz * ux - tx * uz, sz = tx * uy - ty * ux;
    const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
    const vx = sy * tz - sz * ty, vy = sz * tx - sx * tz, vz = sx * ty - sy * tx;
    const p = path[i], ring = [];
    for (const [px, py] of profile) ring.push([p[0] + sx * px + vx * py, p[1] + sy * px + vy * py, p[2] + sz * px + vz * py]);
    rings.push(ring);
  }
  return loft(rings, { capStart, capEnd });
}

export function circleProfile(r, n = 10) { const out = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; out.push([Math.cos(a) * r, Math.sin(a) * r]); } return out; }
export function rrectProfile(w, h, r, n = 3) {
  const out = [], hw = w / 2, hh = h / 2; r = Math.min(r, hw, hh);
  const cs = [[hw - r, hh - r, 0], [-hw + r, hh - r, Math.PI / 2], [-hw + r, -hh + r, Math.PI], [hw - r, -hh + r, Math.PI * 1.5]];
  for (const [cx, cy, a0] of cs) for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  out.push(out[0].slice());
  return out;
}

// Revolve [[r,y],...] around the Y axis
export function lathe(profile, segs = 24) {
  const rings = [];
  for (let j = 0; j <= segs; j++) {
    const a = (j / segs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    rings.push(profile.map(([r, y]) => [r * c, y, r * s]));
  }
  return loft(rings);
}

// Mirror a geometry in z (keeps faces outward)
export function flipZ(g) {
  const h = g.clone();
  h.scale(1, 1, -1);
  const ix = h.index;
  if (ix) { const a = ix.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } ix.needsUpdate = true; h.computeVertexNormals(); }
  else {
    // non-indexed: swap the 2nd and 3rd vertex of every triangle in every attribute, keep normals (z already mirrored by scale)
    for (const name of Object.keys(h.attributes)) {
      const at = h.attributes[name], a = at.array, s = at.itemSize;
      for (let v = 0; v < at.count; v += 3) for (let c = 0; c < s; c++) { const i1 = (v + 1) * s + c, i2 = (v + 2) * s + c, t = a[i1]; a[i1] = a[i2]; a[i2] = t; }
      at.needsUpdate = true;
    }
  }
  return h;
}

// ---------------------------------------------------------------------------------------------
// Parts collector: geometries grouped by material key, merged into one mesh per key
// ---------------------------------------------------------------------------------------------
export class Parts {
  constructor() { this.g = new Map(); }
  add(key, geo) { if (!this.g.has(key)) this.g.set(key, []); this.g.get(key).push(geo); return geo; }
  box(key, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, THREE) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x, y, z); return this.add(key, g);
  }
  merged() {
    const out = new Map();
    for (const [key, list] of this.g) out.set(key, mergeGeos(list));
    return out;
  }
}

export function mergeGeos(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), U = new Float32Array(n * 2);
  let o = 0;
  for (const g of arrs) {
    const c = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    P.set(g.attributes.position.array, o * 3);
    Nn.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  for (const g of list) g.dispose();
  for (const g of arrs) g.dispose();
  const m = new BG();
  m.setAttribute("position", new BA(P, 3));
  m.setAttribute("normal", new BA(Nn, 3));
  m.setAttribute("uv", new BA(U, 2));
  m.computeBoundingSphere();
  return m;
}

// ---------------------------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------------------------
function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function tex(THREE, c, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}

const TEX = {};
// Tyre: tread blocks on the crown, moulded rings on the sidewall (u = around, v = across profile)
export function tyreTex(THREE) {
  if (TEX.tyre) return TEX.tyre;
  const [c, x] = canvas(512, 64);
  x.fillStyle = "#1b1b1c"; x.fillRect(0, 0, 512, 64);
  x.fillStyle = "#121213";
  for (let i = 0; i < 64; i++) { // tread blocks (profile v 0.3..0.7 is the crown)
    const u = i * 8;
    x.fillRect(u, 20, 3, 24);
    x.save(); x.translate(u + 4, 32); x.rotate(0.5); x.fillRect(-1, -9, 2, 7); x.fillRect(-1, 2, 2, 7); x.restore();
  }
  x.fillStyle = "#0e0e0f"; x.fillRect(0, 30, 512, 2); x.fillRect(0, 25, 512, 1); x.fillRect(0, 38, 512, 1);
  x.fillStyle = "#262627"; x.fillRect(0, 6, 512, 2); x.fillRect(0, 56, 512, 2); // sidewall rings
  return (TEX.tyre = tex(THREE, c));
}
// Grille: black honeycomb with a thin chrome frame feel
export function grilleTex(THREE) {
  if (TEX.grille) return TEX.grille;
  const [c, x] = canvas(256, 96);
  x.fillStyle = "#0c0d0e"; x.fillRect(0, 0, 256, 96);
  x.strokeStyle = "#3a3d40"; x.lineWidth = 2;
  for (let r = 0; r < 8; r++) for (let q = 0; q < 22; q++) {
    const cx = q * 12 + (r % 2) * 6, cy = r * 12 + 6;
    x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; x.lineTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5); } x.closePath(); x.stroke();
  }
  return (TEX.grille = tex(THREE, c));
}
// Car body detail: panel seams (dark lines) on a white base, multiplied by the paint colour.
// u runs along the car (0 = rear, 1 = front); v around the section (0.25 right side, 0.5 top, 0.75 left).
export function bodyDetailTex(THREE, key, seamsU, hoodU, bootU) {
  const k = "body_" + key;
  if (TEX[k]) return TEX[k];
  const [c, x] = canvas(1024, 512);
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = "#4a4d52";
  for (const u of seamsU) { // door shut lines on both sides
    const px = Math.round(u * 1024);
    x.fillRect(px, 512 * 0.13, 2, 512 * 0.24);
    x.fillRect(px, 512 * 0.63, 2, 512 * 0.24);
  }
  if (hoodU) { const px = Math.round(hoodU * 1024); x.fillRect(px, 512 * 0.36, 2, 512 * 0.28); }
  if (bootU) { const px = Math.round(bootU * 1024); x.fillRect(px, 512 * 0.36, 2, 512 * 0.28); }
  // faint sill shadow band and a soft lower dirt gradient
  const gr = x.createLinearGradient(0, 0, 0, 512 * 0.12);
  gr.addColorStop(0, "rgba(60,60,60,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 1024, 512 * 0.12);
  const gr2 = x.createLinearGradient(0, 512, 0, 512 * 0.88);
  gr2.addColorStop(0, "rgba(60,60,60,0.55)"); gr2.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr2; x.fillRect(0, 512 * 0.88, 1024, 512 * 0.12);
  return (TEX[k] = tex(THREE, c));
}
// Number plate (India): white/black for private, yellow/black for commercial
export function plateTex(THREE, text, commercial) {
  const [c, x] = canvas(256, 64);
  x.fillStyle = commercial ? "#f2c418" : "#f4f4f0"; x.fillRect(0, 0, 256, 64);
  x.strokeStyle = "#111"; x.lineWidth = 4; x.strokeRect(3, 3, 250, 58);
  x.fillStyle = "#2a4fa3"; x.fillRect(6, 6, 22, 52); // IND strip
  x.fillStyle = "#fff"; x.font = "bold 11px sans-serif"; x.textAlign = "center"; x.fillText("IND", 17, 50);
  x.fillStyle = "#111"; x.font = "bold 34px 'Arial Narrow', Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(text, 142, 34);
  return tex(THREE, c);
}
export function randomPlate() {
  const L = "ABCDEFGHJKLMNPRSTUVWXYZ";
  const s = () => L[Math.floor(Math.random() * L.length)];
  const d = () => Math.floor(Math.random() * 10);
  return `MH ${Math.random() < 0.7 ? "12" : "14"} ${s()}${s()} ${d()}${d()}${d()}${d()}`;
}
// Tail lamp lens pattern (also used as emissive map)
export function tailTex(THREE) {
  if (TEX.tail) return TEX.tail;
  const [c, x] = canvas(128, 64);
  x.fillStyle = "#7a0c0c"; x.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? "#c01818" : "#e02a22"; x.fillRect(8 + i * 19, 10, 14, 44); }
  x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(0, 8, 128, 4);
  return (TEX.tail = tex(THREE, c));
}
// Headlamp: projector rings + LED strip
export function headTex(THREE) {
  if (TEX.head) return TEX.head;
  const [c, x] = canvas(128, 64);
  x.fillStyle = "#cfd6dc"; x.fillRect(0, 0, 128, 64);
  for (const cx of [40, 88]) {
    const g = x.createRadialGradient(cx, 34, 2, cx, 34, 20);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.45, "#e9eef2"); g.addColorStop(0.5, "#8a939a"); g.addColorStop(1, "#d8dee2");
    x.fillStyle = g; x.beginPath(); x.arc(cx, 34, 20, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = "#ffffff"; x.fillRect(6, 6, 116, 5);
  return (TEX.head = tex(THREE, c));
}
// Bus destination board (orange LED look)
export function destTex(THREE, route, place) {
  const [c, x] = canvas(512, 96);
  x.fillStyle = "#0a0a0a"; x.fillRect(0, 0, 512, 96);
  x.fillStyle = "#ff9a1f"; x.font = "bold 58px 'Arial Narrow', Arial, sans-serif"; x.textBaseline = "middle";
  x.fillText(route, 14, 50);
  x.font = "bold 40px 'Arial Narrow', Arial, sans-serif"; x.textAlign = "right"; x.fillText(place, 500, 50);
  // LED dot mask
  x.fillStyle = "rgba(0,0,0,0.45)";
  for (let yy = 0; yy < 96; yy += 4) x.fillRect(0, yy, 512, 1);
  for (let xx = 0; xx < 512; xx += 4) x.fillRect(xx, 0, 1, 96);
  return tex(THREE, c);
}
// Woven canvas for the auto-rickshaw hood
export function fabricTex(THREE) {
  if (TEX.fabric) return TEX.fabric;
  const [c, x] = canvas(128, 128);
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 2) { x.fillStyle = i % 4 ? "rgba(0,0,0,0.06)" : "rgba(0,0,0,0.11)"; x.fillRect(0, i, 128, 1); x.fillRect(i, 0, 1, 128); }
  const t = tex(THREE, c, true, true); t.repeat.set(6, 3);
  return (TEX.fabric = t);
}
// Seat fabric / dashboard grain
export function grainTex(THREE) {
  if (TEX.grain) return TEX.grain;
  const [c, x] = canvas(64, 64);
  const img = x.createImageData(64, 64);
  for (let i = 0; i < img.data.length; i += 4) { const v = 200 + Math.random() * 55; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  x.putImageData(img, 0, 0);
  const t = tex(THREE, c, true, true); t.repeat.set(4, 4);
  return (TEX.grain = t);
}

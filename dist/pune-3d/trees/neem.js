// Procedural Pune Neem tree (Azadirachta indica) — zero external downloads.
// Connected hierarchy: flared trunk with knots -> main limbs -> split small branches
// -> slender twigs -> alpha-cut serrated pinnate leaf cluster cards + edge sprigs.
// Stores per-vertex wind pivot, hierarchy level, stiffness, and random phase.

import { patchTreeMaterial } from "./wind.js?v=51.1";
import { addCrownFill } from "./crown.js?v=47.2";

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// -------- Procedural Neem Bark Textures (color, normal, roughness) --------
let _barkTex = null;
function getNeemBarkTextures(THREE) {
  if (_barkTex) return _barkTex;
  const W = 256, H = 256;
  const rng = mulberry32(7103);

  const cCv = document.createElement("canvas"); cCv.width = W; cCv.height = H;
  const cCtx = cCv.getContext("2d");
  const hData = new Float32Array(W * H);
  const rData = new Uint8ClampedArray(W * H * 4);

  // Tileable furrowed bark heightfield (deep vertical fissures + horizontal plates)
  const bands = Array.from({ length: 28 }, (_, i) => ({
    x: (i / 28) * W + (rng() - 0.5) * 6,
    w: 2.2 + rng() * 3.8,
    d: 0.45 + rng() * 0.55,
    warp: rng() * 6.28,
  }));

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      let h = 0.58 + 0.14 * Math.sin(u * Math.PI * 2 * 9 + Math.sin(v * Math.PI * 2 * 2) * 1.4);
      h += 0.08 * Math.sin(u * Math.PI * 2 * 23 + v * Math.PI * 2 * 3);
      h += 0.06 * Math.sin(v * Math.PI * 2 * 14 + u * Math.PI * 2 * 5);
      for (const b of bands) {
        const wx = (b.x + Math.sin(v * Math.PI * 2 * 2 + b.warp) * 5 + W) % W;
        let dx = Math.abs(x - wx);
        if (dx > W / 2) dx = W - dx;
        if (dx < b.w) {
          const f = 1 - dx / b.w;
          h -= f * f * 0.34 * b.d;
        }
      }
      // Cross fractures
      const crack = Math.sin(v * Math.PI * 2 * 19 + Math.sin(u * Math.PI * 2 * 11) * 1.2);
      if (crack > 0.91) h -= (crack - 0.91) * 1.8;
      h += (rng() - 0.5) * 0.05;
      hData[y * W + x] = Math.max(0, Math.min(1, h));
    }
  }

  const cImg = cCtx.createImageData(W, H);
  const nCv = document.createElement("canvas"); nCv.width = W; nCv.height = H;
  const nCtx = nCv.getContext("2d");
  const nImg = nCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const h = hData[i];
      // Warm greyish-brown furrowed Neem bark (darker cracks, weathered ridges)
      const r = Math.round(52 + h * 76 + (rng() - 0.5) * 8);
      const g = Math.round(45 + h * 66 + (rng() - 0.5) * 7);
      const b = Math.round(37 + h * 52 + (rng() - 0.5) * 6);
      cImg.data[i * 4] = Math.max(0, Math.min(255, r));
      cImg.data[i * 4 + 1] = Math.max(0, Math.min(255, g));
      cImg.data[i * 4 + 2] = Math.max(0, Math.min(255, b));
      cImg.data[i * 4 + 3] = 255;

      // Normal map from height gradient
      const hx = hData[y * W + ((x + 1) % W)] - hData[y * W + ((x + W - 1) % W)];
      const hy = hData[((y + 1) % H) * W + x] - hData[((y + H - 1) % H) * W + x];
      const sx = -hx * 4.2, sy = -hy * 4.2, sz = 1.0;
      const len = Math.hypot(sx, sy, sz);
      nImg.data[i * 4] = Math.round((sx / len * 0.5 + 0.5) * 255);
      nImg.data[i * 4 + 1] = Math.round((sy / len * 0.5 + 0.5) * 255);
      nImg.data[i * 4 + 2] = Math.round((sz / len * 0.5 + 0.5) * 255);
      nImg.data[i * 4 + 3] = 255;

      // Roughness: cracks extra matte (245), raised ridges slightly smoother (192)
      const rv = Math.round(248 - h * 54);
      rData[i * 4] = rData[i * 4 + 1] = rData[i * 4 + 2] = Math.max(150, Math.min(255, rv));
      rData[i * 4 + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);

  const rCv = document.createElement("canvas"); rCv.width = W; rCv.height = H;
  const rCtx = rCv.getContext("2d");
  rCtx.putImageData(new ImageData(rData, W, H), 0, 0);

  const map = new THREE.CanvasTexture(cCv);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(nCv);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(rCv);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  _barkTex = { map, normalMap, roughnessMap };
  return _barkTex;
}

// -------- Procedural Neem Alpha-Cut Pinnate Leaf Cluster & Single Leaflet --------
function drawSerratedLeaflet(ctx, len, wid, hueShift, dry) {
  ctx.save();
  // Curved falcate Neem lance shape with serrated teeth along both margins
  const teeth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 1; i <= teeth; i++) {
    const t = i / teeth;
    const curve = Math.sin(t * Math.PI) * len * 0.08;
    const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * wid;
    const y = -t * len;
    const tooth = i < teeth ? 1.18 : 0.0;
    ctx.lineTo(curve + w * tooth, y + len * 0.015);
    if (i < teeth) ctx.lineTo(curve + w * 0.76, y - len * 0.02);
  }
  ctx.lineTo(0, -len);
  for (let i = teeth - 1; i >= 1; i--) {
    const t = i / teeth;
    const curve = Math.sin(t * Math.PI) * len * 0.08;
    const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * wid;
    const y = -t * len;
    ctx.lineTo(curve - w * 0.76, y - len * 0.02);
    ctx.lineTo(curve - w * 1.18, y + len * 0.015);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, 0, -len);
  if (dry) {
    grad.addColorStop(0, "#8d8a2d");
    grad.addColorStop(0.6, "#b4a337");
    grad.addColorStop(1, "#a07e28");
  } else {
    const g0 = Math.round(78 + hueShift * 26);
    const r0 = Math.round(46 + hueShift * 22);
    const g1 = Math.round(128 + hueShift * 34);
    const r1 = Math.round(80 + hueShift * 28);
    grad.addColorStop(0, `rgb(${r0},${g0},30)`);
    grad.addColorStop(0.55, `rgb(${r1},${g1},42)`);
    grad.addColorStop(1, `rgb(${Math.round(r1 * 1.08)},${Math.round(g1 * 1.06)},46)`);
  }
  ctx.fillStyle = grad;
  ctx.fill();

  // Central midrib + fine angled veins
  ctx.strokeStyle = dry ? "rgba(195,180,95,0.7)" : "rgba(165,205,98,0.65)";
  ctx.lineWidth = Math.max(0.8, wid * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.08, -len * 0.5, 0, -len * 0.96);
  ctx.stroke();

  ctx.strokeStyle = dry ? "rgba(155,130,55,0.35)" : "rgba(128,170,74,0.35)";
  ctx.lineWidth = 0.7;
  for (let i = 1; i < 6; i++) {
    const t = i / 6.5;
    const cx = Math.sin(t * Math.PI) * len * 0.08;
    const cy = -t * len;
    const w = Math.sin(Math.pow(t, 0.72) * Math.PI) * wid * 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + w, cy - len * 0.06);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - w, cy - len * 0.06);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPinnateSprig(ctx, rng, len, scale = 1) {
  ctx.save();
  // Slender woody rachis stem
  ctx.strokeStyle = "#5c5928";
  ctx.lineWidth = 3.2 * scale;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo((rng() - 0.5) * 14 * scale, -len * 0.5, 0, -len);
  ctx.stroke();

  const pairs = 6 + Math.floor(rng() * 2);
  for (let i = 0; i < pairs; i++) {
    const t = 0.12 + (i / pairs) * 0.80;
    const y = -t * len;
    const size = (1.18 - Math.abs(t - 0.5) * 0.55) * scale;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0, y);
      ctx.rotate(side * (0.86 + (rng() - 0.5) * 0.24));
      drawSerratedLeaflet(ctx, (58 + rng() * 18) * size, (16.5 + rng() * 5.0) * size, rng(), rng() < 0.05);
      ctx.restore();
    }
  }
  // Terminal leaflet
  ctx.save();
  ctx.translate(0, -len * 0.96);
  ctx.rotate((rng() - 0.5) * 0.2);
  drawSerratedLeaflet(ctx, 56 * scale, 16 * scale, rng(), rng() < 0.06);
  ctx.restore();
  ctx.restore();
}

let _leafTex = null;
function getNeemLeafTextures(THREE) {
  if (_leafTex) return _leafTex;
  const rng = mulberry32(4421);

  // Main alpha-cut cluster card (multiple radiating pinnate sprigs from one twig hub)
  const S = 512;
  const cv = document.createElement("canvas"); cv.width = S; cv.height = S;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, S, S);

  ctx.save();
  ctx.translate(S * 0.5, S * 0.86);
  // Lush layered Neem rosette (dense rich center, airy serrated outer crown silhouette)
  const sprigs = [
    [-1.28, 0.88], [-0.98, 1.02], [-0.68, 1.12], [-0.36, 1.22], [0.0, 1.24],
    [0.36, 1.20], [0.68, 1.12], [0.98, 1.00], [1.28, 0.86],
    [-0.82, 0.86], [-0.48, 0.94], [-0.16, 0.96], [0.18, 0.96], [0.50, 0.92], [0.84, 0.84],
  ];
  for (const [ang, sc] of sprigs) {
    ctx.save();
    ctx.rotate(ang + (rng() - 0.5) * 0.14);
    drawPinnateSprig(ctx, rng, (210 + rng() * 52) * sc, sc * 1.08);
    ctx.restore();
  }
  // Soft inner foliage fill so mid-distance mipmaps stay rich & full (no bare sticks!)
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rad = 45 + rng() * 115;
    ctx.save();
    ctx.translate(Math.sin(a) * rad * 1.05, -165 + Math.cos(a) * rad * 0.72);
    ctx.rotate(a + (rng() - 0.5) * 0.6);
    drawSerratedLeaflet(ctx, 64 + rng() * 20, 20 + rng() * 6, rng(), rng() < 0.05);
    ctx.restore();
  }
  ctx.restore();

  const clusterMap = new THREE.CanvasTexture(cv);
  clusterMap.colorSpace = THREE.SRGBColorSpace;
  clusterMap.anisotropy = 4;

  // Single serrated Neem leaflet for falling leaves & canopy-edge detail
  const sCv = document.createElement("canvas"); sCv.width = 64; sCv.height = 128;
  const sCtx = sCv.getContext("2d");
  sCtx.save();
  sCtx.translate(32, 118);
  drawSerratedLeaflet(sCtx, 108, 22, 0.55, false);
  sCtx.restore();
  const singleMap = new THREE.CanvasTexture(sCv);
  singleMap.colorSpace = THREE.SRGBColorSpace;

  _leafTex = { clusterMap, singleMap };
  return _leafTex;
}

// -------- Geometry builder with connected hierarchy & per-vertex wind data --------
function makeBuilder() {
  const pos = [], nrm = [], uv = [], col = [];
  const piv1 = [], piv2 = [], meta = [];
  const idx = [];

  function pushVert(x, y, z, nx, ny, nz, u, v, cr, cg, cb, p1, p2, lvl, flex, ph, lph) {
    const id = pos.length / 3;
    pos.push(x, y, z);
    nrm.push(nx, ny, nz);
    uv.push(u, v);
    col.push(cr, cg, cb);
    piv1.push(p1.x, p1.y, p1.z);
    piv2.push(p2.x, p2.y, p2.z);
    meta.push(lvl, flex, ph, lph);
    return id;
  }

  function addTube(THREE, pts, radii, segs, opts) {
    const { p1, p2, lvl, flexBase, flexTip, ph, uvScale = 0.7, baseMoss = false, collar = false, knotAt = -1, knotRng = null } = opts;
    const rings = [];
    const upRef = new THREE.Vector3(0, 1, 0);
    let prevT = new THREE.Vector3(0, 1, 0);
    let prevN = new THREE.Vector3(1, 0, 0);
    let lenSoFar = 0;

    for (let i = 0; i < pts.length; i++) {
      const f = i / Math.max(1, pts.length - 1);
      const p = pts[i];
      if (i > 0) lenSoFar += p.distanceTo(pts[i - 1]);
      const T = new THREE.Vector3();
      if (i === 0) T.subVectors(pts[1], pts[0]).normalize();
      else if (i === pts.length - 1) T.subVectors(pts[i], pts[i - 1]).normalize();
      else T.subVectors(pts[i + 1], pts[i - 1]).normalize();

      // Parallel transport frame (no sudden twist!)
      let N = prevN.clone();
      if (i === 0) {
        const ref = Math.abs(T.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : upRef;
        N.crossVectors(T, ref).normalize();
      } else {
        const q = new THREE.Quaternion().setFromUnitVectors(prevT, T);
        N.applyQuaternion(q).normalize();
      }
      const B = new THREE.Vector3().crossVectors(T, N).normalize();
      prevT.copy(T); prevN.copy(N);

      const flex = flexBase + (flexTip - flexBase) * f;
      const ring = [];
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        let r = radii[i];
        // Root buttress flares at trunk base
        if (baseMoss && f < 0.22) {
          const flare = Math.pow(1 - f / 0.22, 1.85);
          const lobes = 0.55 + 0.45 * Math.cos(a * 5 + ph * 3.1);
          r += flare * radii[0] * (0.35 + 0.32 * lobes);
        }
        // Natural flared branch collar where limb/branch merges into its parent
        if (collar && f < 0.22) {
          const cf = Math.pow(1 - f / 0.22, 1.7);
          r *= 1.0 + cf * 0.36;
        }
        // Subtle organic trunk knot/burl
        if (knotAt >= 0 && Math.abs(f - knotAt) < 0.08 && Math.abs(a - (knotRng ?? 1.2)) < 0.6) {
          r += radii[i] * 0.24 * Math.cos(((f - knotAt) / 0.08) * Math.PI * 0.5);
        }
        const nx = N.x * ca + B.x * sa;
        const ny = N.y * ca + B.y * sa;
        const nz = N.z * ca + B.z * sa;
        // Light moss tint near soil base; subtle shade on branch undersides
        let cr = 0.95, cg = 0.93, cb = 0.90;
        if (baseMoss && p.y < 1.8) {
          const m = Math.max(0, 1 - p.y / 1.8) * (0.45 + 0.35 * Math.sin(a * 3 + p.y * 2));
          cr = cr * (1 - m * 0.55) + 0.22 * m * 0.55;
          cg = cg * (1 - m * 0.55) + 0.36 * m * 0.55;
          cb = cb * (1 - m * 0.55) + 0.14 * m * 0.55;
        }
        const shade = 0.78 + 0.22 * (ny * 0.5 + 0.5);
        ring.push(pushVert(
          p.x + nx * r, p.y + ny * r, p.z + nz * r,
          nx, ny, nz,
          j / segs * Math.max(1, Math.round(radii[0] * 6)), lenSoFar * uvScale,
          cr * shade, cg * shade, cb * shade,
          p1, p2, lvl, flex, ph, f,
        ));
      }
      rings.push(ring);
    }

    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < segs; j++) {
        const a = rings[i][j], b = rings[i][j + 1], c = rings[i + 1][j], d = rings[i + 1][j + 1];
        idx.push(a, c, b, b, c, d);
      }
    }
  }

  // Curved alpha-cut leaf card attached directly to twig pivot, with rounded canopy normals
  function addLeafCard(THREE, hub, dir, size, roll, opts) {
    const { canopyCenter, p1, p2, ph, edgeWeight, tint } = opts;
    const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir, up).normalize();
    const norm = new THREE.Vector3().crossVectors(side, dir).normalize();
    // Apply roll around leaf card axis
    const q = new THREE.Quaternion().setFromAxisAngle(dir, roll);
    side.applyQuaternion(q); norm.applyQuaternion(q);

    // 3x3 gently arched card (curves naturally downward with slight cup)
    const grid = [];
    for (let iy = 0; iy < 3; iy++) {
      const v = iy / 2; // 0 = twig hub, 1 = outer tip
      const row = [];
      for (let ix = 0; ix < 3; ix++) {
        const u = ix / 2; // 0..1 across width
        const ax = (u - 0.5) * size;
        const az = v * size * 0.94;
        const droop = -v * v * size * 0.22;
        const cup = -Math.abs(u - 0.5) * size * 0.14;
        const px = hub.x + dir.x * az + side.x * ax + norm.x * (droop + cup);
        const py = hub.y + dir.y * az + side.y * ax + norm.y * (droop + cup);
        const pz = hub.z + dir.z * az + side.z * ax + norm.z * (droop + cup);

        // Rounded canopy normal (soft dome shading so leaf cards never look flat)
        const cn = new THREE.Vector3(px - canopyCenter.x, (py - canopyCenter.y) * 1.15 + 1.2, pz - canopyCenter.z).normalize();
        cn.lerp(norm, 0.14).normalize();

        // Brighter lush inner AO so canopies read full & vibrant in golden hour light
        const ao = 0.66 + 0.34 * Math.min(1, 0.35 + edgeWeight * 0.65 + v * 0.24);
        row.push(pushVert(
          px, py, pz, cn.x, cn.y, cn.z, u, v,
          tint.r * ao, tint.g * ao, tint.b * ao,
          p1, p2, 4, 0.65 + 0.35 * v, ph, 0.25 + 0.75 * Math.max(edgeWeight, v * 0.8),
        ));
      }
      grid.push(row);
    }
    for (let iy = 0; iy < 2; iy++) {
      for (let ix = 0; ix < 2; ix++) {
        const a = grid[iy][ix], b = grid[iy][ix + 1], c = grid[iy + 1][ix], d = grid[iy + 1][ix + 1];
        idx.push(a, b, c, b, d, c);
      }
    }
  }

  function finish(THREE) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("aPivot1", new THREE.Float32BufferAttribute(piv1, 3));
    g.setAttribute("aPivot2", new THREE.Float32BufferAttribute(piv2, 3));
    g.setAttribute("aMeta", new THREE.Float32BufferAttribute(meta, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  return { addTube, addLeafCard, finish, get triCount() { return idx.length / 3; } };
}

export function buildNeemTree(THREE, wind, variant = 0, lod = "high") {
  const rng = mulberry32(9127 + variant * 1337);
  const ZERO = new THREE.Vector3(0, 0, 0);
  const isMid = lod === "mid";

  const wood = makeBuilder();
  const leaves = makeBuilder();
  const leafSpots = []; // twig tip world anchors for falling leaves
  const crownSpots = [];

  const height = 10.2 + variant * 1.15 + (rng() - 0.5) * 1.2;
  const forkY = height * (0.34 + rng() * 0.06);
  const baseR = 0.42 + variant * 0.04 + rng() * 0.05;
  const leanX = (rng() - 0.5) * 0.65;
  const leanZ = (rng() - 0.5) * 0.65;

  // 1. Trunk: root flare, natural curve, taper, subtle knot
  const trunkPts = [];
  const trunkR = [];
  const tSegs = isMid ? 4 : 9;
  for (let i = 0; i <= tSegs; i++) {
    const f = i / tSegs;
    const y = -0.18 + (forkY + 0.35) * f;
    const bend = Math.sin(f * Math.PI * 0.9) * 0.38;
    trunkPts.push(new THREE.Vector3(leanX * f + bend * (rng() < 0.5 ? 1 : 0.7), y, leanZ * f));
    trunkR.push(baseR * (1 - 0.44 * Math.pow(f, 0.85)));
  }
  const canopyCenter = new THREE.Vector3(leanX, height * 0.64, leanZ);
  wood.addTube(THREE, trunkPts, trunkR, isMid ? 6 : 12, {
    p1: ZERO, p2: ZERO, lvl: 0, flexBase: 0, flexTip: 0.3, ph: 0.1 + variant,
    uvScale: 0.55, baseMoss: true, knotAt: 0.48 + rng() * 0.16, knotRng: rng() * Math.PI * 2,
  });

  // 2. Main branches (5-7 limbs, uneven azimuths & angles)
  const mainCount = isMid ? 4 : 6 + (variant % 2);
  const limbColor = new THREE.Color();

  for (let m = 0; m < mainCount; m++) {
    const ph = m * 1.73 + variant * 2.1 + rng() * 0.8;
    const startFrac = 0.68 + (m / mainCount) * 0.30;
    const idxF = Math.min(trunkPts.length - 1, Math.round(startFrac * (trunkPts.length - 1)));
    const p1 = trunkPts[idxF].clone();
    const az = (m / mainCount) * Math.PI * 2 + (rng() - 0.5) * 0.48;
    const elev = 0.46 + (m === 0 ? 0.52 : rng() * 0.48); // one steep central leader
    const mLen = (m === 0 ? height * 0.52 : height * (0.40 + rng() * 0.16));
    const mDir = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)).normalize();
    const mR0 = trunkR[idxF] * (m === 0 ? 0.72 : 0.48 + rng() * 0.16);

    const mPts = [];
    const mRad = [];
    const mSegs = isMid ? 3 : 6;
    const mSocket = mDir.clone().multiplyScalar(-trunkR[idxF] * 0.58);
    for (let i = 0; i <= mSegs; i++) {
      const f = i / mSegs;
      const arch = new THREE.Vector3(
        Math.cos(az) * mLen * f + Math.sin(f * Math.PI) * (rng() - 0.5) * 0.25,
        mDir.y * mLen * f + Math.sin(f * Math.PI) * 0.35 - f * f * 0.55, // natural upward arch then gentle droop
        Math.sin(az) * mLen * f + Math.sin(f * Math.PI) * (rng() - 0.5) * 0.25,
      );
      mPts.push(p1.clone().addScaledVector(mSocket, Math.max(0, 1 - f * 2.5)).add(arch));
      mRad.push(mR0 * (1 - 0.62 * f));
    }
    wood.addTube(THREE, mPts, mRad, isMid ? 4 : 7, {
      p1, p2: p1, lvl: 1, flexBase: 0.0, flexTip: 0.85, ph, uvScale: 0.75, collar: true,
    });

    // 3. Small branches (split 2-3 times per main limb with natural sky gaps)
    const subCount = isMid ? 2 : 3 + (rng() < 0.55 ? 1 : 0);
    for (let sb = 0; sb < subCount; sb++) {
      const sf = 0.36 + (sb / Math.max(1, subCount - 1)) * 0.58;
      const si = Math.min(mPts.length - 1, Math.round(sf * (mPts.length - 1)));
      const p2 = mPts[si].clone();
      const sAz = az + (sb % 2 ? 1 : -1) * (0.48 + rng() * 0.62) + (rng() - 0.5) * 0.3;
      const sEl = 0.18 + rng() * 0.55;
      const sLen = 1.9 + rng() * 1.4;
      const sR0 = mRad[si] * 0.68;
      const sPh = ph + sb * 1.37 + rng() * 0.6;

      const sPts = [];
      const sRad = [];
      const sSegs = isMid ? 2 : 4;
      const sDir = new THREE.Vector3(Math.cos(sAz) * Math.cos(sEl), Math.sin(sEl), Math.sin(sAz) * Math.cos(sEl)).normalize();
      const sSocket = sDir.clone().multiplyScalar(-mRad[si] * 0.62);
      for (let i = 0; i <= sSegs; i++) {
        const f = i / sSegs;
        sPts.push(p2.clone().addScaledVector(sSocket, Math.max(0, 1 - f * 2.5)).add(new THREE.Vector3(
          Math.cos(sAz) * Math.cos(sEl) * sLen * f,
          Math.sin(sEl) * sLen * f - f * f * 0.42,
          Math.sin(sAz) * Math.cos(sEl) * sLen * f,
        )));
        sRad.push(Math.max(0.025, sR0 * (1 - 0.68 * f)));
      }
      wood.addTube(THREE, sPts, sRad, isMid ? 4 : 5, {
        p1, p2, lvl: 2, flexBase: 0.0, flexTip: 1.0, ph: sPh, uvScale: 0.9, collar: true,
      });

      // 4. Twigs sprouting from each small branch -> carrying alpha-cut leaf cluster cards
      const twigCount = isMid ? 1 : 3 + (rng() < 0.6 ? 1 : 0);
      for (let tw = 0; tw < twigCount; tw++) {
        const tf = 0.42 + (tw / Math.max(1, twigCount - 1)) * 0.58;
        const ti = Math.min(sPts.length - 1, Math.round(tf * (sPts.length - 1)));
        const tStart = sPts[ti].clone();
        const tAz = sAz + (rng() - 0.5) * 1.6;
        const tEl = 0.08 + rng() * 0.62;
        const tLen = 0.85 + rng() * 0.55;
        const tEnd = tStart.clone().add(new THREE.Vector3(
          Math.cos(tAz) * Math.cos(tEl) * tLen,
          Math.sin(tEl) * tLen - 0.16,
          Math.sin(tAz) * Math.cos(tEl) * tLen,
        ));
        if (!isMid) {
          const tDir = tEnd.clone().sub(tStart).normalize();
          const tIn = tStart.clone().addScaledVector(tDir, -Math.max(0.02, sRad[ti] * 0.55));
          wood.addTube(THREE, [tIn, tEnd], [Math.max(0.018, sRad[ti] * 0.65), 0.01], 4, {
            p1, p2: tStart, lvl: 3, flexBase: 0.0, flexTip: 1.0, ph: sPh + tw * 0.9, uvScale: 1.1, collar: true,
          });
        }

        // 5. Lush leaf cluster cards attached along twig & end (full crown with natural sky peeks)
        const distOut = tEnd.distanceTo(canopyCenter);
        const edgeW = Math.max(0, Math.min(1, (distOut - 1.2) / 3.8));
        const cardsHere = isMid ? 4 : 5 + (rng() < 0.5 ? 1 : 0);
        for (let k = 0; k < cardsHere; k++) {
          const cAz = tAz + (k / cardsHere) * Math.PI * 2 + (rng() - 0.5) * 0.55;
          const cEl = -0.22 + rng() * 0.88;
          const cDir = new THREE.Vector3(Math.cos(cAz) * Math.cos(cEl), Math.sin(cEl), Math.sin(cAz) * Math.cos(cEl)).normalize();
          const cSize = (isMid ? 3.25 : 2.15) + rng() * 0.68 - edgeW * 0.16;
          const hue = 0.94 + rng() * 0.14;
          limbColor.setRGB(
            (0.95 + (rng() - 0.5) * 0.08) * hue,
            1.02 + (rng() - 0.5) * 0.08,
            0.88 + (rng() - 0.5) * 0.08,
          );
          leaves.addLeafCard(THREE, tEnd.clone().lerp(tStart, (k % 3) * 0.25), cDir, cSize, (rng() - 0.5) * 1.1, {
            canopyCenter, p1, p2: tEnd, ph: sPh + tw * 0.7 + k * 0.55, edgeWeight: edgeW, tint: limbColor,
          });
        }
        leafSpots.push(tEnd.clone());
        crownSpots.push({ p: tEnd.clone(), p1, ph: sPh + tw * 0.7 });
      }
    }
  }

  addCrownFill(THREE, leaves, crownSpots, rng, {
    count: isMid ? 20 : 40,
    cardSize: isMid ? 3.4 : 2.4,
    tintFn: (t, r) => t.setRGB(0.95 + (r() - 0.5) * 0.08, 1.02 + (r() - 0.5) * 0.08, 0.88 + (r() - 0.5) * 0.08),
  });

  const barkTex = getNeemBarkTextures(THREE);
  const leafTex = getNeemLeafTextures(THREE);

  const barkMat = patchTreeMaterial(THREE, new THREE.MeshStandardMaterial({
    map: barkTex.map,
    normalMap: barkTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: barkTex.roughnessMap,
    roughness: 0.96,
    metalness: 0.0,
    vertexColors: true,
  }), wind, "neem", { isLeaf: false });

  const barkDepthMat = patchTreeMaterial(THREE, new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  }), wind, "neem", { isLeaf: false, depth: true });

  const leafMat = patchTreeMaterial(THREE, new THREE.MeshStandardMaterial({
    map: leafTex.clusterMap,
    alphaTest: 0.24,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.0,
    vertexColors: true,
  }), wind, "neem", { isLeaf: true });

  const leafDepthMat = patchTreeMaterial(THREE, new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: leafTex.clusterMap,
    alphaTest: 0.24,
  }), wind, "neem", { isLeaf: true, depth: true });

  const woodGeo = wood.finish(THREE);
  const leafGeo = leaves.finish(THREE);

  const group = new THREE.Group();
  const woodMesh = new THREE.Mesh(woodGeo, barkMat);
  woodMesh.castShadow = true;
  woodMesh.receiveShadow = true;
  woodMesh.customDepthMaterial = barkDepthMat;

  const leafMesh = new THREE.Mesh(leafGeo, leafMat);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  leafMesh.customDepthMaterial = leafDepthMat;

  group.add(woodMesh, leafMesh);

  return {
    group,
    leafSpots,
    singleLeafTex: leafTex.singleMap,
    stats: {
      woodTris: Math.round(wood.triCount),
      leafTris: Math.round(leaves.triCount),
      height: +height.toFixed(1),
      branches: mainCount,
    },
    dispose() {
      woodGeo.dispose(); leafGeo.dispose();
      barkMat.dispose(); barkDepthMat.dispose();
      leafMat.dispose(); leafDepthMat.dispose();
    },
  };
}

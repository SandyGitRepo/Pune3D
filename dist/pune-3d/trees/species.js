// All 6 Pune tree species — 100% procedural bark, alpha-cut leaves, flowers & fronds.
// Zero external downloads. Reuses shared hierarchical Rodrigues wind shader (wind.js).
import { patchTreeMaterial } from "./wind.js?v=47.0";
import { buildNeemTree } from "./neem.js?v=47.0";
import { addCrownFill } from "./crown.js?v=47.0";

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// -------- Shared Procedural Bark Generator (color, normal, roughness) --------
const _barkCache = new Map();
function getBarkTextures(THREE, style) {
  if (_barkCache.has(style)) return _barkCache.get(style);
  const cfg = {
    banyan:   { r: [78, 70], g: [68, 60], b: [56, 48], furrows: 22, seed: 201, roughBase: 240, ring: false },
    peepal:   { r: [108, 62], g: [102, 58], b: [92, 52], furrows: 14, seed: 307, roughBase: 225, ring: false },
    raintree: { r: [62, 62], g: [52, 52], b: [44, 42], furrows: 30, seed: 409, roughBase: 248, ring: false },
    gulmohar: { r: [96, 56], g: [88, 52], b: [76, 44], furrows: 16, seed: 503, roughBase: 222, ring: false },
    palm:     { r: [92, 58], g: [78, 50], b: [60, 42], furrows: 12, seed: 613, roughBase: 244, ring: true },
    mango:    { r: [58, 56], g: [50, 50], b: [42, 40], furrows: 26, seed: 701, roughBase: 246, ring: false },
    tamarind: { r: [52, 58], g: [44, 50], b: [38, 42], furrows: 34, seed: 809, roughBase: 250, ring: false },
    palash:   { r: [88, 54], g: [80, 50], b: [70, 44], furrows: 18, seed: 907, roughBase: 236, ring: false },
    amaltas:  { r: [104, 58], g: [96, 54], b: [84, 46], furrows: 10, seed: 1009, roughBase: 220, ring: false },
    ashoka:   { r: [74, 52], g: [66, 48], b: [56, 42], furrows: 20, seed: 1103, roughBase: 238, ring: false },
  }[style];
  const W = 256, H = 256, rng = mulberry32(cfg.seed);
  const hData = new Float32Array(W * H);
  const bands = Array.from({ length: cfg.furrows }, (_, i) => ({
    x: (i / cfg.furrows) * W + (rng() - 0.5) * 7,
    w: 2.0 + rng() * 4.5, d: 0.4 + rng() * 0.6, warp: rng() * 6.28,
  }));
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      let h = 0.56 + 0.10 * Math.sin(u * Math.PI * 2 * 7 + Math.sin(v * Math.PI * 2 * 2));
      if (cfg.ring) {
        // Horizontal leaf-scar rings characteristic of coconut palms
        const ring = Math.sin(v * Math.PI * 2 * 18 + Math.sin(u * Math.PI * 2 * 3) * 0.45);
        h += ring > 0.55 ? 0.24 : ring < -0.55 ? -0.22 : ring * 0.08;
        h += 0.06 * Math.sin(u * Math.PI * 2 * 28);
      } else {
        for (const b of bands) {
          const wx = (b.x + Math.sin(v * Math.PI * 2 * 2 + b.warp) * 5 + W) % W;
          let dx = Math.abs(x - wx); if (dx > W / 2) dx = W - dx;
          if (dx < b.w) { const f = 1 - dx / b.w; h -= f * f * 0.36 * b.d; }
        }
        const cross = Math.sin(v * Math.PI * 2 * 16 + Math.sin(u * Math.PI * 2 * 9));
        if (cross > 0.90) h -= (cross - 0.90) * 1.6;
      }
      h += (rng() - 0.5) * 0.05;
      hData[y * W + x] = Math.max(0, Math.min(1, h));
    }
  }
  const cCv = document.createElement("canvas"); cCv.width = W; cCv.height = H;
  const cCtx = cCv.getContext("2d"); const cImg = cCtx.createImageData(W, H);
  const nCv = document.createElement("canvas"); nCv.width = W; nCv.height = H;
  const nCtx = nCv.getContext("2d"); const nImg = nCtx.createImageData(W, H);
  const rCv = document.createElement("canvas"); rCv.width = W; rCv.height = H;
  const rCtx = rCv.getContext("2d"); const rImg = rCtx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, h = hData[i];
    cImg.data[i * 4]     = Math.max(0, Math.min(255, cfg.r[0] + h * cfg.r[1] + (rng() - 0.5) * 8));
    cImg.data[i * 4 + 1] = Math.max(0, Math.min(255, cfg.g[0] + h * cfg.g[1] + (rng() - 0.5) * 7));
    cImg.data[i * 4 + 2] = Math.max(0, Math.min(255, cfg.b[0] + h * cfg.b[1] + (rng() - 0.5) * 6));
    cImg.data[i * 4 + 3] = 255;
    const hx = hData[y * W + ((x + 1) % W)] - hData[y * W + ((x + W - 1) % W)];
    const hy = hData[((y + 1) % H) * W + x] - hData[((y + H - 1) % H) * W + x];
    const sx = -hx * 4.0, sy = -hy * 4.0, sz = 1.0, len = Math.hypot(sx, sy, sz);
    nImg.data[i * 4]     = (sx / len * 0.5 + 0.5) * 255;
    nImg.data[i * 4 + 1] = (sy / len * 0.5 + 0.5) * 255;
    nImg.data[i * 4 + 2] = (sz / len * 0.5 + 0.5) * 255;
    nImg.data[i * 4 + 3] = 255;
    const rv = Math.max(150, Math.min(255, cfg.roughBase - h * 50));
    rImg.data[i * 4] = rImg.data[i * 4 + 1] = rImg.data[i * 4 + 2] = rv; rImg.data[i * 4 + 3] = 255;
  }
  cCtx.putImageData(cImg, 0, 0); nCtx.putImageData(nImg, 0, 0); rCtx.putImageData(rImg, 0, 0);
  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4; return t;
  };
  const out = { map: mk(cCv, true), normalMap: mk(nCv, false), roughnessMap: mk(rCv, false) };
  _barkCache.set(style, out); return out;
}

// -------- Species Alpha-Cut Foliage Textures --------
const _leafCache = new Map();

function drawHeartLeaf(ctx, len, wid, col0, col1, dry) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  // Broad heart base tapering to long Peepal drip-tip
  ctx.bezierCurveTo(wid * 1.1, len * 0.14, wid * 1.15, -len * 0.38, wid * 0.25, -len * 0.72);
  ctx.quadraticCurveTo(wid * 0.06, -len * 0.88, 0, -len * 1.08);
  ctx.quadraticCurveTo(-wid * 0.06, -len * 0.88, -wid * 0.25, -len * 0.72);
  ctx.bezierCurveTo(-wid * 1.15, -len * 0.38, -wid * 1.1, len * 0.14, 0, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, -len);
  g.addColorStop(0, dry ? "#a28d30" : col0);
  g.addColorStop(1, dry ? "#c9aa38" : col1);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = dry ? "rgba(215,190,100,0.65)" : "rgba(175,215,112,0.65)";
  ctx.lineWidth = Math.max(0.8, wid * 0.06);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len * 0.96); ctx.stroke();
  for (let i = 1; i <= 4; i++) {
    const y = -len * (i * 0.16), w = wid * (0.72 - i * 0.13);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y - len * 0.1); ctx.moveTo(0, y); ctx.lineTo(-w, y - len * 0.1); ctx.stroke();
  }
}

function drawOvalLeaf(ctx, len, wid, col0, col1, dry) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(wid * 0.95, -len * 0.2, wid * 0.98, -len * 0.75, 0, -len);
  ctx.bezierCurveTo(-wid * 0.98, -len * 0.75, -wid * 0.95, -len * 0.2, 0, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, -len);
  g.addColorStop(0, dry ? "#8c7f2a" : col0);
  g.addColorStop(1, dry ? "#b89c36" : col1);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = "rgba(155,195,105,0.52)"; ctx.lineWidth = Math.max(0.8, wid * 0.08);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len * 0.94); ctx.stroke();
}

function drawGulmoharBlossom(ctx, rng, cx, cy, size) {
  const petals = 5;
  for (let p = 0; p < petals; p++) {
    const a = (p / petals) * Math.PI * 2 + rng() * 0.35;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.36, -size * 0.55, 0, -size);
    ctx.quadraticCurveTo(-size * 0.36, -size * 0.55, 0, 0);
    ctx.fillStyle = p === 0 ? "#ffb63b" : rng() < 0.5 ? "#e63b1e" : "#ff5a22";
    ctx.fill();
    ctx.restore();
  }
}

function getLeafTexture(THREE, style) {
  if (_leafCache.has(style)) return _leafCache.get(style);
  const rng = mulberry32({ banyan: 811, peepal: 919, raintree: 1021, gulmohar: 1123, palm: 1229, mango: 1301, tamarind: 1409, palash: 1511, amaltas: 1613, ashoka: 1709 }[style]);

  if (style === "palm") {
    // Long pinnate Coconut Palm frond strip (alpha-cut feather leaflets)
    const W = 256, H = 512;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "#5c6b2f"; ctx.lineWidth = 10; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(W / 2, 16); ctx.stroke();
    const pairs = 28;
    for (let i = 0; i < pairs; i++) {
      const t = i / (pairs - 1);
      const y = H - 22 - t * (H - 42);
      const len = Math.sin(Math.pow(t, 0.65) * Math.PI) * 116 + 18;
      for (const s of [-1, 1]) {
        ctx.save(); ctx.translate(W / 2, y); ctx.rotate(s * (1.02 - t * 0.42));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(s * 3, -len * 0.5, 0, -len);
        ctx.quadraticCurveTo(-s * 5, -len * 0.5, 0, 0);
        const dry = t < 0.08 || rng() < 0.04;
        ctx.fillStyle = dry ? "#9c9436" : rng() < 0.5 ? "#3f6e27" : "#4e802e";
        ctx.fill();
        ctx.restore();
      }
    }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const out = { clusterMap: tx, singleMap: tx }; _leafCache.set(style, out); return out;
  }

  const S = 512;
  const cv = document.createElement("canvas"); cv.width = S; cv.height = S;
  const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, S, S);
  ctx.save(); ctx.translate(S * 0.5, S * 0.88);
  ctx.strokeStyle = "#4d3e2b"; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(0, -34); ctx.stroke();

  if (style === "banyan") {
    const n = 42;
    for (let i = 0; i < n; i++) {
      const a = -1.45 + (i / (n - 1)) * 2.9 + (rng() - 0.5) * 0.25;
      const dist = 25 + rng() * 225;
      ctx.save(); ctx.translate(Math.sin(a) * dist * 0.96, -Math.cos(a) * dist - 14); ctx.rotate(a + (rng() - 0.5) * 0.7);
      drawOvalLeaf(ctx, 108 + rng() * 38, 46 + rng() * 16, "#2c5b22", "#528a32", rng() < 0.04);
      ctx.restore();
    }
  } else if (style === "peepal") {
    const n = 36;
    for (let i = 0; i < n; i++) {
      const a = -1.4 + (i / (n - 1)) * 2.8 + (rng() - 0.5) * 0.25;
      const dist = 22 + rng() * 225;
      ctx.save(); ctx.translate(Math.sin(a) * dist * 0.96, -Math.cos(a) * dist - 18); ctx.rotate(a + (rng() - 0.5) * 0.65);
      drawHeartLeaf(ctx, 96 + rng() * 36, 48 + rng() * 16, "#3f7a28", "#7db83c", rng() < 0.06);
      ctx.restore();
    }
  } else if (style === "raintree" || style === "gulmohar") {
    const sprigs = 18;
    for (let sp = 0; sp < sprigs; sp++) {
      const a = -1.4 + (sp / (sprigs - 1)) * 2.8 + (rng() - 0.5) * 0.16;
      const len = 210 + rng() * 125;
      ctx.save(); ctx.rotate(a);
      ctx.strokeStyle = "#544c26"; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ctx.stroke();
      const pairs = style === "gulmohar" ? 12 : 8;
      for (let i = 1; i <= pairs; i++) {
        const y = -(i / (pairs + 0.5)) * len;
        const sz = (1.12 - Math.abs(i / pairs - 0.5) * 0.45) * (style === "gulmohar" ? 0.88 : 1.15);
        for (const s of [-1, 1]) {
          ctx.save(); ctx.translate(0, y); ctx.rotate(s * 1.1);
          drawOvalLeaf(ctx, 48 * sz, 17 * sz,
            style === "gulmohar" ? "#3f7a2a" : "#356c27",
            style === "gulmohar" ? "#6da638" : "#629a35",
            rng() < 0.04);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    if (style === "gulmohar") {
      // Rich red-orange Gulmohar blossom clusters crowning the feathery foliage
      for (let b = 0; b < 22; b++) {
        const bx = (rng() - 0.5) * 360, by = -90 - rng() * 280;
        drawGulmoharBlossom(ctx, rng, bx, by, 26 + rng() * 22);
      }
    }
  } else if (style === "mango") {
    // Long lance-shaped glossy leaves in whorls; some coppery-red young flush
    const n = 46;
    for (let i = 0; i < n; i++) {
      const a = -1.45 + (i / (n - 1)) * 2.9 + (rng() - 0.5) * 0.3;
      const dist = 20 + rng() * 230;
      const young = rng() < 0.12;
      ctx.save(); ctx.translate(Math.sin(a) * dist * 0.95, -Math.cos(a) * dist - 12); ctx.rotate(a + (rng() - 0.5) * 0.8);
      drawOvalLeaf(ctx, 130 + rng() * 40, 24 + rng() * 8, young ? "#7a3a22" : "#1f4a1c", young ? "#b0603a" : "#3d7a2a", rng() < 0.03);
      ctx.restore();
    }
  } else if (style === "tamarind" || style === "amaltas") {
    const tam = style === "tamarind";
    const sprigs = tam ? 22 : 14;
    for (let sp = 0; sp < sprigs; sp++) {
      const a = -1.45 + (sp / (sprigs - 1)) * 2.9 + (rng() - 0.5) * 0.18;
      const len = 200 + rng() * 130;
      ctx.save(); ctx.rotate(a);
      ctx.strokeStyle = "#4e4424"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ctx.stroke();
      const pairs = tam ? 15 : 5;
      for (let i = 1; i <= pairs; i++) {
        const y = -(i / (pairs + 0.5)) * len;
        for (const sd of [-1, 1]) {
          ctx.save(); ctx.translate(0, y); ctx.rotate(sd * (tam ? 1.25 : 0.95));
          if (tam) drawOvalLeaf(ctx, 30, 11, "#34642a", "#5e9238", rng() < 0.05);
          else drawOvalLeaf(ctx, 46 + rng() * 10, 19 + rng() * 4, "#3b7326", "#79ad3a", rng() < 0.05);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    if (!tam) {
      // Amaltas: long hanging bunches of bright yellow flowers (drawn from the card tip down)
      for (let c = 0; c < 11; c++) {
        const x = (rng() - 0.5) * 360, y = -200 - rng() * 190;
        const L = 150 + rng() * 110;
        for (let k = 0; k < 26; k++) {
          const f = k / 25, fx = x + Math.sin(f * 3 + c) * 6 + (rng() - 0.5) * 22 * (1 - f * 0.6), fy = y + f * L;
          ctx.fillStyle = rng() < 0.55 ? "#ffd61f" : "#f2b50a";
          ctx.beginPath(); ctx.arc(fx, fy, 13 - f * 6 + rng() * 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  } else if (style === "palash") {
    // Flame of the forest: big rounded trifoliate leaves + dense curved orange-red flowers
    for (let i = 0; i < 12; i++) {
      const a = -1.4 + (i / 11) * 2.8 + (rng() - 0.5) * 0.3;
      const dist = 60 + rng() * 170;
      ctx.save(); ctx.translate(Math.sin(a) * dist, -Math.cos(a) * dist); ctx.rotate(a);
      for (const r of [-0.8, 0, 0.8]) {
        ctx.save(); ctx.rotate(r); drawOvalLeaf(ctx, 70 + rng() * 16, 48 + rng() * 10, "#4b7a2c", "#86ae48", rng() < 0.1); ctx.restore();
      }
      ctx.restore();
    }
    for (let b = 0; b < 70; b++) {
      const bx = (rng() - 0.5) * 400, by = -40 - rng() * 330, sz = 18 + rng() * 14;
      ctx.save(); ctx.translate(bx, by); ctx.rotate((rng() - 0.5) * 1.6);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(sz * 0.9, -sz * 0.2, sz * 0.5, -sz * 1.2);
      ctx.quadraticCurveTo(sz * 0.2, -sz * 0.6, 0, 0);
      ctx.fillStyle = rng() < 0.6 ? "#ff5a14" : "#e8380c"; ctx.fill();
      ctx.fillStyle = "#3a2a1a"; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (style === "ashoka") {
    // False ashoka: long narrow drooping leaves with wavy edges, dark glossy green
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = -1.3 + (i / (n - 1)) * 2.6 + (rng() - 0.5) * 0.2;
      const dist = 15 + rng() * 200;
      ctx.save(); ctx.translate(Math.sin(a) * dist * 0.7, -Math.cos(a) * dist * 0.9 - 10); ctx.rotate(Math.PI - a * 0.6 + (rng() - 0.5) * 0.4);
      const len = 150 + rng() * 60, wid = 16 + rng() * 5;
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let k = 1; k <= 10; k++) { const t = k / 10; ctx.lineTo(Math.sin(t * Math.PI) * wid * (1 + 0.25 * Math.sin(k * 2.7)), -t * len); }
      for (let k = 9; k >= 0; k--) { const t = k / 10; ctx.lineTo(-Math.sin(t * Math.PI) * wid * (1 + 0.25 * Math.cos(k * 2.3)), -t * len); }
      ctx.closePath();
      ctx.fillStyle = rng() < 0.5 ? "#1f4d1e" : "#2f6a26"; ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  const clusterMap = new THREE.CanvasTexture(cv); clusterMap.colorSpace = THREE.SRGBColorSpace; clusterMap.anisotropy = 4;

  // Single leaf for falling leaves
  const sCv = document.createElement("canvas"); sCv.width = 64; sCv.height = 96;
  const sCtx = sCv.getContext("2d"); sCtx.save(); sCtx.translate(32, 84);
  if (style === "peepal") drawHeartLeaf(sCtx, 62, 26, "#3c6e26", "#74a938", false);
  else drawOvalLeaf(sCtx, 66, 22, "#356327", "#639234", false);
  sCtx.restore();
  const singleMap = new THREE.CanvasTexture(sCv); singleMap.colorSpace = THREE.SRGBColorSpace;

  const out = { clusterMap, singleMap }; _leafCache.set(style, out); return out;
}

// -------- Shared Geometry Builder (exact same wind attributes as Neem!) --------
function makeBuilder() {
  const pos = [], nrm = [], uv = [], col = [], piv1 = [], piv2 = [], meta = [], idx = [];
  const pushV = (x, y, z, nx, ny, nz, u, v, cr, cg, cb, p1, p2, lvl, flex, ph, lph) => {
    const id = pos.length / 3;
    pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push(u, v); col.push(cr, cg, cb);
    piv1.push(p1.x, p1.y, p1.z); piv2.push(p2.x, p2.y, p2.z); meta.push(lvl, flex, ph, lph);
    return id;
  };

  function addTube(THREE, pts, radii, segs, opts) {
    const { p1, p2, lvl, flexBase, flexTip, ph, uvScale = 0.65, baseMoss = false, collar = false, flareAmt = 0.35 } = opts;
    const rings = [], upRef = new THREE.Vector3(0, 1, 0);
    let prevT = new THREE.Vector3(0, 1, 0), prevN = new THREE.Vector3(1, 0, 0), lenSoFar = 0;
    for (let i = 0; i < pts.length; i++) {
      const f = i / Math.max(1, pts.length - 1), p = pts[i];
      if (i > 0) lenSoFar += p.distanceTo(pts[i - 1]);
      const T = new THREE.Vector3();
      if (i === 0) T.subVectors(pts[1], pts[0]).normalize();
      else if (i === pts.length - 1) T.subVectors(pts[i], pts[i - 1]).normalize();
      else T.subVectors(pts[i + 1], pts[i - 1]).normalize();
      let N = prevN.clone();
      if (i === 0) N.crossVectors(T, Math.abs(T.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : upRef).normalize();
      else N.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(prevT, T)).normalize();
      const B = new THREE.Vector3().crossVectors(T, N).normalize();
      prevT.copy(T); prevN.copy(N);
      const flex = flexBase + (flexTip - flexBase) * f, ring = [];
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        let r = radii[i];
        if (baseMoss && f < 0.24) {
          const fl = Math.pow(1 - f / 0.24, 1.85);
          r += fl * radii[0] * (flareAmt + 0.3 * (0.5 + 0.5 * Math.cos(a * 5 + ph * 2.7)));
        }
        if (collar && f < 0.22) {
          const cf = Math.pow(1 - f / 0.22, 1.7);
          r *= 1.0 + cf * 0.36;
        }
        const nx = N.x * ca + B.x * sa, ny = N.y * ca + B.y * sa, nz = N.z * ca + B.z * sa;
        let cr = 0.95, cg = 0.93, cb = 0.90;
        if (baseMoss && p.y < 1.8) {
          const m = Math.max(0, 1 - p.y / 1.8) * 0.42;
          cr = cr * (1 - m) + 0.24 * m; cg = cg * (1 - m) + 0.38 * m; cb = cb * (1 - m) + 0.16 * m;
        }
        const sh = 0.78 + 0.22 * (ny * 0.5 + 0.5);
        ring.push(pushV(p.x + nx * r, p.y + ny * r, p.z + nz * r, nx, ny, nz,
          (j / segs) * Math.max(1, Math.round(radii[0] * 5)), lenSoFar * uvScale,
          cr * sh, cg * sh, cb * sh, p1, p2, lvl, flex, ph, f));
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < segs; j++) {
      const a = rings[i][j], b = rings[i][j + 1], c = rings[i + 1][j], d = rings[i + 1][j + 1];
      idx.push(a, c, b, b, c, d);
    }
  }

  function addLeafCard(THREE, hub, dir, size, roll, opts) {
    const { canopyCenter, p1, p2, ph, edgeWeight, tint, aspect = 0.94, droopAmt = 0.22 } = opts;
    const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir, up).normalize();
    const norm = new THREE.Vector3().crossVectors(side, dir).normalize();
    const q = new THREE.Quaternion().setFromAxisAngle(dir, roll);
    side.applyQuaternion(q); norm.applyQuaternion(q);
    const grid = [];
    for (let iy = 0; iy < 3; iy++) {
      const v = iy / 2, row = [];
      for (let ix = 0; ix < 3; ix++) {
        const u = ix / 2, ax = (u - 0.5) * size, az = v * size * aspect;
        const dr = -v * v * size * droopAmt - Math.abs(u - 0.5) * size * 0.12;
        const px = hub.x + dir.x * az + side.x * ax + norm.x * dr;
        const py = hub.y + dir.y * az + side.y * ax + norm.y * dr;
        const pz = hub.z + dir.z * az + side.z * ax + norm.z * dr;
        const cn = new THREE.Vector3(px - canopyCenter.x, (py - canopyCenter.y) * 1.15 + 1.2, pz - canopyCenter.z).normalize();
        cn.lerp(norm, 0.14).normalize();
        const ao = 0.66 + 0.34 * Math.min(1, 0.35 + edgeWeight * 0.65 + v * 0.24);
        row.push(pushV(px, py, pz, cn.x, cn.y, cn.z, u, v,
          tint.r * ao, tint.g * ao, tint.b * ao, p1, p2, 4, 0.6 + 0.4 * v, ph, 0.25 + 0.75 * Math.max(edgeWeight, v * 0.8)));
      }
      grid.push(row);
    }
    for (let iy = 0; iy < 2; iy++) for (let ix = 0; ix < 2; ix++) {
      const a = grid[iy][ix], b = grid[iy][ix + 1], c = grid[iy + 1][ix], d = grid[iy + 1][ix + 1];
      idx.push(a, b, c, b, d, c);
    }
  }

  function addPalmFrond(THREE, crown, az, elev, len, wid, ph) {
    const segs = 8, grid = [];
    const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const reach = len * f;
      const arch = Math.sin(elev) * reach - f * f * len * 0.56;
      const cx = crown.x + dir.x * Math.cos(elev) * reach;
      const cy = crown.y + arch;
      const cz = crown.z + dir.z * Math.cos(elev) * reach;
      const row = [];
      for (const [u, s] of [[0, -0.5], [0.5, 0], [1, 0.5]]) {
        const drop = u === 1 ? 0 : -wid * 0.14; // natural V-fold down midrib
        const px = cx + side.x * s * wid, py = cy + drop, pz = cz + side.z * s * wid;
        const n = new THREE.Vector3(side.x * s * 0.35, 1, side.z * s * 0.35).normalize();
        const ao = 0.6 + 0.4 * f;
        // f = 0 at crownshaft (locked!) -> 1 at drooping tip; palm shader bends progressively by f*f
        row.push(pushV(px, py, pz, n.x, n.y, n.z, u, 1 - f,
          ao, ao * 1.02, ao * 0.9, crown, crown, 4, f, ph, f));
      }
      grid.push(row);
    }
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < 2; j++) {
        const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j], d = grid[i + 1][j + 1];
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
    g.setIndex(idx); g.computeBoundingSphere(); return g;
  }

  return { addTube, addLeafCard, addPalmFrond, finish, get triCount() { return idx.length / 3; } };
}

function makeMaterials(THREE, wind, speciesKey, barkTex, leafTex) {
  const barkMat = patchTreeMaterial(THREE, new THREE.MeshStandardMaterial({
    map: barkTex.map, normalMap: barkTex.normalMap, normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: barkTex.roughnessMap, roughness: 0.95, vertexColors: true,
  }), wind, speciesKey, { isLeaf: false });
  const barkDepthMat = patchTreeMaterial(THREE, new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  }), wind, speciesKey, { isLeaf: false, depth: true });
  const leafMat = patchTreeMaterial(THREE, new THREE.MeshStandardMaterial({
    map: leafTex.clusterMap, alphaTest: 0.24, side: THREE.DoubleSide,
    roughness: 0.68, vertexColors: true,
  }), wind, speciesKey, { isLeaf: true });
  const leafDepthMat = patchTreeMaterial(THREE, new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, map: leafTex.clusterMap, alphaTest: 0.24,
  }), wind, speciesKey, { isLeaf: true, depth: true });
  return { barkMat, barkDepthMat, leafMat, leafDepthMat };
}

// Generic broadleaf builder parametrized for Banyan, Peepal, Rain tree, Gulmohar
const BROADLEAF_CFG = {
  banyan:   { height: 13.0, fork: 0.25, baseR: 0.95, flare: 0.72, limbs: 7, mLen: 0.72, elev: [0.22, 0.56], droop: 0.9, cards: 6, cardSize: 3.35, subs: 3, twigs: 3, aerialRoots: true, seed: 1111 },
  peepal:   { height: 12.2, fork: 0.32, baseR: 0.56, flare: 0.52, limbs: 6, mLen: 0.58, elev: [0.44, 0.84], droop: 0.45, cards: 6, cardSize: 2.85, subs: 3, twigs: 3, aerialRoots: false, seed: 2221 },
  raintree: { height: 12.6, fork: 0.30, baseR: 0.66, flare: 0.58, limbs: 7, mLen: 0.80, elev: [0.28, 0.54], droop: 0.85, cards: 6, cardSize: 3.35, subs: 3, twigs: 3, aerialRoots: false, seed: 3331 },
  mango:    { height: 11.0, fork: 0.28, baseR: 0.62, flare: 0.55, limbs: 7, mLen: 0.55, elev: [0.50, 0.90], droop: 0.55, cards: 6, cardSize: 2.9, subs: 3, twigs: 3, aerialRoots: false, seed: 5551, dome: 0.55 },
  tamarind: { height: 13.0, fork: 0.30, baseR: 0.78, flare: 0.62, limbs: 7, mLen: 0.62, elev: [0.40, 0.80], droop: 0.7, cards: 6, cardSize: 3.2, subs: 3, twigs: 3, aerialRoots: false, seed: 6661, dome: 0.45 },
  palash:   { height: 8.2, fork: 0.34, baseR: 0.36, flare: 0.40, limbs: 5, mLen: 0.70, elev: [0.30, 0.75], droop: 0.35, cards: 5, cardSize: 2.6, subs: 3, twigs: 2, aerialRoots: false, seed: 7771, crooked: 0.9, dome: 0.2 },
  amaltas:  { height: 9.0, fork: 0.38, baseR: 0.34, flare: 0.40, limbs: 5, mLen: 0.62, elev: [0.50, 0.95], droop: 0.40, cards: 5, cardSize: 2.7, subs: 3, twigs: 3, aerialRoots: false, seed: 8881, dome: 0.3 },
  ashoka:   { height: 13.5, fork: 0.9, baseR: 0.30, flare: 0.30, limbs: 14, mLen: 0.16, elev: [-0.35, 0.05], droop: 0.5, cards: 8, cardSize: 2.7, subs: 2, twigs: 3, aerialRoots: false, seed: 9991, columnar: true },
  gulmohar: { height: 9.6,  fork: 0.31, baseR: 0.42, flare: 0.45, limbs: 6, mLen: 0.76, elev: [0.24, 0.48], droop: 0.65, cards: 6, cardSize: 3.05, subs: 3, twigs: 3, aerialRoots: false, seed: 4441 },
};

function buildBroadleaf(THREE, wind, speciesKey, variant = 0, lod = "high") {
  const c = BROADLEAF_CFG[speciesKey];
  const rng = mulberry32(c.seed + variant * 1301);
  const ZERO = new THREE.Vector3(0, 0, 0);
  const wood = makeBuilder(), leaves = makeBuilder();
  const leafSpots = [];
  const crownSpots = [];

  const isMid = lod === "mid";
  const height = c.height + (variant - 1) * 0.9 + (rng() - 0.5) * 0.9;
  const forkY = height * (c.fork + rng() * 0.05);
  const baseR = c.baseR * (0.94 + variant * 0.06);
  const leanX = (rng() - 0.5) * 0.7, leanZ = (rng() - 0.5) * 0.7;

  const trunkPts = [], trunkR = [];
  const tSegs = isMid ? 4 : 8;
  for (let i = 0; i <= tSegs; i++) {
    const f = i / tSegs;
    const crook = c.crooked ? Math.sin(f * Math.PI * 2.2 + variant) * c.crooked * f : 0;
    trunkPts.push(new THREE.Vector3(leanX * f + Math.sin(f * Math.PI) * 0.25 + crook, -0.2 + (forkY + 0.4) * f, leanZ * f + crook * 0.6));
    trunkR.push(baseR * (1 - (c.columnar ? 0.7 : 0.4) * Math.pow(f, 0.85)));
  }
  const canopyCenter = new THREE.Vector3(leanX, height * 0.64, leanZ);
  wood.addTube(THREE, trunkPts, trunkR, isMid ? 6 : 11, {
    p1: ZERO, p2: ZERO, lvl: 0, flexBase: 0, flexTip: 0.28, ph: variant + 0.3, baseMoss: true, flareAmt: c.flare,
  });

  const mainCount = isMid ? Math.max(4, c.limbs - 2) : c.limbs + (variant % 2);
  const tint = new THREE.Color();

  for (let m = 0; m < mainCount; m++) {
    const ph = m * 1.9 + variant * 2.2 + rng();
    const idxF = Math.min(trunkPts.length - 1, Math.round(((c.columnar ? 0.22 + (m / mainCount) * 0.78 : 0.68 + (m / mainCount) * 0.3)) * (trunkPts.length - 1)));
    const p1 = trunkPts[idxF].clone();
    const az = (m / mainCount) * Math.PI * 2 + (rng() - 0.5) * 0.42;
    const el = c.elev[0] + rng() * (c.elev[1] - c.elev[0]);
    const mLen = height * c.mLen * (0.85 + rng() * 0.25) * (c.columnar ? 1.5 - (m / mainCount) * 1.0 : 1);
    const mR0 = trunkR[idxF] * (0.48 + rng() * 0.14);

    const mPts = [], mRad = [];
    const mSegs = isMid ? 3 : 5;
    const mDir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
    const mSocket = mDir.clone().multiplyScalar(-trunkR[idxF] * 0.58);
    for (let i = 0; i <= mSegs; i++) {
      const f = i / mSegs;
      mPts.push(p1.clone().addScaledVector(mSocket, Math.max(0, 1 - f * 2.5)).add(new THREE.Vector3(
        Math.cos(az) * Math.cos(el) * mLen * f,
        Math.sin(el) * mLen * f + Math.sin(f * Math.PI) * 0.35 - f * f * c.droop,
        Math.sin(az) * Math.cos(el) * mLen * f,
      )));
      mRad.push(Math.max(0.06, mR0 * (1 - 0.62 * f)));
    }
    wood.addTube(THREE, mPts, mRad, isMid ? 4 : 6, { p1, p2: p1, lvl: 1, flexBase: 0.0, flexTip: 0.85, ph, collar: true });

    // Banyan signature: hanging aerial prop roots anchoring wide limbs to the soil!
    if (c.aerialRoots && !isMid) {
      const roots = 2 + (rng() < 0.6 ? 1 : 0);
      for (let rt = 0; rt < roots; rt++) {
        const ri = 1 + Math.floor(rng() * (mPts.length - 2));
        const rp = mPts[ri];
        if (rp.y < 1.8) continue;
        const rPts = [
          rp.clone(),
          new THREE.Vector3(rp.x + (rng() - 0.5) * 0.4, rp.y * 0.52, rp.z + (rng() - 0.5) * 0.4),
          new THREE.Vector3(rp.x + (rng() - 0.5) * 0.55, -0.1, rp.z + (rng() - 0.5) * 0.55),
        ];
        const rr = 0.055 + rng() * 0.065;
        wood.addTube(THREE, rPts, [rr, rr * 0.85, rr * 1.15], 5, {
          p1, p2: rp, lvl: 0, flexBase: 0, flexTip: 0.08, ph: ph + rt,
        });
      }
    }

    const subCount = isMid ? 2 : c.subs;
    for (let sb = 0; sb < subCount; sb++) {
      const si = Math.min(mPts.length - 1, Math.round((0.35 + (sb / Math.max(1, subCount - 1)) * 0.6) * (mPts.length - 1)));
      const p2 = mPts[si].clone();
      const sAz = az + (sb % 2 ? 1 : -1) * (0.45 + rng() * 0.55);
      const sEl = 0.15 + rng() * 0.52;
      const sLen = c.columnar ? 0.9 + rng() * 0.6 : 2.0 + rng() * 1.5;
      const sEnd = p2.clone().add(new THREE.Vector3(
        Math.cos(sAz) * Math.cos(sEl) * sLen, Math.sin(sEl) * sLen - 0.35, Math.sin(sAz) * Math.cos(sEl) * sLen,
      ));
      const sMid = p2.clone().lerp(sEnd, 0.5).add(new THREE.Vector3(0, 0.25, 0));
      const sDir = sEnd.clone().sub(p2).normalize();
      const sIn = p2.clone().addScaledVector(sDir, -Math.max(0.03, mRad[si] * 0.6));
      wood.addTube(THREE, [sIn, sMid, sEnd], [Math.max(0.04, mRad[si] * 0.68), Math.max(0.03, mRad[si] * 0.45), 0.025], isMid ? 4 : 5, {
        p1, p2, lvl: 2, flexBase: 0.0, flexTip: 1.0, ph: ph + sb * 1.2, collar: true,
      });

      const twigCount = isMid ? 1 : c.twigs;
      for (let tw = 0; tw < twigCount; tw++) {
        const tStart = sMid.clone().lerp(sEnd, 0.35 + 0.65 * (tw / Math.max(1, twigCount - 1)));
        const tAz = sAz + (rng() - 0.5) * 1.5;
        const tEnd = tStart.clone().add(new THREE.Vector3(Math.cos(tAz) * 0.95, 0.18 + rng() * 0.45, Math.sin(tAz) * 0.95));
        if (!isMid) {
          const tDir = tEnd.clone().sub(tStart).normalize();
          const tIn = tStart.clone().addScaledVector(tDir, -0.04);
          wood.addTube(THREE, [tIn, tEnd], [0.022, 0.01], 4, { p1, p2: tStart, lvl: 3, flexBase: 0.0, flexTip: 1.0, ph: ph + tw, collar: true });
        }
        const edgeW = Math.max(0, Math.min(1, (tEnd.distanceTo(canopyCenter) - 1.5) / 4.5));
        const cardsHere = isMid ? 4 : c.cards;
        for (let k = 0; k < cardsHere; k++) {
          const ca = tAz + (k / cardsHere) * Math.PI * 2 + (rng() - 0.5) * 0.55;
          const ce = -0.22 + rng() * 0.82;
          const cDir = new THREE.Vector3(Math.cos(ca) * Math.cos(ce), Math.sin(ce), Math.sin(ca) * Math.cos(ce)).normalize();
          const sz = c.cardSize * (isMid ? 1.55 : 1.0) * (0.88 + rng() * 0.28);
          tint.setRGB(0.94 + rng() * 0.12, 0.98 + rng() * 0.10, 0.88 + rng() * 0.10);
          leaves.addLeafCard(THREE, tEnd.clone().lerp(tStart, (k % 3) * 0.25), cDir, sz, (rng() - 0.5) * 1.0, {
            canopyCenter, p1, p2: tEnd, ph: ph + tw * 0.7 + k * 0.5, edgeWeight: edgeW, tint,
          });
        }
        leafSpots.push(tEnd.clone());
        crownSpots.push({ p: tEnd.clone(), p1, ph: ph + tw * 0.7 });
      }
    }
  }

  addCrownFill(THREE, leaves, crownSpots, rng, {
    count: (isMid ? 22 : 44) + (c.columnar ? (isMid ? 36 : 80) : 0),
    cardSize: c.cardSize * (isMid ? 1.45 : 1.0),
    domeBias: c.columnar ? 1.0 : c.dome != null ? c.dome : speciesKey === "raintree" || speciesKey === "banyan" ? 0.15 : 0.35,
    shell: speciesKey === "raintree" ? 0.82 : 0.72,
    tintFn: (t, r) => t.setRGB(0.94 + r() * 0.12, 0.98 + r() * 0.10, 0.88 + r() * 0.10),
  });

  const woodGeo = wood.finish(THREE), leafGeo = leaves.finish(THREE);
  const barkTex = getBarkTextures(THREE, speciesKey), leafTex = getLeafTexture(THREE, speciesKey);
  const mats = makeMaterials(THREE, wind, speciesKey, barkTex, leafTex);

  const group = new THREE.Group();
  const wm = new THREE.Mesh(woodGeo, mats.barkMat); wm.castShadow = true; wm.receiveShadow = true; wm.customDepthMaterial = mats.barkDepthMat;
  const lm = new THREE.Mesh(leafGeo, mats.leafMat); lm.castShadow = true; lm.receiveShadow = true; lm.customDepthMaterial = mats.leafDepthMat;
  group.add(wm, lm);
  return {
    group, woodGeo, leafGeo, mats, leafSpots, singleLeafTex: leafTex.singleMap,
    stats: { woodTris: Math.round(wood.triCount), leafTris: Math.round(leaves.triCount), height: +height.toFixed(1), branches: mainCount },
    dispose() { woodGeo.dispose(); leafGeo.dispose(); Object.values(mats).forEach((m) => m.dispose()); },
  };
}

function buildCoconutPalm(THREE, wind, variant = 0, lod = "high") {
  const rng = mulberry32(5557 + variant * 991);
  const ZERO = new THREE.Vector3(0, 0, 0);
  const wood = makeBuilder(), leaves = makeBuilder();
  const isMid = lod === "mid";
  const height = 11.5 + variant * 1.6 + (rng() - 0.5) * 1.4;
  const curveDir = rng() * Math.PI * 2;
  const lean = 1.6 + rng() * 1.1;

  const trunkPts = [], trunkR = [];
  const segs = isMid ? 6 : 12;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const sweep = Math.sin(f * Math.PI * 0.78) * lean;
    trunkPts.push(new THREE.Vector3(Math.cos(curveDir) * sweep, -0.2 + height * f, Math.sin(curveDir) * sweep));
    trunkR.push(0.32 * (1 - 0.48 * f) + (f < 0.12 ? (1 - f / 0.12) * 0.14 : 0));
  }
  const crown = trunkPts[trunkPts.length - 1].clone();
  wood.addTube(THREE, trunkPts, trunkR, isMid ? 6 : 10, {
    p1: ZERO, p2: ZERO, lvl: 0, flexBase: 0, flexTip: 1.0, ph: variant + 0.5, uvScale: 0.45, baseMoss: false,
  });

  // Small coconuts clustered right beneath fronds
  if (!isMid) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rng() * 0.5;
      const cp = crown.clone().add(new THREE.Vector3(Math.cos(a) * 0.24, -0.28 - rng() * 0.12, Math.sin(a) * 0.24));
      wood.addTube(THREE, [cp.clone().add(new THREE.Vector3(0, -0.14, 0)), cp.clone().add(new THREE.Vector3(0, 0.14, 0))], [0.11, 0.09], 5, {
        p1: crown, p2: crown, lvl: 1, flexBase: 0.1, flexTip: 0.1, ph: k,
      });
    }
  }

  const fronds = isMid ? 9 : 15;
  for (let i = 0; i < fronds; i++) {
    const ring = i < 6 ? 0 : 1;
    const az = (i / fronds) * Math.PI * 2 + (rng() - 0.5) * 0.28;
    const el = ring === 0 ? 0.58 + rng() * 0.28 : 0.12 + rng() * 0.34;
    const len = 3.6 + rng() * 1.1;
    leaves.addPalmFrond(THREE, crown, az, el, len, 1.72 + rng() * 0.30, i * 1.17 + variant);
  }

  const woodGeo = wood.finish(THREE), leafGeo = leaves.finish(THREE);
  const barkTex = getBarkTextures(THREE, "palm"), leafTex = getLeafTexture(THREE, "palm");
  const mats = makeMaterials(THREE, wind, "palm", barkTex, leafTex);
  const group = new THREE.Group();
  const wm = new THREE.Mesh(woodGeo, mats.barkMat); wm.castShadow = true; wm.receiveShadow = true; wm.customDepthMaterial = mats.barkDepthMat;
  const lm = new THREE.Mesh(leafGeo, mats.leafMat); lm.castShadow = true; lm.receiveShadow = true; lm.customDepthMaterial = mats.leafDepthMat;
  group.add(wm, lm);
  return {
    group, woodGeo, leafGeo, mats, leafSpots: [crown], singleLeafTex: leafTex.singleMap,
    stats: { woodTris: Math.round(wood.triCount), leafTris: Math.round(leaves.triCount), height: +height.toFixed(1), branches: fronds },
    dispose() { woodGeo.dispose(); leafGeo.dispose(); Object.values(mats).forEach((m) => m.dispose()); },
  };
}

export const SPECIES_LIST = [
  { key: "neem",     label: "Neem (लिंब)" },
  { key: "peepal",   label: "Peepal (पिंपळ)" },
  { key: "banyan",   label: "Banyan (वड)" },
  { key: "raintree", label: "Rain Tree (पर्जन्यवृक्ष)" },
  { key: "gulmohar", label: "Gulmohar (गुलमोहर)" },
  { key: "palm",     label: "Coconut Palm (नारळ)" },
  { key: "mango",    label: "Mango (आंबा)" },
  { key: "tamarind", label: "Tamarind (चिंच)" },
  { key: "palash",   label: "Palash (पळस)" },
  { key: "amaltas",  label: "Amaltas (बहावा)" },
  { key: "ashoka",   label: "Ashoka (अशोक)" },
];

export function buildTreeBySpecies(THREE, wind, speciesKey, variant = 0, lod = "high") {
  if (speciesKey === "neem") return buildNeemTree(THREE, wind, variant, lod);
  if (speciesKey === "palm") return buildCoconutPalm(THREE, wind, variant, lod);
  return buildBroadleaf(THREE, wind, speciesKey, variant, lod);
}

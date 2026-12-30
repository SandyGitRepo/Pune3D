// Pune 3D Periphery & Streetscape Detail Engine
// GPU-instanced, zero-overlap outer infill buildings & district-authentic street furniture.
// Draw-call budget: <= 12 InstancedMeshes total across the entire periphery (11 in daylight).

import { getDistrictProfile } from "./profiles.js?v=46.0";

const ZERO_STATS = {
  buildings: 0,
  lamps: 0,
  benches: 0,
  gazebos: 0,
  stalls: 0,
  umbrellas: 0,
  shelters: 0,
  beds: 0,
  drawCalls: 0,
};

const FALLBACK_PROFILE = {
  label: "Old City",
  arch: "wada",
  palette: [0xd9c2a6, 0xcab092, 0xe2cfb6, 0xbfa382, 0xd4b698],
  roofColor: 0x9b4d36,
  windowGlow: 0xffc66e,
  heightRange: [7, 13],
  footprint: [9, 17, 8, 15],
  glassRatio: 0.14,
  props: {
    stalls: 18,
    umbrellas: 14,
    benches: 18,
    gazebos: 2,
    lamps: 42,
    shelters: 4,
    beds: 22,
    density: 1.0,
  },
};

const CANOPY_COLORS = [
  0xcf4d28, // terracotta
  0xe38c1e, // saffron
  0xa82a3b, // crimson
  0x1f7f7d, // peacock teal
  0x2c5a8a, // indigo blue
  0xd9a226, // marigold
  0xb5445f, // bougainvillea
];

const FLOWER_COLORS = [
  0xff9f1a, // marigold orange
  0xd62472, // bougainvillea magenta
  0xe03a4c, // rose crimson
  0xffcf33, // yellow hibiscus
  0xf26419, // flame orange
  0xc77dff, // lavender shrub
];

const SHRUB_COLORS = [0x2f5e2c, 0x386e33, 0x285227, 0x427a37];
const LAMP_POLE_COLOR = 0x252830;
const BASALT_COLOR = 0x4a4d54;
const TEAK_COLORS = [0x7d4e29, 0x8f5b32, 0x6f4321];
const STEEL_COLOR = 0x3b424c;
const SANDSTONE_COLORS = [0xd8c8ae, 0xcebda2, 0xe1d3bc];

// Fast deterministic PRNG (Mulberry32)
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str) {
  let h = 2166136261;
  const s = String(str || "oldcity");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function propCount(val, fallback) {
  if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, Math.round(val));
  if (val === true) return fallback;
  if (val === false) return 0;
  return fallback;
}

function resolveProfile(place) {
  try {
    const p = typeof getDistrictProfile === "function" ? getDistrictProfile(place) : null;
    if (p && typeof p === "object") return p;
  } catch (_) {
    // Graceful fallback if profile lookup throws
  }
  return FALLBACK_PROFILE;
}

function polyBounds(poly) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < poly.length; i += 2) {
    const x = poly[i], z = poly[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { poly, minX, minZ, maxX, maxZ };
}

function polyArea(poly) {
  const n = poly.length >> 1;
  if (n < 3) return 0;
  let a = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    a += poly[i * 2] * poly[j * 2 + 1] - poly[j * 2] * poly[i * 2 + 1];
  }
  return Math.abs(a) * 0.5;
}

function inPoly(x, z, poly) {
  if (!poly || poly.length < 6) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], zi = poly[i + 1];
    const xj = poly[j], zj = poly[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distSqToSeg(px, pz, ax, az, bx, bz) {
  const lx = bx - ax;
  const lz = bz - az;
  const denom = lx * lx + lz * lz;
  const t = denom > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * lx + (pz - az) * lz) / denom)) : 0;
  const dx = px - (ax + lx * t);
  const dz = pz - (az + lz * t);
  return dx * dx + dz * dz;
}

function distSqToPolyEdges(px, pz, poly) {
  let best = Infinity;
  const n = poly.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const d2 = distSqToSeg(px, pz, poly[i], poly[i + 1], poly[j], poly[j + 1]);
    if (d2 < best) best = d2;
  }
  return best;
}

// Segment-segment intersection test (2D)
function orient(ax, az, bx, bz, cx, cz) {
  return (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
}

function segsIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const o1 = orient(ax, az, bx, bz, cx, cz);
  const o2 = orient(ax, az, bx, bz, dx, dz);
  const o3 = orient(cx, cz, dx, dz, ax, az);
  const o4 = orient(cx, cz, dx, dz, bx, bz);
  if (o1 === 0 && o2 === 0 && o3 === 0 && o4 === 0) return false;
  return ((o1 > 0) !== (o2 > 0)) && ((o3 > 0) !== (o4 > 0));
}

// Exact minimum distance squared between segment AB and oriented rectangle (cx, cz, hw, hd, cos, sin)
function segToOBBDistSq(ax, az, bx, bz, cx, cz, hw, hd, cos, sin) {
  // Transform segment into OBB local space
  const dax = ax - cx, daz = az - cz;
  const dbx = bx - cx, dbz = bz - cz;
  const lax = dax * cos + daz * sin;
  const laz = -dax * sin + daz * cos;
  const lbx = dbx * cos + dbz * sin;
  const lbz = -dbx * sin + dbz * cos;

  // Endpoint inside box?
  if (Math.abs(lax) <= hw && Math.abs(laz) <= hd) return 0;
  if (Math.abs(lbx) <= hw && Math.abs(lbz) <= hd) return 0;

  // Segment crosses any box edge?
  const x0 = -hw, x1 = hw, z0 = -hd, z1 = hd;
  if (
    segsIntersect(lax, laz, lbx, lbz, x0, z0, x1, z0) ||
    segsIntersect(lax, laz, lbx, lbz, x1, z0, x1, z1) ||
    segsIntersect(lax, laz, lbx, lbz, x1, z1, x0, z1) ||
    segsIntersect(lax, laz, lbx, lbz, x0, z1, x0, z0)
  ) {
    return 0;
  }

  // Min distance from segment endpoints to box, and box corners to segment
  const dxA = Math.max(Math.abs(lax) - hw, 0), dzA = Math.max(Math.abs(laz) - hd, 0);
  const dxB = Math.max(Math.abs(lbx) - hw, 0), dzB = Math.max(Math.abs(lbz) - hd, 0);
  let best = Math.min(dxA * dxA + dzA * dzA, dxB * dxB + dzB * dzB);

  const d0 = distSqToSeg(x0, z0, lax, laz, lbx, lbz);
  const d1 = distSqToSeg(x1, z0, lax, laz, lbx, lbz);
  const d2 = distSqToSeg(x1, z1, lax, laz, lbx, lbz);
  const d3 = distSqToSeg(x0, z1, lax, laz, lbx, lbz);
  if (d0 < best) best = d0;
  if (d1 < best) best = d1;
  if (d2 < best) best = d2;
  if (d3 < best) best = d3;
  return best;
}

function pointInOBB(px, pz, cx, cz, hw, hd, cos, sin) {
  const dx = px - cx, dz = pz - cz;
  const lx = dx * cos + dz * sin;
  const lz = -dx * sin + dz * cos;
  return Math.abs(lx) <= hw && Math.abs(lz) <= hd;
}

function createSpatialGrid(cellSize) {
  const cells = new Map();
  const big = [];
  const inv = 1 / cellSize;

  function key(cx, cz) {
    return ((cx + 32768) << 16) | ((cz + 32768) & 0xffff);
  }

  function insert(item, minX, minZ, maxX, maxZ) {
    const cx0 = Math.floor(minX * inv);
    const cx1 = Math.floor(maxX * inv);
    const cz0 = Math.floor(minZ * inv);
    const cz1 = Math.floor(maxZ * inv);
    const count = (cx1 - cx0 + 1) * (cz1 - cz0 + 1);
    if (count > 256 || !Number.isFinite(count)) {
      big.push(item);
      return;
    }
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const k = key(cx, cz);
        let arr = cells.get(k);
        if (!arr) {
          arr = [];
          cells.set(k, arr);
        }
        arr.push(item);
      }
    }
  }

  function query(minX, minZ, maxX, maxZ, cb) {
    for (let i = 0; i < big.length; i++) {
      if (cb(big[i]) === true) return true;
    }
    const cx0 = Math.floor(minX * inv);
    const cx1 = Math.floor(maxX * inv);
    const cz0 = Math.floor(minZ * inv);
    const cz1 = Math.floor(maxZ * inv);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const arr = cells.get(key(cx, cz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          if (cb(arr[i]) === true) return true;
        }
      }
    }
    return false;
  }

  return { insert, query };
}

function makeWindowTexture(THREE) {
  if (typeof document === "undefined" || !THREE.CanvasTexture) return null;
  try {
    const w = 64, h = 64;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);
    const rng = makeRng(912345);
    const cols = 8, rows = 4;
    const cw = w / cols, ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = rng();
        if (v < 0.28) continue; // dark/unlit room
        const bright = 0.62 + rng() * 0.38;
        ctx.fillStyle = `rgba(255,255,255,${bright.toFixed(2)})`;
        ctx.fillRect(Math.round(c * cw + 1.5), Math.round(r * ch + 3), Math.max(2, Math.round(cw - 3)), Math.max(3, Math.round(ch - 6)));
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    if (THREE.RepeatWrapping !== undefined) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    if (THREE.SRGBColorSpace !== undefined) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  } catch (_) {
    return null;
  }
}

function shiftColor(baseHex, factor) {
  const r = Math.min(255, Math.max(0, Math.round(((baseHex >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((baseHex >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((baseHex & 255) * factor)));
  return (r << 16) | (g << 8) | b;
}

function lerpColor(aHex, bHex, t) {
  const u = Math.max(0, Math.min(1, t));
  const ar = (aHex >> 16) & 255, ag = (aHex >> 8) & 255, ab = aHex & 255;
  const br = (bHex >> 16) & 255, bg = (bHex >> 8) & 255, bb = bHex & 255;
  const r = Math.round(ar + (br - ar) * u);
  const g = Math.round(ag + (bg - ag) * u);
  const b = Math.round(ab + (bb - ab) * u);
  return (r << 16) | (g << 8) | b;
}

function isNearPoly(grid, x, z, pad) {
  const padSq = pad * pad;
  return grid.query(x - pad, z - pad, x + pad, z + pad, (b) => {
    if (x < b.minX - pad || x > b.maxX + pad || z < b.minZ - pad || z > b.maxZ + pad) return false;
    if (inPoly(x, z, b.poly)) return true;
    if (pad > 0 && distSqToPolyEdges(x, z, b.poly) <= padSq) return true;
    return false;
  });
}

function isInsidePolyStrict(grid, x, z, margin) {
  const mSq = margin * margin;
  let insideAny = false;
  let nearEdge = false;
  grid.query(x - margin, z - margin, x + margin, z + margin, (b) => {
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
    if (inPoly(x, z, b.poly)) {
      insideAny = true;
      if (margin > 0 && distSqToPolyEdges(x, z, b.poly) < mSq) nearEdge = true;
      return true;
    }
    return false;
  });
  return insideAny && !nearEdge;
}

function isRoadBlockedPoint(roadGrid, x, z, extraPad) {
  return roadGrid.query(x - extraPad - 10, z - extraPad - 10, x + extraPad + 10, z + extraPad + 10, (r) => {
    const p = r.hw + extraPad;
    if (x < r.minX - p || x > r.maxX + p || z < r.minZ - p || z > r.maxZ + p) return false;
    return distSqToSeg(x, z, r.ax, r.az, r.bx, r.bz) < p * p;
  });
}

function isRoadBlockedOBB(roadGrid, cx, cz, hw, hd, cos, sin, rad, extraPad) {
  const qr = rad + extraPad + 10;
  return roadGrid.query(cx - qr, cz - qr, cx + qr, cz + qr, (r) => {
    const p = r.hw + extraPad;
    if (cx + rad < r.minX - p || cx - rad > r.maxX + p || cz + rad < r.minZ - p || cz - rad > r.maxZ + p) return false;
    return segToOBBDistSq(r.ax, r.az, r.bx, r.bz, cx, cz, hw, hd, cos, sin) < p * p;
  });
}

function isBldgBlockedOBB(bldgGrid, cx, cz, hw, hd, cos, sin, rad, pad) {
  const padSq = pad * pad;
  const qr = rad + pad;
  const ehw = hw + pad, ehd = hd + pad;
  // Precompute 9 sample points on the footprint
  const pts = [
    [cx, cz],
    [cx + cos * hw - sin * hd, cz + sin * hw + cos * hd],
    [cx - cos * hw - sin * hd, cz - sin * hw + cos * hd],
    [cx + cos * hw + sin * hd, cz + sin * hw - cos * hd],
    [cx - cos * hw + sin * hd, cz - sin * hw - cos * hd],
    [cx + cos * hw, cz + sin * hw],
    [cx - cos * hw, cz - sin * hw],
    [cx - sin * hd, cz + cos * hd],
    [cx + sin * hd, cz - cos * hd],
  ];
  return bldgGrid.query(cx - qr, cz - qr, cx + qr, cz + qr, (b) => {
    if (cx + qr < b.minX || cx - qr > b.maxX || cz + qr < b.minZ || cz - qr > b.maxZ) return false;
    const poly = b.poly;
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0], pz = pts[i][1];
      if (inPoly(px, pz, poly)) return true;
      if (distSqToPolyEdges(px, pz, poly) < padSq) return true;
    }
    // Prevent small existing shed sitting completely inside new candidate footprint
    for (let i = 0; i < poly.length; i += 2) {
      if (pointInOBB(poly[i], poly[i + 1], cx, cz, ehw, ehd, cos, sin)) return true;
    }
    return false;
  });
}

function buildInstanced(THREE, Geom, Mat, list, opts) {
  if (!list.length) return null;
  const mesh = new THREE.InstancedMesh(Geom, Mat, list.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let hasColor = false;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    dummy.position.set(it.x, it.y, it.z);
    if (dummy.rotation.order !== undefined) {
      dummy.rotation.order = it.order || "YXZ";
    }
    dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(it.sx, it.sy, it.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (it.c !== undefined && mesh.setColorAt) {
      color.setHex(it.c);
      mesh.setColorAt(i, color);
      hasColor = true;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (hasColor && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  if (opts?.castShadow) mesh.castShadow = true;
  if (opts?.receiveShadow) mesh.receiveShadow = true;
  if (opts?.name) mesh.name = opts.name;
  mesh.frustumCulled = false;
  return mesh;
}

export function initPeriphery(THREE, ctx) {
  if (
    !THREE ||
    !ctx ||
    !THREE.Group ||
    !THREE.InstancedMesh ||
    !THREE.BoxGeometry ||
    !THREE.Object3D ||
    !THREE.Color ||
    !THREE.MeshStandardMaterial
  ) {
    return { group: null, update() {}, stats: { ...ZERO_STATS } };
  }

  const BoxG = THREE.BoxGeometry;
  const CylG = THREE.CylinderGeometry || BoxG;
  const ConeG = THREE.ConeGeometry || CylG || BoxG;
  const SphereG = THREE.SphereGeometry || BoxG;
  const BasicMat = THREE.MeshBasicMaterial || THREE.MeshStandardMaterial;

  const scene = ctx.scene || null;
  const place = ctx.place || "oldcity";
  const map = ctx.map || {};
  const rawGroundY = typeof ctx.groundY === "function" ? ctx.groundY : () => 0;
  const safeGroundY = (x, z) => {
    const y = rawGroundY(x, z);
    return typeof y === "number" && Number.isFinite(y) ? y : 0;
  };
  const getNight = typeof ctx.getNight === "function" ? ctx.getNight : () => 0;
  const lowQuality = !!ctx.lowQuality;
  const qScale = lowQuality ? 0.45 : 1.0;

  const profile = resolveProfile(place);
  const arch = profile.arch || "wada";
  const palette = Array.isArray(profile.palette) && profile.palette.length ? profile.palette : FALLBACK_PROFILE.palette;
  const roofColor = typeof profile.roofColor === "number" ? profile.roofColor : FALLBACK_PROFILE.roofColor;
  const windowGlow = typeof profile.windowGlow === "number" ? profile.windowGlow : FALLBACK_PROFILE.windowGlow;
  const hRange = Array.isArray(profile.heightRange) && profile.heightRange.length === 2 ? profile.heightRange : [7, 14];
  const fpRange = Array.isArray(profile.footprint) && profile.footprint.length === 4 ? profile.footprint : [9, 17, 8, 15];
  const glassRatio = typeof profile.glassRatio === "number" ? profile.glassRatio : 0.18;
  const pProps = profile.props || FALLBACK_PROFILE.props;
  const density = typeof pProps.density === "number" && pProps.density > 0 ? pProps.density : 1.0;
  const isFlatRoof = arch === "itGlass" || arch === "campus";

  const rng = makeRng(hashStr(place) ^ 0x5f3759df);
  const group = new THREE.Group();
  group.name = `PunePeriphery_${place}`;

  // --- Parse map geometry & build strict spatial safety grids ---
  const bldgsRaw = Array.isArray(map.buildings) ? map.buildings : [];
  const roadsRaw = Array.isArray(map.roads) ? map.roads : [];
  const waterRaw = Array.isArray(map.water) ? map.water : [];
  const greenRaw = Array.isArray(map.green) ? map.green : [];
  const landmarksRaw = Array.isArray(map.landmarks) ? map.landmarks : [];
  const fortPoly = Array.isArray(map.fort) && map.fort.length >= 6 ? map.fort : null;
  const isMinimalMap = bldgsRaw.length === 0 && roadsRaw.length === 0;

  const bldgGrid = createSpatialGrid(28);
  const roadGrid = createSpatialGrid(28);
  const waterGrid = createSpatialGrid(36);
  const greenGrid = createSpatialGrid(40);
  const placedBldgs = createSpatialGrid(28);

  let mapMinX = Infinity, mapMaxX = -Infinity, mapMinZ = Infinity, mapMaxZ = -Infinity;
  const expandBounds = (x, z) => {
    if (x < mapMinX) mapMinX = x;
    if (x > mapMaxX) mapMaxX = x;
    if (z < mapMinZ) mapMinZ = z;
    if (z > mapMaxZ) mapMaxZ = z;
  };

  for (let i = 0; i < bldgsRaw.length; i++) {
    const p = bldgsRaw[i];
    if (!Array.isArray(p) || p.length < 6) continue;
    const b = polyBounds(p);
    bldgGrid.insert(b, b.minX - 6, b.minZ - 6, b.maxX + 6, b.maxZ + 6);
    expandBounds(b.minX, b.minZ);
    expandBounds(b.maxX, b.maxZ);
  }

  const roads = [];
  for (let i = 0; i < roadsRaw.length; i++) {
    const r = roadsRaw[i];
    if (!Array.isArray(r) || r.length < 4) continue;
    const ax = r[0], az = r[1], bx = r[2], bz = r[3];
    const width = typeof r[4] === "number" && r[4] > 0 ? r[4] : 6;
    const kind = r[5] || 0;
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 1.5) continue;
    const hw = Math.max(1.5, width * 0.5);
    const seg = {
      ax, az, bx, bz, dx, dz, len,
      ux: dx / len, uz: dz / len,
      nx: -dz / len, nz: dx / len,
      width, hw, kind,
      minX: Math.min(ax, bx), maxX: Math.max(ax, bx),
      minZ: Math.min(az, bz), maxZ: Math.max(az, bz),
    };
    roads.push(seg);
    roadGrid.insert(seg, seg.minX - hw - 10, seg.minZ - hw - 10, seg.maxX + hw + 10, seg.maxZ + hw + 10);
    expandBounds(ax, az);
    expandBounds(bx, bz);
  }

  const waterPolys = [];
  for (let i = 0; i < waterRaw.length; i++) {
    const p = waterRaw[i];
    if (!Array.isArray(p) || p.length < 6) continue;
    const b = polyBounds(p);
    b.area = polyArea(p);
    waterPolys.push(b);
    waterGrid.insert(b, b.minX - 10, b.minZ - 10, b.maxX + 10, b.maxZ + 10);
  }

  const greenPolys = [];
  for (let i = 0; i < greenRaw.length; i++) {
    const p = greenRaw[i];
    if (!Array.isArray(p) || p.length < 6) continue;
    const b = polyBounds(p);
    b.area = polyArea(p);
    if (b.area < 40) continue;
    greenPolys.push(b);
    greenGrid.insert(b, b.minX - 4, b.minZ - 4, b.maxX + 4, b.maxZ + 4);
  }
  greenPolys.sort((a, b) => b.area - a.area);

  const landmarks = [];
  for (let i = 0; i < landmarksRaw.length; i++) {
    const lm = landmarksRaw[i];
    if (lm && Number.isFinite(lm.x) && Number.isFinite(lm.z)) landmarks.push(lm);
  }
  const nearLandmark = (x, z, r) => {
    const r2 = r * r;
    for (let i = 0; i < landmarks.length; i++) {
      const dx = x - landmarks[i].x, dz = z - landmarks[i].z;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  };
  const insideFort = (x, z, pad = 0) => {
    if (!fortPoly) return false;
    return inPoly(x, z, fortPoly) || (pad > 0 && distSqToPolyEdges(x, z, fortPoly) < pad * pad);
  };

  if (!Number.isFinite(mapMinX)) {
    mapMinX = -180; mapMaxX = 180; mapMinZ = -180; mapMaxZ = 180;
  }
  const centerX = (mapMinX + mapMaxX) * 0.5;
  const centerZ = (mapMinZ + mapMaxZ) * 0.5;
  const halfSpanX = Math.max(120, (mapMaxX - mapMinX) * 0.5);
  const halfSpanZ = Math.max(120, (mapMaxZ - mapMinZ) * 0.5);
  const mapRadius = Math.hypot(halfSpanX, halfSpanZ);

  // Slope check across footprint
  const slopeInfo = (cx, cz, hw, hd, cos, sin) => {
    const ys = [
      safeGroundY(cx, cz),
      safeGroundY(cx + cos * hw - sin * hd, cz + sin * hw + cos * hd),
      safeGroundY(cx - cos * hw - sin * hd, cz - sin * hw + cos * hd),
      safeGroundY(cx + cos * hw + sin * hd, cz + sin * hw - cos * hd),
      safeGroundY(cx - cos * hw + sin * hd, cz - sin * hw - cos * hd),
    ];
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < 5; i++) {
      if (ys[i] < minY) minY = ys[i];
      if (ys[i] > maxY) maxY = ys[i];
    }
    return { minY, maxY, dy: maxY - minY, midY: ys[0] };
  };

  // Light spacing registries
  const placedCircles = [];
  const canPlaceCircle = (x, z, minDist, tagMask) => {
    for (let i = 0; i < placedCircles.length; i++) {
      const c = placedCircles[i];
      if (tagMask && !(c.tag & tagMask)) continue;
      const dx = x - c.x, dz = z - c.z;
      const d = minDist + c.r;
      if (dx * dx + dz * dz < d * d) return false;
    }
    return true;
  };
  const TAG_LAMP = 1, TAG_BENCH = 2, TAG_GAZEBO = 4, TAG_STALL = 8, TAG_UMBRELLA = 16, TAG_SHELTER = 32, TAG_BED = 64;

  // --- Instance buckets (<= 12 draw calls total!) ---
  const bldBodyInst = [];
  const bldRoofInst = [];
  const bldWinInst = [];
  const polesCylInst = [];
  const structBoxInst = [];
  const canopiesConeInst = [];
  const stallAwningInst = [];
  const shelterRoofInst = [];
  const shelterGlassInst = [];
  const gazeboDomeInst = [];
  const lampGlobeInst = [];
  const flowerBedInst = [];

  const stats = { ...ZERO_STATS };

  // =========================================================================
  // 1. PERIMETER INFILL BUILDINGS (strict zero-overlap!)
  // =========================================================================
  if (!isMinimalMap) {
    // Scale target count generously for sparse districts (south 514, coep 678, east 1164, kalyani 1861)
    let rawTarget;
    if (bldgsRaw.length < 750) rawTarget = 250;
    else if (bldgsRaw.length < 1300) rawTarget = 215;
    else if (bldgsRaw.length < 2100) rawTarget = 185;
    else if (bldgsRaw.length < 3600) rawTarget = 140;
    else rawTarget = 100;
    const targetBldgs = Math.round(Math.min(260, Math.max(70, rawTarget * Math.min(1.25, Math.max(0.75, density)))) * qScale);

    const tryPlaceBuilding = (cx, cz, yaw) => {
      const w = fpRange[0] + rng() * (fpRange[1] - fpRange[0]);
      const d = fpRange[2] + rng() * (fpRange[3] - fpRange[2]);
      const hw = w * 0.5, hd = d * 0.5;
      const rad = Math.hypot(hw, hd);
      const cos = Math.cos(yaw), sin = Math.sin(yaw);

      if (insideFort(cx, cz, rad + 8)) return false;
      if (nearLandmark(cx, cz, rad + 18)) return false;

      // Reject inside/near water or green polygons
      if (isNearPoly(waterGrid, cx, cz, rad + 4.0)) return false;
      if (isNearPoly(greenGrid, cx, cz, rad + 2.5)) return false;

      // Strict road clearance: >= roadHalfW + 3.5 m
      if (isRoadBlockedOBB(roadGrid, cx, cz, hw, hd, cos, sin, rad, 3.5)) return false;

      // Strict existing building clearance: >= 4.5 m
      if (isBldgBlockedOBB(bldgGrid, cx, cz, hw, hd, cos, sin, rad, 4.5)) return false;

      // Prevent infill overlapping other infill buildings: >= 3.0 m
      const selfPad = rad + 3.0;
      const hitSelf = placedBldgs.query(cx - selfPad, cz - selfPad, cx + selfPad, cz + selfPad, (o) => {
        const dx = cx - o.x, dz = cz - o.z;
        const md = rad + o.r + 3.0;
        return dx * dx + dz * dz < md * md;
      });
      if (hitSelf) return false;

      // Cliff slope safety: skip if |dy| > 3.5 m across footprint
      const sl = slopeInfo(cx, cz, hw, hd, cos, sin);
      if (sl.dy > 3.5 || sl.minY < -40 || sl.maxY > 400) return false;

      // Accepted! Ground foundation cleanly below minY so slopes never float
      const h = hRange[0] + rng() * (hRange[1] - hRange[0]);
      const baseSink = 0.85;
      const baseY = sl.minY - baseSink;
      const totalH = h + sl.dy + baseSink;
      const bodyHex = shiftColor(palette[Math.floor(rng() * palette.length)], 0.9 + rng() * 0.2);

      bldBodyInst.push({
        x: cx,
        y: baseY + totalH * 0.5,
        z: cz,
        ry: -yaw,
        sx: w,
        sy: totalH,
        sz: d,
        c: bodyHex,
      });

      const roofY = baseY + totalH;
      const rHex = shiftColor(roofColor, 0.88 + rng() * 0.24);
      if (isFlatRoof || !THREE.ConeGeometry) {
        // Parapet / flat architectural cap
        const capH = 0.55 + rng() * 0.65;
        bldRoofInst.push({
          x: cx,
          y: roofY + capH * 0.5,
          z: cz,
          ry: -yaw,
          sx: w + 0.55,
          sy: capH,
          sz: d + 0.55,
          c: rHex,
        });
      } else {
        // Pitched/hipped terracotta roof aligned cleanly with rectangular footprint
        const rh = Math.min(3.2, Math.max(1.4, Math.min(w, d) * 0.26));
        bldRoofInst.push({
          x: cx,
          y: roofY + rh * 0.48,
          z: cz,
          ry: -yaw,
          sx: w + 0.9,
          sy: rh,
          sz: d + 0.9,
          c: rHex,
        });
      }

      // Multi-storey night window glow strips (1 single InstancedMesh for all!)
      const usableH = h - 2.6;
      const bands = usableH > 18 ? 4 : usableH > 10 ? 3 : usableH > 4.2 ? 2 : 1;
      const winHex = shiftColor(windowGlow, 0.85 + rng() * 0.3);
      for (let b = 0; b < bands; b++) {
        const wy = sl.maxY + 2.4 + ((b + 0.5) / bands) * Math.max(2.0, usableH);
        if (wy > roofY - 1.0) continue;
        bldWinInst.push({
          x: cx,
          y: wy,
          z: cz,
          ry: -yaw,
          sx: w + 0.16,
          sy: arch === "itGlass" ? Math.min(2.4, Math.max(1.1, (usableH / bands) * 0.58)) : 1.05,
          sz: d + 0.16,
          c: winHex,
        });
      }

      placedBldgs.insert({ x: cx, z: cz, r: rad }, cx - rad, cz - rad, cx + rad, cz + rad);
      stats.buildings++;
      return true;
    };

    // Pass 1: Road-aligned frontage infill on outer roads (~68% of target)
    const roadCandidates = roads.filter((r) => {
      if (r.kind !== 0 || r.len < 12) return false;
      const mx = (r.ax + r.bx) * 0.5, mz = (r.az + r.bz) * 0.5;
      const distRatio = Math.hypot(mx - centerX, mz - centerZ) / mapRadius;
      return distRatio > 0.24;
    });
    const frontageGoal = Math.round(targetBldgs * 0.68);
    const maxAttempts1 = Math.max(600, frontageGoal * 14);
    for (let att = 0; att < maxAttempts1 && stats.buildings < frontageGoal && roadCandidates.length; att++) {
      const r = roadCandidates[Math.floor(rng() * roadCandidates.length)];
      const t = 0.2 + rng() * 0.6;
      const rx = r.ax + r.dx * t;
      const rz = r.az + r.dz * t;
      const side = rng() < 0.5 ? 1 : -1;
      const approxDepth = (fpRange[2] + fpRange[3]) * 0.5;
      const off = r.hw + 4.8 + approxDepth * 0.5 + rng() * 6.5;
      const cx = rx + r.nx * side * off;
      const cz = rz + r.nz * side * off;
      const yaw = Math.atan2(r.dz, r.dx);
      tryPlaceBuilding(cx, cz, yaw);
    }

    // Pass 2: Outer-ring scattered infill aligned to nearby road angle (~32% of target)
    const maxAttempts2 = Math.max(500, (targetBldgs - stats.buildings) * 20);
    for (let att = 0; att < maxAttempts2 && stats.buildings < targetBldgs; att++) {
      const ang = rng() * Math.PI * 2;
      const radFrac = 0.36 + Math.pow(rng(), 0.72) * 0.64;
      const cx = centerX + Math.cos(ang) * halfSpanX * radFrac * 1.08;
      const cz = centerZ + Math.sin(ang) * halfSpanZ * radFrac * 1.08;
      let yaw = rng() * Math.PI;
      let bestD2 = 75 * 75;
      roadGrid.query(cx - 75, cz - 75, cx + 75, cz + 75, (r) => {
        if (r.kind !== 0) return false;
        const d2 = distSqToSeg(cx, cz, r.ax, r.az, r.bx, r.bz);
        if (d2 < bestD2) {
          bestD2 = d2;
          yaw = Math.atan2(r.dz, r.dx);
        }
        return false;
      });
      tryPlaceBuilding(cx, cz, yaw);
    }
  }

  // Helper to add an ornate octagonal chhatri gazebo at (gx, gz)
  const addGazebo = (gx, gz, radius = 2.6) => {
    const y0 = safeGroundY(gx, gz);
    const sHex = SANDSTONE_COLORS[Math.floor(rng() * SANDSTONE_COLORS.length)];
    const domeHex =
      arch === "colonial"
        ? 0x4f7d72 // patina copper
        : arch === "itGlass"
        ? 0xd6d9de // crisp architectural white/steel
        : arch === "heritageGarden"
        ? 0xefe3ce // marble cream
        : 0xa64e36; // warm heritage terracotta

    // Octagonal plinth + lower step
    polesCylInst.push({ x: gx, y: y0 + 0.14, z: gz, sx: radius * 1.12, sy: 0.38, sz: radius * 1.12, c: shiftColor(sHex, 0.84) });
    polesCylInst.push({ x: gx, y: y0 + 0.36, z: gz, sx: radius * 0.98, sy: 0.24, sz: radius * 0.98, c: sHex });
    // 8 slender columns
    const colH = 2.75;
    const colR = radius * 0.82;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      polesCylInst.push({
        x: gx + Math.cos(a) * colR,
        y: y0 + 0.48 + colH * 0.5,
        z: gz + Math.sin(a) * colR,
        sx: 0.12,
        sy: colH,
        sz: 0.12,
        c: shiftColor(sHex, 0.96),
      });
    }
    // Octagonal cornice frieze & chhajja eaves
    polesCylInst.push({ x: gx, y: y0 + 0.48 + colH + 0.14, z: gz, sx: radius * 1.06, sy: 0.26, sz: radius * 1.06, c: shiftColor(sHex, 0.88) });
    polesCylInst.push({ x: gx, y: y0 + 0.48 + colH + 0.38, z: gz, sx: radius * 0.88, sy: 0.26, sz: radius * 0.88, c: sHex });
    // Ribbed dome + brass kalash finial
    gazeboDomeInst.push({ x: gx, y: y0 + 0.48 + colH + 0.42, z: gz, sx: radius * 0.86, sy: radius * 0.58, sz: radius * 0.86, c: domeHex });
    gazeboDomeInst.push({ x: gx, y: y0 + 0.48 + colH + 0.42 + radius * 0.62, z: gz, sx: 0.18, sy: 0.34, sz: 0.18, c: 0xd9a83c });
    placedCircles.push({ x: gx, z: gz, r: radius + 2.5, tag: TAG_GAZEBO });
    stats.gazebos++;
  };

  // Helper to add a teak + basalt park bench facing direction (yaw)
  const addBench = (bx, bz, yaw) => {
    const y0 = safeGroundY(bx, bz);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const teak = TEAK_COLORS[Math.floor(rng() * TEAK_COLORS.length)];
    // Two basalt pedestal legs
    for (const side of [-0.68, 0.68]) {
      structBoxInst.push({
        x: bx + cos * side,
        y: y0 + 0.20,
        z: bz + sin * side,
        ry: -yaw,
        sx: 0.14,
        sy: 0.46,
        sz: 0.48,
        c: BASALT_COLOR,
      });
    }
    // Seat plank
    structBoxInst.push({
      x: bx,
      y: y0 + 0.44,
      z: bz,
      ry: -yaw,
      sx: 1.72,
      sy: 0.08,
      sz: 0.48,
      c: teak,
    });
    // Backrest slat
    structBoxInst.push({
      x: bx - sin * 0.21,
      y: y0 + 0.78,
      z: bz + cos * 0.21,
      rx: -0.16,
      ry: -yaw,
      sx: 1.72,
      sy: 0.28,
      sz: 0.07,
      c: shiftColor(teak, 0.94),
    });
    placedCircles.push({ x: bx, z: bz, r: 1.8, tag: TAG_BENCH });
    stats.benches++;
  };

  // Helper to add a streetlamp (dark cast-iron pole + arm + glowing globe)
  const addLamp = (lx, lz, yaw, tall) => {
    const y0 = safeGroundY(lx, lz);
    const h = tall ? 6.0 : 4.35;
    const armLen = tall ? 1.05 : 0.65;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // Base collar
    polesCylInst.push({ x: lx, y: y0 + 0.35, z: lz, sx: 0.18, sy: 0.9, sz: 0.18, c: shiftColor(LAMP_POLE_COLOR, 0.85) });
    // Main pole
    polesCylInst.push({ x: lx, y: y0 + h * 0.5, z: lz, sx: 0.08, sy: h, sz: 0.08, c: LAMP_POLE_COLOR });
    // Cantilever arm toward road (order XYZ so Z rotates vertical pole horizontal before Y yaw)
    polesCylInst.push({
      x: lx + cos * armLen * 0.5,
      y: y0 + h - 0.12,
      z: lz + sin * armLen * 0.5,
      order: "XYZ",
      ry: -yaw,
      rz: Math.PI * 0.5,
      sx: 0.05,
      sy: armLen,
      sz: 0.05,
      c: LAMP_POLE_COLOR,
    });
    // Glowing globe
    lampGlobeInst.push({
      x: lx + cos * armLen,
      y: y0 + h - 0.26,
      z: lz + sin * armLen,
      sx: tall ? 0.25 : 0.23,
      sy: tall ? 0.18 : 0.25,
      sz: tall ? 0.25 : 0.23,
    });
    placedCircles.push({ x: lx, z: lz, r: 2.0, tag: TAG_LAMP });
    stats.lamps++;
  };

  // Helper to add a colorful flowering garden bed / shrub cluster
  const addFlowerBed = (fx, fz, yaw) => {
    const y0 = safeGroundY(fx, fz);
    const bw = 2.6 + rng() * 1.4;
    const bd = 1.15 + rng() * 0.55;
    // Low stone border curb
    structBoxInst.push({ x: fx, y: y0 + 0.11, z: fz, ry: -yaw, sx: bw, sy: 0.26, sz: bd, c: BASALT_COLOR });
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const flowerHex = FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)];
    const shrubHex = SHRUB_COLORS[Math.floor(rng() * SHRUB_COLORS.length)];
    // Lush green shrub base mounds
    for (let i = 0; i < 3; i++) {
      const off = ((i - 1) / 2) * (bw * 0.56);
      flowerBedInst.push({
        x: fx + cos * off,
        y: y0 + 0.34,
        z: fz + sin * off,
        sx: 0.55 + rng() * 0.18,
        sy: 0.34 + rng() * 0.12,
        sz: 0.44 + rng() * 0.12,
        c: shiftColor(shrubHex, 0.9 + rng() * 0.22),
      });
    }
    // Vibrant flower puffs on top
    for (let i = 0; i < 4; i++) {
      const off = (rng() - 0.5) * (bw * 0.72);
      const side = (rng() - 0.5) * (bd * 0.45);
      flowerBedInst.push({
        x: fx + cos * off - sin * side,
        y: y0 + 0.54 + rng() * 0.12,
        z: fz + sin * off + cos * side,
        sx: 0.26 + rng() * 0.14,
        sy: 0.19 + rng() * 0.08,
        sz: 0.24 + rng() * 0.12,
        c: shiftColor(flowerHex, 0.88 + rng() * 0.24),
      });
    }
    placedCircles.push({ x: fx, z: fz, r: Math.max(bw, bd) * 0.65 + 1.0, tag: TAG_BED });
    stats.beds++;
  };

  // Helper to add a colorful market stall (table + legs + tilted cloth awning)
  const addStall = (sx, sz, yaw) => {
    const y0 = safeGroundY(sx, sz);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const wood = TEAK_COLORS[Math.floor(rng() * TEAK_COLORS.length)];
    const cloth = CANOPY_COLORS[Math.floor(rng() * CANOPY_COLORS.length)];
    // Counter base
    structBoxInst.push({ x: sx, y: y0 + 0.46, z: sz, ry: -yaw, sx: 2.35, sy: 0.92, sz: 1.08, c: wood });
    // 4 corner vertical awning posts
    for (const px of [-1.08, 1.08]) {
      for (const pz of [-0.46, 0.46]) {
        const wx = sx + cos * px - sin * pz;
        const wz = sz + sin * px + cos * pz;
        const ph = pz > 0 ? 2.25 : 2.55;
        structBoxInst.push({ x: wx, y: y0 + ph * 0.5, z: wz, ry: -yaw, sx: 0.07, sy: ph, sz: 0.07, c: shiftColor(wood, 0.72) });
      }
    }
    // Tilted colorful cloth canopy
    stallAwningInst.push({
      x: sx,
      y: y0 + 2.42,
      z: sz,
      rx: 0.22,
      ry: -yaw,
      sx: 2.75,
      sy: 0.09,
      sz: 1.65,
      c: cloth,
    });
    placedCircles.push({ x: sx, z: sz, r: 2.3, tag: TAG_STALL });
    stats.stalls++;
  };

  // Helper to add a café umbrella + round café table
  const addUmbrella = (ux, uz) => {
    const y0 = safeGroundY(ux, uz);
    const cloth = CANOPY_COLORS[Math.floor(rng() * CANOPY_COLORS.length)];
    // Pole
    polesCylInst.push({ x: ux, y: y0 + 1.22, z: uz, sx: 0.045, sy: 2.44, sz: 0.045, c: STEEL_COLOR });
    // Round café tabletop
    polesCylInst.push({ x: ux, y: y0 + 0.76, z: uz, sx: 0.48, sy: 0.07, sz: 0.48, c: 0xe6ddd0 });
    // Octagonal canopy cone
    canopiesConeInst.push({ x: ux, y: y0 + 2.36, z: uz, sx: 1.38, sy: 0.52, sz: 1.38, c: cloth });
    placedCircles.push({ x: ux, z: uz, r: 2.0, tag: TAG_UMBRELLA });
    stats.umbrellas++;
  };

  // Helper to add a modern shaded commuter bus shelter (oriented facing road along -Z/+Z normal)
  const addShelter = (bx, bz, yaw) => {
    const y0 = safeGroundY(bx, bz);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const accent = arch === "itGlass" ? 0x208f8a : 0xd94826; // teal tech / PMPML orange-red
    // 3 rear steel columns
    for (const off of [-2.1, 0, 2.1]) {
      polesCylInst.push({
        x: bx + cos * off - sin * 0.72,
        y: y0 + 1.35,
        z: bz + sin * off + cos * 0.72,
        sx: 0.09,
        sy: 2.7,
        sz: 0.09,
        c: STEEL_COLOR,
      });
    }
    // Passenger seat bench + lower crossbar
    structBoxInst.push({
      x: bx - sin * 0.42,
      y: y0 + 0.48,
      z: bz + cos * 0.42,
      ry: -yaw,
      sx: 3.4,
      sy: 0.09,
      sz: 0.44,
      c: 0x626b78,
    });
    // Translucent glass wind screen
    shelterGlassInst.push({
      x: bx - sin * 0.72,
      y: y0 + 1.48,
      z: bz + cos * 0.72,
      ry: -yaw,
      sx: 4.15,
      sy: 1.75,
      sz: 0.06,
      c: 0x99d0ea,
    });
    // Cantilevered roof slab
    shelterRoofInst.push({
      x: bx,
      y: y0 + 2.74,
      z: bz,
      rx: -0.06,
      ry: -yaw,
      sx: 4.85,
      sy: 0.14,
      sz: 1.95,
      c: 0x2c333d,
    });
    // Transit accent fascia strip
    shelterRoofInst.push({
      x: bx + sin * 0.96,
      y: y0 + 2.72,
      z: bz - cos * 0.96,
      ry: -yaw,
      sx: 4.88,
      sy: 0.18,
      sz: 0.09,
      c: accent,
    });
    placedCircles.push({ x: bx, z: bz, r: 4.0, tag: TAG_SHELTER });
    stats.shelters++;
  };

  // =========================================================================
  // 2. SPECIAL FALLBACK FOR MINIMAL MAP (`empress` Botanical Garden)
  // =========================================================================
  if (isMinimalMap) {
    const gazeboCount = Math.max(1, Math.round(propCount(pProps.gazebos, 3) * qScale));
    for (let i = 0; i < gazeboCount; i++) {
      const a = (i / gazeboCount) * Math.PI * 2 + 0.35;
      const r = 42 + (i % 2) * 26;
      addGazebo(Math.cos(a) * r, Math.sin(a) * r, 2.7);
    }
    const benchCount = Math.max(4, Math.round(propCount(pProps.benches, 16) * qScale));
    for (let i = 0; i < benchCount; i++) {
      const a = (i / benchCount) * Math.PI * 2;
      const r = 30 + (i % 2) * 24;
      addBench(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI * 0.5);
    }
    const bedCount = Math.max(6, Math.round(propCount(pProps.beds, 22) * qScale));
    for (let i = 0; i < bedCount; i++) {
      const a = (i / bedCount) * Math.PI * 2 + 0.14;
      const r = 22 + (i % 3) * 22;
      addFlowerBed(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI * 0.5);
    }
    const lampCount = Math.max(4, Math.round(propCount(pProps.lamps, 14) * qScale));
    for (let i = 0; i < lampCount; i++) {
      const a = (i / lampCount) * Math.PI * 2 + 0.08;
      const r = 36 + (i % 2) * 32;
      addLamp(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI, false);
    }
  } else {
    // =========================================================================
    // 3. ROADSIDE STREETLAMPS (outer avenues, strictly off carriageway!)
    // =========================================================================
    const targetLamps = Math.round(propCount(pProps.lamps, 44) * qScale);
    const lampRoads = roads.filter((r) => r.kind === 0 && r.width >= 6.0 && r.len >= 12);
    const lampMinSpacing = lowQuality ? 42 : 26;
    for (let att = 0; att < targetLamps * 14 && stats.lamps < targetLamps && lampRoads.length; att++) {
      const r = lampRoads[Math.floor(rng() * lampRoads.length)];
      const t = 0.25 + rng() * 0.5;
      const side = rng() < 0.5 ? 1 : -1;
      const off = r.hw + 1.85 + rng() * 1.1;
      const lx = r.ax + r.dx * t + r.nx * side * off;
      const lz = r.az + r.dz * t + r.nz * side * off;
      if (insideFort(lx, lz, 4)) continue;
      if (isRoadBlockedPoint(roadGrid, lx, lz, 1.35)) continue;
      if (isNearPoly(bldgGrid, lx, lz, 1.4)) continue;
      if (isNearPoly(waterGrid, lx, lz, 1.8)) continue;
      if (!canPlaceCircle(lx, lz, lampMinSpacing, TAG_LAMP)) continue;
      const yawToRoad = Math.atan2(-r.nz * side, -r.nx * side);
      const tall = arch === "itGlass" || r.width >= 10.0;
      addLamp(lx, lz, yawToRoad, tall);
    }

    // =========================================================================
    // 4. PARK GAZEBOS, BENCHES & FLOWERING BEDS (inside `map.green` + water edges)
    // =========================================================================
    const targetGazebos = Math.round(propCount(pProps.gazebos, 3) * qScale);
    const largeGreens = greenPolys.filter((g) => g.area >= 900);
    const gazeboPool = largeGreens.length ? largeGreens : greenPolys;
    for (let g = 0; g < gazeboPool.length && stats.gazebos < targetGazebos; g++) {
      const polyObj = gazeboPool[g];
      const margin = polyObj.area > 5000 ? 8.5 : 4.5;
      for (let att = 0; att < 35 && stats.gazebos < targetGazebos; att++) {
        const gx = polyObj.minX + rng() * (polyObj.maxX - polyObj.minX);
        const gz = polyObj.minZ + rng() * (polyObj.maxZ - polyObj.minZ);
        if (!isInsidePolyStrict(greenGrid, gx, gz, margin)) continue;
        if (isRoadBlockedPoint(roadGrid, gx, gz, 3.8)) continue;
        if (isNearPoly(bldgGrid, gx, gz, 4.5)) continue;
        if (isNearPoly(waterGrid, gx, gz, 4.2)) continue;
        if (nearLandmark(gx, gz, 16)) continue;
        if (!canPlaceCircle(gx, gz, 42, TAG_GAZEBO)) continue;
        const sl = slopeInfo(gx, gz, 2.5, 2.5, 1, 0);
        if (sl.dy > 1.2) continue;
        addGazebo(gx, gz, 2.55 + rng() * 0.45);
        break;
      }
    }

    const targetBenches = Math.round(propCount(pProps.benches, 20) * qScale);
    // 4a. Dry promenade benches facing water (`bund`, `coep`, `pashan`, `kalyani`, Sarasbaug, etc.)
    const waterBenchGoal = waterPolys.length ? Math.round(targetBenches * 0.45) : 0;
    const waterEdges = [];
    for (let i = 0; i < waterPolys.length; i++) {
      const p = waterPolys[i].poly;
      for (let k = 0; k < p.length; k += 2) {
        const j = (k + 2) % p.length;
        const ax = p[k], az = p[k + 1], bx = p[j], bz = p[j + 1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len >= 5) waterEdges.push({ ax, az, bx, bz, len, nx: -(bz - az) / len, nz: (bx - ax) / len });
      }
    }
    for (let att = 0; att < waterBenchGoal * 14 && stats.benches < waterBenchGoal && waterEdges.length; att++) {
      const e = waterEdges[Math.floor(rng() * waterEdges.length)];
      const t = 0.2 + rng() * 0.6;
      const side = rng() < 0.5 ? 1 : -1;
      const off = 3.2 + rng() * 2.4;
      const bx = e.ax + (e.bx - e.ax) * t + e.nx * side * off;
      const bz = e.az + (e.bz - e.az) * t + e.nz * side * off;
      if (isNearPoly(waterGrid, bx, bz, 2.0)) continue;
      if (isRoadBlockedPoint(roadGrid, bx, bz, 1.8)) continue;
      if (isNearPoly(bldgGrid, bx, bz, 2.8)) continue;
      if (!canPlaceCircle(bx, bz, 14, TAG_BENCH | TAG_GAZEBO)) continue;
      const sl = slopeInfo(bx, bz, 0.9, 0.4, 1, 0);
      if (sl.dy > 0.85) continue;
      // Face toward the water edge
      const yaw = Math.atan2(e.bz - e.az, e.bx - e.ax);
      addBench(bx, bz, side > 0 ? yaw + Math.PI : yaw);
    }

    // 4b. Park benches inside `map.green`
    for (let att = 0; att < targetBenches * 16 && stats.benches < targetBenches && greenPolys.length; att++) {
      const g = greenPolys[Math.floor(rng() * Math.min(greenPolys.length, 10))];
      const bx = g.minX + rng() * (g.maxX - g.minX);
      const bz = g.minZ + rng() * (g.maxZ - g.minZ);
      if (!isInsidePolyStrict(greenGrid, bx, bz, 3.5)) continue;
      if (isRoadBlockedPoint(roadGrid, bx, bz, 1.8)) continue;
      if (isNearPoly(bldgGrid, bx, bz, 3.0)) continue;
      if (isNearPoly(waterGrid, bx, bz, 2.5)) continue;
      if (!canPlaceCircle(bx, bz, 11, TAG_BENCH | TAG_GAZEBO)) continue;
      const sl = slopeInfo(bx, bz, 0.9, 0.4, 1, 0);
      if (sl.dy > 0.85) continue;
      addBench(bx, bz, rng() * Math.PI * 2);
    }

    // 4c. Flowering garden beds & shrubs inside `map.green`
    const targetBeds = Math.round(propCount(pProps.beds, 24) * qScale);
    for (let att = 0; att < targetBeds * 16 && stats.beds < targetBeds && greenPolys.length; att++) {
      const g = greenPolys[Math.floor(rng() * Math.min(greenPolys.length, 12))];
      const fx = g.minX + rng() * (g.maxX - g.minX);
      const fz = g.minZ + rng() * (g.maxZ - g.minZ);
      if (!isInsidePolyStrict(greenGrid, fx, fz, 2.8)) continue;
      if (isRoadBlockedPoint(roadGrid, fx, fz, 1.6)) continue;
      if (isNearPoly(bldgGrid, fx, fz, 2.5)) continue;
      if (isNearPoly(waterGrid, fx, fz, 2.0)) continue;
      if (!canPlaceCircle(fx, fz, 7.5, TAG_BED | TAG_GAZEBO | TAG_BENCH)) continue;
      const sl = slopeInfo(fx, fz, 1.4, 0.7, 1, 0);
      if (sl.dy > 0.9) continue;
      addFlowerBed(fx, fz, rng() * Math.PI);
    }

    // =========================================================================
    // 5. MARKET STALLS & CAFÉ UMBRELLAS (safely OFF roads!)
    // =========================================================================
    const targetStalls = Math.round(propCount(pProps.stalls, 14) * qScale);
    const stallRoads = roads.filter((r) => r.kind === 0 && r.width >= 6.5 && r.len >= 12);
    for (let att = 0; att < targetStalls * 18 && stats.stalls < targetStalls && stallRoads.length; att++) {
      const r = stallRoads[Math.floor(rng() * stallRoads.length)];
      const t = 0.22 + rng() * 0.56;
      const side = rng() < 0.5 ? 1 : -1;
      const off = r.hw + 2.3 + rng() * 1.9;
      const sx = r.ax + r.dx * t + r.nx * side * off;
      const sz = r.az + r.dz * t + r.nz * side * off;
      if (insideFort(sx, sz, 6)) continue;
      if (nearLandmark(sx, sz, 14)) continue;
      if (isRoadBlockedPoint(roadGrid, sx, sz, 1.75)) continue;
      if (isNearPoly(bldgGrid, sx, sz, 1.6)) continue;
      if (isNearPoly(waterGrid, sx, sz, 2.0)) continue;
      if (!canPlaceCircle(sx, sz, 14, TAG_STALL | TAG_SHELTER)) continue;
      const sl = slopeInfo(sx, sz, 1.2, 0.6, 1, 0);
      if (sl.dy > 0.75) continue;
      const yaw = Math.atan2(r.dz, r.dx) + (side > 0 ? Math.PI : 0);
      addStall(sx, sz, yaw);
    }

    const targetUmbrellas = Math.round(propCount(pProps.umbrellas, 12) * qScale);
    const umbRoads = roads.filter((r) => r.width >= 5.5 && r.len >= 10);
    for (let att = 0; att < targetUmbrellas * 18 && stats.umbrellas < targetUmbrellas && umbRoads.length; att++) {
      const r = umbRoads[Math.floor(rng() * umbRoads.length)];
      const t = 0.2 + rng() * 0.6;
      const side = rng() < 0.5 ? 1 : -1;
      const off = r.hw + 2.0 + rng() * 2.2;
      const ux = r.ax + r.dx * t + r.nx * side * off;
      const uz = r.az + r.dz * t + r.nz * side * off;
      if (insideFort(ux, uz, 6)) continue;
      if (nearLandmark(ux, uz, 12)) continue;
      if (isRoadBlockedPoint(roadGrid, ux, uz, 1.65)) continue;
      if (isNearPoly(bldgGrid, ux, uz, 1.5)) continue;
      if (isNearPoly(waterGrid, ux, uz, 1.8)) continue;
      if (!canPlaceCircle(ux, uz, 9, TAG_UMBRELLA | TAG_STALL | TAG_SHELTER)) continue;
      const sl = slopeInfo(ux, uz, 0.8, 0.8, 1, 0);
      if (sl.dy > 0.75) continue;
      addUmbrella(ux, uz);
    }

    // =========================================================================
    // 6. MODERN COMMUTER BUS SHELTERS (wide arterial roads!)
    // =========================================================================
    const targetShelters = Math.round(propCount(pProps.shelters, 4) * qScale);
    const arterialRoads = roads.filter((r) => r.kind === 0 && r.width >= 9.0 && r.len >= 16);
    for (let att = 0; att < targetShelters * 28 && stats.shelters < targetShelters && arterialRoads.length; att++) {
      const r = arterialRoads[Math.floor(rng() * arterialRoads.length)];
      const t = 0.25 + rng() * 0.5;
      const side = rng() < 0.5 ? 1 : -1;
      const off = r.hw + 2.5 + rng() * 1.4;
      const bx = r.ax + r.dx * t + r.nx * side * off;
      const bz = r.az + r.dz * t + r.nz * side * off;
      if (insideFort(bx, bz, 10)) continue;
      if (nearLandmark(bx, bz, 16)) continue;
      if (isRoadBlockedPoint(roadGrid, bx, bz, 2.0)) continue;
      if (isNearPoly(bldgGrid, bx, bz, 2.1)) continue;
      if (isNearPoly(waterGrid, bx, bz, 2.5)) continue;
      if (!canPlaceCircle(bx, bz, 75, TAG_SHELTER | TAG_STALL)) continue;
      const sl = slopeInfo(bx, bz, 2.4, 0.9, 1, 0);
      if (sl.dy > 0.7) continue;
      const yaw = Math.atan2(r.dz, r.dx) + (side > 0 ? 0 : Math.PI);
      addShelter(bx, bz, yaw);
    }
  }

  // =========================================================================
  // 7. BUILD INSTANCED MESHES (<= 12 DRAW CALLS TOTAL!)
  // =========================================================================
  const created = [];
  const register = (mesh) => {
    if (mesh) {
      group.add(mesh);
      created.push(mesh);
    }
    return mesh;
  };

  // 1. Building bodies
  register(
    buildInstanced(
      THREE,
      new BoxG(1, 1, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: arch === "itGlass" ? 0.28 : 0.80,
        metalness: arch === "itGlass" ? 0.45 : Math.min(0.28, glassRatio * 0.35),
      }),
      bldBodyInst,
      { name: "Periphery_BuildingBodies" }
    )
  );

  // 2. Building roofs (pitched terracotta pyramid aligned to rectangle OR flat parapet cap)
  let roofGeom;
  if (isFlatRoof || !THREE.ConeGeometry) {
    roofGeom = new BoxG(1, 1, 1);
  } else {
    roofGeom = new ConeG(Math.SQRT1_2, 1, 4);
    if (typeof roofGeom.rotateY === "function") roofGeom.rotateY(Math.PI * 0.25);
  }
  register(
    buildInstanced(
      THREE,
      roofGeom,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: isFlatRoof ? 0.72 : 0.86,
        metalness: isFlatRoof ? 0.22 : 0.04,
      }),
      bldRoofInst,
      { name: "Periphery_BuildingRoofs" }
    )
  );

  // 3. Night window glow strips (hidden automatically in bright daylight!)
  const winTex = makeWindowTexture(THREE);
  const winMat = new BasicMat({
    color: 0xffffff,
    map: winTex || null,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const winMesh = register(
    buildInstanced(THREE, new BoxG(1, 1, 1), winMat, bldWinInst, { name: "Periphery_NightWindows" })
  );
  if (winMesh) winMesh.visible = false;

  // 4. Shared cylinders (lamp poles/arms, gazebo plinth/pillars/cornice, umbrella shafts, shelter posts)
  register(
    buildInstanced(
      THREE,
      new CylG(1, 1, 1, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0.32 }),
      polesCylInst,
      { name: "Periphery_PolesAndPillars" }
    )
  );

  // 5. Shared structural boxes (benches, stall tables/posts, shelter benches, flower bed curbs)
  register(
    buildInstanced(
      THREE,
      new BoxG(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.08 }),
      structBoxInst,
      { name: "Periphery_FurnitureBoxes" }
    )
  );

  // 6. Café umbrella canopies (octagonal cone)
  const canopyMatOpts = { color: 0xffffff, roughness: 0.88, metalness: 0.02 };
  if (THREE.DoubleSide !== undefined) canopyMatOpts.side = THREE.DoubleSide;
  register(
    buildInstanced(
      THREE,
      new ConeG(1, 1, 8),
      new THREE.MeshStandardMaterial(canopyMatOpts),
      canopiesConeInst,
      { name: "Periphery_Umbrellas" }
    )
  );

  // 7. Market stall cloth awnings
  register(
    buildInstanced(
      THREE,
      new BoxG(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 }),
      stallAwningInst,
      { name: "Periphery_StallAwnings" }
    )
  );

  // 8. Bus shelter cantilevered roofs & accent fascia
  register(
    buildInstanced(
      THREE,
      new BoxG(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.55 }),
      shelterRoofInst,
      { name: "Periphery_ShelterRoofs" }
    )
  );

  // 9. Bus shelter glass wind screens
  register(
    buildInstanced(
      THREE,
      new BoxG(1, 1, 1),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.42,
      }),
      shelterGlassInst,
      { name: "Periphery_ShelterGlass" }
    )
  );

  // 10. Ornate gazebo / chhatri domes + golden finials
  register(
    buildInstanced(
      THREE,
      new SphereG(1, 10, 7),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.18 }),
      gazeboDomeInst,
      { name: "Periphery_GazeboDomes" }
    )
  );

  // 11. Streetlamp globes (synced with getNight!)
  const lampGlobeMat = new BasicMat({ color: 0xd8d2c2 });
  const lampGlobeMesh = register(
    buildInstanced(THREE, new SphereG(1, 8, 6), lampGlobeMat, lampGlobeInst, { name: "Periphery_LampGlobes" })
  );

  // 12. Flowering garden beds & shrubs
  register(
    buildInstanced(
      THREE,
      new SphereG(1, 7, 5),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.90, metalness: 0.0 }),
      flowerBedInst,
      { name: "Periphery_FlowerBeds" }
    )
  );

  if (scene && typeof scene.add === "function") scene.add(group);
  stats.drawCalls = created.length;

  let lastNight = -1;
  function update(nightOverride) {
    const rawN = typeof nightOverride === "number" && Number.isFinite(nightOverride) ? nightOverride : getNight();
    const night = Math.max(0, Math.min(1, Number(rawN) || 0));
    if (Math.abs(night - lastNight) < 0.008) return;
    lastNight = night;

    if (winMesh) {
      const show = night > 0.04;
      winMesh.visible = show;
      if (show) {
        winMat.opacity = Math.min(0.92, (night - 0.04) * 1.15);
      }
    }
    if (lampGlobeMesh && lampGlobeMat.color && typeof lampGlobeMat.color.setHex === "function") {
      const glowTarget = arch === "itGlass" ? 0xfff0cc : 0xffcf6e;
      lampGlobeMat.color.setHex(lerpColor(0xcfc9ba, glowTarget, night));
    }
  }

  // Initial sync with current time of day
  update();

  return { group, update, stats };
}

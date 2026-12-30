// City integration hook for Pune 3D realistic trees & Wind control.
// Replaces both Prop_Tree_* instanced props AND Grounds_Trees* (Fort garden)
// using their EXACT real world positions, scales, and rotations, with 3-tier LOD.
// Zero extra downloads: uses viewer.js's bundled Three.js classes!

import { createWindController, WIND_PRESETS } from "./wind.js?v=45.12";
import { createCityForest } from "./forest.js?v=45.12";
import { createUnderstory } from "./understory.js?v=45.15";
import { getDistrictProfile } from "../periphery/profiles.js?v=46.0";

const SPECIES_KEYS = ["neem", "peepal", "banyan", "raintree", "gulmohar", "palm"];
const DEFAULT_TREE_PROFILE = {
  weights: { neem: 0.30, peepal: 0.14, banyan: 0.08, raintree: 0.24, gulmohar: 0.16, palm: 0.08 },
  heightMult: 1.0,
  peripheryExtra: 0,
};

function resolvePlace(explicit) {
  if (typeof explicit === "string" && explicit.trim()) return explicit.trim().toLowerCase();
  try {
    const hash = typeof location !== "undefined" ? (location.hash || "").replace(/^#/, "") : "";
    const hm = /(?:^|&)place=([^&]+)/i.exec(hash);
    if (hm && hm[1]) return decodeURIComponent(hm[1]).trim().toLowerCase();
    const search = typeof location !== "undefined" ? (location.search || "") : "";
    const sp = new URLSearchParams(search).get("place");
    if (sp && sp.trim()) return sp.trim().toLowerCase();
  } catch {}
  return "oldcity";
}

function getSafeTreeProfile(place) {
  try {
    const p = typeof getDistrictProfile === "function" ? getDistrictProfile(place) : null;
    if (p?.trees) {
      return {
        weights: { ...DEFAULT_TREE_PROFILE.weights, ...(p.trees.weights || {}) },
        heightMult: Number.isFinite(p.trees.heightMult) ? Math.max(0.7, Math.min(1.5, p.trees.heightMult)) : 1.0,
        peripheryExtra: Number.isFinite(p.trees.peripheryExtra) ? Math.max(0, Math.round(p.trees.peripheryExtra)) : 0,
      };
    }
  } catch (e) {
    console.warn("tree profile fallback:", e);
  }
  return DEFAULT_TREE_PROFILE;
}

function seedFromString(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickSpeciesWeighted(r, weights, allowPalm = false, roundBias = false) {
  const keys = allowPalm ? SPECIES_KEYS : SPECIES_KEYS.filter((k) => k !== "palm");
  let total = 0;
  const vals = keys.map((k) => {
    let w = Math.max(0, Number(weights?.[k]) || 0);
    if (roundBias) {
      if (k === "peepal" || k === "neem" || k === "raintree" || k === "banyan") w *= 1.35;
      else if (k === "gulmohar") w *= 0.4;
    }
    total += w;
    return w;
  });
  if (total <= 1e-6) return r < 0.4 ? "neem" : r < 0.7 ? "raintree" : "peepal";
  let acc = 0;
  const target = Math.min(0.999999, Math.max(0, r)) * total;
  for (let i = 0; i < keys.length; i++) {
    acc += vals[i];
    if (target <= acc) return keys[i];
  }
  return keys[keys.length - 1];
}

function applyHeightMult(vSz, species, heightMult, isFortBanyan) {
  if (isFortBanyan) return vSz;
  const h = Math.max(0.7, Math.min(1.5, heightMult || 1.0));
  vSz.sy *= h;
  vSz.sx *= 1 + (h - 1) * (species === "palm" ? 0.45 : 0.72);
  return vSz;
}

function polyBounds(p) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i], z = p[i + 1];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return { x0, x1, z0, z1, p };
}

function makeTerrainSampler(ter) {
  if (!ter?.h?.length || !ter.nx || !ter.nz || !ter.cell) return () => 0;
  const { x0, z0, cell, nx, nz, h } = ter;
  return (x, z) => {
    const fx = (x - x0) / cell, fz = (z - z0) / cell;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 0;
    const ix = Math.floor(fx), iz = Math.floor(fz), ax = fx - ix, az = fz - iz;
    return (h[iz * nx + ix] * (1 - ax) + h[iz * nx + ix + 1] * ax) * (1 - az)
      + (h[(iz + 1) * nx + ix] * (1 - ax) + h[(iz + 1) * nx + ix + 1] * ax) * az;
  };
}

function buildPeripheryExtras(mapData, existingPlacements, stairSegs, treeCfg, resolvedPlace, lowQuality, fortPoly) {
  const target = Math.round((treeCfg.peripheryExtra || 0) * (lowQuality ? 0.5 : 1.0));
  if (target <= 0 || !mapData) return [];

  const rng = rngOf(seedFromString(resolvedPlace) ^ 0x9e3779b9);
  const groundY = makeTerrainSampler(mapData.terrain);
  const hasTerrain = !!mapData.terrain?.h?.length;
  const isOldCity = resolvedPlace === "oldcity";

  const CELL = 36;
  const keyOf = (cx, cz) => `${cx},${cz}`;
  const addRect = (grid, x0, z0, x1, z1, item) => {
    const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL);
    const cz0 = Math.floor(z0 / CELL), cz1 = Math.floor(z1 / CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const k = keyOf(cx, cz);
        let arr = grid.get(k);
        if (!arr) { arr = []; grid.set(k, arr); }
        arr.push(item);
      }
    }
  };

  // Spatial grid for buildings (padded 2.2 m so trunks/canopies stay clear of facades)
  const BLD_PAD = 2.2;
  const bldGrid = new Map();
  let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
  for (const raw of mapData.buildings || []) {
    if (!raw || raw.length < 6) continue;
    const b = polyBounds(raw);
    addRect(bldGrid, b.x0 - BLD_PAD, b.z0 - BLD_PAD, b.x1 + BLD_PAD, b.z1 + BLD_PAD, b);
    if (b.x0 < bx0) bx0 = b.x0;
    if (b.x1 > bx1) bx1 = b.x1;
    if (b.z0 < bz0) bz0 = b.z0;
    if (b.z1 > bz1) bz1 = b.z1;
  }

  // Spatial grid for roads (padded halfW + 2.0 m)
  const roadGrid = new Map();
  for (const r of mapData.roads || []) {
    if (!r || r.length < 4) continue;
    const [ax, az, bx, bz, w] = r;
    const pad = (w || 4) * 0.5 + 2.0;
    const item = { ax, az, bx, bz, padSq: pad * pad };
    addRect(
      roadGrid,
      Math.min(ax, bx) - pad,
      Math.min(az, bz) - pad,
      Math.max(ax, bx) + pad,
      Math.max(az, bz) + pad,
      item,
    );
    if (Math.min(ax, bx) < bx0) bx0 = Math.min(ax, bx);
    if (Math.max(ax, bx) > bx1) bx1 = Math.max(ax, bx);
    if (Math.min(az, bz) < bz0) bz0 = Math.min(az, bz);
    if (Math.max(az, bz) > bz1) bz1 = Math.max(az, bz);
  }

  if (bx0 > bx1 || bz0 > bz1) return [];

  // Water polygons
  const waters = (mapData.water || []).filter((w) => w && w.length >= 6).map(polyBounds);
  const waterGrid = new Map();
  for (const w of waters) addRect(waterGrid, w.x0 - 1.5, w.z0 - 1.5, w.x1 + 1.5, w.z1 + 1.5, w);

  // Green parks
  const greens = (mapData.green || []).filter((g) => g && g.length >= 6).map((g) => {
    const b = polyBounds(g);
    b.area = Math.max(1, (b.x1 - b.x0) * (b.z1 - b.z0));
    return b;
  });

  // Tree spacing grid (7.5 m min spacing so trees never clump on top of each other)
  const MIN_SPACE = 7.5;
  const MIN_SPACE_SQ = MIN_SPACE * MIN_SPACE;
  const treeGrid = new Map();
  const markTree = (x, z) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const k = keyOf(cx, cz);
    let arr = treeGrid.get(k);
    if (!arr) { arr = []; treeGrid.set(k, arr); }
    arr.push([x, z]);
  };
  for (const t of existingPlacements) markTree(t.x, t.z);

  const tooCloseToTree = (x, z) => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const arr = treeGrid.get(keyOf(cx + dx, cz + dz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const ex = arr[i][0] - x, ez = arr[i][1] - z;
          if (ex * ex + ez * ez < MIN_SPACE_SQ) return true;
        }
      }
    }
    return false;
  };

  const inAnyBld = (x, z) => {
    const arr = bldGrid.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (x < b.x0 - BLD_PAD || x > b.x1 + BLD_PAD || z < b.z0 - BLD_PAD || z > b.z1 + BLD_PAD) continue;
      if (inPoly(x, z, b.p)) return true;
      // Extra corner clearance around building edges for canopy spread
      const p = b.p;
      for (let j = 0; j < p.length; j += 2) {
        const n = (j + 2) % p.length;
        if (distToSegSq(x, z, p[j], p[j + 1], p[n], p[n + 1]) < BLD_PAD * BLD_PAD) return true;
      }
    }
    return false;
  };

  const onAnyRoad = (x, z) => {
    const arr = roadGrid.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const r = arr[i];
      if (distToSegSq(x, z, r.ax, r.az, r.bx, r.bz) < r.padSq) return true;
    }
    return false;
  };

  const inAnyWater = (x, z) => {
    const arr = waterGrid.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const w = arr[i];
      if (x < w.x0 - 1.5 || x > w.x1 + 1.5 || z < w.z0 - 1.5 || z > w.z1 + 1.5) continue;
      if (inPoly(x, z, w.p)) return true;
    }
    return false;
  };

  const onStairs = (x, z) => stairSegs.length > 0 && stairSegs.some(([ax, az, bx, bz]) => distToSegSq(x, z, ax, az, bx, bz) < 36);

  const extras = [];
  let eIdx = 0;
  const tryPlace = (x, z, palmBoost = 1.0) => {
    if (isOldCity && (inPoly(x, z, fortPoly) || (x > -105 && x < 105 && z > -210 && z < -62))) return false;
    if (inAnyWater(x, z) || inAnyBld(x, z) || onAnyRoad(x, z) || onStairs(x, z)) return false;
    if (tooCloseToTree(x, z)) return false;
    const y = groundY(x, z);
    if (hasTerrain) {
      if (y < -2.0 || y > 90) return false;
      // Skip sheer cliff faces
      const gx = Math.abs(groundY(x + 2.5, z) - groundY(x - 2.5, z));
      const gz = Math.abs(groundY(x, z + 2.5) - groundY(x, z - 2.5));
      if (gx > 2.8 || gz > 2.8) return false;
    }
    const r = rng();
    const w = palmBoost === 1.0
      ? treeCfg.weights
      : { ...treeCfg.weights, palm: (treeCfg.weights.palm || 0) * palmBoost };
    const species = pickSpeciesWeighted(r, w, true, false);
    const vSz = applyHeightMult(variedSize(rng(), rng(), species, false), species, treeCfg.heightMult, false);
    if (stairSegs.length && stairSegs.some(([ax, az, bx, bz]) => distToSegSq(x, z, ax, az, bx, bz) < 56)) {
      vSz.sx *= 0.68;
      vSz.sy *= 0.80;
    }
    const seed = 9000 + eIdx++;
    extras.push({
      x, y, z, species,
      scale: 1,
      sx: vSz.sx,
      sy: vSz.sy,
      rot: rng() * Math.PI * 2,
      leanX: (hashRand(seed + 13) - 0.5) * 0.05,
      leanZ: (hashRand(seed + 19) - 0.5) * 0.05,
      tint: LEAF_TINTS[seed % LEAF_TINTS.length],
    });
    markTree(x, z);
    return true;
  };

  // Pool A: Park / garden groves (mapData.green) — up to ~35% of target
  const parkCap = Math.round(target * 0.35);
  if (greens.length && parkCap > 0) {
    const totalArea = greens.reduce((s, g) => s + g.area, 0) || 1;
    let attempts = 0;
    const maxAttempts = parkCap * 16;
    while (extras.length < parkCap && attempts++ < maxAttempts) {
      let pick = rng() * totalArea;
      let g = greens[0];
      for (let i = 0; i < greens.length; i++) {
        pick -= greens[i].area;
        if (pick <= 0) { g = greens[i]; break; }
      }
      const x = g.x0 + rng() * (g.x1 - g.x0);
      const z = g.z0 + rng() * (g.z1 - g.z0);
      if (!inPoly(x, z, g.p)) continue;
      tryPlace(x, z, 1.15);
    }
  }

  // Pool B: Riverside & lakefront dry banks (mapData.water) — up to ~25% more
  const waterCap = extras.length + Math.round(target * 0.25);
  if (waters.length && extras.length < waterCap) {
    const segs = [];
    for (const w of waters) {
      const p = w.p;
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length;
        const ax = p[i], az = p[i + 1], bx = p[j], bz = p[j + 1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len >= 5) segs.push([ax, az, bx, bz, len]);
      }
    }
    if (segs.length) {
      let attempts = 0;
      const maxAttempts = Math.round(target * 0.25) * 18;
      while (extras.length < waterCap && attempts++ < maxAttempts) {
        const [ax, az, bx, bz, len] = segs[(rng() * segs.length) | 0];
        const t = rng();
        const px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        const dist = 3.2 + rng() * 9.5;
        const side = rng() < 0.5 ? 1 : -1;
        if (!tryPlace(px + nx * side * dist, pz + nz * side * dist, 1.5)) {
          tryPlace(px - nx * side * dist, pz - nz * side * dist, 1.5);
        }
      }
    }
  }

  // Pool C: Outer-ring perimeter groves filling sparse edges of the district
  const cx = (bx0 + bx1) * 0.5;
  const cz = (bz0 + bz1) * 0.5;
  const rx = Math.max(120, (bx1 - bx0) * 0.52);
  const rz = Math.max(120, (bz1 - bz0) * 0.52);
  let outerAttempts = 0;
  const maxOuterAttempts = (target - extras.length) * 28 + 200;
  while (extras.length < target && outerAttempts++ < maxOuterAttempts) {
    const ang = rng() * Math.PI * 2;
    // Bias strongly toward outer ring (0.42 .. 1.06) while allowing a few mid-ring pocket groves
    const rad = rng() < 0.85 ? 0.42 + rng() * 0.64 : 0.20 + rng() * 0.35;
    const x = cx + Math.cos(ang) * rx * rad;
    const z = cz + Math.sin(ang) * rz * rad;
    tryPlace(x, z, 1.0);
  }

  return extras;
}

function hashRand(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function inPoly(x, z, p) {
  if (!p || p.length < 6) return false;
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  }
  return c;
}

const LEAF_TINTS = [0xffffff, 0xf3f7e8, 0xe8f0d8, 0xfbf4df, 0xe2ecdc, 0xf0f4e4];

function variedSize(r1, r2, species, isFortBanyan) {
  if (isFortBanyan) return { sx: 1.42, sy: 1.28 };
  if (species === "palm") {
    // Palms vary strongly in trunk height (young vs towering coconut palms)
    const sy = r1 < 0.28 ? 0.62 + r2 * 0.20 : r1 < 0.72 ? 0.90 + r2 * 0.28 : 1.24 + r2 * 0.38;
    return { sx: 0.86 + sy * 0.14, sy };
  }
  // Natural multi-age mix: short young (~22%), medium mature (~50%), tall (~23%), grand giants (~5%)
  let sy, sx;
  if (r1 < 0.22)      { sy = 0.58 + r2 * 0.18; sx = 0.68 + r2 * 0.18; }
  else if (r1 < 0.72) { sy = 0.86 + r2 * 0.28; sx = 0.88 + r2 * 0.27; }
  else if (r1 < 0.95) { sy = 1.20 + r2 * 0.26; sx = 1.10 + r2 * 0.24; }
  else                { sy = 1.48 + r2 * 0.20; sx = 1.26 + r2 * 0.22; }
  if (species === "banyan" || species === "raintree") sx *= 1.10;
  return { sx, sy };
}

function distToSegSq(px, pz, ax, az, bx, bz) {
  const lx = bx - ax, lz = bz - az;
  const h = Math.max(0, Math.min(1, ((px - ax) * lx + (pz - az) * lz) / (lx * lx + lz * lz || 1e-9)));
  const dx = px - (ax + lx * h), dz = pz - (az + lz * h);
  return dx * dx + dz * dz;
}

export function initCityTrees(THREE, scene, camera, propsData, mapData, oldPropMeshes, oldGroundTreeMeshes, sunDir, sunLight, trafficGraph, place) {
  const resolvedPlace = resolvePlace(place);
  const isOldCity = resolvedPlace === "oldcity";
  const treeCfg = getSafeTreeProfile(resolvedPlace);
  const lowQuality = window.__river?.quality === "low" || matchMedia("(pointer: coarse)").matches;
  const wind = createWindController(THREE);
  const placements = [];
  const fortPoly = mapData?.fort || [];

  // Collect steep hill-stair edges (e.g. Parvati steps) so tree crowns never cover or intersect climbing walkers
  const stairSegs = [];
  if (trafficGraph?.nodes && trafficGraph?.ea) {
    const tn = trafficGraph.nodes;
    for (let i = 0; i < trafficGraph.ea.length; i++) {
      const a = trafficGraph.ea[i], b = trafficGraph.eb[i];
      if (Math.abs(tn[b * 3 + 1] - tn[a * 3 + 1]) > 1.2) {
        stairSegs.push([tn[a * 3], tn[a * 3 + 2], tn[b * 3], tn[b * 3 + 2]]);
      }
    }
  }
  const nearStairs = (x, z) => stairSegs.some(([ax, az, bx, bz]) => distToSegSq(x, z, ax, az, bx, bz) < 28);

  // 1. Collect all Prop_Tree_* positions from wada_props.json (exact same coordinates!)
  let idx = 0, fortBanyanPlaced = false;
  if (propsData) {
    for (const [name, list] of Object.entries(propsData)) {
      if (!/^Prop_Tree_/.test(name) || !list?.length) continue;
      const isPalm = /palm/i.test(name);
      const isRound = /round/i.test(name);
      for (const [bx, by, bz, rot, sx, sy, sz] of list) {
        const x = bx, y = bz, z = -by; // Blender -> Three.js Y-up
        const r = hashRand(idx++);
        const insideFort = inPoly(x, z, fortPoly) || (isOldCity && x > -105 && x < 105 && z > -210 && z < -62);
        let species;
        if (isPalm) {
          species = "palm";
        } else if (insideFort) {
          // Fort garden: mainly neem, peepal and rain tree, one large banyan
          if (!fortBanyanPlaced && r < 0.25) { species = "banyan"; fortBanyanPlaced = true; }
          else species = r < 0.45 ? "neem" : r < 0.75 ? "peepal" : "raintree";
        } else if (isRound) {
          species = pickSpeciesWeighted(r, treeCfg.weights, false, true);
        } else {
          species = pickSpeciesWeighted(r, treeCfg.weights, false, false);
        }
        const isFortBanyan = species === "banyan" && insideFort;
        const vSz = applyHeightMult(variedSize(hashRand(idx + 31), hashRand(idx + 53), species, isFortBanyan), species, treeCfg.heightMult, isFortBanyan);
        // Keep canopies from draping across steep hill staircases (e.g. Parvati steps)
        if (stairSegs.length && nearStairs(x, z)) {
          vSz.sx *= 0.62;
          vSz.sy *= 0.78;
        }
        const baseScale = sy || 1;
        placements.push({
          x, y, z, species,
          scale: baseScale,
          sx: vSz.sx,
          sy: vSz.sy,
          rot: rot || r * Math.PI * 2,
          leanX: (hashRand(idx + 13) - 0.5) * 0.05,
          leanZ: (hashRand(idx + 19) - 0.5) * 0.05,
          tint: LEAF_TINTS[idx % LEAF_TINTS.length],
        });
      }
    }
  }

  // 2. Also add Fort garden trees derived from Grounds_Trees* bounding clusters (if present)
  let gIdx = 0;
  for (const gm of oldGroundTreeMeshes || []) {
    gm.updateWorldMatrix(true, false);
    const pos = gm.geometry?.attributes?.position;
    if (!pos) continue;
    // Cluster vertices into tree positions (minimum spacing 6.5 m)
    const found = [];
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 1200))) {
      p.fromBufferAttribute(pos, i).applyMatrix4(gm.matrixWorld);
      if (p.y < 0.2 || p.y > 4.5) continue;
      if (!found.some((f) => (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < 42)) {
        found.push({ x: p.x, z: p.z });
      }
    }
    for (const f of found.slice(0, 60)) {
      const r = hashRand(500 + gIdx++);
      const insideFort = inPoly(f.x, f.z, fortPoly);
      let species;
      if (insideFort && !fortBanyanPlaced) { species = "banyan"; fortBanyanPlaced = true; }
      else if (insideFort) species = r < 0.42 ? "neem" : r < 0.70 ? "peepal" : r < 0.90 ? "raintree" : "gulmohar";
      else species = pickSpeciesWeighted(r, treeCfg.weights, false, false);
      const isFortBanyan = species === "banyan" && insideFort;
      const vSz = applyHeightMult(variedSize(hashRand(gIdx + 41), hashRand(gIdx + 67), species, isFortBanyan), species, treeCfg.heightMult, isFortBanyan);
      placements.push({
        x: f.x, y: 0, z: f.z, species,
        scale: 1,
        sx: vSz.sx,
        sy: vSz.sy,
        rot: r * Math.PI * 2,
        leanX: (hashRand(gIdx + 21) - 0.5) * 0.04,
        leanZ: (hashRand(gIdx + 29) - 0.5) * 0.04,
        tint: LEAF_TINTS[gIdx % LEAF_TINTS.length],
      });
    }
  }

  // 3. Populate district-authentic outer-ring, park (green), and riverside/lakefront (water) trees
  const extraTrees = buildPeripheryExtras(mapData, placements, stairSegs, treeCfg, resolvedPlace, lowQuality, fortPoly);
  for (const t of extraTrees) placements.push(t);

  if (!placements.length) return null;

  const forest = createCityForest(THREE, scene, placements, { wind, lowQuality });
  forest.forceLOD(camera.position);

  // Subtle wind-swaying grass tufts & flowering shrubs along riverbanks, garden edges, and tree bases
  let understory = null;
  try { understory = createUnderstory(THREE, scene, wind, mapData, placements, stairSegs, lowQuality); }
  catch (e) { console.warn("understory skipped:", e); }

  // Hide old flat-blob trees ONLY after realistic trees built successfully
  for (const m of oldPropMeshes || []) m.visible = false;
  for (const m of oldGroundTreeMeshes || []) m.visible = false;

  // Add Wind control (Calm / Breeze / Windy / Storm) cleanly inside #wadaWind slot (docked by scifi_hud.js)
  addWindControl(wind);

  console.info(`trees [${resolvedPlace}]: ${placements.length} trees (+${extraTrees.length} periphery/park/water, hMult=${treeCfg.heightMult.toFixed(2)}, lowQ=${lowQuality})`);
  return {
    forest,
    wind,
    count: placements.length,
    extraCount: extraTrees.length,
    place: resolvedPlace,
    update(dt) {
      forest.update(dt, camera.position, sunDir, sunLight?.color);
    },
  };
}

function addWindControl(wind) {
  if (document.getElementById("wadaWind")) return;
  const sel = document.createElement("select");
  sel.id = "wadaWind";
  sel.title = "Wind strength";
  sel.setAttribute("aria-label", "Wind strength");
  sel.style.cssText = "position:fixed;right:12px;top:172px;z-index:1;background:rgba(30,26,22,.82);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:5px 8px;font-size:12px;font-family:inherit";
  for (const [key, cfg] of Object.entries(WIND_PRESETS)) {
    sel.add(new Option("Wind: " + cfg.label, key, false, key === wind.preset));
  }
  sel.addEventListener("change", () => wind.setPreset(sel.value));
  document.body.appendChild(sel);
}

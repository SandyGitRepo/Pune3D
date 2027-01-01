// City integration hook for Pune 3D realistic trees & Wind control.
// Replaces both Prop_Tree_* instanced props AND Grounds_Trees* (Fort garden)
// using their EXACT real world positions, scales, and rotations, with 3-tier LOD.
// Zero extra downloads: uses viewer.js's bundled Three.js classes!

import { createWindController, WIND_PRESETS } from "./wind.js?v=47.0";
import { createCityForest } from "./forest.js?v=47.0";
import { createUnderstory } from "./understory.js?v=47.0";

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
  if (species === "banyan" || species === "raintree" || species === "tamarind") sx *= 1.10;
  if (species === "ashoka") sx *= 0.8;
  return { sx, sy };
}

function distToSegSq(px, pz, ax, az, bx, bz) {
  const lx = bx - ax, lz = bz - az;
  const h = Math.max(0, Math.min(1, ((px - ax) * lx + (pz - az) * lz) / (lx * lx + lz * lz || 1e-9)));
  const dx = px - (ax + lx * h), dz = pz - (az + lz * h);
  return dx * dx + dz * dz;
}

export function initCityTrees(THREE, scene, camera, propsData, mapData, oldPropMeshes, oldGroundTreeMeshes, sunDir, sunLight, trafficGraph) {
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
        const insideFort = inPoly(x, z, fortPoly) || (x > -105 && x < 105 && z > -210 && z < -62);
        let species;
        if (isPalm) {
          species = "palm";
        } else if (insideFort) {
          // Fort garden: mainly neem, peepal and rain tree, one large banyan
          if (!fortBanyanPlaced && r < 0.25) { species = "banyan"; fortBanyanPlaced = true; }
          else species = r < 0.45 ? "neem" : r < 0.75 ? "peepal" : "raintree";
        } else if (isRound) {
          species = r < 0.32 ? "peepal" : r < 0.60 ? "neem" : r < 0.74 ? "raintree" : r < 0.88 ? "mango" : "ashoka";
        } else {
          // Pune street/garden mix: 11 species
          species = r < 0.24 ? "neem" : r < 0.40 ? "raintree" : r < 0.52 ? "gulmohar" : r < 0.60 ? "peepal"
            : r < 0.65 ? "banyan" : r < 0.75 ? "mango" : r < 0.82 ? "tamarind" : r < 0.87 ? "palash"
            : r < 0.93 ? "amaltas" : "ashoka";
        }
        const isFortBanyan = species === "banyan" && insideFort;
        const vSz = variedSize(hashRand(idx + 31), hashRand(idx + 53), species, isFortBanyan);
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
      else species = r < 0.36 ? "neem" : r < 0.58 ? "peepal" : r < 0.74 ? "raintree" : r < 0.84 ? "gulmohar" : r < 0.93 ? "mango" : "ashoka";
      const vSz = variedSize(hashRand(gIdx + 41), hashRand(gIdx + 67), species, species === "banyan" && insideFort);
      placements.push({
        x: f.x, y: window.__groundH ? window.__groundH(f.x, f.z) : 0, z: f.z, species,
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

  console.info(`trees: replaced ${placements.length} trees (11 Pune species, 3-tier LOD, lowQ=${lowQuality})`);
  return {
    forest,
    wind,
    count: placements.length,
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

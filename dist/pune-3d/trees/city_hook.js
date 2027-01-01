// City integration hook for Pune 3D realistic trees & Wind control.
// Replaces both Prop_Tree_* instanced props AND Grounds_Trees* (Fort garden)
// using their EXACT real world positions, scales, and rotations, with 3-tier LOD.
// Zero extra downloads: uses viewer.js's bundled Three.js classes!

import { createWindController, WIND_PRESETS } from "./wind.js?v=51.1";
import { createCityForest } from "./forest.js?v=51.2";
import { createUnderstory } from "./understory.js?v=47.2";
import { loadTreeGenSpecies } from "./treegen.js?v=51.1";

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

// Species height/spread character relative to the TreeGen base mesh (different lengths per species).
const SPECIES_SIZE = {
  neem: [1.0, 1.0], peepal: [1.08, 1.05], banyan: [1.05, 1.22], raintree: [1.0, 1.25], gulmohar: [0.92, 1.12],
  mango: [0.95, 1.05], tamarind: [1.12, 1.12], palash: [0.85, 0.9], amaltas: [0.88, 0.85], ashoka: [1.0, 0.8],
};

function variedSize(r1, r2, species, isFortBanyan) {
  if (isFortBanyan) return { sx: 1.42, sy: 1.28 };
  if (species === "palm") {
    // Palms vary strongly in trunk height (young vs towering coconut palms)
    const sy = r1 < 0.25 ? 0.55 + r2 * 0.22 : r1 < 0.68 ? 0.86 + r2 * 0.30 : 1.20 + r2 * 0.50;
    return { sx: 0.86 + sy * 0.14, sy };
  }
  // Wide multi-age mix: saplings (~10%), young (~18%), mature (~42%), tall (~22%), grand old giants (~8%)
  let sy, sx;
  const r3 = (r1 * 7.31 + r2 * 3.17) % 1;
  if (r1 < 0.10)      { sy = 0.42 + r2 * 0.14; sx = 0.50 + r3 * 0.16; }
  else if (r1 < 0.28) { sy = 0.60 + r2 * 0.20; sx = 0.66 + r3 * 0.22; }
  else if (r1 < 0.70) { sy = 0.84 + r2 * 0.32; sx = 0.82 + r3 * 0.36; }
  else if (r1 < 0.92) { sy = 1.18 + r2 * 0.30; sx = 1.04 + r3 * 0.32; }
  else                { sy = 1.50 + r2 * 0.32; sx = 1.28 + r3 * 0.30; }
  const k = SPECIES_SIZE[species] || [1, 1];
  return { sx: sx * k[1], sy: sy * k[0] };
}

// ---- Which species suit which map and which spot ----
const PLACE_ID = (() => {
  try {
    const m = /(?:^|[#&])place=([\w-]+)/.exec(location.hash);
    return (m && m[1]) || new URLSearchParams(location.search).get("place") || "oldcity";
  } catch { return "oldcity"; }
})();

// Base mix per map (weights). Pune character: old-city temples and wadas, cantonment avenues,
// riverside gardens, campus woods and the dry Deccan hills (Vetal, Pashan, Parvati).
const PLACE_MIX = {
  oldcity:    { neem: 26, peepal: 18, banyan: 6, raintree: 10, gulmohar: 12, mango: 10, tamarind: 8, amaltas: 6, palash: 2, palm: 2 },
  phule:      { neem: 26, peepal: 18, banyan: 6, tamarind: 12, mango: 12, gulmohar: 10, amaltas: 8, raintree: 6, palm: 2 },
  deccan:     { raintree: 22, gulmohar: 18, neem: 16, peepal: 10, amaltas: 12, banyan: 6, mango: 8, tamarind: 4, palm: 4 },
  coep:       { raintree: 22, neem: 18, peepal: 12, banyan: 10, gulmohar: 12, amaltas: 8, mango: 8, tamarind: 6, palm: 4 },
  camp:       { raintree: 26, gulmohar: 18, neem: 16, amaltas: 12, peepal: 8, banyan: 6, mango: 6, palm: 8 },
  east:       { raintree: 22, gulmohar: 18, neem: 18, amaltas: 12, peepal: 8, mango: 8, banyan: 4, palm: 10 },
  wanowrie:   { gulmohar: 20, neem: 22, raintree: 16, amaltas: 14, mango: 8, peepal: 6, tamarind: 4, palm: 10 },
  kalyani:    { gulmohar: 20, amaltas: 16, raintree: 16, neem: 18, peepal: 6, mango: 6, palm: 18 },
  bund:       { raintree: 26, banyan: 14, peepal: 14, neem: 14, gulmohar: 10, amaltas: 8, mango: 4, palm: 10 },
  agakhan:    { raintree: 20, neem: 18, mango: 14, gulmohar: 12, amaltas: 8, banyan: 6, peepal: 6, tamarind: 4, palm: 12 },
  university: { raintree: 20, neem: 18, banyan: 12, tamarind: 10, mango: 12, peepal: 8, gulmohar: 8, palash: 6, amaltas: 6 },
  south:      { neem: 20, mango: 16, tamarind: 16, palash: 14, peepal: 8, banyan: 6, gulmohar: 8, amaltas: 8, raintree: 4 },
  ftii:       { neem: 18, palash: 18, tamarind: 16, mango: 14, amaltas: 10, banyan: 6, gulmohar: 8, peepal: 6, raintree: 4 },
  pashan:     { palash: 18, neem: 18, tamarind: 16, mango: 14, amaltas: 10, banyan: 8, peepal: 6, gulmohar: 6, raintree: 4 },
};
// Spot multipliers: riverside, along a road (avenue trees), open ground / hill slope.
const NEAR_WATER = { raintree: 2.2, banyan: 2.4, peepal: 1.8, palm: 1.5, tamarind: 0.6, palash: 0.3, amaltas: 0.6 };
const ROADSIDE   = { raintree: 1.8, gulmohar: 1.9, neem: 1.4, amaltas: 1.6, peepal: 0.9, banyan: 0.5, tamarind: 0.6, palash: 0.35, mango: 0.7, palm: 0.8 };
const HILLSIDE   = { palash: 2.6, tamarind: 1.9, neem: 1.3, mango: 1.2, amaltas: 1.3, raintree: 0.4, gulmohar: 0.6, banyan: 0.5, peepal: 0.6, palm: 0.15 };

function makeSpotSampler(mapData) {
  // 24 m grid of road segments for quick nearest-road tests
  const CELL = 24, grid = new Map();
  const key = (i, j) => i * 73856093 ^ j * 19349663;
  for (const r of mapData?.roads || []) {
    const [x1, z1, x2, z2, w] = r;
    const i0 = Math.floor(Math.min(x1, x2) / CELL), i1 = Math.floor(Math.max(x1, x2) / CELL);
    const j0 = Math.floor(Math.min(z1, z2) / CELL), j1 = Math.floor(Math.max(z1, z2) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(r);
    }
  }
  const water = (mapData?.water || []).filter((p) => p && p.length >= 6);
  const waterBoxes = water.map((p) => {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); }
    return [a, b, c, d];
  });
  const nearWater = (x, z, R) => {
    for (let w = 0; w < water.length; w++) {
      const [a, b, c, d] = waterBoxes[w];
      if (x < a - R || x > b + R || z < c - R || z > d + R) continue;
      if (inPoly(x, z, water[w])) return true;
      const p = water[w];
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if (distToSegSq(x, z, p[j], p[j + 1], p[i], p[i + 1]) < R * R) return true;
      }
    }
    return false;
  };
  const roadDist = (x, z) => {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    let best = 1e9;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      for (const r of grid.get(key(i + di, j + dj)) || []) {
        const d = Math.sqrt(distToSegSq(x, z, r[0], r[1], r[2], r[3])) - (r[4] || 6) / 2;
        if (d < best) best = d;
      }
    }
    return best;
  };
  const gh = window.__groundH;
  const t = mapData?.terrain;
  let baseH = 0;
  if (t?.h?.length) { const s = [...t.h].filter(Number.isFinite).sort((p, q) => p - q); baseH = s[Math.floor(s.length * 0.4)] || 0; }
  return (x, z, y) => {
    const h = gh ? gh(x, z) : y || 0;
    return { water: water.length ? nearWater(x, z, 30) : false, road: roadDist(x, z) < 9, hill: h - baseH > 14 };
  };
}

// One-off hero trees recreated from real photos, at their real spots. They replace the
// generic tree props within `clear` metres.
const HERO_TREES = {
  // Old banyan/fig on Shivaji Road outside Shaniwar Wada's east wall, 12 m south of the
  // north-east bastion (Sandeep's Street View photo, Dec 2025). Replaces Prop_Tree_broad_9. Trunk stands just inside the fort railing (x 85.2), between it and the
  // wall (x 74.7): Shivaji Road's carriageway starts at x 81.4 in the map data and parked cars line the kerb,
  // so anything east of the railing would sit on the road.
  oldcity: [{ key: "wadabanyan", x: 80.6, z: -54.7, rot: 5.34, clear: 7.5, scale: 1 }],
};

// Street trees added from the same Street View spot looking south down Shivaji Road:
// a big neem and a slim leaning tree on the shop side, a dense canopy along the fort side.
const STREET_TREES = {
  oldcity: [
    { species: "neem", x: 97.6, z: -36.5, sx: 1.25, sy: 1.2 },
    { species: "amaltas", x: 97.2, z: -43.5, sx: 0.7, sy: 1.05, leanX: 0.09 },
    { species: "raintree", x: 81.5, z: -14, sx: 1.15, sy: 1.05 },
    { species: "neem", x: 81.2, z: -4, sx: 1.2, sy: 1.15 },
    { species: "peepal", x: 81.8, z: 6, sx: 1.1, sy: 1.1 },
    { species: "raintree", x: 82.0, z: 17, sx: 1.2, sy: 1.0 },
  ],
};

function addHeroTrees(THREE, scene, wind, heroes) {
  const group = new THREE.Group();
  group.name = "HeroTrees";
  scene.add(group);
  const dummy = new THREE.Object3D();
  for (const h of heroes) {
    loadTreeGenSpecies(THREE, wind, h.key).then((r) => {
      const y = window.__groundH ? window.__groundH(h.x, h.z) : 0;
      dummy.position.set(h.x, y - 0.05, h.z);
      dummy.rotation.set(0, h.rot || 0, 0);
      dummy.scale.setScalar(h.scale || 1);
      dummy.updateMatrix();
      for (const [geo, mat, depth] of [[r.near.wood, r.mats.barkMat, r.mats.barkDepth], [r.near.leaf, r.mats.leafMat, r.mats.leafDepth]]) {
        const m = new THREE.InstancedMesh(geo, mat, 1);
        m.setMatrixAt(0, dummy.matrix);
        m.instanceMatrix.needsUpdate = true;
        m.customDepthMaterial = depth;
        m.castShadow = true; m.receiveShadow = true;
        m.frustumCulled = false;
        group.add(m);
      }
      console.info(`trees: hero tree ${h.key} at ${h.x}, ${h.z}`);
    }).catch((e) => console.warn("hero tree", h.key, e?.message || e));
  }
  return group;
}

function pickSpecies(mix, spot, r) {
  let total = 0;
  const w = [];
  for (const [sp, v] of Object.entries(mix)) {
    let m = v;
    if (spot.water) m *= NEAR_WATER[sp] ?? 1;
    if (spot.road) m *= ROADSIDE[sp] ?? 1;
    if (spot.hill) m *= HILLSIDE[sp] ?? 1;
    total += m; w.push([sp, total]);
  }
  const t = r * total;
  for (const [sp, c] of w) if (t < c) return sp;
  return w[w.length - 1][0];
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

  const mix = { ...(PLACE_MIX[PLACE_ID] || PLACE_MIX.oldcity) };
  const spotAt = makeSpotSampler(mapData);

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
        } else {
          species = pickSpecies(mix, spotAt(x, z, y), r);
          if (isRound && species === "palm") species = "neem";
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
      else { species = pickSpecies(mix, spotAt(f.x, f.z, 0), r); if (species === "palm") species = "neem"; }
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

  const heroes = HERO_TREES[PLACE_ID] || [];
  const useTG = new URLSearchParams(location.search).get("tg") !== "0";
  if (heroes.length && useTG) {
    for (let i = placements.length - 1; i >= 0; i--) {
      const p = placements[i];
      if (heroes.some((h) => (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < h.clear * h.clear)) placements.splice(i, 1);
    }
    addHeroTrees(THREE, scene, wind, heroes);
  }
  for (const [k, t] of (STREET_TREES[PLACE_ID] || []).entries()) {
    for (let i = placements.length - 1; i >= 0; i--) {
      const p = placements[i];
      if ((p.x - t.x) ** 2 + (p.z - t.z) ** 2 < 25) placements.splice(i, 1);
    }
    placements.push({
      x: t.x, y: window.__groundH ? window.__groundH(t.x, t.z) : 0, z: t.z, species: t.species, scale: 1,
      sx: t.sx, sy: t.sy, rot: hashRand(900 + k) * Math.PI * 2, leanX: t.leanX || 0, leanZ: t.leanZ || 0,
      tint: LEAF_TINTS[k % LEAF_TINTS.length],
    });
  }

  // Keep trunks off carriageways (map roads of type 0), so moving and parked vehicles never pass through them.
  const roadsOnly = (mapData?.roads || []).filter((r) => !r[5]);
  if (roadsOnly.length) {
    const CELL = 24, grid = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
    for (const r of roadsOnly) {
      for (let i = Math.floor(Math.min(r[0], r[2]) / CELL); i <= Math.floor(Math.max(r[0], r[2]) / CELL); i++)
        for (let j = Math.floor(Math.min(r[1], r[3]) / CELL); j <= Math.floor(Math.max(r[1], r[3]) / CELL); j++) {
          const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(r);
        }
    }
    const onRoad = (x, z, margin) => {
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++)
        for (const r of grid.get(key(i + di, j + dj)) || [])
          if (Math.sqrt(distToSegSq(x, z, r[0], r[1], r[2], r[3])) < r[4] / 2 - margin) return true;
      return false;
    };
    let dropped = 0;
    for (let i = placements.length - 1; i >= 0; i--) {
      if (onRoad(placements[i].x, placements[i].z, 0.4)) { placements.splice(i, 1); dropped++; }
    }
    if (dropped) console.info(`trees: ${dropped} trunks on the road left out`);
  }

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

  const spc = {};
  for (const p of placements) spc[p.species] = (spc[p.species] || 0) + 1;
  console.info(`trees: replaced ${placements.length} trees (${Object.keys(spc).length} Pune species for ${PLACE_ID}, 3-tier LOD, lowQ=${lowQuality}) ` + JSON.stringify(spc));
  return {
    forest,
    wind,
    count: placements.length,
    update(dt) {
      forest.update(dt, camera.position, sunDir, sunLight?.color, camera);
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

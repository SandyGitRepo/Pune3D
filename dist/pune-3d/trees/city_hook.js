// City integration hook for Pune 3D realistic trees & Wind control.
// Replaces both Prop_Tree_* instanced props AND Grounds_Trees* (Fort garden)
// using their EXACT real world positions, scales, and rotations, with 3-tier LOD.
// Zero extra downloads: uses viewer.js's bundled Three.js classes!

import { createWindController, WIND_PRESETS } from "./wind.js?v=51.1";
import { createCityForest } from "./forest.js?v=51.3";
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
// Kalyani Nagar avenue trees on the footpaths planned by tools/kalyani_streets/plan.py: [species, x, z]
const KALYANI_AVENUE_TREES = [["raintree",-1148.8,-1064.2],["amaltas",-1152.5,-1043.4],["raintree",-1156.4,-1022.7],["peepal",-1161.2,-996.4],["peepal",-1166.6,-962.8],["raintree",-1179.3,-949.5],["neem",-1182.3,-926.3],["raintree",-1172.9,-907.4],["raintree",-1172.6,-873.8],["amaltas",-1182.8,-890.7],["raintree",-1172.1,-828.1],["neem",-1171.8,-784.2],["raintree",-1181.5,-766.0],["neem",-1168.0,-707.1],["neem",-1180.0,-735.3],["gulmohar",-1166.8,-688.7],["gulmohar",-1175.7,-672.7],["raintree",-1164.5,-655.7],["gulmohar",-1162.5,-627.1],["peepal",-1185.0,-801.1],["neem",-539.0,-781.3],["neem",-1137.0,264.4],["peepal",-1109.3,278.6],["peepal",-1082.4,292.3],["amaltas",-1047.4,310.0],["raintree",-1030.6,317.1],["raintree",-1013.5,323.1],["neem",-985.5,331.0],["raintree",-960.5,338.2],["raintree",-940.9,343.6],["raintree",-909.7,349.3],["gulmohar",-882.2,354.1],["raintree",-852.5,359.9],["raintree",-825.9,365.3],["peepal",-802.6,370.1],["raintree",-759.2,379.4],["neem",-725.2,386.1],["raintree",-696.5,391.8],["neem",-667.1,397.6],["raintree",-634.9,404.0],["neem",-604.9,409.9],["raintree",-576.4,415.6],["neem",-550.7,420.7],["gulmohar",-520.9,426.6],["amaltas",-493.3,432.0],["raintree",-472.0,435.5],["peepal",-439.8,438.2],["raintree",-382.2,436.4],["neem",-351.5,429.7],["amaltas",-467.8,-254.1],["peepal",-447.4,-255.4],["raintree",-487.1,-260.8],["raintree",-511.0,-269.1],["amaltas",-531.3,-276.1],["amaltas",-557.8,-285.2],["raintree",-577.1,-300.2],["peepal",-604.5,-300.8],["neem",-629.8,-309.1],["amaltas",-656.3,-317.7],["gulmohar",-682.8,-325.6],["neem",-701.1,-324.3],["peepal",-728.1,-316.9],["raintree",-749.1,-304.8],["neem",-765.6,-280.5],["peepal",-783.4,-251.3],["raintree",-781.8,-269.6],["raintree",-799.2,-239.8],["neem",-799.5,-218.8],["amaltas",-803.5,-198.2],["amaltas",-805.4,-174.0],["amaltas",-807.4,-145.9],["neem",-809.6,-114.8],["raintree",-811.7,-85.9],["raintree",-813.9,-56.4],["neem",-816.3,-23.9],["neem",-5.3,-588.9],["amaltas",26.3,-586.9],["amaltas",59.1,-583.5],["neem",86.7,-580.4],["gulmohar",-822.1,871.9],["raintree",-835.4,885.0],["neem",-838.6,918.0],["amaltas",-829.6,949.7],["neem",-832.7,982.3],["gulmohar",-835.3,1009.3],["raintree",-842.8,962.0],["neem",-849.3,1025.3],["neem",-841.7,1055.6],["amaltas",-846.1,1085.6],["raintree",-307.4,-112.4],["raintree",-275.7,-109.9],["peepal",-244.5,-107.3],["amaltas",-293.5,-190.4],["neem",-307.7,-163.6],["raintree",-314.6,-132.4],["raintree",-391.7,-225.1],["neem",-394.7,-195.1],["raintree",-397.5,-167.1],["raintree",-400.3,-138.8],["raintree",-401.2,-281.4],["neem",-389.5,-350.9],["raintree",-386.8,-316.8],["neem",-378.4,-370.3],["neem",-374.6,-395.1],["raintree",-378.6,-419.1],["neem",-374.7,-448.8],["peepal",-363.1,-475.7],["neem",-451.4,-177.9],["raintree",-454.6,-210.1],["amaltas",-454.3,-159.4],["gulmohar",-458.7,-130.7],["amaltas",-469.0,-116.0],["raintree",-467.0,-76.3],["gulmohar",-477.7,-59.8],["peepal",-474.1,-27.5],["peepal",-486.1,1.4],["neem",-480.9,23.0],["raintree",-492.1,45.8],["gulmohar",-541.5,-56.2],["raintree",-532.5,-234.7],["raintree",-597.8,-234.9],["raintree",-592.8,-264.7],["peepal",-797.8,301.9],["amaltas",-802.1,332.7],["raintree",-812.3,348.1],["raintree",-186.1,-777.7],["amaltas",-187.2,-747.0],["amaltas",-188.4,-725.2],["raintree",-191.1,-692.5],["raintree",-192.3,-665.5],["raintree",-193.4,-643.7],["neem",-194.7,-625.3],["amaltas",-201.1,-584.0],["amaltas",-208.2,-549.9],["raintree",-211.8,-530.7],["raintree",-215.4,-500.7],["neem",-218.6,-473.9],["gulmohar",-222.0,-445.1],["raintree",-225.4,-416.3],["neem",-230.1,-375.7],["peepal",-232.2,-351.9],["neem",-231.2,-321.4],["neem",-226.8,-287.7],["gulmohar",-222.4,-253.4],["peepal",-218.3,-232.4],["peepal",-214.4,-200.4],["neem",-212.0,-173.6],["neem",-209.4,-139.9],["raintree",-207.9,-119.7],["peepal",-204.3,-85.9],["raintree",-202.7,-48.0],["raintree",-201.5,-20.4],["amaltas",-200.2,11.7],["peepal",-198.8,46.3],["raintree",-197.4,83.4],["raintree",-199.8,134.7],["neem",-202.0,163.0],["neem",-204.5,193.8],["raintree",-273.5,369.2],["neem",-282.6,386.5],["neem",-296.8,408.8],["neem",-306.8,423.9],["amaltas",-450.4,889.3],["neem",-476.1,881.7],["neem",-436.2,148.4],["neem",-434.6,120.4],["raintree",-425.3,96.8],["gulmohar",153.5,-6.4],["amaltas",149.9,-37.2],["raintree",144.6,-63.7],["raintree",139.9,-87.3],["gulmohar",133.6,-119.0],["raintree",126.2,-149.6],["neem",117.3,-186.7],["gulmohar",114.0,-206.0],["raintree",114.6,-225.2],["gulmohar",117.4,-248.5],["neem",123.5,-276.8],["neem",130.2,-302.4],["raintree",-1247.1,-588.7],["neem",-1254.4,-610.2],["gulmohar",-1229.2,-608.1],["gulmohar",-300.8,378.1],["neem",-289.2,355.8],["raintree",-225.4,198.5],["neem",-223.2,172.4],["raintree",-220.6,141.9],["neem",-217.2,100.8],["raintree",-218.8,47.6],["raintree",-219.9,19.1],["amaltas",-221.0,-8.6],["neem",-222.2,-36.4],["raintree",-223.8,-73.7],["neem",-228.7,-127.9],["amaltas",-230.1,-148.4],["gulmohar",-235.4,-208.6],["raintree",-239.9,-238.5],["gulmohar",-243.7,-260.2],["raintree",-252.3,-332.4],["gulmohar",-251.5,-363.2],["neem",-248.9,-387.9],["raintree",-245.4,-417.5],["neem",-241.9,-446.7],["peepal",-238.9,-472.2],["gulmohar",-235.2,-503.7],["raintree",-228.3,-551.6],["raintree",-215.9,-613.0],["peepal",-213.9,-636.7],["neem",-212.8,-654.9],["gulmohar",-211.1,-694.3],["neem",-210.2,-713.8],["amaltas",-208.8,-740.0],["raintree",-207.6,-758.6],["peepal",-360.3,452.0],["amaltas",-387.7,457.9],["gulmohar",-408.9,460.4],["raintree",-434.1,458.7],["neem",-454.7,457.0],["raintree",-493.1,452.4],["neem",-523.0,446.5],["neem",-551.5,440.8],["gulmohar",-580.7,434.9],["gulmohar",-612.6,428.5],["amaltas",-642.8,422.4],["peepal",-671.3,416.7],["amaltas",-703.0,410.3],["raintree",-731.6,404.6],["raintree",-758.4,399.2],["peepal",-787.5,393.4],["raintree",-819.8,386.9],["neem",-847.3,381.3],["raintree",-883.7,374.1],["raintree",-923.1,367.1],["neem",-955.3,360.7],["peepal",-975.6,354.6],["raintree",-1007.8,345.5],["neem",-1029.2,339.0],["raintree",-1051.8,330.1],["neem",-1079.5,316.2],["neem",-1106.9,302.2],["raintree",-1133.4,288.7],["raintree",-432.9,813.4],["raintree",-441.1,840.8],["neem",-465.1,846.0],["gulmohar",-457.0,819.9],["neem",-1164.8,238.1],["raintree",-1159.8,206.7],["neem",-1155.5,179.7],["raintree",-1151.1,152.4],["raintree",-1146.8,125.4],["raintree",-1142.1,96.0],["raintree",-1136.9,63.9],["peepal",-1132.9,38.8],["neem",-1128.1,9.6],["gulmohar",-1123.7,-17.6],["raintree",-238.0,122.7],["raintree",-268.1,117.8],["gulmohar",-307.5,111.3],["peepal",-342.4,105.5],["peepal",-360.8,102.5],["neem",-450.5,88.3],["neem",-498.2,80.1],["neem",-526.0,74.0],["peepal",-553.7,68.0],["peepal",-639.9,50.0],["gulmohar",-663.0,45.0],["raintree",-689.8,39.1],["raintree",-714.8,33.6],["raintree",-744.7,27.0],["neem",-770.7,21.7],["raintree",-802.8,15.8],["raintree",-831.9,10.5],["gulmohar",-862.4,5.2],["amaltas",-893.3,-0.1],["neem",-912.9,-21.9],["raintree",-882.8,-16.8],["raintree",-853.4,-11.9],["raintree",-813.2,-5.1],["raintree",-782.3,0.2],["amaltas",-752.3,5.8],["gulmohar",-722.6,12.4],["amaltas",-694.9,18.6],["peepal",-667.1,24.8],["raintree",-647.1,29.2],["peepal",-623.1,34.5],["gulmohar",-572.4,45.8],["peepal",-528.8,54.7],["gulmohar",-482.1,64.1],["raintree",-455.2,69.0],["peepal",-422.4,74.8],["raintree",-392.4,79.3],["neem",-360.4,84.3],["raintree",-332.3,88.8],["gulmohar",-303.6,93.3],["raintree",-261.4,99.9],["raintree",-240.4,103.2],["raintree",-748.1,-160.5],["neem",-745.0,-190.8],["raintree",-742.2,-218.5],["gulmohar",-743.1,-130.8],["neem",-739.7,-243.3],["raintree",-739.5,-287.7],["raintree",-894.5,-659.6],["peepal",-878.2,-614.4],["neem",-867.5,-582.4],["neem",-891.7,-629.7],["gulmohar",-860.6,-560.7],["raintree",-852.3,-532.9],["raintree",-844.3,-506.0],["peepal",-846.7,-486.1],["neem",-666.7,145.2],["raintree",-664.0,112.7],["amaltas",-661.6,84.9],["neem",-797.5,-376.6],["gulmohar",-805.8,-401.6],["neem",-815.1,-430.0],["neem",-1157.6,825.3],["raintree",-1112.0,827.7],["raintree",-1076.4,830.7],["raintree",-970.1,837.5],["raintree",-857.5,844.8],["neem",-806.2,849.7],["neem",-779.4,852.1],["neem",-749.7,853.1],["raintree",-731.7,853.7],["gulmohar",-701.8,854.8],["gulmohar",-669.3,854.5],["raintree",-647.9,853.8],["raintree",-618.1,852.6],["amaltas",-589.4,851.3],["amaltas",-551.9,850.1],["raintree",-529.2,851.2],["raintree",-510.6,853.8],["raintree",-967.2,36.9],["raintree",-936.1,39.6],["neem",-720.4,-274.2],["neem",-701.9,-266.4],["neem",-916.2,33.2],["raintree",-923.1,2.3],["neem",-1115.6,-879.6],["raintree",-1094.3,-937.5],["peepal",-1096.0,-966.6],["raintree",-1097.8,-997.0],["raintree",-1099.6,-1026.8],["neem",-1156.2,-889.3],["gulmohar",-1157.3,-860.5],["raintree",-1154.0,-927.0],["peepal",-1136.9,-920.7],["raintree",-69.8,-971.1],["neem",-91.3,-952.2],["gulmohar",-114.3,-933.1],["raintree",-491.0,-834.3],["peepal",-430.1,-834.0],["amaltas",-390.4,-862.0],["amaltas",-360.6,-869.7],["raintree",-372.3,-850.2],["raintree",-335.3,-877.6],["neem",-307.3,-886.7],["gulmohar",-281.4,-895.2],["gulmohar",-253.4,-904.4],["gulmohar",-316.5,-866.9],["peepal",-289.4,-875.8],["gulmohar",-262.8,-884.5],["neem",-161.1,-930.1],["neem",-107.4,-978.2],["neem",-87.3,-998.1],["peepal",-287.4,-854.0],["raintree",-314.4,-845.2],["raintree",-341.4,-836.8],["neem",-399.5,-820.2],["raintree",-438.3,-808.5],["neem",-486.9,-795.5],["peepal",-47.1,-1033.1],["raintree",-43.7,-1056.3],["raintree",-25.9,-1049.9],["neem",7.4,-1092.3],["raintree",-505.5,874.4],["peepal",-529.0,870.3],["amaltas",-580.2,869.9],["raintree",-608.8,871.1],["peepal",-637.6,872.3],["gulmohar",-657.2,873.1],["neem",-698.7,873.8],["neem",-727.3,872.8],["gulmohar",-754.2,871.9],["raintree",-782.3,870.9],["raintree",-888.3,861.3],["raintree",-914.3,859.8],["neem",-947.5,857.9],["gulmohar",-975.8,856.2],["amaltas",-993.8,855.1],["amaltas",-1098.4,848.2],["raintree",-1126.1,846.1],["raintree",-1144.6,845.1],["raintree",-1239.6,838.1],["raintree",-1207.6,779.4],["neem",-789.4,830.0],["neem",-1079.9,-570.3],["neem",-1077.4,-540.2],["neem",-1074.8,-510.0],["neem",-1073.6,-482.8],["neem",-1072.8,-452.3],["raintree",-1072.0,-423.2],["amaltas",-1071.4,-395.1],["amaltas",-1071.0,-367.8],["peepal",-1070.5,-335.3],["amaltas",-1070.7,-296.5],["amaltas",-1073.3,-267.0],["raintree",-1076.4,-230.9],["neem",-1002.4,-533.5],["peepal",-1003.7,-564.9],["amaltas",-7.0,-447.3],["raintree",69.8,-554.4],["raintree",67.1,-524.8],["raintree",63.5,-486.2],["neem",-1041.6,-521.5],["raintree",-1051.6,-581.1],["raintree",-1072.6,-174.6],["neem",140.4,-231.6],["amaltas",187.6,-228.0],["amaltas",-843.9,-155.6],["raintree",158.9,-123.9],["neem",187.1,-130.5],["gulmohar",-1099.0,-201.0],["peepal",-1095.6,-239.1],["neem",-1090.6,-356.8],["raintree",-1091.2,-386.6],["peepal",-1091.8,-417.8],["amaltas",-1092.8,-453.6],["neem",-1093.7,-482.7],["raintree",-1094.6,-506.6],["raintree",-1079.4,-607.7],["peepal",-1057.4,-614.4],["raintree",-1018.2,-626.2],["raintree",-978.1,-638.2],["gulmohar",-28.8,164.2],["neem",-45.5,175.4],["amaltas",170.6,-306.6],["neem",-34.4,-413.7],["raintree",-7.9,-419.4],["neem",16.0,-458.1],["raintree",23.4,-511.0],["amaltas",22.3,-558.4],["gulmohar",13.1,-1048.3],["amaltas",27.6,-1025.3],["raintree",28.8,-1007.2],["peepal",-1117.5,-851.1],["gulmohar",40.3,-462.7],["peepal",-981.6,876.7],["gulmohar",-981.9,907.5],["neem",-982.2,935.8],["peepal",-899.3,-767.9],["amaltas",-910.7,-782.2],["raintree",-887.6,-715.0],["neem",-900.6,-736.6],["peepal",-787.8,-798.5],["neem",-780.2,-769.3],["gulmohar",-1199.3,-916.3],["amaltas",-1214.8,-926.6],["raintree",-1216.1,-896.0],["raintree",-1244.2,-888.8],["gulmohar",-1199.3,-840.1],["raintree",-1199.7,-812.3],["neem",-1206.9,-869.7],["neem",-76.8,-1071.3],["raintree",-102.0,-1082.4],["peepal",-27.3,-1073.6],["raintree",-48.2,-1080.7],["amaltas",-71.1,-1088.4],["gulmohar",-545.7,142.1],["raintree",-562.0,131.4],["amaltas",-341.7,40.9],["raintree",-306.3,54.6],["peepal",-439.3,-315.3],["neem",-445.8,-291.2],["raintree",-422.1,-383.9],["raintree",-368.8,-495.2],["peepal",-366.6,-515.2],["raintree",-269.2,-430.2],["amaltas",-287.9,-439.9],["raintree",-321.3,-351.6],["neem",-276.9,-329.6],["neem",-308.1,-330.4],["peepal",-259.5,-300.0],["raintree",-287.3,-300.2],["raintree",-263.4,-270.8],["raintree",-295.4,-270.6],["amaltas",-263.4,-234.4],["neem",-294.2,-235.2],["raintree",86.9,219.2],["gulmohar",-176.5,-136.6],["neem",-164.0,-85.0],["raintree",-165.9,-112.5],["peepal",-149.8,-699.6],["neem",-170.1,-727.2],["gulmohar",-136.4,-780.7],["raintree",-153.1,-789.1],["raintree",-107.6,-914.1],["gulmohar",66.0,-1089.5],["neem",45.0,-1094.6],["raintree",26.3,-1061.8],["amaltas",3.8,-1065.2],["gulmohar",-19.3,-1028.2],["raintree",-42.3,-1008.9],["neem",-628.9,74.2],["raintree",-194.6,110.2],["raintree",-162.9,115.7],["amaltas",-119.8,123.1],["amaltas",-88.2,128.2],["raintree",-59.1,133.0],["amaltas",-25.0,137.8],["neem",3.9,142.7],["peepal",34.1,147.8],["raintree",65.5,153.2],["peepal",93.5,157.9],["gulmohar",-1101.4,-33.3],["neem",-1106.1,-3.1],["raintree",-1111.5,32.0],["peepal",-1118.2,73.6],["gulmohar",-1124.5,112.6],["neem",-1129.3,142.5],["raintree",-1134.4,174.3],["gulmohar",-1142.5,224.8],["raintree",-1133.6,876.0],["gulmohar",-1135.1,910.4],["raintree",-1135.9,931.0],["raintree",-1137.1,961.1],["raintree",-1138.3,989.5],["amaltas",-1139.4,1016.8],["peepal",-1140.0,1053.9],["gulmohar",-1141.1,1080.8],["raintree",-563.0,-770.4],["raintree",-561.5,-739.3],["neem",-568.6,-722.8],["neem",-316.9,32.6],["peepal",-273.1,82.6],["neem",-1097.4,105.3],["amaltas",-835.6,-196.2],["raintree",-865.6,-195.1],["raintree",-198.8,-854.6],["peepal",-185.7,-910.9],["amaltas",-136.4,-914.5],["peepal",-153.3,-899.9],["amaltas",-173.1,-875.6],["neem",-179.4,-838.2],["raintree",-180.2,-810.6],["raintree",-207.0,-808.2],["neem",-217.9,-850.0],["neem",-239.6,-862.4],["amaltas",-175.1,-982.3],["gulmohar",-142.0,-1000.3],["peepal",-127.7,-986.9],["raintree",-115.2,-1002.7],["gulmohar",-441.9,871.8],["raintree",-413.6,880.3],["neem",-368.9,893.5],["amaltas",-345.0,900.2],["raintree",-314.6,909.4],["raintree",-275.7,921.1],["amaltas",-248.0,928.8],["peepal",-211.0,939.2],["amaltas",-179.6,951.8],["raintree",-149.5,964.7],["raintree",-128.9,976.6],["raintree",-93.3,995.8],["neem",-77.7,1006.0],["raintree",-50.2,1020.2],["raintree",-15.4,1038.9],["raintree",9.8,1053.6],["peepal",29.7,1065.0],["peepal",55.0,1078.9],["raintree",75.5,1090.1],["neem",-807.6,815.5],["raintree",-839.5,805.3],["raintree",-853.3,820.8],["amaltas",-1248.1,886.4],["raintree",-1059.4,907.7],["raintree",-1058.1,871.1],["gulmohar",-1050.8,891.6],["gulmohar",-33.2,-590.5],["raintree",-147.9,-1093.7],["amaltas",-148.7,-1064.6],["amaltas",-150.0,-1023.6],["peepal",57.6,1101.7],["amaltas",32.6,1087.8],["amaltas",6.8,1073.4],["neem",-20.8,1057.9],["peepal",-46.2,1043.8],["peepal",-73.9,1028.3],["gulmohar",-97.8,1015.0],["gulmohar",-123.4,1000.6],["amaltas",-151.4,984.8],["raintree",-181.8,970.2],["gulmohar",-211.5,958.0],["neem",-239.3,949.2],["peepal",-269.3,940.8],["raintree",-297.8,932.8],["amaltas",-327.2,924.7],["raintree",-355.5,916.7],["raintree",-382.5,909.2],["neem",-413.9,900.0],["amaltas",94.6,177.5],["amaltas",62.6,172.5],["neem",16.4,165.4],["raintree",-252.4,56.2],["gulmohar",-1228.1,898.2],["gulmohar",-871.9,821.7],["neem",-868.9,796.9],["neem",-818.7,-356.5],["raintree",-800.0,-337.6],["raintree",-502.6,-220.8],["raintree",-486.2,-237.4],["amaltas",-455.3,-229.6],["raintree",-380.0,-261.7],["gulmohar",-379.2,-290.6],["amaltas",-349.6,-289.0],["raintree",-337.1,-174.9],["raintree",-479.5,-95.9],["raintree",-407.8,58.0],["neem",-406.1,32.2],["neem",-416.6,10.2],["raintree",-416.5,-19.0],["raintree",-251.8,-70.9],["peepal",-238.9,-25.7],["raintree",-253.5,1.1],["peepal",-710.8,364.4],["raintree",-681.8,335.0],["raintree",-680.6,366.3],["raintree",-1107.6,177.2],["peepal",-1091.6,167.6],["neem",-1086.3,139.4],["raintree",-834.6,-365.5],["neem",-818.8,-484.5],["gulmohar",-787.3,-493.1],["neem",-398.0,-387.5],["raintree",-350.2,-503.8],["raintree",-253.7,-691.3],["neem",-229.2,-694.6],["raintree",-1126.1,-1075.5],["raintree",-1194.6,-959.2],["neem",-450.5,404.0],["raintree",-449.0,376.5],["neem",-1003.0,16.4],["neem",-1022.9,24.9],["raintree",-48.7,155.1],["peepal",-78.4,150.0],["peepal",-105.9,145.2],["neem",-137.1,139.9],["neem",-1164.0,780.2],["neem",-1169.4,728.8],["raintree",-1254.4,818.0],["raintree",-1224.0,820.6],["neem",-1108.6,-113.4],["gulmohar",-1105.0,-137.3],["raintree",-1102.1,-167.0],["raintree",-1086.5,-124.8],["amaltas",-1091.1,-95.9],["peepal",-1096.2,-63.9],["raintree",-1077.6,-55.0],["raintree",-1049.7,-49.4],["raintree",-1016.5,-42.6],["raintree",-978.4,-34.9],["amaltas",-948.8,-29.0],["amaltas",-994.6,-20.0],["amaltas",-1071.1,-36.1],["neem",-791.3,-127.3],["raintree",-759.3,-119.2],["peepal",-763.1,-13.8],["peepal",-760.5,-41.2],["raintree",-755.3,-784.2],["raintree",-760.9,-819.4],["neem",-347.1,-536.1],["gulmohar",-429.0,406.0],["amaltas",-398.1,395.8],["neem",-773.9,-370.4],["neem",-754.7,-383.5],["neem",-1129.0,-950.4],["peepal",-1131.8,-980.3],["neem",-1122.8,-1036.7],["raintree",-169.8,-1018.3],["amaltas",-168.6,-1048.1],["gulmohar",-167.4,-1077.6],["raintree",-589.6,-766.3],["neem",-616.1,-758.7],["raintree",-633.4,-753.2],["raintree",-662.5,-743.3],["neem",-690.0,-733.9],["neem",-719.5,-723.8],["neem",-747.2,-714.4],["raintree",-771.0,-723.2],["neem",-802.4,-695.8],["raintree",-847.6,-680.6],["raintree",-875.3,-671.1],["raintree",-869.3,-690.1],["raintree",-925.1,-656.4],["peepal",-953.5,-648.4],["neem",-941.4,-668.4],["amaltas",-970.0,-660.4],["raintree",-1010.1,-648.7],["raintree",-1050.8,-635.6],["peepal",-1101.5,-602.0],["gulmohar",-1121.6,-612.1],["peepal",-1152.8,-584.7],["peepal",-1249.0,-541.0],["raintree",-1125.5,-46.4],["raintree",-1122.4,-73.4],["raintree",-1138.9,-107.8],["gulmohar",-239.0,-175.4],["peepal",-266.6,-184.9],["amaltas",-317.5,-202.2],["raintree",-337.4,-208.8],["neem",-410.8,-234.6],["raintree",-424.2,-247.6],["peepal",-1169.1,-602.3],["raintree",-1143.3,-627.9],["gulmohar",-1116.4,-636.9],["peepal",-1083.0,-648.0],["neem",-1054.9,-657.3],["neem",-1087.7,-629.6],["raintree",-1029.8,-648.6],["peepal",-1006.3,-672.6],["peepal",-989.3,-660.9],["neem",-948.0,-689.3],["gulmohar",-925.9,-695.5],["raintree",-909.7,-683.5],["raintree",-869.6,-713.1],["amaltas",-852.8,-701.9],["neem",-822.9,-728.8],["peepal",-793.5,-738.6],["raintree",-804.2,-718.2],["raintree",-736.2,-757.7],["neem",-708.6,-766.9],["raintree",-680.1,-776.3],["amaltas",-654.4,-784.9],["amaltas",-628.1,-793.6],["gulmohar",-755.2,-734.5],["amaltas",-712.6,-748.7],["gulmohar",-683.4,-758.4],["gulmohar",-640.5,-772.7],["raintree",-612.0,-782.1],["raintree",-598.3,-803.3],["neem",-570.4,-811.5],["amaltas",-543.7,-819.5],["raintree",-582.8,-791.2],["raintree",-555.6,-799.2]];
const STREET_TREES = {
  kalyani: KALYANI_AVENUE_TREES.filter(() => typeof location === "undefined" || !/^(0|nt)$/.test(new URLSearchParams(location.search).get("kst") || "")).filter((t, k) => (typeof window !== "undefined" && window.__quality && window.__quality.fast) ? k % 5 === 0 : k % 3 === 0).map(([species, x, z], k) => ({ species, x, z, sx: 1 + (k % 5) * 0.06, sy: 0.95 + (k % 7) * 0.05 })),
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

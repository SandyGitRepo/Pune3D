// Landmarks loader for the places other than `oldcity` (v47).
// Builds the hyper-detailed procedural Aga Khan Palace (agakhan map), Shinde Chhatri (wanowrie map) and Parvati
// temples (south map) in the browser and removes only the triangles of the simplified Old_* meshes that they
// replace; compound walls, stairs, lawns and annexes of the old models stay. Canvas textures only (no blob:), so it
// works under the live site's Content-Security-Policy. `?hd=0` keeps the old models.
import { buildAgaKhanPalace } from "./agakhan_palace.js?v=49.0";
import { buildShindeChhatri } from "./shinde_chhatri.js?v=47.0";
import { buildParvatiTemples } from "./parvati_temples.js?v=47.0";
import { buildCerebrumCampus, CAMPUS_CLIP, CYBAGE_CLIP } from "./kalyani_cerebrum.js?v=49.1";
import { buildKalyaniStreetsAsync } from "./kalyani_streets.js?v=51.5";
import { buildSarasbaugTemple } from "./sarasbaug_temple.js?v=48.2";
import { buildPuneStation } from "./pune_station.js?v=49.0";
import { buildSassoon, buildLalDeool, councilHallBuilder, buildCOEP, buildFergusson, buildStMarys, buildDistrictCourt } from "./colonial_buildings.js?v=49.0";

import { buildWarMemorial, buildOmkareshwar, buildPataleshwar, buildUniversity, buildKesariWada, buildPhuleWada, buildFTII, buildEmpressGarden, buildGrandstand } from "./more_landmarks.js?v=49.0";

// a landmark built in its own local frame and placed at (x, z, rot); clips the old model inside a hw x hd rect
function placedEntry(name, fn, old, x, z, rot, hw, hd, foot = null) {
  let gy = null;
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    name, old, build: fn,
    clip: (wx, wz, wy) => { const dx = wx - x, dz = wz - z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < hw && Math.abs(lz) < hd && wy > (gy ?? -1e9) + 0.3; },
    footprint: () => { const p = [], fw = foot ? foot[0] : hw, fd = foot ? foot[1] : hd; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const lx = (i * fw) / 2, lz = (j * fd) / 2; p.push([x + lx * c + lz * s, z - lx * s + lz * c]); } return p; },
    place: (g, y) => { gy = y; g.position.set(x, y, z); g.rotation.y = rot; },
  };
}

// a kit-built building: clips the old model only inside the new parts' footprints (+ margin), above the ground
function kitEntry(name, fn, old, margin = 1.2) {
  let foot = [], gy = null;
  const inside = (x, z) => foot.some(([cx, cz, r, hl, hd]) => {
    const dx = x - cx, dz = z - cz, c = Math.cos(r), s = Math.sin(r);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < hl + margin && Math.abs(lz) < hd + margin;
  });
  return {
    name, old,
    build: (T, o) => { const r = fn(T, o); foot = r.foot || []; return r; },
    clip: (x, z, y) => inside(x, z) && y > (gy ?? -1e9) + 0.3,
    footprint: () => {
      const p = [];
      for (const [cx, cz, r, hl, hd] of foot) { const c = Math.cos(r), s = Math.sin(r);
        for (const [a, d] of [[-hl, -hd], [hl, -hd], [hl, hd], [-hl, hd], [0, 0]]) p.push([cx + a * c + d * s, cz - a * s + d * c]); }
      return p;
    },
    place: (g, y) => { gy = y; g.position.y = y; },
  };
}
import { NEW_PLACES } from "./new_places.js?v=51.5";
import { buildFCJMStreet } from "./fcjm_street.js?v=52.0";
const FCJM_ON = !/[?&#]fcjm=0\b/.test(typeof location !== "undefined" ? location.search + location.hash : "");

// region(x, z) -> true where old triangles are replaced. Centroid test, in world coordinates of the place.
const PI = Math.PI;
const rect = (x0, z0, x1, z1) => (x, z) => x > x0 && x < x1 && z > z0 && z < z1;
const any = (...fs) => (x, z) => fs.some((f) => f(x, z));

const AK = { x: 23.75, z: -7, rot: -0.094 };
const akLocal = (x, z) => { // world -> palace frame (local +z runs south along the long axis)
  const dx = x - AK.x, dz = z - AK.z, c = Math.cos(AK.rot), s = Math.sin(AK.rot);
  return [dx * c - dz * s, dx * s + dz * c];
};

const PS = { x: 40, z: -532 };
let psGround = null;

const PLACES = {
  east: [{
    name: "Pune Junction station",
    build: buildPuneStation,
    old: /^Old_PuneStation/,
    // the whole old station block above the forecourt paving (the platforms are separate meshes and stay)
    clip: (x, z, y) => x > -38 && x < 118 && z > -557 && z < -512 && y > (psGround ?? -4) + 0.35,
    footprint: () => { const p = []; for (let x = -76; x <= 76; x += 8) for (const z of [0, 2, 6, 12]) p.push([PS.x + x, PS.z + z]); return p; },
    place: (g, gy) => { psGround = gy; g.position.set(PS.x, gy, PS.z); },
  },
  kitEntry("Sassoon Hospital", buildSassoon, /^Old_Sassoon/),
  kitEntry("Ohel David Synagogue", buildLalDeool, /^Old_LalDeool/, 7),
  kitEntry("Council Hall", councilHallBuilder(0, 0), /^Old_CouncilHall/, 12),
  ],
  camp: [
    kitEntry("St Mary's Church", buildStMarys, /^Old_StMarys/),
    kitEntry("Council Hall", councilHallBuilder(-1182, -948), /^Old_CouncilHall/, 12),
    placedEntry("National War Memorial", buildWarMemorial, /^Old_WarMemorial/, 470.5, -832, 0, 23, 27, [16, 16]),
  ],
  coep: [
    kitEntry("COEP main building", buildCOEP, /^Old_COEP/, 14),
    kitEntry("District Court", buildDistrictCourt, /^Old_DistrictCourt/, 6),
    placedEntry("Pataleshwar caves", buildPataleshwar, /^Old_Pataleshwar/, -574.5, 318.5, 0, 24, 19, [14, 10]),
  ],
  deccan: [
    kitEntry("Fergusson College", buildFergusson, /^Old_Fergusson/, 5),
    placedEntry("Omkareshwar temple", buildOmkareshwar, /^Old_Omkareshwar/, 295.5, 6, 0, 37, 16, [8, 8]),
    placedEntry("Pataleshwar caves", buildPataleshwar, /^Old_Pataleshwar/, 404, -787.5, 0, 24, 19, [14, 10]),
    placedEntry("Kesari Wada", buildKesariWada, /^Old_KesariWada/, 254.5, 454.5, 0, 27, 28, [24, 26]),
    // v52: FC Road and JM Road shopfronts on the baked building fronts + infill blocks (?fcjm=0 off)
    ...(FCJM_ON ? [{ name: "FC Road and JM Road", old: /^$^/, build: buildFCJMStreet, clip: () => false, footprint: null, place: () => {} }] : []),
  ],
  // FTII parts sit in world x/z; the group is lifted to the lowest ground under them (they follow the slope)
  ftii: [{ name: "FTII campus", old: /^$^/, build: buildFTII, clip: () => false,
    footprint: () => [[745, 745], [792, 705], [700, 760], [765, 760]], place: (g, y) => { g.position.y = y; } }],
  empress: [
    { name: "Empress Garden", old: /^$^/, build: buildEmpressGarden, clip: () => false,
      footprint: () => [[162, -111]], place: (g, y) => { g.position.y = y; } },
    // the grandstand faces east across the home straight (local +z -> world +x)
    placedEntry("Race Course grandstand", buildGrandstand, /^$^/, -657, -43, PI / 2, 0, 0, [30, 10]),
  ],
  phule: [placedEntry("Mahatma Phule Wada", buildPhuleWada, /^Old_PhuleWada/, 41, -4, 0, 7, 14, [6, 13])],
  university: [
    kitEntry("University main building", buildUniversity, /^Old_University/, 4),
  ],
  agakhan: [{
    name: "Aga Khan Palace",
    build: buildAgaKhanPalace,
    old: /^Old_AgaKhanPalace/,
    clip: (x, z) => { const [lx, lz] = akLocal(x, z); return lx > -20 && lx < 11 && lz > -48 && lz < 37; },
    footprint: () => { // sample the palace footprint in world space
      const pts = [];
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 8; j++) {
        const lx = -18 + (28 * i) / 4, lz = -46 + (82 * j) / 8, c = Math.cos(AK.rot), s = Math.sin(AK.rot);
        pts.push([AK.x + lx * c + lz * s, AK.z - lx * s + lz * c]);
      }
      return pts;
    },
    place: (g, gy) => { g.position.set(AK.x, gy, AK.z); g.rotation.y = AK.rot; },
  }],
  wanowrie: [{
    name: "Shinde Chhatri",
    build: buildShindeChhatri,
    old: /^Old_ShindeChhatri/,
    // the temple (sanctum, mandapa, steps, Nandi) and the chhatri hall with its porch; the compound wall stays
    clip: any(rect(-13.5, -9.5, -2.5, 4.5), rect(-2.6, -11.5, 17.6, 6.2)),
    footprint: () => { const p = []; for (let x = -13; x <= 17; x += 3) for (let z = -11; z <= 6; z += 3) p.push([x, z]); return p; },
    place: (g, gy) => { g.position.y = gy; },
  }],
  south: [{
    name: "Parvati temples",
    build: (T, o) => buildParvatiTemples(T, { ...o, groundH: window.__groundH }),
    old: /^Old_Parvati/,
    clip: any(
      rect(-571.2, 189.6, -560.3, 207.3), rect(-558.9, 189.6, -547.6, 207.3), rect(-562.9, 207.8, -545.9, 214.9),
      rect(-530.5, 190.4, -515.2, 199.2), rect(-525.1, 165.9, -516.6, 176.4), rect(-537.4, 179.5, -532.2, 184.7),
      rect(-506.8, 179.5, -501.6, 184.7), rect(-506.8, 153.9, -501.6, 159.1), rect(-537.4, 153.9, -532.2, 159.1),
      rect(-519.1, 163.4, -508.9, 175.2), rect(-505.2, 162.2, -502.7, 164.5), rect(-626.2, 270.9, -610.4, 285.2),
    ),
    footprint: null, // each temple reads the ground itself
    place: () => {},
  }, {
    name: "Sarasbaug Ganpati temple",
    build: buildSarasbaugTemple,
    old: /^Old_Sarasbaug/,
    // the old sanctum and spire, and the bunting strings above the court (the court floor and arcades stay)
    clip: (x, z, y) => (x > 98.8 && x < 107 && z > -194.7 && z < -186.5 && y > -1.9) || (x > 80 && x < 125 && z > -213 && z < -168 && y > 2.2),
    footprint: () => { const p = []; for (let dx = -8; dx <= 8; dx += 4) for (let dz = -8; dz <= 8; dz += 4) p.push([102.9 + dx, -190.6 + dz]); return p; },
    place: (g, gy) => { g.position.set(102.9, gy, -190.6); g.rotation.y = Math.PI / 2; },
  }],
  kalyani: [{
    name: "Cerebrum IT Park, Cybage and the societies of Kalyani Nagar",
    build: (T, o) => buildCerebrumCampus(T, { ...o, groundH: window.__groundH }),
    old: /^Old_(Cerebrum|DMart|Cybage)/,
    clip: (x, z) => CAMPUS_CLIP(x, z) || CYBAGE_CLIP(x, z), // the old towers, their lamps, signs and forecourt pieces all go
    footprint: null, // built in place coordinates, reads the ground itself
    place: () => {},
  }, {
    name: "Kalyani Nagar streets (footpaths, walls, gates, shopfronts, lamps)",
    build: (T, o) => buildKalyaniStreetsAsync(T, { ...o, groundH: window.__groundH, url: new URL("./kalyani_streets.json?v=51.5", import.meta.url).href }),
    old: /^$^/,
    clip: () => false,
    footprint: null,
    place: () => {},
  }],
};

Object.assign(PLACES, NEW_PLACES);

export function initPlaceLandmarks(T, { scene, camera, controls, renderer, getNight, place }) {
  const list = PLACES[place];
  if (!list) { try { window.__placeHD = { place, scene, camera, controls, renderer, groups: [] }; } catch {} return null; }
  let q = 1;
  try {
    const p = new URLSearchParams(location.search);
    const low = window.__river?.quality === "low" || matchMedia("(pointer: coarse)").matches;
    q = p.get("hd") === "1" ? 1 : low ? 0.5 : 1;
  } catch {}
  const state = { groups: [], mats: [], ticks: [], lastNight: -1, frames: 0 };
  const clipped = new Set();

  const clip = () => {
    scene.traverse((o) => {
      if (!o.isMesh || clipped.has(o)) return;
      const entry = list.find((l) => l.old.test(o.name) || l.old.test(o.parent?.name || ""));
      if (!entry) return;
      const g = o.geometry, pos = g?.attributes?.position;
      if (!pos) return;
      clipped.add(o);
      o.updateWorldMatrix(true, false);
      const e = o.matrixWorld.elements;
      const idx = g.index ? g.index.array : null;
      const n = idx ? idx.length : pos.count;
      const wx = (i) => e[0] * pos.getX(i) + e[4] * pos.getY(i) + e[8] * pos.getZ(i) + e[12];
      const wz = (i) => e[2] * pos.getX(i) + e[6] * pos.getY(i) + e[10] * pos.getZ(i) + e[14];
      const wy = (i) => e[1] * pos.getX(i) + e[5] * pos.getY(i) + e[9] * pos.getZ(i) + e[13];
      const keep = [];
      for (let k = 0; k < n; k += 3) {
        const a = idx ? idx[k] : k, b = idx ? idx[k + 1] : k + 1, c = idx ? idx[k + 2] : k + 2;
        // drop a triangle when its centroid is inside the replaced region
        const cx = (wx(a) + wx(b) + wx(c)) / 3, cz = (wz(a) + wz(b) + wz(c)) / 3;
        if (!entry.clip(cx, cz, (wy(a) + wy(b) + wy(c)) / 3)) keep.push(a, b, c);
      }
      if (keep.length !== n) g.setIndex(keep);
    });
  };

  const groundAt = (pts) => {
    const gh = window.__groundH;
    if (!gh || !pts) return 0;
    let m = Infinity;
    for (const [x, z] of pts) { const h = gh(x, z); if (Number.isFinite(h)) m = Math.min(m, h); }
    return Number.isFinite(m) ? m : 0;
  };

  for (const l of list) {
    const t0 = performance.now();
    try {
      const r = l.build(T, { quality: q });
      l.place(r.group, groundAt(l.footprint && l.footprint()));
      scene.add(r.group); state.groups.push(r.group); state.mats.push(r.mats); if (r.update) state.ticks.push(r.update);
      console.info(`landmarks: ${l.name} HD built, ${Math.round(r.tris / 1000)}k triangles, ${r.group.children.length} meshes, ${Math.round(performance.now() - t0)} ms`);
    } catch (e) { console.warn(`${l.name} HD skipped:`, e); }
  }
  try { clip(); } catch (e) { console.warn("old model clip skipped:", e); }
  if (renderer) renderer.shadowMap.needsUpdate = true;
  try { window.__placeHD = { place, scene, camera, controls, renderer, groups: state.groups }; } catch {}

  function update() {
    state.frames++;
    for (const t of state.ticks) { try { t(camera); } catch {} }
    if (state.frames < 600 && state.frames % 60 === 0) { try { clip(); } catch {} } // meshes that stream in late
    const night = getNight ? getNight() : 0;
    if (Math.abs(night - state.lastNight) < 0.02) return;
    state.lastNight = night;
    for (const m of state.mats) m.setNight(night);
  }
  return { update, get loaded() { return state.groups.length > 0; }, groups: state.groups };
}

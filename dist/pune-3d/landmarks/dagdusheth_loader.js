// Landmarks loader for the `oldcity` map (v46).
// Builds the hyper-detailed procedural Shaniwar Wada and Shreemant Dagdusheth Halwai Ganpati Mandir in the browser
// and hides the simplified meshes they replace. Nothing here loads a texture file or a blob: URL, so it works under
// the live site's Content-Security-Policy (the v45 Dagdusheth GLB fell back to the old model there because its
// embedded textures needed blob:).
//
// The name `initDagdushethMandir` is kept because viewer.js imports it; viewer.js now passes the real three.js
// classes it bundles (Group, Mesh, BufferGeometry, ...), the camera, controls and renderer.
import { buildShaniwarWada } from "./shaniwarwada.js?v=48.3";
import { buildDagdushethMandir } from "./dagdusheth_mandir.js?v=48.3";
import { initTerrainGround } from "../terrain/terrain_ground.js?v=51.6";
import { initPlaceLandmarks } from "./places_loader.js?v=51.7";
import { buildStreetscape } from "./streetscape.js?v=49.0";

const HIDE_WADA = new Set(["Wada_Walls", "Wada_Bastions", "Wada_Parapet", "Wada_Details", "Gate_Block", "Gate_Doors", "Gate_Minor", "Gate_Nagarkhana", "Gate_Ornament", "Grounds_Palace", "Grounds_Fountains"]);
const HIDE_MANDIR = new Set(["Grounds_Dagdusheth", "Statue_Ganesha", "Statue_Ganesha_Fine"]);

export function initDagdushethMandir(T, opts) {
  const { place } = opts;
  if (!T || !T.Mesh || !T.BufferGeometry) return null;
  let terrain = null;
  try { terrain = initTerrainGround(T, { scene: opts.scene, renderer: opts.renderer, place }); } catch (e) { console.warn("terrain skipped:", e); }
  let hd = null;
  try {
    if (new URLSearchParams(location.search).get("hd") !== "0") hd = place === "oldcity" ? initLandmarks(T, opts) : initPlaceLandmarks(T, opts); // v47: Aga Khan, Shinde Chhatri, Parvati
  } catch (e) { console.warn("landmarks skipped:", e); }
  return { update() { hd?.update(); }, terrain, get loaded() { return !!hd?.loaded; }, groups: hd?.groups || [] };
}

function initLandmarks(T, { scene, camera, controls, renderer, getNight, place }) {
  let q = 1;
  try {
    const p = new URLSearchParams(location.search);
    const low = window.__river?.quality === "low" || matchMedia("(pointer: coarse)").matches;
    q = p.get("hd") === "1" ? 1 : low ? 0.5 : 1;
  } catch {}

  const state = { groups: [], mats: [], lastNight: -1, frames: 0, mandir: null };
  const hide = () => {
    scene.traverse((o) => {
      const n = o.name, pn = o.parent?.name;
      if (HIDE_WADA.has(n) || HIDE_WADA.has(pn) || HIDE_MANDIR.has(n) || HIDE_MANDIR.has(pn)) o.visible = false;
    });
  };

  // The old Grounds_Fences / Grounds_Lamps meshes cover the whole precinct; drop only their triangles that fall
  // inside the fort walls, where the new garden walks, kerbs and lamps now are.
  const insideWada = (x, z) => x > -59.3 && x < 71.2 && z > -61.8 && z < 89.6;
  const clipped = new Set();
  let noStep = [], holes = [];
  const inRects = (x, z, rs) => rs.some(([a, c, bb, d]) => x > a && x < bb && z > c && z < d);
  const clipInterior = () => {
    scene.traverse((o) => {
      const nm = o.name + " " + (o.parent?.name || "");
      if (!o.isMesh || clipped.has(o) || !/^Grounds_(Fences|Lamps|Palace)|^City_Roads/.test(nm)) return;
      // City_Roads: inside the fort walls these are only the old paved garden walks, which the photo does not show
      const palace = /^Grounds_Palace/.test(nm);
      if (palace && !noStep.length) return;
      const g = o.geometry, pos = g?.attributes?.position;
      if (!pos) return;
      clipped.add(o);
      o.updateWorldMatrix(true, false);
      const e = o.matrixWorld.elements;
      const idx = g.index ? g.index.array : null;
      const n = idx ? idx.length : pos.count;
      const keep = [];
      const wx = (i) => e[0] * pos.getX(i) + e[4] * pos.getY(i) + e[8] * pos.getZ(i) + e[12];
      const wz = (i) => e[2] * pos.getX(i) + e[6] * pos.getY(i) + e[10] * pos.getZ(i) + e[14];
      for (let k = 0; k < n; k += 3) {
        const a = idx ? idx[k] : k, b = idx ? idx[k + 1] : k + 1, c = idx ? idx[k + 2] : k + 2;
        const cx = (wx(a) + wx(b) + wx(c)) / 3, cz = (wz(a) + wz(b) + wz(c)) / 3;
        if (palace ? !inRects(cx, cz, noStep) : !insideWada(cx, cz)) keep.push(a, b, c);
      }
      if (keep.length !== n) g.setIndex(keep);
    });
  };

  // cut the ground open over sunken parts of the HD model: clip the ground materials found under them to a box
  const holed = new Set();
  // v51.1: each mesh is ray-tested once. Before, every call (every 20 frames for 2 minutes) re-tested all
  // the city's meshes, which cost 0.5-2 s of frozen page each time.
  const holeChecked = new WeakSet();
  const cutHoles = () => {
    if (!holes.length || !T.Plane || !T.Vector3 || !T.Raycaster || !renderer) return;
    const mine = new Set(); for (const g of state.groups) g.traverse((o) => mine.add(o));
    // v51.3: only meshes whose bounding sphere reaches a hole at ground level get ray-tested (before, every city mesh,
    // vehicle and person was ray-tested 25 times per hole: ~1.6 s of frozen page). Moving vehicles/crowd are skipped.
    const moving = new Set(); for (const c of scene.children) if (c.name === "wada-real-vehicles" || c.name === "wada-crowd-system") c.traverse((o) => moving.add(o));
    const cen = new T.Vector3();
    const nearHole = (o) => {
      const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return false;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const bs = g.boundingSphere; if (!bs) return true;
      cen.copy(bs.center).applyMatrix4(o.matrixWorld);
      const r = bs.radius * (o.matrixWorld.getMaxScaleOnAxis ? o.matrixWorld.getMaxScaleOnAxis() : 1);
      if (!Number.isFinite(r)) return true;
      if (cen.y - r > 0.7 || cen.y + r < -0.8) return false;
      for (const [x0, z0, x1, z1] of holes) {
        const dx = Math.max(x0 - cen.x, 0, cen.x - x1), dz = Math.max(z0 - cen.z, 0, cen.z - z1);
        if (dx * dx + dz * dz <= r * r) return true;
      }
      return false;
    };
    const targets = []; scene.traverse((o) => { if (o.isMesh && !mine.has(o) && !moving.has(o) && !o.isInstancedMesh && !holeChecked.has(o)) { holeChecked.add(o); if (nearHole(o)) targets.push(o); } });
    if (!targets.length) return;
    const rc = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
    for (const [x0, z0, x1, z1] of holes) {
      const planes = [new T.Plane(new T.Vector3(-1, 0, 0), x0), new T.Plane(new T.Vector3(1, 0, 0), -x1), new T.Plane(new T.Vector3(0, 0, -1), z0), new T.Plane(new T.Vector3(0, 0, 1), -z1)];
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
        rc.set(new T.Vector3(x0 + 0.3 + ((x1 - x0 - 0.6) * i) / 4, 4, z0 + 0.3 + ((z1 - z0 - 0.6) * j) / 4), down);
        for (const h of rc.intersectObjects(targets, false)) {
          if (h.point.y < -0.8 || h.point.y > 0.7) continue;
          for (const m of Array.isArray(h.object.material) ? h.object.material : [h.object.material]) {
            if (!m || holed.has(m)) continue;
            holed.add(m); m.clippingPlanes = (m.clippingPlanes || []).concat(planes); m.clipIntersection = true; m.needsUpdate = true;
          }
        }
      }
    }
    renderer.localClippingEnabled = true;
    console.info(`landmarks: ground cut: ${targets.length} meshes ray-tested, ${holed.size} materials clipped`);
  };

  const t0 = performance.now();
  try {
    const w = buildShaniwarWada(T, { quality: q });
    scene.add(w.group); state.groups.push(w.group); state.mats.push(w.mats);
    noStep = w.group.userData.noStep || []; holes = w.group.userData.holes || [];
    console.info(`landmarks: Shaniwar Wada HD built, ${Math.round(w.tris / 1000)}k triangles, ${w.group.children.length} meshes`);
  } catch (e) { console.warn("Shaniwar Wada HD skipped:", e); }
  const t1 = performance.now();
  // v51.1: the temple and the ground cut are built in later tasks, so the page never freezes for the whole set at once
  const buildMandir = () => { const t1 = performance.now(); try {
    const d = buildDagdushethMandir(T, { quality: q, onTextures: () => { if (renderer) renderer.shadowMap.needsUpdate = true; } });
    // Grounds_Dagdusheth centre; the front faces +x (the road). Stand on the lowest ground under the plinth.
    let gy = 0;
    try {
      const g = window.__groundH;
      if (g) { gy = Infinity; for (const dx of [-11, 0, 11]) for (const dz of [-14, 0, 14]) gy = Math.min(gy, g(82.44 + dx, 341.36 + dz)); }
      if (!Number.isFinite(gy)) gy = 0;
    } catch { gy = 0; }
    d.group.position.set(82.44, gy, 341.36);
    scene.add(d.group); state.groups.push(d.group); state.mats.push(d.mats); state.mandir = d;
    console.info(`landmarks: Dagdusheth Mandir HD built, ${Math.round(d.tris / 1000)}k triangles, ${d.group.children.length} meshes`);
  } catch (e) { console.warn("Dagdusheth Mandir HD skipped:", e); }
  console.info(`landmarks: Dagdusheth built in ${Math.round(performance.now() - t1)} ms`);
  hide(); if (renderer) renderer.shadowMap.needsUpdate = true; };
  console.info(`landmarks: Shaniwar Wada built in ${Math.round(t1 - t0)} ms`);
  setTimeout(buildMandir, 40);
  // v49: the street from Shaniwar Wada to Dagdusheth (shopfronts, Kasba Ganpati arch, temple forecourt); ?street=0 = off
  if (new URLSearchParams(location.search).get("street") !== "0") {
    fetch(new URL("./streetscape_facades.json?v=49.0", import.meta.url)).then((r) => r.json()).catch(() => ({ fronts: [] })).then((facades) => {
      try {
        const t2 = performance.now();
        const s = buildStreetscape(T, { quality: q, facades, groundH: window.__groundH });
        scene.add(s.group); state.groups.push(s.group); state.mats.push(s.mats); state.lastNight = -1;
        try { window.__wadaStreet = { stalls: s.stalls, group: s.group }; } catch {}
        if (renderer) renderer.shadowMap.needsUpdate = true;
        console.info(`landmarks: Streetscape HD built, ${Math.round(s.tris / 1000)}k triangles, ${s.group.children.length} meshes, ${s.bays} shop bays, ${Math.round(performance.now() - t2)} ms`);
      } catch (e) { console.warn("Streetscape HD skipped:", e); }
    });
  }
  hide();
  try { clipInterior(); } catch (e) { console.warn("fence clip skipped:", e); }
  setTimeout(() => { try { scene.updateMatrixWorld(true); cutHoles(); } catch (e) { console.warn("ground hole skipped:", e); } }, 80);
  if (renderer) renderer.shadowMap.needsUpdate = true;
  try { window.__wadaHD = { scene, camera, controls, renderer, groups: state.groups }; } catch {}

  function update() {
    state.frames++;
    if (holes.length && state.frames % 20 === 0 && performance.now() - t0 < 120000) { try { cutHoles(); } catch {} } // the terrain ground arrives async
    if (state.frames < 600 && state.frames % 60 === 0) { hide(); try { clipInterior(); cutHoles(); } catch {} } // parts that stream in late (the terrain ground loads async)
    const night = getNight ? getNight() : 0;
    if (state.mandir?.update) state.mandir.update(night, performance.now() / 1000);
    if (Math.abs(night - state.lastNight) < 0.02) return;
    state.lastNight = night;
    for (const m of state.mats) m.setNight(night);
  }
  return { update, get loaded() { return state.groups.length > 0; }, groups: state.groups };
}

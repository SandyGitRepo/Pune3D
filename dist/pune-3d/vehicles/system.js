// Full Pune 3D Realistic Vehicle System (v47 traffic physics + rules):
//   - Hero boxy 4x4 (MH 12, "07" spare cover, fluttering orange flag, luggage & jerry cans)
//   - Diverse Indian traffic: auto-rickshaws, hatchbacks, sedans, 4x4s, supercars, buses,
//     scooters, motorbikes, and bicycles (zero logos, zero external downloads)
//   - v47: smooth lane paths through bends and junctions (no snapping), IDM car-following physics,
//     braking for curves by grip, spring-damper suspension, two-wheelers lean into turns
//   - v47: traffic signals at main junctions (stop lines, zebras), give way at other junctions,
//     keep left, road speed limits, turn indicators and brake lights, no driving on footpaths
//   - v47: never drives into other vehicles, people, cows, parked vehicles or the walker;
//     passes walkers at the road edge with a side gap; gridlocks out of view are cleared
//   - Faint fading tyre marks & light wheel dust puffs on dusty/unpaved patches
//   - Controls: "Traffic" on/off button + "Follow car" smooth chase camera with touch drag
//   - Auto-scales shadows, dust, and distant vehicle count if FPS dips; prefers-reduced-motion aware
//   Audit tool: tools/vehicle_audit (counts overlaps, people hit, footpath use, jumps, red-light runs)

import { VEHICLE_CONFIG } from "./config.js?v=49.0";
import { getVehicleTextures } from "./textures.js?v=45.25";
import { buildBoxy4x4, buildAuto, buildCar, buildBus, buildTwoWheeler } from "./models.js?v=45.25";
import { loadVehicleGLB, mapKindToGlbKey, attachGlbToVehicle } from "./glb_loader.js?v=45.25";
import {
  KIND_PHYS, TWO_WHEEL, roadLimit, buildNetwork, buildSignalVisuals, signalState, makePath, extendPath,
  computeCurvature, trimPath, samplePath, idm, B_EMERG, laneOffset,
} from "./traffic_core.js?v=49.0";
import { buildHDVehicle, hdSupported, hdPrewarm } from "./hd_models.js?v=49.0";
import { buildStreetParking } from "./street_parking.js?v=51.3";
import { buildFarMerge, farMaterials } from "./far_merge.js?v=51.2";

export function initVehicleSystem(THREE, ctx) {
  const { scene, camera, controls, graph, parkedArray, wadaPush, wadaFencePush, isEdgeBlocked, getWalkPos, getNight, getPreset, getPedestrians, getCrowdObstacles, gltfLoader, isWalkMode, setWalkMode } = ctx;
  if (!graph || !graph.nodes?.length) return null;

  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cfg = VEHICLE_CONFIG;
  // Hyper-detailed procedural near LOD (hd_models.js); ?hd=0 falls back to the old near GLBs
  const HD_ON = !(typeof location !== "undefined" && /[?&]hd=0\b/.test(location.search));
  const HD_RADIUS = 32, HD_MAX = 10;
  const FAR_R = window.__quality?.fast ? 40 : 60, FAR_ON = !/[?&#]farlod=0\b/.test(location.search + location.hash);
  let farBuilt = 0;
  let hdBuiltThisFrame = 0, hdShown = 0;
  const tex = getVehicleTextures(THREE, cfg.hero.plateText, cfg.hero.spareNumber);

  // Set real CC0 outdoor HDRI (urban_street_04) as scene.environment so paint, metal & glass reflect it across ALL maps!
  let hdriEnvTex = tex.envMap;
  if (!scene.environment) {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const ec = document.createElement("canvas"); ec.width = 512; ec.height = 256;
        ec.getContext("2d").drawImage(img, 0, 0, 512, 256);
        const t = new THREE.CanvasTexture(ec);
        t.colorSpace = THREE.SRGBColorSpace;
        t.mapping = 303; // EquirectangularReflectionMapping
        t.needsUpdate = true;
        scene.environment = t;
        hdriEnvTex = t;
        // Refresh envMap on already-attached GLB materials
        for (const v of vehicles) {
          for (const rig of [v.glbNear, v.glbFar]) {
            if (!rig?.group) continue;
            rig.group.traverse((o) => {
              if (o.isMesh && o.material && o.material.envMap !== undefined) {
                o.material.envMap = t;
                o.material.needsUpdate = true;
              }
            });
          }
        }
      };
      img.src = "./vehicles/env/urban_street_04_env.jpg?v=45.19";
    } catch {}
    if (tex.envMap) scene.environment = tex.envMap;
  }

  const root = new THREE.Group();
  root.name = "wada-real-vehicles";
  scene.add(root);

  // Road network, junctions and traffic signals
  const net = buildNetwork(graph, isEdgeBlocked);
  const drivable = [];
  for (let e = 0; e < graph.ea.length; e++) if (net.drive[e]) drivable.push(e);
  if (!drivable.length) return null;
  const signalVis = buildSignalVisuals(THREE, graph, net, root);
  let recycleIdx = 0;
  const stats = { redRuns: 0, respawns: 0, recycled: 0, unlocked: 0, signals: net.signals.length, junctions: net.junctions.size };

  const vehicles = [];
  // narrow old-city gallis (< 5 m) are for two-wheelers and autos only
  const MIN_W = (kind) => (kind === "bus" ? 8.0 : kind === "supercar" || kind === "suv4x4" || kind === "hero" ? 6.2 : TWO_WHEEL.has(kind) ? 4.0 : kind === "auto" ? 4.5 : 5.0);
  const LANE_FRAC = (kind) => (kind === "bicycle" ? 0.9 : kind === "scooter" || kind === "motorbike" ? 0.72 : kind === "auto" ? 0.55 : 0.45);

  // Place vehicle v on edge e (direction dir, h metres in) with a fresh path
  function placeOn(v, e, dir, h) {
    v.route = [{ e, dir, h0: h }];
    v.path = makePath();
    v.s = 0; v.hint = 0;
    extendPath(v, graph, net, 40, chooseNext, v.push);
    computeCurvature(v.path);
    v.e = e; v.v = Math.min(v.vmax, roadLimit(graph.ew[e])) * 0.5;
    v.snap = true; v.stuckT = 0; v.waitT = 0; v.leaderId = -1;
    poseVehicle(v, 0);
  }
  function freeSpot(e, h, halfL) {
    const n = graph.nodes, a = graph.ea[e], b = graph.eb[e], len = graph.elen[e] || 1;
    const x = n[a * 3] + (n[b * 3] - n[a * 3]) * (h / len), z = n[a * 3 + 2] + (n[b * 3 + 2] - n[a * 3 + 2]) * (h / len);
    for (const o of vehicles) if (o.path && Math.hypot(o.x - x, o.z - z) < o.model.halfL + halfL + 4) return false;
    if (net.junctions.has(a) && h < 14) return false;
    if (net.junctions.has(b) && len - h < 14) return false;
    return true;
  }
  function pickSpawn(v, pool, awayFrom, near) {
    for (let tries = 0; tries < 40; tries++) {
      const e = pool[Math.floor(Math.random() * pool.length)];
      if (near) {
        const n = graph.nodes, a = graph.ea[e], dd = Math.hypot(n[a * 3] - near.x, n[a * 3 + 2] - near.z);
        if (dd < near.r0 || dd > near.r1) continue;
        if (near.cam && dd < 130) { // not inside the current view
          const c = near.cam, fx = -Math.sin(c.rotation.y), fz = -Math.cos(c.rotation.y);
          const wx = n[a * 3] - c.position.x, wz = n[a * 3 + 2] - c.position.z, wl = Math.hypot(wx, wz) || 1;
          const dir = new THREE.Vector3(); c.getWorldDirection(dir); const dl = Math.hypot(dir.x, dir.z) || 1;
          if ((wx * dir.x + wz * dir.z) / (wl * dl) > 0.35) continue;
          void fx; void fz;
        }
      }
      const len = graph.elen[e];
      if (len < 6) continue;
      const h = len * (0.15 + Math.random() * 0.55);
      if (!freeSpot(e, h, v.model.halfL)) continue;
      if (awayFrom) {
        const n = graph.nodes, a = graph.ea[e];
        if (Math.hypot(n[a * 3] - awayFrom.x, n[a * 3 + 2] - awayFrom.z) < 150) continue;
      }
      const dir = Math.random() < 0.5 ? 1 : -1;
      placeOn(v, e, dir, dir > 0 ? h : len - h); // h0 is measured in the direction of travel
      return true;
    }
    return false;
  }

  const spawns = (kind, count, hub = null) => {
    const wide = drivable.filter((e) => graph.ew[e] >= MIN_W(kind) + 0.3);
    const pool = wide.length ? wide : drivable;
    // ~half of the street vehicles near the centre so roads look lively right away (all of them around a bus hub)
    const cx = hub ? hub.x : (graph.centre?.[0] || 0), cz = hub ? hub.z : (graph.centre?.[1] || -120), cr = hub ? hub.r || 220 : 160;
    const nearPool = pool.filter((e) => {
      const a = graph.ea[e], ax = graph.nodes[a * 3], az = graph.nodes[a * 3 + 2];
      return Math.hypot(ax - cx, az - cz) < cr;
    });
    for (let i = 0; i < count; i++) {
      let model;
      if (kind === "hero") model = buildBoxy4x4(THREE, { ...cfg.hero, isHero: true });
      else if (kind === "auto") model = buildAuto(THREE);
      else if (kind === "hatch" || kind === "sedan" || kind === "supercar") {
        const pal = cfg.colors[kind]; model = buildCar(THREE, kind, pal[i % pal.length]);
      } else if (kind === "suv4x4") {
        const pal = cfg.colors.suv4x4; model = buildBoxy4x4(THREE, { bodyColor: pal[i % pal.length], roofColor: 0xf1f3f5, withRack: i % 2 === 0 });
      } else if (kind === "bus") {
        model = buildBus(THREE, cfg.colors.bus[i % cfg.colors.bus.length]);
      } else {
        const pal = cfg.colors[kind === "motorbike" ? "bike" : kind]; model = buildTwoWheeler(THREE, kind, pal[i % pal.length]);
      }
      model.root.rotation.order = "YXZ";
      root.add(model.root);
      const baseV = kind === "hero" ? cfg.hero.maxSpeed : (cfg.speeds[kind] || 7.0);
      const ph = KIND_PHYS[kind] || KIND_PHYS.hatch;
      const vObj = {
        id: vehicles.length, kind, model, isHero: kind === "hero", tintColor: null, ph, wb: ph[5],
        twoWheel: TWO_WHEEL.has(kind),
        rMin: kind === "bus" ? 6.5 : kind === "auto" ? 3 : TWO_WHEEL.has(kind) ? 2 : kind === "hatch" ? 4.5 : 5.2, // min turning radius (m)
        glbNear: null, glbFar: null, glbMode: "proc",
        e: 0, dir: 1, s: 0, route: null, path: null, hint: 0,
        laneFrac: LANE_FRAC(kind) + (Math.random() - 0.5) * 0.08,
        minW: MIN_W(kind),
        vmax: baseV * 1.25 * (0.9 + Math.random() * 0.2),
        v: 0, acc: 0, ang: 0,
        x: 0, y: 0, z: 0, hx: 1, hz: 0, dx: 1, dz: 0,
        prevAngle: 0, lat: 0, latT: 0, steer: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, lean: 0, slope: 0, heave: 0, heaveV: 0, spin: 0,
        snap: true, markAcc: 0, dustAcc: 0, blink: 0, stuckT: 0, waitT: 0, leaderId: -1, grantT: 0,
      };
      // keep the lane clear of facades, the Wada railing and footpath edges
      vObj.push = (x, z) => {
        const p = { x, z };
        if (wadaFencePush) { const q = { x, z }; if (wadaFencePush(q, model.halfW + 1.35, true) && Math.hypot(q.x - x, q.z - z) < 3.5) { p.x = q.x; p.z = q.z; } }
        if (wadaPush) { const q = { x: p.x, z: p.z }; if (wadaPush(q, model.halfW + 1.15) && Math.hypot(q.x - p.x, q.z - p.z) < 2.8) { p.x = q.x; p.z = q.z; } }
        return p;
      };
      // HD body variant (off-roader, van, compact SUV, taxi) drawn over the base kind's physics
      const vars = cfg.variants && cfg.variants[kind];
      if (vars) { let r = Math.random(); for (const [vk, w] of vars) { if (r < w) { vObj.hdKind = vk; break; } r -= w; } }
      if (vObj.hdKind === "van") { model.halfL = 2.78; model.halfW = 1.04; model.body.scale.set(1.2, 1.18, 1.07); }
      if (kind === "hero") vObj.tintColor = cfg.hero.bodyColor;
      else if (kind === "hatch" || kind === "sedan" || kind === "supercar") vObj.tintColor = cfg.colors[kind][i % cfg.colors[kind].length];
      else if (kind === "suv4x4") vObj.tintColor = cfg.colors.suv4x4[i % cfg.colors.suv4x4.length];
      else if (kind === "scooter" || kind === "motorbike") { const pal = cfg.colors[kind === "motorbike" ? "bike" : kind]; vObj.tintColor = pal[i % pal.length]; }
      if (vObj.hdKind && cfg.colors[vObj.hdKind]) { const pal = cfg.colors[vObj.hdKind]; vObj.tintColor = pal[i % pal.length]; }
      vObj.pool = pool;
      if (!pickSpawn(vObj, (nearPool.length && (hub || i % 2 === 0)) ? nearPool : pool) && !pickSpawn(vObj, pool)) {
        root.remove(model.root); continue;
      }
      vehicles.push(vObj);
    }
  };

  // Hero 4x4 first, on a wide road near Shaniwar Wada / the fort
  spawns("hero", 1);
  const hero = vehicles[0];
  const fortWide = drivable.filter((e) => {
    const a = graph.ea[e], ax = graph.nodes[a * 3], az = graph.nodes[a * 3 + 2];
    return graph.ew[e] >= 6.5 && graph.elen[e] > 20 && Math.hypot(ax, az + 145) < 120;
  });
  if (hero && fortWide.length) placeOn(hero, fortWide[0], 1, graph.elen[fortWide[0]] * 0.35);

  for (const [k, n] of Object.entries(cfg.counts)) spawns(k, n);
  // extra buses around this map's bus hubs (Swargate on the south map)
  const place = (typeof location !== "undefined" && new URLSearchParams(location.search).get("place")) || "oldcity";
  for (const hub of (cfg.busHubs && cfg.busHubs[place]) || []) spawns("bus", hub.extra, hub);
  vehicles.forEach((v, i) => { v.id = i; });
  // Worn, faded white road paint (the Grounds_Street markings look brand new otherwise)
  let markingsFaded = false, markTry = 0;
  function fadeRoadMarkings(sc) {
    let done = false;
    sc.traverse((o) => {
      if (!o.isMesh || !/^Grounds_Street/.test(o.name + " " + (o.parent?.name || ""))) return;
      const c = o.geometry?.attributes?.color, p = o.geometry?.attributes?.position;
      if (!c || !p || o.geometry.userData.faded) return;
      for (let i = 0; i < c.count; i++) {
        const r = c.getX(i), g = c.getY(i), b = c.getZ(i);
        if (r > 0.7 && g > 0.7 && b > 0.66 && Math.abs(r - b) < 0.09) {
          const tri = Math.floor(i / 3), h = Math.abs(Math.sin(tri * 12.9898 + p.getX(i) * 0.37) * 43758.5453) % 1;
          const k = 0.38 + 0.3 * h; // how much paint is left
          c.setXYZ(i, 0.3 + (r - 0.3) * k, 0.3 + (g - 0.3) * k, 0.31 + (b - 0.31) * k);
        }
      }
      c.needsUpdate = true; o.geometry.userData.faded = true; done = true;
    });
    return done;
  }

  // Parked two-wheeler rows, waiting autos and railing-side cars (instanced, near the camera only)
  let parking = null;
  if (HD_ON && parkedArray) {
    const placeId = (typeof location !== "undefined" && new URLSearchParams(location.search).get("place")) || "oldcity";
    const build = (fortPoly) => {
      try {
        parking = buildStreetParking(THREE, {
          graph, root, parkedArray, camera, fortPoly,
          shopTest: wadaPush ? (q) => wadaPush({ x: q.x, z: q.z }, 1.6) : null,
        });
      } catch (err) { console.warn("street parking failed", err); }
    };
    // the fort outline (cars park along its railing) comes from the map file, already in the browser cache
    fetch((placeId === "oldcity" ? "" : placeId + "/") + "wada_map.json").then((r) => r.json()).then((m) => build(m.fort || null)).catch(() => build(null));
  }
  if (HD_ON) hdPrewarm(THREE, ["hero", ...new Set(vehicles.map((v) => v.hdKind || v.kind))]);

  // Async upgrade ALL curved Blender GLBs (near + <1.3k far LOD) once loaded!
  if (gltfLoader) {
    const uniqueKeys = [...new Set(vehicles.map((v) => mapKindToGlbKey(v.kind)).filter(Boolean))];
    for (const key of uniqueKeys) {
      // the procedural HD models replace the near GLBs (no download) unless ?hd=0
      const nearByHD = HD_ON && vehicles.every((v) => mapKindToGlbKey(v.kind) !== key || hdSupported(v.kind));
      if (!nearByHD) loadVehicleGLB(gltfLoader, key, "near").then((tpl) => {
        if (!tpl) return;
        for (const v of vehicles) {
          if (mapKindToGlbKey(v.kind) !== key) continue;
          const up = attachGlbToVehicle(THREE, v, tpl, "near", v.tintColor, hdriEnvTex, tex.aoTex);
          if (!up) continue;
          up.group.visible = false;
          v.model.root.add(up.group);
          v.glbNear = up;
        }
      });
      loadVehicleGLB(gltfLoader, key, "far").then((tpl) => {
        if (!tpl) return;
        for (const v of vehicles) {
          if (mapKindToGlbKey(v.kind) !== key) continue;
          const up = attachGlbToVehicle(THREE, v, tpl, "far", v.tintColor, hdriEnvTex, null);
          if (!up) continue;
          up.group.visible = false;
          v.model.root.add(up.group);
          v.glbFar = up;
        }
      });
    }
  }

  // -------- Night headlight pools (instanced soft ground glow) --------
  const poolGeo = new THREE.PlaneGeometry(2.6, 7.6).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(3.8, 0.06, 0);
  const poolMat = new THREE.MeshBasicMaterial({ map: tex.headPoolTex, transparent: true, depthWrite: false, blending: 2, opacity: 0 });
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, vehicles.length);
  pools.frustumCulled = false; pools.count = 0; root.add(pools);

  // -------- Turn indicator flashes (instanced) --------
  const maxInd = 160;
  const indMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa21a, toneMapped: false }), maxInd);
  indMesh.frustumCulled = false; indMesh.count = 0; root.add(indMesh);

  // -------- Faint fading tyre marks (only on dusty/edge patches) --------
  const maxMarks = cfg.performance.maxTyreMarks;
  const markGeo = new THREE.PlaneGeometry(0.95, 1.35).rotateX(-Math.PI / 2);
  const markMat = new THREE.MeshBasicMaterial({ map: tex.markTex, transparent: true, depthWrite: false, opacity: 0.38 });
  const marks = new THREE.InstancedMesh(markGeo, markMat, maxMarks);
  marks.frustumCulled = false; marks.count = 0; root.add(marks);
  const markList = [];

  // -------- Light wheel dust particles (dusty/narrow unpaved patches only) --------
  const maxDust = reduced ? 0 : cfg.performance.maxDustParticles;
  const dustGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const dustMat = new THREE.MeshBasicMaterial({ map: tex.dustTex, transparent: true, depthWrite: false, opacity: 0.55 });
  const dustMesh = maxDust ? new THREE.InstancedMesh(dustGeo, dustMat, maxDust) : null;
  if (dustMesh) { dustMesh.frustumCulled = false; dustMesh.count = 0; root.add(dustMesh); }
  const dustList = Array.from({ length: maxDust }, () => ({ active: false, age: 0, life: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0.4 }));

  const dummy = new THREE.Object3D();
  let enabled = cfg.enabled;
  let following = false;
  let chaseYawOffset = 0, chasePitch = 0.24, chaseDist = 9.2;
  let chasePos = new THREE.Vector3(), chaseLook = new THREE.Vector3(), chaseInit = false;
  let fpsAvg = 60, qualityScale = 1.0, time = 0;

  // Next edge at a node: prefer going straight and wide roads, stay near the map's homes
  function chooseNext(v, curE, node) {
    const G = graph, n = G.nodes;
    const len = G.elen[curE] || 1;
    const other = G.ea[curE] === node ? G.eb[curE] : G.ea[curE];
    const ix = (n[node * 3] - n[other * 3]) / len, iz = (n[node * 3 + 2] - n[other * 3 + 2]) / len;
    let sum = 0; const c = [];
    for (const e of G.adj[node]) {
      if (e === curE || !net.drive[e] || G.ew[e] < v.minW) continue;
      const o = G.ea[e] === node ? G.eb[e] : G.ea[e], l = G.elen[e] || 1;
      const ox = (n[o * 3] - n[node * 3]) / l, oz = (n[o * 3 + 2] - n[node * 3 + 2]) / l;
      let w = Math.min(G.ew[e], 12) * Math.max(0.08, 1.1 + ix * ox + iz * oz);
      if (G.ew[e] < cfg.narrowRoadWidth && v.minW >= 5) w *= 0.25;
      if (net.deg[o] === 1) w *= 0.03; // avoid dead ends (U-turns block narrow lanes)
      const home = (G.homes && G.homes[0]) || [G.centre[0], G.centre[1], G.leash];
      const dNew = Math.hypot(n[o * 3] - home[0], n[o * 3 + 2] - home[1]);
      if (dNew > (home[2] || G.leash)) w *= 0.08;
      c.push(e, w); sum += w;
    }
    if (!c.length) return -1;
    let r = Math.random() * sum;
    for (let i = 0; i < c.length; i += 2) { r -= c[i + 1]; if (r <= 0) return c[i]; }
    return c[0];
  }

  // Pose from the path: centre at s, heading from the axle chord, slope pitch from heights
  function poseVehicle(v, d) {
    const P = v.path;
    const c = samplePath(P, v.s, v.hint);
    if (!c) return;
    v.hint = c.i;
    const half = v.wb * 0.5;
    const f = samplePath(P, v.s + half, c.i), r = samplePath(P, Math.max(0, v.s - half), c.i);
    let hx = f.x - r.x, hz = f.z - r.z;
    const hl = Math.hypot(hx, hz);
    if (hl > 1e-3) { hx /= hl; hz /= hl; } else { hx = c.tx; hz = c.tz; }
    v.lat += ((v.latT || 0) - v.lat) * (1 - Math.exp(-2.2 * d));
    v.x = c.x - hz * v.lat; v.z = c.z + hx * v.lat; v.y = c.y;
    v.hx = hx; v.hz = hz; v.dx = c.tx; v.dz = c.tz;
    v.k = c.k;
    v.e = c.e != null ? c.e : v.e;
    const slope = Math.atan2(f.y - r.y, Math.max(0.5, hl));
    v.slope = v.snap ? slope : v.slope + (slope - v.slope) * Math.min(1, d * 6);
    const ang = Math.atan2(-hz, hx);
    v.ang = ang;
    if (v.snap) { v.prevAngle = ang; v.snap = false; v.model.root.position.set(v.x, v.y, v.z); }
  }

  // Spatial grid helpers (20 m cells)
  const CELL = 20;
  const key = (x, z) => (Math.floor(x / CELL) + 2000) * 5000 + (Math.floor(z / CELL) + 2000);
  const vGrid = new Map(), pGrid = new Map();
  function gridAdd(G, x, z, item) { const k = key(x, z); let a = G.get(k); if (!a) G.set(k, (a = [])); a.push(item); }

  // First point on v's path (from its front, up to `look` m) that an object of radius r at (ox,oz) touches.
  // Returns distance from v's front bumper along the path, or 99.
  function pathHit(v, ox, oz, r, margin, look) {
    const P = v.path, S = P.s;
    const w = v.model.halfW + r + margin, w2 = w * w;
    const sFront = v.s; // from our centre: anything touching our front half counts
    for (let i = Math.max(1, v.hint); i < S.length; i++) {
      if (S[i] < sFront) continue;
      if (S[i - 1] > v.s + look) break;
      // exact entry point of the clearance circle on segment (i-1 → i)
      const ax = P.x[i - 1], az = P.z[i - 1], sx = P.x[i] - ax, sz = P.z[i] - az;
      const L = S[i] - S[i - 1] || 1e-6;
      const ux = sx / L, uz = sz / L;
      const t = (ox - ax) * ux + (oz - az) * uz;
      const qx = ax + ux * t - ox, qz = az + uz * t - oz;
      const d2 = qx * qx + qz * qz;
      if (d2 >= w2) continue;
      const tEnter = t - Math.sqrt(w2 - d2);
      if (tEnter > L) continue;
      const sHit = S[i - 1] + Math.max(0, tEnter);
      if (sHit < sFront && t < 0) continue;
      return Math.max(0, Math.max(sHit, sFront) - v.s - v.model.halfL);
    }
    return 99;
  }

  function otherCircles(o) {
    const L = o.model.halfL, W = o.model.halfW;
    const nC = Math.max(1, Math.min(5, Math.ceil(L / Math.max(0.3, W))));
    const out = [];
    for (let i = 0; i < nC; i++) {
      const t = nC === 1 ? 0 : -1 + (2 * i) / (nC - 1);
      out.push([o.x + o.hx * (L - W) * t, o.z + o.hz * (L - W) * t]);
    }
    return out;
  }

  const _camDir = new THREE.Vector3();
  function inView(x, z) {
    const c = camera.position, dx = x - c.x, dz = z - c.z, dl = Math.hypot(dx, dz);
    if (dl < 12) return true;
    if (dl > 260) return false;
    camera.getWorldDirection(_camDir);
    const fl = Math.hypot(_camDir.x, _camDir.z);
    if (fl < 0.2) return dl < 200; // looking straight down: treat the area below as visible
    return (dx * _camDir.x + dz * _camDir.z) / (dl * fl) > 0.45;
  }

  function releaseJunction(v) {
    for (const ev of v.path.ev) {
      if (ev.j && ev.held) { ev.j.occ = ev.j.occ.filter((q) => q.v !== v); ev.held = false; }
      if (ev.j) ev.j.approach.delete(v);
    }
  }

  // Would v's movement through ev clash with o's movement through oev?
  function clash(v, ev, o, oev) {
    if (oev.fromE === ev.fromE && oev.toE === ev.toE) return false; // same movement: queue behind
    const P = v.path, Q = o.path;
    const w = v.model.halfW + o.model.halfW + 0.45, w2 = w * w;
    const i0 = Math.max(0, ev.i0 - 1), i1 = Math.min(P.x.length - 1, ev.i1 + 1);
    const k0 = Math.max(0, oev.i0 - 1), k1 = Math.min(Q.x.length - 1, oev.i1 + 1);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const dx = P.x[i] - Q.x[k], dz = P.z[i] - Q.z[k];
      if (dx * dx + dz * dz < w2) return true;
    }
    return false;
  }

  // Right of way at junction ev for vehicle v (called while approaching)
  function mayEnter(v, ev, dStop) {
    const j = ev.j;
    // 1. anyone already in the box on a crossing path?
    for (const q of j.occ) if (q.v !== v && clash(v, ev, q.v, q.ev)) return false;
    // 2. give way to higher-priority traffic that is about to arrive
    const myEta = dStop / Math.max(1, v.v);
    for (const [o, q] of j.approach) {
      if (o === v) continue;
      const oEta = q.dStop / Math.max(1, o.v);
      if (oEta > 4.5) continue;
      let theyGo = false;
      if (j.signal) {
        // on green, turning right across oncoming traffic gives way to it
        theyGo = ev.turn === "R" && q.ev.phase === ev.phase && q.ev.turn !== "R" && q.ev.fromE !== ev.fromE;
      } else if (q.ev.major && !ev.major) theyGo = true;
      else if (q.ev.major === ev.major) theyGo = q.t0 < v.arriveT - 0.3 || (Math.abs(q.t0 - v.arriveT) <= 0.3 && o.id < v.id);
      if (theyGo && v.waitT < 9 && clash(v, ev, o, q.ev)) return false;
      void myEta;
    }
    return true;
  }

  // Physics + rules step for one vehicle
  function simVehicle(v, d, ctxF) {
    const P = v.path, ph = v.ph;
    const bComf = ph[1];
    const look = Math.max(34, (v.v * v.v) / (2 * bComf) + 22);
    extendPath(v, graph, net, look + 12, chooseNext, v.push);
    if (P._kdone !== P.x.length) { computeCurvature(P, Math.max(1, (P._kdone || 1) - 2)); P._kdone = P.x.length; }

    // ---- free-road speed: road limit, narrow lanes, grip on curves ahead
    const ew = graph.ew[v.e] || 6;
    let v0 = Math.min(v.vmax, roadLimit(ew)) * (ew < cfg.narrowRoadWidth ? cfg.hero.narrowSpeedFactor + 0.15 : 1);
    const aLat = ph[4];
    for (let i = v.hint; i < P.s.length; i++) {
      const dd = P.s[i] - v.s;
      if (dd > look) break;
      const kk = Math.abs(P.k[i]);
      if (kk < 0.004) continue;
      const vc = Math.sqrt(aLat / kk);
      const lim = Math.sqrt(vc * vc + 2 * bComf * 0.8 * Math.max(0, dd - v.model.halfL));
      if (lim < v0) v0 = lim;
    }
    v0 = Math.max(1.2, v0);

    // ---- obstacles on the path ahead
    let gap = 99, lv = 0, leader = -1, why = "free";
    let oncoming = false, latT = 0, passSlow = false, crawl = false, rightRoom = 9;
    const pedList = [];
    const cx0 = Math.floor((v.x - look) / CELL), cx1 = Math.floor((v.x + look) / CELL);
    const cz0 = Math.floor((v.z - look) / CELL), cz1 = Math.floor((v.z + look) / CELL);
    for (let gx = cx0; gx <= cx1; gx++) for (let gz = cz0; gz <= cz1; gz++) {
      const k = (gx + 2000) * 5000 + (gz + 2000);
      const vs = vGrid.get(k);
      if (vs) for (const o of vs) {
        if (o === v) continue;
        const ddx = o.x - v.x, ddz = o.z - v.z;
        if (ddx * ddx + ddz * ddz > (look + 8) * (look + 8)) continue;
        // ignore anything clearly behind us
        if (ddx * v.hx + ddz * v.hz < 0 && o.hx * v.hx + o.hz * v.hz > 0 && o.v > 0.5) continue; // same way, behind our centre and moving: they brake for us
        if (ddx * v.hx + ddz * v.hz < -(v.model.halfL * 0.5 + o.model.halfL)) continue; // clearly behind us
        const oppose = o.hx * v.hx + o.hz * v.hz;
        if (oppose < -0.5 && ddx * ddx + ddz * ddz < 35 * 35) oncoming = true;
        // someone alongside on our right (overtaking two-wheeler etc.): don't drift into them
        {
          const fw = ddx * v.hx + ddz * v.hz, sd = -ddx * v.hz + ddz * v.hx;
          if (Math.abs(fw) < v.model.halfL + o.model.halfL + 1.5 && sd > 0) {
            const room = sd - o.model.halfW - v.model.halfW - 0.3;
            if (room < rightRoom) rightRoom = room;
          }
        }
        const margin = oppose < -0.5 ? -0.05 : 0.28; // oncoming traffic squeezes past mirror to mirror
        let g = 99;
        // compare against our path shifted by our current side drift
        for (const [ox, oz] of otherCircles(o)) { const h = pathHit(v, ox + v.hz * v.lat, oz - v.hx * v.lat, o.model.halfW, margin, look); if (h < g) g = h; }
        if (g >= 99) continue;
        // head-on standoff in a tight lane for a while: the one with right of way squeezes past if
        // the gap is at least mirror-to-mirror wide
        if (oppose < -0.5 && o.leaderId === v.id && v.standT > 5 && o.v < 0.3 && v.id < o.id) {
          const side = Math.abs(-ddx * v.hz + ddz * v.hx);
          if (side > (v.model.halfW + o.model.halfW) * 0.8) continue;
        }
        // side-by-side standoff (both waiting on each other for a while): the one in front moves off
        if (o.leaderId === v.id && v.v < 0.3 && o.v < 0.3 && v.standT > 1.5 && ddx * v.hx + ddz * v.hz < 0 && o.hx * v.hx + o.hz * v.hz > 0.3) continue;
        if (g < gap) { gap = g; lv = Math.max(0, o.v * (o.hx * v.dx + o.hz * v.dz)); leader = o.id; why = "veh"; }
      }
      const ps = pGrid.get(k);
      if (ps) for (const p of ps) pedList.push(p);
    }
    // People: pass walkers at the road edge with a safe side gap (drift toward the centre if the
    // road allows, slow down), stop for anyone standing or crossing in the way.
    {
      const P2 = v.path, hw = v.model.halfW;
      const off = laneOffset(graph, v.e, hw, v.laneFrac);
      const latMax = Math.min(oncoming ? Math.max(0, off - hw - 0.1) : off + 0.4, Math.max(v.lat, rightRoom));
      for (const p of pedList) {
        const ddx = p.x - v.x, ddz = p.z - v.z;
        const fwd = ddx * v.hx + ddz * v.hz;
        if (fwd < -0.2 || fwd > Math.min(look, 30)) continue;
        // nearest path point ahead
        let bi = -1, bd = 1e9;
        for (let i = v.hint; i < P2.s.length - 1; i++) {
          if (P2.s[i] > v.s + Math.min(look, 32)) break;
          const qx = p.x - P2.x[i], qz = p.z - P2.z[i], dd = qx * qx + qz * qz;
          if (dd < bd) { bd = dd; bi = i; }
        }
        if (bi < 0 || bd > 16) continue;
        const ds = (P2.s[bi + 1] - P2.s[bi]) || 1;
        const tx = (P2.x[bi + 1] - P2.x[bi]) / ds, tz = (P2.z[bi + 1] - P2.z[bi]) / ds;
        const q = (p.x - P2.x[bi]) * -tz + (p.z - P2.z[bi]) * tx; // + = right of the lane centre
        const along = P2.s[bi] - v.s - v.model.halfL;
        const clear = hw + p.r + 0.35;
        const need = q + clear; // lateral shift that clears a person on our left
        const sep = Math.abs(q - v.lat), hard = hw + p.r + 0.08;
        if (sep >= clear) {
          if (q < v.lat && need > 0 && need <= latMax && need > latT) latT = need; // hold the shift while passing
          if (sep < clear + 0.9 && along < 10) passSlow = true;
          continue;
        }
        if (q <= v.lat + 0.2 && p.r < 0.5 && need <= latMax) { if (need > latT) latT = need; passSlow = true; }
        if (sep >= hard) { crawl = true; continue; }       // close but not touching: creep past
        if (along < -0.3 && q <= v.lat && need <= latMax) continue; // beside us, we are already moving away
        const g = Math.max(0, along - 0.35);
        if (g < gap) { gap = g; lv = 0; leader = -1; why = "ped"; }
      }
    }
    if (parkedArray) {
      for (let k = 0; k < parkedArray.length; k += 3) {
        const px = parkedArray[k], pz = parkedArray[k + 1];
        if (Math.abs(px - v.x) > 20 || Math.abs(pz - v.z) > 20) continue;
        const r = Math.max(0.35, (parkedArray[k + 2] - 0.7) * 0.55);
        const g = pathHit(v, px, pz, r, 0.2, 20);
        if (g < gap) { gap = g; lv = 0; leader = -1; why = "parked"; }
      }
    }
    if (ctxF.wp) {
      const g = pathHit(v, ctxF.wp.x, ctxF.wp.z, 0.4, 0.5, 24);
      if (g < gap) { gap = g; lv = 0; leader = -1; why = "walker"; }
    }
    v.leaderId = leader;
    v.latT = latT;
    if (passSlow) v0 = Math.min(v0, 3.6);
    if (crawl) v0 = Math.min(v0, 1.4);

    // ---- junctions: signals, give way, don't block the box
    let stopAt = 99, stopWhy = "";
    v.turnSig = 0;
    for (const ev of P.ev) {
      if (ev.sExit + v.model.halfL < v.s) { if (ev.held) { ev.j.occ = ev.j.occ.filter((q) => q.v !== v); ev.held = false; } continue; }
      const toEnter = ev.sEnter - v.s;
      if ((ev.turn === "L" || ev.turn === "R" || ev.turn === "U") && toEnter < 32) v.turnSig = ev.turn === "L" ? -1 : 1;
      if (!ev.j) continue;
      if (ev.granted) continue;
      if (toEnter > look + 10) break;
      const j = ev.j;
      const back = j.signal ? Math.max(0.6, j.R + 3.5 - ev.tIn) : Math.max(0.4, j.R + 0.6 - ev.tIn);
      const dStop = toEnter - back - v.model.halfL;
      if (!j.approach.has(v)) { v.arriveT = time; j.approach.set(v, { ev, dStop, t0: time }); }
      else { const q = j.approach.get(v); q.dStop = dStop; q.ev = ev; }
      let go = true; stopWhy = "signal";
      if (j.signal) {
        const st = signalState(j, ev.phase, time);
        if (st === "R") go = dStop < -0.5;
        else if (st === "A") go = dStop < Math.max(1, (v.v * v.v) / (2 * 3.5));
      }
      if (go && dStop < Math.max(10, (v.v * v.v) / (2 * bComf) + 6)) {
        go = mayEnter(v, ev, dStop); stopWhy = "giveway";
        // don't enter unless there is room to clear the junction on the far side
        if (go && gap < 99 && leader >= 0) {
          const qEnd = gap + v.s + v.model.halfL;
          if (qEnd > ev.sEnter && qEnd < ev.sExit + v.model.halfL * 2 + 2 && lv < 1.5 && dStop > 0.5) { go = false; stopWhy = "box"; }
        }
      } else if (go) {
        // far away and green/free: decide when closer, but keep speed sensible
        break;
      }
      if (go) {
        if (j.signal && signalState(j, ev.phase, time) === "R" && dStop > -0.5) stats.redRuns++;
        ev.granted = true; ev.held = true; v.grantT = time;
        j.occ.push({ v, ev }); j.approach.delete(v);
        continue;
      }
      stopAt = Math.max(0, dStop);
      break;
    }
    if (stopAt < gap) { gap = stopAt; lv = 0; why = stopWhy; }
    v.why = why;

    // ---- longitudinal dynamics (IDM, emergency braking, no overlap)
    let a = idm(v.v, v0, gap, v.v - lv, ph);
    a = Math.max(-B_EMERG, Math.min(ph[0], a));
    // rolling resistance / drag so coasting looks natural
    if (a > 0) a *= 1 - Math.min(0.35, v.v * v.v * 0.0012);
    const vOld = v.v;
    v.v = Math.max(0, v.v + a * d);
    let ds = (vOld + v.v) * 0.5 * d;
    if (ds > gap - 0.05) { ds = Math.max(0, gap - 0.05); v.v = ds > 0 ? Math.min(v.v, lv) : 0; }
    v.acc = d > 0 ? (v.v - vOld) / d : 0;
    v.s += ds;
    v.waitT = v.v < 0.3 && stopAt <= gap + 0.01 && stopAt < 99 ? v.waitT + d : v.v < 0.3 ? v.waitT : 0;
    v.stuckT = v.v < 0.2 ? v.stuckT + d : 0;
    v.standT = v.v < 0.3 && why === "veh" ? (v.standT || 0) + d : 0;

    poseVehicle(v, d);
    if (v.hint > 60) trimPath(v);

    // ---- steering, suspension and lean
    const k = v.k || 0;
    const targetSteer = Math.max(-0.6, Math.min(0.6, -Math.atan(v.wb * k)));
    v.steer += (targetSteer - v.steer) * (1 - Math.exp(-10 * d));
    const latA = v.v * v.v * k; // >0 = turning right
    const rScale = reduced ? 0.2 : 1.0;
    if (v.twoWheel) {
      const tl = Math.max(-0.55, Math.min(0.55, Math.atan(latA / 9.81))) * rScale;
      v.lean += (tl - v.lean) * (1 - Math.exp(-6 * d));
      v.pitch += ((Math.max(-0.02, Math.min(0.02, v.acc * 0.006)) * rScale) - v.pitch) * (1 - Math.exp(-8 * d));
      v.roll = 0;
    } else {
      // spring-damper body on its suspension (stiffer for small cars, softer for buses/autos)
      const soft = v.kind === "bus" ? 0.55 : v.kind === "auto" ? 0.75 : v.kind === "supercar" ? 1.6 : 1.0;
      const kS = 60 * soft, cS = 2 * Math.sqrt(kS) * 0.45;
      const tPitch = Math.max(-0.06, Math.min(0.06, v.acc * 0.0075 / soft)) * rScale; // squat on accel, dive on brake
      const tRoll = Math.max(-0.07, Math.min(0.07, -latA * 0.011 / soft)) * rScale;   // roll to the outside
      v.pitchV += (kS * (tPitch - v.pitch) - cS * v.pitchV) * d; v.pitch += v.pitchV * d;
      v.rollV += (kS * (tRoll - v.roll) - cS * v.rollV) * d; v.roll += v.rollV * d;
      const bump = (Math.sin(v.s * 2.1 + v.id) * 0.5 + Math.sin(v.s * 5.3 + v.id * 1.7) * 0.5) * (ew < cfg.narrowRoadWidth ? 0.016 : 0.007) * Math.min(1, v.v / 3) * rScale;
      v.heaveV += (kS * 1.5 * (bump - v.heave) - cS * 1.2 * v.heaveV) * d; v.heave += v.heaveV * d;
    }

    // ---- stuck anywhere out of sight for long: quietly re-spawn elsewhere
    if (v.stuckT > 18 && !v.isHero && !inView(v.x, v.z)) {
      releaseJunction(v);
      if (pickSpawn(v, v.pool || drivable, camera.position)) stats.respawns++;
      v.stuckT = 0;
    }
  }

  function update(dt) {
    const d = Math.min(0.05, Math.max(0.001, dt));
    time += d;
    if (d > 0.001) {
      const instFps = 1 / d;
      fpsAvg += (instFps - fpsAvg) * 0.04;
      qualityScale = fpsAvg < cfg.performance.lowFpsThreshold ? 0.55 : fpsAvg > 38 ? 1.0 : qualityScale;
    }

    root.visible = enabled;
    if (!enabled) {
      if (following) exitFollow();
      return;
    }

    const night = getNight ? getNight() : 0;
    const wp = getWalkPos ? getWalkPos() : null;
    const peds = getPedestrians ? getPedestrians() : [];
    const camPos = camera.position;
    let poolCount = 0;

    // ---- traffic simulation (all vehicles), then drawing (nearby vehicles only)
    vGrid.clear(); pGrid.clear();
    for (const v of vehicles) gridAdd(vGrid, v.x, v.z, v);
    for (const p of peds) {
      if (!p || p.car) continue;
      gridAdd(pGrid, p.rx, p.rz, { x: p.rx, z: p.rz, r: 0.25, m: 0.5, ref: p });
    }
    const crowdObs = getCrowdObstacles ? getCrowdObstacles() : null;
    if (crowdObs) for (const co of crowdObs) gridAdd(pGrid, co.rx, co.rz, { x: co.rx, z: co.rz, r: co.isCow ? 0.95 : 0.3, m: co.isCow ? 0.6 : 0.5, ref: null });
    const ctxF = { wp };
    for (const v of vehicles) simVehicle(v, d, ctxF);
    // Gridlock: a ring of vehicles each waiting on the next. Lift one that is out of view.
    for (const v of vehicles) {
      if (v.v > 0.2 || v.leaderId < 0 || v.standT < 4) continue;
      let o = v, hops = 0, ring = null;
      while (hops++ < 8 && o.leaderId >= 0) { o = vehicles[o.leaderId]; if (!o || o.v > 0.2) break; if (o === v) { ring = true; break; } }
      if (!ring) continue;
      let w = v, pick = null; hops = 0;
      do { if (!w.isHero && !inView(w.x, w.z)) { pick = w; break; } w = vehicles[w.leaderId]; } while (w && w !== v && hops++ < 8);
      if (pick) { releaseJunction(pick); if (pickSpawn(pick, pick.pool || drivable, camera.position)) stats.unlocked++; }
    }
    // Keep the traffic where the viewer is: vehicles that wander far away re-enter the streets
    // 35-190 m around the camera (out of view), so nearby roads stay busy.
    const lookAt = controls && controls.target && camPos.y > 40 ? controls.target : camPos;
    for (let k = 0; k < 2; k++) {
      const v = vehicles[recycleIdx = (recycleIdx + 1) % vehicles.length];
      if (v.isHero || Math.hypot(v.x - lookAt.x, v.z - lookAt.z) < 230) continue;
      releaseJunction(v);
      const pool = (v.pool || drivable);
      if (pickSpawn(v, pool, null, { x: lookAt.x, z: lookAt.z, r0: 35, r1: 190, cam: camera })) stats.recycled++;
    }
    // People never stand inside a vehicle: a walker who strays into one steps around it
    for (const v of vehicles) for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
      const ps = pGrid.get(key(v.x + gx * CELL, v.z + gz * CELL));
      if (!ps) continue;
      for (const p of ps) {
        if (!p.ref) continue;
        const dx = p.ref.rx - v.x, dz = p.ref.rz - v.z;
        const f = dx * v.hx + dz * v.hz, sd = -dx * v.hz + dz * v.hx;
        const L = v.model.halfL + 0.3, W = v.model.halfW + 0.3;
        if (Math.abs(f) < L && Math.abs(sd) < W) {
          const push = (W - Math.abs(sd)) * (sd >= 0 ? 1 : -1);
          p.ref.rx += -v.hz * push; p.ref.rz += v.hx * push;
        }
      }
    }
    if (signalVis) signalVis.update(time);
    let indCount = 0;
    const blinkOn = (time * 1.6) % 1 < 0.55;

    hdBuiltThisFrame = 0; hdShown = 0; farBuilt = 0;
    if (FAR_ON) farMaterials(THREE).lamp.color.setScalar(0.35 + night * 1.1);
    if (parking) parking.update();
    if (!markingsFaded && (markTry += 1) % 60 === 1) markingsFaded = fadeRoadMarkings(scene);
    if (HD_ON) { // the HD_MAX nearest supported vehicles (hero always) get the hyper-detailed model
      const cand = [];
      for (const v of vehicles) {
        v.hdWant = false;
        if (!hdSupported(v.kind)) continue;
        const dc = Math.hypot(v.x - camPos.x, v.z - camPos.z);
        if (v.isHero ? dc < 90 : dc < HD_RADIUS * qualityScale) cand.push([v.isHero ? -1 : dc, v]);
      }
      cand.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < Math.min(HD_MAX, cand.length); i++) cand[i][1].hdWant = true;
    }
    for (let vi = 0; vi < vehicles.length; vi++) {
      const v = vehicles[vi];
      const accel = v.acc, ang = v.ang;
      const isNarrow = graph.ew[v.e] < cfg.narrowRoadWidth;
      const rScale = reduced ? 0.2 : 1.0;

      const distCam = Math.hypot(v.x - camPos.x, v.z - camPos.z);
      const vis = v.isHero || distCam < cfg.performance.detailRadius * qualityScale;
      v.model.root.visible = vis;
      if (!vis) continue;

      // HD procedural NEAR (< 32 m, at most 10 at once) > curved-GLB NEAR (< 46 m) > FAR GLB (< 1.3k tris) > proc
      const useNear = v.isHero || distCam < 46 * qualityScale;
      let activeRig = v.model;
      const wantHD = !!v.hdWant;
      if (wantHD && !v.hd && hdBuiltThisFrame < 1) {
        hdBuiltThisFrame++;
        const pair = v.kind === "bus" ? cfg.colors.bus[v.id % cfg.colors.bus.length] : null;
        try {
          v.hd = buildHDVehicle(THREE, v.hdKind || v.kind, {
            color: pair ? pair[0] : v.tintColor, color2: pair ? pair[1] : v.isHero ? 0xf1f3f5 : undefined,
            plate: v.isHero ? cfg.hero.plateText : undefined,
          });
        } catch (err) { console.warn("HD vehicle build failed", v.kind, err); v.hd = false; }
        if (v.hd) { v.hd.group.visible = false; v.model.root.add(v.hd.group); }
      }
      if (v.hd && wantHD) {
        hdShown++;
        v.model.body.visible = false;
        for (const w of v.model.wheels) w.visible = false;
        v.hd.group.visible = true;
        if (v.glbNear) v.glbNear.group.visible = false;
        if (v.glbFar) v.glbFar.group.visible = false;
        activeRig = v.hd;
        v.hd.body.rotation.z = v.pitch;
        v.hd.body.rotation.x = v.roll;
        v.hd.body.position.y = v.heave;
      } else if (v.hd) v.hd.group.visible = false;
      if (activeRig === v.hd) { /* HD rig active */ }
      else if (v.glbNear && useNear) {
        v.model.body.visible = false;
        for (const w of v.model.wheels) w.visible = false;
        v.glbNear.group.visible = true;
        if (v.glbFar) v.glbFar.group.visible = false;
        activeRig = v.glbNear;
        v.glbNear.group.rotation.z = v.pitch;
        v.glbNear.group.rotation.x = v.roll;
      } else if (v.glbFar && !useNear) {
        v.model.body.visible = false;
        for (const w of v.model.wheels) w.visible = false;
        if (v.glbNear) v.glbNear.group.visible = false;
        v.glbFar.group.visible = true;
        activeRig = v.glbFar;
      } else {
        v.model.body.visible = true;
        for (const w of v.model.wheels) w.visible = true;
        if (v.glbNear) v.glbNear.group.visible = false;
        if (v.glbFar) v.glbFar.group.visible = false;
      }

      // v51.2: far LOD, one merged mesh instead of ~66 (?farlod=0 off)
      if (v.far) v.far.group.visible = false;
      if (FAR_ON && !v.isHero && !wantHD && distCam > FAR_R) {
        if (v.far === undefined && farBuilt < 3) { farBuilt++; try { v.far = buildFarMerge(THREE, v); } catch (err) { console.warn("far LOD failed", v.kind, err); v.far = null; } }
        if (v.far) {
          v.model.body.visible = false;
          for (const w of v.model.wheels) w.visible = false;
          if (v.glbNear) v.glbNear.group.visible = false;
          if (v.glbFar) v.glbFar.group.visible = false;
          if (v.hd) v.hd.group.visible = false;
          v.far.group.visible = true;
        }
      }
      v.model.root.position.set(v.x, v.y, v.z);
      v.model.root.rotation.set(v.lean, ang, v.slope);
      v.model.body.rotation.z = v.pitch;
      v.model.body.rotation.x = v.roll;
      v.model.body.position.y = v.heave + (v.v > 0.3 ? Math.sin(time * 9 + vi) * 0.004 * rScale : 0); // engine idle shake

      // Wheels spin with real speed, front wheels steer (works on both procedural AND curved GLB!)
      v.spin += (v.v / v.model.wheelR) * d;
      for (const w of activeRig.wheels) w.rotation.z = -v.spin;
      for (const sp of activeRig.steerPivots) sp.rotation.y = v.steer;

      // Hero fluttering orange flag
      const flagMesh = activeRig.flag || v.model.flag;
      if (flagMesh) {
        const fp = flagMesh.geometry.attributes.position;
        const speedK = reduced ? 0.15 : 0.4 + v.v * 0.12;
        for (let k = 0; k < fp.count; k++) {
          const fx = fp.getX(k);
          fp.setZ(k, Math.sin(time * (7 + v.v * 0.8) + fx * 11) * Math.abs(fx) * 0.22 * speedK);
        }
        fp.needsUpdate = true;
      }

      // Night shine & headlight intensity (supports both procedural & GLB lights!)
      const l = activeRig.lights || v.model.lights;
      if (l) {
        if (l.head) l.head.emissiveIntensity = 0.25 + night * 2.8;
        if (l.amber) l.amber.emissiveIntensity = 0.25 + night * 2.0;
        if (l.tail) l.tail.emissiveIntensity = (accel < -0.8 || v.v < 0.3 ? 2.6 : 0.35 + night * 1.9); // brake lights
      }

      // Turn indicators (instanced amber flashes at the four corners)
      if (v.turnSig && blinkOn && distCam < 140 && indCount < maxInd - 4) {
        const side = v.turnSig; // -1 left, +1 right
        const sx = -v.hz * side, sz = v.hx * side;
        const hY = v.kind === "bus" ? 1.05 : v.twoWheel ? 0.95 : v.kind === "auto" ? 0.85 : 0.72;
        const W = v.twoWheel ? 0.32 : v.model.halfW - 0.08, Lf = v.model.halfL - 0.04, Lr = v.model.halfL - 0.06;
        for (const lf of (v.twoWheel ? [Lf * 0.62, -Lr * 0.8] : [Lf, -Lr])) {
          dummy.position.set(v.x + v.hx * lf + sx * W, v.y + hY, v.z + v.hz * lf + sz * W);
          dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(v.kind === "bus" ? 1.4 : 1); dummy.updateMatrix();
          indMesh.setMatrixAt(indCount++, dummy.matrix);
        }
      }

      // Headlight pools at night
      if (night > 0.05 && poolCount < vehicles.length && distCam < 180) {
        dummy.position.set(v.x + v.hx * v.model.halfL, v.y + 0.05, v.z + v.hz * v.model.halfL);
        dummy.rotation.set(0, ang, 0);
        dummy.scale.set(v.kind === "bus" ? 1.4 : v.kind === "auto" || v.kind === "scooter" ? 0.65 : 1, 1, 1);
        dummy.updateMatrix();
        pools.setMatrixAt(poolCount++, dummy.matrix);
      }

      // Faint dual parallel tyre tracks & light dust behind BOTH rear wheels on dusty/narrow patches only
      if (isNarrow && v.v > 1.8 && distCam < 95 && qualityScale > 0.6) {
        v.markAcc += v.v * d;
        if (v.markAcc > 1.25) {
          v.markAcc = 0;
          const sx = -v.hz, sz = v.hx;
          const track = v.kind === "scooter" || v.kind === "motorbike" || v.kind === "bicycle" ? [0] : [-v.model.halfW * 0.72, v.model.halfW * 0.72];
          for (const lat of track) {
            if (markList.length >= maxMarks) markList.shift();
            markList.push({ x: v.x - v.hx * (v.model.halfL * 0.55) + sx * lat, y: v.y + 0.04, z: v.z - v.hz * (v.model.halfL * 0.55) + sz * lat, ang, w: v.kind === "bicycle" ? 0.14 : 0.34, age: 0 });
          }
        }
        if (dustMesh) {
          v.dustAcc += v.v * d;
          if (v.dustAcc > 1.6) {
            v.dustAcc = 0;
            const sx = -v.hz, sz = v.hx;
            const track = v.kind === "scooter" || v.kind === "motorbike" || v.kind === "bicycle" ? [0] : [-v.model.halfW * 0.68, v.model.halfW * 0.68];
            for (const lat of track) {
              const slot = dustList.find((dd) => !dd.active);
              if (!slot) break;
              slot.active = true; slot.age = 0; slot.life = 0.85 + Math.random() * 0.55; slot.s = 0.36 + Math.random() * 0.28;
              slot.p.set(v.x - v.hx * v.model.halfL + sx * lat, v.y + 0.24, v.z - v.hz * v.model.halfL + sz * lat);
              slot.v.set(-v.hx * 0.65 + (Math.random() - 0.5) * 0.45, 0.48 + Math.random() * 0.42, -v.hz * 0.65 + (Math.random() - 0.5) * 0.45);
            }
          }
        }
      }
    }

    indMesh.count = indCount; indMesh.instanceMatrix.needsUpdate = true;
    poolMat.opacity = night * 0.52;
    pools.count = poolCount; pools.instanceMatrix.needsUpdate = true;

    // Update fading tyre marks
    let mc = 0;
    for (let i = markList.length - 1; i >= 0; i--) {
      const m = markList[i]; m.age += d;
      if (m.age > 9) { markList.splice(i, 1); continue; }
      const sc = Math.max(0.01, 1 - m.age / 9);
      dummy.position.set(m.x, m.y, m.z); dummy.rotation.set(0, m.ang, 0); dummy.scale.set(1.0, 1, m.w * sc);
      dummy.updateMatrix(); marks.setMatrixAt(mc++, dummy.matrix);
    }
    marks.count = mc; marks.instanceMatrix.needsUpdate = true;

    // Update wheel dust particles (billboarded toward camera)
    if (dustMesh) {
      let dc = 0;
      for (const dd of dustList) {
        if (!dd.active) continue;
        dd.age += d;
        if (dd.age >= dd.life) { dd.active = false; continue; }
        dd.p.addScaledVector(dd.v, d);
        const f = dd.age / dd.life;
        dummy.position.copy(dd.p); dummy.quaternion.copy(camera.quaternion);
        dummy.scale.setScalar(dd.s * (1 + f * 1.9) * (1 - f * 0.45));
        dummy.updateMatrix(); dustMesh.setMatrixAt(dc++, dummy.matrix);
      }
      dustMesh.count = dc; dustMesh.instanceMatrix.needsUpdate = true;
    }

    // Smooth third-person "Follow car" chase camera behind Hero 4x4
    if (following) {
      const hAng = Math.atan2(-hero.hz, hero.hx) + chaseYawOffset;
      const desired = new THREE.Vector3(
        hero.x - Math.cos(hAng) * chaseDist,
        hero.y + 1.8 + Math.sin(chasePitch) * chaseDist,
        hero.z + Math.sin(hAng) * chaseDist,
      );
      const look = new THREE.Vector3(hero.x + hero.hx * 2.5, hero.y + 1.3, hero.z + hero.hz * 2.5);
      if (!chaseInit) { chasePos.copy(desired); chaseLook.copy(look); chaseInit = true; }
      const ck = 1 - Math.exp(-5.5 * d);
      chasePos.lerp(desired, ck); chaseLook.lerp(look, ck);
      camera.position.copy(chasePos);
      camera.lookAt(chaseLook);
      if (controls) controls.target.copy(chaseLook);
    }
  }

  // -------- Touch-friendly controls: Traffic On/Off + Follow car + Exit chase --------
  let exitBtn = null, dragId = null, lastX = 0, lastY = 0;

  function startFollow() {
    if (!enabled) setEnabled(true);
    if (isWalkMode && isWalkMode() && setWalkMode) setWalkMode(false);
    following = true; chaseInit = false; chaseYawOffset = 0;
    if (controls) controls.enabled = false;
    if (exitBtn) exitBtn.hidden = false;
  }
  function exitFollow() {
    following = false;
    if (controls) controls.enabled = true;
    if (exitBtn) exitBtn.hidden = true;
  }
  function setEnabled(on) {
    enabled = !!on;
    const b = document.getElementById("wadaTraffic");
    if (b) { b.textContent = "Traffic: " + (enabled ? "On" : "Off"); b.setAttribute("aria-pressed", String(enabled)); }
  }

  function addControls() {
    if (!document.getElementById("wadaTraffic")) {
      const tb = document.createElement("button");
      tb.id = "wadaTraffic"; tb.type = "button";
      tb.style.cssText = "position:fixed;right:12px;top:208px;z-index:1;cursor:pointer;background:rgba(30,26,22,.82);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:6px 12px;font-size:12px;font-family:inherit";
      tb.textContent = "Traffic: On"; tb.setAttribute("aria-pressed", "true");
      tb.addEventListener("click", () => setEnabled(!enabled));
      document.body.appendChild(tb);
    }
    if (!document.getElementById("wadaFollowCar")) {
      const fb = document.createElement("button");
      fb.id = "wadaFollowCar"; fb.type = "button";
      fb.style.cssText = "position:fixed;right:12px;top:244px;z-index:1;cursor:pointer;background:rgba(30,86,160,.9);color:#fff;border:1px solid rgba(255,255,255,.28);border-radius:14px;padding:6px 12px;font-size:12px;font-family:inherit";
      fb.textContent = "Follow 4×4";
      fb.addEventListener("click", () => following ? exitFollow() : startFollow());
      document.body.appendChild(fb);
    }
    if (!document.getElementById("wadaExitChase")) {
      exitBtn = document.createElement("button");
      exitBtn.id = "wadaExitChase"; exitBtn.type = "button"; exitBtn.hidden = true;
      exitBtn.textContent = "Exit Follow Cam ✕";
      exitBtn.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 64px);z-index:9;cursor:pointer;background:rgba(12,24,30,.88);color:#7dffd0;border:1px solid rgba(0,229,195,.45);border-radius:999px;padding:8px 16px;font-size:12.5px;font-family:inherit;backdrop-filter:blur(10px)";
      exitBtn.addEventListener("click", exitFollow);
      document.body.appendChild(exitBtn);
    }
    // Touch/mouse drag orbit around hero 4x4 while in Follow Cam
    addEventListener("pointerdown", (e) => {
      if (!following || e.target.closest("button")) return;
      dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    });
    addEventListener("pointermove", (e) => {
      if (!following || e.pointerId !== dragId) return;
      chaseYawOffset -= (e.clientX - lastX) * 0.006;
      chasePitch = Math.max(0.08, Math.min(0.68, chasePitch + (e.clientY - lastY) * 0.004));
      lastX = e.clientX; lastY = e.clientY;
    });
    addEventListener("pointerup", (e) => { if (e.pointerId === dragId) dragId = null; });
    addEventListener("pointercancel", (e) => { if (e.pointerId === dragId) dragId = null; });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && following) exitFollow(); });
  }
  addControls();

  console.info(`vehicles: hero boxy 4x4 (MH 12 / 07) + ${vehicles.length - 1} Pune vehicles ready, ${net.signals.length} signals, ${net.junctions.size} junctions`);
  return {
    root, hero, vehicles, update, parking: () => parking, startFollow, exitFollow, setEnabled, graph, net, stats, getPedestrians, getCrowdObstacles,
    get fps() { return Math.round(fpsAvg); },
    get following() { return following; },
  };
}

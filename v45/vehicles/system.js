// Full Pune 3D Realistic Vehicle System:
//   - Hero boxy 4x4 (MH 12, "07" spare cover, fluttering orange flag, luggage & jerry cans)
//   - Diverse Indian traffic: auto-rickshaws, hatchbacks, sedans, 4x4s, supercars, buses,
//     scooters, motorbikes, and bicycles (zero logos, zero external downloads)
//   - Keeps left (India), slows on curves & narrow old-city lanes, respects cars/parked/walkers/player
//   - Suspension (wheel spin, front steer, body pitch & roll), night lights + headlight pools
//   - Faint fading tyre marks & light wheel dust puffs on dusty/unpaved patches
//   - Controls: "Traffic" on/off button + "Follow car" smooth chase camera with touch drag
//   - Auto-scales shadows, dust, and distant vehicle count if FPS dips; prefers-reduced-motion aware

import { VEHICLE_CONFIG } from "./config.js?v=45.29";
import { getVehicleTextures } from "./textures.js?v=45.25";
import { buildBoxy4x4, buildAuto, buildCar, buildBus, buildTwoWheeler } from "./models.js?v=45.25";
import { loadVehicleGLB, mapKindToGlbKey, attachGlbToVehicle } from "./glb_loader.js?v=45.25";

function pickEdge(G, curEdge, curNode, minW, narrowLimit, fortPoly, isEdgeBlocked) {
  const n = G.nodes;
  const cands = [];
  let sum = 0;
  for (const e of G.adj[curNode]) {
    if (e === curEdge || G.ek[e] !== 0 || G.ew[e] < minW) continue;
    if (isEdgeBlocked && isEdgeBlocked(G, e)) continue;
    const other = G.ea[e] === curNode ? G.eb[e] : G.ea[e];
    const len = G.elen[e] || 1;
    let w = Math.min(G.ew[e], 12);
    // Fewer large vehicles in narrow old-city lanes
    if (G.ew[e] < narrowLimit && minW >= 5) w *= 0.25;
    // Slight preference to stay inside city road network
    const ox = n[other * 3], oz = n[other * 3 + 2];
    if (Math.hypot(ox - G.centre[0], oz - G.centre[1]) > G.leash) w *= 0.1;
    cands.push([e, w]); sum += w;
  }
  if (!cands.length) return -1;
  let r = Math.random() * sum;
  for (const [e, w] of cands) { r -= w; if (r <= 0) return e; }
  return cands[0][0];
}

function laneOffset(G, e, hw, frac) {
  const ew = G.ew[e];
  // Keep outer tyre strictly inside painted asphalt (OSM ew includes footpath/kerb overhangs on fp=1 roads!)
  const maxOuter = G.efp[e]
    ? Math.min(ew * 0.5 - 1.85, ew >= 10 ? 2.65 : ew * 0.5 - 1.40)
    : Math.min(ew * 0.5 - 1.25, ew >= 10 ? 3.00 : ew * 0.5 - 1.20);
  const maxCenter = Math.max(hw + 0.06, maxOuter - hw - 0.06);
  const minCenter = Math.min(maxCenter, hw + 0.05);
  return Math.min(maxCenter, Math.max(minCenter, frac * ew * 0.5));
}

export function initVehicleSystem(THREE, ctx) {
  const { scene, camera, controls, graph, parkedArray, wadaPush, wadaFencePush, isEdgeBlocked, getWalkPos, getNight, getPreset, getPedestrians, getCrowdObstacles, gltfLoader, isWalkMode, setWalkMode } = ctx;
  if (!graph || !graph.nodes?.length) return null;

  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cfg = VEHICLE_CONFIG;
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

  // Drivable road edges (excluding tight fort-perimeter footpath lanes)
  const drivable = [];
  for (let e = 0; e < graph.ea.length; e++) {
    if (graph.ek[e] === 0 && graph.ew[e] >= 4.0 && !(isEdgeBlocked && isEdgeBlocked(graph, e))) drivable.push(e);
  }
  if (!drivable.length) return null;

  const vehicles = [];
  const spawns = (kind, count) => {
    const wide = drivable.filter((e) => graph.ew[e] >= (kind === "bus" ? 8.0 : kind === "supercar" || kind === "suv4x4" ? 6.5 : 4.5));
    const pool = wide.length ? wide : drivable;
    // Bias ~45% of street vehicles near the central / #fort avenues so roads look lively right away!
    const nearPool = pool.filter((e) => {
      const a = graph.ea[e], ax = graph.nodes[a * 3], az = graph.nodes[a * 3 + 2];
      return Math.hypot(ax - (graph.centre?.[0] || 0), az - (graph.centre?.[1] || -120)) < 160;
    });
    for (let i = 0; i < count; i++) {
      const pickFrom = (nearPool.length && i % 2 === 0) ? nearPool : pool;
      const e = pickFrom[(Math.floor(Math.random() * pickFrom.length)) % pickFrom.length];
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
      root.add(model.root);

      const dir = Math.random() < 0.5 ? 1 : -1;
      const elen = graph.elen[e];
      const baseV = kind === "hero" ? cfg.hero.maxSpeed : (cfg.speeds[kind] || 7.0);
      const vObj = {
        kind, model, isHero: kind === "hero", tintColor: null,
        glbNear: null, glbFar: null, glbMode: "proc",
        e, dir, s: Math.random() * elen,
        laneFrac: kind === "bicycle" ? 0.85 : kind === "scooter" || kind === "motorbike" ? 0.72 : 0.45,
        minW: kind === "bus" ? 8.0 : kind === "supercar" || kind === "suv4x4" ? 6.2 : 4.2,
        vmax: baseV * (0.9 + Math.random() * 0.2),
        v: baseV * 0.55,
        x: 0, y: 0, z: 0, hx: 1, hz: 0, dx: 1, dz: 0,
        prevAngle: 0, steer: 0, pitch: 0, roll: 0, spin: 0,
        snap: true, markAcc: 0, dustAcc: 0,
      };
      if (kind === "hero") vObj.tintColor = cfg.hero.bodyColor;
      else if (kind === "hatch" || kind === "sedan" || kind === "supercar") vObj.tintColor = cfg.colors[kind][i % cfg.colors[kind].length];
      else if (kind === "suv4x4") vObj.tintColor = cfg.colors.suv4x4[i % cfg.colors.suv4x4.length];
      else if (kind === "scooter" || kind === "motorbike") { const pal = cfg.colors[kind === "motorbike" ? "bike" : kind]; vObj.tintColor = pal[i % pal.length]; }
      stepPos(vObj, 0, true);
      vehicles.push(vObj);
    }
  };

  // Spawn Hero 4x4 first on a nice wide road near Shaniwar Wada / fort
  const fortWide = drivable.filter((e) => {
    const a = graph.ea[e], ax = graph.nodes[a * 3], az = graph.nodes[a * 3 + 2];
    return graph.ew[e] >= 6.5 && Math.hypot(ax, az + 145) < 120;
  });
  spawns("hero", 1);
  const hero = vehicles[0];
  if (fortWide.length) { hero.e = fortWide[0]; hero.s = graph.elen[hero.e] * 0.35; hero.snap = true; stepPos(hero, 0, true); }

  for (const [k, n] of Object.entries(cfg.counts)) spawns(k, n);

  // Async upgrade ALL curved Blender GLBs (near + <1.3k far LOD) once loaded!
  if (gltfLoader) {
    const uniqueKeys = [...new Set(vehicles.map((v) => mapKindToGlbKey(v.kind)).filter(Boolean))];
    for (const key of uniqueKeys) {
      loadVehicleGLB(gltfLoader, key, "near").then((tpl) => {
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

  function stepPos(v, dt, init = false) {
    const n = graph.nodes, e = v.e, len = graph.elen[e] || 1;
    const a = v.dir > 0 ? graph.ea[e] : graph.eb[e];
    const b = v.dir > 0 ? graph.eb[e] : graph.ea[e];
    const dx = (n[b * 3] - n[a * 3]) / len, dz = (n[b * 3 + 2] - n[a * 3 + 2]) / len;
    const off = laneOffset(graph, e, v.model.halfW, v.laneFrac);
    const h = Math.min(v.s, len);
    v.dx = dx; v.dz = dz;
    // Keep left (India): offset along left-hand normal (+dz, -dx)
    let px = n[a * 3] + dx * h + dz * off;
    let pz = n[a * 3 + 2] + dz * h - dx * off;
    // Push strictly off paved footpaths, Shaniwar Wada iron railing, and building facades/awnings
    if (wadaFencePush) {
      const fpt = { x: px, z: pz };
      if (wadaFencePush(fpt, v.model.halfW + 1.35, true) && Math.hypot(fpt.x - px, fpt.z - pz) < 3.5) {
        px = fpt.x; pz = fpt.z;
      }
    }
    if (wadaPush) {
      const bpt = { x: px, z: pz };
      if (wadaPush(bpt, v.model.halfW + 1.15) && Math.hypot(bpt.x - px, bpt.z - pz) < 2.8) {
        px = bpt.x; pz = bpt.z;
      }
    }
    v.x = px;
    v.z = pz;
    v.y = n[a * 3 + 1] + (n[b * 3 + 1] - n[a * 3 + 1]) * (h / len);
    if (init || v.snap) {
      v.hx = dx; v.hz = dz; v.prevAngle = Math.atan2(-dz, dx); v.snap = false;
      v.model.root.position.set(v.x, v.y, v.z);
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

    for (let vi = 0; vi < vehicles.length; vi++) {
      const v = vehicles[vi];
      // Obstacle gap checking: cars, parked props, walkers, player
      let gap = 99;
      for (let oi = 0; oi < vehicles.length; oi++) {
        if (oi === vi) continue;
        const o = vehicles[oi];
        const ox = o.x - v.x, oz = o.z - v.z;
        const fwd = ox * v.dx + oz * v.dz;
        if (fwd > 0 && fwd < 18 && Math.abs(ox * v.dz - oz * v.dx) < v.model.halfW + o.model.halfW + 0.35) {
          gap = Math.min(gap, fwd - v.model.halfL - o.model.halfL);
        }
      }
      if (parkedArray) {
        for (let k = 0; k < parkedArray.length; k += 3) {
          const px = parkedArray[k] - v.x, pz = parkedArray[k + 1] - v.z;
          if (Math.abs(px) > 12 || Math.abs(pz) > 12) continue;
          const fwd = px * v.dx + pz * v.dz, r = Math.max(0.35, (parkedArray[k + 2] - 0.7) * 0.55);
          if (fwd > 0 && fwd < 12 && Math.abs(px * v.dz - pz * v.dx) < v.model.halfW + r) {
            gap = Math.min(gap, fwd - v.model.halfL - r - 0.2);
          }
        }
      }
      for (const p of peds) {
        if (!p || p.car || p.still) continue;
        const px = p.rx - v.x, pz = p.rz - v.z;
        if (Math.abs(px) > 12 || Math.abs(pz) > 12) continue;
        const fwd = px * v.dx + pz * v.dz;
        if (fwd > 0 && fwd < 14 && Math.abs(px * v.dz - pz * v.dx) < v.model.halfW + 0.58) {
          gap = Math.min(gap, fwd - v.model.halfL - 0.7);
        }
      }
      // Roaming crowd & stray cows bidirectional awareness (vehicles stop smoothly for them!)
      const crowdObs = getCrowdObstacles ? getCrowdObstacles() : null;
      if (crowdObs && crowdObs.length) {
        for (let ci = 0; ci < crowdObs.length; ci++) {
          const co = crowdObs[ci];
          const px = co.rx - v.x, pz = co.rz - v.z;
          if (Math.abs(px) > 14 || Math.abs(pz) > 14) continue;
          const fwd = px * v.dx + pz * v.dz;
          const latPad = co.isCow ? 1.05 : 0.62;
          if (fwd > 0 && fwd < 16 && Math.abs(px * v.dz - pz * v.dx) < v.model.halfW + latPad) {
            gap = Math.min(gap, fwd - v.model.halfL - (co.isCow ? 1.15 : 0.75));
          }
        }
      }
      if (wp) {
        const px = wp.x - v.x, pz = wp.z - v.z, fwd = px * v.dx + pz * v.dz;
        if (fwd > 0 && fwd < 18 && Math.abs(px * v.dz - pz * v.dx) < v.model.halfW + 0.75) {
          gap = Math.min(gap, fwd - v.model.halfL - 0.7);
        }
      }

      const isNarrow = graph.ew[v.e] < cfg.narrowRoadWidth;
      const curveSlow = 1 - Math.min(0.45, Math.abs(v.steer) * 0.9);
      const targetV = Math.min(v.vmax * (isNarrow ? cfg.hero.narrowSpeedFactor : 1) * curveSlow, Math.max(0, (gap - 2.0) * 1.4));
      const oldV = v.v;
      v.v += Math.max(-7.5 * d, Math.min(3.0 * d, targetV - v.v));
      const accel = (v.v - oldV) / d;

      v.s += v.v * d;
      if (v.s >= graph.elen[v.e]) {
        const endNode = v.dir > 0 ? graph.eb[v.e] : graph.ea[v.e];
        const nextE = pickEdge(graph, v.e, endNode, v.minW, cfg.narrowRoadWidth, null, isEdgeBlocked);
        v.s = 0;
        if (nextE >= 0) {
          v.dir = graph.ea[nextE] === endNode ? 1 : -1;
          v.e = nextE;
        } else {
          v.dir = -v.dir;
        }
      }
      stepPos(v, d);

      // Smooth heading & steering angle
      const sk = 1 - Math.exp(-5.5 * d);
      v.hx += (v.dx - v.hx) * sk; v.hz += (v.dz - v.hz) * sk;
      const hl = Math.hypot(v.hx, v.hz) || 1; v.hx /= hl; v.hz /= hl;
      const ang = Math.atan2(-v.hz, v.hx);
      let dAng = ang - v.prevAngle;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      v.prevAngle = ang;

      const targetSteer = Math.max(-0.42, Math.min(0.42, dAng * 8));
      v.steer += (targetSteer - v.steer) * (1 - Math.exp(-9 * d));

      // Suspension pitch (accel/braking) & body roll (curves)
      const rScale = reduced ? 0.2 : 1.0;
      v.pitch += (Math.max(-0.045, Math.min(0.045, -accel * 0.008)) * rScale - v.pitch) * (1 - Math.exp(-8 * d));
      v.roll += (Math.max(-0.055, Math.min(0.055, -v.steer * v.v * 0.012)) * rScale - v.roll) * (1 - Math.exp(-7 * d));

      const distCam = Math.hypot(v.x - camPos.x, v.z - camPos.z);
      const vis = v.isHero || distCam < cfg.performance.detailRadius * qualityScale;
      v.model.root.visible = vis;
      if (!vis) continue;

      // Smooth curved-GLB NEAR (< 46m) vs FAR (< 1.3k tris) LOD switching!
      const useNear = v.isHero || distCam < 46 * qualityScale;
      let activeRig = v.model;
      if (v.glbNear && useNear) {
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

      v.model.root.position.set(v.x, v.y, v.z);
      v.model.root.rotation.y = ang;
      v.model.body.rotation.z = v.pitch;
      v.model.body.rotation.x = v.roll;
      v.model.body.position.y = Math.sin(time * 7 + vi) * (v.v > 0.5 ? 0.011 * rScale : 0) + Math.sin(v.x * 0.65 + v.z * 0.65) * (v.v > 1.2 ? 0.014 * rScale : 0);

      // Wheels spin with real speed, front wheels steer (works on both procedural AND curved GLB!)
      v.spin += (v.v / v.model.wheelR) * d;
      for (const w of activeRig.wheels) w.rotation.z = -v.spin;
      for (const sp of activeRig.steerPivots) sp.rotation.y = v.steer;

      // Hero fluttering orange flag
      if (v.model.flag) {
        const fp = v.model.flag.geometry.attributes.position;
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
        if (l.tail) l.tail.emissiveIntensity = (accel < -1.5 ? 2.5 : 0.35 + night * 1.9);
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

  console.info(`vehicles: hero boxy 4x4 (MH 12 / 07) + ${vehicles.length - 1} Pune vehicles ready`);
  return {
    root, hero, vehicles, update, startFollow, exitFollow, setEnabled,
    get fps() { return Math.round(fpsAvg); },
    get following() { return following; },
  };
}

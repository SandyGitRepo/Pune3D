// Pune 3D Roaming Crowd & Street Animals System
//   - 4 Featured Hero Characters (Explorer Girl, Casual Young Man, Traditional Couple, Delivery Cyclist)
//   - 4 Crowd Archetypes (Students, Adults, IT Professionals, Senior Citizens)
//   - 3 Animated Street Animals (Indie Dogs, Cats, Stray Zebu Cows)
//   - Zero clipping via wadaPush + road/footpath routing + groundY alignment (stairs/hills safe!)
//   - Bidirectional vehicle awareness (getDynamicObstacles() -> vehicles/system.js stops for people & cows!)
//   - Night rim visibility + Crowd On/Off + Density Low/Med/High + Follow Character (click/tap or button)
//   - Auto-FPS quality scaling + prefers-reduced-motion static/idle poses

import { CROWD_CONFIG } from "./config.js?v=45.19";
import { buildExplorerGirl, buildCasualMan, buildTraditionalCouple, buildDeliveryCyclist, buildCrowdPerson } from "./characters.js?v=45.19";
import { buildDog, buildCat, buildCow } from "./animals.js?v=45.19";
import { getDistrictProfile } from "../periphery/profiles.js?v=46.0";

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

function getSafeCrowdCounts(place, fallback) {
  try {
    const p = typeof getDistrictProfile === "function" ? getDistrictProfile(place) : null;
    if (p?.crowd) {
      const c = p.crowd;
      const num = (v, fb) => (Number.isFinite(v) && v >= 0 ? Math.round(v) : fb);
      return {
        students: num(c.students, fallback.students),
        adults:   num(c.adults,   fallback.adults),
        itPros:   num(c.itPros,   fallback.itPros),
        seniors:  num(c.seniors,  fallback.seniors),
        dogs:     num(c.dogs,     fallback.dogs),
        cats:     num(c.cats,     fallback.cats),
        cows:     num(c.cows,     fallback.cows),
      };
    }
  } catch (e) {
    console.warn("crowd profile fallback:", e);
  }
  return fallback;
}

function pickNextEdge(G, curEdge, node, outerOnly = false, isWalkerBlocked = null) {
  const cands = [];
  for (const e of G.adj[node]) {
    if (e === curEdge) continue;
    if (isWalkerBlocked && isWalkerBlocked(G, e)) continue;
    const other = G.ea[e] === node ? G.eb[e] : G.ea[e];
    const ax = G.nodes[other * 3], az = G.nodes[other * 3 + 2];
    const dist = Math.hypot(ax, az);
    // Cows stay off wide busy inner highways; prefer outer/old-city slower lanes
    if (outerOnly && G.ew[e] > 10.5 && dist < 90) continue;
    cands.push(e);
  }
  return cands.length ? cands[(Math.random() * cands.length) | 0] : curEdge;
}

export function initCrowdSystem(THREE, ctx) {
  const { scene, camera, controls, graph, map, groundY, stepY, wadaPush, wadaFencePush, isWalkerBlocked, getNight, getVehicles, gltfLoader, isWalkMode, setWalkMode, place } = ctx;
  if (!graph || !graph.nodes?.length) return null;

  const resolvedPlace = resolvePlace(place);
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cfg = CROWD_CONFIG;
  const crowdCounts = getSafeCrowdCounts(resolvedPlace, cfg.counts);
  const root = new THREE.Group();
  root.name = "wada-crowd-system";
  scene.add(root);

  // Night rim light that keeps people & animals visible near streetlamps/vehicles at dusk/night
  const nightRim = new THREE.HemisphereLight(0x8bb4e8, 0x3b3022, 0.0);
  root.add(nightRim);

  // Collect usable footpath / lane / plaza edges
  const edges = [];
  const laneEdges = [];
  const greenCenters = (map?.green || []).map((g) => {
    const p = g.pts || g;
    if (!p?.length) return null;
    let sx = 0, sz = 0;
    for (const pt of p) { sx += pt[0]; sz += pt[1]; }
    return { x: sx / p.length, z: sz / p.length };
  }).filter(Boolean);

  for (let e = 0; e < graph.ea.length; e++) {
    if (isWalkerBlocked && isWalkerBlocked(graph, e)) continue;
    const a = graph.ea[e], b = graph.eb[e];
    const dy = Math.abs(graph.nodes[b * 3 + 1] - graph.nodes[a * 3 + 1]);
    // Skip ultra-steep hill cliff stairs for cows/cyclists
    if (graph.elen[e] < 4) continue;
    edges.push({ e, dy });
    if (graph.ek[e] === 0 && dy < 1.2 && graph.ew[e] <= 10.5) laneEdges.push(e);
  }
  if (!edges.length) return null;

  const agents = [];
  const featured = [];

  function spawnAgent(model, kind, eIdx, speed, sideBias, opts = {}) {
    const e = eIdx;
    const len = graph.elen[e] || 1;
    const isCow = kind === "cow";
    const a = {
      model, kind, isAnimal: !!opts.isAnimal, isFeatured: !!model.isFeatured,
      e, dir: Math.random() < 0.5 ? 1 : -1, s: Math.random() * len,
      speed: speed * (0.86 + Math.random() * 0.28),
      curSpeed: 0, gaitAmp: 0,
      sideBias,
      x: 0, y: 0, z: 0, ry: 0,
      phase: Math.random() * Math.PI * 2,
      pauseT: 0, pauseKind: "idle",
      baseRank: opts.rank ?? 0,
      outerOnly: isCow,
    };
    stepPos(a, 0, true);
    root.add(model.root);
    agents.push(a);
    if (model.isFeatured || isCow) featured.push(a);
    return a;
  }

  function stepPos(a, dt, init = false) {
    const n = graph.nodes, e = a.e, len = graph.elen[e] || 1;
    const na = a.dir > 0 ? graph.ea[e] : graph.eb[e];
    const nb = a.dir > 0 ? graph.eb[e] : graph.ea[e];
    const dx = (n[nb * 3] - n[na * 3]) / len, dz = (n[nb * 3 + 2] - n[na * 3 + 2]) / len;
    const dyEdge = Math.abs(n[nb * 3 + 1] - n[na * 3 + 1]);
    const h = Math.min(a.s, len);
    const ew = graph.ew[e] || 6;
    const isFootpath = graph.ek[e] !== 0;
    // Stay centered on footpaths/plazas (never thrown into railings/walls!) and clear of asphalt
    const sideOff = dyEdge > 0.9
      ? 0.25
      : isFootpath
        ? 0.22
        : a.kind === "cow"
          ? Math.min(1.6, ew * 0.16)
          : a.kind === "cyclist"
            ? Math.min(ew * 0.5 - 1.65, ew >= 10 ? 2.45 : Math.max(0.8, ew * 0.34))
            : graph.efp[e]
              ? Math.min(ew * 0.5 - 0.45, Math.max(2.2, ew * 0.5 - 0.65))
              : Math.max(0.32, ew * 0.5 - 0.95);
    let px = n[na * 3] + dx * h - dz * sideOff * a.sideBias;
    let pz = n[na * 3 + 2] + dz * h + dx * sideOff * a.sideBias;
    if (wadaPush && dyEdge <= 0.9) {
      const pt = { x: px, z: pz };
      wadaPush(pt, Math.max(1.05, a.model.radius ? a.model.radius + 0.65 : 1.05));
      px = pt.x; pz = pt.z;
    }
    if (wadaFencePush && dyEdge <= 0.9) {
      const fpt = { x: px, z: pz };
      wadaFencePush(fpt, a.kind === "cow" ? 1.15 : 0.80, false);
      px = fpt.x; pz = fpt.z;
    }
    // Keep roaming people, heroes & animals clear of Dilli Darwaza bastions, flanking wall & closed wooden door steps
    if (pz < -58 && pz > -86 && px > -24 && px < 26 && map?.fort?.length) {
      for (const [bx, bz, br] of [[-9.5, -70.5, 7.65], [11.8, -70.5, 7.65]]) {
        const dxB = px - bx, dzB = pz - bz, dd = Math.hypot(dxB, dzB);
        if (dd < br && dd > 0.001) { px = bx + (dxB / dd) * br; pz = bz + (dzB / dd) * br; }
      }
      if (pz > -79.4 && pz < -64.5) {
        pz = pz < -72.0 ? -80.2 : -63.8;
      }
    }
    const gy = groundY ? groundY(px, pz) : n[na * 3 + 1] + (n[nb * 3 + 1] - n[na * 3 + 1]) * (h / len);
    // Lift slightly above stone paving/stairs AND snap onto actual rendered stone step/terrace treads!
    const apronLift = (map?.fort?.length && pz < -76 && pz > -104 && px > -28 && px < 30) ? 0.12 : 0.04;
    const baseY = gy + (dyEdge > 0.9 ? 0.28 : apronLift);
    a.x = px; a.z = pz; a.y = stepY ? stepY(px, pz, baseY) : baseY;
    a.dx = dx; a.dz = dz;
    if (init) {
      a.ry = Math.atan2(dx, dz);
      a.model.root.position.set(a.x, a.y, a.z);
      a.model.root.rotation.y = a.ry;
    }
  }

  // Pick scenic starting edges near map center / gardens
  const pickEdge = (preferCenter = false, pool = null) => {
    if (pool?.length) return pool[(Math.random() * pool.length) | 0];
    if (preferCenter) {
      const near = edges.filter((x) => {
        const na = graph.ea[x.e];
        return Math.hypot(graph.nodes[na * 3], graph.nodes[na * 3 + 2] + 120) < 110;
      });
      if (near.length) return near[(Math.random() * near.length) | 0].e;
    }
    return edges[(Math.random() * edges.length) | 0].e;
  };

  // -------- Spawn 4 HERO / FEATURED CHARACTERS --------
  const heroDefs = [
    [buildExplorerGirl(THREE), "explorer", cfg.speeds.explorer, 1],
    [buildCasualMan(THREE), "casual", cfg.speeds.casual, -1],
    [buildTraditionalCouple(THREE), "couple", cfg.speeds.couple, 1],
    [buildDeliveryCyclist(THREE), "cyclist", cfg.speeds.cyclist, 1],
  ];
  for (const [m, k, sp, sb] of heroDefs) {
    spawnAgent(m, k, pickEdge(true, k === "cyclist" ? laneEdges : null), sp, sb, { rank: 0 });
  }

  // -------- Spawn 3 real characters extracted from blender/NewObjects/Military_Survivalist.blend --------
  if (gltfLoader && typeof gltfLoader.load === "function") {
    const newObjFiles = [
      ["./crowd/glb/newobj_char_1.glb?v=45.26", "NewObjects Character 1"],
      ["./crowd/glb/newobj_char_2.glb?v=45.26", "NewObjects Character 2"],
      ["./crowd/glb/newobj_char_3.glb?v=45.26", "NewObjects Character 3"],
    ];
    for (let ni = 0; ni < newObjFiles.length; ni++) {
      const [url, label] = newObjFiles[ni];
      gltfLoader.load(url, (gltf) => {
        if (!gltf?.scene) return;
        const wrap = new THREE.Group();
        const body = gltf.scene;
        body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        wrap.add(body);
        const mod = { root: wrap, body, height: 1.76, radius: 0.42, label, isFeatured: true, isNewObj: true };
        spawnAgent(mod, "adult", pickEdge(true, laneEdges), 1.38 + ni * 0.08, ni % 2 ? 1 : -1, { rank: 0 });
      }, undefined, (e) => console.warn("NewObjects GLB skipped:", url, e));
    }
  }

  // -------- Spawn 4 CROWD ARCHETYPES --------
  const spawnGroup = (arch, count, sp) => {
    for (let i = 0; i < count; i++) {
      const mod = buildCrowdPerson(THREE, arch, cfg.palettes, i);
      const frac = i / Math.max(1, count);
      spawnAgent(mod, arch, pickEdge(i < 4), sp, i % 2 ? 1 : -1, { rank: frac });
    }
  };
  spawnGroup("student", crowdCounts.students, cfg.speeds.student);
  spawnGroup("adult", crowdCounts.adults, cfg.speeds.adult);
  spawnGroup("itPro", crowdCounts.itPros, cfg.speeds.itPro);
  spawnGroup("senior", crowdCounts.seniors, cfg.speeds.senior);

  // -------- Spawn 3 STREET ANIMALS --------
  for (let i = 0; i < crowdCounts.dogs; i++) {
    spawnAgent(buildDog(THREE, cfg.palettes.dogs[i % cfg.palettes.dogs.length]), "dog", pickEdge(i < 3), cfg.speeds.dog, i % 2 ? 1 : -1, { isAnimal: true, rank: i / Math.max(1, crowdCounts.dogs) });
  }
  for (let i = 0; i < crowdCounts.cats; i++) {
    spawnAgent(buildCat(THREE, cfg.palettes.cats[i % cfg.palettes.cats.length]), "cat", pickEdge(i < 2), cfg.speeds.cat, i % 2 ? 1 : -1, { isAnimal: true, rank: i / Math.max(1, crowdCounts.cats) });
  }
  for (let i = 0; i < crowdCounts.cows; i++) {
    spawnAgent(buildCow(THREE, cfg.palettes.cows[i % cfg.palettes.cows.length]), "cow", pickEdge(false, laneEdges), cfg.speeds.cow, i % 2 ? 1 : -1, { isAnimal: true, rank: i / Math.max(1, crowdCounts.cows) });
  }

  let enabled = cfg.enabled;
  let density = cfg.density;
  let fpsAvg = 60, qualityScale = 1.0, time = 0;
  let followIdx = -1, chaseYaw = 0.65, chasePitch = 0.24, chaseDist = 5.4;
  let chasePos = new THREE.Vector3(), chaseLook = new THREE.Vector3(), chaseInit = false;

  function animateLimbs(a, d, moving) {
    // Smoothly blend gait amplitude (0..1) so starts & stops ease organically instead of snapping!
    const tgtAmp = (reduced || !moving) ? 0.0 : Math.min(1.0, (a.curSpeed || 0) / Math.max(0.25, a.speed));
    a.gaitAmp += (tgtAmp - a.gaitAmp) * (1 - Math.exp(-5.0 * d));
    const ampK = a.gaitAmp;

    if (reduced || ampK < 0.04) {
      const look = Math.sin(time * 0.85 + a.phase) * (a.pauseKind === "look" ? 0.48 : 0.14);
      if (a.model.headPivot) a.model.headPivot.rotation.y += (look - a.model.headPivot.rotation.y) * (1 - Math.exp(-3.5 * d));
      if (a.model.tailPivot) a.model.tailPivot.rotation.y = Math.sin(time * (a.kind === "dog" ? 6.5 : 2.0) + a.phase) * 0.32;
      if (a.model.legL) a.model.legL.rotation.x *= Math.exp(-6 * d);
      if (a.model.legR) a.model.legR.rotation.x *= Math.exp(-6 * d);
      if (a.model.armL) a.model.armL.rotation.x *= Math.exp(-6 * d);
      if (a.model.armR) a.model.armR.rotation.x *= Math.exp(-6 * d);
      return;
    }

    const rate = a.kind === "dog" ? 8.5 : a.kind === "cat" ? 9.8 : a.kind === "cow" ? 2.9 : a.kind === "senior" ? 3.9 : a.kind === "itPro" ? 6.8 : 5.4;
    const w = (Math.sin(time * rate + a.phase) + Math.sin((time * rate + a.phase) * 2.0) * 0.08) * ampK;
    if (a.isAnimal) {
      const legs = a.model.legs;
      if (legs?.length === 4) {
        const amp = a.kind === "cow" ? 0.25 : 0.42;
        legs[0].rotation.x = w * amp;
        legs[3].rotation.x = w * amp;
        legs[1].rotation.x = -w * amp;
        legs[2].rotation.x = -w * amp;
      }
      if (a.model.headPivot) a.model.headPivot.rotation.x = Math.sin(time * (a.kind === "cow" ? 1.4 : 2.8) + a.phase) * 0.10 * ampK;
      if (a.model.tailPivot) a.model.tailPivot.rotation.y = Math.sin(time * (a.kind === "dog" ? 8.5 : 2.8) + a.phase) * 0.42;
      if (a.model.body) a.model.body.position.y = Math.abs(w) * (a.kind === "cat" ? 0.014 : 0.022);
    } else if (a.model.pair) {
      for (let pi = 0; pi < a.model.pair.length; pi++) {
        const p = a.model.pair[pi];
        const s = pi === 0 ? 1 : -1;
        p.legL.rotation.x = w * 0.36 * s;
        p.legR.rotation.x = -w * 0.36 * s;
        if (pi === 0) p.armR.rotation.x = -w * 0.22;
        else p.armL.rotation.x = w * 0.22;
        p.body.position.y = Math.abs(w) * 0.018;
      }
    } else if (a.model.wheels) {
      for (const wh of a.model.wheels) wh.rotation.x += (a.curSpeed || a.speed) * d * 2.8;
      a.model.legL.rotation.x = w * 0.42 - 0.35;
      a.model.legR.rotation.x = -w * 0.42 - 0.35;
    } else if (a.model.isNewObj) {
      // Gentle natural stride bob & slight roll for extracted static-mesh GLB characters
      a.model.body.position.y = Math.abs(w) * 0.028;
      a.model.body.rotation.z = w * 0.022;
    } else {
      const amp = a.kind === "senior" ? 0.24 : 0.38;
      a.model.legL.rotation.x = w * amp;
      a.model.legR.rotation.x = -w * amp;
      a.model.armL.rotation.x = -w * amp * 0.65;
      a.model.armR.rotation.x = w * amp * 0.65;
      a.model.body.position.y = Math.abs(w) * (a.kind === "senior" ? 0.010 : 0.022);
      if (a.model.headPivot) a.model.headPivot.rotation.y = Math.sin(time * 0.65 + a.phase) * 0.12;
    }
  }

  function update(dt) {
    const d = Math.min(0.05, Math.max(0.001, dt));
    time += d;
    const instFps = 1 / d;
    fpsAvg += (instFps - fpsAvg) * 0.04;
    qualityScale = fpsAvg < cfg.performance.lowFpsThreshold ? 0.65 : fpsAvg > 38 ? 1.0 : qualityScale;

    root.visible = enabled;
    if (!enabled) {
      if (followIdx >= 0) exitFollow();
      return;
    }

    const night = getNight ? getNight() : 0;
    nightRim.intensity = night * 0.85;

    const dScale = (cfg.densityScale[density] || 1.0) * qualityScale;
    const camPos = camera.position;
    const vehs = getVehicles ? getVehicles() : [];

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      // Always keep featured characters & cows active; scale ambient crowd by density
      const active = a.isFeatured || a.kind === "cow" || a.baseRank <= dScale * 0.99;
      if (!active) { a.model.root.visible = false; continue; }

      const distCam = Math.hypot(a.x - camPos.x, a.z - camPos.z);
      const vis = distCam < cfg.performance.farRadius * qualityScale || i === followIdx;
      a.model.root.visible = vis;
      if (!vis) continue;

      // Micro-behavior pause timers (looking around, resting, checking phone)
      let yieldCar = false;
      if (a.kind !== "cow" && a.kind !== "cyclist" && vehs.length) {
        for (let vi = 0; vi < vehs.length; vi++) {
          const v = vehs[vi];
          const dxv = a.x - v.x, dzv = a.z - v.z;
          if (dxv * dxv + dzv * dzv < 16) {
            const fwd = dxv * v.hx + dzv * v.hz;
            const lat = Math.abs(dxv * v.hz - dzv * v.hx);
            if (fwd > -0.5 && fwd < 3.6 && lat < 1.9) { yieldCar = true; break; }
          }
        }
      }

      if (!reduced && a.pauseT > 0) a.pauseT -= d;
      const wantMoving = !reduced && !yieldCar && a.pauseT <= 0;
      const tgtSpeed = wantMoving ? a.speed : 0.0;
      // Smooth exponential acceleration/deceleration so nobody stops or snaps robotically
      a.curSpeed += (tgtSpeed - a.curSpeed) * (1 - Math.exp(-(wantMoving ? 3.2 : 4.5) * d));

      if (!reduced && a.curSpeed > 0.02) {
        a.s += a.curSpeed * d;
        if (a.s >= graph.elen[a.e]) {
          const endN = a.dir > 0 ? graph.eb[a.e] : graph.ea[a.e];
          const nxt = pickNextEdge(graph, a.e, endN, a.outerOnly, isWalkerBlocked);
          a.s = 0;
          a.dir = graph.ea[nxt] === endN ? 1 : -1;
          a.e = nxt;
          if (Math.random() < (a.kind === "dog" ? 0.25 : a.isFeatured ? 0.30 : 0.14)) {
            a.pauseT = 1.6 + Math.random() * 2.8;
            a.pauseKind = Math.random() < 0.5 ? "look" : "rest";
          }
        }
        stepPos(a, d, false);
      }

      const targetRy = Math.atan2(a.dx, a.dz);
      let dy = targetRy - a.ry;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      a.ry += dy * (1 - Math.exp(-3.4 * d));

      a.model.root.position.lerp(new THREE.Vector3(a.x, a.y, a.z), 1 - Math.exp(-6.5 * d));
      a.model.root.rotation.y = a.ry;
      animateLimbs(a, d, wantMoving || a.curSpeed > 0.08);
    }

    // Smooth "Follow character / cow" chase camera
    if (followIdx >= 0 && agents[followIdx]) {
      const f = agents[followIdx];
      const ang = f.ry + Math.PI + chaseYaw;
      const desired = new THREE.Vector3(
        f.x + Math.sin(ang) * chaseDist,
        f.y + 1.3 + Math.sin(chasePitch) * chaseDist,
        f.z + Math.cos(ang) * chaseDist,
      );
      const look = new THREE.Vector3(f.x, f.y + (f.model.height || 1.5) * 0.58, f.z);
      if (!chaseInit) { chasePos.copy(desired); chaseLook.copy(look); chaseInit = true; }
      const ck = 1 - Math.exp(-5.5 * d);
      chasePos.lerp(desired, ck); chaseLook.lerp(look, ck);
      camera.position.copy(chasePos);
      camera.lookAt(chaseLook);
      if (controls) controls.target.copy(chaseLook);
    }
  }

  // Expose live pedestrian & cow positions to vehicles/system.js!
  function getDynamicObstacles() {
    if (!enabled) return [];
    const out = [];
    for (const a of agents) {
      if (!a.model.root.visible) continue;
      if (a.kind === "cow" || a.isFeatured || a.kind === "student" || a.kind === "adult" || a.kind === "senior" || a.kind === "itPro") {
        out.push({ rx: a.x, rz: a.z, r: a.model.radius || 0.42, isCow: a.kind === "cow" });
      }
    }
    return out;
  }

  // -------- Controls: Crowd On/Off, Density, Follow Featured Character / Cow --------
  let exitBtn = null, dragId = null, lx = 0, ly = 0, featCursor = 0;

  function startFollow(idx) {
    if (!enabled) setEnabled(true);
    if (isWalkMode && isWalkMode() && setWalkMode) setWalkMode(false);
    const target = idx !== undefined ? idx : agents.indexOf(featured[featCursor++ % featured.length]);
    if (target < 0) return;
    followIdx = target; chaseInit = false; chaseYaw = 0.65;
    chaseDist = agents[target].kind === "cow" ? 6.2 : 4.8;
    if (controls) controls.enabled = false;
    if (exitBtn) {
      const lbl = agents[target].model.label || (agents[target].kind === "cow" ? "Stray Cow" : "Character");
      exitBtn.textContent = `Following: ${lbl} · Exit ✕`;
      exitBtn.hidden = false;
    }
  }
  function exitFollow() {
    followIdx = -1;
    if (controls) controls.enabled = true;
    if (exitBtn) exitBtn.hidden = true;
  }
  function setEnabled(on) {
    enabled = !!on;
    const b = document.getElementById("wadaCrowd");
    if (b) { b.textContent = "Crowd: " + (enabled ? "On" : "Off"); b.setAttribute("aria-pressed", String(enabled)); }
  }
  function cycleDensity() {
    density = density === "low" ? "medium" : density === "medium" ? "high" : "low";
    const b = document.getElementById("wadaCrowdDensity");
    if (b) b.textContent = "Density: " + density[0].toUpperCase() + density.slice(1);
  }

  function addControls() {
    if (!document.getElementById("wadaCrowd")) {
      const b = document.createElement("button");
      b.id = "wadaCrowd"; b.type = "button";
      b.style.cssText = "position:fixed;right:12px;top:280px;z-index:1;cursor:pointer;background:rgba(28,34,30,.86);color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:6px 12px;font-size:12px;font-family:inherit";
      b.textContent = "Crowd: On"; b.setAttribute("aria-pressed", "true");
      b.addEventListener("click", () => setEnabled(!enabled));
      document.body.appendChild(b);
    }
    if (!document.getElementById("wadaCrowdDensity")) {
      const b = document.createElement("button");
      b.id = "wadaCrowdDensity"; b.type = "button";
      b.style.cssText = "position:fixed;right:12px;top:316px;z-index:1;cursor:pointer;background:rgba(28,34,30,.86);color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:6px 12px;font-size:12px;font-family:inherit";
      b.textContent = "Density: Medium";
      b.addEventListener("click", cycleDensity);
      document.body.appendChild(b);
    }
    if (!document.getElementById("wadaFollowChar")) {
      const b = document.createElement("button");
      b.id = "wadaFollowChar"; b.type = "button";
      b.style.cssText = "position:fixed;right:12px;top:352px;z-index:1;cursor:pointer;background:rgba(15,118,110,.9);color:#fff;border:1px solid rgba(125,255,208,.35);border-radius:14px;padding:6px 12px;font-size:12px;font-family:inherit";
      b.textContent = "Follow Character";
      b.addEventListener("click", () => startFollow());
      document.body.appendChild(b);
    }
    if (!document.getElementById("wadaExitChar")) {
      exitBtn = document.createElement("button");
      exitBtn.id = "wadaExitChar"; exitBtn.type = "button"; exitBtn.hidden = true;
      exitBtn.textContent = "Exit Follow ✕";
      exitBtn.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 64px);z-index:9;cursor:pointer;background:rgba(12,24,30,.88);color:#7dffd0;border:1px solid rgba(0,229,195,.45);border-radius:999px;padding:8px 16px;font-size:12.5px;font-family:inherit;backdrop-filter:blur(10px)";
      exitBtn.addEventListener("click", exitFollow);
      document.body.appendChild(exitBtn);
    }
    addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.target.closest(".panel")) return;
      dragId = e.pointerId; lx = e.clientX; ly = e.clientY;
    });
    addEventListener("pointermove", (e) => {
      if (followIdx < 0 || e.pointerId !== dragId) return;
      chaseYaw -= (e.clientX - lx) * 0.006;
      chasePitch = Math.max(0.08, Math.min(0.65, chasePitch + (e.clientY - ly) * 0.004));
      lx = e.clientX; ly = e.clientY;
    });
    addEventListener("pointerup", (e) => {
      if (e.pointerId !== dragId) return;
      const moved = Math.hypot(e.clientX - lx, e.clientY - ly);
      dragId = null;
      // Direct tap/click on any featured character or stray cow enters smooth follow cam!
      if (followIdx < 0 && moved < 6 && THREE.Raycaster && enabled && (!isWalkMode || !isWalkMode())) {
        const ndc = new THREE.Vector3((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, 0);
        const rc = new THREE.Raycaster();
        rc.setFromCamera(ndc, camera);
        const pickTargets = [];
        for (const fa of featured) {
          if (!fa.model.root.visible) continue;
          fa.model.root.traverse((o) => { if (o.isMesh) { o.userData._crowdAgent = fa; pickTargets.push(o); } });
        }
        const hits = rc.intersectObjects(pickTargets, false);
        if (hits.length && hits[0].object.userData._crowdAgent) {
          const idx = agents.indexOf(hits[0].object.userData._crowdAgent);
          if (idx >= 0) startFollow(idx);
        }
      }
    });
    addEventListener("pointercancel", (e) => { if (e.pointerId === dragId) dragId = null; });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && followIdx >= 0) exitFollow(); });
  }
  addControls();

  console.info(`crowd [${resolvedPlace}]: ${heroDefs.length} featured heroes + ${agents.length - heroDefs.length} crowd & street animals (stu=${crowdCounts.students}, adu=${crowdCounts.adults}, it=${crowdCounts.itPros}, sen=${crowdCounts.seniors}, dog=${crowdCounts.dogs}, cat=${crowdCounts.cats}, cow=${crowdCounts.cows})`);
  return {
    root, agents, featured, update, getDynamicObstacles, startFollow, exitFollow, setEnabled, cycleDensity,
    get fps() { return Math.round(fpsAvg); },
    get following() { return followIdx >= 0; },
  };
}

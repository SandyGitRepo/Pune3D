// Original procedural Pune vehicles (+X forward, +Y up, ±Z left/right).
// Zero downloaded models, zero brand logos. Works with viewer.js's bundled Three.js r160!

import { getVehicleTextures } from "./textures.js?v=45.19";

function addBox(THREE, par, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  par.add(m); return m;
}

// Bevelled rectangular slab (chamfered rounded outer corners using box + edge cylinders — no ExtrudeGeometry needed!)
function addBevelBox(THREE, par, w, h, d, r, mat, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const rr = Math.min(r, w * 0.25, h * 0.25, d * 0.25);
  addBox(THREE, g, w - rr * 2, h, d - rr * 2, mat, 0, 0, 0);
  addBox(THREE, g, w, h - rr * 2, d - rr * 2, mat, 0, 0, 0);
  addBox(THREE, g, w - rr * 2, h - rr * 2, d, mat, 0, 0, 0);
  const cyl = new THREE.CylinderGeometry(rr, rr, h - rr * 2, 8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(cyl, mat);
    c.position.set(sx * (w * 0.5 - rr), 0, sz * (d * 0.5 - rr));
    c.castShadow = true; c.receiveShadow = true; g.add(c);
  }
  const ex = new THREE.CylinderGeometry(rr, rr, w - rr * 2, 8);
  ex.rotateZ(Math.PI / 2);
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(ex, mat);
    c.position.set(0, sy * (h * 0.5 - rr), sz * (d * 0.5 - rr));
    c.castShadow = true; g.add(c);
  }
  par.add(g); return g;
}

function makeWheel(THREE, radius, width, tex, alloyColor = 0xd6dbe0, chunky = false) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);
  const tyreMat = new THREE.MeshStandardMaterial({
    map: chunky ? tex.tyreMap : null,
    normalMap: chunky ? tex.tyreNormal : null,
    roughnessMap: chunky ? tex.tyreRough : null,
    color: chunky ? 0xffffff : 0x222120,
    roughness: 0.9, metalness: 0.05,
  });
  if (chunky && tyreMat.normalScale) tyreMat.normalScale.set(1.45, 1.45);
  const rimMat = new THREE.MeshStandardMaterial({ color: alloyColor, roughness: 0.28, metalness: 0.82 });
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, chunky ? 16 : 12).rotateX(Math.PI / 2), tyreMat);
  tyre.castShadow = true; spin.add(tyre);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 10).rotateX(Math.PI / 2), rimMat);
  spin.add(hub);
  // 5-spoke alloy detail
  if (chunky || radius > 0.28) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.14, radius * 0.96, width + 0.03), rimMat);
      spoke.rotation.z = a; spin.add(spoke);
    }
  }
  return { pivot, spin };
}

function addShadowQuad(THREE, root, length, width, tex) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(length * 1.18, width * 1.28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: tex.aoTex, transparent: true, depthWrite: false, opacity: 0.78 }),
  );
  m.position.y = 0.035;
  root.add(m);
}

function makeLightMats(THREE) {
  return {
    head: new THREE.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffe6a6, emissiveIntensity: 0.4, roughness: 0.15 }),
    amber: new THREE.MeshStandardMaterial({ color: 0xffaa2b, emissive: 0xff9214, emissiveIntensity: 0.4, roughness: 0.2 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xcc1d1d, emissive: 0xff2216, emissiveIntensity: 0.4, roughness: 0.2 }),
  };
}

// ---------------- HERO BOXY 4x4 (original, bevelled, zero logos) ----------------
export function buildBoxy4x4(THREE, opts = {}) {
  const tex = getVehicleTextures(THREE, opts.plateText || "MH 12", opts.spareNumber || "07");
  const isHero = !!opts.isHero;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paintMat = new THREE.MeshStandardMaterial({
    color: opts.bodyColor ?? 0x1e56a0,
    map: tex.dustCoatMap,
    roughnessMap: tex.paintRough,
    envMap: tex.envMap, envMapIntensity: 0.95,
    roughness: 0.28, metalness: 0.42,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: opts.roofColor ?? 0xf1f3f5, envMap: tex.envMap, envMapIntensity: 0.65, roughness: 0.30, metalness: 0.18 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: opts.stripeColor ?? 0xffffff, roughness: 0.35, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.85, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x14202b, envMap: tex.envMap, envMapIntensity: 1.35, roughness: 0.06, metalness: 0.62 });
  const lights = makeLightMats(THREE);

  // Chassis + bevelled lower body & tall boxy cabin
  addBox(THREE, body, 4.15, 0.22, 1.66, trimMat, 0, 0.46, 0);
  addBevelBox(THREE, body, 4.24, 0.72, 1.84, 0.09, paintMat, 0.02, 0.90, 0);
  addBevelBox(THREE, body, 2.75, 0.68, 1.76, 0.09, paintMat, -0.58, 1.56, 0);
  // White roof cap
  addBevelBox(THREE, body, 2.82, 0.14, 1.80, 0.06, roofMat, -0.58, 1.94, 0);

  // Crisp white side stripe along both flanks
  for (const s of [-1, 1]) {
    addBox(THREE, body, 3.92, 0.11, 0.03, stripeMat, 0.02, 0.92, s * 0.922);
    // Side steps
    addBox(THREE, body, 1.95, 0.06, 0.18, trimMat, -0.05, 0.42, s * 0.96);
    // Wheel arch flares
    for (const wx of [1.34, -1.30]) {
      addBevelBox(THREE, body, 0.96, 0.26, 0.14, 0.05, trimMat, wx, 0.78, s * 0.92);
    }
    // Mud flaps behind rear wheels
    addBox(THREE, body, 0.05, 0.34, 0.30, trimMat, -1.78, 0.38, s * 0.78);
    // Side tinted windows
    addBox(THREE, body, 0.92, 0.48, 0.04, glassMat, 0.05, 1.58, s * 0.875);
    addBox(THREE, body, 0.98, 0.46, 0.04, glassMat, -1.16, 1.58, s * 0.875);
    // Door mirrors
    addBox(THREE, body, 0.14, 0.18, 0.16, trimMat, 0.62, 1.38, s * 0.98);
  }
  // Windshield & rear glass
  addBox(THREE, body, 0.06, 0.56, 1.54, glassMat, 0.78, 1.56, 0, 0, 0, -0.18);
  addBox(THREE, body, 0.05, 0.48, 1.44, glassMat, -1.95, 1.58, 0);

  // Front grille, bumper, skid plate & round headlights + amber DRLs
  addBox(THREE, body, 0.16, 0.24, 1.90, trimMat, 2.15, 0.56, 0);
  addBox(THREE, body, 0.14, 0.18, 0.98, new THREE.MeshStandardMaterial({ color: 0xbac0c7, roughness: 0.4, metalness: 0.7 }), 2.13, 0.42, 0);
  addBox(THREE, body, 0.08, 0.42, 1.24, trimMat, 2.14, 0.92, 0);
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12).rotateZ(Math.PI / 2), lights.head);
    hl.position.set(2.16, 0.95, s * 0.64); body.add(hl);
    const al = addBox(THREE, body, 0.05, 0.08, 0.12, lights.amber, 2.16, 0.76, s * 0.68);
    al.castShadow = false;
    // Red/amber rear tail lights
    addBox(THREE, body, 0.05, 0.24, 0.16, lights.tail, -2.11, 0.96, s * 0.72).castShadow = false;
    addBox(THREE, body, 0.05, 0.10, 0.16, lights.amber, -2.11, 0.78, s * 0.72).castShadow = false;
  }
  // Rear bumper
  addBox(THREE, body, 0.18, 0.22, 1.88, trimMat, -2.14, 0.54, 0);

  // Fictional "MH 12" plates (front & rear)
  const plateMat = new THREE.MeshStandardMaterial({ map: tex.plateTex, roughness: 0.5 });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.12).rotateY(Math.PI / 2), plateMat);
  pf.position.set(2.24, 0.56, 0); body.add(pf);
  const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.12).rotateY(-Math.PI / 2), plateMat);
  pr.position.set(-2.24, 0.56, 0.42); body.add(pr);

  // Rear spare wheel with "07" cover
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.24, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.85 }));
  spare.castShadow = true; spare.position.set(-2.20, 1.08, -0.05); body.add(spare);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.02, 20).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex.spareTex, roughness: 0.55 }));
  cover.position.set(-2.33, 1.08, -0.05); body.add(cover);

  // Roof rack with luggage, 2 jerry cans & small fluttering orange flag!
  let flag = null;
  if (isHero || opts.withRack) {
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x222529, roughness: 0.6, metalness: 0.65 });
    for (const s of [-1, 1]) {
      addBox(THREE, body, 2.38, 0.05, 0.05, rackMat, -0.62, 2.09, s * 0.68);
      for (const lx of [0.35, -0.62, -1.55]) addBox(THREE, body, 0.05, 0.11, 0.05, rackMat, lx, 2.04, s * 0.68);
    }
    for (const lx of [0.45, -0.25, -0.95, -1.68]) addBox(THREE, body, 0.05, 0.04, 1.38, rackMat, lx, 2.07, 0);
    // Strapped luggage crate & duffel bag
    addBevelBox(THREE, body, 0.82, 0.32, 0.64, 0.05, new THREE.MeshStandardMaterial({ color: 0x7c5836, roughness: 0.82 }), -0.35, 2.24, -0.22);
    addBevelBox(THREE, body, 0.72, 0.24, 0.44, 0.07, new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.88 }), -1.18, 2.20, 0.16);
    // 2 Jerry cans (red & olive)
    addBevelBox(THREE, body, 0.20, 0.34, 0.32, 0.03, new THREE.MeshStandardMaterial({ color: 0xb82924, roughness: 0.55, metalness: 0.2 }), -1.35, 2.26, -0.44);
    addBevelBox(THREE, body, 0.20, 0.34, 0.32, 0.03, new THREE.MeshStandardMaterial({ color: 0x556241, roughness: 0.65, metalness: 0.15 }), -1.08, 2.26, -0.44);
    // Flag pole + small fluttering orange flag
    addBox(THREE, body, 0.028, 0.72, 0.028, rackMat, -1.78, 2.38, 0.68);
    const fGeo = new THREE.PlaneGeometry(0.46, 0.24, 4, 1);
    fGeo.translate(-0.23, 0, 0); // anchored at pole
    flag = new THREE.Mesh(fGeo, new THREE.MeshStandardMaterial({ color: opts.flagColor ?? 0xf26b1d, side: THREE.DoubleSide, roughness: 0.85 }));
    flag.position.set(-1.79, 2.64, 0.68);
    body.add(flag);
  }

  // 4 chunky treaded wheels (front pair steerable)
  const wheels = [];
  const steerPivots = [];
  for (const [wx, wz, isFront] of [[1.34, 0.88, true], [1.34, -0.88, true], [-1.30, 0.88, false], [-1.30, -0.88, false]]) {
    const w = makeWheel(THREE, 0.42, 0.30, tex, 0xd4dae0, true);
    w.pivot.position.set(wx, 0.42, wz);
    root.add(w.pivot);
    wheels.push(w.spin);
    if (isFront) steerPivots.push(w.pivot);
  }

  addShadowQuad(THREE, root, 4.4, 2.0, tex);
  return { root, body, wheels, steerPivots, lights, flag, wheelR: 0.42, halfL: 2.25, halfW: 0.96, isHero };
}

// ---------------- Auto-rickshaw (classic black & yellow) ----------------
export function buildAuto(THREE) {
  const tex = getVehicleTextures(THREE);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const blk = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.45, metalness: 0.25 });
  const yel = new THREE.MeshStandardMaterial({ color: 0xf0bd22, roughness: 0.42, metalness: 0.12 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1d2b36, roughness: 0.1, metalness: 0.45 });
  const lights = makeLightMats(THREE);

  addBevelBox(THREE, body, 2.35, 0.56, 1.24, 0.08, blk, -0.05, 0.56, 0);
  addBevelBox(THREE, body, 1.85, 0.72, 1.22, 0.14, yel, -0.22, 1.20, 0);
  addBox(THREE, body, 0.62, 0.48, 1.06, glass, 0.86, 1.08, 0, 0, 0, -0.22);
  addBox(THREE, body, 0.06, 0.18, 0.24, lights.head, 1.15, 0.68, 0).castShadow = false;
  for (const s of [-1, 1]) addBox(THREE, body, 0.05, 0.14, 0.14, lights.tail, -1.24, 0.62, s * 0.46).castShadow = false;

  const wheels = [], steerPivots = [];
  for (const [wx, wz, f] of [[0.92, 0, true], [-0.82, 0.56, false], [-0.82, -0.56, false]]) {
    const w = makeWheel(THREE, 0.24, 0.16, tex, 0xbec4cc, false);
    w.pivot.position.set(wx, 0.24, wz); root.add(w.pivot);
    wheels.push(w.spin); if (f) steerPivots.push(w.pivot);
  }
  addShadowQuad(THREE, root, 2.6, 1.38, tex);
  return { root, body, wheels, steerPivots, lights, wheelR: 0.24, halfL: 1.3, halfW: 0.68 };
}

// ---------------- Hatchback / Sedan / Supercar ----------------
export function buildCar(THREE, kind, color) {
  const tex = getVehicleTextures(THREE);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshStandardMaterial({ color, map: tex.dustCoatMap, roughnessMap: tex.paintRough, envMap: tex.envMap, envMapIntensity: kind === "supercar" ? 1.25 : 0.9, roughness: kind === "supercar" ? 0.16 : 0.28, metalness: kind === "supercar" ? 0.68 : 0.44 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x15222e, envMap: tex.envMap, envMapIntensity: 1.35, roughness: 0.06, metalness: 0.6 });
  const lights = makeLightMats(THREE);

  const cfg = kind === "supercar"
    ? { L: 4.35, W: 1.92, bh: 0.46, cw: 2.05, ch: 0.42, cx: -0.15, wr: 0.34, wx: 1.38, wz: 0.90 }
    : kind === "sedan"
      ? { L: 4.38, W: 1.76, bh: 0.54, cw: 2.28, ch: 0.52, cx: -0.18, wr: 0.33, wx: 1.34, wz: 0.82 }
      : { L: 3.72, W: 1.68, bh: 0.54, cw: 2.15, ch: 0.54, cx: -0.28, wr: 0.31, wx: 1.18, wz: 0.78 };

  addBevelBox(THREE, body, cfg.L, cfg.bh, cfg.W, 0.09, paint, 0, cfg.wr + cfg.bh * 0.42, 0);
  addBevelBox(THREE, body, cfg.cw, cfg.ch, cfg.W - 0.18, 0.12, paint, cfg.cx, cfg.wr + cfg.bh + cfg.ch * 0.36, 0);
  addBevelBox(THREE, body, cfg.cw + 0.12, cfg.ch * 0.68, cfg.W - 0.15, 0.05, glass, cfg.cx, cfg.wr + cfg.bh + cfg.ch * 0.32, 0);
  if (kind === "supercar") {
    // Low aggressive rear wing
    const wing = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.35, metalness: 0.5 });
    addBox(THREE, body, 0.30, 0.05, 1.78, wing, -cfg.L * 0.46, cfg.wr + cfg.bh + 0.32, 0);
    for (const s of [-1, 1]) addBox(THREE, body, 0.18, 0.24, 0.05, wing, -cfg.L * 0.45, cfg.wr + cfg.bh + 0.18, s * 0.62);
  }
  for (const s of [-1, 1]) {
    addBox(THREE, body, 0.06, 0.14, 0.26, lights.head, cfg.L * 0.5, cfg.wr + cfg.bh * 0.48, s * (cfg.W * 0.36)).castShadow = false;
    addBox(THREE, body, 0.06, 0.12, kind === "supercar" ? 0.52 : 0.28, lights.tail, -cfg.L * 0.5, cfg.wr + cfg.bh * 0.52, s * (cfg.W * 0.34)).castShadow = false;
  }
  const wheels = [], steerPivots = [];
  for (const [wx, wz, f] of [[cfg.wx, cfg.wz, true], [cfg.wx, -cfg.wz, true], [-cfg.wx, cfg.wz, false], [-cfg.wx, -cfg.wz, false]]) {
    const w = makeWheel(THREE, cfg.wr, kind === "supercar" ? 0.26 : 0.21, tex, kind === "supercar" ? 0x2a2e33 : 0xd4dae0, false);
    w.pivot.position.set(wx, cfg.wr, wz); root.add(w.pivot);
    wheels.push(w.spin); if (f) steerPivots.push(w.pivot);
  }
  addShadowQuad(THREE, root, cfg.L, cfg.W, tex);
  return { root, body, wheels, steerPivots, lights, wheelR: cfg.wr, halfL: cfg.L * 0.52, halfW: cfg.W * 0.54 };
}

// ---------------- City Bus (PMPML-inspired original rounded-front design) ----------------
export function buildBus(THREE, colors = [0x1c7a4e, 0xf2f4f0]) {
  const tex = getVehicleTextures(THREE);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const c1 = new THREE.MeshStandardMaterial({ color: colors[0], map: tex.dustCoatMap, envMap: tex.envMap, envMapIntensity: 0.6, roughness: 0.36, metalness: 0.22 });
  const c2 = new THREE.MeshStandardMaterial({ color: colors[1], envMap: tex.envMap, envMapIntensity: 0.55, roughness: 0.34, metalness: 0.12 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x15222c, envMap: tex.envMap, envMapIntensity: 1.25, roughness: 0.06, metalness: 0.55 });
  const lights = makeLightMats(THREE);

  addBevelBox(THREE, body, 9.8, 1.15, 2.46, 0.12, c1, 0, 1.10, 0);
  addBevelBox(THREE, body, 9.75, 1.25, 2.44, 0.12, c2, 0, 2.28, 0);
  addBox(THREE, body, 9.3, 0.72, 2.48, glass, -0.05, 2.15, 0);
  addBox(THREE, body, 0.08, 0.88, 2.20, glass, 4.90, 2.15, 0);
  addBox(THREE, body, 0.08, 0.22, 1.10, lights.amber, 4.91, 2.74, 0).castShadow = false; // glowing route board
  for (const s of [-1, 1]) {
    addBox(THREE, body, 0.08, 0.20, 0.32, lights.head, 4.91, 0.86, s * 0.86).castShadow = false;
    addBox(THREE, body, 0.08, 0.26, 0.24, lights.tail, -4.91, 0.96, s * 0.92).castShadow = false;
  }
  const wheels = [], steerPivots = [];
  for (const [wx, wz, f] of [[2.95, 1.18, true], [2.95, -1.18, true], [-2.85, 1.18, false], [-2.85, -1.18, false]]) {
    const w = makeWheel(THREE, 0.48, 0.30, tex, 0xcbd2d9, false);
    w.pivot.position.set(wx, 0.48, wz); root.add(w.pivot);
    wheels.push(w.spin); if (f) steerPivots.push(w.pivot);
  }
  addShadowQuad(THREE, root, 10.2, 2.6, tex);
  return { root, body, wheels, steerPivots, lights, wheelR: 0.48, halfL: 5.0, halfW: 1.3 };
}

// ---------------- Scooter / Motorbike / Bicycle with Rider ----------------
export function buildTwoWheeler(THREE, kind, color) {
  const tex = getVehicleTextures(THREE);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.72 });
  const rider = new THREE.MeshStandardMaterial({ color: [0x2a547e, 0x9b3a32, 0x426348, 0xd9a13b][Math.floor(color) % 4], roughness: 0.85 });
  const helm = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.25, metalness: 0.2 });
  const lights = makeLightMats(THREE);

  const isCycle = kind === "bicycle";
  const wr = isCycle ? 0.34 : 0.25;
  const wx = isCycle ? 0.56 : 0.62;
  if (isCycle) {
    addBox(THREE, body, 0.96, 0.05, 0.04, paint, 0, 0.62, 0);
    addBox(THREE, body, 0.05, 0.52, 0.04, paint, 0.42, 0.62, 0, 0, 0, 0.22);
    addBox(THREE, body, 0.06, 0.05, 0.46, dark, 0.38, 0.94, 0);
  } else {
    addBevelBox(THREE, body, kind === "scooter" ? 1.48 : 1.56, kind === "scooter" ? 0.42 : 0.34, kind === "scooter" ? 0.48 : 0.34, 0.06, paint, 0, 0.52, 0);
    addBox(THREE, body, 0.06, 0.08, 0.58, dark, 0.46, 0.96, 0);
    addBox(THREE, body, 0.06, 0.14, 0.18, lights.head, 0.72, 0.82, 0).castShadow = false;
    addBox(THREE, body, 0.05, 0.09, 0.14, lights.tail, -0.76, 0.62, 0).castShadow = false;
  }
  // Simple natural rider silhouette
  addBevelBox(THREE, body, 0.30, 0.52, 0.34, 0.08, rider, -0.10, 1.06, 0, 0, 0, kind === "motorbike" ? -0.25 : 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), isCycle ? dark : helm);
  head.position.set(kind === "motorbike" ? 0.02 : -0.06, 1.48, 0); body.add(head);

  const wheels = [], steerPivots = [];
  for (const [x, f] of [[wx, true], [-wx, false]]) {
    const w = makeWheel(THREE, wr, isCycle ? 0.05 : 0.12, tex, 0xbec4cc, false);
    w.pivot.position.set(x, wr, 0); root.add(w.pivot);
    wheels.push(w.spin); if (f) steerPivots.push(w.pivot);
  }
  addShadowQuad(THREE, root, 1.75, 0.72, tex);
  return { root, body, wheels, steerPivots, lights, wheelR: wr, halfL: 0.92, halfW: 0.36 };
}

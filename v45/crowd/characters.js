// Original stylized-realistic Pune 3D characters (+Z forward, +Y up, ground y = 0).
// World scale: 1 unit = 1 meter. Zero downloaded models, zero brand logos.
//
// 4 HERO / FEATURED CHARACTERS:
//   1. Explorer Girl (floral bucket hat, bright yellow floral tee, dark navy botanical cargo joggers, patchwork sneakers)
//   2. Casual Young Man (messy wavy brown hair, mustard utility jacket over dark green hoodie, brown trousers, dark green sneakers)
//   3. Traditional Couple (walking side-by-side holding hands: man in dark patterned button-down + woman in golden-brown embroidered salwar kameez + dupatta)
//   4. Delivery Cyclist (curly dark hair, white tee + mustard vest, cuffed jeans, red sneakers + teal city bicycle with wire basket, brass bell, cream delivery box)
//
// 4 CITY CROWD ARCHETYPES:
//   Students, Adults (Everyday Locals), IT Professionals, Senior Citizens

import { getCrowdTextures } from "./textures.js?v=45.19";

function m(THREE, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, par = null) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true; mesh.receiveShadow = true;
  if (par) par.add(mesh);
  return mesh;
}

function addShadow(THREE, root, sx = 0.72, sz = 0.72, op = 0.66) {
  const tex = getCrowdTextures(THREE);
  const s = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: tex.shadowTex, transparent: true, depthWrite: false, opacity: op }),
  );
  s.position.y = 0.02;
  root.add(s);
}

// Reusable articulated stylized-realistic human rig
function makeHumanRig(THREE, o) {
  const tex = getCrowdTextures(THREE);
  const root = new THREE.Group();
  const body = new THREE.Group();
  const s = o.scale ?? 1.0;
  body.scale.setScalar(s);
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: o.skin ?? 0x9b6a4b, roughness: 0.68, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: o.hair ?? 0x1c1512, roughness: 0.85, metalness: 0.0 });
  const topMat = new THREE.MeshStandardMaterial({
    color: o.topTex ? 0xffffff : (o.top ?? 0x2563eb),
    map: o.topTex || tex.weaveTex,
    roughness: o.topRough ?? 0.82, metalness: 0.0,
  });
  const botMat = new THREE.MeshStandardMaterial({
    color: o.botTex ? 0xffffff : (o.bottom ?? 0x1f2937),
    map: o.botTex || tex.weaveTex,
    roughness: 0.84, metalness: 0.0,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: o.shoe ?? 0x2b2928, roughness: 0.45, metalness: 0.08 });
  const shoe2Mat = o.shoe2 ? new THREE.MeshStandardMaterial({ color: o.shoe2, roughness: 0.45 }) : shoeMat;

  // Pelvis / hip
  const hipY = 0.88;
  m(THREE, new THREE.CylinderGeometry(0.145, 0.14, 0.16, 10), botMat, 0, hipY, 0, 0, 0, 0, body);

  // Legs (articulated hip pivots)
  const legL = new THREE.Group(); legL.position.set(0.085, hipY - 0.04, 0); body.add(legL);
  const legR = new THREE.Group(); legR.position.set(-0.085, hipY - 0.04, 0); body.add(legR);
  for (const [lg, sm] of [[legL, shoeMat], [legR, shoe2Mat]]) {
    m(THREE, new THREE.CylinderGeometry(0.072, 0.056, 0.42, 8), botMat, 0, -0.21, 0, 0, 0, 0, lg);
    m(THREE, new THREE.CylinderGeometry(0.054, 0.044, 0.36, 8), botMat, 0, -0.57, 0, 0, 0, 0, lg);
    // Patchwork/styled sneaker or sandal
    m(THREE, new THREE.BoxGeometry(0.095, 0.075, 0.21), sm, 0, -0.785, 0.045, 0, 0, 0, lg);
    if (o.cuffed) {
      m(THREE, new THREE.CylinderGeometry(0.052, 0.052, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0xc8d3e0, roughness: 0.9 }), 0, -0.71, 0, 0, 0, 0, lg);
    }
    if (o.cargo) {
      m(THREE, new THREE.BoxGeometry(0.03, 0.12, 0.10), botMat, lg === legL ? 0.072 : -0.072, -0.26, 0.01, 0, 0, 0, lg);
    }
  }

  // Optional draped Saree / Salwar skirt panel
  if (o.saree || o.salwar) {
    const skMat = new THREE.MeshStandardMaterial({
      color: o.skirtTex ? 0xffffff : (o.skirt ?? o.top ?? 0x9f1239),
      map: o.skirtTex || tex.weaveTex, roughness: 0.80,
    });
    m(THREE, new THREE.CylinderGeometry(0.148, o.saree ? 0.225 : 0.205, o.saree ? 0.78 : 0.46, 12), skMat, 0, o.saree ? 0.48 : 0.70, 0, 0, 0, 0, body);
  }

  // Torso (rounded tapered shoulders & waist)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, hipY + 0.05, 0);
  body.add(torsoPivot);
  m(THREE, new THREE.CylinderGeometry(o.female ? 0.155 : 0.175, o.female ? 0.125 : 0.145, 0.46, 12), topMat, 0, 0.24, 0, 0, 0, 0, torsoPivot);
  m(THREE, new THREE.SphereGeometry(o.female ? 0.158 : 0.178, 12, 8), topMat, 0, 0.45, 0, 0, 0, 0, torsoPivot);

  // Optional outer jacket/vest layer
  if (o.jacketColor) {
    const jm = new THREE.MeshStandardMaterial({ color: o.jacketColor, map: tex.weaveTex, roughness: 0.80 });
    for (const sgn of [-1, 1]) {
      m(THREE, new THREE.BoxGeometry(0.12, 0.44, 0.22), jm, sgn * 0.105, 0.26, 0.015, 0, 0, 0, torsoPivot);
    }
    m(THREE, new THREE.BoxGeometry(0.32, 0.44, 0.11), jm, 0, 0.26, -0.075, 0, 0, 0, torsoPivot);
  }
  if (o.hoodie) {
    const hm = new THREE.MeshStandardMaterial({ color: o.hoodie, roughness: 0.86 });
    m(THREE, new THREE.CylinderGeometry(0.11, 0.12, 0.10, 10), hm, 0, 0.50, -0.05, -0.35, 0, 0, torsoPivot);
  }
  if (o.dupatta) {
    const dm = new THREE.MeshStandardMaterial({ color: o.dupatta, roughness: 0.78, side: THREE.DoubleSide });
    m(THREE, new THREE.BoxGeometry(0.09, 0.62, 0.03), dm, 0.12, 0.26, 0.14, 0.08, 0, -0.22, torsoPivot);
    m(THREE, new THREE.BoxGeometry(0.10, 0.68, 0.03), dm, -0.10, 0.22, -0.14, -0.14, 0, 0.18, torsoPivot);
  }
  if (o.lanyard) {
    const lm = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 });
    m(THREE, new THREE.BoxGeometry(0.02, 0.28, 0.02), lm, 0.04, 0.34, 0.15, 0, 0, 0.2, torsoPivot);
    m(THREE, new THREE.BoxGeometry(0.02, 0.28, 0.02), lm, -0.04, 0.34, 0.15, 0, 0, -0.2, torsoPivot);
    m(THREE, new THREE.BoxGeometry(0.06, 0.08, 0.015), new THREE.MeshStandardMaterial({ color: 0xffffff }), 0, 0.19, 0.16, 0, 0, 0, torsoPivot);
  }
  if (o.backpack) {
    const bm = new THREE.MeshStandardMaterial({ color: o.backpack, roughness: 0.80 });
    m(THREE, new THREE.BoxGeometry(0.28, 0.36, 0.15), bm, 0, 0.26, -0.18, 0, 0, 0, torsoPivot);
  }

  // Arms (articulated shoulder pivots)
  const armL = new THREE.Group(); armL.position.set(o.female ? 0.195 : 0.215, 0.44, 0); torsoPivot.add(armL);
  const armR = new THREE.Group(); armR.position.set(o.female ? -0.195 : -0.215, 0.44, 0); torsoPivot.add(armR);
  const sleeveMat = o.jacketColor ? new THREE.MeshStandardMaterial({ color: o.jacketColor, roughness: 0.80 }) : topMat;
  for (const ag of [armL, armR]) {
    m(THREE, new THREE.CylinderGeometry(0.048, 0.042, 0.24, 8), sleeveMat, 0, -0.12, 0, 0, 0, 0, ag);
    m(THREE, new THREE.CylinderGeometry(0.039, 0.033, o.rolledSleeves ? 0.26 : 0.24, 8), o.longSleeves ? sleeveMat : skinMat, 0, -0.34, 0, 0, 0, 0, ag);
    m(THREE, new THREE.SphereGeometry(0.038, 7, 7), skinMat, 0, -0.48, 0, 0, 0, 0, ag);
  }

  // Optional side bag / laptop bag / walking stick
  if (o.laptopBag) {
    const bm = new THREE.MeshStandardMaterial({ color: o.laptopBag, roughness: 0.48, metalness: 0.12 });
    m(THREE, new THREE.BoxGeometry(0.08, 0.28, 0.36), bm, 0.24, -0.20, 0.02, 0, 0, 0.05, torsoPivot);
  }
  if (o.toteBag) {
    const bm = new THREE.MeshStandardMaterial({ color: o.toteBag, roughness: 0.82 });
    m(THREE, new THREE.BoxGeometry(0.09, 0.28, 0.26), bm, -0.23, -0.22, 0.05, 0, 0, -0.06, torsoPivot);
  }
  if (o.walkingStick) {
    const wm = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.7 });
    m(THREE, new THREE.CylinderGeometry(0.012, 0.010, 0.92, 6), wm, 0.04, -0.52, 0.14, 0.16, 0, 0, armR);
  }

  // Neck & Head (articulated head pivot for look-around micro-behaviors!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.54, 0);
  torsoPivot.add(headPivot);
  m(THREE, new THREE.CylinderGeometry(0.048, 0.055, 0.10, 8), skinMat, 0, 0.04, 0, 0, 0, 0, headPivot);
  m(THREE, new THREE.SphereGeometry(0.115, 14, 10), skinMat, 0, 0.17, 0.01, 0, 0, 0, headPivot);

  // Subtle eyes so face reads clearly at street level
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.3 });
  for (const ex of [-0.036, 0.036]) {
    m(THREE, new THREE.SphereGeometry(0.012, 6, 6), eyeMat, ex, 0.18, 0.112, 0, 0, 0, headPivot);
  }

  // Hair styles
  if (o.hairStyle === "shoulder") {
    m(THREE, new THREE.SphereGeometry(0.122, 12, 10), hairMat, 0, 0.19, -0.015, 0, 0, 0, headPivot);
    m(THREE, new THREE.CylinderGeometry(0.115, 0.135, 0.24, 10), hairMat, 0, 0.09, -0.055, 0.08, 0, 0, headPivot);
  } else if (o.hairStyle === "wavy_long") {
    m(THREE, new THREE.SphereGeometry(0.122, 12, 10), hairMat, 0, 0.20, -0.02, 0, 0, 0, headPivot);
    m(THREE, new THREE.CylinderGeometry(0.105, 0.14, 0.30, 10), hairMat, 0, 0.06, -0.065, 0.12, 0, 0, headPivot);
  } else if (o.hairStyle === "curly") {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      m(THREE, new THREE.SphereGeometry(0.058, 7, 6), hairMat, Math.cos(a) * 0.06, 0.25, Math.sin(a) * 0.055 - 0.01, 0, 0, 0, headPivot);
    }
    m(THREE, new THREE.SphereGeometry(0.112, 10, 8), hairMat, 0, 0.21, -0.02, 0, 0, 0, headPivot);
  } else {
    m(THREE, new THREE.SphereGeometry(0.118, 12, 8), hairMat, 0, 0.21, -0.025, 0, 0, 0, headPivot);
  }

  // Optional bucket hat (Explorer Girl!)
  if (o.bucketHat) {
    const hatMat = new THREE.MeshStandardMaterial({ map: o.bucketHat, roughness: 0.85, side: THREE.DoubleSide });
    m(THREE, new THREE.CylinderGeometry(0.11, 0.135, 0.11, 14), hatMat, 0, 0.275, 0.01, 0, 0, 0, headPivot);
    m(THREE, new THREE.CylinderGeometry(0.14, 0.215, 0.04, 16), hatMat, 0, 0.225, 0.01, 0, 0, 0, headPivot);
  }

  // Optional headphones (IT pros!)
  if (o.headphones) {
    const hpMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.4, metalness: 0.5 });
    m(THREE, new THREE.CylinderGeometry(0.128, 0.128, 0.025, 12, 1, true, 0, Math.PI), hpMat, 0, 0.20, 0, 0, Math.PI / 2, 0, headPivot);
    for (const sgn of [-1, 1]) m(THREE, new THREE.CylinderGeometry(0.036, 0.036, 0.028, 8).rotateZ(Math.PI / 2), hpMat, sgn * 0.122, 0.17, 0.01, 0, 0, 0, headPivot);
  }

  if (!o.noShadow) addShadow(THREE, root, 0.72 * s, 0.72 * s, 0.65);
  return { root, body, torsoPivot, headPivot, armL, armR, legL, legR, height: 1.72 * s, radius: 0.34 };
}

// ---------------- 1. HERO: EXPLORER GIRL (Floral Outfit) ----------------
export function buildExplorerGirl(THREE) {
  const tex = getCrowdTextures(THREE);
  const rig = makeHumanRig(THREE, {
    female: true, scale: 0.96, skin: 0x9b6b4d, hair: 0x181312, hairStyle: "shoulder",
    bucketHat: tex.floralHatTex, topTex: tex.floralYellowTex, botTex: tex.botanicalNavyTex,
    cargo: true, shoe: 0xe63946, shoe2: 0x2a9d8f, // colorful patchwork sneakers!
  });
  rig.label = "Explorer Girl";
  rig.isFeatured = true;
  return rig;
}

// ---------------- 2. HERO: CASUAL YOUNG MAN (Jacket & Hoodie) ----------------
export function buildCasualMan(THREE) {
  const rig = makeHumanRig(THREE, {
    female: false, scale: 1.03, skin: 0x9e6c4e, hair: 0x3a281d, hairStyle: "curly",
    top: 0x1e4d3b, hoodie: 0x1e4d3b, jacketColor: 0xd9a126, // mustard jacket over dark green hoodie!
    bottom: 0x5e4028, longSleeves: true, shoe: 0x1f4f38, shoe2: 0x1f4f38,
  });
  rig.label = "Casual Young Man";
  rig.isFeatured = true;
  return rig;
}

// ---------------- 3. HERO: TRADITIONAL COUPLE (Walking Hand-in-Hand) ----------------
export function buildTraditionalCouple(THREE) {
  const tex = getCrowdTextures(THREE);
  const root = new THREE.Group();
  const man = makeHumanRig(THREE, {
    female: false, scale: 1.02, skin: 0x8f5e42, hair: 0x191514,
    topTex: tex.manPatternTex, rolledSleeves: true, bottom: 0x22262e, shoe: 0x3b281c, noShadow: true,
  });
  const woman = makeHumanRig(THREE, {
    female: true, scale: 0.94, skin: 0xa67456, hair: 0x1a1412, hairStyle: "wavy_long",
    topTex: tex.embroideredSalwarTex, skirtTex: tex.embroideredSalwarTex, salwar: true,
    bottom: 0x6b3c1c, dupatta: 0xc98a2e, shoe: 0x7c4a21, noShadow: true,
  });
  man.root.position.x = -0.29;
  woman.root.position.x = 0.29;
  // Slightly reach inner arms together to hold hands!
  man.armL.rotation.z = -0.34;
  woman.armR.rotation.z = 0.34;
  root.add(man.root, woman.root);
  addShadow(THREE, root, 1.32, 0.78, 0.68);
  return {
    root, body: root, torsoPivot: man.torsoPivot, headPivot: man.headPivot,
    pair: [man, woman], armL: man.armR, armR: woman.armL, legL: man.legL, legR: man.legR,
    height: 1.75, radius: 0.62, label: "Traditional Couple", isFeatured: true,
  };
}

// ---------------- 4. HERO: DELIVERY CYCLIST (Teal Bicycle + Basket + Bell + Delivery Box) ----------------
export function buildDeliveryCyclist(THREE) {
  const root = new THREE.Group();
  const bike = new THREE.Group();
  root.add(bike);

  const teal = new THREE.MeshStandardMaterial({ color: 0x148a8a, roughness: 0.28, metalness: 0.45 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.88 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.24, metalness: 0.88 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.62 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a832, roughness: 0.22, metalness: 0.90 });

  const wheels = [];
  for (const wz of [0.56, -0.56]) {
    const wg = new THREE.Group(); wg.position.set(0, 0.34, wz);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.045, 16).rotateZ(Math.PI / 2), tyreMat);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 14).rotateZ(Math.PI / 2), metal);
    wg.add(t, rim); bike.add(wg); wheels.push(wg);
  }
  // Teal diamond frame tubes
  m(THREE, new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), teal, 0, 0.62, 0.02, Math.PI / 2, 0, 0, bike);
  m(THREE, new THREE.CylinderGeometry(0.02, 0.02, 0.66, 6), teal, 0, 0.64, -0.28, 0.2, 0, 0, bike);
  m(THREE, new THREE.CylinderGeometry(0.02, 0.02, 0.78, 6), teal, 0, 0.64, 0.42, -0.26, 0, 0, bike);
  m(THREE, new THREE.CylinderGeometry(0.018, 0.018, 0.56, 6), metal, 0, 0.98, 0.36, 0, 0, Math.PI / 2, bike);
  // Brass bell on handlebar!
  m(THREE, new THREE.SphereGeometry(0.026, 8, 6), brass, 0.14, 1.02, 0.36, 0, 0, 0, bike);
  // Front wire basket
  m(THREE, new THREE.BoxGeometry(0.32, 0.20, 0.24), new THREE.MeshStandardMaterial({ color: 0x2c3035, wireframe: true }), 0, 0.86, 0.56, 0, 0, 0, bike);
  // Strapped cream insulated delivery box on rear rack!
  m(THREE, new THREE.BoxGeometry(0.38, 0.34, 0.38), cream, 0, 0.88, -0.54, 0, 0, 0, bike);
  m(THREE, new THREE.BoxGeometry(0.40, 0.04, 0.40), new THREE.MeshStandardMaterial({ color: 0xd9a126, roughness: 0.7 }), 0, 0.88, -0.54, 0, 0, 0, bike);

  // Rider wearing white tee under mustard utility vest, cuffed blue jeans, red sneakers!
  const rider = makeHumanRig(THREE, {
    female: false, scale: 0.98, skin: 0x8e5c40, hair: 0x1a1412, hairStyle: "curly",
    top: 0xf4f5f6, jacketColor: 0xdca524, bottom: 0x274c77, cuffed: true, shoe: 0xd92d20, shoe2: 0xd92d20, noShadow: true,
  });
  rider.root.position.set(0, 0.20, -0.10);
  rider.torsoPivot.rotation.x = 0.28;
  rider.armL.rotation.x = -0.95; rider.armR.rotation.x = -0.95;
  root.add(rider.root);
  addShadow(THREE, root, 0.72, 1.65, 0.68);
  return {
    root, body: root, torsoPivot: rider.torsoPivot, headPivot: rider.headPivot,
    armL: rider.armL, armR: rider.armR, legL: rider.legL, legR: rider.legR,
    wheels, height: 1.85, radius: 0.55, label: "Delivery Cyclist", isFeatured: true,
  };
}

// ---------------- CROWD ARCHETYPE BUILDER ----------------
export function buildCrowdPerson(THREE, arch, pal, idx) {
  const pick = (arr) => arr[idx % arr.length];
  if (arch === "student") {
    const f = idx % 2 === 0;
    return makeHumanRig(THREE, {
      female: f, scale: 0.92 + (idx % 5) * 0.025, skin: pick(pal.skin), hair: pick(pal.hair),
      hairStyle: f ? "shoulder" : (idx % 3 === 0 ? "curly" : "short"),
      top: pick(pal.studentTop), bottom: pick(pal.studentBottom),
      backpack: pick(pal.bags), shoe: idx % 2 ? 0xe5e7eb : 0x272a30,
    });
  }
  if (arch === "itPro") {
    const f = idx % 3 === 0;
    return makeHumanRig(THREE, {
      female: f, scale: 0.97 + (idx % 4) * 0.025, skin: pick(pal.skin), hair: pick(pal.hair),
      hairStyle: f ? "shoulder" : "short", top: pick(pal.itTop), bottom: pick(pal.itBottom),
      longSleeves: true, lanyard: true, headphones: idx % 4 === 0, laptopBag: idx % 2 === 0 ? pick(pal.bags) : null,
      shoe: 0x1e1a18,
    });
  }
  if (arch === "senior") {
    const f = idx % 2 === 0;
    return makeHumanRig(THREE, {
      female: f, scale: 0.89 + (idx % 4) * 0.02, skin: pick(pal.skin), hair: pick(pal.seniorHair),
      hairStyle: f ? "wavy_long" : "short", top: pick(pal.seniorCloth), bottom: 0xe6dfd2,
      saree: f, walkingStick: idx % 2 === 1, shoe: 0x4b3b2c,
    });
  }
  // Everyday adult local
  const f = idx % 2 === 0;
  return makeHumanRig(THREE, {
    female: f, scale: 0.94 + (idx % 5) * 0.028, skin: pick(pal.skin), hair: pick(pal.hair),
    hairStyle: f ? "wavy_long" : "short", top: f ? pick(pal.saree) : pick(pal.adultTop),
    bottom: pick(pal.adultBottom), saree: f && idx % 4 === 0, salwar: f && idx % 4 === 2,
    toteBag: idx % 3 === 0 ? pick(pal.bags) : null, shoe: 0x322820,
  });
}

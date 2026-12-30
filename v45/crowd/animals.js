// Animated low-poly Pune street animals:
//   - Street Dogs (Indie): tan, brown, black, spotted; trot + wagging tail + sit/rest
//   - Cats: calico, ginger, black, white; sleek wall-slinking & darting
//   - Stray Cows (Zebu): shoulder hump, curved horns, dewlap, slow amble + head-bob
// Forward axis: +Z (matches characters & Math.atan2(dx, dz)). Ground at y = 0.

import { getCrowdTextures } from "./textures.js?v=45.19";

function addShadow(THREE, root, sx, sz, opacity = 0.65) {
  const tex = getCrowdTextures(THREE);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: tex.shadowTex, transparent: true, depthWrite: false, opacity }),
  );
  m.position.y = 0.02;
  root.add(m);
}

function makePart(THREE, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, par = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  if (par) par.add(m);
  return m;
}

// ---------------- INDIAN STREET DOG (Indie) ----------------
export function buildDog(THREE, palette) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const coatTex = palette.label === "spotted" ? getCrowdTextures(THREE).spotCoatTex : null;
  const furMat = new THREE.MeshStandardMaterial({
    color: palette.label === "spotted" ? 0xffffff : palette.base,
    map: coatTex, roughness: 0.90, metalness: 0.0,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.spot, roughness: 0.92 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.55 });

  // Torso (rounded barrel + tapered chest/rump)
  makePart(THREE, new THREE.CylinderGeometry(0.115, 0.10, 0.52, 10).rotateX(Math.PI / 2), furMat, 0, 0.36, 0, 0, 0, 0, body);
  makePart(THREE, new THREE.SphereGeometry(0.118, 10, 8), furMat, 0, 0.37, 0.24, 0, 0, 0, body);
  makePart(THREE, new THREE.SphereGeometry(0.102, 10, 8), furMat, 0, 0.35, -0.25, 0, 0, 0, body);

  // Neck + head + snout + floppy ears + nose
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.44, 0.28);
  body.add(headPivot);
  makePart(THREE, new THREE.CylinderGeometry(0.068, 0.082, 0.18, 8), furMat, 0, 0.06, 0.06, 0.55, 0, 0, headPivot);
  makePart(THREE, new THREE.SphereGeometry(0.088, 10, 8), furMat, 0, 0.14, 0.14, 0, 0, 0, headPivot);
  makePart(THREE, new THREE.CylinderGeometry(0.032, 0.048, 0.12, 8).rotateX(Math.PI / 2), accentMat, 0, 0.11, 0.24, 0, 0, 0, headPivot);
  makePart(THREE, new THREE.SphereGeometry(0.022, 6, 6), darkMat, 0, 0.115, 0.30, 0, 0, 0, headPivot);
  for (const s of [-1, 1]) {
    makePart(THREE, new THREE.BoxGeometry(0.025, 0.095, 0.055), accentMat, s * 0.075, 0.16, 0.11, -0.25, 0, s * -0.35, headPivot);
  }

  // Curled wagging Indie tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.41, -0.32);
  body.add(tailPivot);
  makePart(THREE, new THREE.CylinderGeometry(0.016, 0.028, 0.28, 6), accentMat, 0, 0.11, -0.07, -0.58, 0, 0, tailPivot);

  // 4 articulated legs
  const legs = [];
  for (const [lx, lz] of [[-0.075, 0.21], [0.075, 0.21], [-0.075, -0.20], [0.075, -0.20]]) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.31, lz);
    body.add(lp);
    makePart(THREE, new THREE.CylinderGeometry(0.028, 0.022, 0.29, 7), furMat, 0, -0.145, 0, 0, 0, 0, lp);
    makePart(THREE, new THREE.SphereGeometry(0.026, 6, 6), darkMat, 0, -0.295, 0.012, 0, 0, 0, lp);
    legs.push(lp);
  }

  addShadow(THREE, root, 0.46, 0.88, 0.62);
  return { root, body, headPivot, tailPivot, legs, kind: "dog", radius: 0.40, height: 0.62 };
}

// ---------------- STREET CAT ----------------
export function buildCat(THREE, palette) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const furMat = new THREE.MeshStandardMaterial({ color: palette.base, roughness: 0.88 });
  const patchMat = new THREE.MeshStandardMaterial({ color: palette.spot, roughness: 0.90 });
  const patch2Mat = new THREE.MeshStandardMaterial({ color: palette.spot2 ?? palette.spot, roughness: 0.90 });

  makePart(THREE, new THREE.CylinderGeometry(0.068, 0.065, 0.32, 9).rotateX(Math.PI / 2), furMat, 0, 0.20, 0, 0, 0, 0, body);
  makePart(THREE, new THREE.SphereGeometry(0.070, 8, 8), palette.label === "calico" ? patchMat : furMat, 0, 0.20, 0.14, 0, 0, 0, body);
  makePart(THREE, new THREE.SphereGeometry(0.068, 8, 8), palette.label === "calico" ? patch2Mat : furMat, 0, 0.20, -0.14, 0, 0, 0, body);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.26, 0.19);
  body.add(headPivot);
  makePart(THREE, new THREE.SphereGeometry(0.062, 9, 8), furMat, 0, 0.02, 0.04, 0, 0, 0, headPivot);
  for (const s of [-1, 1]) {
    makePart(THREE, new THREE.CylinderGeometry(0.004, 0.024, 0.048, 5), s > 0 ? patchMat : patch2Mat, s * 0.036, 0.075, 0.035, 0.1, 0, s * -0.22, headPivot);
  }

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.23, -0.19);
  body.add(tailPivot);
  makePart(THREE, new THREE.CylinderGeometry(0.011, 0.016, 0.25, 6), patchMat, 0, 0.11, -0.04, -0.35, 0, 0, tailPivot);

  const legs = [];
  for (const [lx, lz] of [[-0.045, 0.12], [0.045, 0.12], [-0.045, -0.12], [0.045, -0.12]]) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.17, lz);
    body.add(lp);
    makePart(THREE, new THREE.CylinderGeometry(0.018, 0.014, 0.165, 6), furMat, 0, -0.082, 0, 0, 0, 0, lp);
    legs.push(lp);
  }

  addShadow(THREE, root, 0.28, 0.54, 0.55);
  return { root, body, headPivot, tailPivot, legs, kind: "cat", radius: 0.24, height: 0.36 };
}

// ---------------- INDIAN STRAY COW (Zebu with hump & curved horns) ----------------
export function buildCow(THREE, palette) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const coatMat = new THREE.MeshStandardMaterial({
    color: palette.base,
    map: getCrowdTextures(THREE).spotCoatTex,
    roughness: 0.88, metalness: 0.0,
  });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x3b352e, roughness: 0.65 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x453b36, roughness: 0.72 });

  // Heavy rounded barrel body + shoulder hump (iconic Indian Zebu cow!)
  makePart(THREE, new THREE.CylinderGeometry(0.36, 0.34, 1.38, 12).rotateX(Math.PI / 2), coatMat, 0, 0.96, 0, 0, 0, 0, body);
  makePart(THREE, new THREE.SphereGeometry(0.36, 12, 10), coatMat, 0, 0.98, 0.64, 0, 0, 0, body);
  makePart(THREE, new THREE.SphereGeometry(0.34, 12, 10), coatMat, 0, 0.95, -0.64, 0, 0, 0, body);
  // Zebu hump & dewlap fold
  makePart(THREE, new THREE.SphereGeometry(0.18, 10, 8), coatMat, 0, 1.30, 0.50, 0, 0, 0, body);
  makePart(THREE, new THREE.CylinderGeometry(0.05, 0.09, 0.36, 8), coatMat, 0, 0.74, 0.86, 0.35, 0, 0, body);

  // Head + muzzle + ears + curved horns
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.08, 0.86);
  body.add(headPivot);
  makePart(THREE, new THREE.CylinderGeometry(0.16, 0.21, 0.36, 10), coatMat, 0, 0.04, 0.14, 1.05, 0, 0, headPivot);
  makePart(THREE, new THREE.BoxGeometry(0.24, 0.24, 0.34), coatMat, 0, 0.06, 0.38, 0.38, 0, 0, headPivot);
  makePart(THREE, new THREE.BoxGeometry(0.17, 0.12, 0.12), noseMat, 0, -0.02, 0.56, 0.38, 0, 0, headPivot);
  for (const s of [-1, 1]) {
    makePart(THREE, new THREE.BoxGeometry(0.14, 0.06, 0.08), coatMat, s * 0.18, 0.10, 0.30, 0, 0, s * -0.32, headPivot);
    makePart(THREE, new THREE.CylinderGeometry(0.012, 0.028, 0.22, 6), hornMat, s * 0.12, 0.24, 0.28, -0.3, 0, s * -0.45, headPivot);
  }

  // Swishing tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.06, -0.92);
  body.add(tailPivot);
  makePart(THREE, new THREE.CylinderGeometry(0.018, 0.026, 0.56, 6), coatMat, 0, -0.26, -0.04, 0.16, 0, 0, tailPivot);
  makePart(THREE, new THREE.SphereGeometry(0.048, 6, 6), hornMat, 0, -0.54, -0.08, 0, 0, 0, tailPivot);

  // 4 sturdy legs
  const legs = [];
  for (const [lx, lz] of [[-0.22, 0.56], [0.22, 0.56], [-0.22, -0.58], [0.22, -0.58]]) {
    const lp = new THREE.Group();
    lp.position.set(lx, 0.72, lz);
    body.add(lp);
    makePart(THREE, new THREE.CylinderGeometry(0.072, 0.052, 0.68, 8), coatMat, 0, -0.34, 0, 0, 0, 0, lp);
    makePart(THREE, new THREE.CylinderGeometry(0.054, 0.058, 0.07, 8), hornMat, 0, -0.685, 0.01, 0, 0, 0, lp);
    legs.push(lp);
  }

  addShadow(THREE, root, 1.15, 2.35, 0.74);
  return { root, body, headPivot, tailPivot, legs, kind: "cow", radius: 0.92, height: 1.52 };
}

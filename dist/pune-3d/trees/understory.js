// Procedural wind-swaying Pune grass tufts & leafy shrubs (riverbanks, garden edges, tree bases).
// Just 2 InstancedMesh draw calls total — zero external assets, alphaTest (no sorting cost).

function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inPoly(x, z, p) {
  if (!p || p.length < 6) return false;
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  }
  return c;
}

function distSegSq(px, pz, ax, az, bx, bz) {
  const lx = bx - ax, lz = bz - az;
  const h = Math.max(0, Math.min(1, ((px - ax) * lx + (pz - az) * lz) / (lx * lx + lz * lz || 1e-9)));
  const dx = px - (ax + lx * h), dz = pz - (az + lz * h);
  return dx * dx + dz * dz;
}

// -------- Procedural Grass / Sedge Tuft Texture --------
let _grassTex = null;
function getGrassTexture(THREE) {
  if (_grassTex) return _grassTex;
  const W = 128, H = 128, rng = rngOf(3109);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, W, H);
  const blades = 26;
  for (let i = 0; i < blades; i++) {
    const bx = 18 + (i / (blades - 1)) * 92 + (rng() - 0.5) * 8;
    const h = 52 + rng() * 68;
    const bend = (rng() - 0.5) * 44;
    const w = 4.5 + rng() * 4.5;
    const g = ctx.createLinearGradient(bx, H, bx + bend, H - h);
    const warm = rng() < 0.25;
    g.addColorStop(0, warm ? "#4a5320" : "#2f4f1c");
    g.addColorStop(0.6, warm ? "#7c8730" : "#517c2a");
    g.addColorStop(1, warm ? "#a99e42" : "#7ca33c");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, H);
    ctx.quadraticCurveTo(bx + bend * 0.35 - w * 0.3, H - h * 0.55, bx + bend, H - h);
    ctx.quadraticCurveTo(bx + bend * 0.35 + w * 0.3, H - h * 0.55, bx + w * 0.5, H);
    ctx.closePath(); ctx.fill();
  }
  _grassTex = new THREE.CanvasTexture(cv);
  _grassTex.colorSpace = THREE.SRGBColorSpace;
  return _grassTex;
}

// -------- Procedural Leafy Shrub Texture (subtle tropical flowers) --------
let _shrubTex = null;
function getShrubTexture(THREE) {
  if (_shrubTex) return _shrubTex;
  const S = 256, rng = rngOf(6217);
  const cv = document.createElement("canvas"); cv.width = S; cv.height = S;
  const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, S, S);
  for (let i = 0; i < 68; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 102;
    const cx = 128 + Math.cos(a) * r * 1.05;
    const cy = 172 + Math.sin(a) * r * 0.72;
    if (cy > 252) continue;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rng() * Math.PI * 2);
    const len = 24 + rng() * 18, wid = 10 + rng() * 8;
    const g = ctx.createLinearGradient(0, -len / 2, 0, len / 2);
    g.addColorStop(0, rng() < 0.45 ? "#4f842c" : "#3a6e24");
    g.addColorStop(1, rng() < 0.45 ? "#2d571e" : "#25491a");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, wid, len * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Subtle occasional blossom specks (marigold / pink bougainvillea / jasmine vibe)
  const flowers = ["#e87b2a", "#d94f6e", "#f4d06f", "#f2ece2"];
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2, r = 20 + rng() * 78;
    ctx.fillStyle = flowers[i % flowers.length];
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * r, 152 + Math.sin(a) * r * 0.62, 4.5 + rng() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  _shrubTex = new THREE.CanvasTexture(cv);
  _shrubTex.colorSpace = THREE.SRGBColorSpace;
  return _shrubTex;
}

// Triple-crossed curved cards anchored cleanly at y = 0
function makeCrossedGeometry(THREE, w, h, planes = 3) {
  const pos = [], uv = [], nrm = [], idx = [];
  for (let p = 0; p < planes; p++) {
    const ang = (p / planes) * Math.PI;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const off = pos.length / 3;
    const pts = [
      [-w * 0.5, 0], [w * 0.5, 0],
      [-w * 0.5, h], [w * 0.5, h],
    ];
    const uvs = [[0, 0], [1, 0], [0, 1], [1, 1]];
    for (let i = 0; i < 4; i++) {
      const lx = pts[i][0], ly = pts[i][1];
      pos.push(lx * ca, ly, lx * sa);
      uv.push(uvs[i][0], uvs[i][1]);
      nrm.push(0, 0.85, 0.52);
    }
    idx.push(off, off + 1, off + 2, off + 1, off + 3, off + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

function makeSwayMaterial(THREE, map, wind, strength, key) {
  const mat = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uWindTime;\nuniform vec2 uWindDir;\nuniform float uWindStrength;\nuniform float uWindGust;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 _uw = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
  vec3 _uw = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
  float _uh = clamp(transformed.y, 0.0, 1.5);
  float _ph = _uw.x * 0.41 + _uw.z * 0.37;
  float _gust = pow(0.5 + 0.5 * sin(uWindTime * 0.52 - dot(_uw.xz, normalize(uWindDir)) * 0.024), 2.2);
  float _sw = sin(uWindTime * 2.1 + _ph) * (0.28 + 0.72 * _gust) * (uWindStrength + uWindGust * 0.4) * ${strength.toFixed(3)} * _uh * _uh;
  transformed.x += uWindDir.x * _sw;
  transformed.z += uWindDir.y * _sw;`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

export function createUnderstory(THREE, scene, wind, mapData, treePlacements, stairSegs = [], lowQ = false) {
  const rng = rngOf(8821);
  const blds = (mapData?.buildings || []).map((p) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]);
    }
    return { x0, x1, z0, z1, p };
  });
  const waters = mapData?.water || [];
  const roads = mapData?.roads || [];
  const greens = mapData?.green || [];

  const inAnyBld = (x, z) => blds.some((b) => x >= b.x0 - 0.6 && x <= b.x1 + 0.6 && z >= b.z0 - 0.6 && z <= b.z1 + 0.6 && inPoly(x, z, b.p));
  const inAnyWater = (x, z) => waters.some((w) => inPoly(x, z, w));
  const onAnyRoad = (x, z) => {
    for (let i = 0; i < roads.length; i++) {
      const [ax, az, bx, bz, w] = roads[i];
      const pad = (w || 4) * 0.5 + 0.85;
      if (x < Math.min(ax, bx) - pad || x > Math.max(ax, bx) + pad || z < Math.min(az, bz) - pad || z > Math.max(az, bz) + pad) continue;
      if (distSegSq(x, z, ax, az, bx, bz) < pad * pad) return true;
    }
    return false;
  };
  const onStairs = (x, z) => stairSegs.some(([ax, az, bx, bz]) => distSegSq(x, z, ax, az, bx, bz) < 16);
  const valid = (x, z) => !inAnyBld(x, z) && !inAnyWater(x, z) && !onAnyRoad(x, z) && !onStairs(x, z);

  // Terrain height helper if available
  const ter = mapData?.terrain;
  const groundY = (x, z) => {
    if (!ter) return 0;
    const fx = (x - ter.x0) / ter.cell, fz = (z - ter.z0) / ter.cell;
    if (fx < 0 || fz < 0 || fx >= ter.nx - 1 || fz >= ter.nz - 1) return 0;
    const ix = Math.floor(fx), iz = Math.floor(fz), ax = fx - ix, az = fz - iz, h = ter.h, nx = ter.nx;
    return (h[iz * nx + ix] * (1 - ax) + h[iz * nx + ix + 1] * ax) * (1 - az)
      + (h[(iz + 1) * nx + ix] * (1 - ax) + h[(iz + 1) * nx + ix + 1] * ax) * az;
  };

  const grass = [], shrubs = [];
  const maxGrass = lowQ ? 260 : 620;
  const maxShrub = lowQ ? 110 : 280;

  // 1. Riverbanks: natural grass/reed belts + occasional bushes hugging the dry edge of water polygons
  for (const w of waters) {
    if (w.length < 6) continue;
    for (let i = 0; i < w.length; i += 2) {
      if (grass.length >= maxGrass * 0.55) break;
      const j = (i + 2) % w.length;
      const ax = w[i], az = w[i + 1], bx = w[j], bz = w[j + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 3) continue;
      // Outward normal (try both sides, keep the dry bank side)
      const nx = -(bz - az) / len, nz = (bx - ax) / len;
      const steps = Math.max(1, Math.min(10, Math.floor(len / 8)));
      for (let s = 0; s < steps; s++) {
        const f = (s + rng()) / steps;
        const px = ax + (bx - ax) * f, pz = az + (bz - az) * f;
        for (const side of [1, -1]) {
          const dist = 1.6 + rng() * 3.8;
          const x = px + nx * side * dist, z = pz + nz * side * dist;
          if (!valid(x, z)) continue;
          const y = groundY(x, z);
          if (y < -2 || y > 18) continue;
          grass.push({ x, y, z, sx: 0.9 + rng() * 0.75, sy: 0.65 + rng() * 0.85, rot: rng() * Math.PI * 2 });
          if (rng() < 0.28 && shrubs.length < maxShrub * 0.45) {
            shrubs.push({ x: x + (rng() - 0.5) * 1.6, y, z: z + (rng() - 0.5) * 1.6, sx: 0.85 + rng() * 0.7, sy: 0.72 + rng() * 0.65, rot: rng() * Math.PI * 2 });
          }
          break;
        }
      }
    }
  }

  // 2. Garden / green lawn borders
  for (const gp of greens) {
    if (gp.length < 6) continue;
    for (let i = 0; i < gp.length; i += 2) {
      if (shrubs.length >= maxShrub * 0.75 && grass.length >= maxGrass * 0.8) break;
      const j = (i + 2) % gp.length;
      const ax = gp[i], az = gp[i + 1], bx = gp[j], bz = gp[j + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 6) continue;
      const mx = (ax + bx) * 0.5 + (rng() - 0.5) * 4, mz = (az + bz) * 0.5 + (rng() - 0.5) * 4;
      if (!valid(mx, mz)) continue;
      const y = groundY(mx, mz);
      if (y > 18) continue;
      if (grass.length < maxGrass * 0.8) grass.push({ x: mx, y, z: mz, sx: 0.85 + rng() * 0.65, sy: 0.5 + rng() * 0.45, rot: rng() * Math.PI * 2 });
      if (rng() < 0.42 && shrubs.length < maxShrub * 0.75) {
        shrubs.push({ x: mx + (rng() - 0.5) * 2.2, y, z: mz + (rng() - 0.5) * 2.2, sx: 0.8 + rng() * 0.65, sy: 0.65 + rng() * 0.55, rot: rng() * Math.PI * 2 });
      }
    }
  }

  // 3. Organic clumps around tree roots (grass tufts & occasional small flowering shrubs)
  for (let i = 0; i < treePlacements.length; i++) {
    if (grass.length >= maxGrass && shrubs.length >= maxShrub) break;
    const t = treePlacements[i];
    if (t.y > 18 || rng() > 0.45) continue;
    const tufts = rng() < 0.5 ? 1 : 2;
    for (let k = 0; k < tufts && grass.length < maxGrass; k++) {
      const a = rng() * Math.PI * 2, r = 1.0 + rng() * 1.9;
      const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
      if (!valid(x, z)) continue;
      grass.push({ x, y: t.y || groundY(x, z), z, sx: 0.75 + rng() * 0.55, sy: 0.45 + rng() * 0.38, rot: rng() * Math.PI * 2 });
    }
    if (rng() < 0.22 && shrubs.length < maxShrub) {
      const a = rng() * Math.PI * 2, r = 1.8 + rng() * 1.5;
      const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
      if (valid(x, z)) shrubs.push({ x, y: t.y || groundY(x, z), z, sx: 0.68 + rng() * 0.55, sy: 0.58 + rng() * 0.45, rot: rng() * Math.PI * 2 });
    }
  }

  const group = new THREE.Group();
  group.name = "wada-understory";
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const grassTints = [0xffffff, 0xeaf2d5, 0xf2eed2, 0xd8e8c6];
  const shrubTints = [0xffffff, 0xf0f4e2, 0xe4eed4, 0xf8f1dc];

  if (grass.length) {
    const gMesh = new THREE.InstancedMesh(
      makeCrossedGeometry(THREE, 1.35, 0.92, 3),
      makeSwayMaterial(THREE, getGrassTexture(THREE), wind, 0.14, "wada-grass"),
      grass.length,
    );
    gMesh.receiveShadow = true; gMesh.castShadow = false;
    grass.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.04, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.sx, p.sy, p.sx);
      dummy.updateMatrix();
      gMesh.setMatrixAt(i, dummy.matrix);
      gMesh.setColorAt(i, col.setHex(grassTints[i % grassTints.length]));
    });
    gMesh.instanceMatrix.needsUpdate = true;
    if (gMesh.instanceColor) gMesh.instanceColor.needsUpdate = true;
    group.add(gMesh);
  }

  if (shrubs.length) {
    const sMesh = new THREE.InstancedMesh(
      makeCrossedGeometry(THREE, 1.75, 1.18, 3),
      makeSwayMaterial(THREE, getShrubTexture(THREE), wind, 0.06, "wada-shrub"),
      shrubs.length,
    );
    sMesh.receiveShadow = true; sMesh.castShadow = false;
    shrubs.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.06, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.sx, p.sy, p.sx);
      dummy.updateMatrix();
      sMesh.setMatrixAt(i, dummy.matrix);
      sMesh.setColorAt(i, col.setHex(shrubTints[i % shrubTints.length]));
    });
    sMesh.instanceMatrix.needsUpdate = true;
    if (sMesh.instanceColor) sMesh.instanceColor.needsUpdate = true;
    group.add(sMesh);
  }

  scene.add(group);
  console.info(`understory: ${grass.length} grass tufts, ${shrubs.length} shrubs`);
  return { group, grassCount: grass.length, shrubCount: shrubs.length };
}

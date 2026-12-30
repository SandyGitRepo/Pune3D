// 3-Tier LOD Instanced Forest Manager for Pune 3D (Three.js r160).
//   0 - 40 m  : Full connected species tree with all wind levels & synced shadows
//  40 - 150 m : Simplified mid-LOD (fewer branches, larger cards, gentle sway)
//   > 150 m   : Cross-billboard impostor silhouette (ultra-cheap gentle sway)
// Reuses viewer.js's bundled Three.js r160 when embedded — zero extra download!

import { createWindController } from "./wind.js?v=45.12";
import { buildTreeBySpecies } from "./species.js?v=45.12";
import { createFallingLeaves } from "./falling_leaves.js?v=45.12";

// Soft cross-billboard impostor silhouette texture per species
const _impTex = new Map();
function getImpostorTexture(THREE, speciesKey) {
  if (_impTex.has(speciesKey)) return _impTex.get(speciesKey);
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 128;
  const ctx = cv.getContext("2d"); ctx.clearRect(0, 0, 128, 128);
  const col = {
    neem:     ["#3a6125", "#5a8632"],
    peepal:   ["#3e6c28", "#6f9f35"],
    banyan:   ["#294d20", "#427029"],
    raintree: ["#2e5624", "#4f7c2d"],
    gulmohar: ["#3b6826", "#e64a22"],
    palm:     ["#416826", "#5d8432"],
  }[speciesKey] || ["#365c24", "#558230"];

  // Trunk
  ctx.fillStyle = speciesKey === "peepal" ? "#776e60" : "#55473a";
  ctx.fillRect(speciesKey === "banyan" ? 54 : 60, speciesKey === "palm" ? 34 : 64, speciesKey === "banyan" ? 20 : 8, speciesKey === "palm" ? 94 : 64);

  if (speciesKey === "palm") {
    ctx.strokeStyle = col[0]; ctx.lineWidth = 5; ctx.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI + (i / 8) * Math.PI;
      ctx.beginPath(); ctx.moveTo(64, 34); ctx.quadraticCurveTo(64 + Math.cos(a) * 34, 14, 64 + Math.cos(a) * 52, 46 + (i % 2) * 14); ctx.stroke();
    }
  } else {
    const blobs = speciesKey === "banyan" || speciesKey === "raintree"
      ? [[64, 52, 34], [38, 60, 24], [90, 60, 24], [48, 38, 22], [80, 38, 22]]
      : [[64, 48, 28], [44, 56, 21], [84, 56, 21], [64, 30, 20]];
    for (const [bx, by, r] of blobs) {
      const g = ctx.createRadialGradient(bx - 5, by - 6, 4, bx, by, r);
      g.addColorStop(0, col[1]); g.addColorStop(1, col[0]);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    }
    if (speciesKey === "gulmohar") {
      ctx.fillStyle = "#ec4820";
      for (const [fx, fy, fr] of [[48, 42, 8], [76, 38, 9], [64, 28, 7], [88, 52, 6]]) {
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  _impTex.set(speciesKey, tx); return tx;
}

function makeImpostorGeometry(THREE, height = 11, width = 9.5) {
  const g1 = new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
  const g2 = new THREE.PlaneGeometry(width, height).rotateY(Math.PI / 2).translate(0, height / 2, 0);
  const pos = new Float32Array(g1.attributes.position.array.length + g2.attributes.position.array.length);
  pos.set(g1.attributes.position.array, 0); pos.set(g2.attributes.position.array, g1.attributes.position.array.length);
  const uv = new Float32Array(g1.attributes.uv.array.length + g2.attributes.uv.array.length);
  uv.set(g1.attributes.uv.array, 0); uv.set(g2.attributes.uv.array, g1.attributes.uv.array.length);
  const nrm = new Float32Array(pos.length);
  for (let i = 0; i < nrm.length; i += 3) { nrm[i] = 0; nrm[i + 1] = 0.85; nrm[i + 2] = 0.5; }
  const idx1 = Array.from(g1.index.array);
  const off = g1.attributes.position.count;
  const idx2 = Array.from(g2.index.array, (v) => v + off);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setIndex([...idx1, ...idx2]);
  return g;
}

function makeImpostorMaterial(THREE, wind, speciesKey) {
  const mat = new THREE.MeshStandardMaterial({
    map: getImpostorTexture(THREE, speciesKey),
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uWindTime;\nuniform vec2 uWindDir;\nuniform float uWindStrength;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 _wo = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
  vec3 _wo = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
  float _h = clamp(transformed.y / 11.0, 0.0, 1.0);
  float _sw = sin(uWindTime * 0.7 + _wo.x * 0.25 + _wo.z * 0.19) * 0.18 * uWindStrength * _h * _h;
  transformed.x += uWindDir.x * _sw;
  transformed.z += uWindDir.y * _sw;`);
  };
  mat.customProgramCacheKey = () => `wada-imp-${speciesKey}`;
  return mat;
}

// Create an instanced forest from placements: [{ x, y, z, species, scale, rot, tint }]
export function createCityForest(THREE, scene, placements, options = {}) {
  const wind = options.wind || createWindController(THREE);
  const lowQ = !!options.lowQuality;
  const nearDist = lowQ ? 35 : 85;
  const midDist = lowQ ? 110 : 230;

  // Build reusable species prototypes (high & mid LOD)
  const speciesSet = [...new Set(placements.map((p) => p.species))];
  const buckets = new Map();
  const group = new THREE.Group();
  group.name = "wada-real-trees";
  scene.add(group);

  const leafSources = [];
  let neemSingleTex = null;

  for (const sp of speciesSet) {
    const items = placements.filter((p) => p.species === sp);
    const highProto = buildTreeBySpecies(THREE, wind, sp, 0, "high");
    const midProto = buildTreeBySpecies(THREE, wind, sp, 1, "mid");
    if (sp === "neem" || !neemSingleTex) neemSingleTex = highProto.singleLeafTex;

    const highWoodGeo = highProto.group.children[0].geometry;
    const highLeafGeo = highProto.group.children[1].geometry;
    const highWoodMat = highProto.group.children[0].material;
    const highLeafMat = highProto.group.children[1].material;
    const highWoodDepth = highProto.group.children[0].customDepthMaterial;
    const highLeafDepth = highProto.group.children[1].customDepthMaterial;

    const midWoodGeo = midProto.group.children[0].geometry;
    const midLeafGeo = midProto.group.children[1].geometry;
    const impGeo = makeImpostorGeometry(THREE, sp === "palm" ? 13 : 11.5, sp === "banyan" || sp === "raintree" ? 13.5 : 10.0);
    const impMat = makeImpostorMaterial(THREE, wind, sp);

    const maxN = items.length;
    const mkInst = (geo, mat, depth, cast) => {
      const m = new THREE.InstancedMesh(geo, mat, maxN);
      m.frustumCulled = false;
      m.castShadow = cast && !lowQ;
      m.receiveShadow = true;
      m.count = 0;
      if (depth) m.customDepthMaterial = depth;
      group.add(m);
      return m;
    };

    const bucket = {
      species: sp,
      items,
      hiW: mkInst(highWoodGeo, highWoodMat, highWoodDepth, true),
      hiL: mkInst(highLeafGeo, highLeafMat, highLeafDepth, true),
      mdW: mkInst(midWoodGeo, highWoodMat, null, false),
      mdL: mkInst(midLeafGeo, highLeafMat, null, false),
      im:  mkInst(impGeo, impMat, null, false),
    };

    // Collect a subset of real canopy anchor spots for falling leaves
    for (let i = 0; i < Math.min(items.length, 40); i++) {
      const it = items[i];
      leafSources.push(new THREE.Vector3(it.x, (it.y || 0) + 6.5 * (it.scale || 1), it.z));
    }
    buckets.set(sp, bucket);
  }

  const falling = leafSources.length && neemSingleTex
    ? createFallingLeaves(THREE, wind, leafSources, neemSingleTex, lowQ ? 32 : 90)
    : null;
  if (falling) group.add(falling.mesh);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let lodTimer = 0;

  function refreshLOD(camPos) {
    const n2 = nearDist * nearDist, m2 = midDist * midDist;
    for (const b of buckets.values()) {
      let hc = 0, mc = 0, ic = 0;
      for (const it of b.items) {
        const dx = it.x - camPos.x, dz = it.z - camPos.z;
        const d2 = dx * dx + dz * dz;
        dummy.position.set(it.x, it.y || 0, it.z);
        dummy.rotation.set(it.leanX || 0, it.rot || 0, it.leanZ || 0);
        const s = it.scale || 1;
        dummy.scale.set(s * (it.sx || 1), s * (it.sy || 1), s * (it.sx || 1));
        dummy.updateMatrix();
        if (it.tint) col.setHex(it.tint); else col.setHex(0xffffff);

        if (d2 <= n2) {
          b.hiW.setMatrixAt(hc, dummy.matrix); b.hiL.setMatrixAt(hc, dummy.matrix);
          b.hiL.setColorAt(hc, col); hc++;
        } else if (d2 <= m2) {
          b.mdW.setMatrixAt(mc, dummy.matrix); b.mdL.setMatrixAt(mc, dummy.matrix);
          b.mdL.setColorAt(mc, col); mc++;
        } else {
          b.im.setMatrixAt(ic, dummy.matrix);
          b.im.setColorAt(ic, col); ic++;
        }
      }
      b.hiW.count = b.hiL.count = hc;
      b.mdW.count = b.mdL.count = mc;
      b.im.count = ic;
      for (const m of [b.hiW, b.hiL, b.mdW, b.mdL, b.im]) m.instanceMatrix.needsUpdate = true;
      for (const m of [b.hiL, b.mdL, b.im]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  return {
    group,
    wind,
    count: placements.length,
    update(dt, camPos, sunDir, sunColor) {
      wind.update(dt);
      if (sunDir) wind.uniforms.uSunDir.value.copy(sunDir);
      if (sunColor) wind.uniforms.uSunColor.value.copy(sunColor);
      if (falling) falling.update(dt);
      lodTimer -= dt;
      if (lodTimer <= 0) { lodTimer = 0.25; refreshLOD(camPos); }
    },
    forceLOD: refreshLOD,
  };
}

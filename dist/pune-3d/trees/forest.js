// 3-Tier LOD Instanced Forest Manager for Pune 3D (Three.js r160).
//   0 - 40 m  : Full connected species tree with all wind levels & synced shadows
//  40 - 150 m : Simplified mid-LOD (fewer branches, larger cards, gentle sway)
//   > 150 m   : Cross-billboard impostor silhouette (ultra-cheap gentle sway)
// Reuses viewer.js's bundled Three.js r160 when embedded — zero extra download!

import { createWindController, TREE_LIGHT_GLSL } from "./wind.js?v=51.1";
import { buildTreeBySpecies } from "./species.js?v=51.1";
import { loadTreeGenSpecies } from "./treegen.js?v=51.1";
import { createFallingLeaves } from "./falling_leaves.js?v=47.2";

// v2 far-tree impostors, baked from the real tree: every leaf quad of the mid-detail tree is
// drawn into a canvas with its own leaf texture and lit by its crown normal. The atlas holds a
// side view (left half) and a top view (right half), so far trees match the near trees from
// the street and from the air. No renderer or download needed.
const IMP_W = 256;
function makeShadedVariants(img, levels) {
  const w = img.width, h = img.height;
  const src = document.createElement("canvas"); src.width = w; src.height = h;
  const sctx = src.getContext("2d"); sctx.drawImage(img, 0, 0);
  const base = sctx.getImageData(0, 0, w, h);
  return levels.map((lv) => {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    const d = new ImageData(new Uint8ClampedArray(base.data), w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = Math.min(255, d.data[i] * lv);
      d.data[i + 1] = Math.min(255, d.data[i + 1] * lv * 1.02);
      d.data[i + 2] = Math.min(255, d.data[i + 2] * lv * 0.96);
    }
    ctx.putImageData(d, 0, 0);
    return cv;
  });
}

function bakeImpostor(THREE, proto) {
  const woodGeo = proto.group.children[0].geometry;
  const leafGeo = proto.group.children[1].geometry;
  const leafImg = proto.group.children[1].material.map?.image;
  const barkImg = proto.group.children[0].material.map?.image;
  let hw = 1, h = 1;
  for (const g of [woodGeo, leafGeo]) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      hw = Math.max(hw, Math.abs(p.getX(i)), Math.abs(p.getZ(i)));
      h = Math.max(h, p.getY(i));
    }
  }
  hw *= 1.04; h *= 1.03;
  const cv = document.createElement("canvas"); cv.width = IMP_W * 2; cv.height = IMP_W;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, cv.width, cv.height);
  const L = new THREE.Vector3(0.42, 0.82, 0.38).normalize();
  const LEVELS = [0.42, 0.56, 0.7, 0.84, 1.0, 1.15];
  const variants = leafImg ? makeShadedVariants(leafImg, LEVELS) : null;
  const barkCol = barkImg ? (() => {
    const c = document.createElement("canvas"); c.width = c.height = 1;
    const x = c.getContext("2d"); x.drawImage(barkImg, 0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
  })() : [92, 78, 64];

  // view 0 = side (x right, y up, looking down -z), view 1 = top (x right, -z up, looking down -y)
  const proj = (view, x, y, z) => view === 0
    ? [((x + hw) / (2 * hw)) * IMP_W, (1 - y / h) * IMP_W]
    : [IMP_W + ((x + hw) / (2 * hw)) * IMP_W, ((z + hw) / (2 * hw)) * IMP_W];
  const depth = (view, x, y, z) => (view === 0 ? z : y);

  for (let view = 0; view < 2; view++) {
    ctx.save();
    ctx.beginPath(); ctx.rect(view * IMP_W, 0, IMP_W, IMP_W); ctx.clip();
    const items = [];
    // Wood triangles, flat-shaded
    {
      const p = woodGeo.attributes.position, n = woodGeo.attributes.normal, ix = woodGeo.index.array;
      for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t], b = ix[t + 1], c = ix[t + 2];
        const dz = (depth(view, p.getX(a), p.getY(a), p.getZ(a)) + depth(view, p.getX(b), p.getY(b), p.getZ(b)) + depth(view, p.getX(c), p.getY(c), p.getZ(c))) / 3;
        const lit = 0.45 + 0.55 * Math.max(0, n.getX(a) * L.x + n.getY(a) * L.y + n.getZ(a) * L.z);
        items.push({ dz, wood: true, a, b, c, lit });
      }
    }
    // Leaf quads (two triangles a,b,c / b,d,c)
    if (variants) {
      const p = leafGeo.attributes.position, n = leafGeo.attributes.normal, uv = leafGeo.attributes.uv, col = leafGeo.attributes.color;
      const ix = leafGeo.index.array;
      for (let t = 0; t + 5 < ix.length; t += 6) {
        const vs = [...new Set([ix[t], ix[t + 1], ix[t + 2], ix[t + 3], ix[t + 4], ix[t + 5]])];
        if (vs.length !== 4) continue;
        let dz = 0, nl = 0, ao = 0;
        for (const v of vs) {
          dz += depth(view, p.getX(v), p.getY(v), p.getZ(v));
          nl += n.getX(v) * L.x + n.getY(v) * L.y + n.getZ(v) * L.z;
          ao += col ? (col.getX(v) + col.getY(v) + col.getZ(v)) / 3 : 1;
        }
        dz /= 4; nl /= 4; ao /= 4;
        const lit = (0.5 + 0.5 * Math.max(-0.2, nl)) * (0.55 + 0.45 * ao) * 1.6;
        items.push({ dz, wood: false, vs, lit });
      }
    }
    items.sort((q, r) => q.dz - r.dz);
    const p = woodGeo.attributes.position;
    const lp = leafGeo.attributes.position, luv = leafGeo.attributes.uv;
    for (const it of items) {
      if (it.wood) {
        const A = proj(view, p.getX(it.a), p.getY(it.a), p.getZ(it.a));
        const B = proj(view, p.getX(it.b), p.getY(it.b), p.getZ(it.b));
        const C = proj(view, p.getX(it.c), p.getY(it.c), p.getZ(it.c));
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = `rgb(${Math.round(barkCol[0] * it.lit)},${Math.round(barkCol[1] * it.lit)},${Math.round(barkCol[2] * it.lit)})`;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.closePath(); ctx.fill();
        continue;
      }
      // Corners by uv: TL = (umin, vmax), TR = (umax, vmax), BL = (umin, vmin)
      let umin = 9, umax = -9, vmin = 9, vmax = -9;
      for (const v of it.vs) { const u = luv.getX(v), w = luv.getY(v); umin = Math.min(umin, u); umax = Math.max(umax, u); vmin = Math.min(vmin, w); vmax = Math.max(vmax, w); }
      const find = (u, w) => it.vs.reduce((best, v) => {
        const d = Math.abs(luv.getX(v) - u) + Math.abs(luv.getY(v) - w);
        return d < best[0] ? [d, v] : best;
      }, [9, it.vs[0]])[1];
      const tl = find(umin, vmax), tr = find(umax, vmax), bl = find(umin, vmin);
      const TL = proj(view, lp.getX(tl), lp.getY(tl), lp.getZ(tl));
      const TR = proj(view, lp.getX(tr), lp.getY(tr), lp.getZ(tr));
      const BL = proj(view, lp.getX(bl), lp.getY(bl), lp.getZ(bl));
      const img = variants[Math.max(0, Math.min(LEVELS.length - 1, Math.round((it.lit - 0.42) / 0.146)))];
      const sx = umin * img.width, sy = (1 - vmax) * img.height;
      const sw = Math.max(1, (umax - umin) * img.width), sh = Math.max(1, (vmax - vmin) * img.height);
      ctx.setTransform(TR[0] - TL[0], TR[1] - TL[1], BL[0] - TL[0], BL[1] - TL[1], TL[0], TL[1]);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 1, 1);
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, hw, h };
}

function makeImpostorGeometry(THREE, hw, h) {
  // Two crossed upright cards (side view) + one flat card through the crown (top view)
  const P = [], N = [], U = [], I = [];
  const quad = (pts, uvs) => {
    const o = P.length / 3;
    for (let i = 0; i < 4; i++) { P.push(...pts[i]); N.push(0, 1, 0); U.push(...uvs[i]); }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const sideUV = [[0, 0], [0.5, 0], [0.5, 1], [0, 1]];
  quad([[-hw, 0, 0], [hw, 0, 0], [hw, h, 0], [-hw, h, 0]], sideUV);
  quad([[0, 0, hw], [0, 0, -hw], [0, h, -hw], [0, h, hw]], sideUV);
  const yT = h * 0.66;
  quad([[-hw, yT, hw], [hw, yT, hw], [hw, yT, -hw], [-hw, yT, -hw]], [[0.5, 0], [1, 0], [1, 1], [0.5, 1]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}

function makeImpostorMaterial(THREE, wind, speciesKey, tex, h) {
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms, { uImpH: { value: h } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uImpH;\nuniform float uWindTime;\nuniform vec2 uWindDir;\nuniform float uWindStrength;\nuniform float uWindGust;\nvarying vec3 vTreeWorldPos;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 _wo = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
  vec3 _wo = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
  float _h = clamp(transformed.y / uImpH, 0.0, 1.0);
  float _ph = uWindTime * 0.55 - dot(_wo.xz, uWindDir) * 0.05;
  float _sw = (uWindStrength * 0.25 + (0.6 * uWindGust + 0.15) * sin(_ph + _wo.x * 0.21) * uWindStrength) * 0.55 * _h * _h;
  transformed.x += uWindDir.x * _sw;
  transformed.z += uWindDir.y * _sw;
#ifdef USE_INSTANCING
  vTreeWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vTreeWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uSunDir;\nuniform vec3 uSunColor;\nvarying vec3 vTreeWorldPos;\n${TREE_LIGHT_GLSL}`)
      .replace("#include <dithering_fragment>", `gl_FragColor.rgb += treeExtraLight(diffuseColor.rgb, normal, vTreeWorldPos, 0.85, 0.0) * 1.4;\n#include <dithering_fragment>`);
  };
  mat.customProgramCacheKey = () => "wada-imp2"; // height is a uniform, so all species share one shader
  return mat;
}

// Create an instanced forest from placements: [{ x, y, z, species, scale, rot, tint }]
export function createCityForest(THREE, scene, placements, options = {}) {
  const wind = options.wind || createWindController(THREE);
  const lowQ = !!options.lowQuality;
  const fastQ = !!window.__quality?.fast; // Quality "Fast" (perf/quality.js): shorter full-detail and mid ranges
  const nearDist = lowQ ? 35 : fastQ ? 55 : 85;
  const midDist = lowQ ? 110 : fastQ ? 160 : 230;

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
    const imp = bakeImpostor(THREE, midProto);
    const impGeo = makeImpostorGeometry(THREE, imp.hw, imp.h);
    const impMat = makeImpostorMaterial(THREE, wind, sp, imp.tex, imp.h);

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

  // Swap in the TreeGen Studio meshes as they arrive (our procedural trees stay as the fallback).
  // ?tg=0 keeps the procedural trees.
  const useTG = typeof location === "undefined" || new URLSearchParams(location.search).get("tg") !== "0";
  let tgLoaded = 0;
  if (useTG) {
    for (const [sp, b] of buckets) {
      loadTreeGenSpecies(THREE, wind, sp).then((r) => {
        b.hiW.geometry = r.near.wood; b.hiW.material = r.mats.barkMat; b.hiW.customDepthMaterial = r.mats.barkDepth;
        b.hiL.geometry = r.near.leaf; b.hiL.material = r.mats.leafMat; b.hiL.customDepthMaterial = r.mats.leafDepth;
        b.mdW.geometry = r.mid.wood; b.mdW.material = r.mats.barkMat;
        b.mdL.geometry = r.mid.leaf; b.mdL.material = r.mats.leafMat;
        try {
          const fake = { group: { children: [{ geometry: r.mid.wood, material: r.mats.barkMat }, { geometry: r.mid.leaf, material: r.mats.leafMat }] } };
          const imp = bakeImpostor(THREE, fake);
          b.im.geometry = makeImpostorGeometry(THREE, imp.hw, imp.h);
          b.im.material = makeImpostorMaterial(THREE, wind, sp + "-tg", imp.tex, imp.h);
        } catch (e) { console.warn("treegen impostor", sp, e); }
        tgLoaded++;
        if (tgLoaded === buckets.size) console.info(`trees: TreeGen Studio meshes for ${tgLoaded} species`);
      }).catch((e) => console.warn("treegen fallback to procedural:", sp, e?.message || e));
    }
  }

  const falling = leafSources.length && neemSingleTex
    ? createFallingLeaves(THREE, wind, leafSources, neemSingleTex, lowQ ? 32 : 90)
    : null;
  if (falling) group.add(falling.mesh);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let lodTimer = 0;

  // v51.2: trees well outside the camera's view are left out (the instanced meshes are not frustum-culled,
  // so every tree used to be drawn even behind the camera). Planes from the camera, with a wide margin.
  const planes = [];
  let viewM = null, lastQ = null;
  function setPlanes(cam) {
    planes.length = 0;
    if (!cam || !cam.projectionMatrix || !cam.matrixWorldInverse) return;
    viewM = viewM || cam.projectionMatrix.clone();
    viewM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const e = viewM.elements;
    const rows = [[e[3] + e[0], e[7] + e[4], e[11] + e[8], e[15] + e[12]], [e[3] - e[0], e[7] - e[4], e[11] - e[8], e[15] - e[12]],
      [e[3] + e[1], e[7] + e[5], e[11] + e[9], e[15] + e[13]], [e[3] - e[1], e[7] - e[5], e[11] - e[9], e[15] - e[13]], [e[3] + e[2], e[7] + e[6], e[11] + e[10], e[15] + e[14]]];
    for (const [x, y, z, w] of rows) { const l = Math.hypot(x, y, z) || 1; planes.push([x / l, y / l, z / l, w / l]); }
  }
  const inView = (it) => {
    if (!planes.length) return true;
    const r = 18 * (it.scale || 1) + 22, y = (it.y || 0) + 6;
    for (const [a, b, c, d] of planes) if (a * it.x + b * y + c * it.z + d < -r) return false;
    return true;
  };

  function refreshLOD(camPos, cam) {
    const n2 = nearDist * nearDist, m2 = midDist * midDist;
    setPlanes(cam);
    for (const b of buckets.values()) {
      let hc = 0, mc = 0, ic = 0;
      for (const it of b.items) {
        if (!inView(it)) continue;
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
    update(dt, camPos, sunDir, sunColor, cam) {
      wind.update(dt);
      if (sunDir) wind.uniforms.uSunDir.value.copy(sunDir);
      if (sunColor) wind.uniforms.uSunColor.value.copy(sunColor);
      if (falling) falling.update(dt);
      lodTimer -= dt;
      // refresh at once when the camera turns more than ~6 degrees, so culled trees never pop in late
      let turned = false;
      if (cam && cam.quaternion) { if (!lastQ) lastQ = cam.quaternion.clone(); else if (Math.abs(lastQ.dot(cam.quaternion)) < 0.9986) turned = true; }
      if (lodTimer <= 0 || turned) { lodTimer = 0.25; if (cam && cam.quaternion && lastQ) lastQ.copy(cam.quaternion); if (cam) cam.updateMatrixWorld(); refreshLOD(camPos, cam); }
    },
    forceLOD: refreshLOD,
  };
}

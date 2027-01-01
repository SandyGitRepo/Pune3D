// Pune 3D street parking (v49): rows of scooters and motorbikes parked at an angle along shop
// fronts, auto-rickshaws waiting at the kerb, and cars parked along the Shaniwar Wada railing.
// Everything is instanced from the HD vehicle models (one InstancedMesh per material group per
// 50 m cell), shown only near the camera; light proxies further out (v51.2). Parked spots are also registered as obstacles.

import { hdStaticParts } from "./hd_models.js?v=49.0";
import { asphaltHalf } from "./traffic_core.js?v=49.0";

const CELL = 50;
const rnd = (() => { let s = 20270101; return () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); })();

// distance from (x, z) to a closed polygon [x0,z0,x1,z1,...] and whether it lies inside
function polyDist(poly, x, z) {
  let d = 1e9, inside = false;
  for (let i = 0, n = poly.length / 2, j = n - 1; i < n; j = i++) {
    const ax = poly[j * 2], az = poly[j * 2 + 1], bx = poly[i * 2], bz = poly[i * 2 + 1];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    d = Math.min(d, Math.hypot(ax + ex * t - x, az + ez * t - z));
  }
  return inside ? -d : d;
}

export function buildStreetParking(THREE, { graph: G, root, parkedArray, fortPoly, shopTest, camera, opts = {} }) {
  const showR = opts.showRadius || 170;
  const maxBikes = opts.maxBikes || 900, maxAutos = opts.maxAutos || 70, maxCars = opts.maxCars || 40;
  const spots = { scooter: [], motorbike: [], auto: [], carSedan: [], carHatch: [], offroad5: [] };
  const nodeY = (n) => G.nodes[n * 3 + 1];
  let nB = 0, nA = 0, nC = 0;
  const eligible = (e) => G.ek[e] === 0 && G.ew[e] >= 12;
  for (let e = 0; e < G.ea.length; e++) {
    if (!eligible(e)) continue;
    const a = G.ea[e], b = G.eb[e];
    const ax = G.nodes[a * 3], az = G.nodes[a * 3 + 2], bx = G.nodes[b * 3], bz = G.nodes[b * 3 + 2];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 30) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    const d = asphaltHalf(G, e);
    for (const sg of [1, -1]) {
      const nx = -uz * sg, nz = ux * sg; // outward normal of this side
      let s = 13, autoRun = 0;
      while (s < len - 13) {
        const t = s / len, px = ax + (bx - ax) * t, pz = az + (bz - az) * t, py = nodeY(a) + (nodeY(b) - nodeY(a)) * t;
        const edge = G.ew[e] * 0.5;
        const fence = fortPoly && fortPoly.length >= 6 && polyDist(fortPoly, px + nx * (edge + 2), pz + nz * (edge + 2)) < 9;
        if (fence) {
          if (nC < maxCars && rnd() < 0.55) {
            const k = ["carSedan", "carHatch", "offroad5", "carSedan"][Math.floor(rnd() * 4)];
            spots[k].push({ x: px + nx * (d - 1.0), z: pz + nz * (d - 1.0), y: py, yaw: Math.atan2(-uz * sg, ux * sg), col: rnd() });
            parkedArray.push(px + nx * (d - 1.0) + ux * 1.2, pz + nz * (d - 1.0) + uz * 1.2, 2.0, px + nx * (d - 1.0) - ux * 1.2, pz + nz * (d - 1.0) - uz * 1.2, 2.0);
            nC++; s += 14; continue;
          }
          s += 8; continue;
        }
        let shop = false;
        if (shopTest) for (const o of [1.5, 3.5, 5.5]) if (shopTest({ x: px + nx * (edge + o), z: pz + nz * (edge + o) })) { shop = true; break; }
        if (!shop) { s += 6; continue; }
        // a cluster of autos waiting at the kerb now and then
        if (autoRun <= 0 && nA < maxAutos - 3 && rnd() < 0.07) {
          const n = 2 + Math.floor(rnd() * 2);
          for (let i = 0; i < n && s < len - 13; i++) {
            const t2 = s / len, qx = ax + (bx - ax) * t2, qz = az + (bz - az) * t2, qy = nodeY(a) + (nodeY(b) - nodeY(a)) * t2;
            spots.auto.push({ x: qx + nx * (d - 0.82), z: qz + nz * (d - 0.82), y: qy, yaw: Math.atan2(-uz * sg, ux * sg) + (rnd() - 0.5) * 0.08, col: rnd() });
            parkedArray.push(qx + nx * (d - 0.82), qz + nz * (d - 0.82), 2.6);
            nA++; s += 3.3;
          }
          autoRun = 40; s += 1.5; continue;
        }
        autoRun -= 0.9;
        // angled two-wheeler, rear wheel to the kerb, leaning on its side stand
        if (nB < maxBikes && rnd() < 0.78) {
          const ang = (0.82 + (rnd() - 0.5) * 0.22) * (rnd() < 0.85 ? 1 : -1); // ~47 degrees, a few the other way
          const fx = -nx * Math.cos(ang) + ux * sg * Math.sin(ang), fz = -nz * Math.cos(ang) + uz * sg * Math.sin(ang);
          const k = rnd() < 0.62 ? "scooter" : "motorbike";
          const cx = px + nx * (d - 0.78), cz = pz + nz * (d - 0.78);
          spots[k].push({ x: cx, z: cz, y: py, yaw: Math.atan2(-fz, fx), col: rnd() });
          if (nB % 3 === 0) parkedArray.push(cx, cz, 1.6);
          nB++;
        }
        s += 0.82 + rnd() * 0.12;
      }
    }
  }

  // ---- materials (shared by all parked vehicles)
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    paint: M({ color: 0xffffff, roughness: 0.35, metalness: 0.35 }),
    paint2: M({ color: 0xf1f1ee, roughness: 0.4, metalness: 0.2 }),
    dark: M({ color: 0x1b1d20, roughness: 0.7, metalness: 0.15, side: THREE.DoubleSide }),
    metal: M({ color: 0xc9ced3, roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide }),
    glass: M({ color: 0x0c151c, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.85 }),
    lampW: M({ color: 0xf2f4f5, roughness: 0.15, metalness: 0.3 }),
    lampR: M({ color: 0xa4160e, roughness: 0.2 }),
    lampA: M({ color: 0xe88a12, roughness: 0.25 }),
    plate: M({ color: 0xf4f4f0, roughness: 0.5 }),
    hood: M({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }),
  };
  const PAL = {
    scooter: [0xe8eaed, 0x2e75b6, 0xc94a38, 0x3c9176, 0x40444a, 0x111316, 0xb9bec4, 0x7a1f2a],
    motorbike: [0x1e2226, 0xb82924, 0x24558a, 0x33383e, 0x111316, 0x5a5f66],
    auto: [0xf2c21a],
    carSedan: [0xeef0f2, 0xc7ccd1, 0x454c54, 0x8f2828, 0xf1f1ee],
    carHatch: [0xedeff2, 0xd9483b, 0x5b6168, 0x3b6ea5],
    offroad5: [0x1f2630, 0x2b2d30, 0xe8e8e4],
  };
  const MODEL = { scooter: ["scooter", 0.13], motorbike: ["motorbike", 0.15], auto: ["auto", 0], carSedan: ["sedan", 0], carHatch: ["hatch", 0], offroad5: ["offroad5", 0] };
  // v51.2: full HD models only within NEAR_R of the camera (50 m cells); further out, up to showR, each parked
  // vehicle is a light proxy (body, glass and wheel blocks, ~40 triangles instead of ~2,500) in one instanced
  // mesh per kind. Before, every parked vehicle in 170 m+ used the HD model: 1.3 million triangles.
  const NEAR_R = opts.nearRadius || (window.__quality?.fast ? 35 : 55);
  const cells = new Map();
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const far = [];
  const spotColor = (k, kind, sp) => { const p = PAL[k]; return p[Math.floor(sp.col * p.length) % p.length]; };
  function proxyGeo(st, kind) {
    const two = kind === "scooter" || kind === "motorbike";
    const box = (g) => { g.computeBoundingBox(); return g.boundingBox.clone(); };
    const parts = [];
    const paint = st.groups.get("paint") || st.groups.get("hood"), dark = st.groups.get("dark"), glass = st.groups.get("glass");
    const car = !two && kind !== "auto" && glass;
    if (paint) { const b = box(paint); if (car) b.max.y = b.min.y + (b.max.y - b.min.y) * 0.6; parts.push([b, 0xffffff, 0.96]); }
    if (car) { const b = box(glass); parts.push([b, 0x27323b, 0.92]); }
    if (dark) { const b = box(dark); b.max.y = Math.min(b.max.y, b.min.y + 0.5); parts.push([b, 0x1b1d20, 1]); }
    const P = [], N = [], C = [];
    for (const [b, hex, shrink] of parts) {
      const sx = (b.max.x - b.min.x) * shrink, sy = b.max.y - b.min.y, sz = (b.max.z - b.min.z) * shrink;
      if (!(sx > 0 && sy > 0 && sz > 0)) continue;
      const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
      g.translate((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
      col.setHex(hex);
      const pa = g.attributes.position.array, na = g.attributes.normal.array;
      for (let i = 0; i < pa.length; i += 3) { P.push(pa[i], pa[i + 1], pa[i + 2]); N.push(na[i], na[i + 1], na[i + 2]); C.push(col.r, col.g, col.b); }
      g.dispose();
    }
    if (!P.length) return null;
    // the classes handed to this module have no BufferGeometry: borrow it from a box
    const tmp = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), BG = tmp.constructor, BA = tmp.attributes.position.constructor;
    tmp.dispose();
    const g = new BG();
    g.setAttribute("position", new BA(new Float32Array(P), 3));
    g.setAttribute("normal", new BA(new Float32Array(N), 3));
    g.setAttribute("color", new BA(new Float32Array(C), 3));
    return g;
  }
  const proxyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0.15 });
  for (const [k, list] of Object.entries(spots)) {
    if (!list.length) continue;
    const [kind, lean] = MODEL[k];
    const st = hdStaticParts(THREE, kind, { people: kind === "auto", lean: -lean });
    if (!st) continue;
    const byCell = new Map();
    for (const sp of list) { const ck = Math.floor(sp.x / CELL) + "," + Math.floor(sp.z / CELL); if (!byCell.has(ck)) byCell.set(ck, []); byCell.get(ck).push(sp); }
    for (const [ck, arr] of byCell) {
      if (!cells.has(ck)) { const g = new THREE.Group(); g.visible = false; root.add(g); const [cx, cz] = ck.split(",").map(Number); cells.set(ck, { g, x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL }); }
      const cell = cells.get(ck);
      for (const sp of arr) sp.cell = cell;
      for (const [grp, geo] of st.groups) {
        const im = new THREE.InstancedMesh(geo, mats[grp] || mats.dark, arr.length);
        im.castShadow = grp !== "glass"; im.receiveShadow = true;
        arr.forEach((sp, i) => {
          dummy.position.set(sp.x, sp.y, sp.z); dummy.rotation.set(0, sp.yaw, 0); dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
          if (grp === "paint") im.setColorAt(i, col.setHex(spotColor(k, kind, sp)));
          if (grp === "hood" && kind === "auto") im.setColorAt(i, col.setHex(sp.col < 0.8 ? 0xf2c21a : 0x2f6b3a)); // a few green-hood CNG autos
        });
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        cell.g.add(im);
      }
    }
    const pg = proxyGeo(st, kind);
    if (pg) {
      const im = new THREE.InstancedMesh(pg, proxyMat, list.length);
      im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
      const mats16 = new Float32Array(list.length * 16);
      list.forEach((sp, i) => {
        dummy.position.set(sp.x, sp.y, sp.z); dummy.rotation.set(0, sp.yaw, 0); dummy.updateMatrix();
        dummy.matrix.toArray(mats16, i * 16);
        im.setColorAt(i, col.setHex(kind === "auto" ? 0xf2c21a : spotColor(k, kind, sp)));
      });
      root.add(im);
      far.push({ im, list, mats16, colors: im.instanceColor.array.slice() });
    }
  }
  let lastX = 1e9, lastZ = 1e9;
  const stats = { bikes: nB, autos: nA, cars: nC, cells: cells.size };
  return {
    stats,
    update() {
      const c = camera.position;
      if (Math.hypot(c.x - lastX, c.z - lastZ) < 4) return;
      lastX = c.x; lastZ = c.z;
      for (const cell of cells.values()) cell.g.visible = Math.hypot(cell.x - c.x, cell.z - c.z) < NEAR_R + CELL * 0.71;
      const r2 = showR * showR;
      for (const f of far) {
        const m = f.im.instanceMatrix.array, ca = f.im.instanceColor.array;
        let n = 0;
        for (let i = 0; i < f.list.length; i++) {
          const sp = f.list[i];
          if (sp.cell.g.visible) continue;
          const dx = sp.x - c.x, dz = sp.z - c.z;
          if (dx * dx + dz * dz > r2) continue;
          m.set(f.mats16.subarray(i * 16, i * 16 + 16), n * 16);
          ca[n * 3] = f.colors[i * 3]; ca[n * 3 + 1] = f.colors[i * 3 + 1]; ca[n * 3 + 2] = f.colors[i * 3 + 2];
          n++;
        }
        f.im.count = n;
        f.im.instanceMatrix.needsUpdate = true;
        f.im.instanceColor.needsUpdate = true;
      }
    },
  };
}

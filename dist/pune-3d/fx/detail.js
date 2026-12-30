// Layer 1 "Detailed geometry": window joinery, open balcony railings, leaf clusters, carved fort stone,
// bridge coping, tyre treads and roof racks. Everything is generated here and attached to meshes that are
// already in the scene; no positions or street layout change. All added meshes are named "fx-detail-*".
export default function (ctx) {
  const { renderer, scene, camera, Geometry, Attribute, Instanced, Standard, Vector3, Color, Matrix4 } = ctx;

  const quality = pickQuality();
  const LOW = quality === "low";
  const K = LOW ? 0.5 : 1;
  // triangle budgets (medium); low gets half
  const CAP = { windows: 90000 * K, rails: 65000 * K, leaves: 55000 * K, fort: 30000 * K, bridge: 4000 * K, cars: 24000 * K };
  // the two comparison views: [x, z, radius]
  const LANE = [158, -50, 70], RIVER = [-10, -350, 110];
  const GF = 3.8, FH = 3.2; // same window grid as the facade shader

  const groups = []; // static meshes, hidden when the camera is far away
  const tris = {};
  const matrix = new Matrix4(), color = new Color(), P = new Vector3();
  let tries = 0, wait = 0, cull = 0;
  const done = {};
  const cars = [], seenCars = new WeakSet();

  function pickQuality() {
    let q = new URLSearchParams(location.search).get("q");
    try { q = q || localStorage.getItem("wadaQuality"); } catch {}
    if (["low", "medium", "high"].includes(q)) return q;
    let gpu = "";
    try {
      const gl = renderer.getContext(), e = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    } catch {}
    if (matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4) return "low";
    return /nvidia|geforce|rtx|radeon rx|apple m\d/i.test(gpu) ? "high" : "medium";
  }

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const near = (x, z, f) => Math.hypot(x - f[0], z - f[1]) < f[2];
  const focusDist = (x, z) => Math.min(Math.hypot(x - LANE[0], z - LANE[1]), Math.hypot(x - RIVER[0], z - RIVER[1]));

  // ---------- small geometry helpers ----------
  function geometry(pos, nor) {
    const g = new Geometry();
    g.setAttribute("position", new Attribute(new Float32Array(pos), 3));
    if (nor) g.setAttribute("normal", new Attribute(new Float32Array(nor), 3));
    else g.computeVertexNormals();
    return g;
  }
  // append a box of size (sx,sy,sz) centred at (cx,cy,cz), turned by rz about z. faces: subset of 0..5
  function addBox(pos, nor, cx, cy, cz, sx, sy, sz, rz = 0, faces = [0, 1, 2, 3, 4, 5]) {
    const c = Math.cos(rz), s = Math.sin(rz);
    for (const f of faces) {
      const axis = f >> 1, sign = f & 1 ? -1 : 1, a = (axis + 1) % 3, b = (axis + 2) % 3;
      const corner = (u, v) => {
        const p = [0, 0, 0];
        p[axis] = 0.5 * sign; p[a] = u * 0.5; p[b] = v * 0.5;
        const x = p[0] * sx, y = p[1] * sy;
        return [cx + x * c - y * s, cy + x * s + y * c, cz + p[2] * sz];
      };
      const q = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      const n = [0, 0, 0]; n[axis] = sign;
      const nn = [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
      for (const i of sign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(...q[i]); nor.push(...nn); }
    }
  }
  function boxGeometry(faces) {
    const pos = [], nor = [];
    addBox(pos, nor, 0, 0, 0, 1, 1, 1, 0, faces);
    return geometry(pos, nor);
  }
  const BOX = boxGeometry();
  const SLAB = boxGeometry([0, 1, 2, 3, 4]); // no back face (it sits against a wall)
  const BAR = boxGeometry([0, 1, 4, 5]); // upright bar without end caps

  const material = (rough, extra) => new Standard({ color: 0xffffff, roughness: rough, ...extra });

  // list entries: [x,y,z, sx,sy,sz, nx,nz, r,g,b]; local z = the wall normal
  function instances(name, geo, mat, list, cast) {
    if (!list.length) return;
    const mesh = new Instanced(geo, mat, list.length);
    list.forEach((e, i) => {
      const [x, y, z, sx, sy, sz, nx, nz] = e;
      matrix.set(nz * sx, 0, nx * sz, x, 0, sy, 0, y, -nx * sx, 0, nz * sz, z, 0, 0, 0, 1);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setRGB(e[8], e[9], e[10]));
    });
    register(name, mesh, list.length * (geo.attributes.position.count / 3), cast);
  }
  function register(name, mesh, count, cast) {
    mesh.name = "fx-detail-" + name;
    mesh.castShadow = !!cast && !LOW;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    groups.push(mesh);
    tris[name] = (tris[name] || 0) + Math.round(count);
    if (mesh.castShadow && renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
  }

  // ---------- reading the existing scene ----------
  function meshesNamed(re) {
    const out = [];
    scene.traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh && (re.test(o.name) || re.test(o.parent?.name || ""))) out.push(o);
    });
    return out;
  }
  function worldVerts(mesh) {
    mesh.updateWorldMatrix(true, false);
    const a = mesh.geometry.attributes.position, out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) {
      P.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld);
      out[i * 3] = P.x; out[i * 3 + 1] = P.y; out[i * 3 + 2] = P.z;
    }
    return out;
  }
  const triCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const vert = (g, i) => (g.index ? g.index.getX(i) : i);

  // vertical wall quads: taken from the triangle that owns the bottom edge
  function walls(mesh, fn) {
    const g = mesh.geometry, v = worldVerts(mesh), n = triCount(g);
    for (let t = 0; t < n; t++) {
      const id = [vert(g, t * 3), vert(g, t * 3 + 1), vert(g, t * 3 + 2)];
      const p = id.map((i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]);
      const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
      const wx = p[2][0] - p[0][0], wy = p[2][1] - p[0][1], wz = p[2][2] - p[0][2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const len = Math.hypot(nx, ny, nz);
      if (len < 0.05 || Math.abs(ny) > 0.1 * len) continue;
      const y0 = Math.min(p[0][1], p[1][1], p[2][1]), y1 = Math.max(p[0][1], p[1][1], p[2][1]);
      const low = [0, 1, 2].filter((k) => p[k][1] < y0 + 0.05);
      if (low.length !== 2) continue;
      const [a, b] = low, L = Math.hypot(p[b][0] - p[a][0], p[b][2] - p[a][2]);
      if (L < 0.4) continue;
      const h = Math.hypot(nx, nz);
      fn({ a: p[a], b: p[b], ia: id[a], ib: id[b], nx: nx / h, nz: nz / h, y0, y1, L });
    }
  }

  // ---------- 1. balconies: replace the solid panels with rails and balusters ----------
  const balconies = []; // [x, floorY, z]
  function components(keys, list) {
    const parent = new Map();
    const find = (a) => {
      while (parent.has(a) && parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a)) ?? parent.get(a)); a = parent.get(a); }
      return a;
    };
    for (const t of list) for (let k = 1; k < 3; k++) {
      const a = find(keys[t[0]]), b = find(keys[t[k]]);
      parent.set(a, a); parent.set(b, a);
    }
    const out = new Map();
    for (const t of list) {
      const r = find(keys[t[0]]);
      if (!out.has(r)) out.set(r, []);
      out.get(r).push(t);
    }
    return [...out.values()];
  }

  function railings() {
    const found = meshesNamed(/^City_StreetDetails/);
    if (!found.length) return false;
    const rails = [], bars = [], plants = [];
    let used = 0;
    const step = LOW ? 0.24 : 0.15;
    for (const mesh of found) {
      const g = mesh.geometry;
      if (!g.index) continue;
      const v = worldVerts(mesh), keys = [], all = [];
      for (let i = 0; i < v.length / 3; i++) keys.push(v[i * 3].toFixed(2) + "," + v[i * 3 + 1].toFixed(2) + "," + v[i * 3 + 2].toFixed(2));
      for (let t = 0; t < triCount(g); t++) all.push([vert(g, t * 3), vert(g, t * 3 + 1), vert(g, t * 3 + 2), t]);
      // a balcony is one slab (12 triangles) plus three thin panels; awnings and signs are lone boxes
      const found48 = components(keys, all).filter((c) => c.length === 48);
      const dist = (c) => focusDist(v[c[0][0] * 3], v[c[0][0] * 3 + 2]);
      found48.sort((a, b) => dist(a) - dist(b));
      const drop = new Set();
      for (const c of found48) {
        const x = v[c[0][0] * 3], z = v[c[0][0] * 3 + 2];
        if (!near(x, z, LANE) && !near(x, z, RIVER)) continue;
        let y0 = 1e9;
        for (const t of c) for (let k = 0; k < 3; k++) y0 = Math.min(y0, v[t[k] * 3 + 1]);
        // the four boxes are stored one after another, 12 triangles each; the lowest one is the slab
        c.sort((a, b) => a[3] - b[3]);
        const boxes = [0, 1, 2, 3].map((i) => c.slice(i * 12, i * 12 + 12));
        const topOf = (bx) => Math.max(...bx.flatMap((t) => [v[t[0] * 3 + 1], v[t[1] * 3 + 1], v[t[2] * 3 + 1]]));
        const panels = boxes.filter((bx) => topOf(bx) > y0 + 0.5);
        if (panels.length !== 3) continue;
        const panel = panels.flat();
        const newRails = [], newBars = [];
        let cost = 0, mx = 0, mz = 0;
        for (const box of panels) {
          const pts = [];
          let lo = 1e9, hi = -1e9;
          for (const t of box) for (let k = 0; k < 3; k++) {
            pts.push([v[t[k] * 3], v[t[k] * 3 + 2]]);
            lo = Math.min(lo, v[t[k] * 3 + 1]); hi = Math.max(hi, v[t[k] * 3 + 1]);
          }
          let p = pts[0], q = pts[0], best = 0;
          for (const a of pts) for (const b of pts) {
            const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
            if (d > best) { best = d; p = a; q = b; }
          }
          const L = Math.sqrt(best);
          if (L < 0.3) continue;
          const cx = pts.reduce((s, a) => s + a[0], 0) / pts.length, cz = pts.reduce((s, a) => s + a[1], 0) / pts.length;
          const dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L, nx = -dz, nz = dx;
          const iron = [0.035, 0.03, 0.028], wood = [0.11, 0.055, 0.03];
          newRails.push([cx, hi, cz, L, 0.07, 0.09, nx, nz, ...wood]);
          newRails.push([cx, lo + 0.1, cz, L, 0.04, 0.05, nx, nz, ...iron]);
          const n = Math.max(1, Math.round(L / step));
          for (let i = 0; i <= n; i++) {
            const s = (i / n - 0.5) * (L - 0.05), post = i === 0 || i === n;
            newBars.push([cx + dx * s, (lo + hi) / 2, cz + dz * s, post ? 0.07 : 0.028, hi - lo, post ? 0.07 : 0.028, nx, nz, ...iron]);
          }
          cost += 24 + (n + 1) * 8;
          mx += cx / 3; mz += cz / 3;
        }
        if (used + cost > CAP.rails) break;
        used += cost;
        rails.push(...newRails);
        bars.push(...newBars);
        for (const t of panel) drop.add(t[3]);
        balconies.push([mx, y0, mz]);
        if (rnd() < 0.45) plants.push([mx + (rnd() - 0.5) * 1.6, y0 + 0.45, mz + (rnd() - 0.5) * 0.3]);
      }
      if (!drop.size) continue;
      const index = [];
      for (const t of all) if (!drop.has(t[3])) index.push(t[0], t[1], t[2]);
      g.setIndex(new Attribute(new Uint32Array(index), 1));
    }
    const mat = material(0.6, { metalness: 0.35 });
    instances("rail", BOX, mat, rails, true);
    instances("baluster", BAR, mat, bars, false);
    if (plants.length) {
      const pots = plants.map(([x, y, z]) => [x, y - 0.18, z, 0.24, 0.24, 0.24, 0, 1, 0.3, 0.09, 0.04]);
      instances("pot", BOX, material(0.9), pots, false);
      leafClusters("balcony-plant", plants.map(([x, y, z]) => ({ x, y, z, s: 0.6, r: 0.07, g: 0.2, b: 0.05 })));
    }
    return true;
  }

  // ---------- 2. windows: sills, lintels (chajja), jambs, grilles and shutters on the facade grid ----------
  function windows() {
    const facades = meshesNamed(/^City_Buildings/).filter((m) => m.material?.customProgramCacheKey?.().startsWith("facade"));
    if (!facades.length) return false;
    const cells = [];
    for (const mesh of facades) {
      const uv = mesh.geometry.attributes.uv;
      if (!uv) continue;
      walls(mesh, (w) => {
        const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[2] + w.b[2]) / 2;
        const lane = near(mx, mz, LANE), river = near(mx, mz, RIVER);
        if (!lane && !river) return;
        const ua = uv.getX(w.ia), ub = uv.getX(w.ib);
        const u0 = Math.min(ua, ub), u1 = Math.max(ua, ub);
        if (u1 - u0 < 1) return;
        // skip walls nobody on these two views can face
        const eye = lane ? [191.4, -49.6] : [13.2, -358.2];
        if ((eye[0] - mx) * w.nx + (eye[1] - mz) * w.nz < -6) return;
        for (let n = Math.ceil((u0 - 0.85) / 3); n * 3 + 2.15 <= u1; n++) {
          const s = (n * 3 + 1.5 - ua) / (ub - ua);
          const x = w.a[0] + (w.b[0] - w.a[0]) * s, z = w.a[2] + (w.b[2] - w.a[2]) * s;
          for (let floor = GF; floor + 0.8 * FH < w.y1 - 0.15; floor += FH) {
            if (floor + 0.28 * FH < w.y0) continue;
            if (balconies.some((b) => Math.abs(b[1] + 0.15 - floor) < 0.9 && Math.hypot(b[0] - x, b[2] - z) < 2.6)) continue;
            cells.push({ x, z, floor, nx: w.nx, nz: w.nz, d: Math.hypot(x - eye[0], z - eye[1]) + (lane ? 0 : 25) });
          }
        }
      });
    }
    cells.sort((a, b) => a.d - b.d);
    const stone = [], wood = [], iron = [];
    let used = 0;
    for (const c of cells) {
      if (used > CAP.windows) break;
      const { x, z, floor, nx, nz } = c, dx = nz, dz = -nx;
      const at = (along, y, out) => [x + dx * along + nx * out, y, z + dz * along + nz * out];
      const y0 = floor + 0.28 * FH, y1 = floor + 0.8 * FH, mid = (y0 + y1) / 2, h = y1 - y0;
      const kind = rnd(), tone = 0.75 + rnd() * 0.45;
      const trim = [0.52 * tone, 0.45 * tone, 0.34 * tone];
      const timber = kind < 0.3 ? [0.025, 0.09, 0.075] : kind < 0.6 ? [0.04, 0.07, 0.14] : [0.13, 0.06, 0.028];
      stone.push([...at(0, y0 - 0.05, 0.09), 1.5, 0.09, 0.18, nx, nz, ...trim]); // sill
      stone.push([...at(0, y1 + 0.1, 0.19), 1.66, 0.08, 0.38, nx, nz, ...trim]); // chajja
      wood.push([...at(-0.65, mid, 0.05), 0.1, h, 0.1, nx, nz, ...timber]);
      wood.push([...at(0.65, mid, 0.05), 0.1, h, 0.1, nx, nz, ...timber]);
      wood.push([...at(0, y1, 0.05), 1.4, 0.09, 0.1, nx, nz, ...timber]);
      used += 50;
      if (c.d > 75) continue;
      for (const s of [-1, 1]) stone.push([...at(s * 0.68, y1 - 0.02, 0.12), 0.09, 0.16, 0.24, nx, nz, ...trim]); // brackets
      used += 20;
      if (kind > 0.55) {
        for (let k = -2; k <= 2; k++) iron.push([...at(k * 0.21, mid, 0.07), 0.022, h, 0.022, nx, nz, 0.03, 0.028, 0.025]);
        wood.push([...at(0, y0 + h * 0.3, 0.08), 1.22, 0.03, 0.025, nx, nz, 0.03, 0.028, 0.025]);
        used += 50;
      } else if (kind < 0.22) {
        // open louvred shutters folded back beside the window
        for (const s of [-1, 1]) {
          wood.push([...at(s * 0.98, mid, 0.035), 0.5, h, 0.04, nx, nz, ...timber]);
          for (let k = 1; k < 5; k++) wood.push([...at(s * 0.98, y0 + (h * k) / 5, 0.065), 0.42, 0.05, 0.03, nx, nz, timber[0] * 1.7, timber[1] * 1.7, timber[2] * 1.7]);
        }
        used += 100;
      }
    }
    instances("window-stone", SLAB, material(0.92), stone, true);
    instances("window-wood", SLAB, material(0.75), wood, false);
    instances("window-grille", BAR, material(0.55, { metalness: 0.4 }), iron, false);
    return true;
  }

  // ---------- 3. leaves ----------
  function leafGeometry() {
    const pos = [], count = LOW ? 5 : 7;
    for (let i = 0; i < count; i++) {
      const d = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      const s = new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(d).normalize();
      const o = [d.x * 0.2, d.y * 0.2, d.z * 0.2];
      const pt = (along, side) => [o[0] + d.x * along + s.x * side, o[1] + d.y * along + s.y * side, o[2] + d.z * along + s.z * side];
      const a = pt(0, 0), b = pt(0.14, 0.075), c = pt(0.3, 0), e = pt(0.14, -0.075);
      pos.push(...a, ...b, ...c, ...a, ...c, ...e);
    }
    return geometry(pos);
  }
  let leafGeo, leafMat;
  function leafClusters(name, list) {
    if (!list.length) return;
    if (!leafGeo) {
      leafGeo = leafGeometry();
      leafMat = material(0.7, { side: 2, flatShading: true });
      const uTime = ctx.uniforms?.uTime || { value: 0 };
      leafMat.onBeforeCompile = (s) => {
        s.uniforms.uTime = uTime;
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nuniform float uTime;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat lp = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.9;\ntransformed.x += sin(uTime * 1.7 + lp + position.y * 6.0) * 0.035;\ntransformed.y += sin(uTime * 2.3 + lp + position.x * 7.0) * 0.022;");
      };
      leafMat.customProgramCacheKey = () => "fx-leaves";
    }
    const mesh = new Instanced(leafGeo, leafMat, list.length);
    list.forEach((l, i) => {
      const a = rnd() * 6.283, c = Math.cos(a) * l.s, s = Math.sin(a) * l.s;
      matrix.set(c, 0, s, l.x, 0, l.s, 0, l.y, -s, 0, c, l.z, 0, 0, 0, 1);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setRGB(l.r, l.g, l.b));
    });
    register(name, mesh, list.length * (leafGeo.attributes.position.count / 3), false);
  }

  const boundsOf = (g) => {
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox;
    return { b, x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z };
  };

  function trees() {
    if (window.__wadaTrees) return true;
    const spots = [], canopies = new Map();
    const m = new Matrix4();
    scene.traverse((o) => {
      if (!o.isInstancedMesh || o.name.startsWith("fx-") || !o.geometry.attributes.color) return;
      const size = boundsOf(o.geometry);
      if (size.y < 6 || size.x < 3.5 || size.z < 3.5) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        const x = m.elements[12], z = m.elements[14];
        const d = Math.min(Math.hypot(x - 165, z + 50) - 65, Math.hypot(x + 5, z + 360) - 90);
        if (d < 0) spots.push({ o, i, d });
      }
    });
    if (!spots.length) return false;
    const leafy = (o) => {
      if (!canopies.has(o.geometry)) {
        const g = o.geometry, p = g.attributes.position, c = g.attributes.color, out = [];
        for (let t = 0; t < triCount(g); t++) {
          const i = vert(g, t * 3), j = vert(g, t * 3 + 1), k = vert(g, t * 3 + 2);
          if (c.getY(i) > c.getX(i) * 1.05 && c.getY(i) > c.getZ(i) && p.getY(i) > 2) out.push([i, j, k]);
        }
        canopies.set(o.geometry, out);
      }
      return canopies.get(o.geometry);
    };
    spots.sort((a, b) => a.d - b.d);
    const perTree = LOW ? 130 : 180, perLeaf = (LOW ? 5 : 7) * 2;
    const limit = Math.floor((CAP.leaves - (tris["balcony-plant"] || 0)) / perLeaf), list = [];
    const a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (const { o, i } of spots) {
      const faces = leafy(o);
      if (!faces.length) continue;
      if (list.length + perTree > limit) break;
      o.updateWorldMatrix(true, false);
      o.getMatrixAt(i, m);
      m.premultiply(o.matrixWorld);
      const p = o.geometry.attributes.position, col = o.geometry.attributes.color;
      for (let k = 0; k < perTree; k++) {
        const f = faces[Math.floor(rnd() * faces.length)];
        let u = rnd(), v = rnd();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        a.fromBufferAttribute(p, f[0]); b.fromBufferAttribute(p, f[1]).sub(a); c.fromBufferAttribute(p, f[2]).sub(a);
        a.addScaledVector(b, u).addScaledVector(c, v).applyMatrix4(m);
        const tone = 0.7 + rnd() * 0.8;
        list.push({
          x: a.x + (rnd() - 0.5) * 0.3, y: a.y + (rnd() - 0.5) * 0.3, z: a.z + (rnd() - 0.5) * 0.3, s: 0.8 + rnd() * 0.7,
          r: col.getX(f[0]) * tone, g: col.getY(f[0]) * tone * 1.1, b: col.getZ(f[0]) * tone,
        });
      }
    }
    leafClusters("tree-leaves", list);
    return true;
  }

  // ---------- 4. carved fort stone on Shaniwar Wada's basalt plinth courses ----------
  function fort() {
    const found = meshesNamed(/^Wada_Walls/);
    if (!found.length) return false;
    const faces = [];
    for (const mesh of found) walls(mesh, (w) => {
      // lower basalt only, and only the side facing out of the fort
      const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[2] + w.b[2]) / 2;
      if (w.y0 > 1 || w.L < 2 || (mx - 5) * w.nx + (mz - 12) * w.nz < 0) return;
      faces.push(w);
    });
    const blocks = [], bosses = [];
    const total = faces.reduce((s, w) => s + w.L, 0);
    const course = 0.46, top = 4.15, rows = Math.floor(top / course);
    const block = Math.max(1.1, (total * rows * 10) / (CAP.fort * 0.9));
    for (const w of faces) {
      const dx = (w.b[0] - w.a[0]) / w.L, dz = (w.b[2] - w.a[2]) / w.L;
      for (let r = 0; r < rows && r * course < w.y1; r++) {
        for (let s = -(r % 2) * block * 0.5; s < w.L; ) {
          const len = block * (0.7 + rnd() * 0.6), a = Math.max(0, s), b = Math.min(w.L, s + len);
          s += len;
          if (b - a < 0.25) continue;
          const t = (a + b) / 2, depth = 0.04 + rnd() * 0.06, tone = 0.6 + rnd() * 0.7;
          blocks.push([w.a[0] + dx * t + w.nx * depth * 0.5, r * course + course / 2 + 0.02, w.a[2] + dz * t + w.nz * depth * 0.5,
            b - a - 0.05, course - 0.05, depth, w.nx, w.nz, 0.085 * tone, 0.075 * tone, 0.065 * tone]);
        }
      }
      // string course with carved lotus bosses at the top of the basalt
      const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[2] + w.b[2]) / 2;
      blocks.push([mx + w.nx * 0.1, top + 0.08, mz + w.nz * 0.1, w.L, 0.18, 0.2, w.nx, w.nz, 0.14, 0.12, 0.1]);
      for (let s = 1.2; s < w.L - 0.6; s += LOW ? 4.8 : 2.4)
        bosses.push([w.a[0] + dx * s + w.nx * 0.12, top - 0.2, w.a[2] + dz * s + w.nz * 0.12, 0.34, 0.34, 0.24, w.nx, w.nz, 0.17, 0.145, 0.12]);
    }
    const mat = material(0.95, { flatShading: true });
    instances("fort-stone", SLAB, mat, blocks, false);
    // eight-petal boss: alternating star points around a raised centre
    const pos = [];
    for (let i = 0; i < 16; i++) {
      const ring = (k) => { const r = k % 2 ? 0.3 : 0.5, a = (k / 16) * 6.283; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
      pos.push(0, 0, 0.5, ...ring(i), ...ring(i + 1));
    }
    instances("fort-boss", geometry(pos), mat, bosses, false);
    return true;
  }

  // ---------- 5. stone posts and coping on the river bridge parapet ----------
  function bridge() {
    const found = meshesNamed(/^City_Roads/);
    if (!found.length) return false;
    const stone = [], posts = [];
    let used = 0;
    for (const mesh of found) walls(mesh, (w) => {
      const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[2] + w.b[2]) / 2;
      if (Math.abs(w.y0) > 0.15 || Math.abs(w.y1 - 0.9) > 0.15 || w.L < 1.5 || !near(mx, mz, [-55, -312, 75])) return;
      if (used > CAP.bridge) return;
      const dx = (w.b[0] - w.a[0]) / w.L, dz = (w.b[2] - w.a[2]) / w.L, tone = [0.3, 0.25, 0.19];
      stone.push([mx + w.nx * 0.04, 0.96, mz + w.nz * 0.04, w.L, 0.12, 0.16, w.nx, w.nz, ...tone]);
      stone.push([mx + w.nx * 0.04, 0.09, mz + w.nz * 0.04, w.L, 0.16, 0.08, w.nx, w.nz, ...tone]);
      const n = Math.max(1, Math.round(w.L / 2.4));
      for (let i = 0; i <= n; i++) {
        const s = (i / n) * w.L, x = w.a[0] + dx * s + w.nx * 0.06, z = w.a[2] + dz * s + w.nz * 0.06;
        posts.push([x, 0.56, z, 0.24, 1.12, 0.14, w.nx, w.nz, ...tone]);
        posts.push([x, 1.17, z, 0.32, 0.1, 0.2, w.nx, w.nz, ...tone]);
        posts.push([x, 1.27, z, 0.16, 0.12, 0.12, w.nx, w.nz, ...tone]);
        used += 36;
      }
      used += 24;
    });
    const mat = material(0.9);
    instances("bridge-coping", BOX, mat, stone, false);
    instances("bridge-posts", BOX, mat, posts, false);
    return true;
  }

  // ---------- 6. tyre treads and roof racks on the moving cars (they share the cars' instance matrices) ----------
  function dressCars() {
    let spent = tris.cars || 0;
    const shared = new Set(cars.map((c) => c.src.instanceMatrix));
    const found = [];
    scene.traverse((o) => {
      if (!o.isInstancedMesh || o.name.startsWith("fx-") || seenCars.has(o) || !o.geometry.attributes.color) return;
      const s = boundsOf(o.geometry);
      if (s.x > 3 && s.x < 5.2 && s.y > 1.1 && s.y < 1.95 && s.z > 1.3 && s.z < 2.2 && Math.abs(s.b.min.y) < 0.2) found.push(o);
    });
    found.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
    for (const o of found) {
      seenCars.add(o);
      if (shared.has(o.instanceMatrix)) continue;
      const g = o.geometry, p = g.attributes.position, col = g.attributes.color, { b } = boundsOf(g);
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      // wheels: the four lowest clusters
      const wheels = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        let x = 0, z = 0, n = 0;
        for (let i = 0; i < p.count; i++) {
          if (p.getY(i) > b.min.y + 0.07 || (p.getX(i) - cx) * sx < 0.5 || (p.getZ(i) - cz) * sz < 0) continue;
          x += p.getX(i); z += p.getZ(i); n++;
        }
        if (!n) continue;
        x /= n; z /= n;
        let top = 0;
        for (let i = 0; i < p.count; i++)
          if (Math.abs(p.getX(i) - x) < 0.42 && (p.getZ(i) - cz) * sz > 0 && p.getY(i) - b.min.y < 0.85 && col.getX(i) + col.getY(i) + col.getZ(i) < 0.2)
            top = Math.max(top, p.getY(i) - b.min.y);
        wheels.push([x, z, Math.max(0.26, Math.min(0.38, top / 2 || 0.31)), sz]);
      }
      if (wheels.length !== 4) continue;
      // roof extent
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < b.max.y - 0.09) continue;
        x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); z0 = Math.min(z0, p.getZ(i)); z1 = Math.max(z1, p.getZ(i));
      }
      const pos = [], nor = [], lugs = LOW ? 8 : 12;
      for (const [x, z, r, side] of wheels) for (let k = 0; k < lugs; k++) {
        const a = (k / lugs) * 6.283;
        // lug on the outer shoulder of the tyre
        addBox(pos, nor, x + Math.cos(a) * r, b.min.y + r + Math.sin(a) * r, z + side * 0.07, 0.035, r * 0.34, 0.16, a, [0, 2, 3, 4, 5]);
      }
      if (x1 - x0 > 0.7 && z1 - z0 > 0.6) {
        const y = b.max.y + 0.11, L = x1 - x0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, W = (z1 - z0) * 0.92;
        for (const s of [-0.5, 0.5]) {
          addBox(pos, nor, mx, y, mz + s * W, L, 0.04, 0.045);
          for (const t of [-0.4, 0.4]) addBox(pos, nor, mx + t * L, y - 0.06, mz + s * W, 0.05, 0.1, 0.045);
        }
        for (const t of [-0.4, -0.13, 0.13, 0.4]) addBox(pos, nor, mx + t * L, y + 0.025, mz, 0.05, 0.025, W);
      }
      const cost = (pos.length / 9) * o.instanceMatrix.count;
      if (spent + cost > CAP.cars) continue;
      spent += cost;
      const mesh = new Instanced(geometry(pos, nor), new Standard({ color: 0x141414, roughness: 0.65, metalness: 0.25 }), o.instanceMatrix.count);
      mesh.instanceMatrix = o.instanceMatrix; // moves with the car, no per-frame copying
      mesh.count = o.count;
      mesh.name = "fx-detail-car";
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      o.add(mesh);
      shared.add(o.instanceMatrix);
      cars.push({ src: o, mesh });
    }
    tris.cars = Math.round(spent);
  }

  // ---------- driver ----------
  function build() {
    // one task per frame; railings come before windows so windows can avoid balconies
    for (const [name, fn] of [["rails", railings], ["windows", windows], ["trees", trees], ["fort", fort], ["bridge", bridge]]) {
      if (done[name]) continue;
      try { done[name] = fn(); } catch (e) { done[name] = true; console.warn("detail " + name + " skipped:", e.message); }
      if (done[name]) return true;
    }
    return false;
  }

  let reported = false;
  return {
    frame(t, dt, ready) {
      if (!ready) return;
      // the two comparison views belong to the old-city scene
      const place = /(?:^|[#&])place=([\w-]+)/.exec(location.hash)?.[1] || new URLSearchParams(location.search).get("place");
      if (place && place !== "oldcity") {
        for (const m of groups) m.visible = false;
        return;
      }
      for (const c of cars) c.mesh.count = c.src.count;
      if ((cull -= dt) <= 0) {
        cull = 0.4;
        for (const m of groups) {
          const s = m.boundingSphere;
          m.visible = !s || camera.position.distanceTo(s.center) - s.radius < (LOW ? 140 : 230);
        }
        for (const c of cars) c.mesh.visible = camera.position.y < 90;
      }
      if (tries > 60 || (wait -= dt) > 0) return;
      // props and traffic arrive after the loader closes, so keep looking for a while
      if (build()) { wait = 0; return; }
      wait = 1;
      tries++;
      try { dressCars(); } catch (e) { console.warn("detail cars skipped:", e.message); }
      if (!reported && tries >= 8) {
        reported = true;
        console.info("detail triangles (" + quality + "): " + JSON.stringify(tris));
      }
    },
  };
}

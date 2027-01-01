// Real ground for any place that has terrain/<place>_terrain.json + .bin (16-bit heights, metres, 0 = the
// place's origin landmark). Replaces the flat baked `Ground` mesh with a tiled height mesh, and for places whose
// river runs in a valley adds bridge piers down to the riverbed. Heights come from Copernicus DEM GLO-30
// (credit in CREDITS.md). Place-agnostic: a place that is not listed in terrain/index.json is left unchanged.
//
// The walking surface used by sn() (people, walk mode, camera, guide) is `terrain` in each place's wada_map.json,
// written by the same offline bake, so it matches this mesh (plus bridge decks over the river).

const TILE = 32; // cells per tile edge (256 m at 8 m cells), so off-screen tiles are culled

export function initTerrainGround(T, { scene, renderer, place, dir = "", ground }) {
  const state = { mesh: null, ready: false, H: null, meta: null };
  const key = place || "oldcity";
  const low = (() => { try { return window.__river?.quality === "low" || matchMedia("(pointer: coarse)").matches; } catch { return false; } })();

  const load = async () => {
    // terrain/index.json lists the places that have a terrain file, so other places make no failing requests
    const ix = await fetch("terrain/index.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!ix?.places?.includes(key)) return;
    const r = await fetch(`terrain/${key}_terrain.json`);
    if (!r.ok) return;
    const meta = await r.json();
    const bin = await fetch(`terrain/${key}_terrain.bin`);
    if (!bin.ok) return;
    const raw = new Uint16Array(await bin.arrayBuffer());
    const H = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) H[i] = meta.min + (raw[i] / 65535) * (meta.max - meta.min);
    state.H = H; state.meta = meta;
    build(meta, H);
  };

  const findOldGround = () => {
    let g = null;
    scene.traverse((o) => { if (o.isMesh && (o.name === "Ground" || o.parent?.name === "Ground")) g = o; });
    return g;
  };

  function build(meta, H) {
    const { x0, z0, cell, nx, nz } = meta;
    const W = meta.water ?? -1e9;
    const hb = (u, v) => { // bilinear in cell units
      u = Math.max(0, Math.min(nx - 1.001, u)); v = Math.max(0, Math.min(nz - 1.001, v));
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
      return (H[j * nx + i] * (1 - a) + H[j * nx + i + 1] * a) * (1 - b) + (H[(j + 1) * nx + i] * (1 - a) + H[(j + 1) * nx + i + 1] * a) * b;
    };
    const old = findOldGround();
    let mat = old?.material;
    if (!mat) mat = new T.MeshStandardMaterial({ color: 0x9c8a72, roughness: 0.96 });
    const group = new T.Group(); group.name = "Ground_Terrain";
    // keep the old ground's tint (its vertex colours carry the base colour)
    let tint = [1, 1, 1, 1];
    const oc = old?.geometry?.attributes?.color;
    if (oc) {
      tint = [0, 0, 0, 0];
      for (let k = 0; k < oc.count; k++) { tint[0] += oc.getX(k); tint[1] += oc.getY(k); tint[2] += oc.getZ(k); tint[3] += oc.itemSize > 3 ? oc.getW(k) : 1; }
      tint = tint.map((v) => v / oc.count);
    }
    const surf = surfaces(meta, hb, tint);
    // micro relief on the steep river banks only (where nobody walks), so close up they are not glass-smooth
    const relief = (u, v, h) => { const x = x0 + u * cell, z = z0 + v * cell, above = h - W; if (above > 12 || above < 0.6) return 0; const sl = Math.hypot(hb(u + 0.5, v) - hb(u - 0.5, v), hb(u, v + 0.5) - hb(u, v - 0.5)) / cell; return -0.45 * smooth(0.12, 0.3, sl) * smooth(12, 8, above) * fbm(x / 3.1, z / 3.1); };
    for (let tj = 0; tj < nz - 1; tj += TILE) for (let ti = 0; ti < nx - 1; ti += TILE) {
      const i1 = Math.min(ti + TILE, nx - 1), j1 = Math.min(tj + TILE, nz - 1);
      // river valley tiles get 4 m detail (8 m on low quality); the flat city keeps 8 m (16 m on low)
      let tmin = Infinity;
      for (let j = tj; j <= j1; j += 2) for (let i = ti; i <= i1; i += 2) tmin = Math.min(tmin, H[j * nx + i]);
      const step = (tmin < W + 16 ? 0.5 : 1) * (low ? 2 : 1);
      const cols = [], rows = [];
      for (let i = ti; i < i1; i += step) cols.push(i); cols.push(i1);
      for (let j = tj; j < j1; j += step) rows.push(j); rows.push(j1);
      const cw = cols.length, pos = [], col = [], idx = [];
      for (const j of rows) for (const i of cols) { const h = hb(i, j); pos.push(x0 + i * cell, h + relief(i, j, h), z0 + j * cell); col.push(...surf(i, j)); }
      for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < cw - 1; c++) {
        const a = r * cw + c, b = a + 1, d = a + cw, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
      // skirt: hides cracks between tiles of different detail and the edge of the map
      const rim = [];
      for (let c = 0; c < cw; c++) rim.push(c);
      for (let r = 1; r < rows.length; r++) rim.push(r * cw + cw - 1);
      for (let c = cw - 2; c >= 0; c--) rim.push((rows.length - 1) * cw + c);
      for (let r = rows.length - 2; r > 0; r--) rim.push(r * cw);
      rim.push(0);
      const base = pos.length / 3;
      for (let k = 0; k < rim.length; k++) {
        const v = rim[k];
        pos.push(pos[v * 3], pos[v * 3 + 1] - 6, pos[v * 3 + 2]); col.push(col[v * 4], col[v * 4 + 1], col[v * 4 + 2], col[v * 4 + 3]);
        if (k) { const a = rim[k - 1], b = v, c2 = base + k - 1, d2 = base + k; idx.push(a, c2, b, b, c2, d2); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(col, 4));
      g.setIndex(idx);
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new T.Mesh(g, mat);
      m.name = "Ground_Terrain_Tile"; m.receiveShadow = true; m.castShadow = false; m.renderOrder = old?.renderOrder || 0;
      group.add(m);
    }
    if (old) { old.visible = false; old.parent?.name === "Ground" && (old.parent.visible = false); }
    scene.add(group);
    state.mesh = group;
    if (meta.water !== undefined || meta.water_levels) addPiers(meta, H);
    try { addRocks(meta, H); } catch (e) { console.warn("terrain rocks skipped:", e); }
    state.ready = true;
    if (renderer) renderer.shadowMap.needsUpdate = true;
    console.info(`terrain: ${key} ground ${nx}x${nz} @ ${cell} m, ${group.children.length} tiles, ${meta.min.toFixed(1)}..${meta.max.toFixed(1)} m`);
  }

  // ---- surfaces: Deccan basalt country. Chosen per vertex by slope, height above the river and noise, so
  // edges are never straight. Colours are linear RGB multiplied into the old ground material (which keeps its
  // own texture detail, dust and night lighting).
  const lin = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((c) => Math.pow(c / 255, 2.2));
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  const fbm = (x, z) => vnoise(x, z) * 0.5 + vnoise(x * 2.03 + 17, z * 2.03 - 9) * 0.3 + vnoise(x * 4.1 - 31, z * 4.1 + 5) * 0.2;
  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const C = {
    basalt: lin(0x4a4844), basaltDark: lin(0x33312e), soil: lin(0x564a3d), grass: lin(0x9a8b5c), olive: lin(0x6e6a40),
    mud: lin(0x3a3125), wet: lin(0x2c2720),
  };
  function surfaces(meta, g, tint) {
    const { x0, z0, cell } = meta;
    const W = meta.water ?? (meta.water_levels?.length ? Math.min(...meta.water_levels.filter(Number.isFinite)) : -1e9);
    // colours are relative to the old ground tint (the material multiplies them), so normalise by it
    const t3 = [tint[0] || 1, tint[1] || 1, tint[2] || 1];
    const rel = (c) => [c[0] / t3[0] * 0.92, c[1] / t3[1] * 0.92, c[2] / t3[2] * 0.92];
    const P = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, rel(v)]));
    return (i, j) => {
      const x = x0 + i * cell, z = z0 + j * cell, h = g(i, j);
      const sx = (g(i + 1, j) - g(i - 1, j)) / (2 * cell), sz = (g(i, j + 1) - g(i, j - 1)) / (2 * cell);
      const slope = Math.hypot(sx, sz);
      const n1 = fbm(x / 60, z / 60), n2 = fbm(x / 13 + 40, z / 13 - 20), n3 = fbm(x / 3.7 - 11, z / 3.7 + 23);
      const above = h - W; // metres above the river
      let c = [1, 1, 1];
      // city ground: dusty, with large soft patches so it never reads as one flat colour
      c = mix3(c, mix3([0.86, 0.84, 0.8], [1.08, 1.04, 0.97], n1), 1);
      c = mix3(c, P.soil, smooth(0.62, 0.8, n2) * 0.35);
      // river valley: dry grass and soil on the gentle bank slopes, basalt where it is steep, mud at the water
      const valley = smooth(16, 9, above);
      if (valley > 0) {
        const grassy = mix3(P.grass, P.olive, smooth(0.35, 0.7, n2));
        let v = mix3(grassy, P.soil, smooth(0.55, 0.75, n1 + (1 - smooth(0.05, 0.2, slope)) * 0.1));
        v = mix3(v, n2 > 0.5 ? P.basalt : P.basaltDark, smooth(0.18, 0.38, slope + (n2 - 0.5) * 0.2));
        v = mix3(v, P.mud, smooth(3.2, 1.2, above + (n1 - 0.5) * 1.5));
        v = mix3(v, P.wet, smooth(1.1, 0.2, above));
        // fine speckle: stones, dry tufts and darker earth at a few metres
        v = mix3(v, n3 > 0.5 ? P.basaltDark : P.grass, smooth(0.62, 0.8, Math.abs(n3 - 0.5) * 2 + 0.3) * 0.35);
        c = mix3(c, v, valley);
      } else {
        // steep cuts elsewhere in town (rare) still show rock
        c = mix3(c, P.basalt, smooth(0.45, 0.7, slope) * 0.8);
      }
      return [c[0] * (tint[0] || 1), c[1] * (tint[1] || 1), c[2] * (tint[2] || 1), tint[3] ?? 1];
    };
  }

  // ---- basalt rocks: a few shapes repeated with InstancedMesh, clustered on steep bank slopes and along the
  // water, each sunk 10-30% into the ground
  function rockGeometry(seed) {
    const g = new T.BufferGeometry();
    // low-poly boulder: a squashed, jittered octahedron subdivided once
    const base = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    let tris = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
    let v = base.map((p) => p.slice());
    const mid = new Map();
    const m = (a, b) => { const k = a < b ? a + "_" + b : b + "_" + a; if (!mid.has(k)) { const p = v[a].map((c, n) => (c + v[b][n]) / 2), l = Math.hypot(...p); v.push(p.map((c) => c / l)); mid.set(k, v.length - 1); } return mid.get(k); };
    for (let it = 0; it < 2; it++) { const nt = []; for (const [a, b, c] of tris) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); nt.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); } tris = nt; mid.clear(); }
    const r = (k) => hash(seed * 13.7 + k, seed * 3.1 - k);
    const sx = 0.8 + r(1) * 0.6, sy = 0.45 + r(2) * 0.35, sz = 0.7 + r(3) * 0.5;
    v = v.map((p, n) => { const j = 0.78 + 0.44 * r(n + 10); let y = p[1] * sy * j; if (p[1] > 0.55) y = sy * (0.55 + (p[1] - 0.55) * 0.35); return [p[0] * sx * j, y, p[2] * sz * j]; });
    const pos = [];
    for (const [a, b, c] of tris) pos.push(...v[a], ...v[b], ...v[c]);
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }
  function addRocks(meta, H) {
    if (!T.InstancedMesh || !T.Matrix4) return;
    const { x0, z0, cell, nx, nz } = meta;
    const lv = (meta.water_levels || []).filter(Number.isFinite);
    const W = meta.water ?? (lv.length ? Math.min(...lv) : -1e9);
    const g = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
    const max = low ? 450 : 1400, shapes = 6, picks = [];
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const h = g(i, j), above = h - W;
      const slope = Math.hypot(g(i + 1, j) - g(i - 1, j), g(i, j + 1) - g(i, j - 1)) / (2 * cell);
      if ((above > 14 && slope < 0.3) || above < -0.2) continue; // river banks, or steep hillsides anywhere
      const x = x0 + i * cell, z = z0 + j * cell;
      const cluster = fbm(x / 35, z / 35);
      const want = (slope > 0.3 ? 0.9 : 0) + (above < 2.5 ? 0.5 : 0) - (1 - cluster) * 1.1;
      if (want <= 0) continue;
      const n = Math.min(6, Math.round(want * 5 * (0.5 + hash(x, z))));
      for (let k = 0; k < n; k++) picks.push([x + (hash(x + k, z) - 0.5) * cell * 1.6, z + (hash(x, z + k) - 0.5) * cell * 1.6, hash(x * 3 + k, z * 7)]);
    }
    if (!picks.length) return;
    // keep the most clustered ones if there are too many
    for (let k = picks.length - 1; k > 0; k--) { const r = Math.floor(hash(k, picks.length) * (k + 1)); [picks[k], picks[r]] = [picks[r], picks[k]]; }
    picks.length = Math.min(picks.length, max);
    const hAt = (x, z) => {
      let u = Math.max(0, Math.min(nx - 1.001, (x - x0) / cell)), v = Math.max(0, Math.min(nz - 1.001, (z - z0) / cell));
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
      return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
    };
    const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, flatShading: true });
    const M = new T.Matrix4(), group = new T.Group(); group.name = "Ground_Rocks";
    const per = Array.from({ length: shapes }, () => []);
    picks.forEach((p, n) => per[n % shapes].push(p));
    const dark = lin(0x3c3833), warm = lin(0x5a5249), light = lin(0x6c665d);
    per.forEach((list, s) => {
      if (!list.length) return;
      const im = new T.InstancedMesh(rockGeometry(s + 1), mat, list.length);
      im.name = "Ground_Rocks_" + s;
      list.forEach(([x, z, r], k) => {
        const size = 0.35 + Math.pow(r, 2.2) * 2.2; // mostly small stones, a few big boulders
        const sink = size * (0.1 + 0.2 * hash(x, k)) ;
        const y = hAt(x, z) - sink;
        const a = hash(z, x) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), sc = size;
        M.set(ca * sc, 0, sa * sc, x, 0, sc * (0.8 + 0.4 * hash(k, z)), 0, y, -sa * sc, 0, ca * sc, z, 0, 0, 0, 1);
        im.setMatrixAt(k, M);
        if (im.setColorAt && T.Color) {
          const t = hash(x * 1.7, z * 2.3), c = t < 0.5 ? mix3(dark, warm, t * 2) : mix3(warm, light, (t - 0.5) * 2);
          im.setColorAt(k, new T.Color(c[0], c[1], c[2]));
        }
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = !low; im.receiveShadow = true;
      im.computeBoundingSphere?.();
      group.add(im);
    });
    scene.add(group);
    console.info(`terrain: ${picks.length} basalt rocks`);
  }

  // Bridge piers from the riverbed to the deck, for road bridges that cross the carved river.
  function addPiers(meta, H) {
    const map = window.__wadaMap?.();
    const walk = window.__groundH;
    if (!map || !walk) return;
    // one level per water polygon (meta.water_levels, same order as map.water) or a single meta.water
    const levels = meta.water_levels;
    const rivers = (map.water || []).map((w, k) => ({ w, lv: levels ? levels[k] : meta.water })).filter((r) => r.w.length >= 6 && Number.isFinite(r.lv));
    const inPoly = (x, z, p) => {
      let c = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
        if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
      return c;
    };
    const wetAt = (x, z) => rivers.find((r) => inPoly(x, z, r.w));
    const pos = [], nrm = [];
    const box = (cx, cz, ux, uz, len, wid, y0, y1) => {
      const vx = -uz, vz = ux, hl = len / 2, hw = wid / 2;
      const P = (a, b, y) => [cx + ux * a + vx * b, y, cz + uz * a + vz * b];
      const c = [P(-hl, -hw, y0), P(hl, -hw, y0), P(hl, hw, y0), P(-hl, hw, y0), P(-hl, -hw, y1), P(hl, -hw, y1), P(hl, hw, y1), P(-hl, hw, y1)];
      const faces = [[0, 1, 5, 4, [vx * -1, 0, vz * -1]], [1, 2, 6, 5, [ux, 0, uz]], [2, 3, 7, 6, [vx, 0, vz]], [3, 0, 4, 7, [-ux, 0, -uz]], [4, 5, 6, 7, [0, 1, 0]]];
      for (const [a, b, cc, d, n] of faces) for (const k of [a, b, cc, a, cc, d]) { pos.push(...c[k]); nrm.push(...n); }
    };
    let n = 0, nd = 0;
    // visible ground (this mesh) in world metres
    const { x0, z0, cell, nx, nz } = meta;
    const gnd = (x, z) => {
      const u = Math.max(0, Math.min(nx - 1.001, (x - x0) / cell)), v = Math.max(0, Math.min(nz - 1.001, (z - z0) / cell));
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
      return (H[j * nx + i] * (1 - a) + H[j * nx + i + 1] * a) * (1 - b) + (H[(j + 1) * nx + i] * (1 - a) + H[(j + 1) * nx + i + 1] * a) * b;
    };
    // Deck slab bank to bank: along a road that crosses the water, every stretch where the walking surface
    // (traffic, people) stands above the visible ground gets a concrete deck under it with low parapets, so no
    // bridge stops short of a bank whatever the old model's deck covered.
    const deckPos = [], deckNrm = [];
    const slab = (ax, az, bx, bz, ya, yb, w) => {
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.2) return;
      const ux = (bx - ax) / L, uz = (bz - az) / L, vx = -uz, vz = ux, hw = w / 2;
      const quad = (p, q, r, s2, nn) => { for (const k of [p, q, r, p, r, s2]) { deckPos.push(...k); deckNrm.push(...nn); } };
      const P = (s, o, dy) => [ax + ux * s + vx * o, (ya + (yb - ya) * (s / L)) + dy, az + uz * s + vz * o];
      const part = (o0, o1, d0, d1) => { // a long box across [o0,o1], heights d0..d1 below/above the walk line
        quad(P(0, o0, d1), P(L, o0, d1), P(L, o1, d1), P(0, o1, d1), [0, 1, 0]);
        quad(P(0, o0, d0), P(0, o1, d0), P(L, o1, d0), P(L, o0, d0), [0, -1, 0]);
        quad(P(0, o0, d0), P(L, o0, d0), P(L, o0, d1), P(0, o0, d1), [-vx, 0, -vz]);
        quad(P(0, o1, d0), P(0, o1, d1), P(L, o1, d1), P(L, o1, d0), [vx, 0, vz]);
      };
      part(-hw, hw, -1.25, -0.07);               // deck
      part(-hw - 0.35, -hw, -1.25, 0.95);        // parapets
      part(hw, hw + 0.35, -1.25, 0.95);
    };
    for (const r of map.roads) {
      if (r[5] !== 0 && r[5] !== 1) continue; // roads and footpaths
      const [ax, az, bx, bz, w] = r, L = Math.hypot(bx - ax, bz - az);
      if (L < 2) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, S = [];
      for (let s = 0; s <= L; s += 1) S.push(s);
      if (S[S.length - 1] < L) S.push(L);
      const up = S.map((s) => walk(ax + ux * s, az + uz * s) - gnd(ax + ux * s, az + uz * s) > 0.6);
      const wet = S.map((s) => !!wetAt(ax + ux * s, az + uz * s));
      if (!wet.some(Boolean)) continue;
      for (let k = 0; k < S.length;) {
        if (!up[k]) { k++; continue; }
        let e = k; while (e + 1 < S.length && up[e + 1]) e++;
        let anyWet = false; for (let q = k; q <= e; q++) anyWet ||= wet[q];
        if (anyWet) {
          const s0 = Math.max(0, S[k] - 1.5), s1 = Math.min(L, S[e] + 1.5); // reach into the bank a little
          for (let s = s0; s < s1; s += 6) {
            const t = Math.min(s + 6.1, s1), xa = ax + ux * s, za = az + uz * s, xb = ax + ux * t, zb = az + uz * t;
            slab(xa, za, xb, zb, walk(xa, za), walk(xb, zb), Math.max(w, 2) + 0.6); nd++;
          }
        }
        k = e + 1;
      }
    }
    if (deckPos.length) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(deckPos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(deckNrm, 3));
      const dm = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x8d877c, roughness: 0.9 }));
      dm.name = "Bridge_Decks"; dm.castShadow = dm.receiveShadow = true;
      scene.add(dm);
      console.info(`terrain: ${nd} deck pieces bank to bank`);
    }
    for (const r of map.roads) {
      if (r[5] !== 0) continue;
      const [ax, az, bx, bz, w] = r, L = Math.hypot(bx - ax, bz - az);
      if (L < 4) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      // piers every ~22 m along the part of the road over water
      for (let s = 11; s < L; s += 22) {
        const x = ax + ux * s, z = az + uz * s;
        const hit = wetAt(x, z);
        if (!hit) continue;
        const bed = hit.lv - 2.5, deck = walk(x, z);
        if (deck - bed < 4) continue;
        // pier wall across the road, with a pointed cutwater shape approximated by a narrower nose block
        box(x, z, -uz, ux, w + 1.2, 1.8, bed, deck - 0.9);
        box(x, z, -uz, ux, w + 2.4, 2.4, deck - 1.5, deck - 0.75);
        n++;
      }
    }
    if (!pos.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3));
    const mat = new T.MeshStandardMaterial({ color: 0x6d675c, roughness: 0.93 });
    const m = new T.Mesh(g, mat); m.name = "Bridge_Piers"; m.castShadow = m.receiveShadow = true;
    scene.add(m);
    console.info(`terrain: ${n} bridge piers`);
  }

  load().catch((e) => console.warn("terrain ground skipped:", e));
  return {
    get ready() { return state.ready; },
    height(x, z) {
      const m = state.meta, H = state.H;
      if (!m) return 0;
      let u = (x - m.x0) / m.cell, v = (z - m.z0) / m.cell;
      u = Math.max(0, Math.min(m.nx - 1.001, u)); v = Math.max(0, Math.min(m.nz - 1.001, v));
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, nx = m.nx;
      return (H[j * nx + i] * (1 - a) + H[j * nx + i + 1] * a) * (1 - b) + (H[(j + 1) * nx + i] * (1 - a) + H[(j + 1) * nx + i + 1] * a) * b;
    },
  };
}

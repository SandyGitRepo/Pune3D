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
    const step = low ? 2 : 1;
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
    const at = (i, j) => H[Math.min(j, nz - 1) * nx + Math.min(i, nx - 1)];
    for (let tj = 0; tj < nz - 1; tj += TILE) for (let ti = 0; ti < nx - 1; ti += TILE) {
      const i1 = Math.min(ti + TILE, nx - 1), j1 = Math.min(tj + TILE, nz - 1);
      const cols = [], rows = [];
      for (let i = ti; i < i1; i += step) cols.push(i); cols.push(i1);
      for (let j = tj; j < j1; j += step) rows.push(j); rows.push(j1);
      const cw = cols.length, pos = [], col = [], idx = [];
      for (const j of rows) for (const i of cols) { pos.push(x0 + i * cell, at(i, j), z0 + j * cell); col.push(...tint); }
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
        pos.push(pos[v * 3], pos[v * 3 + 1] - 6, pos[v * 3 + 2]); col.push(...tint);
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
    if (meta.water !== undefined && key === "oldcity") addPiers(meta, H);
    state.ready = true;
    if (renderer) renderer.shadowMap.needsUpdate = true;
    console.info(`terrain: ${key} ground ${nx}x${nz} @ ${cell} m, ${group.children.length} tiles, ${meta.min.toFixed(1)}..${meta.max.toFixed(1)} m`);
  }

  // Bridge piers from the riverbed to the deck, for road bridges that cross the carved river.
  function addPiers(meta, H) {
    const map = window.__wadaMap?.();
    const walk = window.__groundH;
    if (!map || !walk) return;
    const rivers = (map.water || []).filter((w) => w.length >= 20);
    const inPoly = (x, z, p) => {
      let c = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
        if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
      return c;
    };
    const wet = (x, z) => rivers.some((p) => inPoly(x, z, p));
    const bed = meta.water - 2.5;
    const pos = [], nrm = [];
    const box = (cx, cz, ux, uz, len, wid, y0, y1) => {
      const vx = -uz, vz = ux, hl = len / 2, hw = wid / 2;
      const P = (a, b, y) => [cx + ux * a + vx * b, y, cz + uz * a + vz * b];
      const c = [P(-hl, -hw, y0), P(hl, -hw, y0), P(hl, hw, y0), P(-hl, hw, y0), P(-hl, -hw, y1), P(hl, -hw, y1), P(hl, hw, y1), P(-hl, hw, y1)];
      const faces = [[0, 1, 5, 4, [vx * -1, 0, vz * -1]], [1, 2, 6, 5, [ux, 0, uz]], [2, 3, 7, 6, [vx, 0, vz]], [3, 0, 4, 7, [-ux, 0, -uz]], [4, 5, 6, 7, [0, 1, 0]]];
      for (const [a, b, cc, d, n] of faces) for (const k of [a, b, cc, a, cc, d]) { pos.push(...c[k]); nrm.push(...n); }
    };
    let n = 0;
    for (const r of map.roads) {
      if (r[5] !== 0) continue;
      const [ax, az, bx, bz, w] = r, L = Math.hypot(bx - ax, bz - az);
      if (L < 4) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      // piers every ~22 m along the part of the road over water
      for (let s = 11; s < L; s += 22) {
        const x = ax + ux * s, z = az + uz * s;
        if (!wet(x, z)) continue;
        const deck = walk(x, z);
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

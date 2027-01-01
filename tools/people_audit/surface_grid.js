// In-page helper: vertical ray queries against the walkable meshes of the loaded place, via a 2D triangle grid.
// window.__surf.build() then window.__surf.hits(x, z) -> [{y, ny, water, name}] sorted top first.
window.__surf = (() => {
  const WALK = /^(Ground_Terrain_Tile|City_Roads|City_Green|City_Ground|City_Plinths|City_StreetDetails_Flyovers|Grounds_(Street|Temples|Palace|Amphitheatre|Fountains)|Gate_Steps|Market_(Bridge|RamMandir)|Metro_Entrances|Old_|River_Banks|Bridge_Piers|Bridge_Decks|Railway_Platforms)/;
  const HD = /(_HD|^HD_|Shaniwar|Dagdusheth|AgaKhan|Aga_Khan|Shinde|Parvati_Temples)/;
  const PROP = /(umbrella|parasol|canopy|awning|tarp|cloth|roof|dome|shikhara|spire|kalash|flag|mast|lamp|bulb|car\d|bike|bus|auto|scooter|truck|(?<![a-z])tin|sheet|shade|banner|sign|marigold|garland|leaf|(?<!s)tree|cable|wire)/i;
  const CELL = 4;
  let P = null, NY = null, TN = [], names = [], grid = new Map(), ntri = 0;
  const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const anc = (o, re) => { for (let p = o; p; p = p.parent) if (re.test(p.name || '')) return true; return false; };
  function build() {
    const scene = window.__wadaScene; scene.updateMatrixWorld(true);
    const ms = [];
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !visible(o)) return;
      const nm = o.name || '', pn = o.parent?.name || '';
      const water = /^City_Water/.test(nm) || /^City_Water/.test(pn);
      if (!water && !/^Ground_/.test(nm) && PROP.test(nm)) return; // umbrellas, awnings, roofs, vehicles, cloth: never stood on
      if (water || WALK.test(nm) || WALK.test(pn) || anc(o, HD)) ms.push({ o, water, name: (WALK.test(nm) ? nm : pn || nm).replace(/_\d+$/, '') });
    });
    let tot = 0; for (const m of ms) { const g = m.o.geometry; tot += g.index ? g.index.count / 3 : g.attributes.position.count / 3; }
    P = new Float32Array(tot * 9); NY = new Float32Array(tot); TN = new Uint16Array(tot); names = [];
    const v = new window.__V3(); let t = 0;
    for (const m of ms) {
      const g = m.o.geometry, pa = g.attributes.position, ix = g.index, n = ix ? ix.count : pa.count;
      let ni = names.indexOf(m.name + (m.water ? '#W' : '')); if (ni < 0) { ni = names.length; names.push(m.name + (m.water ? '#W' : '')); }
      const wp = new Float32Array(pa.count * 3);
      for (let k = 0; k < pa.count; k++) { v.fromBufferAttribute(pa, k).applyMatrix4(m.o.matrixWorld); wp[k * 3] = v.x; wp[k * 3 + 1] = v.y; wp[k * 3 + 2] = v.z; }
      for (let k = 0; k < n; k += 3) {
        const a = ix ? ix.getX(k) : k, b = ix ? ix.getX(k + 1) : k + 1, c = ix ? ix.getX(k + 2) : k + 2;
        const o = t * 9;
        P[o] = wp[a * 3]; P[o + 1] = wp[a * 3 + 1]; P[o + 2] = wp[a * 3 + 2];
        P[o + 3] = wp[b * 3]; P[o + 4] = wp[b * 3 + 1]; P[o + 5] = wp[b * 3 + 2];
        P[o + 6] = wp[c * 3]; P[o + 7] = wp[c * 3 + 1]; P[o + 8] = wp[c * 3 + 2];
        const ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], wx = P[o + 6] - P[o], wy = P[o + 7] - P[o + 1], wz = P[o + 8] - P[o + 2];
        const nx = uy * wz - uz * wy, nyy = uz * wx - ux * wz, nz = ux * wy - uy * wx, ln = Math.hypot(nx, nyy, nz);
        if (ln < 1e-9) continue;
        NY[t] = Math.abs(nyy) / ln; TN[t] = ni;
        const x0 = Math.floor(Math.min(P[o], P[o + 3], P[o + 6]) / CELL), x1 = Math.floor(Math.max(P[o], P[o + 3], P[o + 6]) / CELL);
        const z0 = Math.floor(Math.min(P[o + 2], P[o + 5], P[o + 8]) / CELL), z1 = Math.floor(Math.max(P[o + 2], P[o + 5], P[o + 8]) / CELL);
        if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4000) continue;
        for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const key = i * 100003 + j; let L = grid.get(key); if (!L) grid.set(key, L = []); L.push(t); }
        t++;
      }
    }
    ntri = t;
    return { meshes: ms.length, tris: t, names };
  }
  function hits(x, z) {
    const L = grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)); const out = [];
    if (!L) return out;
    for (const t of L) {
      const o = t * 9, ax = P[o], az = P[o + 2], bx = P[o + 3], bz = P[o + 5], cx = P[o + 6], cz = P[o + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const nm = names[TN[t]];
      out.push({ y: l1 * P[o + 1] + l2 * P[o + 4] + l3 * P[o + 7], ny: NY[t], water: nm.endsWith('#W'), name: nm });
    }
    out.sort((a, b) => b.y - a.y);
    return out;
  }
  return { build, hits };
})();

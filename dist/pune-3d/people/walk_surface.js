// Exact walking heights for people, baked offline from the rendered ground, roads, lawns, steps and bridge decks
// by tools/people_audit/bake_walk.js (one <place>/people_walk.bin + .json per place).
//
// Walkers: for every traffic-graph edge, heights every ~1 m along it at 5 lateral lanes (-o2,-o,0,o,o2).
// Standing/seated people: the height of the surface under each entry of wada_traffic.json `people`, or null where
// there is no walkable surface (river, arch tops, roofs), in which case that person is left out.
// ?walk=0 turns it off (old behaviour), which is also what the bake uses.
const W = { ok: false, still: null };
window.__wadaWalk = W;

let pending = null;
// fetch early (in parallel with wada_traffic.json); bindWalkSurface(G) attaches it once the graph exists
export function loadWalkSurface(dir) {
  W.ok = false; W.still = null; W.raw = null;
  if (new URLSearchParams(location.search).get("walk") === "0") return (pending = Promise.resolve(W));
  return (pending = Promise.all([fetch(dir + "people_walk.json"), fetch(dir + "people_walk.bin")])
    .then(async ([jr, br]) => { if (jr.ok && br.ok) W.raw = { meta: await jr.json(), buf: await br.arrayBuffer() }; return W; })
    .catch((e) => { console.warn("people walk skipped:", e); return W; }));
}

export function bindWalkSurface(G) {
  W.ok = false; W.still = null;
  const r = W.raw; if (!r || !G) return W;
  const { meta, buf } = r, ne = meta.edges;
  if (G.ea.length !== ne) { console.warn("people walk: graph changed, rebake"); return W; }
  W.still = meta.still || null;
  W.off = new Uint32Array(buf, 0, ne + 1);
  W.lane = new Float32Array(buf, (ne + 1) * 4, ne * 2);
  W.h = new Int16Array(buf, (ne + 1) * 4 + ne * 8, W.off[ne]);
  W.G = G; W.ok = true;
  console.info(`people walk: ${ne} edges, ${W.h.length} heights, ${Object.keys(W.still || {}).length} standing people`);
  return W;
}

// height of the walking surface on edge e, `along` metres from node ea towards eb, `lat` metres to the right
// (lateral vector (dz,-dx) of the ea->eb direction). NaN when not baked.
export function walkHeight(e, along, lat) {
  if (!W.ok) return NaN;
  const o0 = W.off[e], o1 = W.off[e + 1], n = (o1 - o0) / 5;
  if (n < 2) return NaN;
  const len = W.G.elen[e] || 1, u = Math.max(0, Math.min(n - 1.0001, (along / len) * (n - 1)));
  const a = W.lane[e * 2], b = W.lane[e * 2 + 1], L = [-b, -a, 0, a, b];
  let k = 0; const lt = Math.max(-b, Math.min(b, lat));
  while (k < 3 && lt > L[k + 1]) k++;
  const f = (lt - L[k]) / ((L[k + 1] - L[k]) || 1), i = Math.floor(u), g = u - i;
  const H = W.h, p = o0 + i * 5 + k, q = p + 5;
  const h00 = H[p], h01 = H[p + 1], h10 = H[q], h11 = H[q + 1];
  if (h00 === -32768 || h01 === -32768 || h10 === -32768 || h11 === -32768) return NaN;
  return ((h00 * (1 - f) + h01 * f) * (1 - g) + (h10 * (1 - f) + h11 * f) * g) / 100;
}
window.__wadaWalkH = walkHeight;

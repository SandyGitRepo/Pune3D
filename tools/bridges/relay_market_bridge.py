# Old city: re-lay the Market_Bridge deck (the bridge by PMC Bhavan) from its flat original. The terrain bake
# moved every vertex below y=1 to the visible ground, so the deck's underside and end slabs were dragged down
# the river bank and onto the river wall. Here the whole deck follows the walking surface rigidly, and only the
# pier feet go down to the riverbed (or into the ground on the banks).
#   python3 tools/bridges/relay_market_bridge.py <flat wada_market.glb.txt> dist/pune-3d
import sys, json, os, base64, struct, numpy as np
FLAT, D = sys.argv[1], sys.argv[2]
src = open(os.path.join(D, 'terrain/bake_oldcity.py')).read()
exec(src.split("# ---------- GLB rewriting ----------")[1].split("DRAPE =")[0])
mp = json.load(open(D + '/wada_map.json')); t = mp['terrain']
meta = json.load(open(D + '/terrain/oldcity_terrain.json'))
Hw = np.array(t['h'], float).reshape(t['nz'], t['nx'])
Hg = (np.fromfile(D + '/terrain/oldcity_terrain.bin', dtype='<u2') / 65535 * (meta['max'] - meta['min']) + meta['min']).reshape(meta['nz'], meta['nx'])
def S(G, x, z):
    u = np.clip((x - t['x0']) / t['cell'], 0, t['nx'] - 1.001); v = np.clip((z - t['z0']) / t['cell'], 0, t['nz'] - 1.001)
    i = u.astype(int); j = v.astype(int); a = u - i; b = v - j
    return (G[j, i] * (1 - a) + G[j, i + 1] * a) * (1 - b) + (G[j + 1, i] * (1 - a) + G[j + 1, i + 1] * a) * b
W = meta['water']
po, bo, jo, jlo, bso = load_glb(FLAT); fn = os.path.join(D, 'wada_market.glb.txt'); pre, b, j, jl, bs = load_glb(fn)
for no, node in zip(jo['nodes'], j['nodes']):
    if node.get('name') != 'Market_Bridge': continue
    To = np.array(no.get('translation', [0, 0, 0]), float); So = no.get('scale', [1, 1, 1])[0]
    T = np.array(node['translation'], float); Sc = node['scale'][0]; news = []; c = 0.7  # parapet tops (prim 1) sit 0.7 m above the walk line
    for k, (p0, p) in sorted(enumerate(zip(jo['meshes'][no['mesh']]['primitives'], j['meshes'][node['mesh']]['primitives'])), key=lambda e: -e[0]):
        _, ao = acc_view(bo, jo, bso, p0['attributes']['POSITION']); a, arr = acc_view(b, j, bs, p['attributes']['POSITION'])
        Po = To + So * np.maximum(ao.astype(np.int32) / 32767, -1); P = T + Sc * np.maximum(arr.astype(np.int32) / 32767, -1)
        x, y, z = Po[:, 0], Po[:, 1], Po[:, 2]
        hw = S(Hw, x, z)
        top = y >= 1.0
        if top.any(): c = float(np.median(P[top, 1] - y[top] - hw[top]))
        ny = y + hw + c                                     # rigid deck on the walking surface
        foot = y < y.min() + 0.5 if k == 0 else np.zeros(len(y), bool)   # pier feet (prim 0 = piers)
        g = S(Hg, x, z)
        ny = np.where(foot, np.where(g < W + 0.3, W - 2.5, g - 0.5), ny)
        print('prim', k, 'offset c %.2f' % c, 'feet', int(foot.sum()), 'y', ny.min().round(1), ny.max().round(1))
        P2 = P.copy(); P2[:, 1] = ny; news.append((arr, a, P2))
    allp = np.concatenate([n[2] for n in news]); lo, hi = allp.min(0), allp.max(0)
    T2 = (lo + hi) / 2; S2 = float(max((hi - lo).max() / 2, 1e-3)) * 1.00002
    for arr, a, P2 in news:
        q2 = np.clip(np.round((P2 - T2) / S2 * 32767), -32767, 32767).astype(np.int16)
        arr[:, :] = q2; a['min'] = [int(v) for v in q2.min(0)]; a['max'] = [int(v) for v in q2.max(0)]
    node['translation'] = [float(v) for v in T2]; node['scale'] = [S2, S2, S2]
save_glb(fn, pre, b, j, jl, bs)
print('saved', fn)

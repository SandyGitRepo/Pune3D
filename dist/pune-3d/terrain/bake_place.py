"""Bake real terrain into one of the other Pune3D places (not the old city, which has bake_oldcity.py).

Run from the repo root, once per place, on the ORIGINAL files of that place (as on main):
  python3 -I dist/pune-3d/terrain/bake_place.py <place> <src_dir> <out_dir>
    place    e.g. south; terrain/<place>_terrain.json/.bin must exist (make_place_terrain.py)
    src_dir  the place's original wada_*.glb.txt and JSON files
    out_dir  dist/pune-3d/<place>

Unlike the flat old city, some places (ftii, pashan, south, university) were built on hand-made hills, stored as
`terrain` in their wada_map.json. Everything is moved by (new height - old height), with the same rules as
bake_oldcity.py: buildings and objects as rigid blocks (lowest ground under the footprint), roads and lawns
draped, metro/bridges keep their deck over the river, water set to its own polygon's level, and the baked
Ground / Ground_Hills sunk out of sight (terrain_ground.js draws the new ground at runtime).
"""
import base64, json, struct, sys, os
import numpy as np
from scipy import ndimage as nd, interpolate
from PIL import Image, ImageDraw

PLACE, SRC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
HERE = os.path.dirname(os.path.abspath(__file__))
meta = json.load(open(os.path.join(HERE, PLACE + '_terrain.json')))
raw = np.fromfile(os.path.join(HERE, PLACE + '_terrain.bin'), dtype='<u2')
X0, Z0, CELL, NX, NZ = meta['x0'], meta['z0'], meta['cell'], meta['nx'], meta['nz']
Hg = (meta['min'] + raw.astype(np.float64) / 65535 * (meta['max'] - meta['min'])).reshape(NZ, NX)
gx = X0 + np.arange(NX) * CELL; gz = Z0 + np.arange(NZ) * CELL
GZ, GX = np.meshgrid(gz, gx, indexing='ij')
B = 50.0
mp = json.load(open(os.path.join(SRC, 'wada_map.json')))
OLD = mp.get('terrain')

def raster(polys, grow=0):
    im = Image.new('L', (NX, NZ), 0); d = ImageDraw.Draw(im)
    for w in polys:
        if len(w) >= 6: d.polygon([((w[i] - X0) / CELL, (w[i + 1] - Z0) / CELL) for i in range(0, len(w) - 1, 2)], fill=1)
    a = np.array(im, bool)
    return nd.binary_dilation(a, iterations=grow) if grow else a

# water: every polygon at its own level (from make_place_terrain.py)
levels = meta.get('water_levels') or []
lev = np.full((NZ, NX), np.nan)
for w, lv in zip(mp['water'], levels):
    if lv is None: continue
    r = raster([w]); lev[r] = np.where(np.isnan(lev[r]), lv, np.minimum(lev[r], lv))
wet = ~np.isnan(lev)
if wet.any():
    d_, ix = nd.distance_transform_edt(~wet, return_indices=True); dist = d_ * CELL; levn = lev[tuple(ix)]
else:
    dist = np.full((NZ, NX), 1e9); levn = np.zeros((NZ, NX))
# rivers (long water bodies) get bridges; lakes do not
rivers = [w for w in mp['water'] if len(w) >= 20 and (max(w[0::2]) - min(w[0::2]) > 100 or max(w[1::2]) - min(w[1::2]) > 100)]
rw = raster(rivers) & wet
rdist = nd.distance_transform_edt(~rw) * CELL if rw.any() else np.full((NZ, NX), 1e9)
far = rdist >= B + CELL
if rw.any():
    filled = interpolate.griddata((GX[far], GZ[far]), Hg[far], (GX, GZ), method='linear')
    nearf = interpolate.griddata((GX[far], GZ[far]), Hg[far], (GX, GZ), method='nearest')
    Hb = nd.gaussian_filter(np.where(far, Hg, np.where(np.isnan(filled), nearf, filled)), 1.0)
else:
    Hb = Hg.copy()

roads = mp['roads']
def gidx(x, z):
    return (min(max(int(round((z - Z0) / CELL)), 0), NZ - 1), min(max(int(round((x - X0) / CELL)), 0), NX - 1))
def seg_hits_water(r):
    for u in np.linspace(0, 1, 9):
        i, j = gidx(r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * u)
        if rw[i, j]: return True
    return False
cross = [n for n, r in enumerate(roads) if r[5] == 0 and seg_hits_water(r)]
key = lambda x, z: (round(x, 1), round(z, 1))
ends = {}
for n, r in enumerate(roads):
    ends.setdefault(key(r[0], r[1]), []).append(n); ends.setdefault(key(r[2], r[3]), []).append(n)
br = set(cross); front = list(br)
while front:
    n = front.pop(); r = roads[n]
    for e in (key(r[0], r[1]), key(r[2], r[3])):
        for m in ends.get(e, []):
            q = roads[m]
            if m in br or q[5] != 0: continue
            if min(rdist[gidx(q[0], q[1])], rdist[gidx(q[2], q[3])]) < B + 20 and abs(q[4] - r[4]) < 3:
                br.add(m); front.append(m)
im = Image.new('L', (NX, NZ), 0); d = ImageDraw.Draw(im)
for n in br:
    r = roads[n]
    d.line([((r[0] - X0) / CELL, (r[1] - Z0) / CELL), ((r[2] - X0) / CELL, (r[3] - Z0) / CELL)], fill=1, width=max(2, int(round((r[4] + 8) / CELL))))
bsoft = nd.gaussian_filter(np.array(im, bool).astype(float), 1.0)
ab = nd.gaussian_filter(np.clip(bsoft * 2, 0, 1) * (~rw), 0.8) * (rdist > 0)
Hg = Hg + (np.maximum(Hb, Hg) - Hg) * ab
Hw = Hg + (np.maximum(Hb, Hg) - Hg) * np.clip(bsoft * 2, 0, 1)
print('%s: %d bridge segments, %d with approaches; ground %.1f..%.1f m' % (PLACE, len(cross), len(br), Hg.min(), Hg.max()))

def sampler(G, x0, z0, cell, nx, nz):
    def h(x, z):
        u = np.clip((np.asarray(x, float) - x0) / cell, 0, nx - 1.001); v = np.clip((np.asarray(z, float) - z0) / cell, 0, nz - 1.001)
        i = np.floor(u).astype(int); j = np.floor(v).astype(int); a = u - i; b = v - j
        return (G[j, i] * (1 - a) + G[j, i + 1] * a) * (1 - b) + (G[j + 1, i] * (1 - a) + G[j + 1, i + 1] * a) * b
    return h
hg, hw, hb = (sampler(G, X0, Z0, CELL, NX, NZ) for G in (Hg, Hw, Hb))
hlev = sampler(levn, X0, Z0, CELL, NX, NZ)
if OLD:
    O = np.array(OLD['h'], float).reshape(OLD['nz'], OLD['nx'])
    _ho = sampler(O, OLD['x0'], OLD['z0'], OLD['cell'], OLD['nx'], OLD['nz'])
    def ho(x, z):   # the old sn() returned 0 outside its grid
        x = np.asarray(x, float); z = np.asarray(z, float)
        inside = (x >= OLD['x0']) & (z >= OLD['z0']) & (x < OLD['x0'] + (OLD['nx'] - 1) * OLD['cell']) & (z < OLD['z0'] + (OLD['nz'] - 1) * OLD['cell'])
        return np.where(inside, _ho(x, z), 0.0)
else:
    ho = lambda x, z: np.zeros_like(np.asarray(x, float))

blds = mp['buildings']
def fmin(f, b):
    xs = np.array(b[0::2]); zs = np.array(b[1::2]); return float(min(f(xs, zs).min(), f(xs.mean(), zs.mean())))
bdelta = [fmin(hw, b) - fmin(ho, b) for b in blds]
bgrid = {}
for n, b in enumerate(blds):
    xs = b[0::2]; zs = b[1::2]
    for gi in range(int(min(xs) // 20), int(max(xs) // 20) + 1):
        for gj in range(int(min(zs) // 20), int(max(zs) // 20) + 1):
            bgrid.setdefault((gi, gj), []).append(n)
def in_poly(x, z, p):
    c = False; n = len(p) // 2; j = n - 1
    for i in range(n):
        xi, zi, xj, zj = p[2 * i], p[2 * i + 1], p[2 * j], p[2 * j + 1]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        j = i
    return c
def building_at(x, z):
    for n in bgrid.get((int(x // 20), int(z // 20)), []):
        if in_poly(x, z, blds[n]): return n
    return None
def point_delta(x, z, smooth=False):
    n = building_at(x, z)
    if n is not None: return bdelta[n]
    if on_water(x, z): return float(hlev(x, z)) - _oldw(x, z)
    return float((hb(x, z) if smooth else hw(x, z)) - ho(x, z))


def load_glb(path):
    txt = open(path).read().strip()
    pre, b64 = (txt.rsplit(',', 1) if ',' in txt[:200] else ('', txt))
    b = bytearray(base64.b64decode(b64))
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(bytes(b[20:20 + jl]))
    binstart = 20 + jl + 8
    return pre, b, j, jl, binstart
def save_glb(path, pre, b, j, jl, binstart):
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    binchunk = bytes(b[binstart - 8:])
    out = bytearray(b'glTF') + struct.pack('<II', 2, 0) + struct.pack('<II', len(js), 0x4E4F534A) + js + binchunk
    struct.pack_into('<I', out, 8, len(out))
    enc = base64.b64encode(bytes(out)).decode()
    open(path, 'w').write((pre + ',' + enc) if pre else enc)

def acc_view(b, j, binstart, ai):
    a = j['accessors'][ai]; bv = j['bufferViews'][a['bufferView']]
    comp = {5120: ('i1', 1), 5121: ('u1', 1), 5122: ('<i2', 2), 5123: ('<u2', 2), 5125: ('<u4', 4), 5126: ('<f4', 4)}[a['componentType']]
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    stride = bv.get('byteStride', comp[1] * nc)
    off = binstart + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    arr = np.ndarray((a['count'], nc), dtype=comp[0], buffer=b, offset=off, strides=(stride, comp[1]))
    return a, arr

def components(q, index):
    n = len(q); parent = np.arange(n)
    def find(x):
        r = x
        while parent[r] != r: r = parent[r]
        while parent[x] != r: parent[x], x = r, parent[x]
        return r
    def union(a, c):
        ra, rc = find(a), find(c)
        if ra != rc: parent[ra] = rc
    seen = {}
    for i, k in enumerate(map(tuple, q)):
        if k in seen: union(i, seen[k])
        else: seen[k] = i
    if index is not None:
        for t in range(0, len(index) - 2, 3):
            union(index[t], index[t + 1]); union(index[t], index[t + 2])
    return np.array([find(i) for i in range(n)])

def groups(comp):
    o = np.argsort(comp, kind='stable'); c = comp[o]
    cuts = np.flatnonzero(np.diff(c)) + 1
    return np.split(o, cuts)


DRAPE = ('City_Roads', 'City_Green', 'Grounds_Street', 'City_Cables', 'City_StreetDetails', 'City_StreetLights', 'Railway_Track', 'Railway_Ballast')
VIADUCT = ('Metro_Viaduct', 'Metro_Entrances', 'Market_Bridge', 'Railway_Bridge')
stats = {}
def mode_of(name):
    if name == 'Ground' or name.startswith('Ground_'): return 'sink'
    if name.startswith('City_Water'): return 'water'
    if name.startswith(DRAPE): return 'drape'
    if name.startswith(VIADUCT): return 'viaduct'
    return 'rigid'

def old_water_top():
    ys = []
    for fn in os.listdir(SRC):
        if not fn.endswith('.glb.txt'): continue
        pre, b, j, jl, binstart = load_glb(os.path.join(SRC, fn))
        for node in j['nodes']:
            if 'mesh' not in node or not node.get('name', '').startswith('City_Water'): continue
            T = np.array(node.get('translation', [0, 0, 0]), float); S = node.get('scale', [1, 1, 1])[0]
            for p in j['meshes'][node['mesh']]['primitives']:
                a, arr = acc_view(b, j, binstart, p['attributes']['POSITION'])
                ys.append(T + S * np.maximum(arr.astype(np.int32) / 32767.0, -1))
    if not ys: return lambda x, z: -0.9
    P = np.concatenate(ys)
    # old water surface per place in the map (ponds and the river differ), nearest old water vertex
    G = np.full((NZ, NX), np.nan)
    i = np.clip(np.round((P[:, 2] - Z0) / CELL).astype(int), 0, NZ - 1); j = np.clip(np.round((P[:, 0] - X0) / CELL).astype(int), 0, NX - 1)
    for a, c, v in zip(i, j, P[:, 1] - ho(P[:, 0], P[:, 2])): G[a, c] = v if np.isnan(G[a, c]) else max(G[a, c], v)
    G = G[tuple(nd.distance_transform_edt(np.isnan(G), return_distances=False, return_indices=True))]
    f = sampler(G, X0, Z0, CELL, NX, NZ)
    print('old water surface %.2f..%.2f m' % (np.nanmin(G), np.nanmax(G)))
    return lambda x, z: float(f(x, z))
_oldw = old_water_top()
def on_water(x, z):
    # open water only: not under a bridge deck (where the walking surface spans the river)
    i, j = gidx(x, z); return bool(wet[i, j]) and float(hw(x, z)) < float(hlev(x, z)) + 0.5

def cam_delta(x, z):
    # a camera keeps its height above the ground: never below water, never inside a slope within 20 m
    a = np.linspace(0, 2 * np.pi, 12, endpoint=False)
    ring = [float(hw(x, z))] + [float(hw(x + r * np.cos(t), z + r * np.sin(t))) for r in (10, 20) for t in a]
    g = max(ring)
    i, j = gidx(x, z)
    d = g - float(ho(x, z))
    # cameras at the waterside keep their height above the water
    if dist[i, j] < CELL * 3: d = max(d, float(hlev(x, z)) - _oldw(x, z))
    return d

def bake_glb(fname):
    pre, b, j, jl, binstart = load_glb(os.path.join(SRC, fname))
    for node in j['nodes']:
        name = node.get('name', '')
        if 'mesh' not in node:
            if 'camera' in node or name.startswith('Cam_'):
                tr = node.get('translation', [0, 0, 0])
                tr[1] += cam_delta(tr[0], tr[2]); node['translation'] = tr
            continue
        assert 'rotation' not in node and 'matrix' not in node, name
        T = np.array(node.get('translation', [0, 0, 0]), float); S = node.get('scale', [1, 1, 1])
        assert abs(S[0] - S[1]) < 1e-6 and abs(S[0] - S[2]) < 1e-6, name
        S = S[0]; md = mode_of(name); news = []
        for p in j['meshes'][node['mesh']]['primitives']:
            a, arr = acc_view(b, j, binstart, p['attributes']['POSITION'])
            assert a['componentType'] == 5122 and a.get('normalized'), name
            q = arr.astype(np.int32)
            P = T + S * np.maximum(q / 32767.0, -1)
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            if md == 'sink':
                off = np.full(len(P), -60.0) - np.maximum(y, 0)
            elif md == 'drape':
                off = hw(x, z) - ho(x, z)
            elif md == 'viaduct':
                yo = y - ho(x, z)
                off = np.where(yo < 1.0, hg(x, z), hb(x, z)) - ho(x, z)
            elif md == 'water':
                # surface sits ~0.3 m under the bank; keep each vertex's depth below the old surface
                top = float(np.percentile(y - ho(x, z), 90))
                off = hlev(x, z) - top - ho(x, z)
            else:
                idx = None
                if 'indices' in p:
                    _, ia = acc_view(b, j, binstart, p['indices']); idx = ia[:, 0].astype(np.int64)
                comp = components(q, idx)
                off = np.zeros(len(P))
                for sel in groups(comp):
                    cx, cz = x[sel], z[sel]
                    n = building_at(float(cx.mean()), float(cz.mean()))
                    if n is not None:
                        off[sel] = bdelta[n]; continue
                    if on_water(float(cx.mean()), float(cz.mean())):
                        off[sel] = float(hlev(cx.mean(), cz.mean())) - _oldw(cx.mean(), cz.mean()); continue
                    hn, hh = hw(cx, cz), ho(cx, cz)
                    # pieces on sloping ground (stair flights, hill paths, walls, terraces) follow the change in
                    # height per vertex, which keeps vertical edges vertical; small pieces on level ground move rigidly
                    off[sel] = (hn - hh) if max(hn.max() - hn.min(), hh.max() - hh.min()) > 1.5 else (hn.min() - hh.min())
            P2 = P.copy(); P2[:, 1] += off
            news.append((arr, a, P2)); stats[md] = stats.get(md, 0) + len(P)
        allp = np.concatenate([n[2] for n in news]); lo, hi = allp.min(0), allp.max(0)
        T2 = (lo + hi) / 2; S2 = float(max((hi - lo).max() / 2, 1e-3)) * 1.00002
        for arr, a, P2 in news:
            q2 = np.clip(np.round((P2 - T2) / S2 * 32767), -32767, 32767).astype(np.int16)
            arr[:, :] = q2; a['min'] = [int(v) for v in q2.min(0)]; a['max'] = [int(v) for v in q2.max(0)]
        node['translation'] = [float(v) for v in T2]; node['scale'] = [S2, S2, S2]
    save_glb(os.path.join(OUT, fname), pre, b, j, jl, binstart)

for fn in sorted(os.listdir(SRC)):
    if not fn.endswith('.glb.txt') or fn in ('wada_props.glb.txt', 'wada_movers.glb.txt'): continue  # prototypes, placed by JSON
    if os.path.getsize(os.path.join(SRC, fn)) < 50000 and fn == 'wada_metro.glb.txt': continue          # empty placeholder
    bake_glb(fn); print('baked', fn)
print('vertices by mode', stats)

r2 = lambda v: round(float(v), 2)
tr = json.load(open(os.path.join(SRC, 'wada_traffic.json')))
nn = tr['nodes']
for i in range(0, len(nn), 3): nn[i + 1] = r2(nn[i + 1] + hw(nn[i], nn[i + 2]) - ho(nn[i], nn[i + 2]))
pp = tr.get('people', [])
for i in range(0, len(pp), 5): pp[i + 3] = r2(pp[i + 3] + point_delta(pp[i + 1], -pp[i + 2]))
json.dump(tr, open(os.path.join(OUT, 'wada_traffic.json'), 'w'), separators=(',', ':'))
pr = json.load(open(os.path.join(SRC, 'wada_props.json')))
for name, lst in pr.items():
    for e in lst: e[2] = r2(e[2] + point_delta(e[0], -e[1]))
json.dump(pr, open(os.path.join(OUT, 'wada_props.json'), 'w'), separators=(',', ':'))
for jf in ('wada_metro.json', 'wada_railway.json'):
    if not os.path.exists(os.path.join(SRC, jf)): continue
    me = json.load(open(os.path.join(SRC, jf)))
    for t_ in me.get('tracks', []):
        for p in t_['pts']: p[1] = r2(p[1] + (hb(p[0], p[2]) if jf == 'wada_metro.json' else hw(p[0], p[2])) - ho(p[0], p[2]))
    json.dump(me, open(os.path.join(OUT, jf), 'w'), separators=(',', ':'))
lb = json.load(open(os.path.join(SRC, 'wada_labels.json')))
for l in lb:
    x, z = l['x'], -l['y']
    l['z'] = r2(l['z'] + (float(hb(x, z) - ho(x, z)) if 'metro' in l.get('style', '') else point_delta(x, z)))
json.dump(lb, open(os.path.join(OUT, 'wada_labels.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
mp['terrain'] = {'x0': X0, 'z0': Z0, 'cell': CELL, 'nx': NX, 'nz': NZ, 'h': [r2(v) for v in Hw.ravel()]}
json.dump(mp, open(os.path.join(OUT, 'wada_map.json'), 'w'), separators=(',', ':'))
# the runtime ground mesh gets the bridge abutments too
lo, hi = float(Hg.min()), float(Hg.max())
open(os.path.join(HERE, PLACE + '_terrain.bin'), 'wb').write(np.round((Hg - lo) / (hi - lo) * 65535).astype('<u2').tobytes())
meta.update(min=lo, max=hi, baked=True); json.dump(meta, open(os.path.join(HERE, PLACE + '_terrain.json'), 'w'))
print('done')

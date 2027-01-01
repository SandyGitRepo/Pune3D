"""Bake real terrain into the Shaniwar Wada (oldcity) scene.

Run from the repo root:
  python3 -I dist/pune-3d/terrain/bake_oldcity.py <dem_crop.npz> <src_dir> <out_dir>

src_dir holds the flat originals (wada_*.glb.txt and the JSON files), out_dir is dist/pune-3d.
Heights: Copernicus DEM GLO-30 (see CREDITS.md), smoothed to bare earth, 0 m = Shaniwar Wada.

Three grids, 8 m cells:
  Hg  visible ground: river carved to one water level, bridge abutments raised
  Hw  walking surface = Hg, but bridge decks span the river (goes into wada_map.json "terrain",
      which viewer.js sn() and every ground-following system already read)
  Hb  land surface ignoring the river (bridge decks, metro viaduct)
Static meshes are moved in the quantized GLBs: buildings and other objects as rigid blocks
(lowest ground under them, so bases sink in rather than float), roads and lawns draped,
the metro viaduct and bridges keep their deck level with feet on the real ground.
"""
import base64, json, struct, sys, os
import numpy as np
from scipy import ndimage as nd, interpolate
from PIL import Image, ImageDraw

DEM, SRC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
CELL = 8.0
X0, X1, Z0, Z1 = -1080, 830, -830, 1380
WADA = (5.7, 11.9)
B = 50.0  # river bank blend width, m

mp = json.load(open(os.path.join(SRC, 'wada_map.json')))
rivers = [w for w in mp['water'] if len(w) >= 20 and (max(w[0::2]) - min(w[0::2])) > 100]

def raster(polys, cell, x0, z0, nx, nz, grow=0):
    im = Image.new('L', (nx, nz), 0); d = ImageDraw.Draw(im)
    for w in polys:
        d.polygon([((w[i] - x0) / cell, (w[i + 1] - z0) / cell) for i in range(0, len(w), 2)], fill=1)
    a = np.array(im, bool)
    return nd.binary_dilation(a, iterations=grow) if grow else a

# ---------- bare-earth land surface from the DEM ----------
crop = np.load(DEM); s = crop['s'].astype(np.float64); xx = crop['xx']; zz = crop['zz']
dx = xx[1] - xx[0]; dz = zz[1] - zz[0]
dem_w = raster(rivers, dx, xx[0] - dx / 2, zz[0] - dz / 2, len(xx), len(zz), grow=1) | (s < 545)
land = np.where(dem_w, np.nan, s)
pad = np.pad(land, 2, mode='edge'); L = np.full(s.shape, np.nan)
for i in range(s.shape[0]):
    for j in range(s.shape[1]):
        w = pad[i:i + 5, j:j + 5]; w = w[~np.isnan(w)]
        if w.size >= 4: L[i, j] = np.percentile(w, 25)
idx = nd.distance_transform_edt(np.isnan(L), return_distances=False, return_indices=True)
L = nd.gaussian_filter(L[tuple(idx)], 1.2)
wl = float(np.percentile(s[dem_w & (s < 548)], 40))
assert dz > 0 and dx > 0
f = interpolate.RegularGridInterpolator((zz, xx), L, bounds_error=False, fill_value=None)
gx = np.arange(X0, X1 + 0.1, CELL); gz = np.arange(Z0, Z1 + 0.1, CELL)
NX, NZ = len(gx), len(gz)
GZ, GX = np.meshgrid(gz, gx, indexing='ij')
base = float(f([[WADA[1], WADA[0]]])[0])
Lg = f(np.stack([GZ, GX], -1)) - base
W = round(wl - base, 2)

# keep the Shaniwar Wada block at 0 m, blend out over 150 m
ex = np.maximum(np.maximum(-70 - GX, GX - 85), 0); ez = np.maximum(np.maximum(-140 - GZ, GZ - 105), 0)
k = np.clip(np.hypot(ex, ez) / 150, 0, 1); kW = k * k * (3 - 2 * k)

# ---------- river carve ----------
rw = raster(rivers, CELL, X0 - CELL / 2, Z0 - CELL / 2, NX, NZ)
dist = nd.distance_transform_edt(~rw) * CELL
t = np.clip(dist / B, 0, 1); t = t * t * (3 - 2 * t)
Hg = np.where(rw, W - 2.5, W + 0.3 + (Lg - (W + 0.3)) * t)
Hg = nd.gaussian_filter(Hg, 0.6) * kW
# land surface across the river: interpolate from ground at least one bank width away, so bridge decks
# and the metro viaduct stay at bank-top level instead of sagging into the valley
far = dist >= B + CELL
filled = interpolate.griddata((GX[far], GZ[far]), Lg[far], (GX, GZ), method='linear')
near_fill = interpolate.griddata((GX[far], GZ[far]), Lg[far], (GX, GZ), method='nearest')
filled = np.where(np.isnan(filled), near_fill, filled)
Hb = nd.gaussian_filter(np.where(far, Lg, filled), 1.0) * kW

# ---------- bridges: roads that cross the river ----------
def seg_hits_water(r):
    for u in np.linspace(0, 1, 9):
        x = r[0] + (r[2] - r[0]) * u; z = r[1] + (r[3] - r[1]) * u
        i = int(round((z - Z0) / CELL)); j = int(round((x - X0) / CELL))
        if 0 <= i < NZ and 0 <= j < NX and rw[i, j]: return True
    return False
roads = mp['roads']
cross = [r for r in roads if r[5] == 0 and seg_hits_water(r)]
# extend along the connected road segments while close to the river
key = lambda x, z: (round(x, 1), round(z, 1))
ends = {}
for n, r in enumerate(roads):
    ends.setdefault(key(r[0], r[1]), []).append(n); ends.setdefault(key(r[2], r[3]), []).append(n)
def wdist(x, z):
    i = min(max(int(round((z - Z0) / CELL)), 0), NZ - 1); j = min(max(int(round((x - X0) / CELL)), 0), NX - 1)
    return dist[i, j]
br = set(n for n, r in enumerate(roads) if r in cross)
front = list(br)
while front:
    n = front.pop(); r = roads[n]
    for e in (key(r[0], r[1]), key(r[2], r[3])):
        for m in ends.get(e, []):
            q = roads[m]
            if m in br or q[5] != 0: continue
            if min(wdist(q[0], q[1]), wdist(q[2], q[3])) < B + 20 and abs(q[4] - r[4]) < 3:
                br.add(m); front.append(m)
im = Image.new('L', (NX, NZ), 0); d = ImageDraw.Draw(im)
for n in br:
    r = roads[n]; wpx = max(2, int(round((r[4] + 8) / CELL)))
    d.line([((r[0] - X0) / CELL, (r[1] - Z0) / CELL), ((r[2] - X0) / CELL, (r[3] - Z0) / CELL)], fill=1, width=wpx)
bm = np.array(im, bool)
bmask_soft = nd.gaussian_filter(bm.astype(float), 1.0)
# abutments: raise the visible ground to deck level under the bridge approaches (not over water)
ab = np.clip(bmask_soft * 2, 0, 1) * (~rw)
ab = nd.gaussian_filter(ab, 0.8) * (dist > 0)
Hg = Hg + (np.maximum(Hb, Hg) - Hg) * ab
deck = np.clip(bmask_soft * 2, 0, 1)
Hw = Hg + (np.maximum(Hb, Hg) - Hg) * deck
print('bridges: %d crossing segments, %d with approaches; base %.2f m asl, water %.2f m' % (len(cross), len(br), base, W))

def sampler(G):
    def h(x, z):
        u = np.clip((np.asarray(x) - X0) / CELL, 0, NX - 1.001); v = np.clip((np.asarray(z) - Z0) / CELL, 0, NZ - 1.001)
        i = np.floor(u).astype(int); j = np.floor(v).astype(int); a = u - i; b = v - j
        return (G[j, i] * (1 - a) + G[j, i + 1] * a) * (1 - b) + (G[j + 1, i] * (1 - a) + G[j + 1, i + 1] * a) * b
    return h
hg, hw, hb = sampler(Hg), sampler(Hw), sampler(Hb)

# ---------- building footprints: one offset per building ----------
blds = mp['buildings']
bmin = []
for b in blds:
    xs = np.array(b[0::2]); zs = np.array(b[1::2])
    bmin.append(float(min(hw(xs, zs).min(), hw(xs.mean(), zs.mean()))))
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
def point_offset(x, z, smooth=False):
    n = building_at(x, z)
    if n is not None: return bmin[n]
    return float(hb(x, z) if smooth else hw(x, z))

# ---------- GLB rewriting ----------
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

DRAPE = ('City_Roads', 'City_Green', 'Grounds_Street', 'City_Cables', 'City_StreetDetails')
VIADUCT = ('Metro_Viaduct', 'Metro_Entrances', 'Market_Bridge')
stats = {}
def mode_of(name):
    if name == 'Ground' or name.startswith('Ground_'): return 'sink'
    if name.startswith('City_Water'): return 'water'
    if name.startswith(DRAPE): return 'drape'
    if name.startswith(VIADUCT): return 'viaduct'
    return 'rigid'

def bake_glb(fname):
    pre, b, j, jl, binstart = load_glb(os.path.join(SRC, fname))
    for ni, node in enumerate(j['nodes']):
        name = node.get('name', '')
        if 'mesh' not in node:
            if 'camera' in node or name.startswith('Cam_'):
                tr = node.get('translation', [0, 0, 0])
                tr[1] += float(hw(tr[0], tr[2])); node['translation'] = tr
            continue
        assert 'rotation' not in node and 'matrix' not in node, name
        T = np.array(node.get('translation', [0, 0, 0]), float); S = node.get('scale', [1, 1, 1])
        assert abs(S[0] - S[1]) < 1e-6 and abs(S[0] - S[2]) < 1e-6, name
        S = S[0]
        md = mode_of(name)
        prims = j['meshes'][node['mesh']]['primitives']
        news = []
        for p in prims:
            a, arr = acc_view(b, j, binstart, p['attributes']['POSITION'])
            assert a['componentType'] == 5122 and a.get('normalized'), name
            q = arr.astype(np.int32)
            P = T + S * np.maximum(q / 32767.0, -1)
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            if md == 'sink':
                off = np.full(len(P), -60.0)
            elif md == 'drape':
                off = hw(x, z)
            elif md == 'viaduct':
                off = np.where(y < 1.0, hg(x, z), hb(x, z))
            elif md == 'water':
                river = y < -0.3
                off = np.where(river, W + 0.87, 0.0)
                if (~river).any():
                    comp = components(q, None)
                    for sel in groups(comp):
                        sel = sel[~river[sel]]
                        if len(sel): off[sel] = hw(x[sel], z[sel]).min()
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
                        off[sel] = bmin[n]; continue
                    hh = hw(cx, cz)
                    ext = max(cx.max() - cx.min(), cz.max() - cz.min())
                    off[sel] = hh if (ext > 40 and hh.max() - hh.min() > 3) else hh.min()
            P2 = P.copy(); P2[:, 1] += off
            news.append((arr, a, P2))
            stats[md] = stats.get(md, 0) + len(P)
        allp = np.concatenate([n[2] for n in news])
        lo, hi = allp.min(0), allp.max(0)
        T2 = (lo + hi) / 2; S2 = float(max((hi - lo).max() / 2, 1e-3)) * 1.00002
        for arr, a, P2 in news:
            q2 = np.clip(np.round((P2 - T2) / S2 * 32767), -32767, 32767).astype(np.int16)
            arr[:, :] = q2
            a['min'] = [int(v) for v in q2.min(0)]; a['max'] = [int(v) for v in q2.max(0)]
        node['translation'] = [float(v) for v in T2]; node['scale'] = [S2, S2, S2]
    save_glb(os.path.join(OUT, fname), pre, b, j, jl, binstart)

for fn in ['wada_ground.glb.txt', 'wada_city.glb.txt', 'wada_grounds.glb.txt', 'wada_oldcity.glb.txt',
           'wada_life.glb.txt', 'wada_statues.glb.txt', 'wada_metro.glb.txt', 'wada_market.glb.txt']:
    bake_glb(fn); print('baked', fn)
print('vertices by mode', stats)

# ---------- JSON data ----------
r2 = lambda v: round(float(v), 2)
tr = json.load(open(os.path.join(SRC, 'wada_traffic.json')))
nn = tr['nodes']
for i in range(0, len(nn), 3): nn[i + 1] = r2(nn[i + 1] + hw(nn[i], nn[i + 2]))
pp = tr['people']
for i in range(0, len(pp), 5): pp[i + 3] = r2(pp[i + 3] + point_offset(pp[i + 1], -pp[i + 2]))
json.dump(tr, open(os.path.join(OUT, 'wada_traffic.json'), 'w'), separators=(',', ':'))

pr = json.load(open(os.path.join(SRC, 'wada_props.json')))
for name, lst in pr.items():
    for e in lst: e[2] = r2(e[2] + point_offset(e[0], -e[1]))
json.dump(pr, open(os.path.join(OUT, 'wada_props.json'), 'w'), separators=(',', ':'))

me = json.load(open(os.path.join(SRC, 'wada_metro.json')))
for t_ in me['tracks']:
    for p in t_['pts']: p[1] = r2(p[1] + hb(p[0], p[2]))
json.dump(me, open(os.path.join(OUT, 'wada_metro.json'), 'w'), separators=(',', ':'))

lb = json.load(open(os.path.join(SRC, 'wada_labels.json')))
for l in lb:
    x, z = l['x'], -l['y']
    l['z'] = r2(l['z'] + (hb(x, z) if 'metro' in l.get('style', '') else point_offset(x, z)))
json.dump(lb, open(os.path.join(OUT, 'wada_labels.json'), 'w'), ensure_ascii=False, separators=(',', ':'))

mp['terrain'] = {'x0': X0, 'z0': Z0, 'cell': CELL, 'nx': NX, 'nz': NZ, 'h': [r2(v) for v in Hw.ravel()]}
json.dump(mp, open(os.path.join(OUT, 'wada_map.json'), 'w'), separators=(',', ':'))

# visible ground for the runtime mesh (16-bit) + metadata
lo, hi = float(Hg.min()), float(Hg.max())
u16 = np.round((Hg - lo) / (hi - lo) * 65535).astype('<u2')
os.makedirs(os.path.join(OUT, 'terrain'), exist_ok=True)
open(os.path.join(OUT, 'terrain', 'oldcity_terrain.bin'), 'wb').write(u16.tobytes())
json.dump({'x0': X0, 'z0': Z0, 'cell': CELL, 'nx': NX, 'nz': NZ, 'min': lo, 'max': hi, 'base_asl': round(base, 2), 'water': W,
           'src': 'Copernicus DEM GLO-30 tile N18 E073; bare earth (25th percentile, 150 m) + river carve from OSM water + bridge abutments'},
          open(os.path.join(OUT, 'terrain', 'oldcity_terrain.json'), 'w'))
print('done; ground %.2f..%.2f m' % (lo, hi))

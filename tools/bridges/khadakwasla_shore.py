# Khadakwasla: on the OSM water polygon the two shore roads cut across a lobe of the lake. In reality they run
# along the shore, so the lobe west of the roads becomes land: the water polygon follows the road line 12 m out,
# the ground in the removed lobe is raised above the water (covering the baked water mesh), and the walk grid
# matches it. Run on the pre-lift files, then run lift_crossings.py for the remaining crossings.
#   python3 tools/bridges/khadakwasla_shore.py [dist dir]
import json, sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
D = sys.argv[1] if len(sys.argv) > 1 else 'dist/pune-3d'; pl = 'khadakwasla'
mp = json.load(open(f'{D}/{pl}/wada_map.json')); t = mp['terrain']; meta = json.load(open(f'{D}/terrain/{pl}_terrain.json'))
K = 1; lvl = meta['water_levels'][K]
poly = np.array(mp['water'][K]).reshape(-1, 2)
road = np.array([[-400.36, -449.53], [-306.11, -313.83], [-294.34, -296.88], [-285.08, -282.56], [-265.71, -256.89], [-171.9, -123.4]])
def inter(p, q, a, b):
    d1 = q - p; d2 = b - a; den = d1[0] * d2[1] - d1[1] * d2[0]
    if abs(den) < 1e-9: return None
    s = ((a - p)[0] * d2[1] - (a - p)[1] * d2[0]) / den; u = ((a - p)[0] * d1[1] - (a - p)[1] * d1[0]) / den
    return (s, u) if 0 <= s <= 1 and 0 <= u <= 1 else None
# shift the road line 12 m to its east (the lake side) so the road keeps a strip of shore
dv = road[-1] - road[0]; nrm = np.array([dv[1], -dv[0]]) / np.linalg.norm(dv)
if nrm[0] < 0: nrm = -nrm
line = road + nrm * 12
line = np.vstack([line[0] - (line[1] - line[0]) / np.linalg.norm(line[1] - line[0]) * 40, line, line[-1] + (line[-1] - line[-2]) / np.linalg.norm(line[-1] - line[-2]) * 60])
hits = []
for i in range(len(poly)):
    p, q = poly[i], poly[(i + 1) % len(poly)]
    for k in range(len(line) - 1):
        r = inter(p, q, line[k], line[k + 1])
        if r: hits.append((i, r[0], k, r[1], p + (q - p) * r[0]))
hits.sort(key=lambda h: (h[2], h[3]))
assert len(hits) >= 2, hits
(i1, _, k1, _, P1), (i2, _, k2, _, P2) = hits[0], hits[-1]
print('enters at edge', i1, P1.round(1), 'leaves at edge', i2, P2.round(1))
# new polygon: from P1 follow the line to P2, then the polygon from edge i2+1 round to edge i1 (the lake side)
a = [P1] + [line[k] for k in range(k1 + 1, k2 + 1)] + [P2]
n = len(poly); b = []; i = (i2 + 1) % n
while True:
    b.append(poly[i])
    if i == i1: break
    i = (i + 1) % n
new = np.vstack([a, b])
def area(P): return 0.5 * abs(np.dot(P[:, 0], np.roll(P[:, 1], 1)) - np.dot(P[:, 1], np.roll(P[:, 0], 1)))
print('lake area %.0f -> %.0f m2' % (area(poly), area(new)))
def raster(P):
    im = Image.new('L', (t['nx'], t['nz']), 0)
    ImageDraw.Draw(im).polygon([((x - t['x0']) / t['cell'], (z - t['z0']) / t['cell']) for x, z in P], fill=1, outline=1)
    return np.array(im, bool)
gone = raster(poly) & ~raster(new)
dist = nd.distance_transform_edt(~raster(new)) * t['cell']
shore = lvl + 0.6 + np.clip((dist - 4) / 30, 0, 1) * 1.2   # low bank rising gently away from the new water edge
nx_, nz_ = meta['nx'], meta['nz']
raw = np.fromfile(f'{D}/terrain/{pl}_terrain.bin', dtype='<u2').astype(float)
Hg = (raw / 65535 * (meta['max'] - meta['min']) + meta['min']).reshape(nz_, nx_)
Hw = np.array(t['h'], float).reshape(nz_, nx_)
fill = nd.binary_dilation(gone, iterations=1) & ~raster(new)
Hg = np.where(fill, np.maximum(Hg, shore), Hg); Hw = np.where(fill, np.maximum(Hw, shore), Hw)
print('cells filled', int(fill.sum()))
lo, hi = float(min(meta['min'], Hg.min())), float(max(meta['max'], Hg.max())); meta['min'], meta['max'] = lo, hi
open(f'{D}/terrain/{pl}_terrain.bin', 'wb').write(np.round((Hg - lo) / (hi - lo) * 65535).astype('<u2').tobytes())
json.dump(meta, open(f'{D}/terrain/{pl}_terrain.json', 'w'))
mp['water'][K] = [round(float(v), 2) for v in new.ravel()]
t['h'] = [round(float(v), 2) for v in Hw.ravel()]
json.dump(mp, open(f'{D}/{pl}/wada_map.json', 'w'), separators=(',', ':'))
# traffic on the new land: nodes follow the walk grid
tr = json.load(open(f'{D}/{pl}/wada_traffic.json')); N = tr['nodes']; c = 0
for q in range(0, len(N), 3):
    u = (N[q] - t['x0']) / t['cell']; v = (N[q + 2] - t['z0']) / t['cell']
    i, j = int(u), int(v)
    if 0 <= j < nz_ - 1 and 0 <= i < nx_ - 1 and fill[j, i]:
        a_, b_ = u - i, v - j
        h = (Hw[j, i] * (1 - a_) + Hw[j, i + 1] * a_) * (1 - b_) + (Hw[j + 1, i] * (1 - a_) + Hw[j + 1, i + 1] * a_) * b_
        N[q + 1] = round(float(h), 2); c += 1
json.dump(tr, open(f'{D}/{pl}/wada_traffic.json', 'w'), separators=(',', ':'))
print('traffic nodes set on the new shore', c)

# Lift everything baked on the old lake bed in the removed lobe (road ribbons, paths, lights, props) by the
# ground change, so roads are not buried under the new shore. Needs the old terrain: pass OLD_BIN OLD_JSON env.
import os, base64, struct
ob, oj = os.environ.get('OLD_BIN'), os.environ.get('OLD_JSON')
if ob and oj:
    om = json.load(open(oj)); Ho = (np.fromfile(ob, dtype='<u2') / 65535 * (om['max'] - om['min']) + om['min']).reshape(nz_, nx_)
    dH = np.where(fill, Hg - Ho, 0.0)
    def dh(x, z):
        u = np.clip((x - t['x0']) / t['cell'], 0, nx_ - 1.001); v = np.clip((z - t['z0']) / t['cell'], 0, nz_ - 1.001)
        i = u.astype(int); j = v.astype(int); a_ = u - i; b_ = v - j
        return (dH[j, i] * (1 - a_) + dH[j, i + 1] * a_) * (1 - b_) + (dH[j + 1, i] * (1 - a_) + dH[j + 1, i + 1] * a_) * b_
    SKIP = ('Ground', 'City_Water')
    for fn in sorted(os.listdir(f'{D}/{pl}')):
        if not fn.endswith('.glb.txt'): continue
        path = f'{D}/{pl}/{fn}'; raw_ = bytearray(base64.b64decode(open(path).read()))
        jl = struct.unpack('<I', raw_[12:16])[0]; js = json.loads(raw_[20:20 + jl]); bin0 = 20 + jl + 8
        moved = 0; touched = set()
        for node in js.get('nodes', []):
            if 'mesh' not in node or node.get('name', '').startswith(SKIP): continue
            T = np.array(node.get('translation', [0, 0, 0]), float); S = node.get('scale', [1, 1, 1])
            if 'rotation' in node or abs(S[0] - 1) > 1e-6: continue
            for p in js['meshes'][node['mesh']]['primitives']:
                ai = p['attributes']['POSITION']
                if ai in touched: continue
                acc = js['accessors'][ai]
                if acc['componentType'] != 5126: continue
                bv = js['bufferViews'][acc['bufferView']]; off = bin0 + bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
                stride = bv.get('byteStride', 12); n = acc['count']
                arr = np.ndarray((n, 3), np.float32, buffer=raw_, offset=off, strides=(stride, 4))
                d = dh(arr[:, 0] + T[0], arr[:, 2] + T[2]); m = d > 0.05
                if m.any():
                    arr[m, 1] += d[m].astype(np.float32); moved += int(m.sum()); touched.add(ai)
                    acc['min'] = [float(v) for v in arr.min(0)]; acc['max'] = [float(v) for v in arr.max(0)]
        if moved:
            nj = json.dumps(js, separators=(',', ':')).encode(); nj += b' ' * ((4 - len(nj) % 4) % 4)
            body = raw_[20 + jl:]
            out = raw_[:12] + struct.pack('<I', len(nj)) + raw_[16:20] + nj + body
            out[8:12] = struct.pack('<I', len(out))
            open(path, 'w').write(base64.b64encode(bytes(out)).decode()); print(fn, 'vertices lifted', moved)

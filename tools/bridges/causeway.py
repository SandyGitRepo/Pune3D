# A road that crosses a river on a raised causeway (Khadakwasla, Kudje-Khadakwasla Link Rd below the spillway,
# confirmed on Street View Feb 2026): instead of a deck on piers, the visible ground along the lifted walk line
# (set by lift_crossings.py) is raised into an embankment 0.12 m under it, and everything baked on the old bed
# along it (road ribbon, lamps) is lifted by the same amount. The runtime then draws no deck or piers there.
#   python3 tools/bridges/causeway.py <place> x0,x1,z0,z1 [dist dir]
import json, sys, os, base64, struct, numpy as np
pl = sys.argv[1]; bx0, bx1, bz0, bz1 = map(float, sys.argv[2].split(',')); D = sys.argv[3] if len(sys.argv) > 3 else 'dist/pune-3d'
mp = json.load(open(f'{D}/{pl}/wada_map.json')); t = mp['terrain']; meta = json.load(open(f'{D}/terrain/{pl}_terrain.json'))
nx_, nz_ = meta['nx'], meta['nz']
Hw = np.array(t['h'], float).reshape(nz_, nx_)
Ho = (np.fromfile(f'{D}/terrain/{pl}_terrain.bin', dtype='<u2') / 65535 * (meta['max'] - meta['min']) + meta['min']).reshape(nz_, nx_)
GX, GZ = np.meshgrid(t['x0'] + np.arange(nx_) * t['cell'], t['z0'] + np.arange(nz_) * t['cell'])
box = (GX >= bx0) & (GX <= bx1) & (GZ >= bz0) & (GZ <= bz1)
# the causeway follows the road centre lines that were lifted: top 0.12 m under the walk line for the road
# width plus a metre, then earth slopes (1:2.5) down to the bed, measured from the real line, not grid cells
segs = []
for r in mp['roads']:
    if r[5] not in (0, 1): continue
    mx, mz = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
    if not (bx0 <= mx <= bx1 and bz0 <= mz <= bz1): continue
    segs.append(r)
def hwl(x, z):
    u = min(max((x - t['x0']) / t['cell'], 0), nx_ - 1.001); v = min(max((z - t['z0']) / t['cell'], 0), nz_ - 1.001)
    i = int(u); j = int(v); a = u - i; b = v - j
    return (Hw[j, i] * (1 - a) + Hw[j, i + 1] * a) * (1 - b) + (Hw[j + 1, i] * (1 - a) + Hw[j + 1, i + 1] * a) * b
def rawh(x, z):
    u = min(max((x - t['x0']) / t['cell'], 0), nx_ - 1.001); v = min(max((z - t['z0']) / t['cell'], 0), nz_ - 1.001)
    i = int(u); j = int(v); a = u - i; b = v - j
    return (Ho[j, i] * (1 - a) + Ho[j, i + 1] * a) * (1 - b) + (Ho[j + 1, i] * (1 - a) + Ho[j + 1, i + 1] * a) * b
Hg = Ho.copy(); fill = np.zeros_like(box)
for jj, ii in zip(*np.where(box)):
    x, z = GX[jj, ii], GZ[jj, ii]; best = None
    for r in segs:
        A = np.array(r[:2]); B = np.array(r[2:4]); L = np.linalg.norm(B - A)
        if L < 0.5: continue
        u = (B - A) / L; s = np.clip((np.array([x, z]) - A) @ u, 0, L); P = A + u * s
        d = float(np.hypot(x - P[0], z - P[1])); top = hwl(*P)
        if top - rawh(*P) < 0.3: continue       # only where the road was lifted over the bed
        h = top - 0.12 - max(0.0, d - (r[4] / 2 + 1.0)) / 2.5
        best = h if best is None else max(best, h)
    if best is not None and best > Ho[jj, ii] + 0.05: Hg[jj, ii] = best; fill[jj, ii] = True
print('embankment cells', int(fill.sum()), 'max raise %.1f m' % float((Hg - Ho).max()))
lo, hi = float(min(meta['min'], Hg.min())), float(max(meta['max'], Hg.max())); meta['min'], meta['max'] = lo, hi
open(f'{D}/terrain/{pl}_terrain.bin', 'wb').write(np.round((Hg - lo) / (hi - lo) * 65535).astype('<u2').tobytes())
json.dump(meta, open(f'{D}/terrain/{pl}_terrain.json', 'w'))
# lift what was baked on the old bed along the causeway by the ground change
if True:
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

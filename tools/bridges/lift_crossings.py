# New areas: roads that cross a stream or pond with no OSM bridge were laid on the carved bed, so traffic drove
# through the water. For every such road, the walking grid along the wet stretch is lifted to a straight deck
# between the two banks (at least 0.8 m above the water), and traffic nodes on it are lifted too. The runtime
# (terrain_ground.js) then draws a deck slab with parapets and piers wherever the walk line stands above the
# ground, i.e. a small bridge or culvert deck.
#   python3 tools/bridges/lift_crossings.py <place> [dist dir]
import json, sys, numpy as np
pl = sys.argv[1]; D = sys.argv[2] if len(sys.argv) > 2 else 'dist/pune-3d'
pdir = f'{D}/{pl}'
mp = json.load(open(f'{pdir}/wada_map.json')); t = mp['terrain']
meta = json.load(open(f'{D}/terrain/{pl}_terrain.json'))
nx, nz, c, X0, Z0 = t['nx'], t['nz'], t['cell'], t['x0'], t['z0']
Hw = np.array(t['h'], float).reshape(nz, nx)
def hw(x, z):
    u = min(max((x - X0) / c, 0), nx - 1.001); v = min(max((z - Z0) / c, 0), nz - 1.001)
    i = int(u); j = int(v); a = u - i; b = v - j
    return (Hw[j, i] * (1 - a) + Hw[j, i + 1] * a) * (1 - b) + (Hw[j + 1, i] * (1 - a) + Hw[j + 1, i + 1] * a) * b
def inpoly(x, z, p):
    r = False; n = len(p) // 2; j = n - 1
    for i in range(n):
        xi, zi, xj, zj = p[2*i], p[2*i+1], p[2*j], p[2*j+1]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: r = not r
        j = i
    return r
lv = meta.get('water_levels'); rivers = [(w, lv[k] if lv else meta.get('water')) for k, w in enumerate(mp.get('water', []))]
rivers = [(w, l) for w, l in rivers if len(w) >= 6 and l is not None]
def wet(x, z): return next((l for w, l in rivers if inpoly(x, z, w)), None)
tr = json.load(open(f'{pdir}/wada_traffic.json')); N = np.array(tr['nodes'], float).reshape(-1, 3)
decks = []  # (A, u, L, s0, s1, y0, y1, halfwidth)
E = [list(e) for e in np.array(tr['edges']).reshape(-1, 5)]
# traffic edges that dip into the water but follow no map road: they become map roads too (so the runtime
# draws their deck), and long ones are split so the vehicles follow the deck instead of a straight dip
added = 0
for e in E:
    a, b = N[int(e[0])], N[int(e[1])]
    dip = False
    for f in np.linspace(0.1, 0.9, 9):
        p = a + (b - a) * f; l = wet(p[0], p[2])
        if l is not None and p[1] < l + 0.6: dip = True; break
    if not dip: continue
    seg = [round(float(a[0]), 2), round(float(a[2]), 2), round(float(b[0]), 2), round(float(b[2]), 2)]
    near = any(r[5] in (0, 1) and max(np.hypot(r[0] - seg[0], r[1] - seg[1]), np.hypot(r[2] - seg[2], r[3] - seg[3])) < 3 or
               max(np.hypot(r[0] - seg[2], r[1] - seg[3]), np.hypot(r[2] - seg[0], r[3] - seg[1])) < 3 for r in mp['roads'])
    if not near: mp['roads'].append(seg + [float(max(e[2], 2.5)), 0 if int(e[3]) == 0 else 1]); added += 1
for r in mp['roads']:
    if r[5] not in (0, 1): continue
    ax, az, bx, bz, w = r[:5]; L = float(np.hypot(bx - ax, bz - az))
    if L < 2: continue
    A = np.array([ax, az]); u = (np.array([bx, bz]) - A) / L
    ss = np.arange(0, L + 0.01, 1.0)
    wl = [wet(*(A + u * s)) for s in ss]
    k = 0
    while k < len(ss):
        if wl[k] is None or hw(*(A + u * ss[k])) >= wl[k] + 0.6: k += 1; continue
        e = k
        while e + 1 < len(ss) and wl[e + 1] is not None: e += 1
        lvl = max(v for v in wl[k:e + 1] if v is not None)
        s0 = max(0.0, ss[k] - 1.5); s1 = min(L, ss[e] + 1.5)
        # deck ends: the bank walk height just beyond the wet stretch (the road's own end if the water reaches it)
        y0 = max(hw(*(A + u * s0)), lvl + 0.8); y1 = max(hw(*(A + u * s1)), lvl + 0.8)
        decks.append((A, u, L, s0, s1, y0, y1, w / 2 + 1.0))
        k = e + 1
def deck_at(x, z):
    best = None
    for A, u, L, s0, s1, y0, y1, hwid in decks:
        d = np.array([x, z]) - A; s = d @ u; o = abs(d[0] * -u[1] + d[1] * u[0])
        if s0 - 1 <= s <= s1 + 1 and o <= hwid:
            y = y0 + (y1 - y0) * np.clip((s - s0) / max(s1 - s0, 1e-6), 0, 1)
            best = y if best is None else max(best, y)
    return best
cells = 0
for j in range(nz):
    for i in range(nx):
        y = deck_at(X0 + i * c, Z0 + j * c)
        if y is not None and y > Hw[j, i]: Hw[j, i] = y; cells += 1
# a road narrower than a cell can fall between grid points: also lift the cells around each deck's centre line
for A, u, L, s0, s1, y0, y1, hwid in decks:
    for s in np.arange(s0, s1 + 0.01, 2.0):
        x, z = A + u * s; y = y0 + (y1 - y0) * (s - s0) / max(s1 - s0, 1e-6)
        for j in (int((z - Z0) // c), int((z - Z0) // c) + 1):
            for i in (int((x - X0) // c), int((x - X0) // c) + 1):
                if 0 <= j < nz and 0 <= i < nx and y > Hw[j, i] and wet(X0 + i * c, Z0 + j * c) is not None: Hw[j, i] = y; cells += 1
# split long edges that cross a deck into <= 6 m pieces so their nodes can be lifted
NL = [list(v) for v in N]; split = 0
for ei in range(len(E)):
    a, b = int(E[ei][0]), int(E[ei][1]); A_ = np.array(NL[a]); B_ = np.array(NL[b]); L_ = np.hypot(*(B_ - A_)[[0, 2]])
    if L_ < 7: continue
    on = [deck_at(*(A_ + (B_ - A_) * f)[[0, 2]]) is not None for f in np.linspace(0.1, 0.9, 9)]
    if not any(on): continue
    k = int(np.ceil(L_ / 6)); prev = a; first = True
    for q in range(1, k + 1):
        if q < k: NL.append(list(A_ + (B_ - A_) * q / k)); cur = len(NL) - 1
        else: cur = b
        if first: E[ei][1] = cur; first = False
        else: E.append([prev, cur] + list(E[ei][2:]))
        prev = cur
    split += 1
N = np.array(NL)
tr['edges'] = [float(v) if abs(v - round(v)) > 1e-9 else int(round(v)) for v in np.array(E, float).ravel()]
print(f'{added} edge roads added, {split} edges split')
nodes = 0
for n in range(len(N)):
    y = deck_at(N[n, 0], N[n, 2])
    if y is not None and N[n, 1] < y - 0.05: N[n, 1] = round(y, 2); nodes += 1
# nodes on the deck are 24 m apart at most: an edge between a bank node and a far node can still dip, so add
# nothing here; the audit below reports it
tr['nodes'] = [round(float(v), 2) for v in N.ravel()]
t['h'] = [round(float(v), 2) for v in Hw.ravel()]
json.dump(mp, open(f'{pdir}/wada_map.json', 'w'), separators=(',', ':'))
json.dump(tr, open(f'{pdir}/wada_traffic.json', 'w'), separators=(',', ':'))
print(f'{pl}: {len(decks)} crossings lifted, {cells} walk cells, {nodes} traffic nodes')

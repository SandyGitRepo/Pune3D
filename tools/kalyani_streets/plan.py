#!/usr/bin/env python3
"""Plan the Kalyani Nagar street-level detail from the map data.

Reads dist/pune-3d/kalyani/wada_map.json and wada_labels.json and writes
dist/pune-3d/landmarks/kalyani_streets.json, which landmarks/kalyani_streets.js turns into meshes:
  paths  : footpath runs [ax, az, bx, bz, nx, nz, w]   (inner kerb edge a->b, n points away from the road)
  walls  : compound wall runs [ax, az, bx, bz, nx, nz, style]
  gates  : [x, z, rot, nameIndex, kind]
  shops  : [ax, az, bx, bz, nx, nz, [names...]]       (building front a->b, n out to the street)
  courts : forecourt quads [[x,z]*4] between the footpath and a shop front
  lamps  : [x, z, rot]
and the avenue tree positions, printed as a JS array for trees/city_hook.js (STREET_TREES.kalyani).
Usage: python3 tools/kalyani_streets/plan.py dist/pune-3d
"""
import json, math, sys, random
root = sys.argv[1]
M = json.load(open(f"{root}/kalyani/wada_map.json"))
LB = json.load(open(f"{root}/kalyani/wada_labels.json"))
R = random.Random(7)

roads = [r for r in M["roads"] if not r[5]]
blds = [[(b[k], b[k + 1]) for k in range(0, len(b), 2)] for b in M["buildings"]]

AVENUES = {"Central Avenue", "North Avenue", "Holy Cross Road", "West Avenue", "East Avenue", "South Avenue",
           "North Main Road", "Nagar Road", "Lane No 7", "Lane 5", "Lane G", "West Street Genba Moze Road",
           "Harinagar Road", "Palace View Road", "Road 10", "Road 6/11"}
alab = [(l["x"], -l["y"], l["text"]) for l in LB if l["style"] == "street" and l["text"] in AVENUES]
shops = [(l["x"], -l["y"], l["text"]) for l in LB if l["style"] == "shop" and not l["text"].startswith("Dr.")]

# areas rebuilt by the HD campus / societies modules (keep out)
PLOTS = [[195,360],[270,360],[480,255],[345,400],[500,180],[500,105],[480,330],[420,405],[500,30],[-10,65],[110,435],[185,435],[260,435],[-30,-10]]
def excluded(x, z):
    if 100 < x < 520 and 0 < z < 470: return True
    return any(abs(x - a) < 37 and abs(z - b) < 37 for a, b in PLOTS)

def dseg(x, z, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1e-9
    t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / L2))
    px, pz = ax + dx * t, az + dz * t
    return math.hypot(x - px, z - pz), t, px, pz

CELL = 30
def grid(items, boxf):
    g = {}
    for i, it in enumerate(items):
        x0, z0, x1, z1 = boxf(it)
        for a in range(int(math.floor(x0 / CELL)), int(math.floor(x1 / CELL)) + 1):
            for b in range(int(math.floor(z0 / CELL)), int(math.floor(z1 / CELL)) + 1):
                g.setdefault((a, b), []).append(i)
    return g
RG = grid(roads, lambda r: (min(r[0], r[2]) - r[4], min(r[1], r[3]) - r[4], max(r[0], r[2]) + r[4], max(r[1], r[3]) + r[4]))
BG = grid(blds, lambda p: (min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p)))
def near(g, x, z):
    s = set()
    a, b = int(math.floor(x / CELL)), int(math.floor(z / CELL))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): s.update(g.get((a + i, b + j), []))
    return s
def on_road(x, z, skip=-1, margin=0.3):
    for i in near(RG, x, z):
        if i == skip: continue
        r = roads[i]
        if dseg(x, z, *r[:4])[0] < r[4] / 2 + margin: return True
    return False
def pip(x, z, poly):
    c = False; n = len(poly)
    for i in range(n):
        (xi, zi), (xj, zj) = poly[i], poly[i - 1]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
    return c
def in_bld(x, z, pad=0.0):
    for i in near(BG, x, z):
        p = blds[i]
        if pip(x, z, p): return True
        if pad:
            for k in range(len(p)):
                if dseg(x, z, *p[k - 1], *p[k])[0] < pad: return True
    return False

# selected avenue segments: every wide road, plus 6 m+ roads near an avenue label
sel = []
for i, r in enumerate(roads):
    L = math.hypot(r[2] - r[0], r[3] - r[1])
    if L < 2: continue
    mx, mz = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
    if excluded(mx, mz): continue
    if r[4] >= 10 or (r[4] >= 6 and any(math.hypot(mx - a, mz - b) < 70 for a, b, _ in alab)):
        sel.append(i)
selset = set(sel)
print("selected segments", len(sel), file=sys.stderr)

FW = 2.4  # footpath width
paths, lamps, trees = [], [], []
for i in sel:
    r = roads[i]; ax, az, bx, bz, w = r[:5]
    L = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / L, (bz - az) / L
    for s in (-1, 1):
        nx, nz = -uz * s, ux * s
        n = max(1, int(L // 3)); step = L / n
        run = None
        for k in range(n + 1):
            ok = False
            if k < n:
                t = (k + 0.5) * step
                cx, cz = ax + ux * t, az + uz * t
                mx, mz = cx + nx * (w / 2 + FW / 2), cz + nz * (w / 2 + FW / 2)
                ox, oz = cx + nx * (w / 2 + FW), cz + nz * (w / 2 + FW)
                ok = not on_road(mx, mz, i, 0.2) and not in_bld(mx, mz) and not in_bld(ox, oz) and not excluded(mx, mz)
            if ok and run is None: run = k
            if not ok and run is not None:
                t0, t1 = run * step, k * step
                if t1 - t0 >= 2.9:
                    e = w / 2
                    paths.append([round(ax + ux * t0 + nx * e, 2), round(az + uz * t0 + nz * e, 2), round(ax + ux * t1 + nx * e, 2), round(az + uz * t1 + nz * e, 2), round(nx, 3), round(nz, 3), FW])
                    # trees and lamps along the run
                    tt = t0 + 5
                    while tt < t1 - 4:
                        x, z = ax + ux * tt + nx * (e + 1.0), az + uz * tt + nz * (e + 1.0)
                        if not on_road(x, z, i, 2.5) and not in_bld(x, z, 4.0): trees.append((x, z, r[4]))
                        tt += 13 + R.random() * 4
                    if s == 1 or r[4] >= 10:
                        tt = t0 + 8
                        while tt < t1 - 3:
                            x, z = ax + ux * tt + nx * (e + 0.35), az + uz * tt + nz * (e + 0.35)
                            if not on_road(x, z, i, 1.0): lamps.append([round(x, 2), round(z, 2), round(math.atan2(-nx, -nz), 3)])
                            tt += 30
                run = None

# building fronts facing the avenues
SOC = ["Shanti Kunj CHS", "Kalyani Heights", "Gulmohar Apartments", "Silver Oak CHS", "Sai Krupa", "Nilgiri Apartments",
       "Rose Garden CHS", "Sunrise Towers", "Ashoka Vihar", "Parijat Apartments", "Madhuban CHS", "Green Acres",
       "Mohini Villa", "Ganga Vihar", "Trimurti CHS", "Anand Nagar CHS", "Shivam Residency", "Lotus Court",
       "Sahyadri Apartments", "Prabhat Vihar", "Nandanvan CHS", "Shree Ganesh Apartments", "Riverside Court", "Kalpataru CHS"]
GEN = ["Cafe", "Pharmacy", "Bakery", "Salon", "Boutique", "Opticians", "Dry Fruits", "Florist", "Mobile Store",
       "Stationers", "Clinic", "Paan Shop", "Kirana Stores", "Tailor", "Ice Cream", "Electricals"]
COMMERCIAL_ROADS = {"Central Avenue", "North Main Road", "Nagar Road", "East Avenue", "Lane No 7", "Lane 5", "Lane G", "Holy Cross Road"}

shopfronts, courts, fronts = [], [], []
res_int = {}  # (road index, side) -> list of (s0, s1, sgate)
for bi, p in enumerate(blds):
    n = len(p)
    area = sum(p[k - 1][0] * p[k][1] - p[k][0] * p[k - 1][1] for k in range(n)) / 2
    cx = sum(q[0] for q in p) / n; cz = sum(q[1] for q in p) / n
    if excluded(cx, cz): continue
    for k in range(n):
        (x0, z0), (x1, z1) = p[k - 1], p[k]
        el = math.hypot(x1 - x0, z1 - z0)
        if el < 5: continue
        ex, ez = (x1 - x0) / el, (z1 - z0) / el
        # outward normal: for ccw (area>0, x right z down this is screen-cw) pick by centroid test
        nx, nz = ez, -ex
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        if nx * (mx - cx) + nz * (mz - cz) < 0: nx, nz = -nx, -nz
        best = None
        for i in sel:
            r = roads[i]
            d, t, px, pz = dseg(mx, mz, *r[:4])
            if t <= 0.0 or t >= 1.0: continue
            if d < r[4] / 2 + 2.0 or d > r[4] / 2 + 30: continue
            if ((px - mx) * nx + (pz - mz) * nz) / d < 0.8: continue
            if best is None or d < best[0]: best = (d, i, t)
        if not best: continue
        d, i, t = best; r = roads[i]
        gap = d - r[4] / 2 - FW
        lab = [s for s in shops if dseg(s[0], s[1], x0, z0, x1, z1)[0] < 7]
        rname = min(alab, key=lambda a: math.hypot(a[0] - mx, a[1] - mz))[2] if alab else ""
        commercial = bool(lab) or (rname in COMMERCIAL_ROADS and gap < 10 and R.random() < 0.45)
        if commercial:
            names = [s[2] for s in lab] or [R.choice(GEN)]
            o = 0.2
            shopfronts.append([round(x0 + nx * o, 2), round(z0 + nz * o, 2), round(x1 + nx * o, 2), round(z1 + nz * o, 2), round(nx, 3), round(nz, 3), names])
            if gap > 0.6:
                # forecourt from the front to the back of the footpath
                courts.append([[round(x0 + nx * o, 2), round(z0 + nz * o, 2)], [round(x1 + nx * o, 2), round(z1 + nz * o, 2)],
                               [round(x1 + nx * (gap + o), 2), round(z1 + nz * (gap + o), 2)], [round(x0 + nx * (gap + o), 2), round(z0 + nz * (gap + o), 2)]])
        elif gap > 1.0:
            ax, az, bx, bz, w = r[:5]
            L = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / L, (bz - az) / L
            side = 1 if ((mx - ax) * (-uz) + (mz - az) * ux) > 0 else -1
            s0 = (x0 - ax) * ux + (z0 - az) * uz; s1 = (x1 - ax) * ux + (z1 - az) * uz
            if s0 > s1: s0, s1 = s1, s0
            res_int.setdefault((i, side), []).append((s0 - 2.5, s1 + 2.5, (s0 + s1) / 2))

walls, gates = [], []
gi = 0
for (i, side), ivs in res_int.items():
    r = roads[i]; ax, az, bx, bz, w = r[:5]
    L = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / L, (bz - az) / L
    nx, nz = -uz * side, ux * side
    off = w / 2 + FW + 0.15
    ivs.sort()
    merged = []
    for a, b, g in ivs:
        a, b = max(0, a), min(L, b)
        if b - a < 3: continue
        if merged and a <= merged[-1][1] + 1.5: merged[-1][1] = max(merged[-1][1], b); merged[-1][2].append(g)
        else: merged.append([a, b, [g]])
    style = R.randrange(4)
    for a, b, gs in merged:
        # split around side roads / buildings in 1 m steps
        sgood = []
        s = a
        while s < b:
            x, z = ax + ux * (s + 0.5) + nx * off, az + uz * (s + 0.5) + nz * off
            sgood.append(not on_road(x, z, i, 0.3) and not in_bld(x, z, 0.3))
            s += 1
        k = 0
        while k < len(sgood):
            if not sgood[k]: k += 1; continue
            j = k
            while j < len(sgood) and sgood[j]: j += 1
            s0, s1 = a + k, min(b, a + j)
            if s1 - s0 >= 3:
                # gate gaps
                gl = [g for g in gs if s0 + 3 < g < s1 - 3][:2]
                cur = s0
                for g in gl:
                    walls.append([round(ax + ux * cur + nx * off, 2), round(az + uz * cur + nz * off, 2), round(ax + ux * (g - 2.2) + nx * off, 2), round(az + uz * (g - 2.2) + nz * off, 2), round(nx, 3), round(nz, 3), style])
                    gates.append([round(ax + ux * g + nx * off, 2), round(az + uz * g + nz * off, 2), round(math.atan2(nx, nz), 3), gi % len(SOC), R.randrange(3)]); gi += 1
                    cur = g + 2.2
                walls.append([round(ax + ux * cur + nx * off, 2), round(az + uz * cur + nz * off, 2), round(ax + ux * s1 + nx * off, 2), round(az + uz * s1 + nz * off, 2), round(nx, 3), round(nz, 3), style])
            k = j

# medians between the two carriageways of a divided avenue (Central Ave: 1 m raised planter with white walls and a
# grey band; East Ave: a 3 m planter with black-and-white kerb blocks under the Metro viaduct)
medians = []
seen = set()
for ii, i in enumerate(sel):
    ri = roads[i]; ax, az, bx, bz, wi = ri[:5]
    Li = math.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / Li, (bz - az) / Li
    if Li < 6: continue
    for j in near(RG, (ax + bx) / 2, (az + bz) / 2):
        if j == i or j not in selset or (min(i, j), max(i, j)) in seen: continue
        rj = roads[j]; cx, cz, dx, dz, wj = rj[:5]
        Lj = math.hypot(dx - cx, dz - cz)
        if Lj < 6: continue
        vx, vz = (dx - cx) / Lj, (dz - cz) / Lj
        if abs(ux * vx + uz * vz) < 0.985: continue
        # lateral offset of j's midpoint from i's line
        mx, mz = (cx + dx) / 2, (cz + dz) / 2
        off = (mx - ax) * (-uz) + (mz - az) * ux
        half = (wi + wj) / 2
        if not (3 < abs(off) < half + 3): continue
        # overlap along i
        s0 = max(0, min((cx - ax) * ux + (cz - az) * uz, (dx - ax) * ux + (dz - az) * uz))
        s1 = min(Li, max((cx - ax) * ux + (cz - az) * uz, (dx - ax) * ux + (dz - az) * uz))
        if s1 - s0 < 6: continue
        seen.add((min(i, j), max(i, j)))
        gap = abs(off) - half
        w = 3.0 if gap < 0.5 else max(0.8, min(2.0, gap))
        kind = 1 if gap < 0.5 else 0
        sgn = 1 if off > 0 else -1
        # offset from i's centre to the median centre
        mo = sgn * (wi / 2 + (gap / 2 if gap >= 0.5 else -(-gap) / 2))
        # split around cross roads
        s = s0 + 1; run = None
        while s <= s1:
            x, z = ax + ux * s + (-uz) * mo, az + uz * s + ux * mo
            ok = s < s1 - 1 and not excluded(x, z)
            if ok:
                for k2 in near(RG, x, z):
                    if k2 in (i, j): continue
                    r2 = roads[k2]
                    L2 = math.hypot(r2[2] - r2[0], r2[3] - r2[1]) or 1
                    if abs(((r2[2] - r2[0]) * ux + (r2[3] - r2[1]) * uz) / L2) > 0.95: continue  # other parallel pieces
                    if dseg(x, z, *r2[:4])[0] < r2[4] / 2 + 2: ok = False; break
            if ok and run is None: run = s
            if not ok and run is not None:
                if s - run >= 4:
                    p0 = (ax + ux * run - uz * mo, az + uz * run + ux * mo); p1 = (ax + ux * s - uz * mo, az + uz * s + ux * mo)
                    medians.append([round(p0[0], 2), round(p0[1], 2), round(p1[0], 2), round(p1[1], 2), round(w, 2), kind])
                run = None
            s += 1

# thin trees that crowd each other
tk = []
for x, z, w in trees:
    if all(math.hypot(x - a, z - b) > 18 for a, b, _ in tk): tk.append((x, z, w))
SPEC = ["raintree", "raintree", "gulmohar", "neem", "raintree", "peepal", "amaltas", "neem"]
treejs = [[SPEC[R.randrange(len(SPEC))], round(x, 1), round(z, 1)] for x, z, w in tk]

out = {"soc": SOC, "medians": medians, "paths": paths, "walls": walls, "gates": gates, "shops": shopfronts, "courts": courts, "lamps": lamps}
json.dump(out, open(f"{root}/landmarks/kalyani_streets.json", "w"), separators=(",", ":"))
json.dump(treejs, open("/tmp/kalyani_trees.json", "w"), separators=(",", ":"))
print({k: len(v) for k, v in out.items()}, "trees", len(treejs), file=sys.stderr)

"""Add infill shop blocks to the gaps in the baked FC Road / JM Road fronts (v52).

Both roads are lined almost continuously with shops in reality, but the Deccan map has long empty stretches. For each
side of each road this walks the centreline in 1 m steps, finds gaps of 8 m or more with no baked front, cuts them into
lots of 7-16 m and keeps a lot only if its 10 m deep block is clear of rendered buildings and landmarks (occupancy grid
from bake_fronts.js), of every mapped road and footpath, of parks and water, and of the listed campus frontages.
Kept lots are appended to dist/pune-3d/landmarks/fcjm_fronts.js as fronts with `infill: depth`.

Usage: python3 tools/fcjm/infill.py   (after node tools/fcjm/bake_fronts.js)
"""
import json, math, os, random

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FR = os.path.join(ROOT, "dist/pune-3d/landmarks/fcjm_fronts.js")
HERE = os.path.dirname(os.path.abspath(__file__))

txt = open(FR).read()
data = json.loads(txt[txt.index("{"):txt.rindex("}") + 1])
data["fronts"] = [f for f in data["fronts"] if not f.get("infill")]
occ = json.load(open(os.path.join(HERE, "occupancy.json")))
OC = occ["cell"]; OCC = set(occ["occ"])
M = json.load(open(os.path.join(ROOT, "dist/pune-3d/deccan/wada_map.json")))
TERR = M["terrain"]

# wall line distance from the centreline per road/side (a little in front of the median baked front)
D_INF = {("fc", "L"): 15.0, ("fc", "R"): 12.0, ("jm", "L"): 15.5, ("jm", "R"): 14.5}
DEPTH = 10.0
# frontages that stay open: Fergusson College campus (FC west), Sambhaji Udyan and Balgandharva (JM east)
KEEP_OPEN = [
    ("fc", "*", (-700, -620, -575, -40)),   # Fergusson campus wall and gate, west side (x0, z0, x1, z1)
    ("jm", "R", (-500, -250, 400, 700)),    # Sambhaji Udyan railings, south-east side from Balgandharva to Deccan
]


def ground(x, z):
    t = TERR; fx = (x - t["x0"]) / t["cell"]; fz = (z - t["z0"]) / t["cell"]
    i = max(0, min(t["nx"] - 2, int(math.floor(fx)))); j = max(0, min(t["nz"] - 2, int(math.floor(fz))))
    u = min(1, max(0, fx - i)); v = min(1, max(0, fz - j)); h = t["h"]; n = t["nx"]
    return (h[j * n + i] * (1 - u) * (1 - v) + h[j * n + i + 1] * u * (1 - v) + h[(j + 1) * n + i] * (1 - u) * v + h[(j + 1) * n + i + 1] * u * v)


def pip(px, pz, poly):
    ins = False; n = len(poly) // 2
    for k in range(n):
        x1, z1 = poly[2 * k], poly[2 * k + 1]; x2, z2 = poly[(2 * k + 2) % (2 * n)], poly[(2 * k + 3) % (2 * n)]
        if (z1 > pz) != (z2 > pz) and px < (x2 - x1) * (pz - z1) / (z2 - z1 + 1e-12) + x1: ins = not ins
    return ins


def seg_d(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az; L = dx * dx + dz * dz
    t = 0 if L == 0 else max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / L))
    return math.hypot(px - ax - t * dx, pz - az - t * dz)


def main():
    rnd = random.Random(52)
    added = []
    for road in ("fc", "jm"):
        P = data["roads"][road]
        S = [0.0]
        for i in range(1, len(P)): S.append(S[-1] + math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))
        Ltot = S[-1]

        def at(s):
            i = 0
            while i < len(S) - 2 and S[i + 1] < s: i += 1
            L = S[i + 1] - S[i]; t = (s - S[i]) / L
            ax, az = P[i]; bx, bz = P[i + 1]
            return ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / L, (bz - az) / L

        # roads other than this one, near the corridor
        near = []
        for r in M["roads"]:
            mx, mz = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            dmin = min(seg_d(mx, mz, *P[i], *P[i + 1]) for i in range(len(P) - 1))
            if dmin < 60: near.append(r)
        for side in ("L", "R"):
            sg = -1 if side == "L" else 1
            cov = [False] * (int(Ltot) + 1)
            for f in data["fronts"]:
                if f["road"] != road or f["side"] != side: continue
                for s in range(int(f["s"][0]) - 1, int(f["s"][1]) + 2):
                    if 0 <= s < len(cov): cov[s] = True
            s = 0
            while s < len(cov):
                if cov[s]: s += 1; continue
                e = s
                while e < len(cov) and not cov[e]: e += 1
                # gap [s, e)
                a = s + 1
                while e - 1 - a >= 7:
                    w = min(e - 1 - a, rnd.uniform(7, 16))
                    if e - 1 - (a + w) < 7 and e - 1 - a <= 18: w = e - 1 - a
                    lot = try_lot(road, side, sg, a, a + w, at, near, Ltot)
                    if lot: added.append(lot)
                    a += w + (0.0 if lot else 2.0)
                s = e
    data["fronts"].extend(added)
    data["walls"] = boundary_walls()
    data["props"] = props()
    out = "// Baked by tools/fcjm/bake_fronts.js + infill.py from the Deccan map's rendered buildings. Do not edit by hand.\n"
    out += "export const FCJM = " + json.dumps(data, separators=(",", ":")) + ";\n"
    open(FR, "w").write(out)
    for road in ("fc", "jm"):
        A = [f for f in added if f["road"] == road]
        print(road, "infill lots", len(A), "m", round(sum(f["s"][1] - f["s"][0] for f in A)))


def road_fns(road):
    P = data["roads"][road]
    S = [0.0]
    for i in range(1, len(P)): S.append(S[-1] + math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]))

    def at(s):
        s = max(0, min(S[-1], s)); i = 0
        while i < len(S) - 2 and S[i + 1] < s: i += 1
        L = S[i + 1] - S[i]; t = (s - S[i]) / L
        ax, az = P[i]; bx, bz = P[i + 1]
        return ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / L, (bz - az) / L

    def station_at_z(z):  # first station whose point has this z (roads run roughly north-south)
        best = (1e9, 0)
        for k in range(0, int(S[-1]) + 1):
            x_, z_, _, _ = at(k)
            if abs(z_ - z) < best[0]: best = (abs(z_ - z), k)
        return best[1]
    return P, S, at, station_at_z


def clear_line(road, pts, margin=0.6):
    """True where a wall point is clear of other roads (so side lanes and gates stay open) and of buildings."""
    P = data["roads"][road]
    out = []
    for (x, z) in pts:
        ok = True
        for r in M["roads"]:
            if min(abs(r[0] - x), abs(r[2] - x)) > 80 and (r[0] - x) * (r[2] - x) > 0: continue
            dc = min(seg_d(r[0], r[1], *P[i], *P[i + 1]) for i in range(len(P) - 1)) if False else 0
            if seg_d(x, z, r[0], r[1], r[2], r[3]) < r[4] / 2 + margin:
                # ignore the road itself (segments that run along the centreline)
                mx, mz = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
                if min(seg_d(mx, mz, *P[i], *P[i + 1]) for i in range(len(P) - 1)) < 4: continue
                ok = False; break
        if ok:
            ci, cj = math.floor(x / OC), math.floor(z / OC)
            if f"{ci},{cj}" in OCC: ok = False
        out.append(ok)
    return out


def boundary_walls():
    """Street View 2026: FC Rd west = Fergusson College boundary, long green corrugated tin hoarding with graffiti
    (18.522-18.525); JM Rd east = Sambhaji Park, red low wall with white railing (18.520-18.521, continued along the
    park). Walls stand at the back of the footpath and break at every side lane / gate."""
    walls = []
    for road, side, d, z0, z1, kind in (("fc", "R", 15.5, -600, -240, "hoarding"), ("jm", "R", 14.0, -140, 330, "parkwall")):
        P, S, at, sz = road_fns(road)
        sa, sb = sorted((sz(z0), sz(z1)))
        sg = -1 if side == "L" else 1
        pts = []
        for k in range(sa, sb + 1):
            x, z, ux, uz = at(k); pts.append((x + sg * uz * d, z - sg * ux * d))
        ok = clear_line(road, pts)
        run = []
        for p, o in zip(pts + [None], ok + [False]):
            if o and p: run.append(p); continue
            if len(run) >= 4:
                for i in range(0, len(run) - 1, 6):
                    a, e = run[i], run[min(len(run) - 1, i + 6)]
                    if a == e: continue
                    walls.append({"kind": kind, "road": road, "a": [round(a[0], 2), round(a[1], 2)], "e": [round(e[0], 2), round(e[1], 2)],
                                  "n": [round(-sg * (at(0)[3]), 3), 0], "gy": round(min(ground(*a), ground(*e)), 2)})
            run = []
    # wall normal: point towards the road centre
    for w in walls:
        P, S, at, sz = road_fns(w["road"])
        mx, mz = (w["a"][0] + w["e"][0]) / 2, (w["a"][1] + w["e"][1]) / 2
        best = min(((seg_d(mx, mz, *P[i], *P[i + 1]), i) for i in range(len(P) - 1)))
        ax, az = P[best[1]]; bx, bz = P[best[1] + 1]; dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz) or 1
        t = max(0, min(1, ((mx - ax) * dx + (mz - az) * dz) / (L * L))); px, pz = ax + dx * t, az + dz * t
        nl = math.hypot(px - mx, pz - mz) or 1; w["n"] = [round((px - mx) / nl, 3), round((pz - mz) / nl, 3)]
    print("walls", {k: round(sum(math.hypot(w["e"][0] - w["a"][0], w["e"][1] - w["a"][1]) for w in walls if w["kind"] == k)) for k in ("hoarding", "parkwall")})
    return walls


def props():
    """Single Street View landmarks: the rust-red truss foot-over bridge at the Sancheti (north) end of JM Rd, the small
    temple kiosk with a gold dome at the Ghole Rd corner of JM Rd, and the red postbox by the Vaishali lane on FC Rd."""
    out = []
    P, S, at, sz = road_fns("jm")
    x, z, ux, uz = at(22)  # as close to the north end as the map goes
    out.append({"kind": "fob", "x": round(x, 2), "z": round(z, 2), "ux": round(ux, 3), "uz": round(uz, 3), "half": 15.0, "gy": round(ground(x, z), 2)})
    s = sz(-330); x, z, ux, uz = at(s); d = 13.0; sg = -1  # west side (L)
    out.append({"kind": "shrine", "x": round(x + sg * uz * d, 2), "z": round(z - sg * ux * d, 2), "rot": round(math.atan2(-sg * uz, sg * ux), 3), "gy": round(ground(x + sg * uz * d, z - sg * ux * d), 2)})
    P, S, at, sz = road_fns("fc")
    s = sz(-89); x, z, ux, uz = at(s); d = 12.5; sg = -1  # east side (L)
    out.append({"kind": "postbox", "x": round(x + sg * uz * d, 2), "z": round(z - sg * ux * d, 2), "rot": round(math.atan2(-sg * uz, sg * ux), 3), "gy": round(ground(x + sg * uz * d, z - sg * ux * d), 2)})
    for p in out: print("prop", p)
    return out


def try_lot(road, side, sg, sa, sb, at, near, Ltot):
    if sa < 4 or sb > Ltot - 4: return None
    d = D_INF[(road, side)]
    ax, az, aux, auz = at(sa); bx, bz, bux, buz = at(sb)
    ox, oz = sg * auz, sg * -aux; ox2, oz2 = sg * buz, sg * -bux
    pa = (ax + ox * d, az + oz * d); pb = (bx + ox2 * d, bz + oz2 * d)
    # sample the block footprint
    pts = []
    for i in range(0, 9):
        t = i / 8
        for dd in (0.6, 2.5, 5.0, 7.5, DEPTH - 0.4):
            x = pa[0] + (pb[0] - pa[0]) * t + (ox * (1 - t) + ox2 * t) * dd
            z = pa[1] + (pb[1] - pa[1]) * t + (oz * (1 - t) + oz2 * t) * dd
            pts.append((x, z))
    for (x, z) in pts:
        if x < -1180 or x > 505 or z < -880 or z > 865: return None
        ci, cj = math.floor(x / OC), math.floor(z / OC)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if f"{ci + di},{cj + dj}" in OCC: return None
        for r in near:
            if seg_d(x, z, r[0], r[1], r[2], r[3]) < r[4] / 2 + 0.8: return None
        for poly in M["green"] + M["water"]:
            if pip(x, z, poly): return None
        for (rd, sd, (x0, z0, x1, z1)) in KEEP_OPEN:
            if rd == road and sd in ("*", side) and x0 < x < x1 and z0 < z < z1: return None
    gys = [ground(x, z) for x, z in pts]
    if max(gys) - min(gys) > 2.5: return None
    gy = min(ground(*pa), ground(*pb))
    # storeys: FC mostly 2-4, JM 3-5 with the odd glass office
    import random as _r
    rr = _r.Random(int(sa * 7 + (1 if side == "L" else 3) + (11 if road == "jm" else 0)))
    fl = rr.choice([2, 3, 3, 4] if road == "fc" else [3, 3, 4, 5])
    H = 3.9 + (fl - 1) * 3.1 + 0.9
    return {"road": road, "side": side, "s": [round(sa, 1), round(sb, 1)], "a": [round(pa[0], 2), round(pa[1], 2)],
            "e": [round(pb[0], 2), round(pb[1], 2)], "n": [round(-ox, 3), round(-oz, 3)], "d": d,
            "y0": round(gy, 2), "y1": round(gy + H, 2), "gy": round(gy, 2), "infill": DEPTH, "floors": fl}


main()

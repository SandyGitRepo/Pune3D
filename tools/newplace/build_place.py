"""Build a complete Pune3D place (all files the viewer loads) from OpenStreetMap + Copernicus GLO-30.
usage: build_place.py PLACE OSM.json DEM.npy OUT_DIST  (OUT_DIST = dist/pune-3d)

The original Blender pipeline is not in the repo, so this writes the same file set directly:
  <place>/wada_ground.glb.txt   Ground, City_Roads, City_Green, City_Water, City_StreetLights, Cam_*
  <place>/wada_city.glb.txt     City_Buildings_Zone1/2 (facade UVs: u = metres along wall, v = 1 - metres up)
  <place>/wada_grounds/life/market/oldcity.glb.txt  near-empty stubs (HD landmarks are built in the browser)
  <place>/wada_map.json, wada_traffic.json, wada_props.json, wada_labels.json, wada_metro.json
  terrain/<place>_terrain.bin/.json (via terrain/make_place_terrain.py) and the place's heights baked in.
Shared files (movers, props, metro GLBs) are copied from an existing place.
Coordinates: x = east metres, z = south metres (north = -z), origin = the place's landmark (config centre)."""
import sys, os, json, math, shutil, subprocess, random
import numpy as np
import mapbox_earcut as earcut
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.ops import unary_union, linemerge
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(__file__))
from glb import Mesh, write_glb
from places import PLACES

place, osm_path, dem_path, dist = sys.argv[1:5]
P = PLACES[place]
lat0, lon0 = P["lat"], P["lon"]
HALF = P.get("half", 900)
rng = random.Random(hash(place) & 0xffff)
MLAT = 111132.92 - 559.82 * math.cos(2 * math.radians(lat0)); MLON = 111412.84 * math.cos(math.radians(lat0))
def loc(lat, lon): return ((lon - lon0) * MLON, -(lat - lat0) * MLAT)

osm = json.load(open(osm_path))
N = {int(k): v for k, v in osm["nodes"].items()}
WY = {int(k): v for k, v in osm["ways"].items()}
RL = {int(k): v for k, v in osm["rels"].items()}
def way_xy(nds): return [loc(N[n][0], N[n][1]) for n in nds if n in N]
AREA = box(-HALF, -HALF, HALF, HALF)

# ---------------------------------------------------------------- roads
ROAD = {  # highway -> (width, type, footpaths)
    "motorway": (16, 0, 0), "trunk": (16, 0, 1), "primary": (14, 0, 1), "secondary": (12, 0, 1), "tertiary": (9, 0, 1),
    "motorway_link": (8, 0, 0), "trunk_link": (8, 0, 0), "primary_link": (8, 0, 1), "secondary_link": (8, 0, 1), "tertiary_link": (7, 0, 0),
    "unclassified": (7, 0, 0), "residential": (6, 0, 0), "living_street": (5, 0, 0), "service": (4.5, 0, 0), "road": (6, 0, 0),
    "track": (3.5, 0, 0), "pedestrian": (4, 1, 0), "footway": (2, 1, 0), "path": (2, 1, 0), "steps": (2.5, 1, 0), "cycleway": (2.5, 1, 0),
}
roads = []        # [x1,z1,x2,z2,w,type]
road_ways = []    # (node ids, w, type, fp, tags)
CAR_FREE = Polygon(P["car_free"]) if P.get("car_free") else None
for wid, (nds, t) in WY.items():
    hw = t.get("highway")
    if hw not in ROAD or t.get("area") == "yes": continue
    w, ty, fp = ROAD[hw]
    if "lanes" in t and ty == 0:
        try: w = max(w, min(24, float(t["lanes"].split(";")[0]) * 3.3))
        except ValueError: pass
    if CAR_FREE is not None and ty == 0:  # service lanes inside a park become footpaths (no cars, no bridge decks over its pond)
        xy = way_xy(nds)
        if len(xy) >= 2 and CAR_FREE.contains(LineString(xy).interpolate(0.5, normalized=True)): w, ty, fp = 3.0, 1, 0
    road_ways.append((nds, w, ty, fp, t))

def clip_seg(x1, z1, x2, z2, h=HALF):
    t0, t1 = 0.0, 1.0; dx, dz = x2 - x1, z2 - z1
    for p, q in ((-dx, x1 + h), (dx, h - x1), (-dz, z1 + h), (dz, h - z1)):
        if p == 0:
            if q < 0: return None
        else:
            r = q / p
            if p < 0:
                if r > t1: return None
                t0 = max(t0, r)
            else:
                if r < t0: return None
                t1 = min(t1, r)
    return (x1 + t0 * dx, z1 + t0 * dz, x1 + t1 * dx, z1 + t1 * dz)

for nds, w, ty, fp, t in road_ways:
    xy = way_xy(nds)
    for a, b in zip(xy, xy[1:]):
        c = clip_seg(*a, *b)
        if c and math.hypot(c[2] - c[0], c[3] - c[1]) > 0.2:
            roads.append([round(v, 2) for v in c] + [w, ty])

# ---------------------------------------------------------------- polygons (buildings, water, green)
def rings_of_rel(members):
    segs = [way_xy(WY[r][0]) for (typ, r, role) in members if typ == "way" and r in WY and role in ("outer", "")]
    segs = [s for s in segs if len(s) >= 2]
    rings = []
    while segs:
        cur = segs.pop(0)
        changed = True
        while changed and math.dist(cur[0], cur[-1]) > 0.5:
            changed = False
            for i, s in enumerate(segs):
                if math.dist(cur[-1], s[0]) < 0.5: cur += s[1:]
                elif math.dist(cur[-1], s[-1]) < 0.5: cur += s[::-1][1:]
                elif math.dist(cur[0], s[-1]) < 0.5: cur = s[:-1] + cur
                elif math.dist(cur[0], s[0]) < 0.5: cur = s[::-1][:-1] + cur
                else: continue
                segs.pop(i); changed = True; break
        if len(cur) >= 4: rings.append(cur)
    return rings

def polys_where(pred):
    out = []
    for wid, (nds, t) in WY.items():
        if len(nds) >= 4 and nds[0] == nds[-1] and pred(t):
            xy = way_xy(nds)
            if len(xy) >= 4: out.append((Polygon(xy), t))
    for rid, (mem, t) in RL.items():
        if t.get("type") == "multipolygon" and pred(t):
            for r in rings_of_rel(mem): out.append((Polygon(r), t))
    res = []
    for p, t in out:
        if not p.is_valid: p = p.buffer(0)
        if p.is_empty: continue
        res.append((p, t))
    return res

def clipped(polys, area=AREA):
    res = []
    for p, t in polys:
        q = p.intersection(area)
        if q.is_empty: continue
        for g in (q.geoms if hasattr(q, "geoms") else [q]):
            if isinstance(g, Polygon) and g.area > 4: res.append((g, t))
    return res

is_water = lambda t: t.get("natural") == "water" or t.get("waterway") == "riverbank" or t.get("landuse") in ("reservoir", "basin")
water_polys = clipped(polys_where(is_water), AREA.buffer(P.get("water_pad", 320), join_style=2))
# rivers/streams given only as lines: buffer them to polygons
wl = []
for wid, (nds, t) in WY.items():
    ww = t.get("waterway")
    if ww in ("river", "canal", "stream"):
        width = float(t.get("width", "0").split()[0] or 0) if t.get("width", "").replace(".", "").split(" ")[0].isdigit() else {"river": 40, "canal": 8, "stream": 5}[ww]
        width = min(width, 45)
        xy = way_xy(nds)
        if len(xy) >= 2: wl.append(LineString(xy).buffer(width / 2, cap_style=2))
if wl:
    wu = unary_union(wl)
    have = unary_union([p for p, _ in water_polys]) if water_polys else None
    extra = wu.difference(have) if have is not None else wu
    for g in clipped([(extra, {"waterway": "river"})], AREA.buffer(P.get("water_pad", 320), join_style=2)):
        if g[0].area > 200: water_polys.append(g)
if P.get("extra_water"):  # a hand-drawn pond replaces the OSM water pieces it overlaps
    ew = unary_union([Polygon(r).buffer(25) for r in P["extra_water"]])
    water_polys = [(p, t) for p, t in water_polys if not p.intersects(ew)]
for ring in P.get("extra_water", []): water_polys.append((Polygon(ring), {"natural": "water", "water": "pond"}))
water_polys = [(p.simplify(1.5), t) for p, t in water_polys]
water_union = unary_union([p for p, _ in water_polys]) if water_polys else Polygon()

GREEN = lambda t: t.get("leisure") in ("park", "garden", "pitch", "golf_course", "recreation_ground", "nature_reserve") or \
    t.get("landuse") in ("grass", "forest", "meadow", "recreation_ground", "village_green", "orchard", "farmland", "cemetery") or \
    t.get("natural") in ("wood", "scrub", "grassland", "heath")
green_polys = [(p.difference(water_union), t) for p, t in clipped(polys_where(GREEN))]
green_polys = [(g, t) for p, t in green_polys for g in (p.geoms if hasattr(p, "geoms") else [p]) if isinstance(g, Polygon) and g.area > 30]
LAWN_OPEN = []
for wid in P.get("lawn_from_ways", []):  # e.g. a race-course infield: the closed track way, shrunk, as open lawn
    xy = way_xy(WY[int(wid)][0]) if int(wid) in WY else []
    if len(xy) > 3: green_polys.append((Polygon(xy).buffer(-12), {"leisure": "pitch"})); LAWN_OPEN.append(Polygon(xy).buffer(-12))

bld_polys = [(p, t) for p, t in polys_where(lambda t: "building" in t and t.get("building") not in ("no", "roof", "construction"))
             if AREA.contains(p.centroid) and 8 < p.area < 60000 and t.get("building") not in P.get("drop_building_types", [])]
# landmark footprints replaced by HD models in the browser: drop OSM buildings there
for (cx, cz, r) in P.get("clear", []):
    c = Point(cx, cz).buffer(r)
    bld_polys = [(p, t) for p, t in bld_polys if not p.intersects(c)]
bld_polys = [(p, t) for p, t in bld_polys if not water_union.contains(p.centroid)]
# named buildings the browser rebuilds in HD (office_kit.js): keep them in wada_map (obstacles), skip them in the city mesh
HD_SPEC = P.get("hd_buildings", [])
HD_IDX = {}
for k, spec in enumerate(HD_SPEC):
    pt = Point(*spec["at"])
    hit = [i for i, (p, t) in enumerate(bld_polys) if p.contains(pt) or p.distance(pt) < 1.0]
    if not hit: print("hd_buildings: nothing at", spec["at"], spec.get("name"), file=sys.stderr); continue
    HD_IDX[hit[0]] = k

def flat(p, n=1):
    xy = list(p.exterior.coords)[:-1]
    return [round(v, n) for q in xy for v in q]

mapj = {
    "roads": roads,
    "buildings": [flat(p) for p, _ in bld_polys],
    "water": [flat(p) for p, _ in water_polys],
    "green": [flat(p) for p, _ in green_polys],
    "fort": [flat(Polygon(f)) for f in P.get("fort", [])] + [flat(Polygon(way_xy(WY[w][0]))) for w in P.get("fort_ways", []) if w in WY],
    "landmarks": [{"name": l["name"], "x": l["x"], "z": l["z"]} for l in P["landmarks"]],
}

# ---------------------------------------------------------------- terrain
os.makedirs(f"{dist}/{place}", exist_ok=True)
tmp = f"/tmp/np/{place}_map2d.json"; json.dump(mapj, open(tmp, "w"))
tp = f"{dist}/terrain/{place}_terrain"
subprocess.run([sys.executable, f"{dist}/terrain/make_place_terrain.py", dem_path, tmp, str(lat0), str(lon0), tp, str(P.get("margin", 120))], check=True)
meta = json.load(open(tp + ".json")); Hq = np.load(tp + ".npy"); os.remove(tp + ".npy")
# hill forts: the bare-earth filter rounds off the cliff edges, so inside the fort (+ a rim) use the raw DSM
if P.get("raw_fort") and mapj["fort"]:
    from scipy import ndimage as nd
    from shapely.prepared import prep as _prep
    dem = np.load(dem_path).astype(np.float64)
    gx = X0_ = meta["x0"] + np.arange(meta["nx"]) * meta["cell"]; gz = meta["z0"] + np.arange(meta["nz"]) * meta["cell"]
    GX, GZ = np.meshgrid(gx, gz)
    col = ((lon0 + GX / MLON) - 73) * 3600; row = (19 - (lat0 - GZ / MLAT)) * 3600
    demS = nd.gaussian_filter(dem, 0.6)
    raw = nd.map_coordinates(demS, [row, col], order=1) - meta["base_asl"] - P.get("raw_fort_sink", 2.5)
    fp = unary_union([Polygon(list(zip(f[0::2], f[1::2]))).buffer(0) for f in mapj["fort"]])
    inside = np.array([[fp.contains(Point(x, z)) for x in gx] for z in gz])
    dist_out = nd.distance_transform_edt(~inside) * meta["cell"]
    w = np.clip(1 - dist_out / P.get("raw_fort_rim", 90), 0, 1); w = w * w * (3 - 2 * w)
    Hq = Hq * (1 - w) + raw * w
    if not P.get("shape"):
        lo_, hi_ = float(Hq.min()), float(Hq.max()); meta["min"], meta["max"] = round(lo_, 2), round(hi_, 2)
        open(tp + ".bin", "wb").write(np.round((Hq - lo_) / max(hi_ - lo_, 1e-6) * 65535).astype("<u2").tobytes())
# flat pads for stadiums and the like: [cx, cz, rx, rz, rot] ellipses set to their mean height, blended over 30 m
if P.get("flatten"):
    gx = meta["x0"] + np.arange(meta["nx"]) * meta["cell"]; gz = meta["z0"] + np.arange(meta["nz"]) * meta["cell"]
    GX, GZ = np.meshgrid(gx, gz)
    for (cx, cz, rx, rz, rot) in P["flatten"]:
        c, s_ = math.cos(rot), math.sin(rot); u = (GX - cx) * c - (GZ - cz) * s_; v = (GX - cx) * s_ + (GZ - cz) * c
        e = np.sqrt((u / rx) ** 2 + (v / rz) ** 2); inside = e <= 1
        lvl = float(np.mean(Hq[inside])) if inside.any() else 0.0
        d = (e - 1) * min(rx, rz); w = np.clip(1 - d / 30, 0, 1); w = w * w * (3 - 2 * w)
        Hq = Hq * (1 - w) + lvl * w
    if not P.get("shape"):
        lo_, hi_ = float(Hq.min()), float(Hq.max()); meta["min"], meta["max"] = round(lo_, 2), round(hi_, 2)
        open(tp + ".bin", "wb").write(np.round((Hq - lo_) / max(hi_ - lo_, 1e-6) * 65535).astype("<u2").tobytes())
# a place's own extra shaping (e.g. a dam crest cut, a fort plateau), applied to the grid then re-saved
if P.get("shape"):
    import importlib; sh = importlib.import_module("shape_" + place); Hq = sh.shape(Hq, meta)
    lo_, hi_ = float(Hq.min()), float(Hq.max()); meta["min"], meta["max"] = round(lo_, 2), round(hi_, 2)
    open(tp + ".bin", "wb").write(np.round((Hq - lo_) / max(hi_ - lo_, 1e-6) * 65535).astype("<u2").tobytes())
meta["baked"] = True; meta["src"] += "; built by tools/newplace/build_place.py"
json.dump(meta, open(tp + ".json", "w"))
# decode exactly as the browser does (16-bit)
raw = np.fromfile(tp + ".bin", "<u2").astype(np.float64)
H = (meta["min"] + raw / 65535 * (meta["max"] - meta["min"])).reshape(meta["nz"], meta["nx"])
X0, Z0, CELL, NX, NZ = meta["x0"], meta["z0"], meta["cell"], meta["nx"], meta["nz"]
def gh(x, z):
    u = np.clip((np.asarray(x, float) - X0) / CELL, 0, NX - 1.001); v = np.clip((np.asarray(z, float) - Z0) / CELL, 0, NZ - 1.001)
    i = np.floor(u).astype(int); j = np.floor(v).astype(int); a = u - i; b = v - j
    return (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b
if P.get("pond_level") is not None and P.get("extra_water"):  # hand-drawn ponds come last in water_levels
    meta["water_levels"][-len(P["extra_water"]):] = [P["pond_level"]] * len(P["extra_water"]); json.dump(meta, open(tp + ".json", "w"))
if P.get("valley_water") is not None:  # terrain_ground.js paints the river-valley soil up to 16 m above meta.water
    meta["water"] = P["valley_water"]; json.dump(meta, open(tp + ".json", "w"))
WLEV = meta.get("water_levels") or []
mapj["terrain"] = {"x0": X0, "z0": Z0, "cell": CELL, "nx": NX, "nz": NZ, "h": [round(float(v), 2) for v in H.ravel()]}

# ---------------------------------------------------------------- helpers
def lin(hexc): return [((hexc >> s) & 255) / 255 for s in (16, 8, 0)]
def tri_poly(p):
    """earcut a shapely polygon (with holes) -> (xy[N,2], tris[M,3])"""
    rings = [np.array(p.exterior.coords)[:-1]] + [np.array(r.coords)[:-1] for r in p.interiors]
    verts = np.concatenate(rings); ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
    t = earcut.triangulate_float64(verts, ends).reshape(-1, 3)
    return verts, t

def drape(p, step=9.0, lift=0.05, level=None):
    """triangulate polygon finely so it follows the terrain (or sits flat at `level`)"""
    if p.area > 60 and level is None:
        p = p.segmentize(step)
        minx, minz, maxx, maxz = p.bounds
        pts = [Point(x, z) for x in np.arange(minx + step / 2, maxx, step) for z in np.arange(minz + step / 2, maxz, step)]
        inner = p.buffer(-step * 0.4)
        pts = [q for q in pts if inner.contains(q)]
        if pts:
            from shapely import constrained_delaunay_triangles
            from shapely.geometry import MultiPoint
            # constrained triangulation of polygon + interior points via earcut on a fan isn't possible; use Delaunay then filter
            import shapely
            tri = shapely.delaunay_triangles(MultiPoint(list(p.exterior.coords) + [c for r in p.interiors for c in r.coords] + [(q.x, q.y) for q in pts]))
            vid, pts_, t = {}, [], []
            for tg in tri.geoms:
                if not p.contains(tg.centroid): continue
                f = []
                for (x, z) in list(tg.exterior.coords)[:3]:
                    k = (round(x, 3), round(z, 3))
                    if k not in vid: vid[k] = len(pts_); pts_.append(k)
                    f.append(vid[k])
                t.append(f)
            if not t: return np.zeros((0, 3)), np.zeros((0, 3), int)
            xy = np.array(pts_, float); t = np.array(t)
            y = gh(xy[:, 0], xy[:, 1]) + lift
            return np.column_stack([xy[:, 0], y, xy[:, 1]]), t
    xy, t = tri_poly(p)
    y = np.full(len(xy), level) if level is not None else gh(xy[:, 0], xy[:, 1]) + lift
    return np.column_stack([xy[:, 0], y, xy[:, 1]]), t

# ---------------------------------------------------------------- wada_ground
ground = Mesh()
E = HALF + 400
gpos = [[-E, 0, -E], [E, 0, -E], [E, 0, E], [-E, 0, E]]
gtint = P.get("ground_tint", 0xb9ab8f)
ground.add("City_Ground", gpos, [[0, 2, 1], [0, 3, 2]], col=[[64 / 255, 108 / 255, 63 / 255, 128 / 255]] * 4)

# bridges: road ways tagged bridge -> straight decks between the banks
roads_mesh = Mesh(); deck_mesh = Mesh()
def ribbon(m, mat, pts, w, ys, col, v0=0.0):
    pts = np.array(pts, float)
    if len(pts) < 2: return
    d = np.diff(pts, axis=0); L = np.linalg.norm(d, axis=1); ok = L > 0.05
    if not ok.any(): return
    tang = np.zeros_like(pts)
    tang[:-1] += d / np.maximum(L, 1e-6)[:, None]; tang[1:] += d / np.maximum(L, 1e-6)[:, None]
    tang /= np.maximum(np.linalg.norm(tang, axis=1), 1e-6)[:, None]
    nrm = np.column_stack([-tang[:, 1], tang[:, 0]])
    lft = pts + nrm * w / 2; rgt = pts - nrm * w / 2
    s = np.concatenate([[0], np.cumsum(L)])
    yl = ys if ys is not None else gh(lft[:, 0], lft[:, 1]) + 0.06
    yr = ys if ys is not None else gh(rgt[:, 0], rgt[:, 1]) + 0.06
    if ys is None:  # keep the crown level across the road on slopes (take the higher side, the bank stays under it)
        ymid = gh(pts[:, 0], pts[:, 1]) + 0.06
        yl = np.maximum(yl, ymid - 0.15); yr = np.maximum(yr, ymid - 0.15)
    pos = np.empty((len(pts) * 2, 3)); pos[0::2] = np.column_stack([lft[:, 0], yl, lft[:, 1]]); pos[1::2] = np.column_stack([rgt[:, 0], yr, rgt[:, 1]])
    uv = np.empty((len(pts) * 2, 2)); uv[0::2] = np.column_stack([np.zeros(len(pts)), s / 4 + v0]); uv[1::2] = np.column_stack([np.full(len(pts), w / 4), s / 4 + v0])
    idx = []
    for k in range(len(pts) - 1):
        a = 2 * k; idx += [[a, a + 2, a + 1], [a + 1, a + 2, a + 3]]
    m.add(mat, pos, idx, uv, [col] * len(pos))

bridge_segments = []
for nds, w, ty, fp, t in road_ways:
    xy = way_xy(nds)
    if len(xy) < 2: continue
    ls = LineString(xy).intersection(AREA)
    if ls.is_empty: continue
    parts = ls.geoms if hasattr(ls, "geoms") else [ls]
    for part in parts:
        if not isinstance(part, LineString) or part.length < 1: continue
        seg = part.segmentize(P.get("road_step", 11.0))
        pts = np.array(seg.coords)
        asph = [108 / 255, 104 / 255, 82 / 255, 125 / 255] if ty == 0 else [123 / 255, 126 / 255, 61 / 255, 151 / 255]
        mat = "City_Asphalt" if ty == 0 else "City_Paving"
        if t.get("bridge") in ("yes", "viaduct"):
            y0 = gh(pts[0, 0], pts[0, 1]) + 0.3; y1 = gh(pts[-1, 0], pts[-1, 1]) + 0.3
            s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); f = s / max(s[-1], 1e-6)
            ys = y0 + (y1 - y0) * f
            ys = np.maximum(ys, gh(pts[:, 0], pts[:, 1]) + 0.3)
            ribbon(deck_mesh, "City_BridgeDeck", pts, w + 1.2, ys, lin(0x8d877c) + [1])
            bridge_segments.append((pts, ys, w))
        else:
            ribbon(roads_mesh, mat, pts, w, None, asph)

# sports tracks (leisure=track ways): race-course turf, dirt and running tracks as ribbons on the ground
track_mesh = Mesh()
for wid, (nds, t) in WY.items():
    if t.get("leisure") != "track" or t.get("area") == "yes": continue
    xy = way_xy(nds)
    if len(xy) < 2: continue
    ls = LineString(xy).intersection(AREA)
    for part in (ls.geoms if hasattr(ls, "geoms") else [ls]):
        if not isinstance(part, LineString) or part.length < 2: continue
        pts = np.array(part.segmentize(6.0).coords)
        surf = t.get("surface", "grass" if t.get("sport") == "horse_racing" else "tartan")
        w = float(t["width"]) if t.get("width", "").replace(".", "").isdigit() else (18 if t.get("sport") == "horse_racing" else 7)
        if surf == "grass": ribbon(track_mesh, "City_Grass", pts, w, None, [118 / 255, 150 / 255, 80 / 255, 110 / 255])
        elif surf in ("dirt", "sand", "ground", "earth"): ribbon(track_mesh, "City_Paving", pts, w, None, [150 / 255, 112 / 255, 78 / 255, 160 / 255])
        else: ribbon(track_mesh, "City_Paving", pts, w, None, [168 / 255, 74 / 255, 56 / 255, 170 / 255])

green_mesh = Mesh()
LAWN = lambda t: t.get("leisure") in ("park", "garden", "pitch", "golf_course", "recreation_ground") or t.get("landuse") in ("grass", "village_green", "recreation_ground", "cemetery")
for p, t in green_polys:
    if not LAWN(t): continue  # woods, scrub and farmland: the terrain surfaces and the trees show them
    pos, tri = drape(p, lift=0.03)
    if len(tri): green_mesh.add("City_Grass", pos, tri, pos[:, [0, 2]] / 4, [[94 / 255, 112 / 255, 93 / 255, 97 / 255]] * len(pos))

water_mesh = Mesh()
for k, (p, t) in enumerate(water_polys):
    lv = WLEV[k] if k < len(WLEV) and WLEV[k] is not None else float(np.percentile(gh(*np.array(p.exterior.coords).T), 10))
    pos, tri = drape(p, level=lv)
    if len(tri): water_mesh.add("City_Water", pos, tri, pos[:, [0, 2]] / 8, [lin(0x3d5a5e) + [1]] * len(pos))

# street lights along wider car roads
lights = Mesh(); lamp_pts = []
for nds, w, ty, fp, t in road_ways:
    if ty != 0 or w < 8 or t.get("bridge"): continue
    xy = way_xy(nds)
    if len(xy) < 2: continue
    ls = LineString(xy).intersection(AREA)
    for part in (ls.geoms if hasattr(ls, "geoms") else [ls]):
        if not isinstance(part, LineString): continue
        d = 12.0; side = 1
        while d < part.length:
            a = part.interpolate(d); b = part.interpolate(min(part.length, d + 1))
            tx, tz = b.x - a.x, b.y - a.y; l = math.hypot(tx, tz) or 1; nx_, nz_ = -tz / l * side, tx / l * side
            px, pz = a.x + nx_ * (w / 2 + 0.6), a.y + nz_ * (w / 2 + 0.6)
            if not water_union.contains(Point(px, pz)): lamp_pts.append((px, pz, -nx_, -nz_))
            d += P.get("lamp_every", 42); side = -side
def boxm(m, mat, cx, cy, cz, sx, sy, sz, col, rot=0.0):
    c, s = math.cos(rot), math.sin(rot)
    v = []
    for dx, dy, dz in [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]:
        x, z = dx * sx / 2, dz * sz / 2
        v.append([cx + x * c - z * s, cy + dy * sy / 2, cz + x * s + z * c])
    f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [3, 0, 4], [3, 4, 7]]
    m.add(mat, v, f, None, [col] * 8)
for (px, pz, dx, dz) in lamp_pts:
    y = float(gh(px, pz)); rot = math.atan2(dz, dx)
    boxm(lights, "City_Metal", px, y + 4.5, pz, 0.16, 9, 0.16, [1, 1, 1, 1])
    boxm(lights, "City_Metal", px + dx * 0.9, y + 8.9, pz + dz * 0.9, 1.9, 0.1, 0.12, [1, 1, 1, 1], -rot)
    boxm(lights, "City_Lamp", px + dx * 1.7, y + 8.8, pz + dz * 1.7, 0.6, 0.12, 0.28, [1, 1, 1, 1], -rot)

cams = []
for c in P["cams"]:
    ex, ez, ty_ = c["eye"][0], c["eye"][2], c["target"]
    ey = float(gh(ex, ez)) + c["eye"][1] if c.get("rel", True) else c["eye"][1]
    tyy = float(gh(ty_[0], ty_[2])) + ty_[1] if c.get("rel", True) else ty_[1]
    cams.append({"name": c["name"], "camera": {"eye": [ex, ey, ez], "target": [ty_[0], tyy, ty_[2]], "yfov": c.get("yfov", 0.75)}})

MATS = {
    "City_Ground": {"pbrMetallicRoughness": {"roughnessFactor": 0.95, "metallicFactor": 0}},
    "City_Asphalt": {"pbrMetallicRoughness": {"roughnessFactor": 0.92, "metallicFactor": 0}},
    "City_Paving": {"pbrMetallicRoughness": {"roughnessFactor": 0.9, "metallicFactor": 0}},
    "City_BridgeDeck": {"pbrMetallicRoughness": {"roughnessFactor": 0.85, "metallicFactor": 0}},
    "City_Grass": {"pbrMetallicRoughness": {"roughnessFactor": 0.95, "metallicFactor": 0}},
    "City_Water": {"pbrMetallicRoughness": {"baseColorFactor": [0.13, 0.2, 0.22, 1], "roughnessFactor": 0.1, "metallicFactor": 0}},
    "City_Metal": {"pbrMetallicRoughness": {"baseColorFactor": [0.1, 0.1, 0.11, 1], "roughnessFactor": 0.5, "metallicFactor": 0.8}},
    "City_Lamp": {"pbrMetallicRoughness": {"baseColorFactor": [1, 0.85, 0.6, 1], "roughnessFactor": 0.4, "metallicFactor": 0}, "emissiveFactor": [1, 0.85, 0.6], "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": 3}}},
    "City_Facade": {"pbrMetallicRoughness": {"metallicFactor": 0}},
    "City_RoofFlat": {"pbrMetallicRoughness": {"roughnessFactor": 0.9, "metallicFactor": 0}},
    "City_RoofTile": {"pbrMetallicRoughness": {"roughnessFactor": 0.8, "metallicFactor": 0}},
}
# bridge piers down to the ground/riverbed
for pts, ys, w in bridge_segments:
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    for d in np.arange(12, s[-1] - 6, 18):
        k = np.searchsorted(s, d); k = min(max(k, 1), len(pts) - 1); f = (d - s[k - 1]) / max(s[k] - s[k - 1], 1e-6)
        x, z = pts[k - 1] + (pts[k] - pts[k - 1]) * f; y = ys[k - 1] + (ys[k] - ys[k - 1]) * f
        g = float(gh(x, z)) - 3
        if y - g > 2: boxm(deck_mesh, "City_BridgeDeck", x, (y + g) / 2, z, 1.6, y - g, w * 0.8, lin(0x77716a) + [1], math.atan2(pts[k][1] - pts[k - 1][1], pts[k][0] - pts[k - 1][0]))
for k in list(roads_mesh.parts): pass
gnodes = cams + [{"name": "City_Green", "mesh": green_mesh}, {"name": "City_Tracks", "mesh": track_mesh}, {"name": "City_Roads", "mesh": roads_mesh},
                 {"name": "City_StreetLights", "mesh": lights}, {"name": "City_Water", "mesh": water_mesh}, {"name": "Ground", "mesh": ground}]
# the bridge decks join City_Roads' node family for the road material treatment
gnodes.insert(len(cams) + 3, {"name": "City_Roads_Bridges", "mesh": deck_mesh})
write_glb(f"{dist}/{place}/wada_ground.glb.txt", gnodes, MATS)

# ---------------------------------------------------------------- buildings
PAL = P.get("palette", [0xe8dcc0, 0xefe6cf, 0xd9c7a0, 0xf1efe8, 0xe3cfb4, 0xcfd6d8, 0xe9d3b8, 0xd8b89a, 0xf0e2b6, 0xc9c3b5])
ROOF_FLAT = [0x8b857c, 0x9a948a, 0x7c766e, 0xa39b8f]
ROOF_TILE = [0x8f4a35, 0x9c5a3c, 0x7d4030, 0x6f5a4c]
road_lines = [LineString([(r[0], r[1]), (r[2], r[3])]).buffer(r[4] / 2 + 14) for r in roads if r[5] == 0 and r[4] >= 9]
shop_zone = unary_union(road_lines) if road_lines else Polygon()
zone1, zone2 = Mesh(), Mesh()
bld_records_hd = []
props = {k: [] for k in ("Prop_Tank", "Prop_Mumty", "Prop_Solar", "Prop_Dish", "Prop_AC")}
bld_records = []
def bheight(t, area):
    lv = None
    for k in ("building:levels", "levels"):
        if k in t:
            try: lv = float(t[k].split(";")[0]); break
            except ValueError: pass
    if "height" in t:
        try: return float(t["height"].replace("m", "").strip()), max(1, round(float(t["height"].replace("m", "")) / 3.2))
        except ValueError: pass
    if lv: return lv * 3.2 + 0.6, int(lv)
    b = t.get("building")
    d = P.get("levels", {})
    if b in d: lv = d[b]
    elif b in ("house", "detached", "hut", "shed", "garage", "bungalow", "farm_auxiliary", "cabin"): lv = rng.choice([1, 1, 2, 2])
    elif b in ("apartments", "residential"): lv = rng.choice([4, 5, 7, 7, 11, 12])
    elif b in ("commercial", "office", "retail", "hotel"): lv = rng.choice([4, 6, 8, 10])
    elif b in ("industrial", "warehouse"): lv = 2
    elif b in ("temple", "religious", "church", "mosque"): lv = 2
    else:
        lv = P.get("default_levels", lambda a, r: (r.choice([1, 2, 2, 3]) if a < 120 else r.choice([2, 3, 4]) if a < 500 else r.choice([3, 4, 6])))(area, rng)
    return lv * 3.2 + 0.6, int(lv)

hd_out = []
for bi, (p, t) in enumerate(bld_polys):
    if bi in HD_IDX:  # written to hd_buildings.json instead; entrance = the edge nearest a road
        spec = HD_SPEC[HD_IDX[bi]]; q = p.simplify(0.4)
        if spec.get("round"):  # softly rounded corners
            q2 = p.buffer(-spec["round"], join_style=1).buffer(spec["round"], join_style=1, resolution=3).simplify(0.3)
            if isinstance(q2, Polygon) and q2.area > p.area * 0.8: q = q2
        ext = np.array(q.exterior.coords)[:-1]
        if not Polygon(ext).exterior.is_ccw: ext = ext[::-1]
        gy = gh(ext[:, 0], ext[:, 1])
        best = None
        for j in range(len(ext)):
            a_, c_ = ext[j], ext[(j + 1) % len(ext)]; L = float(np.linalg.norm(c_ - a_))
            if L < 6: continue
            m_ = (a_ + c_) / 2
            dr = min((LineString([(r[0], r[1]), (r[2], r[3])]).distance(Point(*m_)) for r in roads if r[5] == 0 and abs(r[0] - m_[0]) < 150 and abs(r[1] - m_[1]) < 150), default=999)
            if spec.get("face"): dr = -float(np.dot((m_ - ext.mean(0)) / max(np.linalg.norm(m_ - ext.mean(0)), 1e-6), spec["face"]))
            if best is None or dr < best[0]: best = (dr, j)
        hd_out.append({**spec, "ring": [[round(float(x), 2), round(float(z), 2)] for x, z in ext], "g0": round(float(gy.min()), 2), "g1": round(float(gy.max()), 2),
                       "door": best[1] if best else 0})
        bld_records_hd.append(p)
        continue
    p = p.simplify(0.3)
    if not isinstance(p, Polygon) or p.area < 8: continue
    ext = np.array(p.exterior.coords)[:-1]
    if Polygon(ext).exterior.is_ccw: ext = ext[::-1]  # clockwise in x/z-south = ccw seen from above
    gy = gh(ext[:, 0], ext[:, 1])
    gmin, gmax = float(gy.min()), float(gy.max())
    hgt, lv = bheight(t, p.area)
    top = gmax + hgt
    col = lin(rng.choice(PAL)); col = [min(1, c * (0.92 + 0.12 * rng.random())) for c in col]
    shop = 1.0 if (lv <= 5 and shop_zone.contains(p.centroid) and p.area < 900) else 0.0
    m = zone1 if math.hypot(p.centroid.x, p.centroid.y) < P.get("zone1", 260) else zone2
    # walls (each edge its own quad: flat shading, u = metres along the wall, v = 1 - metres above the street)
    pos, uv, idx = [], [], []
    along = 0.0; n = len(ext)
    base = gmin - 1.2
    small_house = p.area < 160 and lv <= 2 and Polygon(ext).area / max(p.minimum_rotated_rectangle.area, 1) > 0.86
    parapet = 0.0 if small_house else 0.9
    for i in range(n):
        a, b = ext[i], ext[(i + 1) % n]; L = float(np.hypot(*(b - a)))
        k = len(pos)
        for (q, u) in ((a, along), (b, along + L)):
            pos.append([q[0], base, q[1]]); uv.append([u, 1 - (base - gmin)])
        for (q, u) in ((a, along), (b, along + L)):
            pos.append([q[0], top + parapet, q[1]]); uv.append([u, 1 - (top + parapet - gmin)])
        idx += [[k, k + 1, k + 3], [k, k + 3, k + 2]]
        along += L
    m.add("City_Facade", pos, idx, uv, [col + [shop]] * len(pos))
    if small_house:
        rr = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]
        e1, e2 = rr[1] - rr[0], rr[2] - rr[1]
        if np.linalg.norm(e1) < np.linalg.norm(e2): rr = np.roll(rr, -1, axis=0); e1, e2 = rr[1] - rr[0], rr[2] - rr[1]
        rh = min(2.4, np.linalg.norm(e2) * 0.42)
        c = rr.mean(0); ax = e1 / max(np.linalg.norm(e1), 1e-6) * max(0, (np.linalg.norm(e1) - np.linalg.norm(e2)) / 2)
        r1, r2 = c - ax, c + ax
        ov = 0.35  # eave overhang
        cc = rr.mean(0); rr2 = cc + (rr - cc) * (1 + ov / max(np.linalg.norm(e2) / 2, 0.5))
        v = [[q[0], top - 0.1, q[1]] for q in rr2] + [[r1[0], top + rh, r1[1]], [r2[0], top + rh, r2[1]]]
        f = [[0, 1, 5], [0, 5, 4], [1, 2, 5], [2, 3, 4], [2, 4, 5], [3, 0, 4]]
        rc = lin(rng.choice(ROOF_TILE))
        m.add("City_RoofTile", v, f, np.array(v)[:, [0, 2]] / 2, [rc + [1]] * len(v))
    else:
        try:
            xy, tri = tri_poly(Polygon(ext))
            rc = lin(rng.choice(ROOF_FLAT))
            m.add("City_RoofFlat", np.column_stack([xy[:, 0], np.full(len(xy), top), xy[:, 1]]), tri[:, ::-1], xy / 2, [rc + [1]] * len(xy))
        except Exception:
            pass
        # roof props (Blender frame: [x, -z, height, rot, sx, sy, sz])
        inner = p.buffer(-1.5)
        if not inner.is_empty and p.area > 50:
            rot = math.atan2(*(ext[1] - ext[0])[::-1])
            def spot():
                minx, minz, maxx, maxz = inner.bounds
                for _ in range(8):
                    x, z = rng.uniform(minx, maxx), rng.uniform(minz, maxz)
                    if inner.contains(Point(x, z)): return x, z
                return None
            for name, prob in (("Prop_Tank", 0.75), ("Prop_Mumty", 0.5 if lv >= 2 else 0), ("Prop_Solar", 0.2), ("Prop_Dish", 0.25), ("Prop_AC", 0.15)):
                if rng.random() < prob:
                    s_ = spot()
                    if s_: props[name].append([round(s_[0], 2), round(-s_[1], 2), round(top, 2), round(-rot, 3), 1.0, 1.0, 1.0])
    bld_records.append((p, top))
# big flat roofs for the browser to dress (solar arrays on IT campuses): [cx, cz, w, d, rot, top]
if P.get("roof_solar"):
    rs = []
    for p, top in bld_records:
        if p.area < P["roof_solar"]: continue
        rr = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]; e1, e2 = rr[1] - rr[0], rr[3] - rr[0]
        w, d = float(np.linalg.norm(e1)), float(np.linalg.norm(e2))
        if p.area / max(w * d, 1) < 0.8: continue  # only near-rectangular roofs
        c = rr.mean(0); rs.append([round(float(c[0]), 2), round(float(c[1]), 2), round(w, 2), round(d, 2), round(math.atan2(-e1[1], e1[0]), 4), round(float(top), 2)])
    json.dump(rs, open(f"{dist}/{place}/roof_solar.json", "w"))
write_glb(f"{dist}/{place}/wada_city.glb.txt", [{"name": "City_Buildings_Zone1", "mesh": zone1}, {"name": "City_Buildings_Zone2", "mesh": zone2},
                                               {"name": "City_Plinths"}, {"name": "City_StreetDetails"}], MATS)

# ---------------------------------------------------------------- trees (Prop_Tree_* positions; the TreeGen system picks species)
json.dump(hd_out, open(f"{dist}/{place}/hd_buildings.json", "w"))
if P.get("viaduct_ways"):  # metro viaduct centreline for the browser (ways chained in the given order), with ground heights
    pts = []
    for wid in P["viaduct_ways"]:
        xy = way_xy(WY[int(wid)][0]) if int(wid) in WY else []
        if pts and xy and math.hypot(xy[0][0] - pts[-1][0], xy[0][1] - pts[-1][1]) > math.hypot(xy[-1][0] - pts[-1][0], xy[-1][1] - pts[-1][1]): xy = xy[::-1]
        pts += [list(q) for q in xy if not pts or math.hypot(q[0] - pts[-1][0], q[1] - pts[-1][1]) > 0.5]
    ls = LineString(pts).intersection(AREA.buffer(-5))
    parts = [list(g.coords) for g in (ls.geoms if hasattr(ls, "geoms") else [ls]) if isinstance(g, LineString) and g.length > 20]
    json.dump({"lines": [[[round(x, 2), round(z, 2), round(float(gh(x, z)), 2)] for x, z in LineString(q).segmentize(10).coords] for q in parts],
               "stations": P.get("viaduct_stations", [])}, open(f"{dist}/{place}/metro_viaduct.json", "w"))
bld_union = unary_union([p.buffer(1.5) for p, _ in bld_records] + [p.buffer(4) for p in bld_records_hd]) if bld_records else Polygon()
road_buf = unary_union([LineString([(r[0], r[1]), (r[2], r[3])]).buffer(r[4] / 2 + 1.2) for r in roads]) if roads else Polygon()
blocked = unary_union([bld_union, road_buf, water_union.buffer(1.5)])
for (cx, cz, r) in P.get("clear", []) + P.get("no_trees", []): blocked = blocked.union(Point(cx, cz).buffer(r))
for lp in LAWN_OPEN: blocked = blocked.union(lp)
from shapely.prepared import prep
blocked_p = prep(blocked)
trees = []
TREE_HALF = HALF + P.get("tree_pad", 150)
THIN = (prep(Polygon(P["tree_thin"]["poly"])), P["tree_thin"]["keep"]) if P.get("tree_thin") else None  # e.g. a formal garden: keep a few big trees
if P.get("extra_water"): blocked_p = prep(blocked.union(unary_union([Polygon(r).buffer(7) for r in P["extra_water"]])))
TX0, TX1, TZ0, TZ1 = X0 + 24, X0 + (NX - 1) * CELL - 24, Z0 + 24, Z0 + (NZ - 1) * CELL - 24
def try_tree(x, z, kind=None):
    if abs(x) > TREE_HALF or abs(z) > TREE_HALF: return
    if not (TX0 < x < TX1 and TZ0 < z < TZ1): return
    if blocked_p.contains(Point(x, z)): return
    if THIN is not None and THIN[0].contains(Point(x, z)) and (math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 > THIN[1]: return
    trees.append((x, z, kind))
for nid, (la, lo, t) in N.items():
    if t.get("natural") == "tree":
        x, z = loc(la, lo); try_tree(x, z, "osm")
for wid, (nds, t) in WY.items():
    if t.get("natural") == "tree_row":
        ls = LineString(way_xy(nds)) if len(nds) > 1 else None
        if ls: [try_tree(ls.interpolate(d).x, ls.interpolate(d).y) for d in np.arange(0, ls.length, 9)]
dens = P.get("tree_density", {})
for p, t in green_polys:
    kind = t.get("natural") or t.get("landuse") or t.get("leisure")
    per = dens.get(kind, {"wood": 90, "forest": 90, "scrub": 260, "park": 180, "garden": 160, "grassland": 900, "meadow": 900, "farmland": 2500, "orchard": 60, "pitch": 1e9, "cemetery": 250}.get(kind, 400))
    n = int(p.area / per)
    minx, minz, maxx, maxz = p.bounds
    pp = prep(p)
    for _ in range(min(n, 900)):
        for _t in range(6):
            x, z = rng.uniform(minx, maxx), rng.uniform(minz, maxz)
            if pp.contains(Point(x, z)): try_tree(x, z); break
# configured tree lines (e.g. rain trees round a garden rim): [[x, z], ...], spacing in m, optional inward offset
for tl in P.get("tree_lines", []):
    ls = LineString(tl["pts"])
    if tl.get("ring"): ls = Polygon(tl["pts"]).buffer(-tl.get("inset", 0)).exterior
    for dd in np.arange(0, ls.length, tl.get("step", 12)):
        q = ls.interpolate(dd); try_tree(q.x, q.y)
# configured woods (e.g. the zoo around Katraj lake): circles [x, z, r, m2 per tree]
for (cx, cz, r, per) in P.get("woods", []):
    for _ in range(min(int(3.14 * r * r / per), 1500)):
        a, d = rng.uniform(0, 6.283), r * math.sqrt(rng.random())
        try_tree(cx + math.cos(a) * d, cz + math.sin(a) * d)
# avenue trees along roads
for nds, w, ty, fp, t in road_ways:
    if ty != 0 or w < 6 or t.get("bridge"): continue
    xy = way_xy(nds)
    if len(xy) < 2: continue
    ls = LineString(xy).intersection(AREA)
    for part in (ls.geoms if hasattr(ls, "geoms") else [ls]):
        if not isinstance(part, LineString): continue
        d = rng.uniform(3, 12)
        while d < part.length:
            a = part.interpolate(d); b = part.interpolate(min(part.length, d + 1))
            tx, tz = b.x - a.x, b.y - a.y; l = math.hypot(tx, tz) or 1
            for side in (1, -1):
                if rng.random() < P.get("avenue", 0.55):
                    off = w / 2 + 2.2 + rng.random() * 1.5
                    try_tree(a.x - tz / l * off * side, a.y + tx / l * off * side)
            d += rng.uniform(11, 19)
# scattered trees on open land (farms, compounds, hillsides), thinned on steep slopes except where configured
op = P.get("open_trees", 1800)
n_open = int((2 * TREE_HALF) ** 2 / op)
for _ in range(n_open):
    x, z = rng.uniform(-TREE_HALF, TREE_HALF), rng.uniform(-TREE_HALF, TREE_HALF)
    sl = abs(float(gh(x + 4, z) - gh(x - 4, z))) / 8 + abs(float(gh(x, z + 4) - gh(x, z - 4))) / 8
    if sl > P.get("max_tree_slope", 0.9): continue
    try_tree(x, z)
if len(trees) > P.get("max_trees", 2600):
    keep = trees[:n_fixed] if (n_fixed := sum(1 for t in trees if t[2] == "osm")) else []
    rest = trees[len(keep):]; rng.shuffle(rest); trees = (keep + rest)[:P.get("max_trees", 2600)]
KEYS = [f"Prop_Tree_round_{i}" for i in range(8)] + [f"Prop_Tree_broad_{i}" for i in range(12)] + [f"Prop_Tree_palm_{i}" for i in range(4)]
palm_share = P.get("palms", 0.06)
for x, z, kind in trees:
    k = rng.choice(KEYS[20:]) if rng.random() < palm_share else rng.choice(KEYS[:20])
    s = 0.85 + rng.random() * 0.3
    props.setdefault(k, []).append([round(x, 2), round(-z, 2), round(float(gh(x, z)), 2), round(rng.random() * 6.283, 3), round(s, 3), round(s, 3), round(s * (0.93 + rng.random() * 0.14), 3)])
json.dump(props, open(f"{dist}/{place}/wada_props.json", "w"), separators=(",", ":"))

# ---------------------------------------------------------------- traffic graph
node_ix = {}; tnodes = []; tedges = []
def nid_of(key, x, z, y=None):
    if key not in node_ix:
        node_ix[key] = len(tnodes) // 3
        tnodes.extend([round(x, 2), round(float(gh(x, z)) if y is None else y, 2), round(z, 2)])
    return node_ix[key]
for nds, w, ty, fp, t in road_ways:
    if t.get("highway") in ("steps", "track") and ty == 0: pass
    pts = [(n, *loc(N[n][0], N[n][1])) for n in nds if n in N]
    bridge = t.get("bridge") in ("yes", "viaduct")
    for (na, xa, za), (nb, xb, zb) in zip(pts, pts[1:]):
        c = clip_seg(xa, za, xb, zb)
        if not c: continue
        ka = na if (abs(xa) <= HALF and abs(za) <= HALF) else ("e", round(c[0], 1), round(c[1], 1))
        kb = nb if (abs(xb) <= HALF and abs(zb) <= HALF) else ("e", round(c[2], 1), round(c[3], 1))
        L = math.hypot(c[2] - c[0], c[3] - c[1])
        if L < 0.3: continue
        # long straight segments are split so vehicles follow the ground
        k = max(1, int(L // 24))
        prev = nid_of(ka, c[0], c[1])
        for s in range(1, k + 1):
            f = s / k; x, z = c[0] + (c[2] - c[0]) * f, c[1] + (c[3] - c[1]) * f
            cur = nid_of(kb, x, z) if s == k else nid_of(("m", na, nb, s), x, z)
            tedges.extend([prev, cur, w, ty, fp]); prev = cur
if bridge_segments:  # lift nodes on bridges to the deck
    for pts, ys, w in bridge_segments:
        line = LineString(pts)
        for i in range(len(tnodes) // 3):
            x, z = tnodes[i * 3], tnodes[i * 3 + 2]
            if line.distance(Point(x, z)) < w / 2:
                d = line.project(Point(x, z)); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
                tnodes[i * 3 + 1] = round(float(np.interp(d, s, ys)), 2)
tpl = json.load(open(f"{dist}/phule/wada_traffic.json"))
protos = tpl["protos"]
vix = [i for i, p in enumerate(protos) if p["type"] == "v"]
pix = [i for i, p in enumerate(protos) if p["type"] == "p"]
six = [i for i, p in enumerate(protos) if p["type"] in ("s",)]
gix = [i for i, p in enumerate(protos) if p["type"] == "g"]
ne = len(tedges) // 5
vehicles, walkers, people = [], [], []
vd = P.get("vehicle_every", 45); wd = P.get("walker_every", 60)
for e in range(ne):
    a, b, w, ty, fp = tedges[e * 5:e * 5 + 5]
    L = math.hypot(tnodes[b * 3] - tnodes[a * 3], tnodes[b * 3 + 2] - tnodes[a * 3 + 2])
    if ty == 0 and w >= 4:
        if rng.random() < L / vd * (1.6 if w >= 9 else 0.7):
            vehicles += [rng.choice(vix), e, round(rng.random(), 3), rng.choice([1, -1]), round(w / 2 * rng.uniform(0.35, 0.8), 2), 0]
    if fp or ty == 1:
        if rng.random() < L / wd:
            walkers += [rng.choice(pix), e, round(rng.random(), 3), rng.choice([1, -1]), rng.choice([1, -1]), round(rng.uniform(-1, 1), 2), 0]
# standing people and dogs near the landmarks and the busier roadsides
hot = [(l["x"], l["z"]) for l in P["landmarks"]]
for _ in range(P.get("people", 220)):
    if rng.random() < 0.6 and hot:
        cx, cz = rng.choice(hot); x, z = cx + rng.gauss(0, 30), cz + rng.gauss(0, 30)
    else:
        if not roads: break
        r = rng.choice(roads); f = rng.random(); x = r[0] + (r[2] - r[0]) * f; z = r[1] + (r[3] - r[1]) * f
        l = math.hypot(r[2] - r[0], r[3] - r[1]) or 1; off = (r[4] / 2 + 1.2) * rng.choice([1, -1])
        x += -(r[3] - r[1]) / l * off; z += (r[2] - r[0]) / l * off
    if abs(x) > HALF or abs(z) > HALF: continue
    pt = Point(x, z)
    if bld_union.contains(pt) or water_union.buffer(2).contains(pt): continue
    for (cx, cz, rr) in P.get("clear", []):
        if math.hypot(x - cx, z - cz) < rr * 0.8: break
    else:
        proto = rng.choice(gix) if (gix and rng.random() < 0.12) else rng.choice(six)
        people += [proto, round(x, 2), round(z, 2), round(float(gh(x, z)), 2), round(rng.uniform(-3.14, 3.14), 3)]
def thin(arr, stride, cap):
    n = len(arr) // stride
    if n <= cap: return arr
    keep = sorted(rng.sample(range(n), cap))
    return [v for k in keep for v in arr[k * stride:(k + 1) * stride]]
vehicles = thin(vehicles, 6, P.get("max_vehicles", 520)); walkers = thin(walkers, 7, P.get("max_walkers", 420))
leash = P.get("leash", 320)
traffic = {"nodes": tnodes, "edges": tedges, "protos": protos, "vehicles": vehicles, "walkers": walkers, "people": people,
           "centre": [0.0, 0.0], "leash": float(leash), "homes": [[0.0, 0.0, float(leash)]] + [[l["x"], l["z"], 200.0] for l in P["landmarks"][1:3]]}
json.dump(traffic, open(f"{dist}/{place}/wada_traffic.json", "w"), separators=(",", ":"))

# ---------------------------------------------------------------- labels (street names and landmark boards)
labels = []
named = {}
for nds, w, ty, fp, t in road_ways:
    nm = t.get("name:en") or t.get("name")
    if not nm or ty != 0: continue
    xy = way_xy(nds)
    if len(xy) < 2: continue
    ls = LineString(xy).intersection(AREA.buffer(-30))
    if ls.is_empty: continue
    for part in (ls.geoms if hasattr(ls, "geoms") else [ls]):
        if isinstance(part, LineString) and part.length > 60: named.setdefault(nm, []).append((part, w, t.get("name:mr", "")))
for nm, parts in named.items():
    parts.sort(key=lambda q: -q[0].length)
    for part, w, mr in parts[:2]:
        for frac in ([0.5] if part.length < 400 else [0.25, 0.75]):
            a = part.interpolate(part.length * frac); b = part.interpolate(min(part.length, part.length * frac + 2))
            tx, tz = b.x - a.x, b.y - a.y; l = math.hypot(tx, tz) or 1
            nx_, nz_ = -tz / l, tx / l
            x, z = a.x + nx_ * (w / 2 + 1.0), a.y + nz_ * (w / 2 + 1.0)
            labels.append({"text": nm[:34], "text_mr": mr[:30], "style": "street", "x": round(x, 2), "y": round(-z, 2), "z": round(float(gh(x, z)) + 3.0, 2),
                           "nx": round(tx / l, 3), "ny": round(-tz / l, 3), "w": 1.5, "h": 0.48, "back": True})
for l in P.get("boards", []):
    labels.append({"text": l["text"], "text_mr": l.get("mr", ""), "style": l.get("style", "heritage"), "x": l["x"], "y": -l["z"], "z": round(float(gh(l["x"], l["z"])) + l.get("h", 2.2), 2),
                   "nx": l["nx"], "ny": l["ny"], "w": l.get("w", 3.2), "h": l.get("hh", 1.0), "back": True})
json.dump(labels, open(f"{dist}/{place}/wada_labels.json", "w"), ensure_ascii=False)

# ---------------------------------------------------------------- stubs + shared files
write_glb(f"{dist}/{place}/wada_grounds.glb.txt", [{"name": "Grounds_Fences"}, {"name": "Grounds_Lamps"}], MATS)
write_glb(f"{dist}/{place}/wada_life.glb.txt", [{"name": "Life_Stalls"}, {"name": "Life_Vehicles"}], MATS)
write_glb(f"{dist}/{place}/wada_market.glb.txt", [{"name": "Market_Signs"}], MATS)
write_glb(f"{dist}/{place}/wada_oldcity.glb.txt", [{"name": "Old_" + P["old"]}], MATS)
for f in ("wada_movers.glb.txt", "wada_props.glb.txt", "wada_metro.glb.txt", "wada_metro.json"):
    shutil.copy(f"{dist}/phule/{f}", f"{dist}/{place}/{f}")
json.dump(mapj, open(f"{dist}/{place}/wada_map.json", "w"), separators=(",", ":"))
# register the terrain
ixp = f"{dist}/terrain/index.json"; ix = json.load(open(ixp))
if place not in ix["places"]: ix["places"].append(place); json.dump(ix, open(ixp, "w"))
sizes = {f: os.path.getsize(f"{dist}/{place}/{f}") for f in os.listdir(f"{dist}/{place}")}
print(json.dumps({"place": place, "roads": len(roads), "buildings": len(bld_records), "water": len(water_polys), "green": len(green_polys),
                  "trees": len(trees), "vehicles": len(vehicles) // 6, "walkers": len(walkers) // 7, "people": len(people) // 5,
                  "lamps": len(lamp_pts), "labels": len(labels), "terrain": [meta["nx"], meta["nz"], meta["min"], meta["max"]], "water_levels": WLEV,
                  "mb": {k: round(v / 1e6, 2) for k, v in sizes.items() if v > 100000}}))

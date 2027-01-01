"""Download OpenStreetMap data around a place centre (OSM API /map, split in tiles) into one JSON.
usage: fetch_osm.py LAT LON HALF_M OUT.json"""
import sys, math, json, urllib.request, xml.etree.ElementTree as ET, time
lat0, lon0, half, out = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
dlat = half / 111132.0; dlon = half / (111320.0 * math.cos(math.radians(lat0)))
S, N, W, E_ = lat0 - dlat, lat0 + dlat, lon0 - dlon, lon0 + dlon
nodes, ways, rels = {}, {}, {}
def get(s, w, n, e, depth=0):
    url = f"https://api.openstreetmap.org/api/0.6/map?bbox={w:.6f},{s:.6f},{e:.6f},{n:.6f}"
    for a in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "pune3d-map-builder/1.0"})
            data = urllib.request.urlopen(req, timeout=180).read(); break
        except urllib.error.HTTPError as ex:
            if ex.code == 400 and depth < 4:  # too many nodes: split
                ms, mw = (s + n) / 2, (w + e) / 2
                for q in [(s, w, ms, mw), (s, mw, ms, e), (ms, w, n, mw), (ms, mw, n, e)]: get(*q, depth + 1)
                return
            time.sleep(3 + a * 5)
        except Exception:
            time.sleep(3 + a * 5)
    else:
        raise SystemExit("fetch failed " + url)
    root = ET.fromstring(data)
    for el in root:
        tags = {t.get("k"): t.get("v") for t in el.findall("tag")}
        if el.get("id") is None: continue
        i = int(el.get("id"))
        if el.tag == "node": nodes[i] = [float(el.get("lat")), float(el.get("lon")), tags]
        elif el.tag == "way": ways[i] = [[int(nd.get("ref")) for nd in el.findall("nd")], tags]
        elif el.tag == "relation": rels[i] = [[(m.get("type"), int(m.get("ref")), m.get("role")) for m in el.findall("member")], tags]
# split into 2x2 up front (keeps each request small)
ms, mw = (S + N) / 2, (W + E_) / 2
for q in [(S, W, ms, mw), (S, mw, ms, E_), (ms, W, N, mw), (ms, mw, N, E_)]: get(*q)
json.dump({"centre": [lat0, lon0], "half": half, "nodes": nodes, "ways": ways, "rels": rels}, open(out, "w"))
print(out, len(nodes), "nodes", len(ways), "ways", len(rels), "relations")

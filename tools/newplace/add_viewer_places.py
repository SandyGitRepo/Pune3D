"""Insert (or refresh) the new places in viewer.js's places table, between /*newplaces*/ markers.
usage: add_viewer_places.py dist/pune-3d place [place...]   (places not given but already present are kept)"""
import sys, os, json, re
sys.path.insert(0, os.path.dirname(__file__))
from places import PLACES
dist = sys.argv[1]; want = sys.argv[2:]
vp = f"{dist}/viewer.js"; s = open(vp).read()
ANCHOR = 'landView:{"Mahatma Phule Wada":"phulewada"}}'
m = re.search(r"/\*newplaces\*/(.*?)/\*/newplaces\*/", s, re.S)
have = re.findall(r',(\w+):\{"dir":"', m.group(1)) if m else []
keys = [k for k in PLACES if k in set(want) | set(have)]
def entry(k):
    P = PLACES[k]; d = f"{dist}/{k}/"
    mb = lambda f: round(os.path.getsize(d + f) / 1e6, 1) or 0.1
    parts = [{"file": "wada_ground.glb.txt", "mb": mb("wada_ground.glb.txt")}, {"file": "wada_city.glb.txt", "mb": mb("wada_city.glb.txt")},
             {"file": "wada_grounds.glb.txt", "mb": 0.1}, {"file": "wada_life.glb.txt", "mb": 0.1},
             {"file": "wada_movers.glb.txt", "mb": 0.8, "movers": True}, {"file": "wada_market.glb.txt", "mb": 0.1},
             {"file": "wada_props.glb.txt", "mb": 1.3, "props": True}, {"file": "wada_oldcity.glb.txt", "mb": 0.1}]
    lat, lon = P["lat"], P["lon"]
    o = {"dir": k + "/", "mr": P["mr"], "en": P["en"], "coord": f"{lat:.4f}\u00b0 N, {lon:.4f}\u00b0 E", "blurb": P["blurb"], "start": P["start"],
         "parts": parts, "views": [{"id": i, "cam": c, "label": l} for i, c, l in P["views"]], "stops": P["stops"],
         "landView": {st["land"]: P["views"][min(n, len(P["views"]) - 2)][0] for n, st in enumerate(P["stops"])}}
    return "," + k + ":" + json.dumps(o, ensure_ascii=True, separators=(",", ":"))
block = "/*newplaces*/" + "".join(entry(k) for k in keys) + "/*/newplaces*/"
if m: s = s[:m.start()] + block + s[m.end():]
else:
    i = s.index(ANCHOR) + len(ANCHOR); s = s[:i] + block + s[i:]
open(vp, "w").write(s)
print("viewer.js places:", keys)

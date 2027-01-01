# Bridge approaches: wherever the walking surface (wada_map.json "terrain", used by traffic, people and the
# camera) stands above the visible ground (terrain/<place>_terrain.bin) on dry land, raise the visible ground to
# meet it, so decks and approach roads sit on an embankment instead of floating over the sloping river bank.
# Cells inside a water polygon or the carved channel are left alone (the deck spans those; terrain_ground.js draws the deck slab).
#   python3 tools/bridges/raise_banks.py <place> [dist dir]
import json, sys, numpy as np
from PIL import Image, ImageDraw
pl = sys.argv[1]; D = sys.argv[2] if len(sys.argv) > 2 else 'dist/pune-3d'
pdir = D if pl == 'oldcity' else f'{D}/{pl}'
mp = json.load(open(f'{pdir}/wada_map.json')); t = mp['terrain']
meta = json.load(open(f'{D}/terrain/{pl}_terrain.json'))
assert (t['x0'], t['z0'], t['cell'], t['nx'], t['nz']) == (meta['x0'], meta['z0'], meta['cell'], meta['nx'], meta['nz']), 'grids differ'
nx, nz = meta['nx'], meta['nz']
Hw = np.array(t['h'], float).reshape(nz, nx)
raw = np.fromfile(f'{D}/terrain/{pl}_terrain.bin', dtype='<u2').astype(float)
Hg = (raw / 65535 * (meta['max'] - meta['min']) + meta['min']).reshape(nz, nx)
im = Image.new('L', (nx, nz), 0); dr = ImageDraw.Draw(im)
for w in mp.get('water', []):
    if len(w) < 6: continue
    dr.polygon([((w[k] - meta['x0']) / meta['cell'], (w[k + 1] - meta['z0']) / meta['cell']) for k in range(0, len(w) - 1, 2)], fill=1, outline=1)
wet = np.array(im, bool)
lv = [v for v in (meta.get('water_levels') or [meta.get('water')]) if v is not None]
chan = Hg < (min(lv) + 0.3 if lv else -1e9)  # carved channel cells outside the OSM polygon are river too
lift = (Hw - Hg > 0.3) & ~wet & ~chan
new = np.where(lift, Hw - 0.12, Hg)
print(f'{pl}: raised {int(lift.sum())} cells, max {float((Hw - Hg)[lift].max()) if lift.any() else 0:.1f} m')
lo, hi = float(min(meta['min'], new.min())), float(max(meta['max'], new.max()))
meta['min'], meta['max'] = lo, hi
open(f'{D}/terrain/{pl}_terrain.bin', 'wb').write(np.round((new - lo) / (hi - lo) * 65535).astype('<u2').tobytes())
meta['banks_raised'] = True
json.dump(meta, open(f'{D}/terrain/{pl}_terrain.json', 'w'))

# Pu La garden: fill the wide bare-earth dip round the pond back to lawn level and cut the pond itself as a
# clean basin, so the water (set by `pond_level` in places.py) meets stone banks instead of floating on a slope.
import numpy as np
from shapely.geometry import Polygon, Point
from places import PLACES

def shape(H, meta):
    P = PLACES["pula"]
    pond = Polygon(P["extra_water"][0]); garden = Polygon(P["garden"])
    lawn, bed = P["lawn_level"], P["pond_level"] - 1.3
    H = H.copy()
    for j in range(meta["nz"]):
        z = meta["z0"] + j * meta["cell"]
        for i in range(meta["nx"]):
            x = meta["x0"] + i * meta["cell"]; p = Point(x, z)
            d = pond.exterior.distance(p); inside = pond.contains(p)
            if inside or d < 2.5: H[j, i] = min(H[j, i], bed)
            elif garden.buffer(20).contains(p):
                w = min(1.0, garden.exterior.distance(p) / 20) if not garden.contains(p) else 1.0
                H[j, i] = H[j, i] * (1 - w) + max(H[j, i], lawn) * w
    return H

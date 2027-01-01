# FC Road and JM Road (v52), Deccan map

`dist/pune-3d/landmarks/fcjm_street.js` dresses the road-facing fronts of the buildings along FC Road and JM Road:
shopfronts (cafés, glass showrooms, traditional shops), fascia and vertical boards, ACP cladding or glass curtain walls
over the old faces, AC units, flex boards, infill shop blocks with black roof tanks, and the Street View landmarks
(Fashion Street stalls, Fergusson College tin hoarding, Sambhaji Park wall, Sai Square billboard, temple kiosk, Sancheti
foot-over bridge). Hooked from `places_loader.js` (deccan); `?fcjm=0` turns it off.

Rebuild the baked data after any change to the Deccan buildings, ground heights or `centrelines.json` (from OSM):

    cd dist && python3 -m http.server 8765 &
    node tools/fcjm/bake_fronts.js      # fronts + occupancy.json (not committed)
    python3 tools/fcjm/infill.py        # infill lots, boundary walls, single landmarks

Nothing is placed on the footpaths or carriageway, so the people walk data does not need a re-bake.

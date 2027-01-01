"""Per-place settings for tools/newplace/build_place.py. Positions are local metres (x east, z south) from lat/lon.
cams: eye/target [x, height above ground, z] (rel=True). clear: [x, z, r] circles where OSM buildings and trees are
dropped because an HD landmark is built there in the browser."""

PLACES = {
    "khadakwasla": {
        "lat": 18.44196, "lon": 73.76765, "half": 900,
        "en": "Khadakwasla Dam", "old": "KhadakwaslaDam",
        "landmarks": [{"name": "Khadakwasla Dam", "x": -440.0, "z": -100.0}, {"name": "Chowpatty", "x": 120.0, "z": 60.0}],
        "clear": [],
        "no_trees": [],
        "cams": [
            {"name": "Cam_Aerial", "eye": [-900, 420, -700], "target": [-100, 0, 250]},
            {"name": "Cam_Spillway", "eye": [-548, 22, -232], "target": [-440, -4, -112], "rel": False},
            {"name": "Cam_Sunset", "eye": [690, 8, 300], "target": [-300, 4, 80], "rel": False},
            {"name": "Cam_DamCrest", "eye": [-200, 12, 30], "target": [-470, 7, -100], "rel": False},
            {"name": "Cam_StreetView", "eye": [330, 1.7, 300], "target": [200, 2, 230]},
        ],
        "palette": [0xe9dfc6, 0xf1ece0, 0xdcc9a3, 0xcfd6d8, 0xe6c9a8, 0xf3e6bd, 0xd4cbbb],
        "avenue": 0.7, "open_trees": 1500, "palms": 0.03, "people": 200, "leash": 420, "max_trees": 1800,
        "boards": [{"text": "Khadakwasla Dam", "mr": "खडकवासला धरण", "x": -360, "z": -98, "nx": 0.97, "ny": -0.24, "style": "board", "w": 3.6, "hh": 1.1, "h": 3.4}],
        "mr": "खडकवासला धरण",
        "blurb": "The masonry dam of 1879 that holds back the Mutha for Pune: its crest road and spillway gates, the monsoon cascades over black basalt, and the lake shore where the city comes for the sunset",
        "start": "spillway",
        "views": [["spillway", "Cam_Spillway", "The spillway gates"], ["sunset", "Cam_Sunset", "Sunset over the lake"], ["crest", "Cam_DamCrest", "Along the dam crest"], ["aerial", "Cam_Aerial", "Whole area"]],
        "stops": [{"land": "Khadakwasla Dam", "mr": "खडकवासला धरण", "en": "Khadakwasla Dam", "bearing": 200, "r": 120, "h": 40,
                   "note": "Built in 1879 of dressed basalt, one of the first masonry dams of its kind in India. Its gates feed the Mutha and the canals that water Pune; in the monsoon the overflow pours down the stepped rock below."},
                  {"land": "Chowpatty", "mr": "खडकवासला चौपाटी", "en": "Khadakwasla Chowpatty", "bearing": 300, "r": 70, "h": 18,
                   "note": "The lake shore along the Sinhagad road: snack stalls, parked bikes and families watching the sun go down behind the Sinhagad hills."}],
    },
}

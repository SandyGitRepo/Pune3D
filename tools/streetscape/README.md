# Streetscape (v49): Shaniwar Wada to Dagdusheth

`dist/pune-3d/landmarks/streetscape.js` builds the shopfronts, Kasba Ganpati arch, stalls, railings, lamp posts and
the Dagdusheth forecourt at runtime (canvas textures only). It is hooked from `dagdusheth_loader.js`; `?street=0` turns it off.

The road-facing building fronts are baked, because most buildings on this road are generated filler meshes that are
not in `wada_map.json`:

    cd dist && python3 -m http.server 8765 &
    node tools/streetscape/bake_facades.js dist/pune-3d/landmarks/streetscape_facades.json

Re-bake after any change to the oldcity buildings or ground heights. Window `__wadaStreet.stalls` lists the stall
customer spots.

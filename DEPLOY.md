# v51.0 production release

Build archive: `pune-3d-v51.0.zip`. Everything in v50.7 plus the last 5 new areas (Magarpatta, Balewadi, Hinjewadi, Chinchwad, Alandi), with people heights baked for every map, and an on-screen version label.

**Release step:** after all merges run `python3 tools/release/set_version.py <version>`. It sets viewer.js?v, version.js?v (the label), the loader import chain and writes `dist/pune-3d/version.txt`, so the label, version.txt and the cache-bust always agree.

# v48.2 fixes on top of v48.1

Build archive: `pune-3d-v48.2.zip` (top-level `pune-3d/` folder). Cache-bust: `viewer.js?v=48.2`. Deploy exactly like v48.1. The map data files (`*/wada_*.glb.txt`, `*/wada_map.json`, `terrain/*.bin`) have no version in their URLs, so do a hard refresh (Ctrl+F5) after deploying.

- Parvati: people no longer float on the west-slope path (19 path points were 2 to 12 m above the ground in the original data).
- Sarasbaug: the temple court is no longer under water. The Ganpati temple is rebuilt in high detail: an 11 m spire with 68 arches, a red-pillared hall, elephants, a mushak and a Ganesha relief (`landmarks/sarasbaug_temple.js`).
- Bridges: Fitzgerald (bund), Sangam and the Sangam railway bridge (coep) are re-laid with a straight deck from bank to bank. The old stretched pier blocks are removed.
- 259 pieces on 10 maps that the terrain bake had bent (gables, kiosks, building parts) now move as one piece.
- Gentler mouse-wheel zoom and move sensitivity (PR 8, viewer.js OrbitControls).

Smoke test 2027-01-01: all 14 maps load with zero console errors and zero missing files (empress is still empty, as on live).

# v48.3: Shaniwar Wada inner garden and Dagdusheth street front from Street View photos

Cache-bust: `viewer.js?v=48.3` (loader, Wada, Mandir and heritage kit all at ?v=48.3). Code only, no new data files.
- Wada: raised rubble path to the Dilli Darwaza, sunken balustraded court with a tank (ground cut open with clipping planes), lawn with low rubble foundation walls, excavated ruins on the east, clipped bushes. Old gravel walks, hedges, lamps and fountains removed.
- Dagdusheth: new `landmarks/dagdusheth_front.js`. One long low front hall with carved elephant panels, deep marigold swags with bells, kalash and swastika band, arched entrance with striped marigold curtain and the name in maroon, roof floodlights, tall red signboard at the south end. Shikhara gets jali windows and a sandstone tone.
- Never deploy to AWS/Lightsail without explicit user approval.

# v48.1 production release: everything since v45.36 in one build

Build archive: `pune-3d-v48.1.zip` (top-level `pune-3d/` folder, same layout as before). Cache-bust: `viewer.js?v=48.1`.

What is in it (details per part further down and in CHANGES.md):
- v46 hyper-detailed Shaniwar Wada and Dagdusheth Mandir (procedural, canvas textures, no blob: needed)
- v46.1-46.3 real Copernicus terrain for the old city and the 13 other maps, ground surfaces and basalt rocks
- v47 HD Aga Khan Palace, Shinde Chhatri and Parvati temples
- v47 trees v2: TreeGen Studio meshes for 11 species, elastic wind, per-map species mix (`?tg=0` = old trees)
- v47 realistic traffic (lanes, signals, IDM physics, no collisions) and HD procedural vehicles as near LOD (`?hd=0` = old)
- v47.8 detailed buses plus 9 extra buses around the Swargate hub on the Parvati/Swargate (south) map

Smoke test 2027-01-01 (headless Chromium, software GL, so no fps figure): all 14 maps load with zero console errors and zero missing files, except `empress`, which was already broken on live (0-byte GLBs, no wada_map.json). Check fps on a real graphics card after deploy.

Deploy: same steps as below, with `pune-3d-v48.1.zip` in place of `pune-3d-v45.34.zip`. Keep the nginx `blob:` CSP fix already on the server. Download size is about 14 MB more than v45.36 (TreeGen trees 4.6 MB, terrain grids, HD code).

# v46: hyper-detailed Shaniwar Wada and Dagdusheth Mandir (procedural, CSP-safe)

Changed files in `dist/pune-3d/` (deploy = copy these over the live folder):
- `index.html` (cache-bust `viewer.js?v=46.0`)
- `viewer.js` (one call changed: `initDagdushethMandir` now receives the bundled three.js classes, camera, controls and renderer)
- `landmarks/dagdusheth_loader.js` (rewritten: builds both landmarks, hides the old meshes, night lighting)
- `landmarks/heritage_kit.js` (new: geometry helpers, per-material mesh merging, canvas-painted textures + normal maps)
- `landmarks/shaniwarwada.js` (new)
- `landmarks/dagdusheth_mandir.js` (new)

What is in it:
- **Shaniwar Wada (~315k triangles, 22 draw calls):** basalt-to-4.2 m and Peshwa brick walls with a 10.5 m rampart walk, kangura merlons with loopholes, machicolation corbels, drain spouts, gun ports, two tiers of blind cusped arches on the inner face; nine bastions; Dilli Darwaza with 72 steel spikes per leaf (9 x 8), iron straps, bolts and the wicket door, and the Nagarkhana (carved teak columns, cusped arches, balustrade, chhajja, tiled hip roof, Bhagwa flag); Mastani, Khidki, Ganesh and Narayan Darwazas; palace plinths, steps and column bases on the exact old footprints (step heights unchanged); the four rampart stairs; courtyard fountains and the Hazari Karanje (16 petals x 16 jets); garden walks, hedges, lamps and floodlights that glow at night.
- **Dagdusheth Mandir (~187k triangles, 27 draw calls):** marble plinth and steps, queue rails, five-bay cusped arcade, Marathi gilt signboard, jharokhas, Shri panel, chhatris, marigold torans and string lights; mandap with pillars, coffered ceiling, chandeliers and bells; silver-clad sanctum door, marble Jay and Vijay, silver makhar and simhasan, and a gold-clad 2.2 m Ganpati murti with crown, prabhaval, four arms, ornaments and mushak; Nagara shikhara with ratha plan, tiers, gilt bands, gavakshas, urushringas, amalaka, kalash, flag and outline lights.
- **No blob: URLs and no texture files:** every texture is painted on a canvas at load time, so the live CSP (`connect-src 'self'`) no longer breaks the temple. The old `dagdusheth.glb` / `dagdusheth_murti.glb` are no longer loaded by the city view (still used by `bappa_darshan.html`).
- Lower texture resolution on phones / low quality. `?hd=0` keeps the old models; `?hd=1` forces full quality.


# Production Deployment Guide — Pune 3D `v45.34`

> Local build only. **Never deploy to AWS/Lightsail without explicit user approval.** Nothing has been uploaded or changed on AWS/Lightsail.

## v46.2 — ground surfaces and basalt rocks

- `terrain/terrain_ground.js`: ground colour per vertex from slope, height above the river and layered noise (no straight edges): dusty city ground with soft patches; in the river valley dry grass, olive scrub and dark soil on the gentle banks, layered basalt where it is steep, mud and wet earth at the waterline; the same rules give grass, soil and rock on hills in any place. Valley tiles use a 4 m mesh (8 m on low quality) with small bumps on the steep banks only.
- Basalt rocks: 6 procedural boulder shapes as InstancedMesh, clustered on steep banks, along the water and on steep hillsides, sunk 10-30% into the ground, tinted grey-brown (1,400 on high, 450 on low; no shadows on low).
- Bridge piers now work for any place with river levels (`meta.water` or per-polygon `meta.water_levels`).
- `viewer.js` passes `InstancedMesh` and `Matrix4` to the loader. Cache-busts: `viewer.js?v=46.2`, loader `?v=46.2`.

## v46.1 — real terrain for the old city (Shaniwar Wada map)

- Heights from Copernicus DEM GLO-30 (credit in `dist/pune-3d/CREDITS.md`), cleaned to bare earth, 0 m = Shaniwar Wada (556 m above sea level). The city rises about 6 m to Dagdusheth and 12 m to Kelkar Museum; the Mutha runs in a real valley with its water 18 m below the Wada.
- `terrain/bake_oldcity.py` bakes the heights offline into the flat GLBs (buildings and landmarks move as solid blocks onto the lowest ground under them, roads and lawns drape, bridge decks and the metro viaduct stay at bank-top level with piers reaching the real ground) and into `wada_traffic.json`, `wada_props.json`, `wada_metro.json`, `wada_labels.json`, and `wada_map.json` (`terrain` grid, which `sn()` and every ground-following system already read).
- `terrain/terrain_ground.js` (place-agnostic, driven by `terrain/index.json`) replaces the flat ground with a tiled 8 m height mesh (16 m on low quality) and adds 11 bridge piers.
- Small code edits: `viewer.js` exposes `window.__groundH` (= `sn`) and `window.__wadaMap`; `river.js` keeps its ghats at the waterline when the place has terrain; `trees/city_hook.js` plants park trees on the ground; the Dagdusheth HD model stands on the ground under its plinth. Cache-busts: `viewer.js?v=46.1`, `river.js?v=46.1`, `city_hook.js?v=46.1`, loader `?v=46.1`.
- Download added: about 0.5 MB (terrain grid in `wada_map.json` plus the 130 KB height file).

## Build Artifacts
- **Upload archive:** `pune-3d-v45.34.zip` (matches `pune-3d-v43.zip` top-level `pune-3d/` layout)
- **Extracted staging folder:** `dist/pune-3d/`

## What's New (`v45.28`–`v45.34`)
- **Dilli Darwaza:** Fixed door, railing, and wall geometry/alignment.
- **Street & Crowd Grounding:** Footpath lane clamping, step-tread snapping, and grounded amphitheatre benches.
- **Dagdusheth Mandir (`landmarks/dagdusheth.glb` & `landmarks/dagdusheth_loader.js`):** Rebuilt Shreemant Dagdusheth Halwai Ganpati Mandir with procedural stone, jaali, Shiv-Parvati mural, Marathi signboard textures, and night-lighting sync.
- **Precision Ganpati Murti (`landmarks/dagdusheth_murti.glb`):** Precision-sculpted Ganpati Bappa Murti mounted inside the open golden makhar sanctum.
- **Interactive Showcase (`bappa_darshan.html`):** Standalone mobile-friendly Darshan showcase for the Murti and Mandir.

## What Was Excluded from Production
- `landmarks/renders/`, `vehicles/renders/` & `crowd/renders/` (Blender preview PNGs) — `landmarks/*.glb`, `landmarks/*.js`, and `bappa_darshan.html` **are included**
- `vehicles/glb/tex_*.png` (already embedded inside the `.glb` binaries)
- `blender/` (source `.blend` files & 1.5 GB `NewObjects/` archives)
- `backups/`, `team/`, `compare/`, old `v41–v44/`, `*.bak`, `*.tmp`, `Thumbs.db`, `.DS_Store`

## Deploy Steps (AWS Lightsail browser terminal)

The live folder is `/var/www/pune-3d` (served at /projects/pune-3d/). Work in the Lightsail browser SSH window: upload the zip with its "Upload file" button (it lands in your home folder), then paste these one line at a time (replace v51.0 with the zip's version):

```bash
cd ~ && rm -rf pune3d_new && mkdir pune3d_new && unzip -q pune-3d-v51.0.zip -d pune3d_new && cat pune3d_new/pune-3d/version.txt
LIVE=/var/www/pune-3d; STAMP=$(date +%Y%m%d%H%M); sudo mv "$LIVE" "$LIVE.bak.$STAMP" && sudo mv ~/pune3d_new/pune-3d "$LIVE" && echo "backup: $LIVE.bak.$STAMP"
sudo chown -R root:root "$LIVE" && sudo chmod -R a+rX "$LIVE" && sudo restorecon -R "$LIVE" 2>/dev/null; sudo nginx -t && sudo systemctl reload nginx
cat /var/www/pune-3d/version.txt; curl -s https://sandeeplokhande.com/projects/pune-3d/version.txt
```

Which version is live: `cat /var/www/pune-3d/version.txt` on the server, https://sandeeplokhande.com/projects/pune-3d/version.txt in a browser, or the small `v51.0` label next to "© OSM" in the bottom-right corner of the site (tap it for build date and commit).

## Recommended Nginx MIME & Cache Snippet
Ensure `.glb` and `.hdr` serve cleanly and static 3D assets cache aggressively (HTML stays uncached so `?v=45.34` updates roll out instantly):

```nginx
types {
    model/gltf-binary  glb;
    application/octet-stream hdr;
}

location ~* /projects/pune-3d/.*\.html$ {
    add_header Cache-Control "no-cache, must-revalidate";
}

location ~* /projects/pune-3d/.*\.(glb|hdr|mp3|woff2|jpg|svg|glb\.txt)$ {
    add_header Cache-Control "public, max-age=604800";
}

location ~* /projects/pune-3d/.*\.(js|css|json)$ {
    add_header Cache-Control "public, max-age=86400";
}
```

Reload Nginx after editing:
```bash
sudo nginx -t && sudo systemctl reload nginx
```

## Post-Deploy Verification Checklist
1. `https://sandeeplokhande.com/projects/pune-3d/#fort&place=oldcity` — hard-refresh (`Ctrl+Shift+R`), confirm curved GLB vehicles, roaming crowd/animals, Marathi voice toggle, Sci-Fi circular orbs, lush trees, Dilli Darwaza door/railing/wall fixes, and grounded amphitheatre benches.
2. `https://sandeeplokhande.com/projects/pune-3d/#dagdusheth&place=oldcity` — confirm rebuilt Dagdusheth Mandir GLB, Marathi signboard, Shiv-Parvati mural, precision Ganpati Murti inside the sanctum, and night lighting.
3. Check browser DevTools console (`F12`) for zero 404/JS errors.
4. Switch maps via **Places** drawer (e.g., Deccan, Camp, Parvati/South) and verify footpath lane clamping & step-tread snapping.
5. Optional standalone checks: `bappa_darshan.html`, `vehicles_showcase.html`, `crowd_showcase.html`, `auto_compare.html`, `trees_showcase.html`.
6. Measure Chrome FPS with both **Traffic** and **Crowd** enabled.

## Instant Rollback
```bash
ls -ld /var/www/pune-3d.bak.*
sudo rm -rf /var/www/pune-3d && sudo mv /var/www/pune-3d.bak.<TIMESTAMP> /var/www/pune-3d
```

## Pre-Launch Licencing Note
Before public launch, confirm the licence of `blender/NewObjects/Military_Survivalist.blend` (exported as `crowd/glb/newobj_char_1..3.glb`) permits public web redistribution, or remove those 3 `.glb` files from `crowd/glb/` and their loader block in `crowd/system.js`.

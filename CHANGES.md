# v49: Pune street life for vehicles (parked rows, waiting autos, new vehicle types, worn paint)

Changed files in `dist/pune-3d/` (deploy = copy these over the live folder):
- `index.html` (cache-bust `viewer.js?v=49.0`), `viewer.js` (one string: `vehicles/system.js?v=49.0`)
- `vehicles/street_parking.js` (new), `vehicles/hd_models.js`, `vehicles/system.js`, `vehicles/config.js`, `vehicles/traffic_core.js`, `vehicles_hd_showcase.html`

What is in it (from Sandeep's Street View shots of Shivaji Road by Shaniwar Wada and the Dagdusheth front):
- **Parked two-wheelers:** rows of scooters and motorbikes parked at about 47 degrees, rear wheel to the kerb, leaning on side stands, along shop fronts of the wide roads (about 560 in the old city). Instanced per 100 m cell and shown within 170 m of the camera.
- **Waiting autos:** clusters of 2-3 auto-rickshaws (drivers inside, a few green-hood CNG autos) at the kerb.
- **Cars by the fort railing:** sedans, hatches and off-roaders parked along the Shaniwar Wada railing (uses the map's fort outline).
- Parked vehicles are obstacles for moving traffic.
- **New vehicle types** (original designs, no brand copies): 5-door off-roader (boxy roof, flared arches, tailgate spare, two-tone alloys), compact SUV, white app taxi with a yellow plate, large white van. They are body variants of the 4x4, hatch and sedan.
- **Traffic mix:** mostly scooters (34), motorbikes (24) and autos (28); fewer cars (132 vehicles).
- **Worn paint:** zebras and stop lines are scuffed and faded; the old-city white road markings are faded.
- Checked: audit 0 overlaps, 0 people hit, 0 red-light runs; traffic update 3.3 ms median.

# v47.1: hyper-detailed vehicles (procedural near LOD, CSP-safe)

Changed files in `dist/pune-3d/` (deploy = copy these over the live folder):
- `index.html` (cache-bust `viewer.js?v=47.8`)
- `viewer.js` (one string: imports `vehicles/system.js?v=47.3`)
- `vehicles/system.js` (the 10 nearest vehicles within 32 m, plus the hero, use the HD models; near GLBs are no longer downloaded for those kinds)
- `vehicles/hd_kit.js` (new: loft/sweep/lathe geometry helpers and canvas textures)
- `vehicles/hd_models.js` (new: the HD models)
- `vehicles_hd_showcase.html` (new test page: all 9 models side by side, `?kind=sedan` for one)

What is in it:
- Hatch, sedan, supercar, 4x4, hero 4x4, auto-rickshaw, city bus, scooter and motorbike, all original designs with no logos.
- Curved lofted bodies with wheel arches, glass cabin with painted roof, A/B/C pillars, window frames and chrome belt line; lamp lenses that follow the body; grille, bumpers, fog lamps, mirrors, wipers, door handles, side skirts, exhaust.
- Wheels: tyre with sidewall bulge and tread texture, alloy, steel or wire-spoke rims, lug nuts, brake disc and caliper (red on the supercar); front wheels steer.
- Indian number plates (yellow for the auto and bus), Devanagari + English bus destination boards, auto fare meter and canvas hood, bus doors on the kerb side, seats, poles and roof AC.
- Interiors: dashboard, seats, right-hand steering wheel and a driver; scooter and motorbike riders wear helmets.
- Brake lights, headlamps and indicators keep working (per-vehicle lamp materials). Suspension pitch/roll/heave and the hero flag work on the HD rig.
- Bus (v47.1b): rounded domed front and rear, raked curved windscreen with centre split and pantograph wipers, twin headlamps, DRL strips, fog lamps, roof marker lamps, long mirror arms plus kerb mirror; side window frames with sliding panes, rain gutters, rubbing strips, arch flares, side marker lamps, emergency-exit band; two glazed double doors with grab handles, steps and header lamps on the kerb side; side route boards; rear window, engine louvres, stacked tail clusters and high brake lamps; roof AC pod with fans and vents, escape hatches, antenna; inside, floor, driver cab, seats with grab bars, yellow poles, overhead rails, hanging straps, ceiling lights and seated passengers (about 44k triangles).
- Swargate: 9 extra HD buses spawn around the Swargate hub on the Parvati/Sarasbaug/Swargate map (`busHubs` in `vehicles/config.js`, now `?v=47.2`). HD buses checked running on all 14 working maps.
- Canvas textures only (no blob: URLs). About 7k-27k triangles per model (bus 44k); a per-vehicle build takes under 1 ms after the shared per-kind template is prebuilt at idle time. `?hd=0` returns the old near models.

# v47: realistic traffic (vehicle physics, traffic rules, no collisions)

Changed files in `dist/pune-3d/` (deploy = copy these over the live folder):
- `index.html` (cache-bust `viewer.js?v=47.5`; PR 2 and PR 3 already use 47.0)
- `viewer.js` (one string: imports `vehicles/system.js?v=47.0`)
- `vehicles/system.js` (vehicle movement rewritten; models, GLB upgrade, lights, follow cam and buttons unchanged)
- `vehicles/traffic_core.js` (new: lane paths, junctions, signals, IDM physics)
- `vehicles/config.js` (115 vehicles instead of 83)

What is in it:
- **Smooth driving:** each vehicle follows its left-hand lane, joined through bends and junctions by curves sized to its turning circle and to the kerb, so nothing snaps, spins or jumps at a node.
- **Physics:** Intelligent Driver Model car-following (per class acceleration, comfortable and emergency braking, headway, standstill gap); braking before curves from lateral grip; steering angle from curvature; spring-damper body pitch (squat/dive) and roll; slope pitch from road heights; two-wheelers lean into turns.
- **Rules:** keep left; speed limits by road width; signals at up to 24 main junctions per map (poles, red/amber/green lamps, all-red clearance, stop lines, zebra crossings); give way at other junctions (main road first, then first come; right turns give way to oncoming traffic on green); never enters a junction it cannot clear; cars stay out of gallis under 5 m; turn indicators blink before turns; brake lights when slowing or stopped.
- **No collisions:** other vehicles, people, cows, parked vehicles and the walking player are checked along the path ahead; walkers at the road edge are passed with a side gap (drifting toward the centre if no oncoming traffic); anyone who strays into a vehicle steps around it. Gridlocks out of view are cleared; vehicles that drive far away come back 35-190 m around the viewer, out of view, so nearby streets stay busy.
- Cost: about 1-2 ms per frame for the traffic simulation (115 vehicles).
- Audit: `tools/vehicle_audit/` (`node run_audit.js <place> 60`) counts overlaps, people hit, footpath use, jumps, spins and red-light runs.

# v47: trees v2 (elastic wind, fuller crowns, proper light) on every map

Changed files in `dist/pune-3d/` (deploy = copy these over the live folder):
- `index.html` (cache-bust `viewer.js?v=47.0`), `viewer.js` (cache-bust `city_hook.js?v=47.0` only)
- `trees/wind.js`: every part of a tree is now a damped spring. Trunk, limbs, small branches and twigs each have their own natural frequency and damping. Gusts travel downwind across the map as pushes; the exact spring step response gives the bend, the overshoot when the gust lets go, and the bounce back to rest. Steady turbulence goes through the same springs (gain + phase lag), with a small sideways sway, so crowns move in soft figure-eights instead of a metronome. Branches still rotate round their real joints (no stretching), and shadows use the same shader.
- `trees/wind.js` (light): sky/ground bounce fill so the shaded side of a crown is green, not black; sunlight through the leaves from behind; a softer glow looking toward the sun. Fades out at night. Bark gets the fill too.
- `trees/crown.js` (new) + `species.js` / `neem.js`: 40-44 extra leaf clusters per tree (20-22 on the mid LOD) spread over a dome round the branch tips, each wired to its nearest limb, so crowns read as one round volume. Leaf normals follow the crown shape more; less dark inside.
- `trees/forest.js`: far-tree impostors are now baked at load time from the real mid-detail tree (every leaf quad drawn with its own texture and crown light) into a side-view + top-view atlas. Three cards per far tree (two upright, one flat through the crown), sized from the real tree instead of fixed 10-13 m boxes.
- `trees_showcase.html`: test hook `window.__trees.renderAt(t)` for frame-exact wind recordings.

- 5 new species from the 11-tree list (path-a-all-11-trees.html): **mango** (dense dome, long leaves, coppery new flush), **tamarind** (wide crown, fine feathery leaves), **palash** (crooked trunk, orange-red flowers), **amaltas** (yellow hanging flower bunches), **ashoka** (tall narrow column of drooping leaves). All procedural, same wind and light, no downloads. Added to the street/garden mix in `city_hook.js` and to `trees_showcase.html` (back row).

- **TreeGen Studio meshes** (`trees/treegen.js`, `trees/tg/`): all 11 species are now real TreeGen Studio trees (threejs-tree-gen v2.33.1, MIT), baked offline with the "mobile" LOD profile (about 2.5k-10k triangles near, 1k-4k mid; 4.6 MB for all 11), packed as 16-bit meshes + JPG/PNG textures (no blob: URLs, works with the site CSP). At load each card/frond gets our wind pivots so they use the same elastic wind and light; far impostors are re-baked from them. The procedural trees stay as the instant fallback; `?tg=0` forces them. Rain tree and ashoka are not in the TreeGen catalogue: Flat-crown Albizia and a narrow Mango-based stand-in. Re-bake: `tools/treegen/`.
- **Species per map and spot** (`city_hook.js`): ashoka is no longer planted. Each of the 14 maps has its own mix (old city neem/peepal/tamarind, cantonment rain-tree and gulmohar avenues, riverside banyan and rain trees, palash/tamarind/mango on the Vetal, Pashan and Parvati hills, palms in Kalyani Nagar and Aga Khan lawns), weighted again by spot: within 30 m of water, within 9 m of a road, or 14 m above the map's low ground. Heights vary more: species factors plus saplings to grand old trees (about 0.4x to 1.8x).

All 11 species and every `Prop_Tree_*` / `Grounds_Trees*` placement on all 14 maps go through this code, so no map keeps old trees.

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


# v45 six visual layers (local only, not deployed; awaiting browser check)

Open `v45/` (use `?layers=0`..`6` to compare layers, `?monsoon=1` to start in monsoon).

## v51.3 (tree fix)
- Wada banyan moved off Shivaji Road: it now stands inside the fort railing (x 80.6, z -54.7), turned so its root flare faces the wall. Earlier it stood at x 86, on the carriageway where cars park.
- `city_hook.js` now leaves out any tree whose trunk is more than 0.4 m inside a map road (type 0), so vehicles never pass through trunks: 43 across Pashan, FTII and University, none in the other maps. viewer.js loads city_hook.js?v=51.3.

## v48.2 (unreleased): Shaniwar Wada banyan
- **Hero tree** (`trees/tg/wadabanyan`, `HERO_TREES` in `trees/city_hook.js`): the old fig/banyan on Shivaji Road outside Shaniwar Wada's east wall, recreated from Sandeep's Street View photo (Dec 2025). TreeGen Studio Sacred Fig base (18 m, thick trunk) plus `tools/treegen/hero.mjs`: curtain of about 500 hanging aerial roots, 26 root strands wrapped round the trunk, lime-wash white band on the lower trunk. Stands on the pavement against the fort railing at x 86, z -54.7 (replaces Prop_Tree_broad_9). About 80k triangles, 2.3 MB, one instance. Re-bake: `node export.mjs <tg dir> wadabanyan`.
- **Street trees** from the same spot looking south (`STREET_TREES`): a big neem and a slim amaltas on the shop side, rain tree, neem and peepal canopy along the fort side.
- `trees_showcase.html?hero=wadabanyan` shows the hero tree on its own.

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

## Added (from v44 → v45)
- `layers.js` (`wadaLayers`) wired into `v45/viewer.js` with six optional modules in `v45/fx/`:
  - `detail.js` — window joinery, open balcony railings, leaf clusters, carved fort stone, bridge coping, car wheel treads & roof racks (old city).
  - `surfaces.js` — procedural triplanar PBR albedo/normal/roughness detail and weathering.
  - `reflect.js` — monsoon rain puddles and wet roads (planar mirror on high quality).
  - `bloom.js` — soft screen-space glow around lamps, windows, headlights, tail lights and diyas.
  - `fog.js` — drifting mist over water/low ground, headlight beams and sun shafts.
  - `grade.js` — per-time-of-day colour grading, monsoon button and falling rain.

## Fixed (2026-12-29 static pass)
- `v45/fx/detail.js`: read `place=` from both `location.hash` and `location.search` (matching `viewer.js`), so `?place=camp` etc. properly skip `oldcity` detail geometry.
- `v45/river.js` and `v45/fx/grade.js`: reposition `#wadaQuality` and `#wadaMonsoon` on portrait phones (`<= 560px`) below the radar minimap (`188px` / `220px`) and on landscape phones (`height <= 500px`) to the left below `.brand`, fixing overlap with `.radar` and `.tour`/`.hunt`.
- All JS modules (`layers.js`, `river.js`, `fx/*.js`) pass `node --check`. Live browser verification is still pending (Chrome remote debugging was unavailable).

## Fixed (2026-12-30 movement, collision & audio pass, `viewer.js?v=45.1`)
- **Characters & walls:** Added `Cp(pos, pad)` building/water collision push (`0.62 m` margin for still people & moving walkers, `0.50 m` for player). Previously `137` still people and `100` walkers spawned inside buildings (plus `82` / `70` scraping within `0.55 m`).
- **Car avoidance:** Removed the `ignore = 2.5s` ghost-ramming fallback when cars waited behind obstacles, added parked vehicle/cart/stall (`xt`) braking ahead, tightened intersection/angled car and walker clearance, raised stop gap to `1.8 m`, and pushed cornering cars clear of walls.
- **Smooth WASD & turning:** Replaced instant velocity jumps with frame-rate-independent exponential acceleration/deceleration (`W.vx`/`W.vz`) and smooth wall sliding; switched yaw/pitch turning (`1 - exp(-16*t)`) and floor follow (`1 - exp(-10*t)`) to exponential damping; clamped mouse-delta spikes (`[-120, 120]`); enabled player wall collision in all walk sessions (not just during Heritage Hunt).
- **Walking audio mix:** Ducked ambient street/crowd/bell/horn audio (`0.26x`) while in walk mode so ambience stays subtle, and boosted footstep volume & clarity (`0.12 -> 0.32` walk, `0.20 -> 0.44` run, with heel thud + crisp shoe tap).

## Fixed (2026-12-30 road z-fighting & realistic hands pass, `viewer.js?v=45.2`)
- **Road strips / z-fighting while walking:** Raised main camera `near` from `0.1` to `0.5` (5× better depth precision, with first-person hands rendering isolated at `near=0.05, far=10`), separated `polygonOffset` and `renderOrder` across `City_Asphalt`, `City_Paving`, `City_BridgeDeck`, `City_Green`, and `City_Water`, and increased `surfaces.js` anisotropy up to `8x` for grazing road views.
- **First-person hands:** Rebuilt with procedural human skin, palm-crease, roughness, and woven kurta-sleeve textures; rounded palm with thumb/palm-heel pads; 4 tapered articulated, gently curled fingers and opposable thumb with fingernails; relaxed framing, warm rim/fill lighting, subtle breathing, smooth walking wrist/finger sway, and inertial turn lag.

## Added (2026-12-30 Marathi voice narration, `mr_voice.js?v=45.3`)
- Generated 27 neural Marathi (`mr-IN-AarohiNeural`) MP3 voiceover clips in `v45/audio/mr/` (1.7 MB total) covering welcome/controls, walk mode, Heritage Hunt intro, all 10 landmark clues and historical facts, hint, right/wrong feedback, and completion congrats.
- Added standalone `v45/mr_voice.js` with responsive `मराठी आवाज: चालू/बंद` toggle button positioned cleanly under `#wadaMonsoon` (and below the radar on phones / on the left in landscape), autoplay unlock, and non-overlapping sequential clip playback.
- Fixed `viewer.js` load crash (`SyntaxError: Identifier 'Cp' has already been declared` under ES module mode) by renaming `Cp` → `wadaPush` (`viewer.js?v=45.4`, verified with `node --check` as `.mjs`).

## Added (2026-12-30 sci-fi circular HUD, `scifi_hud.css` / `scifi_hud.js?v=45.5`)
- Maximizes the 3D viewport by replacing the full-width bottom viewpoint/control bars and stacked top-right buttons with compact glowing circular sci-fi orbs matching the neon cyan radar.
- Bottom centered dock holds a `Views` circular pop-up orb (shows current viewpoint; clicking opens a sleek floating rounded selector with all viewpoints + Aerial tour), `Look`/`Walk`, and `Pan`.
- Top-right holds just 3 circular orbs (`Play`, `Places`, `Settings`): `Settings` opens a glass drawer with Time of Day, Sound, Monsoon, Quality, and Marathi Voice; `Places` opens a restyled maps drawer with a live search filter for switching maps.
- Mobile polish (`scifi_hud.css?v=45.6`): tuned portrait (`<= 560px`), narrow (`<= 400px`), and landscape (`height <= 500px`) layouts with `100dvh`-bounded pop-ups, `16px` search input (no iOS zoom), `touch-action: manipulation`, matching sci-fi circular walk D-pad pinned above the dock, and clear spacing around the radar, tour, toast, and hunt cards.

## Fixed (2026-12-30 elevated/rooftop characters, `viewer.js?v=45.7`)
- Dropped static people spawned high on top of buildings/roofs (`> 4 m` above terrain, or `> 2.2 m` inside a building footprint — caught 5 floating/rooftop people at `4.7–10.45 m` near Bhide Wada) while keeping stepped amphitheatre spectators (`1.4–1.82 m`).
- Added `wadaPush(..., 0.58)` to `Dh()` and `Dp()` so the Guide and animated extras stay clear of walls, buildings, and water while walking and spawning.

## Added (2026-12-30 realistic Pune trees & GPU wind, `viewer.js?v=45.8`)
- Built 6 procedural Pune tree species in `v45/trees/` (zero external asset downloads; local Three.js r160 MIT copy for standalone test pages only): **Neem**, **Peepal**, **Banyan** (with hanging aerial roots), **Rain tree**, **Gulmohar** (with red-orange flower clusters), and **Coconut palm** (curved ringed trunk + drooping fronds).
- Shared GPU Rodrigues-rotation wind shader (`wind.js`): root-locked trunk bend, per-branch pivot sway with gust overshoot/settle, travelling gust wave across the garden, leaf flutter & twist, backlit sun translucency, synced `customDepthMaterial` shadows, and `prefers-reduced-motion` guard.
- Integrated across Fort garden (`Grounds_Trees*`: mainly neem, peepal, rain tree + 1 large banyan) and city `Prop_Tree_*` positions via `city_hook.js` and 3-tier LOD `forest.js` (`0–40 m` full, `40–150 m` mid-LOD, `>150 m` cross-billboard impostor, instanced by species, plus `Wind: Calm / Breeze / Windy / Storm` in Settings).
- Added standalone pages: `v45/tree_test.html` (Neem) and `v45/trees_showcase.html` (all 6 species side by side).
- Fixed branch joints separating/cutting (`?v=45.9`): small branches now rotate around their own parent join (`aPivot2`) before inheriting main-branch/trunk bend (`aPivot1` → trunk), bend ramps smoothly from `0` at every joint collar, and every limb/branch/twig is recessed into its parent with a flared branch collar.
- Fixed Coconut Palm fronds waving unnaturally (`?v=45.10`): dedicated `uSpIsPalm` shader branch eliminates high-frequency axial spinning, locks each frond base strictly to the crownshaft (`crownAng`), and applies a smooth progressive `f²` drooping curve with slow trunk lag and gentle tip shimmer (`8` segments per frond).
- Fixed city tree replacement silently skipping (`viewer.js?v=45.11`): added missing `Euler: zs` to the bundled Three.js shim passed to `initCityTrees`, covered the front Fort garden (`x: -105..105, z: -210..-62`), and tuned desktop LOD (`85 / 230 m`) so `#fort` aerial view renders detailed 3D trees. Verified all **784** city trees replaced cleanly in dry-run against real JSON data (`oldProp vis: false`, `ESM EXIT: 0`).
- Lush foliage pass (`?v=45.12`): dramatically increased alpha-cut leaf density across all 6 species (more sprigs/leaves + inner foliage fill + 22 Gulmohar blossoms + wider palm fronds), lowered `alphaTest` (`0.38–0.40` → `0.24`) to prevent distance mipmap thinning, increased cards per twig (`5–6` high / `4` mid) and card size (~`+40%`), and brightened inner AO (`0.44` → `0.58`).
- Varied tree heights & spreads (`city_hook.js?v=45.13`): natural multi-age mix across every scene (`~22%` short `0.58–0.76×`, `~50%` medium `0.86–1.14×`, `~23%` tall `1.20–1.46×`, `~5%` giants `1.48–1.68×`, wide Fort Banyan, and strongly varied palm heights `0.62–1.62×`).

## Fixed (2026-12-30 Parvati stairs & Dilli Darwaza burial, `viewer.js?v=45.14`)
- **Parvati steps (`south`):** Kept walkers strictly centered on steep stair edges (`±0.55 m`), skipped lateral wall-pushing on steep stairs so nobody gets shoved onto the dirt slope or tree crowns, and trimmed tree canopy spread within `~5.3 m` of steep stairs so branches stay clear of the steps.
- **Dilli Darwaza (`oldcity`):** Skipped static people spawning inside the two solid gate bastions or front stone apron, pushed moving walkers clear of both bastions, and preserved the clear central archway (`x: -2.4..4.4`).

## Added (2026-12-30 riverside & garden grass/shrubs, `understory.js?v=45.15`)
- Procedural wind-swaying grass/sedge tufts and leafy flowering Pune shrubs (just 2 `InstancedMesh` draw calls, `alphaTest: 0.28`, synced with the shared tree wind gusts).
- Placed automatically along dry riverbank edges, park/garden borders, and around tree roots across every map while staying clear of buildings, water, roads, and steep hill stairs.

## Fixed (2026-12-30 Parvati stair riser leg clipping, `viewer.js?v=45.16`)
- Added `+0.34 m` step-tread clearance for walkers on steep stair edges (`|dy| > 0.8 m`, covering 51 stair edges / 64 climbers at Parvati) in `Ep()` and faster vertical tracking (`i * 18`) in `Tp()` so ankles/feet stay cleanly on top of the stone steps instead of sinking into risers.

## Added (2026-12-30 realistic Pune vehicles & hero 4×4, `viewer.js?v=45.17`)
- Modular system in `v45/vehicles/` (`config.js`, `textures.js`, `models.js`, `system.js`), zero downloaded assets, zero logos, all textures generated in code.
- **Hero boxy 4×4:** bevelled blue body, white roof & side stripe, dark tinted glass, wheel arches, side steps, mud flaps, roof rack with luggage & 2 jerry cans, fluttering orange flag, `"07"` spare wheel cover, `"MH 12"` plates, chunky treaded spinning/steering wheels, AO contact shadow, night lights & brake glow.
- **Pune traffic fleet (82 vehicles):** black/yellow auto-rickshaws, hatchbacks, sedans, varied 4×4s, supercars, city buses, scooters, motorbikes, and bicycles — keeps left (India), slows on curves & narrow old-city lanes, respects cars/parked/walkers/player, pitches/rolls with suspension, leaves fading tyre marks & light dust puffs on dusty/narrow stretches.
- **Controls (in ⚙ Settings drawer):** `Traffic: On/Off` and `Follow 4×4` smooth touch-drag chase camera with `Exit Follow Cam ✕`. Auto-reduces distance/particles if FPS dips; respects `prefers-reduced-motion`.
- **9-point realism pass (`?v=45.18`):** Added procedural golden-hour HDRI-style sky `envMap` reflections on paint & glass, lower-body Pune dust coat albedo + roughness gradient, boosted chunky tyre `normalScale (1.45)`, deepened AO contact shadow core, spare-wheel shadow casting, dual parallel rear-wheel tyre marks & dust puffs on narrow/dusty stretches, and road-joint suspension bounce.

## Fixed (2026-12-30 footpaths, Shaniwar Wada iron fence, shop walls & door steps, `v45.29`)
- **Root cause measured directly from quantized GLBs (`wada_ground`, `wada_grounds`, `wada_city`):** On `Market street` (`e=495`/`e=496`, `ew=14.0, fp=1`), the Shaniwar Wada iron fence sits at `-3.72..-4.64 m` from road centerline, right paving starts at `-2.71 m`, and shop shutters sit at `+6.09..+7.84 m`. Previously vehicles used up to `ew/2 - 0.25 = 6.75 m`, walkers used `ew/2 + 1.2 ± 0.6 = 7.6..8.8 m` (inside shutters & fence), `wadaPush` didn't know about `Grounds_Fences`, and `ew=4.0, k=0` edges `e=878..881` & `e=1308..1311` routed vehicles behind the fence.
- **Vehicles off footpaths & fence:** Tightened `laneOffset()` (`v45/vehicles/system.js?v=45.29`) and `lb()`/`cb()` (`v45/viewer.js?v=45.29`) to keep outer tyres strictly inside painted asphalt (`maxOuter = 2.65 m` on `ew >= 10, fp = 1`), blocked `e=878..881`/`e=1308..1311` via `wadaRoadBlocked`, and pushed vehicles outward off the 28-pt `WADA_OUTER_FENCE` (`halfW + 1.35 m`) and away from buildings (`halfW + 1.15 m`).
- **People off walls, iron railings & closed Dilli Darwaza steps:** Tightened `hb()` and `crowd/system.js` `sideOff` so footpath walkers stay centered (`±0.22..0.26 m` on `k!=0`, `ew/2 - 0.65` on `efp=1`), raised pedestrian `wadaPush` pad (`0.62 -> 1.05 m`), added `wadaFencePush` (`0.80 m` clearance from `Grounds_Fences` & bastion wings), and hard-clamped walkers out of the closed door/steps recess (`z: -79.4..-64.5`).
- Verified syntax (`node --check` as `.mjs`), clearance audit (`minEdgeToFence >= 1.36 m` vehicles, `>= 0.80 m` walkers, `inDoor=False`), `dryrun_crowd_vehicles.mjs` (`NaNs=0`), and HTTP `200` on `:8045/v45/`. Note: `pune-3d-v45.27.zip` predates `v45.28` and `v45.29`.

## Fixed (2026-12-30 people walking through Dilli Darwaza gate & iron railings, `v45.30`)
- Segment-intersection scan of all `498` `Grounds_Fences` segments vs `wada_traffic.json` caught 16 bad edges (`22` walkers spawning on them): `e=1958` walking straight into the closed spiked wooden gate, `e=1573..1577` crossing the gate & east/west iron railings, `e=851`/`e=852` crossing the south outer railing, and `e=878..881`/`e=1308..1311` hugging the black fort wall behind the railings.
- Blocked all 16 edges for walkers, roaming crowd/animals, and vehicles (`wadaWalkerEdgeBlocked` + `wadaRoadBlocked` in `viewer.js?v=45.30`, `sb()`, `ub()`, and `crowd/system.js?v=45.30`), and expanded `_wfWings` to include the full east and west inner lawn-divider iron railings.
- Verified syntax (`node --check` as `.mjs`), `dryrun_crowd_vehicles.mjs` (`NaNs=0`), and HTTP `200` on `:8045/v45/`. Note: `pune-3d-v45.27.zip` predates `v45.28`–`v45.30`.

## Fixed (2026-12-30 roaming walkers & crowd ignoring steps, `v45.31`)
- Found `oldcity` edges `e=1572`/`e=1578` interpolate flat at `y=0.05..0.06 m` through the raised `Grounds_Amphitheatre` steps (`0–1.8 m`), and `south` (Parvati) `Old_Parvati` stairs interpolated between nodes instead of tracking actual stone step treads (`_sSnap` previously covered static people only).
- Added cached AABB-gated raycast helper `wadaStepY(wx, wz, baseY)` (`0.5 m` cache, ignores roofs/overhangs `> baseY + 2.2 m`) across `Grounds_Amphitheatre`, `Gate_Steps`, `Market_RamMandir`, and `Old_Parvati`; wired into `Ep()`, faster vertical tracking in `Tp()`, and `stepY` in `crowd/system.js?v=45.31`.
- Verified syntax (`node --check` as `.mjs`), `dryrun_crowd_vehicles.mjs` (`NaNs=0`), and HTTP `200` on `:8045/v45/`. Note: `pune-3d-v45.27.zip` predates `v45.28`–`v45.31`.

## Upgraded (2026-12-30 Shreemant Dagdusheth Halwai Ganpati Mandir, `v45.32`)
- Compared the old `Grounds_Dagdusheth` render against real Wikimedia Commons reference photos and rebuilt the temple in Blender 4.5.10 LTS (`blender/build_dagdusheth.py` -> `v45/landmarks/dagdusheth.glb`, `1,616.8 KB`, `19` draw calls, `29,888` tris, 100% original CC0 textures & geometry).
- Added carved ochre sandstone ground floor with `[0..1]` UV mandala wing panels, open garbhagriha with golden *makhar*, seated crowned Ganpati idol & elevated crystal chandeliers, dark carved *chhajja* awning, stainless-steel queue railings, ornate *jharokhas*, carved ivory-white upper & side walls, properly shaped Marathi signboard (`श्रीमंत दगडूशेठ हलवाई गणपती मंदिर`, WPF DirectWrite), painted Shiva–Parvati–Baby Ganesha mural, ribbed golden melon-dome over the central bay, tall 6-tier pierced-*jaali* octagonal shikhara with miniature golden *chhatris*, vertical warm LED night light curtains, saffron *dhwaj*, and tiered white Marathi side shrine with iron ladder.
- Wired via `v45/landmarks/dagdusheth_loader.js?v=45.32` into `viewer.js?v=45.32` (night emissive boost for LEDs, signboard, and mural). Visually verified `dagdu_{front,hero,side,sanctum,night}.png`; verified `node --check` as `.mjs` and HTTP `200` on `:8045/v45/`.

## Fixed (2026-12-30 amphitheatre seating from backside & buried heads, `v45.33`)
- Root cause: `Life_Proto_S_*` origin sits at the hips (feet `−0.36..−0.42 m` below), and `_sSnap()` lifted seated spectators up onto the higher step behind them with no visible bench underneath — making them float on air from behind, with `6` sitting across the diagonal grey walkways (`e=851`/`e=852`) and standing `Life_Proto_P_*` buried at `y=0.05` on the `1.6–1.82 m` terrace.
- Removed the backward lift, seated hips cleanly at `top + 0.34 m`, raised the standing snap cap (`1.45 → 2.25 m`), removed the `6` walkway-blocking spectators, and added grounded **instanced teak-and-basalt park benches** (seat, low backrest framing their backs, and deep basalt pedestal reaching into the grass slope — just `3` static `InstancedMesh` draw calls) beneath every seated spectator.
- Verified `node --check` as `.mjs` and HTTP `200` on `:8045/v45/`. Note: `pune-3d-v45.27.zip` predates `v45.28`–`v45.33`.

## Added (2026-12-30 precision Dagdusheth Ganpati Murti & `/swarm` polish, `v45.34`)
- Sculpted `v45/landmarks/dagdusheth_murti.glb` (`1,431.4 KB`, `19` meshes, `34,808` tris, CC0 original) in Blender 4.5.10 LTS (`blender/build_dagdusheth_murti.py` v3) matching the user's reference photo: serene almond eyes, arched brows, ruby/sapphire golden *sondpatta* mesh, smooth S-curved *vama-mukhi* trunk with pink curl & floral motif, embossed *mukut* crown + 15-scallop jeweled *prabhavali* halo, *moti latkan* pearl tassel, *kanpatte* ear armor, *trishul* / *parashu* / *abhaya mudra* / *modak*, clustered rose/orchid/marigold/*durva* garlands, silver *simhasana*, tiny *mushak*, and hanging *chhatra*.
- Mounted cleanly inside `dagdusheth.glb` via `v45/landmarks/dagdusheth_loader.js` (hiding legacy placeholder meshes `B.026`, `Dagdusheth_Dagdu_IdolSkin`, `S`, `S.006`), bumped `viewer.js` & `index.html` to `?v=45.34`.
- Built standalone interactive 3D viewer `v45/bappa_darshan.html` (5 views, Golden/Day/Night lighting, HDRI, mobile-safe HUD).
- Audited all 14 districts (79/79 HTTP `200`, `0` narrow-lane vehicle bugs; runtime `wadaPush` & step/rooftop guards verified); updated `v45/CREDITS.md`, `DEPLOY.md`, `build_prod.py`, and `audit_prod.py` for `pune-3d-v45.34.zip` (excluding `landmarks/renders/`).

## Upgraded (2026-12-30 Dagdusheth Mandir v3 front-road accuracy pass, `v45.35`)
- Matched the user's front-road reference photo: added deeply projecting **bracketed octagonal *chhajja* eaves** around every shikhara tier, a **second wide Marathi signboard** (`श्रीमंत दगडूशेठ हलवाई गणपती मंदिर`) across the entrance fascia, **two carved circular golden *Swastik* medallions**, and **scalloped marigold/crimson *toran* swags** across the doorway & wings (`v45/landmarks/dagdusheth.glb`, `1,866.1 KB`, `17` draw calls, `35,266` tris).
- Removed the legacy placeholder idol directly in Blender v3 and removed the stale `LEGACY_IDOL_NODES` filter from `v45/landmarks/dagdusheth_loader.js` and `v45/bappa_darshan.html`. Visually inspected `dagdu_{front,hero,sanctum,night}.png`. Note: `pune-3d-v45.34.zip` predates this `v45.35` temple fascia update.

## Added (2026-12-30 surrounding mandirs & Budhwar Peth precinct around Dagdusheth, `v45.36`)
- Mapped exact open ground around Dagdusheth Mandir (`b[41]`) and Shivaji Road in `wada_map.json`, then built `v45/landmarks/dagdusheth_precinct.glb` (`774.1 KB`, `18` draw calls, `14,236` tris, CC0 original) via `blender/build_dagdusheth_precinct.py`.
- Includes the north sister *Laxmibai Datta Mandir*-inspired shrine (3-bay arches, *jaali* parapet, corner *chhatris*, tiered white/saffron *shikhara*), south *Shree Maruti (Hanuman) Mandir* (vermilion shrine, tiered *shikhara*), two *diya*-lit stone *deepmal* lamp towers, *Tulsi Vrindavan*, 4 *Phool Galli* flower/garland/*prasad* stalls, *paaduka* stand, low heritage compound walls, 5 vintage cast-iron globe lamps, and overhead marigold/crimson festoons — with night emissive syncing in `v45/landmarks/dagdusheth_loader.js?v=45.36`.
- Visually verified `precinct_{aerial,front,datta,night}.png`; verified `node --check` as `.mjs` and HTTP `200` on `:8045/v45/`. Note: `pune-3d-v45.34.zip` predates `v45.35`–`v45.36`.

# v43 golden hour (local only, not deployed)

Run `START.bat`, then open v43.

- New "Golden" time of day, shown first. On phones it replaces the Day button.
- Haze thins with height; grime at the foot of walls.
- Window frames, sills, mullions, tinted glass and shop awnings.
- Parapets and cornices on flat roofs.
- Narrow phones (400 px and under): the place name has more room.

# v41 improvements (local only, not deployed)

Run `START.bat`. It opens a before/after page with links to both versions.

## Changed
- Trees: mottled leaves, lighter crowns, less black in shade.
- Sky: soft clouds.
- People and vehicles: soft contact shadows.
- Stonework: brighter in daylight, less shimmer far away.
- Night: weaker street-lamp wash, floodlights fade upwards.
- Phone: Marathi title fits its box; radar names no longer overlap.
- Controls hint fades after 8 seconds.
- Link previews (social meta tags, og.jpg) and a favicon.

## Deploying
Copy `index.html`, `viewer.js`, `og.jpg`, `favicon.svg` from `v41-improved/` over `/var/www/pune-3d/`.
Keep a copy of the old `index.html` and `viewer.js` first.

`viewer.js` is patched build output. A new build from your source will overwrite these changes.

# v42 improved (local only, not deployed)

`v42-improved/` has everything above, plus character changes:
- Heads turn less far (about 30 degrees, was about 66), more slowly and less often, and not toward a camera behind them.
- Shorter necks.
- Tinted glasses, so the eyes show.
- Warm fill and soft rim light; contact shadows.

Deploy the same four files from `v42-improved/`. v42's other files must be on the server too.

## Added (2026-12-30 auto-rickshaw v3 Blender GLB & CC0 HDRI comparison, local only)
- Downloaded **Poly Haven CC0** `urban_street_04_1k.hdr` (`1.64 MB`) into `v45/vehicles/env/` plus a `30.9 KB` equirectangular JPG (`urban_street_04_env.jpg`) for `v45/viewer.js`.
- Built an original curved-panel Pune Bajaj-style auto-rickshaw in **Blender 4.5.10 LTS** (`blender/build_auto_rickshaw.py`, zero logos, CC0): narrow curved nose, single front wheel with tucked mudguard & fork, open passenger sides with grab rails, scalloped yellow canvas hood with rear window, seamless height-UV black/yellow stripe & lower dust gradient (zero z-fighting), see-through tinted windshield + wiper + mirrors, handlebar, fare meter, seated driver, rear bench, cooling louvers, chrome rear bumper, bevelled dual red/amber tail lights, and upright `MH 12` plates (front & rear).
- Exported `v45/vehicles/glb/auto_near.glb` (`297.9 KB`, `7,526` tris) and decimated `v45/vehicles/glb/auto_far.glb` (`128.7 KB`, `1,207` tris, 1 object via `blender/render_auto_compare.py`).
- Added side-by-side **Old vs New** comparison page (`v45/auto_compare.html`, HDRI reflections via `RGBELoader` + `PMREMGenerator`, clearcoat paint, see-through glass, lightened ground, per-tyre contact shadows) and Blender comparison PNGs (`v45/vehicles/renders/auto_compare_{front,side,rear,hero}.png`).
- Fixed `v45/vehicles_showcase.html` mobile FPS badge overlap and dynamic `"All 10"` bounding-box camera framing.

## Added (2026-12-30 all 7 curved Blender GLB vehicles + roaming crowd & street animals on all 14 maps, `v45.19`)
- **All 7 curved-panel vehicles** (`blender/build_all_vehicles.py`, total **~1.09 MB** across all 14 GLBs, zero logos, CC0 original): `auto`, `hatch`, `sedan`, `suv4x4` (roof rack, luggage, jerry cans, `07` spare, `MH 12`, orange flag), `scooter` + rider, `motorbike` + rider, and PMPML-inspired `bus`. Every **near** GLB is `2.0k–7.5k` tris (under `15k` limit); every **far** GLB is `940–1,289` tris (under `1.5k` limit). Fleet lineup render: `v45/vehicles/renders/fleet_lineup.png`.
- **GLB + HDRI vehicle runtime (`v45/vehicles/glb_loader.js`, `system.js?v=45.19`):** Loads GLBs once via `viewer.js`'s bundled `GLTFLoader` (`up`), clones per-vehicle with tintable `MeshPhysicalMaterial` (`clearcoat: 0.92` on near vehicles only), see-through smoked glass, **CC0 `urban_street_04_env.jpg`** as `scene.environment`, per-tyre contact shadows, `<46 m` near / `>=46 m` far LOD swap, and live `getCrowdObstacles()` braking for pedestrians & stray cows across all **14** districts.
- **Dedicated roaming crowd & street animals module (`v45/crowd/`):**
  - 4 original featured hero characters (`Explorer Girl`, `Casual Young Man`, `Traditional Couple` walking hand-in-hand, `Delivery Cyclist` with teal city bicycle, wire basket, brass bell, and cream delivery box) with procedural canvas fabric textures.
  - 4 modular Pune crowd archetypes (`Students`, `Adults`, `IT Professionals`, `Senior Citizens`) and 3 animated street animals (`Indie Dogs`, `Cats`, `Zebu Cows`).
  - Zero clipping (`wadaPush`), terrain/stair alignment (`sn`), bidirectional vehicle awareness, micro-behaviors (look around, resting, tail wagging, cow head-bob), night rim light (`HemisphereLight`), `Crowd: On/Off`, `Density: Low/Medium/High`, `Follow Character` smooth touch-drag chase camera (docked inside Sci-Fi Settings drawer via `scifi_hud.js?v=45.19`), auto-FPS scaling, and `prefers-reduced-motion` guard.
  - Added interactive showroom `v45/crowd_showcase.html`.
- **Verification:** Strict `node --check` passed on all 9 modified/new modules (including `viewer.js` as `.mjs`); Node dry-run on real `wada_map.json` + `wada_traffic.json` passed (`vehicles=83 | crowd_total=83 (featured=7, dynObs=16) | NaNs=0`). Backup saved at `backups/v45-viewer-precrowd.js.bak`.
- **Not deployed** — all changes are local only awaiting approval.

## Fixed (2026-12-30 Dilli Darwaza amphitheatre buried people, `viewer.js?v=45.20`)
- Added downward Three.js `Raycaster` (`Hr`) ground/step snapping in `sb()` against actual rendered meshes (`Grounds_Amphitheatre`, `Gate_Steps`, `City_Ground`, `City_Roads`, `City_Plinths`, `Grounds_Street`, `Grounds_Palace`, `Grounds_Fountains`, `Market_RamMandir`), measuring each prototype's lowest vertex (`minY`) and probing behind seated spectators (`Life_Proto_S_*`) so hips/feet sit cleanly on top of the grass terraces (`+0.03 m` cushion) instead of sinking in. Skips people embedded inside tall plinths/walls (`top > baseY + 1.45`).
- Fixed `v45/trees/vendor/GLTFLoader.js` relative import (`./BufferGeometryUtils.js`), cache-busted `auto_compare.html` (`GLTFLoader.js?v=45.20`), and made `START.bat` open the existing `:8041` server if already running.

## Fixed (2026-12-30 Dilli Darwaza wall/bastion walker clipping, `v45.21`)
- Traffic edge audit showed `e=1574/1575/1577` running along `z=-76.2`, skimming into both Dilli Darwaza bastions (`[-9.5,-70.5]`, `[11.8,-70.5]`).
- Raised bastion repulsion radius `6.4 → 7.25 m` and added solid flanking-wall push (`z in -76.9..-65.4`, keeping the central archway `x: -1.8..3.8` open) in both [viewer.js](file:///g:/My%20Drive/Pune3D/v45/viewer.js) `Tp()` and [system.js](file:///g:/My%20Drive/Pune3D/v45/crowd/system.js). Verified both as ES modules.

## Improved (2026-12-30 GLB showcase, auto optimization & click-to-follow, `v45.22`)
- **Optimized `auto_near.glb`** (`blender/optimize_auto_near.py`): merged static meshes by material (`72 → 27` primitives, `297.9 → 274.7 KB`, preserving `7,526` tris & spinning/steerable front assembly).
- **Upgraded [vehicles_showcase.html](file:///g:/My%20Drive/Pune3D/v45/vehicles_showcase.html)** to load all **7 curved-panel Blender GLBs** + **CC0 `urban_street_04_1k.hdr`** (`PMREMGenerator` + `RGBELoader`), clearcoat paint, smoked glass, lightened ground, per-tyre contact shadows, Near/Far LOD toggle, mobile-safe HUD, and dynamic `"All"` camera framing.
- **Direct tap/click follow:** added `Raycaster` picking (`Hr`) in [crowd/system.js](file:///g:/My%20Drive/Pune3D/v45/crowd/system.js) so clicking or tapping any featured hero character or stray cow enters smooth follow camera mode.
- **Clean recovery:** restored `viewer.js` from `backups/v45-viewer-precrowd.js.bak` after an `edit_file` preview truncation on the 772 KB minified file and reapplied all 5 patches atomically (`774,420` chars). Passed strict ESM `node --check` and HTTP `200` checks on all showcase/viewer URLs.

## Improved (2026-12-30 hatch, sedan & PMPML-style bus v2 polish, `glb_loader.js?v=45.24`)
- Rebuilt `hatch`, `sedan`, and `bus` via [polish_vehicles_v2.py](file:///g:/My%20Drive/Pune3D/blender/polish_vehicles_v2.py): corrected A/B/C pillar tilt angles, sealed curved roofs, smoked glass, door handles, chrome beltline trim, 6 framed bus window bays with cream mullions, double-folding door, long mirrors, and slim wheel-arch eyebrows leaving full alloy wheels exposed.
- Visually inspected all 7 curved GLBs together in [fleet_lineup_v2.png](file:///g:/My%20Drive/Pune3D/v45/vehicles/renders/fleet_lineup_v2.png). All 7 near GLBs total **817.3 KB** (`2.0k–7.5k` tris); all 7 far GLBs stay `< 1.3k` tris.

## Fixed (2026-12-30 roads appearing empty on #fort, `v45.25`)
- **Root cause:** Only `6.3%` (`123 / 1,938`) of drivable road edges lie within `140 m` of `#fort`, so random spawning scattered ~94% of the 83 vehicles out of sight while hiding all original traffic vehicles. Also hardened `sb()`'s `_sSnap` raycaster against silent exceptions.
- Biased 50% of vehicle spawns onto central avenues (`<160 m` of `graph.centre`) in [vehicles/system.js](file:///g:/My%20Drive/Pune3D/v45/vehicles/system.js), raised `detailRadius` `160 → 260 m` in [vehicles/config.js](file:///g:/My%20Drive/Pune3D/v45/vehicles/config.js), kept procedural wheels visible while GLBs stream, guarded old-vehicle hiding on `vehicles?.length`, and surfaced `sb()` errors to console ([viewer.js](file:///g:/My%20Drive/Pune3D/v45/viewer.js), `index.html?v=45.25`).

## Added (2026-12-30 real characters extracted from blender/NewObjects/, `v45.26`)
- Extracted 3 web-ready characters from `blender/NewObjects/Military_Survivalist.blend` via [extract_newobjects_pack.py](file:///g:/My%20Drive/Pune3D/blender/extract_newobjects_pack.py): `newobj_char_1.glb` (`1.03 MB`), `newobj_char_2.glb` (`1.03 MB`), and `newobj_char_3.glb` (`1.06 MB`) — each decimated **`43,950 → 8,185` tris**, scaled to `1.76 m` at `Z=0`, with `512 px` JPEG textures. Preview: [newobjects_preview.png](file:///g:/My%20Drive/Pune3D/v45/crowd/renders/newobjects_preview.png).
- Wired all 3 GLBs into [crowd/system.js](file:///g:/My%20Drive/Pune3D/v45/crowd/system.js) (`gltfLoader: up` from [viewer.js](file:///g:/My%20Drive/Pune3D/v45/viewer.js), `index.html?v=45.26`) across all 14 maps and into [crowd_showcase.html](file:///g:/My%20Drive/Pune3D/v45/crowd_showcase.html). Clickable for **Follow Character**.
- Noted `Survival_Character_5.1.zip` is an Unreal Engine 5.1 project (`.uasset`/`.umap`), which Blender cannot open directly.

## Fixed (2026-12-30 removed old blocky/pentagon-wheel parked vehicles, `viewer.js?v=45.27`)
- Hidden baked `Life_Vehicles` meshes from `wada_life.glb.txt` inside `Bf()`.
- Skipped spawning all `Prop_Old_(scooter|motorbike|auto|car|hatch|sedan|suv|bus|truck|van|tempo|cycle|Cart)*` props in `db()` (keeping `Prop_Old_Shop` / `Shop_` stalls).
- Skipped static `E.type === "v"` entries in `sb()`. Verified `viewer.js?v=45.27` as ES module (`node --check`).

## Production Build (2026-12-30 `pune-3d-v45.27.zip`, ready to deploy — NOT deployed)
- Full audit passed with **0 errors, 0 warnings**: `33/33` JS files pass strict `node --check` as `.mjs`, `20/20` relative imports valid, all `14` districts and `27` Marathi narration MP3 clips intact.
- Added [CREDITS.md](file:///g:/My%20Drive/Pune3D/v45/CREDITS.md) and [DEPLOY.md](file:///g:/My%20Drive/Pune3D/DEPLOY.md).
- Packaged [pune-3d-v45.27.zip](file:///g:/My%20Drive/Pune3D/pune-3d-v45.27.zip) (top-level `pune-3d/` matching `pune-3d-v43.zip`): **303 files**, **182.73 MB** raw, **70.25 MB** zip, CRC `testzip()` passed.
  - SHA256: `3de43abbf374d9109030ae6a04e5834988a78deae476110dc5b6c049291b60a3`
  - Excluded dev-only files: `vehicles/renders/`, `crowd/renders/`, and loose `vehicles/glb/tex_*.png`.

## Fixed (2026-12-30 Dilli Darwaza door embed, sunk feet & robotic movement, `v45.28`)
- Removed static `Life_Proto_P_kurta_2` embedded inside the Dilli Darwaza spiked door/steps recess (`x: -24..26, z: -78.5..-64.5`) in `sb()` ([viewer.js](file:///g:/My%20Drive/Pune3D/v45/viewer.js)).
- Blocked walkers/heroes/animals from entering the closed Dilli Darwaza door & steps recess (`z: -78.4..-65.4`) and widened both round bastion shields (`7.45 m`) with smooth radial sliding instead of 1-frame teleporting (both [viewer.js](file:///g:/My%20Drive/Pune3D/v45/viewer.js) and [crowd/system.js](file:///g:/My%20Drive/Pune3D/v45/crowd/system.js)).
- Raised flat-street/apron foot clearance (`Ep()`: `Math.max(0.14, u + 0.09)`; `crowd/system.js`: `+0.12 m` on Dilli Darwaza apron) and added mid-stride vertical lift in `Vv()` so shoes never sink into the pale stone floor.
- Replaced sudden/robotic turning, stops, and pendulum gait with exponential velocity/heading damping, smooth `curSpeed`/`gaitAmp` ease-in/out, and softened double-harmonic arm/leg swing.
- *(Note: `pune-3d-v45.27.zip` predates `v45.28`; rebuild the production zip after verifying `v45.28` locally.)*

## Added (2026-12-30 district-accurate periphery, trees & crowds, `v46.0`)
- **`v45/periphery/profiles.js`**: Added district-authentic `DISTRICT_PROFILES` for all 14 districts + `empress` (exact `1.00` species weights, real Pune tree height multipliers, periphery infill targets, architectural palettes/roofs/glass ratios, street props, and crowd archetype mixes).
- **`v45/periphery/builder.js`**: Added GPU-instanced outer-periphery infill buildings, roofs, night window glow, benches, heritage lamps, awnings, umbrellas, bus shelters, gazebos, and flower beds (`<= 12` draw calls, `0.45×` `lowQuality` scaling, `0` overlaps across all 14 districts).
- **`v45/trees/city_hook.js?v=46.0`**: Uses `place` for district-weighted Pune tree species, real `heightMult`, and `buildPeripheryExtras` (filling parks, dry riverbanks, and outer rings — 100% target placed, `0/0/0` overlaps).
- **`v45/crowd/system.js?v=46.0`**: Uses `place` for district-authentic crowd mixes (e.g., heavier IT near Kalyani/East, students near COEP/University/Deccan, devotees/seniors near Old City/South) while keeping all featured heroes and 3 `NewObjects` GLBs.
- **Wired & verified (`viewer.js?v=46.0`, `index.html?v=46.0`)**: `audit_prod.py` (`36/36` JS files, `23/23` imports, `0` errors / `0` warnings), `dryrun_crowd_vehicles.mjs` (`vehicles=83 | crowd_total=93 | NaNs=0`), HTTP `200` on all `v46.0` URLs.

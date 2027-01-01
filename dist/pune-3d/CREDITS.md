# Pune in 3D (`v45.34`) — Assets, Licences & Credits

- **Map data:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL). Building heights and details are estimated.
- **3D Engine:** [Three.js r160](https://threejs.org/) (`three.module.js`, `OrbitControls.js`, `GLTFLoader.js`, `RGBELoader.js`, `BufferGeometryUtils.js`) — **MIT Licence**.
- **Environment HDRI:** [`urban_street_04`](https://polyhaven.com/a/urban_street_04) via [Poly Haven](https://polyhaven.com/) — **CC0 (Public Domain)** (`vehicles/env/urban_street_04_1k.hdr` & tone-mapped `urban_street_04_env.jpg`).
- **Vehicles (`vehicles/glb/*.glb` & `vehicles/*.js`):** Original curved-panel Pune fleet modeled procedurally in Blender 4.5.10 LTS (auto-rickshaw, hatchback, sedan, boxy 4×4 SUV, scooter + rider, motorbike + rider, city bus, bicycle) — **Original / CC0**, zero brand logos.
- **Trees, Wind & Understory (`trees/*.js`):** 100% procedural bark, alpha-cut leaf textures, geometry, shrubs, grass, and GPU wind shaders (Neem, Peepal, Banyan, Rain tree, Gulmohar, Coconut palm) — **Original / CC0**.
- **Crowd & Street Animals (`crowd/*.js`):** 4 original featured characters (`Explorer Girl`, `Casual Young Man`, `Traditional Couple`, `Delivery Cyclist`), 4 crowd archetypes, and 3 animated street animals (Indie dogs, cats, Zebu cows) with procedural canvas textures — **Original / CC0**.
- **Shreemant Dagdusheth Halwai Ganpati Mandir (`landmarks/dagdusheth.glb` & `landmarks/dagdusheth_loader.js`):** Rebuilt temple architecture with procedural stone, jaali lattice, Shiv-Parvati mural, and Marathi signboard textures — **100% Original / CC0**.
- **Ganpati Bappa Murti (`landmarks/dagdusheth_murti.glb`):** Precision-sculpted deity model (silver simhasana, mushak, chhatra, halo, garlands) with procedural gold, sondpatta, trunk, and silver textures — **100% Original / CC0**.
- **Interactive Darshan Showcase (`bappa_darshan.html`):** Standalone Three.js interactive viewer for the Dagdusheth Mandir and Ganpati Bappa Murti (reusing the local MIT Three.js r160 vendor files and CC0 HDRI above) — **100% Original / CC0**.
- **Visual Reference Note:** Public Wikimedia Commons photographs of Shreemant Dagdusheth Halwai Ganpati Mandir were consulted as architectural/visual reference inspiration only. **No Wikimedia Commons images are bundled** in the app or production archive.
- **Fonts (`fonts/`):** Tiro Devanagari Marathi, Noto Serif Devanagari, Inter — **SIL Open Font License 1.1**.
- **Marathi Voice Narration (`audio/mr/*.mp3`):** 27 generated narration clips (`mr-IN-AarohiNeural` via `edge-tts`).
- **User-supplied Blender characters (`crowd/glb/newobj_char_1..3.glb`):** Decimated and exported from your local `blender/NewObjects/Military_Survivalist.blend`. Please verify the original asset licence of `Military_Survivalist.blend` allows public web redistribution before launching publicly.
- **Old city terrain heights:** Copernicus DEM GLO-30 (tile N18 E073), accessed 2026-12-31 from https://registry.opendata.aws/copernicus-dem. © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Smoothed to remove buildings; river channel shaped from OpenStreetMap water.

## Trees (v47)
- Tree meshes and textures in `trees/tg/` were generated with **TreeGen Studio** / `threejs-tree-gen` v2.33.1 by SamG-Coder and contributors (https://github.com/SamG-Coder/ProcThreeTree), MIT licence. Licence text: `trees/tg/LICENSE-TreeGen-Studio.txt`. Catalogue species used: Neem, Sacred Fig, Indian Banyan, Flat-crown Albizia (rain tree stand-in), Royal Poinciana, Coconut Palm, Mango, Tamarind, Flame of the Forest, Indian Laburnum, and a narrow Mango-based stand-in for Ashoka.

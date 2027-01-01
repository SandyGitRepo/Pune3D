# TreeGen Studio tree bake

Regenerates `dist/pune-3d/trees/tg/` (11 species, "mobile" LOD profile, packed 16-bit meshes + textures).

```
cd tools/treegen
npm init -y && npm install three@0.187.0 github:SamG-Coder/ProcThreeTree
node export.mjs ../../dist/pune-3d/trees/tg
```
Needs Node 22+ and Python 3 with Pillow. Change species, seeds or heights in `RECIPES` in `export.mjs`.
After a re-bake, bump `?v=` in `trees/treegen.js`.

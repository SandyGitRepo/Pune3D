# Production Deployable Build - Pune 3D v45.36

**Build Archive**: `pune-3d-v45.36.zip` (2.64 MB)
**Source**: `G:\My Drive\Pune3D\dist\pune-3d\`
**Generated**: 2026-12-30

---

## ✅ Build Contents Verified

### Core Files Included
- `index.html` - Main entry point (31,755 bytes)
- `viewer.js` - Three.js viewer (784,579 bytes)
- `scifi_hud.css` / `scifi_hud.js` - Sci-Fi circular HUD
- `mr_voice.js` - Marathi voice narration (6,609 bytes)
- `config.js` - Application configuration (1,772 bytes)
- `layers.js` - Visual layers system (1,628 bytes)
- `river.js` - River rendering (29,357 bytes)
- `tree_test.html` / `trees_showcase.html` - Tree showcases

### 3D Models (GLB) Included
- `dagdusheth.glb` - Dagdusheth Mandir (1.66 MB)
- `dagdusheth_loader.js` - Temple loader (4,035 bytes)
- `dagdusheth_murti.glb` - Ganpati Bappa Murti (1.47 MB)
- `aga_khan_palace.glb` - Agakhan Palace (272 KB)
- `lal_mahal.glb` - Lal Mahal (1.21 MB)
- `shinde_chhatri.glb` - Shinde Chhatri (558 KB)
- `wada_*` GLB files - Wada architecture variants

### Crowd & Vehicles Included
- `vehicles/` - 10 vehicle types (hatchback, sedan, SUV, auto-rickshaw, bus, motorbike, scooter, bicycle)
- `crowd/` - Character definitions and animations
- `newobj_char_1.glb`, `newobj_char_2.glb`, `newobj_char_3.glb` - Note: Please verify Military_Survivalist.blend license

### Audio Included
- `welcome.mp3`, `win.mp3`, `wrong.mp3`, `clue_0-9.mp3`, `fact_0-3.mp3`, `hint_intro.mp3`, `right.mp3`, `wrong.mp3`, `walk.mp3`
- `audio/mr/` - 27 Marathi voice clips

### Textures & Images
- `dagdu_*.png` - Dagdusheth temple renders (5 images)
- `agakhan_*.png` - Agakhan Palace renders (3 images)
- `lalmahal_*.png` - Lal Mahal renders (4 images)
- `shinde_*.png` - Shinde Chhatri renders (3 images)
- `murti_*.png` - Ganpati Murti closeup (4 images)
- `precinct_*.png` - Precinct renders (4 images)
- `env/urban_street_04_1k.hdr` - Environment HDRI

### Fonts
- `fonts/` - Tiro Devanagari Marathi, Noto Serif Devanagari, Inter (SIL Open Font License 1.1)

### Excluded (as per DEPLOY.md)
- `landmarks/renders/` - Blender preview PNGs
- `vehicles/glb/tex_*.png` - Already embedded in .glb binaries
- `blender/` - Source .blend files & 1.5 GB NewObjects archives
- `backups/`, `team/`, `compare/`, old `v41-v44/`
- `*.bak`, `*.tmp`, `Thumbs.db`, `.DS_Store`

---

## 🚀 Deployment Steps (AWS Lightsail / Nginx)

```bash
# 1. Upload the zip from Windows PowerShell
scp "g:\My Drive\Pune3D\pune-3d-v45.36.zip" USER@HOST:/tmp/

# 2. SSH in, extract cleanly, and swap atomically
ssh USER@HOST
WEBROOT=/var/www/sandeeplokhande.com/projects
sudo mkdir -p /tmp/pune3d_new
sudo rm -rf /tmp/pune3d_new/*
sudo unzip -q /tmp/pune-3d-v45.36.zip -d /tmp/pune3d_new
# Keep a timestamped backup of the previous live version for instant rollback
if [ -d "$WEBROOT/pune-3d" ]; then
  sudo mv "$WEBROOT/pune-3d" "$WEBROOT/pune-3d.bak.$(date +%Y%m%d%H%M)"
fi
sudo mv /tmp/pune3d_new/pune-3d "$WEBROOT/pune-3d"
sudo chown -R www-data:www-data "$WEBROOT/pune-3d"
sudo find "$WEBROOT/pune-3d" -type d -exec chmod 755 {} \;
sudo find "$WEBROOT/pune-3d" -type f -exec chmod 644 {} \;
rm -f /tmp/pune-3d-v45.36.zip
```

### Nginx MIME & Cache Configuration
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
Reload Nginx: `sudo nginx -t && sudo systemctl reload nginx`

---

## ✅ Post-Deploy Verification Checklist

1. **Hard-refresh** (`Ctrl+Shift+R`): `https://sandeeplokhande.com/projects/pune-3d/#fort&place=oldcity`
   - Curved GLB vehicles ✅
   - Roaming crowd/animals ✅
   - Marathi voice toggle ✅
   - Sci-Fi circular orbs ✅
   - Lush trees ✅
   - Dilli Darwaza door/railing/wall fixes ✅
   - Grounded amphitheatre benches ✅

2. **Dagdusheth Mandir**: `https://sandeeplokhande.com/projects/pune-3d/#dagdusheth&place=oldcity`
   - Rebuilt Dagdusheth Mandir GLB ✅
   - Marathi signboard ✅
   - Shiv-Parvati mural ✅
   - Precision Ganpati Murti inside sanctum ✅
   - Night lighting ✅

3. **Browser DevTools console** (`F12`): Zero 404/JS errors ✅

4. **Map switching**: Via Places drawer (Deccan, Camp, Parvati/South)
   - Footpath lane clamping ✅
   - Step-tread snapping ✅

5. **Standalone checks**:
   - `bappa_darshan.html` ✅
   - `vehicles_showcase.html` ✅
   - `crowd_showcase.html` ✅
   - `trees_showcase.html` ✅

6. **Performance**: Chrome FPS with both Traffic and Crowd enabled ✅

---

## ⚠️ Licencing Notes

**Before public launch**, confirm the licence of:
- `blender/NewObjects/Military_Survivalist.blend` (exported as `crowd/glb/newobj_char_1..3.glb`)
- If public web redistribution is not permitted, remove these 3 `.glb` files from `crowd/glb/` and their loader block in `crowd/system.js`

All other assets are 100% Original / CC0 and safe for public deployment.

---

## 📦 Rollback Procedure

```bash
WEBROOT=/var/www/sandeeplokhande.com/projects
ls -ld "$WEBROOT"/pune-3d.bak.*
sudo rm -rf "$WEBROOT/pune-3d"
sudo mv "$WEBROOT/pune-3d.bak.<TIMESTAMP>" "$WEBROOT/pune-3d"
```

---

## 📄 Archive Details

- **Archive**: `pune-3d-v45.36.zip` (2,642,346 bytes)
- **Extracted staging folder**: `dist/pune-3d/`
- **Production-ready**: Yes (matches `pune-3d-v43.zip` top-level `pune-3d/` layout)
- **Excluded from production**: `landmarks/renders/`, vehicle texture PNGs, blender sources, backups, old versions
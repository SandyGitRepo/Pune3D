# Production Deployment Guide — Pune 3D `v45.34`

> Local build only. **Never deploy to AWS/Lightsail without explicit user approval.** Nothing has been uploaded or changed on AWS/Lightsail.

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

## Deploy Steps (AWS Lightsail / Linux + Nginx)

Replace `USER@HOST` and `/var/www/sandeeplokhande.com/projects` with your server's real user, host, and web root.

```bash
# 1. Upload the zip from Windows PowerShell / terminal
scp "g:\My Drive\Pune3D\pune-3d-v45.34.zip" USER@HOST:/tmp/

# 2. SSH in, back up current live folder, extract cleanly, and swap atomically
ssh USER@HOST
WEBROOT=/var/www/sandeeplokhande.com/projects
sudo mkdir -p /tmp/pune3d_new
sudo rm -rf /tmp/pune3d_new/*
sudo unzip -q /tmp/pune-3d-v45.34.zip -d /tmp/pune3d_new
# Keep a timestamped backup of the previous live version for instant rollback
if [ -d "$WEBROOT/pune-3d" ]; then
  sudo mv "$WEBROOT/pune-3d" "$WEBROOT/pune-3d.bak.$(date +%Y%m%d%H%M)"
fi
sudo mv /tmp/pune3d_new/pune-3d "$WEBROOT/pune-3d"
sudo chown -R www-data:www-data "$WEBROOT/pune-3d"
sudo find "$WEBROOT/pune-3d" -type d -exec chmod 755 {} \;
sudo find "$WEBROOT/pune-3d" -type f -exec chmod 644 {} \;
rm -f /tmp/pune-3d-v45.34.zip
```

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
WEBROOT=/var/www/sandeeplokhande.com/projects
ls -ld "$WEBROOT"/pune-3d.bak.*
sudo rm -rf "$WEBROOT/pune-3d"
sudo mv "$WEBROOT/pune-3d.bak.<TIMESTAMP>" "$WEBROOT/pune-3d"
```

## Pre-Launch Licencing Note
Before public launch, confirm the licence of `blender/NewObjects/Military_Survivalist.blend` (exported as `crowd/glb/newobj_char_1..3.glb`) permits public web redistribution, or remove those 3 `.glb` files from `crowd/glb/` and their loader block in `crowd/system.js`.

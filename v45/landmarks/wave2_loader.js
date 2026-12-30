// Loads bespoke Blender 4.5 heritage landmark GLBs (Wave 2, CC0 original) for Pune districts:
//   - oldcity:  Lal Mahal & Jijamata Garden (replaces Grounds_LalMahal)
//   - wanowrie: Shinde Chhatri memorial & Shiva temple (replaces Old_ShindeChhatri)
//   - agakhan:  Aga Khan Palace & formal lawns (replaces Old_AgaKhanPalace)
// Keeps original simplified meshes visible until each GLB loads, then swaps seamlessly & syncs night glow.

const WAVE2_LANDMARKS = {
  oldcity: [
    {
      name: "LalMahal_V2",
      url: "./landmarks/lal_mahal.glb?v=46.1",
      replaceNode: "Grounds_LalMahal",
      pos: [143.6, 0.0, 87.0],
      rotY: 0,
      lightOffset: [0, 0, 0],
    },
  ],
  wanowrie: [
    {
      name: "ShindeChhatri_V1",
      url: "./landmarks/shinde_chhatri.glb?v=46.1",
      replaceNode: "Old_ShindeChhatri",
      pos: [7.68, 0.0, -2.99],
      rotY: 0,
    },
  ],
  agakhan: [
    {
      name: "AgaKhanPalace_V1",
      url: "./landmarks/aga_khan_palace.glb?v=46.1",
      replaceNode: "Old_AgaKhanPalace",
      pos: [54.22, 0.0, 3.45],
      rotY: 0,
    },
  ],
};

export function initWave2Landmarks(_THREE, { scene, gltfLoader, getNight, place }) {
  const key = String(place || "oldcity").toLowerCase();
  const specs = WAVE2_LANDMARKS[key];
  if (!specs || !specs.length || !scene || !gltfLoader || typeof gltfLoader.load !== "function") {
    return null;
  }

  const state = { nightMats: [], lastNight: -1, loaded: 0 };

  function update() {
    if (!state.nightMats.length) return;
    const night = getNight ? getNight() : 0;
    if (Math.abs(night - state.lastNight) < 0.02) return;
    state.lastNight = night;
    for (const nm of state.nightMats) {
      if (nm.mat.emissiveIntensity !== undefined) {
        nm.mat.emissiveIntensity = nm.baseEm + (nm.nightBoost - nm.baseEm) * night;
      }
    }
  }

  for (const spec of specs) {
    gltfLoader.load(
      spec.url,
      (gltf) => {
        if (!gltf?.scene) return;
        const g = gltf.scene;
        g.name = spec.name;
        g.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
        if (spec.rotY) g.rotation.y = spec.rotY;

        g.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = true;
          const m = o.material;
          if (!m) return;
          const mn = (m.name || "").toLowerCase();
          if (mn.includes("warmlight") || mn.includes("signboard")) {
            const cloned = m.clone();
            const baseEm = mn.includes("warmlight") ? 0.08 : 0.25;
            const nightBoost = mn.includes("warmlight") ? 2.6 : 1.35;
            if (cloned.emissive && mn.includes("warmlight")) {
              cloned.emissive.setHex(0xffc966);
            }
            state.nightMats.push({ mat: cloned, baseEm, nightBoost });
            o.material = cloned;
          }
        });

        scene.traverse((o) => {
          if (o.name === spec.replaceNode || o.parent?.name === spec.replaceNode) {
            o.visible = false;
          }
        });

        scene.add(g);
        state.loaded++;
        state.lastNight = -1;
        update();
        console.info(`landmarks: ${spec.name} loaded (replaced ${spec.replaceNode})`);
      },
      undefined,
      (err) => console.warn(`${spec.name} skipped:`, err),
    );
  }

  return { update, state };
}

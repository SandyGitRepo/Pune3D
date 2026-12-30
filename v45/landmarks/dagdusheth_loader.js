// Loads the accurate Shreemant Dagdusheth Halwai Ganpati Mandir GLB (Blender 4.5, CC0 original)
// matching the exact world position, footprint, and orientation of Grounds_Dagdusheth on `oldcity`.
// Keeps old Grounds_Dagdusheth visible until the GLB loads, then swaps seamlessly & syncs night lighting.

export function initDagdushethMandir(THREE, { scene, gltfLoader, getNight, place }) {
  if (place !== "oldcity" || !gltfLoader || typeof gltfLoader.load !== "function") return null;

  const state = { loaded: false, group: null, nightMats: [], lastNight: -1 };
  const url = "./landmarks/dagdusheth.glb?v=45.35";
  const precinctUrl = "./landmarks/dagdusheth_precinct.glb?v=45.36";

  gltfLoader.load(
    url,
    (gltf) => {
      if (!gltf?.scene) return;
      const g = gltf.scene;
      g.name = "Dagdusheth_Mandir_V2";
      // Match Grounds_Dagdusheth exact world center (82.44, 0.0, 341.36); front faces +X (Shivaji Road)
      g.position.set(82.44, 0.0, 341.36);

      g.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const m = o.material;
        if (!m) return;
        const mn = (m.name || "").toLowerCase();
        if (mn.includes("warmlight") || mn.includes("signboard") || mn.includes("mural")) {
          const cloned = m.clone();
          const baseEm = mn.includes("warmlight") ? 1.4 : mn.includes("signboard") ? 0.55 : 0.35;
          const nightBoost = mn.includes("warmlight") ? 4.2 : mn.includes("signboard") ? 1.65 : 1.05;
          state.nightMats.push({ mat: cloned, baseEm, nightBoost });
          o.material = cloned;
        }
      });

      // Warm golden point light glowing inside the open sanctum right onto the Ganpati idol
      if (THREE.PointLight) {
        const sl = new THREE.PointLight(0xffcb78, 1.4, 16);
        sl.position.set(8.2, 4.1, 0);
        g.add(sl);
      }

      // Hide old simplified Grounds_Dagdusheth mesh once replacement is ready
      scene.traverse((o) => {
        if (o.name === "Grounds_Dagdusheth" || o.parent?.name === "Grounds_Dagdusheth") {
          o.visible = false;
        }
      });

      scene.add(g);
      state.group = g;
      state.loaded = true;
      update();
      console.info("landmarks: Shreemant Dagdusheth Halwai Ganpati Mandir GLB loaded");

      // Load precision-sculpted Dagdusheth Ganpati Bappa Murti inside the open golden makhar sanctum!
      gltfLoader.load(
        "./landmarks/dagdusheth_murti.glb?v=45.34",
        (mg) => {
          if (!mg?.scene) return;
          const m = mg.scene;
          m.name = "Dagdusheth_Murti_V3";
          m.position.set(7.28, 0.46, 0);
          m.scale.setScalar(0.95);
          m.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material && (o.material.name || "").toLowerCase().includes("skin")) {
              o.material.emissiveIntensity = 0.08;
            }
          });
          g.add(m);
          console.info("landmarks: Precision Dagdusheth Ganpati Bappa Murti loaded");
        },
        undefined,
        (err) => console.warn("dagdusheth_murti.glb skipped:", err),
      );

      // Load surrounding Budhwar Peth heritage precinct (Datta Mandir, Maruti Mandir, Deepmals, Tulsi, Phool Galli flower stalls & globe lamps)
      gltfLoader.load(
        precinctUrl,
        (pg) => {
          if (!pg?.scene) return;
          const pr = pg.scene;
          pr.name = "Dagdusheth_Precinct";
          pr.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = true;
            o.receiveShadow = true;
            const m = o.material;
            if (!m) return;
            const mn = (m.name || "").toLowerCase();
            if (mn.includes("warmlight")) {
              const cloned = m.clone();
              state.nightMats.push({ mat: cloned, baseEm: 0.9, nightBoost: 4.5 });
              o.material = cloned;
            }
          });
          g.add(pr);
          state.lastNight = -1;
          update();
          console.info("landmarks: Dagdusheth surrounding mandirs & Phool Galli precinct loaded");
        },
        undefined,
        (err) => console.warn("dagdusheth_precinct.glb skipped:", err),
      );
    },
    undefined,
    (err) => console.warn("dagdusheth.glb load skipped:", err),
  );

  function update() {
    if (!state.loaded || !state.nightMats.length) return;
    const night = getNight ? getNight() : 0;
    if (Math.abs(night - state.lastNight) < 0.02) return;
    state.lastNight = night;
    for (const nm of state.nightMats) {
      if (nm.mat.emissiveIntensity !== undefined) {
        nm.mat.emissiveIntensity = nm.baseEm + (nm.nightBoost - nm.baseEm) * night;
      }
    }
  }

  return { update, get loaded() { return state.loaded; } };
}

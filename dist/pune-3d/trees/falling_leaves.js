// Wind-coupled falling Neem leaves: spin, drift with gusts, land, slide slightly, then fade.
// Respects prefers-reduced-motion (zero falling leaves).

export function createFallingLeaves(THREE, wind, sources, singleLeafTex, count = 70) {
  const geo = new THREE.PlaneGeometry(0.14, 0.24, 1, 2);
  // Subtle natural cup bend on each falling leaflet
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, Math.abs(pos.getX(i)) * 0.18 + (pos.getY(i) * pos.getY(i)) * 0.35);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: singleLeafTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.0,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const palette = [
    new THREE.Color("#6f9931"),
    new THREE.Color("#88ab38"),
    new THREE.Color("#b4a43a"),
    new THREE.Color("#9e872c"),
    new THREE.Color("#5a8128"),
  ];

  const items = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, palette[i % palette.length]);
    return {
      active: false,
      landed: false,
      age: 0,
      restTime: 0,
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      rot: new THREE.Euler(),
      spin: new THREE.Vector3(),
      scale: 0.8 + Math.random() * 0.55,
      ph: Math.random() * 6.28,
    };
  });
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();
  let spawnAcc = 0;

  function spawn(item) {
    if (!sources.length) return;
    const src = sources[Math.floor(Math.random() * sources.length)];
    item.active = true;
    item.landed = false;
    item.age = 0;
    item.restTime = 0;
    item.p.set(src.x + (Math.random() - 0.5) * 0.8, src.y + (Math.random() - 0.5) * 0.5, src.z + (Math.random() - 0.5) * 0.8);
    item.v.set(0, -0.35 - Math.random() * 0.25, 0);
    item.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    item.spin.set((Math.random() - 0.5) * 4.2, (Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 4.2);
  }

  function update(dt) {
    if (wind.reduced) {
      mesh.count = 0;
      return;
    }
    const d = Math.min(0.05, dt);
    const t = wind.uniforms.uWindTime.value;
    const wd = wind.uniforms.uWindDir.value;

    spawnAcc += wind.dropRate * d;
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      const free = items.find((it) => !it.active);
      if (free) spawn(free);
    }

    let drawn = 0;
    for (const it of items) {
      if (!it.active) continue;
      it.age += d;
      const gust = wind.getGustAt(it.p.x, it.p.z);

      if (!it.landed) {
        // Gentle fluttering descent pushed sideways by wind gusts
        const flutter = Math.sin(t * 3.8 + it.ph);
        it.v.x += (wd.x * (0.9 + gust * 2.4) + flutter * 0.85 - it.v.x) * Math.min(1, d * 2.5);
        it.v.z += (wd.y * (0.9 + gust * 2.4) + Math.cos(t * 3.1 + it.ph) * 0.85 - it.v.z) * Math.min(1, d * 2.5);
        it.v.y = -0.58 - gust * 0.14 + Math.sin(t * 4.6 + it.ph) * 0.22;
        it.p.addScaledVector(it.v, d);
        it.rot.x += it.spin.x * d * (0.7 + gust * 0.8);
        it.rot.y += it.spin.y * d;
        it.rot.z += it.spin.z * d * (0.7 + gust * 0.8);

        if (it.p.y <= 0.025) {
          it.p.y = 0.025;
          it.landed = true;
          it.rot.x = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.12;
          it.rot.z = (Math.random() - 0.5) * 0.12;
        }
      } else {
        // Slide slightly downwind in stronger gusts, then fade out by shrinking smoothly
        it.restTime += d;
        if (gust > 0.55) {
          const slide = (gust - 0.55) * 0.85 * d;
          it.p.x += wd.x * slide;
          it.p.z += wd.y * slide;
          it.rot.y += slide * 1.4;
        }
        if (it.restTime > 4.2) {
          it.active = false;
          continue;
        }
      }

      const fade = it.landed ? Math.max(0, 1 - Math.max(0, it.restTime - 2.4) / 1.8) : Math.min(1, it.age * 4);
      dummy.position.copy(it.p);
      dummy.rotation.copy(it.rot);
      dummy.scale.setScalar(it.scale * fade);
      dummy.updateMatrix();
      mesh.setMatrixAt(drawn++, dummy.matrix);
    }
    mesh.count = drawn;
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { mesh, update };
}

// Shared GLB loader & LOD adapter for all 7 curved-panel Blender 4.5 Pune vehicles.
// Uses viewer.js's already-bundled GLTFLoader instance (zero extra network JS!).
// Upgrades nearby paint to MeshPhysicalMaterial clearcoat reflecting CC0 urban_street_04 HDRI.

const GLB_BASE = "./vehicles/glb/";
const CACHE = new Map(); // key -> Promise<THREE.Group | null>

export function loadVehicleGLB(gltfLoader, key, lod = "near") {
  const ck = `${key}_${lod}`;
  if (CACHE.has(ck)) return CACHE.get(ck);
  const url = `${GLB_BASE}${key}_${lod}.glb?v=45.24`;
  const p = new Promise((resolve) => {
    if (!gltfLoader || typeof gltfLoader.load !== "function") { resolve(null); return; }
    gltfLoader.load(
      url,
      (gltf) => resolve(gltf?.scene || null),
      undefined,
      (err) => { console.warn("vehicle GLB load failed:", url, err); resolve(null); },
    );
  });
  CACHE.set(ck, p);
  return p;
}

// Compute safe wheel contact shadow positions for each vehicle archetype
const TYRE_SHADOW_OFFSETS = {
  auto:      [[0.98, 0.0, 0.27, 0.19], [-0.88, -0.54, 0.27, 0.19], [-0.88, 0.54, 0.27, 0.19]],
  hatch:     [[1.18, 0.80, 0.36, 0.25], [1.18, -0.80, 0.36, 0.25], [-1.18, 0.80, 0.36, 0.25], [-1.18, -0.80, 0.36, 0.25]],
  sedan:     [[1.36, 0.84, 0.38, 0.26], [1.36, -0.84, 0.38, 0.26], [-1.32, 0.84, 0.38, 0.26], [-1.32, -0.84, 0.38, 0.26]],
  suv4x4:    [[1.32, 0.88, 0.48, 0.34], [1.32, -0.88, 0.48, 0.34], [-1.30, 0.88, 0.48, 0.34], [-1.30, -0.88, 0.48, 0.34]],
  scooter:   [[0.64, 0.0, 0.26, 0.17], [-0.56, 0.0, 0.26, 0.17]],
  motorbike: [[0.72, 0.0, 0.32, 0.18], [-0.70, 0.0, 0.32, 0.18]],
  bus:       [[2.85, 1.12, 0.56, 0.34], [2.85, -1.12, 0.56, 0.34], [-2.55, 1.12, 0.56, 0.34], [-2.55, -1.12, 0.56, 0.34]],
};

export function mapKindToGlbKey(kind) {
  if (kind === "hero" || kind === "suv4x4") return "suv4x4";
  if (kind === "supercar") return "sedan"; // low sporty tint
  if (kind === "bicycle") return null;   // stays lightweight procedural bicycle
  return ["auto", "hatch", "sedan", "scooter", "motorbike", "bus"].includes(kind) ? kind : null;
}

export function attachGlbToVehicle(THREE, vObj, template, lod, tintColor, envTex, shadowTex) {
  if (!template) return null;
  const clone = template.clone(true);
  const PhysMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const useClearcoat = lod === "near";

  const lights = { head: null, amber: null, tail: null };
  const wheels = [];
  const steerPivots = [];
  let flagMesh = null;

  clone.traverse((o) => {
    if (o.name?.startsWith("Steer_")) steerPivots.push(o);
    if (o.name?.startsWith("Wheel_")) wheels.push(o);
    if (o.name?.includes("Flag_Orange")) flagMesh = o;

    if (!o.isMesh) return;
    o.castShadow = lod === "near" && !o.name?.includes("Glass");
    o.receiveShadow = true;
    const mat = o.material;
    if (!mat) return;
    const mn = (mat.name || "").toLowerCase();

    if (mn.includes("bodypaint")) {
      const col = tintColor != null && !o.name?.includes("auto") && vObj.kind !== "auto" && vObj.kind !== "bus"
        ? new THREE.Color(tintColor)
        : (mat.color ? mat.color.clone() : new THREE.Color(0xffffff));
      o.material = new PhysMat({
        color: col,
        map: mat.map || null,
        roughness: vObj.kind === "supercar" ? 0.16 : 0.28,
        metalness: vObj.kind === "supercar" ? 0.65 : 0.40,
        ...(THREE.MeshPhysicalMaterial ? { clearcoat: useClearcoat ? 0.92 : 0.0, clearcoatRoughness: 0.10 } : {}),
        envMap: envTex || null,
        envMapIntensity: useClearcoat ? 1.15 : 0.72,
      });
    } else if (mn.includes("glass")) {
      o.material = new PhysMat({
        color: 0x13222e,
        transparent: true,
        opacity: 0.42,
        roughness: 0.05,
        metalness: 0.12,
        ...(THREE.MeshPhysicalMaterial ? { clearcoat: useClearcoat ? 1.0 : 0.0, clearcoatRoughness: 0.04 } : {}),
        depthWrite: false,
        envMap: envTex || null,
        envMapIntensity: 1.45,
      });
      o.castShadow = false;
    } else if (mn.includes("headlight") || mn.includes("destboard")) {
      const cloned = mat.clone();
      if (cloned.emissiveIntensity !== undefined) cloned.emissiveIntensity = 0.4;
      o.material = cloned;
      if (mn.includes("headlight")) lights.head = cloned;
    } else if (mn.includes("taillight")) {
      const cloned = mat.clone();
      if (cloned.emissiveIntensity !== undefined) cloned.emissiveIntensity = 0.4;
      o.material = cloned;
      lights.tail = cloned;
    } else if (mn.includes("amber")) {
      const cloned = mat.clone();
      if (cloned.emissiveIntensity !== undefined) cloned.emissiveIntensity = 0.4;
      o.material = cloned;
      lights.amber = cloned;
    } else if (envTex && (mn.includes("metal") || mn.includes("roofwhite") || mn.includes("buscream") || mn.includes("stripeyellow"))) {
      const cloned = mat.clone();
      cloned.envMap = envTex;
      cloned.envMapIntensity = mn.includes("metal") ? 1.25 : 0.85;
      o.material = cloned;
    }
  });

  // Soft contact shadow directly under every tyre (near LOD only)
  if (lod === "near" && shadowTex) {
    const key = mapKindToGlbKey(vObj.kind);
    const offs = TYRE_SHADOW_OFFSETS[key] || [];
    for (const [tx, tz, rx, rz] of offs) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(rx * 2, rz * 2).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.82 }),
      );
      m.position.set(tx, 0.028, tz);
      clone.add(m);
    }
  }

  return { group: clone, wheels, steerPivots, lights, flag: flagMesh };
}

// Shared GPU hierarchical wind system for Pune 3D trees (Three.js r160).
// Every level rotates around its real parent branch pivot using Rodrigues rotation
// so branch/trunk length NEVER stretches. Same vertex displacement runs inside
// customDepthMaterial so shadows sway in exact sync with the tree.

export const WIND_PRESETS = {
  calm:   { label: "Calm",   strength: 0.10, gust: 0.06, freq: 0.55, leafFreq: 2.2, dropRate: 0.0 },
  breeze: { label: "Breeze", strength: 0.42, gust: 0.38, freq: 0.90, leafFreq: 4.4, dropRate: 0.45 },
  windy:  { label: "Windy",  strength: 0.85, gust: 0.78, freq: 1.25, leafFreq: 6.8, dropRate: 1.5 },
  storm:  { label: "Storm",  strength: 1.45, gust: 1.35, freq: 1.70, leafFreq: 9.8, dropRate: 4.2 },
};

// Default species profiles (can be overridden per species in Step 3)
export const SPECIES_WIND = {
  neem:     { trunkFlex: 0.045, branchFlex: 0.135, twigFlex: 0.24, leafFlutter: 0.26, damp: 1.0 },
  peepal:   { trunkFlex: 0.038, branchFlex: 0.115, twigFlex: 0.22, leafFlutter: 0.42, damp: 1.1 },
  banyan:   { trunkFlex: 0.016, branchFlex: 0.055, twigFlex: 0.12, leafFlutter: 0.16, damp: 0.75 },
  raintree: { trunkFlex: 0.028, branchFlex: 0.090, twigFlex: 0.18, leafFlutter: 0.22, damp: 0.9 },
  gulmohar: { trunkFlex: 0.035, branchFlex: 0.115, twigFlex: 0.22, leafFlutter: 0.30, damp: 1.0 },
  palm:     { trunkFlex: 0.065, branchFlex: 0.120, twigFlex: 0.0, leafFlutter: 0.045, damp: 0.90, isPalm: 1.0 },
};

export function createWindController(THREE) {
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let presetName = "breeze";
  let curStrength = reduced ? 0.02 : WIND_PRESETS.breeze.strength;
  let curGust = reduced ? 0.01 : WIND_PRESETS.breeze.gust;
  let curFreq = WIND_PRESETS.breeze.freq;
  let curLeafFreq = WIND_PRESETS.breeze.leafFreq;
  let target = WIND_PRESETS.breeze;
  let time = 0;

  const uniforms = {
    uWindTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(0.86, 0.51).normalize() },
    uWindStrength: { value: curStrength },
    uWindGust: { value: curGust },
    uWindFreq: { value: curFreq },
    uWindLeafFreq: { value: curLeafFreq },
    uSunDir: { value: new THREE.Vector3(0.65, 0.52, -0.55).normalize() },
    uSunColor: { value: new THREE.Color(0xffe1b0) },
  };

  function setPreset(name) {
    if (!WIND_PRESETS[name]) return;
    presetName = name;
    target = WIND_PRESETS[name];
  }

  function update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    const k = 1 - Math.exp(-1.8 * d);
    const ts = reduced ? target.strength * 0.04 : target.strength;
    const tg = reduced ? target.gust * 0.03 : target.gust;
    curStrength += (ts - curStrength) * k;
    curGust += (tg - curGust) * k;
    curFreq += (target.freq - curFreq) * k;
    curLeafFreq += (target.leafFreq - curLeafFreq) * k;
    time += d * (reduced ? 0.25 : 1.0);

    uniforms.uWindTime.value = time;
    uniforms.uWindStrength.value = curStrength;
    uniforms.uWindGust.value = curGust;
    uniforms.uWindFreq.value = curFreq;
    uniforms.uWindLeafFreq.value = curLeafFreq;
  }

  function getGustAt(x, z) {
    const d = x * uniforms.uWindDir.value.x + z * uniforms.uWindDir.value.y;
    const wave = Math.sin(time * 0.52 - d * 0.022);
    const pulse = Math.pow(0.5 + 0.5 * wave, 2.2);
    return curStrength + curGust * pulse;
  }

  return {
    uniforms,
    setPreset,
    update,
    getGustAt,
    get preset() { return presetName; },
    get dropRate() { return reduced ? 0 : target.dropRate; },
    get reduced() { return reduced; },
  };
}

// Shared GLSL inserted into both standard material and customDepthMaterial.
// Vertex attributes expected:
//   aPivot1: vec3  parent main branch join pivot (local space)
//   aPivot2: vec3  parent small branch / twig pivot (local space)
//   aMeta:   vec4  (level 0..4, flex 0..1, branchPhase, leafEdgePhase)
export const WIND_VERT_COMMON = /* glsl */ `
attribute vec3 aPivot1;
attribute vec3 aPivot2;
attribute vec4 aMeta;
uniform float uWindTime;
uniform vec2 uWindDir;
uniform float uWindStrength;
uniform float uWindGust;
uniform float uWindFreq;
uniform float uWindLeafFreq;
uniform float uSpTrunk;
uniform float uSpBranch;
uniform float uSpTwig;
uniform float uSpLeaf;
uniform float uSpDamp;
uniform float uSpIsPalm;

// Exact Rodrigues axis-angle rotation around a pivot — zero stretching.
vec3 wRotPivot(vec3 p, vec3 pivot, vec3 axis, float angle) {
  vec3 v = p - pivot;
  float c = cos(angle);
  float s = sin(angle);
  return pivot + v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

// Travelling gust with damped overshoot (branches swing back past centre and settle).
float wGustWave(float t, float worldProj, float phase) {
  float wave = sin(t * 0.52 - worldProj * 0.024 + phase * 0.25);
  float sharp = pow(0.5 + 0.5 * wave, 2.4);
  // Delayed rebound wave creates natural overshoot past rest after peak gust
  float rebound = sin((t * 0.52 - worldProj * 0.024 + phase * 0.25) * 2.0 - 1.15) * (0.28 * sharp + 0.14);
  return sharp + rebound;
}

vec3 applyTreeWind(vec3 pos, vec3 worldOrigin, float treePhase) {
  float lvl = aMeta.x;
  float flex = aMeta.y;
  float ph = aMeta.z;
  float lph = aMeta.w;

  // Roots stay locked into the soil
  float rootLock = smoothstep(0.05, 1.35, pos.y);
  if (rootLock <= 0.0001 && lvl < 0.5) return pos;

  vec2 wd = normalize(uWindDir);
  vec3 windAxis = normalize(vec3(-wd.y, 0.0, wd.x));
  vec3 sideAxis = normalize(vec3(wd.x, 0.0, wd.y));

  float proj = dot(worldOrigin.xz, wd);
  float t = uWindTime;
  float wf = uWindFreq;

  // Gust envelope arrives as a wave across the garden
  float g0 = wGustWave(t, proj, treePhase);
  float g1 = wGustWave(t - 0.35, proj, treePhase + ph * 0.15);
  float g2 = wGustWave(t - 0.62, proj, treePhase + ph * 0.30);

  vec3 p = pos;

  // ---- Dedicated natural Coconut Palm physics ----
  // Fronds are heavy arched ribs anchored at the crownshaft (never spin like tiny leaf cards!).
  if (uSpIsPalm > 0.5) {
    // Progressive gentle trunk curve from roots (0) to crown
    float tb = sin(t * wf * 0.42 + treePhase);
    float trAng = (uWindStrength * 0.24 + uWindGust * g0 * 0.46 + tb * 0.16 * uWindStrength) * uSpTrunk * rootLock * clamp(pos.y / 10.5, 0.0, 1.35);
    if (lvl > 0.5) {
      // f = 0 at crownshaft (locked!), 1 at drooping frond tip
      float fr = clamp(aMeta.y, 0.0, 1.0);
      float frBend = fr * fr; // progressive curved flex along the rib, base never separates
      float lag = sin(t * wf * 0.85 + ph * 1.9 - 0.85 + treePhase);
      float sway = (uWindStrength * 0.26 + uWindGust * g1 * 0.52 + lag * (0.28 + 0.22 * g1) * (uWindStrength + 0.08)) * uSpBranch * frBend;
      float side = cos(t * wf * 0.68 + ph * 2.3 + treePhase) * (0.10 + 0.08 * g1) * uWindStrength * uSpBranch * frBend;
      // Gentle tip shimmer only at the far feathery end (no wild axial spinning!)
      float shimmer = sin(t * uWindLeafFreq * 0.55 + ph * 7.3 + fr * 6.0) * (uWindStrength * 0.35 + uWindGust * 0.35 * g2) * uSpLeaf * fr * fr;
      p = wRotPivot(p, aPivot2, windAxis, sway + shimmer);
      p = wRotPivot(p, aPivot2, sideAxis, side);
      // Apply the exact crown-level trunk bend so fronds stay locked to the top of the curved trunk
      float crownAng = (uWindStrength * 0.24 + uWindGust * g0 * 0.46 + tb * 0.16 * uWindStrength) * uSpTrunk * clamp(aPivot2.y / 10.5, 0.0, 1.35);
      p = wRotPivot(p, vec3(0.0, 0.0, 0.0), windAxis, crownAng);
      return p;
    }
    return wRotPivot(p, vec3(0.0, 0.0, 0.0), windAxis, trAng);
  }

  // Level 4: fast leaf flutter & twist around outer twig tip (strongest at canopy edge)
  if (lvl > 3.5) {
    float edge = clamp(lph, 0.25, 1.0);
    float lf = uWindLeafFreq;
    float f1 = sin(t * lf + ph * 11.7 + lph * 17.3);
    float f2 = cos(t * lf * 1.43 + ph * 7.1 + pos.x * 3.1 + pos.z * 2.7);
    float mag = (uWindStrength * 0.55 + uWindGust * (0.35 + 0.65 * g2)) * uSpLeaf * edge;
    p = wRotPivot(p, aPivot2, windAxis, (f1 * 0.65 + g2 * 0.35) * mag);
    p = wRotPivot(p, aPivot2, sideAxis, f2 * mag * 0.58);
    // Tiny axial flutter twist
    p = wRotPivot(p, aPivot2, vec3(0.0, 1.0, 0.0), f1 * f2 * mag * 0.32);
  }

  // Level 3: quick springy twig bounce around small-branch pivot
  if (lvl > 2.5) {
    float tw1 = sin(t * wf * 2.9 + ph * 9.3 + treePhase);
    float tw2 = cos(t * wf * 2.1 + ph * 5.7);
    float tAng = (uWindStrength * 0.25 + uWindGust * g2 * 0.72 + tw1 * (0.34 + 0.38 * g2) * uWindStrength) * uSpTwig * flex;
    p = wRotPivot(p, aPivot2, windAxis, tAng * uSpDamp);
    p = wRotPivot(p, aPivot2, sideAxis, tw2 * uWindStrength * 0.18 * uSpTwig * flex);
  }

  // Level 2: small branch bends from its OWN join pivot (aPivot2) with ZERO angle at its collar
  // (aMeta.y ramps smoothly 0 -> 1 along each tube so joints stay welded in every wind level!).
  if (lvl > 1.5 && lvl < 2.5) {
    float sb1 = sin(t * wf * 1.45 + ph * 6.4 - 0.5 + treePhase);
    float sb2 = sin(t * wf * 0.92 + ph * 4.1);
    float bendK = smoothstep(0.0, 0.35, flex) * flex;
    float sAng = (uWindStrength * 0.28 + uWindGust * g1 * 0.62 + sb1 * (0.26 + 0.22 * g1) * (uWindStrength + 0.1)) * uSpBranch * bendK;
    p = wRotPivot(p, aPivot2, windAxis, sAng * uSpDamp);
    p = wRotPivot(p, aPivot2, sideAxis, sb2 * uWindStrength * 0.14 * uSpBranch * bendK);
  }

  // Level 3+: twigs & leaves also bend smoothly with parent small-branch wave around aPivot2
  if (lvl > 2.5) {
    float twBend = smoothstep(0.0, 0.30, flex);
    float sb1 = sin(t * wf * 1.45 + ph * 6.4 - 0.5 + treePhase);
    float sb2 = sin(t * wf * 0.92 + ph * 4.1);
    float sAng = (uWindStrength * 0.28 + uWindGust * g1 * 0.62 + sb1 * (0.26 + 0.22 * g1) * (uWindStrength + 0.1)) * uSpBranch * 0.85 * twBend;
    p = wRotPivot(p, aPivot2, windAxis, sAng * uSpDamp);
    p = wRotPivot(p, aPivot2, sideAxis, sb2 * uWindStrength * 0.14 * uSpBranch * 0.85 * twBend);
  }

  // Level 1+: main branch (and ALL children welded to it) rotates around aPivot1.
  // On level 1 itself, flex ramps smoothly from 0 at the trunk collar so the joint never separates.
  if (lvl > 0.5) {
    float mbW = lvl < 1.5 ? smoothstep(0.0, 0.42, flex) : 1.0;
    float mb1 = sin(t * wf * 0.85 + ph * 3.8 + treePhase);
    float mAng = (uWindStrength * 0.26 + uWindGust * g0 * 0.48 + mb1 * (0.20 + 0.16 * g0) * uWindStrength) * uSpBranch * 0.68 * mbW;
    p = wRotPivot(p, aPivot1, windAxis, mAng * uSpDamp);
  }

  // Level 0+: trunk slow slight bend from base (0,0,0), roots pinned
  float tb1 = sin(t * wf * 0.42 + treePhase);
  float trunkBend = (uWindStrength * 0.24 + uWindGust * g0 * 0.56 + tb1 * 0.14 * uWindStrength) * uSpTrunk * rootLock * clamp(pos.y / 8.5, 0.0, 1.35);
  p = wRotPivot(p, vec3(0.0, 0.0, 0.0), windAxis, trunkBend);

  return p;
}
`;

export function patchTreeMaterial(THREE, mat, wind, speciesKey = "neem", options = {}) {
  const sp = SPECIES_WIND[speciesKey] || SPECIES_WIND.neem;
  const isLeaf = !!options.isLeaf;
  const key = `wada-tree-${speciesKey}-${isLeaf ? "leaf" : "bark"}-${options.depth ? "d" : "c"}`;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind.uniforms, {
      uSpTrunk: { value: sp.trunkFlex },
      uSpBranch: { value: sp.branchFlex },
      uSpTwig: { value: sp.twigFlex },
      uSpLeaf: { value: sp.leafFlutter },
      uSpDamp: { value: sp.damp },
      uSpIsPalm: { value: sp.isPalm || 0.0 },
    });

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${WIND_VERT_COMMON}\nvarying float vTreeAO;\nvarying vec3 vTreeWorldPos;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 _wOrg = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
  vec3 _wOrg = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
  float _tPh = _wOrg.x * 0.31 + _wOrg.z * 0.23;
  transformed = applyTreeWind(transformed, _wOrg, _tPh);
#ifdef USE_INSTANCING
  vTreeWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vTreeWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif
  vTreeAO = aMeta.y;`,
      );

    if (isLeaf && !options.depth) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying float vTreeAO;
varying vec3 vTreeWorldPos;`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
// Front vs back leaf shade variation (underside cooler & slightly lighter)
if (!gl_FrontFacing) {
  diffuseColor.rgb *= vec3(0.86, 0.96, 0.80);
}`,
        )
        .replace(
          "#include <dithering_fragment>",
          `// Backlit subsurface glow when looking toward the sun through the canopy
vec3 _viewDir = normalize(cameraPosition - vTreeWorldPos);
float _backlit = pow(clamp(dot(_viewDir, -normalize(uSunDir)), 0.0, 1.0), 2.4);
float _rim = 0.35 + 0.65 * clamp(vTreeAO, 0.0, 1.0);
gl_FragColor.rgb += uSunColor * vec3(0.62, 0.82, 0.22) * _backlit * _rim * 0.42;
#include <dithering_fragment>`,
        );
    }
  };
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
  return mat;
}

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
  mango:    { trunkFlex: 0.030, branchFlex: 0.095, twigFlex: 0.19, leafFlutter: 0.24, damp: 0.95 },
  tamarind: { trunkFlex: 0.024, branchFlex: 0.085, twigFlex: 0.20, leafFlutter: 0.20, damp: 0.9 },
  palash:   { trunkFlex: 0.040, branchFlex: 0.125, twigFlex: 0.22, leafFlutter: 0.30, damp: 1.0 },
  amaltas:  { trunkFlex: 0.042, branchFlex: 0.130, twigFlex: 0.26, leafFlutter: 0.34, damp: 1.05 },
  ashoka:   { trunkFlex: 0.055, branchFlex: 0.110, twigFlex: 0.20, leafFlutter: 0.36, damp: 1.0 },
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

// ---- v2 elastic wind: every part of the tree is a damped spring ----
// Each level (trunk, limb, small branch, twig) has its own natural frequency and damping.
// Gusts are pushes that travel downwind across the map; a spring's exact step response
// gives the bend, the overshoot when the gust lets go, and the ring-down back to rest.
const float W_TAU = 6.2831853;
float wHash1(float n) { return fract(sin(n * 127.1 + 19.19) * 43758.5453); }
float wStep(float t, float w, float z) {
  if (t <= 0.0) return 0.0;
  float q = sqrt(1.0 - z * z);
  float wd = w * q;
  return 1.0 - exp(-z * w * t) * (cos(wd * t) + (z / q) * sin(wd * t));
}
// Gust train seen by a spring at world position proj (metres along the wind).
float wGustResp(float t, float proj, float phase, float w, float z) {
  float P = 7.0 / max(uWindFreq, 0.3);
  float D = P * 0.42;
  float tt = t - proj * 0.05 + phase * 0.3;
  float k = floor(tt / P);
  float tau = tt - k * P;
  float r = 0.0;
  for (int i = 0; i < 2; i++) {
    float kk = k - float(i);
    float a = 0.45 + 1.0 * wHash1(kk * 3.17 + floor(proj * 0.004) * 7.3);
    float tp = tau + float(i) * P;
    r += a * (wStep(tp, w, z) - wStep(tp - D, w, z));
  }
  return r;
}
// Steady turbulence passed through the same spring (amplitude gain + phase lag).
float wTurb(float t, float f, float ph, float w, float z) {
  float om = W_TAU * f;
  float rr = om / w;
  float a = 1.0 - rr * rr, b = 2.0 * z * rr;
  float gain = inversesqrt(a * a + b * b);
  return min(gain, 3.0) * sin(om * t + ph - atan(b, a));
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
  float S = uWindStrength;
  float G = uWindGust;
  float dmp = uSpDamp;

  // Spring constants per level (rad/s, damping ratio). Heavy trunk: slow and soft.
  // Thin twigs: quick and springy. Damping is low, so parts overshoot and bounce back.
  float wT = W_TAU * 0.34, zT = 0.20 * dmp;
  float wB = W_TAU * 0.72, zB = 0.15 * dmp;
  float wS = W_TAU * 1.15, zS = 0.13 * dmp;
  float wW = W_TAU * 1.9,  zW = 0.11 * dmp;

  // Trunk response (shared by the whole tree so the crown stays welded to the trunk)
  float gT = wGustResp(t, proj, treePhase, wT, zT);
  float trT = wTurb(t, 0.21 * uWindFreq, treePhase, wT, zT);
  float trunkA = (S * 0.30 + G * gT * 0.50 + S * trT * 0.10) * uSpTrunk;
  float trunkSide = S * wTurb(t, 0.17 * uWindFreq, treePhase * 1.7 + 2.0, wT, zT) * 0.08 * uSpTrunk;

  vec3 p = pos;

  // ---- Coconut palm: long heavy fronds whip and settle, crownshaft locked ----
  if (uSpIsPalm > 0.5) {
    float crownK = clamp(pos.y / 10.5, 0.0, 1.35);
    if (lvl > 0.5) {
      float fr = clamp(aMeta.y, 0.0, 1.0);
      float frBend = fr * fr;
      float wF = W_TAU * 0.62, zF = 0.16 * dmp;
      float gF = wGustResp(t, proj, treePhase + ph * 0.2, wF, zF);
      float tF = wTurb(t, 0.55 * uWindFreq, ph * 1.9 + treePhase, wF, zF);
      float sway = (S * 0.26 + G * gF * 0.55 + (S + 0.08) * tF * 0.22) * uSpBranch * frBend;
      float side = (S + 0.05) * wTurb(t, 0.43 * uWindFreq, ph * 2.3 + treePhase, wF, zF) * 0.12 * uSpBranch * frBend;
      float shimmer = sin(t * uWindLeafFreq * 0.55 + ph * 7.3 + fr * 6.0) * (S * 0.35 + G * 0.3 * gF) * uSpLeaf * fr * fr;
      p = wRotPivot(p, aPivot2, windAxis, sway + shimmer);
      p = wRotPivot(p, aPivot2, sideAxis, side);
      float cK = clamp(aPivot2.y / 10.5, 0.0, 1.35);
      p = wRotPivot(p, vec3(0.0), sideAxis, trunkSide * cK);
      return wRotPivot(p, vec3(0.0), windAxis, trunkA * cK * 0.8);
    }
    p = wRotPivot(p, vec3(0.0), sideAxis, trunkSide * rootLock * crownK);
    return wRotPivot(p, vec3(0.0), windAxis, trunkA * 0.8 * rootLock * crownK);
  }

  // Limb (main branch) spring — each limb has its own phase, so the crown ripples
  float gB = wGustResp(t, proj, treePhase + ph * 0.12, wB, zB);
  float tB = wTurb(t, 0.45 * uWindFreq, ph * 3.8 + treePhase, wB, zB);
  // Small branch & twig springs ride on top of the limb
  float gS = wGustResp(t, proj, treePhase + ph * 0.22, wS, zS);
  float tS = wTurb(t, 0.8 * uWindFreq, ph * 6.4 + treePhase, wS, zS);
  float tS2 = wTurb(t, 0.62 * uWindFreq, ph * 4.1 + 1.3, wS, zS);

  // Level 4: leaf flutter & twist around its twig (strongest at the crown edge and in gusts)
  if (lvl > 3.5) {
    float edge = clamp(lph, 0.25, 1.0);
    float lf = uWindLeafFreq;
    float f1 = sin(t * lf + ph * 11.7 + lph * 17.3);
    float f2 = cos(t * lf * 1.43 + ph * 7.1 + pos.x * 3.1 + pos.z * 2.7);
    float gW = wGustResp(t, proj, treePhase + ph * 0.3, wW, zW);
    float mag = (S * 0.5 + G * (0.25 + 0.55 * gW)) * uSpLeaf * edge;
    p = wRotPivot(p, aPivot2, windAxis, (f1 * 0.6 + gW * 0.4) * mag);
    p = wRotPivot(p, aPivot2, sideAxis, f2 * mag * 0.55);
    p = wRotPivot(p, aPivot2, vec3(0.0, 1.0, 0.0), f1 * f2 * mag * 0.3);
  }

  // Level 3: twig spring (fast, bouncy)
  if (lvl > 2.5) {
    float gW = wGustResp(t, proj, treePhase + ph * 0.3, wW, zW);
    float tW = wTurb(t, 1.3 * uWindFreq, ph * 9.3 + treePhase, wW, zW);
    float tAng = (S * 0.22 + G * gW * 0.62 + S * tW * 0.30) * uSpTwig * flex;
    p = wRotPivot(p, aPivot2, windAxis, tAng);
    p = wRotPivot(p, aPivot2, sideAxis, S * wTurb(t, 1.05 * uWindFreq, ph * 5.7, wW, zW) * 0.16 * uSpTwig * flex);
  }

  // Level 2+: small branch bends as a curve from its own collar (angle grows along the branch,
  // so it arcs like a flexible rod instead of turning stiffly at the joint)
  if (lvl > 1.5) {
    float k = lvl < 2.5 ? smoothstep(0.0, 0.35, flex) * flex : 0.85 * smoothstep(0.0, 0.30, flex);
    float sAng = (S * 0.26 + G * gS * 0.58 + (S + 0.1) * tS * 0.22) * uSpBranch * k;
    p = wRotPivot(p, aPivot2, windAxis, sAng);
    p = wRotPivot(p, aPivot2, sideAxis, S * tS2 * 0.13 * uSpBranch * k);
  }

  // Level 1+: limb spring around its trunk joint, children welded to it
  if (lvl > 0.5) {
    float mbW = lvl < 1.5 ? smoothstep(0.0, 0.42, flex) : 1.0;
    float mAng = (S * 0.24 + G * gB * 0.46 + S * tB * 0.18) * uSpBranch * 0.68 * mbW;
    p = wRotPivot(p, aPivot1, windAxis, mAng);
    p = wRotPivot(p, aPivot1, sideAxis, S * wTurb(t, 0.37 * uWindFreq, ph * 2.9, wB, zB) * 0.07 * uSpBranch * mbW);
  }

  // Level 0+: trunk bends as a soft curve from the roots
  float hk = rootLock * clamp(pos.y / 8.5, 0.0, 1.35);
  p = wRotPivot(p, vec3(0.0), sideAxis, trunkSide * hk);
  p = wRotPivot(p, vec3(0.0), windAxis, trunkA * hk);
  return p;
}
`;

// v2 light for trees: sky/ground bounce fill (so shaded sides of a crown are green, not black),
// sunlight passing through leaves from behind (translucency), and a soft glow when looking
// toward the sun through the crown. All of it fades out at night.
export const TREE_LIGHT_GLSL = /* glsl */ `
vec3 treeExtraLight(vec3 albedo, vec3 nView, vec3 wPos, float ao, float isLeaf) {
  vec3 L = normalize(uSunDir);
  float day = smoothstep(-0.06, 0.28, L.y);
  vec3 nW = normalize(inverseTransformDirection(nView, viewMatrix));
  float up = nW.y * 0.5 + 0.5;
  vec3 sky = mix(vec3(0.20, 0.17, 0.11), vec3(0.34, 0.40, 0.46), up);
  float occ = mix(0.55, 1.0, clamp(ao, 0.0, 1.0));
  vec3 fill = albedo * sky * occ * (0.06 + 0.5 * day) * mix(0.6, 1.0, isLeaf);
  if (isLeaf < 0.5) return fill;
  vec3 Lv = normalize((viewMatrix * vec4(L, 0.0)).xyz);
  float through = clamp(-dot(nView, Lv), 0.0, 1.0);
  vec3 V = normalize(cameraPosition - wPos);
  float toward = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0);
  vec3 trans = uSunColor * albedo * vec3(1.05, 1.3, 0.55) * (through * 0.4 + toward * 0.6) * occ * day;
  return fill + trans;
}
`;

export function patchTreeMaterial(THREE, mat, wind, speciesKey = "neem", options = {}) {
  const sp = SPECIES_WIND[speciesKey] || SPECIES_WIND.neem;
  const isLeaf = !!options.isLeaf;
  // One shader per leaf/bark/depth variant, shared by all species: the species values are uniforms,
  // so a per-species key only made the GPU compile the same program 20 times.
  const key = `wada-tree2-${isLeaf ? "leaf" : "bark"}-${options.depth ? "d" : "c"}`;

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

    if (!options.depth) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform vec3 uSunDir;
uniform vec3 uSunColor;
varying float vTreeAO;
varying vec3 vTreeWorldPos;
${TREE_LIGHT_GLSL}`,
        )
        .replace(
          "#include <color_fragment>",
          isLeaf
            ? `#include <color_fragment>
// Leaf undersides are paler and cooler than the waxy tops
if (!gl_FrontFacing) diffuseColor.rgb *= vec3(0.90, 0.98, 0.82);`
            : "#include <color_fragment>",
        )
        .replace(
          "#include <dithering_fragment>",
          `gl_FragColor.rgb += treeExtraLight(diffuseColor.rgb, normal, vTreeWorldPos, vTreeAO, ${isLeaf ? "1.0" : "0.0"});
#include <dithering_fragment>`,
        );
    }
  };
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
  return mat;
}

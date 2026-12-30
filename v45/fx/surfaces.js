// Layer 2, PBR textures. Everything is generated here (no downloaded assets).
// Each existing material keeps its own shader patch; this wraps it and adds world-space
// triplanar albedo, normal and roughness detail plus dust, stains and monsoon weathering.
export default function (ctx) {
  const { scene, renderer, DataTexture } = ctx;
  const quality = pickQuality();
  const LOW = quality === "low";
  const SIZE = quality === "high" ? 512 : 256;

  function pickQuality() {
    let q = new URLSearchParams(location.search).get("q");
    try { q = q || localStorage.getItem("wadaQuality"); } catch {}
    if (["low", "medium", "high"].includes(q)) return q;
    let gpu = "";
    try {
      const gl = renderer.getContext(), e = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    } catch {}
    if (matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4) return "low";
    return /nvidia|geforce|rtx|radeon rx|apple m\d/i.test(gpu) ? "high" : "medium";
  }

  // ---------------- tileable textures: R albedo, G/B normal slope, A roughness ----------------
  const hash = (x, y, s) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const wrap = (a, n) => ((a % n) + n) % n;
  // periodic value noise; u,v in 0..1, fx,fy integer cell counts
  function vn(u, v, fx, fy, s) {
    const x = u * fx, y = v * fy, i = Math.floor(x), j = Math.floor(y);
    let a = x - i, b = y - j;
    a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const i0 = wrap(i, fx), i1 = wrap(i + 1, fx), j0 = wrap(j, fy), j1 = wrap(j + 1, fy);
    const p = hash(i0, j0, s), q = hash(i1, j0, s), r = hash(i0, j1, s), t = hash(i1, j1, s);
    return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
  }
  const fbm = (u, v, f, s, oct = 4) => {
    let sum = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < oct; o++, f *= 2, amp *= 0.55) { sum += amp * vn(u, v, f, f, s + o * 17); tot += amp; }
    return sum / tot;
  };
  // periodic cellular noise: distance to nearest point, gap to the second, cell id
  const cell = { d: 0, edge: 0, id: 0 };
  function voro(u, v, n, s) {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
    let a = 9, b = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = wrap(i + dx, n), cy = wrap(j + dy, n);
      const px = i + dx + hash(cx, cy, s), py = j + dy + hash(cx, cy, s + 1);
      const d = Math.hypot(px - x, py - y);
      if (d < a) { b = a; a = d; id = hash(cx, cy, s + 2); } else if (d < b) b = d;
    }
    cell.d = a; cell.edge = b - a; cell.id = id;
    return cell;
  }
  const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // each recipe returns [albedo 0..1 (0.5 = unchanged), height, roughness 0..1 (0.5 = unchanged)]
  const recipes = {
    plaster(u, v) {
      const big = fbm(u, v, 4, 1), fine = fbm(u, v, 48, 2, 3);
      const wu = u + (vn(u, v, 24, 24, 3) - 0.5) * 0.03, c = voro(wu, v + (vn(u, v, 20, 20, 4) - 0.5) * 0.03, 5, 5);
      const crack = (1 - smooth(0, 0.035, c.edge)) * smooth(0.55, 0.75, vn(u, v, 6, 6, 8));
      const patch = smooth(0.62, 0.68, fbm(u, v, 3, 9));
      return [0.5 + (big - 0.5) * 0.55 + (fine - 0.5) * 0.1 - crack * 0.18 + patch * 0.06,
        big * 0.5 + fine * 0.1 - crack * 0.4 - patch * 0.25, 0.5 + (fine - 0.5) * 0.3 + patch * 0.15];
    },
    stone(u, v) {
      const big = fbm(u, v, 5, 11), fine = fbm(u, v, 40, 12, 3), c = voro(u, v, 30, 13);
      const pit = c.id > 0.72 ? 1 - smooth(0.12, 0.35, c.d) : 0;
      return [0.5 + (big - 0.5) * 0.7 + (fine - 0.5) * 0.2 - pit * 0.08, big * 0.7 + fine * 0.2 - pit * 0.25,
        0.5 + (big - 0.5) * 0.5 + pit * 0.3];
    },
    wood(u, v) {
      const warp = vn(u, v, 6, 3, 21) * 0.06;
      const g = vn(u + warp, v, 64, 3, 22), g2 = vn(u + warp, v, 160, 8, 23), big = fbm(u, v, 4, 24);
      return [0.5 + (g - 0.5) * 0.55 + (g2 - 0.5) * 0.3 + (big - 0.5) * 0.3, g * 0.5 + g2 * 0.3, 0.5 - (g - 0.5) * 0.4];
    },
    asphalt(u, v) {
      const c = voro(u, v, 96, 31), big = fbm(u, v, 4, 32);
      const stone = 1 - smooth(0.25, 0.6, c.d);
      const k = voro(u + (vn(u, v, 16, 16, 33) - 0.5) * 0.08, v + (vn(u, v, 16, 16, 34) - 0.5) * 0.08, 4, 35);
      const crack = (1 - smooth(0, 0.03, k.edge)) * smooth(0.5, 0.7, vn(u, v, 5, 5, 36));
      const patch = smooth(0.64, 0.66, fbm(u, v, 3, 37));
      return [0.5 + stone * (c.id - 0.45) * 0.25 + (big - 0.5) * 0.4 - crack * 0.3 - patch * 0.12,
        stone * (0.3 + c.id * 0.4) - crack * 0.8, 0.5 + (big - 0.5) * 0.6 - patch * 0.2];
    },
    paving(u, v) { // irregular flagstones, 6 rows x 4 columns over 2.4 m
      const wu = u + (vn(u, v, 14, 14, 41) - 0.5) * 0.012, wv = v + (vn(u, v, 14, 14, 42) - 0.5) * 0.012;
      const row = Math.floor(wrap(wv, 1) * 6), x = wrap(wu, 1) * 4 + hash(row, 0, 43);
      const col = wrap(Math.floor(x), 4), fx = x - Math.floor(x), fy = wrap(wv * 6, 1);
      const e = Math.min(Math.min(fx, 1 - fx) * 0.6, Math.min(fy, 1 - fy) * 0.4);
      const joint = 1 - smooth(0.006, 0.02, e), id = hash(col, row, 44), fine = fbm(u, v, 32, 45, 3);
      return [0.5 + (id - 0.5) * 0.25 + (fine - 0.5) * 0.15 - joint * 0.2,
        smooth(0.0, 0.07, e) * (0.8 + id * 0.3) + fine * 0.25, 0.5 + joint * 0.35 + (id - 0.5) * 0.3 - (1 - joint) * 0.06];
    },
    mud(u, v) {
      const big = fbm(u, v, 4, 51), lump = fbm(u, v, 16, 52), c = voro(u, v, 28, 53);
      const peb = c.id > 0.88 ? 1 - smooth(0.2, 0.42, c.d) : 0;
      return [0.5 + (big - 0.5) * 0.8 + (lump - 0.5) * 0.25 + peb * (c.id - 0.93) * 0.8, big * 0.4 + lump * 0.5 + peb * 0.25,
        0.5 + (big - 0.5) * 1.2 + peb * 0.15];
    },
    fabric(u, v) {
      const a = Math.sin(u * Math.PI * 2 * 32), b = Math.sin(v * Math.PI * 2 * 32), w = a * b > 0 ? Math.abs(a) : Math.abs(b);
      const n = fbm(u, v, 6, 61);
      return [0.5 + (w - 0.6) * 0.18 + (n - 0.5) * 0.5, w * 0.35 + n * 0.3, 0.55 + (n - 0.5) * 0.3];
    },
    rust(u, v) { // A is also the rust mask (high = rusty)
      const big = fbm(u, v, 5, 71, 5), fine = fbm(u, v, 48, 72, 3), r = smooth(0.5, 0.68, big * 0.8 + fine * 0.2);
      return [0.5 + (fine - 0.5) * 0.5 - r * 0.06, fine * r * 0.6 + big * 0.1, 0.35 + r * 0.6];
    },
    bark(u, v) {
      const warp = (vn(u, v, 6, 6, 81) - 0.5) * 0.12, c = vn(u + warp, v, 18, 3, 82), fine = fbm(u, v, 32, 83, 3);
      const ridge = 1 - Math.abs(c * 2 - 1);
      return [0.5 + (ridge - 0.5) * 0.7 + (fine - 0.5) * 0.4, ridge + fine * 0.3, 0.6];
    },
  };

  const noiseData = () => {
    const n = 256, d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, u = x / n, v = y / n;
      for (let c = 0; c < 4; c++) d[i + c] = 255 * sat((fbm(u, v, 5, 101 + c * 40, 5) - 0.5) * 1.7 + 0.5);
    }
    return { d, n };
  };

  function recipeData(name) {
    const n = SIZE, f = recipes[name], alb = new Float32Array(n * n), h = new Float32Array(n * n), r = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, o = f(x / n, y / n);
      alb[i] = o[0]; h[i] = o[1]; r[i] = o[2];
    }
    const d = new Uint8Array(n * n * 4), k = n / 36;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
      const dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
      d[i * 4] = 255 * sat(alb[i]);
      d[i * 4 + 1] = 255 * sat(0.5 - dx * k * 0.5);
      d[i * 4 + 2] = 255 * sat(0.5 - dy * k * 0.5);
      d[i * 4 + 3] = 255 * sat(r[i]);
    }
    return { d, n };
  }

  const textures = new Map();
  let built = 0;
  function texture(name) {
    let t = textures.get(name);
    if (t) return t;
    const { d, n } = name === "noise" ? noiseData() : recipeData(name);
    t = new DataTexture(d, n, n);
    t.wrapS = t.wrapT = 1000; t.magFilter = 1006; t.minFilter = 1008; t.generateMipmaps = true;
    t.anisotropy = LOW ? 1 : Math.min(8, renderer.capabilities?.getMaxAnisotropy?.() || 4); t.needsUpdate = true;
    textures.set(name, t);
    built++;
    return t;
  }

  // ---------------- shader pieces ----------------
  const f = (x) => x.toFixed(4);
  const HEAD = `
varying vec3 vSfW; varying vec3 vSfP;
uniform sampler2D sfNoise, sfMapA, sfMapB;
vec3 sfPert = vec3(0.0);
// triplanar fetch: returns (albedo, roughness) - 0.5 and adds the normal slope to sfPert
vec2 sfTri(sampler2D t, vec3 p, vec3 w, float k) {
#ifdef SF_LOW
  vec2 uv = w.y > 0.5 ? p.xz : (w.x > 0.5 ? p.zy : p.xy);
  return texture2D(t, uv * k).ra - 0.5;
#else
  vec4 a = texture2D(t, p.zy * k), b = texture2D(t, p.xz * k), c = texture2D(t, p.xy * k);
  sfPert += w.x * vec3(0.0, a.b - 0.5, a.g - 0.5) + w.y * vec3(b.g - 0.5, 0.0, b.b - 0.5) + w.z * vec3(c.g - 0.5, c.b - 0.5, 0.0);
  return a.ra * w.x + b.ra * w.y + c.ra * w.z - 0.5;
#endif
}
#ifndef SF_LOW
vec3 sfBump(vec3 pos, vec3 n, float h) {
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}
#endif`;

  // shared preamble inside main(): geometry normal, blend weights, macro noise
  const SETUP = `
float sfRough = 0.0, sfMetal = 1.0, sfH = 0.0, sfNS = 0.0;
vec3 sfGN = normalize(cross(dFdx(vSfP), dFdy(vSfP)));
vec3 sfW = pow(abs(sfGN), vec3(4.0)); sfW /= (sfW.x + sfW.y + sfW.z);
#ifdef SF_LOW
sfW = step(max(sfW.yzx, sfW.zxy), sfW);
#endif
float sfUp = smoothstep(0.55, 0.9, abs(sfGN.y)), sfSide = 1.0 - sfUp;
vec2 sfXZ = abs(sfGN.x) > abs(sfGN.z) ? vec2(vSfW.z, vSfW.y) : vec2(vSfW.x, vSfW.y);
vec4 sfM = texture2D(sfNoise, (sfUp > 0.5 ? vSfW.xz : sfXZ) / 23.7);      // macro variation, breaks tiling
sfM = mix(sfM, texture2D(sfNoise, (sfUp > 0.5 ? vSfW.zx : sfXZ.yx) / 71.3 + 0.19), 0.5);
sfM = clamp((sfM - 0.5) * 1.35 + 0.5, 0.0, 1.0);
vec4 sfS = texture2D(sfNoise, (sfUp > 0.5 ? vSfW.zx : sfXZ) / 6.3 + 0.37);
vec3 sfQ = vSfP + (sfS.rgb - 0.5) * 0.35;`;

  // overall strength of the detail (albedo contrast, normal, roughness variation)
  const ALB = 0.4, NRM = 0.3, ROU = 0.5;

  // one textured layer: metres per repeat, albedo / normal / roughness strength
  const layer = (map, metres, alb, nrm, rough, p = "sfQ", mask = "1.0") => `
{ vec3 keep = sfPert; sfPert = vec3(0.0);
  vec2 t = sfTri(${map}, ${p}, sfW, ${f(1 / metres)});
  diffuseColor.rgb *= 1.0 + t.x * ${f(alb * 2 * ALB)} * (0.5 + sfM.b) * (${mask});
  sfRough += t.y * ${f(rough * ROU)} * (${mask});
  sfPert = keep + sfPert * ${f(nrm * 2 * NRM)} * (${mask}); }`;

  // dust, stains, rain streaks and rising damp
  const weather = (dust, stain, streak, damp) => `
diffuseColor.rgb *= 1.0 + (sfM.r - 0.5) * 0.16;
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.59, 0.48), smoothstep(0.56, 0.82, sfS.g * 0.6 + sfM.g * 0.4) * ${f(stain * 0.45)});
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.155, 0.10), sfUp * smoothstep(0.42, 0.75, sfS.b) * ${f(dust * 0.6)});
{ float run = texture2D(sfNoise, vec2(sfXZ.x / 5.1, sfXZ.y / 71.0)).a;
  diffuseColor.rgb *= 1.0 - smoothstep(0.54, 0.8, run) * sfSide * ${f(streak * 0.55)} * (0.5 + sfS.a); }
{ float wet = (1.0 - smoothstep(0.15, 0.7 + sfS.r * 1.6, vSfW.y)) * sfSide * ${f(damp)};
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.76, 0.64), wet);
  sfRough -= wet * 0.1; }`;

  // ---------------- what each material gets ----------------
  function bodyFor(kind, info) {
    switch (kind) {
      case "facade": return { a: "plaster", b: "plaster", code: `
float sfWall = (1.0 - win) * (1.0 - shut) * (1.0 - awn);
${layer("sfMapA", 3.1, 0.5, 0.6, 0.4, "sfQ", "sfWall")}
{ // old plaster: flaked patches show brick-red undercoat low on some walls
  float peel = smoothstep(0.66, 0.70, sfS.r * 0.65 + sfM.b * 0.35) * sfWall * (1.0 - smoothstep(2.0, 9.0, hgt)) * aa;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.11, 0.065) * (0.7 + sfS.g * 0.6), peel * 0.4);
  sfH -= peel * 0.002; }
{ float n1 = texture2D(sfNoise, vec2(along / 7.9, hgt / 3.3)).r;
  float n2 = texture2D(sfNoise, vec2(along / 41.7 + 0.43, hgt / 17.3)).g;
  float drip = texture2D(sfNoise, vec2(along / 2.9, hgt / 31.0)).b;      // tall thin runs
  float edge = (1.0 - smoothstep(0.2, 0.45 + drip * 1.3, hgt)) + 0.7 * smoothstep(2.9 - drip * drip * 1.2, 2.9, hgt);
  float rk = shut * clamp(edge, 0.0, 1.0) * smoothstep(0.45, 0.78, n2 * 0.55 + n1 * 0.45);
  diffuseColor.rgb *= 1.0 + (n1 - 0.5) * 0.14 * shut;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.085, 0.04), rk * 0.5);
  sfRough += shut * mix(-0.14, 0.03, rk);
  sfH += shut * sin(hgt * 56.55) * 0.0022 * clamp(1.5 - fwidth(hgt) * 24.0, 0.0, 1.0); }
sfH += awn * sin(along * 13.8) * 0.004 * clamp(1.5 - fwidth(along) * 6.0, 0.0, 1.0);
sfH += (frame * 0.006 + sill * 0.015);
${weather(0.45, 0.8 /* stains */, 0.34, 0.85)}
sfRough *= 1.0 - win; sfPert *= 1.0 - win;
diffuseColor.rgb = mix(diffuseColor.rgb, wallCol, win * 0.85);` };
      case "masonry": {
        const brick = info.w < 0.5, clay = brick && info.h > 0.12;
        const map = brick ? (clay ? "mud" : "stone") : "stone";
        return { a: map, b: "plaster", code: `
${layer("sfMapA", brick ? 0.85 : 1.7, brick ? 0.5 : 0.65, brick ? 0.8 : 1.3, 0.5, "sfQ")}
${layer("sfMapB", 4.3, 0.22, 0.25, 0.2)}
sfH = smoothstep(0.0, ${f(info.r * 2.5)}, min(fx, 1.0 - fx)) * smoothstep(0.0, ${f(info.o * 2.5)}, min(fy, 1.0 - fy)) * aa * ${brick ? "0.004" : "0.009"};
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.075, 0.022), smoothstep(0.58, 0.78, sfS.b) * joint * (1.0 - smoothstep(1.0, 6.0, vSfW.y)));
${weather(0.3, 0.55, clay ? 0.1 : 0.26, clay ? 0.0 : 0.75)}` };
      }
      case "wood": return { a: "wood", b: "plaster", code: `
${layer("sfMapA", 1.1, 0.75, 0.9, 0.5, "vSfP")}
${weather(0.3, 0.6, 0.2, 0.6)}` };
      case "iron": case "metal": return { a: "rust", b: "plaster", code: `
{ vec2 r = sfTri(sfMapA, sfQ, sfW, 0.37);
  float rk = smoothstep(0.15, 0.45, r.y) * smoothstep(0.45, 0.72, sfM.a * 0.5 + sfS.r * 0.5);
  diffuseColor.rgb *= 1.0 + r.x * 0.25;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.08, 0.035), rk * 0.55);
  sfRough += rk * 0.3; sfMetal = 1.0 - rk * 0.5; }
sfPert *= 0.2;
${weather(0.3, 0.3, 0.15, 0.3)}` };
      case "plaster": return { a: "plaster", b: "stone", code: `
${layer("sfMapA", 3.1, 0.55, 0.9, 0.5)}
${layer("sfMapB", 0.9, 0.16, 0.3, 0.15)}
${weather(0.45, 0.8, 0.3, 0.75)}` };
      case "paint": return { a: "plaster", b: "mud", code: `
{ float green = step(diffuseColor.r * 1.08, diffuseColor.g) * sfUp;
${layer("sfMapA", 2.6, 0.38, 0.6, 0.45, "sfQ", "1.0 - green")}
${layer("sfMapB", 2.2, 0.7, 0.8, 0.3, "sfQ", "green")} }
${weather(0.35, 0.6, 0.22, 0.45)}` };
      case "concrete": return { a: "asphalt", b: "plaster", code: `
${layer("sfMapA", 2.1, 0.22, 0.45, 0.35)}
${layer("sfMapB", 3.7, 0.45, 0.6, 0.45)}
${weather(0.55, 0.9, 0.32, 0.4)}` };
      case "asphalt": return { a: "asphalt", b: "mud", code: `
${layer("sfMapA", 2.7, 0.75, 0.9, 0.55)}
{ float soil = smoothstep(0.54, 0.76, sfS.r * 0.55 + sfM.a * 0.45);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.135, 0.088, 0.048), soil * 0.3);
  sfRough += soil * 0.06 - smoothstep(0.55, 0.75, sfM.g) * 0.1; }
${layer("sfMapB", 3.3, 0.22, 0.25, 0.1)}
diffuseColor.rgb *= 1.0 + (sfM.r - 0.5) * 0.2;` };
      case "paving": return { a: "paving", b: "mud", code: `
${layer("sfMapA", 2.4, 0.6, 0.9, 0.45, "sfQ")}
{ float soil = smoothstep(0.5, 0.74, sfS.r * 0.6 + sfM.a * 0.4);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.10, 0.055), soil * 0.3);
  sfRough -= smoothstep(0.56, 0.76, sfM.g) * 0.1; }
${layer("sfMapB", 3.3, 0.2, 0.25, 0.1)}
diffuseColor.rgb *= 1.0 + (sfM.r - 0.5) * 0.16;` };
      case "soil": return { a: "mud", b: "stone", code: `
${layer("sfMapA", 3.3, 0.75, 1.2, 0.6)}
${layer("sfMapB", 0.8, 0.22, 0.35, 0.15)}
{ float bare = smoothstep(0.52, 0.72, sfM.a * 0.6 + sfS.g * 0.4);
  float green = step(diffuseColor.r * 1.08, diffuseColor.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.095, 0.045), bare * mix(0.2, 0.5, green));
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.72, 0.9, 0.6), vec3(1.3, 1.2, 0.75), sfS.b), green * 0.8);
  sfRough -= smoothstep(0.6, 0.8, sfM.g) * (1.0 - green) * 0.12; }
diffuseColor.rgb *= 1.0 + (sfM.r - 0.5) * 0.25;` };
      case "bank": return { a: "mud", b: "stone", code: `
{ float mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
  float soil = smoothstep(0.45, 0.65, 1.0 - mn / max(mx, 0.001));
${layer("sfMapA", 2.9, 0.75, 1.3, 0.55, "sfQ", "soil")}
${layer("sfMapB", 1.7, 0.6, 1.2, 0.5, "sfQ", "1.0 - soil")} }
${weather(0.2, 0.7, 0.3, 0.0)}` };
      case "fabric": return { a: "fabric", b: "plaster", code: `
${layer("sfMapA", 0.9, 0.3, 0.12, 0.0, "vSfP")}
${layer("sfMapB", 2.2, 0.2, 0.0, 0.0)}
sfRough = max(sfRough, 0.0) + 0.12;
diffuseColor.rgb *= 1.0 - smoothstep(0.55, 0.8, sfS.g) * 0.12;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.155, 0.10), sfUp * sfS.b * 0.15);` };
      case "tree": return { a: "bark", b: "mud", code: `
{ float leaf = step(diffuseColor.r * 1.05, diffuseColor.g);
${layer("sfMapA", 0.9, 0.7, 1.4, 0.3, "vSfP", "1.0 - leaf")}
${layer("sfMapB", 0.75, 0.55, 0.9, 0.2, "vSfP", "leaf")}
  diffuseColor.rgb *= 1.0 + (sfS.a - 0.5) * 0.3; }` };
      // vehicles move, so these use object coordinates (vSfP) and no normal detail
      case "vehicle": return { a: "rust", b: "mud", code: `
{ vec2 r = sfTri(sfMapA, vSfP, sfW, 0.8);
  float low = 1.0 - smoothstep(0.25, 1.15, vSfW.y);
  float dirt = smoothstep(0.0, 0.4, r.y + low * 0.35 - 0.12);
  diffuseColor.rgb *= 1.0 + r.x * 0.06;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.125, 0.075), low * dirt * 0.65);
  sfRough += -0.22 + low * 0.35 + dirt * 0.08; }
sfPert = vec3(0.0);` };
    }
  }

  function patch(mat, kind, info) {
    const body = bodyFor(kind, info);
    if (!body) return;
    const uniforms = { sfNoise: { value: texture("noise") }, sfMapA: { value: texture(body.a) }, sfMapB: { value: texture(body.b) } };
    const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.call(mat);
    const key = `${prevKey}|sf-${kind}-${quality}`;
    const moving = kind === "vehicle";
    const wrapped = function (s, r) {
      prev.call(this, s, r);
      Object.assign(s.uniforms, uniforms);
      const def = LOW ? "\n#define SF_LOW" : "";
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vSfW; varying vec3 vSfP;")
        .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
{ vec4 sfV = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  sfV = instanceMatrix * sfV;
#endif
  vSfW = (modelMatrix * sfV).xyz;
  vSfP = ${moving ? "transformed * length(modelMatrix[0].xyz)" : "vSfW"}; }`);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>${def}${HEAD}`)
        .replace("#include <metalnessmap_fragment>", `${SETUP}${body.code}
roughnessFactor = clamp(roughnessFactor + sfRough, min(roughnessFactor, ${moving ? "0.3" : "0.6"}), 1.0);
sfPert *= min(1.0, 0.22 / max(length(sfPert), 0.0001));
#include <metalnessmap_fragment>
metalnessFactor *= sfMetal;`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
#ifndef SF_LOW
{ vec3 wn = inverseTransformDirection(normal, viewMatrix);
  normal = normalize((viewMatrix * vec4(normalize(wn + sfPert), 0.0)).xyz);
  normal = sfBump(-vViewPosition, normal, sfH); }
#endif`);
    };
    wrapped.sfDone = true;
    mat.onBeforeCompile = wrapped;
    mat.customProgramCacheKey = () => key;
    mat.needsUpdate = true;
  }

  // average linear vertex colour, to tell unnamed "plain" materials apart
  function luminance(geo) {
    const c = geo?.attributes.color;
    if (!c) return 0.3;
    let sum = 0, n = 0;
    for (let i = 0, step = Math.max(1, Math.floor(c.count / 200)); i < c.count; i += step, n++)
      sum += 0.21 * c.getX(i) + 0.72 * c.getY(i) + 0.07 * c.getZ(i);
    return n ? sum / n : 0.3;
  }

  function classify(mesh, mat) {
    const key = mat.customProgramCacheKey.call(mat).replace(/-flat$/, "");
    if (key === "facade") return ["facade"];
    if (key.startsWith("masonry-")) {
      const [, w, h] = key.split("-").map(Number), m = Math.min(w, h) * 0.045;
      return ["masonry", { w, h, r: m / w, o: m / h }];
    }
    if (key === "surface-wood") return ["wood"];
    if (key === "surface-iron") return ["iron"];
    if (key === "wash" || key === "lit") return ["plaster"];
    if (key === "cloth") return ["fabric"];
    if (key === "tree") return ["tree"];
    if (key === "riverbank") return ["bank"];
    if (key === "train") return ["vehicle"];
    if (key !== "plain" && key !== "plain-floodlit") return null;
    let name = "";
    for (let o = mesh; o; o = o.parent) name += " " + o.name;
    if (/Water|Cable|Mirror|Glass/i.test(name)) return null;
    const rough = mat.roughness, metal = mat.metalness;
    if (rough < 0.33) return null; // water and glass
    if (metal >= 0.5) return ["metal"];
    if (Math.abs(rough - 0.55) < 0.001) return ["vehicle"];
    if (Math.abs(rough - 0.8) < 0.001) return ["concrete"];
    const lum = luminance(mesh.geometry);
    if (lum < 0.03) return null; // dark slits and recesses
    if (/City_Roads/.test(name)) return [lum < 0.22 ? "asphalt" : "paving"];
    if (/City_Green| Ground(_| |$)/.test(name)) return ["soil"];
    if (/City_StreetDetails/.test(name)) return [rough < 0.6 ? "paint" : lum > 0.28 ? "fabric" : "plaster"];
    if (/City_Buildings/.test(name)) return ["concrete"];
    return ["paint"];
  }

  let next = 0, failed = false, done = false;
  function scan(t) {
    const before = built;
    let patched = 0, pending = false;
    scene.traverse((o) => {
      if (!o.isMesh || pending) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m?.isMeshStandardMaterial || m.onBeforeCompile.sfDone || m.map || m.transparent || m.customProgramCacheKey().includes("|sf-")) continue;
        const k = classify(o, m);
        if (!k) continue;
        patch(m, k[0], k[1]);
        patched++;
        if (built > before || patched >= 3) { pending = true; return; }
      }
    });
    if (!pending) done = true;
    next = pending ? t : t + 2;
  }

  return {
    frame(t, dt, ready) {
      if (failed || done || !ready || t < next) return;
      try { scan(t); } catch (e) { failed = true; console.error("surfaces:", e); }
    },
  };
}

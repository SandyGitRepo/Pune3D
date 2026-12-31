// River stage: flowing water, reflections, stone ghats, mud banks, reeds, floating leaves.
// Everything is generated here (no downloaded assets). Loaded by viewer.js, which passes in the three.js classes.
export function wadaRiver(C) {
  const { renderer, scene, camera, DataTexture, Geometry, Attribute, Mesh, Instanced, Standard, RenderTarget, Matrix4 } = C;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const quality = pickQuality();
  const G = 0.04; // ground level
  const U = {
    uT: { value: 0 }, uNight: { value: 0 }, uGlow: { value: 0 }, uData: { value: null }, uNorm: { value: null },
    uBox: { value: null }, uHor: { value: null }, uTop: { value: null }, uSunCol: { value: null },
    uSunDir: { value: C.sunDir }, uRefl: { value: null }, uTexMat: { value: new Matrix4() }, uPlanar: { value: 0 }, uWy: { value: 0 },
  };
  let water, wy, field, leaves, extras = [], rt, mirror, failed = false, lastTod = "", last = 0;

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

  function addButton() {
    const at = document.querySelector("#tod");
    if (!at || document.getElementById("wadaQuality")) return;
    if (!document.getElementById("wadaQualityCss")) {
      const css = document.createElement("style");
      css.id = "wadaQualityCss";
      css.textContent = `#wadaQuality{position:fixed;right:12px;top:64px;z-index:1;background:rgba(30,26,22,.82);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:5px 8px;font-size:12px;font-family:inherit}
@media (max-width:560px){#wadaQuality{top:calc(env(safe-area-inset-top,0px) + 188px);right:max(10px,env(safe-area-inset-right,0px));font-size:11px;padding:4px 6px}}
@media (max-height:500px) and (min-width:561px){#wadaQuality{left:max(10px,env(safe-area-inset-left,0px));right:auto;top:calc(env(safe-area-inset-top,0px) + 54px);font-size:11px;padding:4px 6px}}`;
      document.head.appendChild(css);
    }
    const s = document.createElement("select");
    s.id = "wadaQuality";
    s.title = "Graphics quality";
    s.setAttribute("aria-label", "Graphics quality");
    for (const q of ["low", "medium", "high"]) s.add(new Option("Quality: " + q[0].toUpperCase() + q.slice(1), q, false, q === quality));
    s.onchange = () => {
      try { localStorage.setItem("wadaQuality", s.value); } catch {}
      const u = new URL(location.href); u.searchParams.delete("q");
      if (u.href !== location.href) location.replace(u); else location.reload();
    };
    document.body.appendChild(s);
  }

  const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

  // ---- tiling ripple normal map, generated from integer-frequency waves ----
  function normalTexture() {
    const n = 256, h = new Float32Array(n * n), waves = [];
    for (let k = 0; k < 40; k++) {
      let fx = Math.round((hash(k, 1) - 0.5) * 22), fy = Math.round((hash(k, 2) - 0.5) * 22);
      if (!fx && !fy) fx = 3;
      waves.push([fx, fy, hash(k, 3) * 6.283, 1 / Math.pow(Math.hypot(fx, fy), 1.6)]);
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v = 0;
      for (const [fx, fy, p, a] of waves) v += a * Math.sin((6.283185 * (fx * x + fy * y)) / n + p);
      h[y * n + x] = v;
    }
    const d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, dx = h[y * n + ((x + 1) % n)] - h[i], dy = h[((y + 1) % n) * n + x] - h[i];
      d[i * 4] = Math.max(0, Math.min(255, 128 + dx * 900));
      d[i * 4 + 1] = Math.max(0, Math.min(255, 128 + dy * 900));
      d[i * 4 + 2] = Math.max(0, Math.min(255, 128 + h[i] * 110));
      d[i * 4 + 3] = 255;
    }
    const t = new DataTexture(d, n, n);
    t.wrapS = t.wrapT = 1000; t.magFilter = 1006; t.minFilter = 1008; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  }

  const inPoly = (x, z, p) => {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
    return c;
  };

  // ---- field texture: R distance to bank, GB flow direction, A distance to piers ----
  function buildField(polys) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of polys) for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]);
    }
    x0 -= 4; z0 -= 4; x1 += 4; z1 += 4;
    const px = Math.max(1, Math.max(x1 - x0, z1 - z0) / 1024), W = Math.ceil((x1 - x0) / px), H = Math.ceil((z1 - z0) / px);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff";
    for (const p of polys) {
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g[i ? "lineTo" : "moveTo"]((p[i] - x0) / px, (p[i + 1] - z0) / px);
      g.fill();
    }
    const a = g.getImageData(0, 0, W, H).data, wet = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) wet[i] = a[i * 4] > 127 ? 1 : 0;

    const dist = (isSeed) => {
      const d = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) d[i] = isSeed(i) ? 0 : 1e6;
      const step = (x, y, dx, dy, c) => {
        const u = x + dx, v = y + dy;
        if (u >= 0 && v >= 0 && u < W && v < H && d[v * W + u] + c < d[y * W + x]) d[y * W + x] = d[v * W + u] + c;
      };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { step(x, y, -1, 0, 1); step(x, y, 0, -1, 1); step(x, y, -1, -1, 1.414); step(x, y, 1, -1, 1.414); }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { step(x, y, 1, 0, 1); step(x, y, 0, 1, 1); step(x, y, 1, 1, 1.414); step(x, y, -1, 1, 1.414); }
      return d;
    };
    const bank = dist((i) => !wet[i]);

    // bridge piers: triangles of other meshes that cross the water surface away from the bank
    const solid = new Uint8Array(W * H);
    scene.updateMatrixWorld();
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o === water || /Water|Ground|Sky|Terrain|Green|Road|River/i.test(o.name)) return;
      const geo = o.geometry, pos = geo?.attributes.position;
      if (!pos || pos.count > 4e5) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox.clone().applyMatrix4(o.matrixWorld);
      if (bb.min.y > wy || bb.max.y < wy || bb.max.x < x0 || bb.min.x > x1 || bb.max.z < z0 || bb.min.z > z1) return;
      const e = o.matrixWorld.elements, ix = geo.index, n = ix ? ix.count : pos.count, v = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let t = 0; t + 2 < n; t += 3) {
        for (let k = 0; k < 3; k++) {
          const q = ix ? ix.getX(t + k) : t + k, x = pos.getX(q), y = pos.getY(q), z = pos.getZ(q);
          v[k][0] = e[0] * x + e[4] * y + e[8] * z + e[12];
          v[k][1] = e[1] * x + e[5] * y + e[9] * z + e[13];
          v[k][2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        }
        if (Math.min(v[0][1], v[1][1], v[2][1]) >= wy || Math.max(v[0][1], v[1][1], v[2][1]) <= wy) continue;
        const cut = [];
        for (let k = 0; k < 3; k++) {
          const p = v[k], q = v[(k + 1) % 3];
          if (p[1] < wy !== q[1] < wy) { const s = (wy - p[1]) / (q[1] - p[1]); cut.push([p[0] + (q[0] - p[0]) * s, p[2] + (q[2] - p[2]) * s]); }
        }
        if (cut.length < 2) continue;
        const m = Math.ceil(Math.hypot(cut[1][0] - cut[0][0], cut[1][1] - cut[0][1]) / px) + 1;
        for (let s = 0; s <= m; s++) {
          const u = Math.floor((cut[0][0] + ((cut[1][0] - cut[0][0]) * s) / m - x0) / px);
          const w = Math.floor((cut[0][1] + ((cut[1][1] - cut[0][1]) * s) / m - z0) / px);
          if (u >= 0 && w >= 0 && u < W && w < H && bank[w * W + u] * px > 3) solid[w * W + u] = 1;
        }
      }
    });
    const pier = dist((i) => solid[i]);

    // flow: principal axis of the water around each point, pointed downstream (north-east, then east)
    const cell = 16, CW = Math.ceil((x1 - x0) / cell) + 1, CH = Math.ceil((z1 - z0) / cell) + 1, flow = new Float32Array(CW * CH * 2);
    const s4 = Math.max(1, Math.round(6 / px)), R = Math.round(80 / px);
    for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
      const mx = Math.round((cx * cell) / px), my = Math.round((cy * cell) / px);
      let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
      for (let dy = -R; dy <= R; dy += s4) for (let dx = -R; dx <= R; dx += s4) {
        const u = mx + dx, v = my + dy;
        if (dx * dx + dy * dy > R * R || u < 0 || v < 0 || u >= W || v >= H || !wet[v * W + u]) continue;
        n++; sx += dx; sy += dy; xx += dx * dx; yy += dy * dy; xy += dx * dy;
      }
      let fx = 0.8, fz = -0.6, str = 0;
      if (n > 5) {
        xx = xx / n - (sx / n) ** 2; yy = yy / n - (sy / n) ** 2; xy = xy / n - (sx / n) * (sy / n);
        const th = 0.5 * Math.atan2(2 * xy, xx - yy), dif = Math.hypot(xx - yy, 2 * xy) / (xx + yy + 1e-6);
        fx = Math.cos(th); fz = Math.sin(th);
        if (fx * 0.8 - fz * 0.6 < 0) { fx = -fx; fz = -fz; }
        str = Math.min(1, 0.15 + dif * 1.6); // round lakes barely flow
      }
      flow[(cy * CW + cx) * 2] = fx * str; flow[(cy * CW + cx) * 2 + 1] = fz * str;
    }
    const flowAt = (x, z) => {
      const u = Math.max(0, Math.min(CW - 1.001, (x - x0) / cell)), v = Math.max(0, Math.min(CH - 1.001, (z - z0) / cell));
      const i = u | 0, j = v | 0, a = u - i, b = v - j, f = (k) => {
        const o = (j * CW + i) * 2 + k;
        return (flow[o] * (1 - a) + flow[o + 2] * a) * (1 - b) + (flow[o + CW * 2] * (1 - a) + flow[o + CW * 2 + 2] * a) * b;
      };
      return [f(0), f(1)];
    };
    const data = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, [fx, fz] = flowAt(x0 + x * px, z0 + y * px);
      data[i * 4] = Math.min(255, bank[i] * px * 8);       // 0..32 m
      data[i * 4 + 1] = 128 + fx * 127;
      data[i * 4 + 2] = 128 + fz * 127;
      data[i * 4 + 3] = Math.min(255, pier[i] * px * 32);  // 0..8 m
    }
    const tex = new DataTexture(data, W, H);
    tex.magFilter = tex.minFilter = 1006; tex.needsUpdate = true;
    const bankAt = (x, z) => {
      const u = Math.floor((x - x0) / px), v = Math.floor((z - z0) / px);
      return u < 0 || v < 0 || u >= W || v >= H ? 0 : bank[v * W + u] * px;
    };
    return { tex, x0, z0, w: W * px, h: H * px, flowAt, bankAt };
  }

  // ---- water material ----
  function waterMaterial() {
    const m = new Standard({ color: 0x46503a, roughness: 0.16, metalness: 0, side: 2, flatShading: true });
    m.defines = quality === "low" ? { RIVER_LOW: "" } : {};
    m.customProgramCacheKey = () => "river-" + quality;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRW;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvRW=(modelMatrix*vec4(transformed,1.)).xyz;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vRW;
uniform float uT,uNight,uGlow,uPlanar,uWy;uniform sampler2D uData,uNorm,uRefl;uniform mat4 uTexMat;
uniform vec4 uBox;uniform vec3 uHor,uTop,uSunCol,uSunDir;
vec2 rvG;float rvBank,rvPier,rvFoam,rvTank;vec2 rvDir;
vec3 rvRipple(vec2 p,vec2 v,float scale){
 float a=fract(uT*.22),b=fract(a+.5),w=1.-abs(a*2.-1.);
 vec3 s=texture2D(uNorm,(p-v*(a-.5)*4.5)/scale).xyz*w+texture2D(uNorm,(p-v*(b-.5)*4.5)/scale+vec2(.37,.61)).xyz*(1.-w);
 return s-.5;
}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
 vec4 d=texture2D(uData,(vRW.xz-uBox.xy)/uBox.zw);
 rvTank=step(uWy+.5,vRW.y);
 rvBank=mix(d.r*31.875,4.,rvTank);rvPier=d.a*7.97;rvDir=d.gb*2.-1.;
 float spd=mix(.3,1.5,smoothstep(0.,20.,rvBank));
 vec2 v=rvDir*spd;
 vec3 r1=rvRipple(vRW.xz,v,11.);
#ifdef RIVER_LOW
 rvG=r1.xy*.7;float grain=r1.z;
#else
 vec3 r2=rvRipple(vRW.xz+vec2(17.,5.),v*1.7+vec2(.12,-.08),3.7);
 rvG=r1.xy*.55+r2.xy*.35;float grain=r2.z;
#endif
 rvG*=1.+.9*(1.-smoothstep(0.,5.,rvPier));
 vec3 deep=vec3(.048,.070,.028),shallow=vec3(.175,.130,.050);
 diffuseColor.rgb=mix(shallow*(1.+grain*.9),deep,smoothstep(.5,11.,rvBank));
 float lace=smoothstep(.0,.22,rvRipple(vRW.xz,v*1.2,2.3).z+r1.z*.3);
 rvFoam=max((1.-smoothstep(1.6,3.6,rvBank))*.55,(1.-smoothstep(.6,2.6,rvPier)))*lace*(1.-rvTank);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.53,.45),rvFoam);
}`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.9,rvFoam);")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nvec3 rvN=normalize(vec3(-rvG.x*.55,1.,-rvG.y*.55));normal=normalize((viewMatrix*vec4(rvN,0.)).xyz);")
        .replace("#include <opaque_fragment>", `{
 vec3 V=normalize(cameraPosition-vRW);
 float fres=.03+.97*pow(1.-clamp(dot(V,rvN),0.,1.),5.);
 vec3 R=reflect(-V,rvN);
 vec3 refl=mix(uHor,uTop,pow(clamp(R.y,0.,1.),.55));
 if(uPlanar>.5&&rvTank<.5){vec4 q=uTexMat*vec4(vRW,1.);vec2 uv=q.xy/q.w+rvG*.045*vec2(.6,1.6);refl=texture2D(uRefl,clamp(uv,.002,.998)).rgb;}
 refl*=mix(vec3(.80,.86,.62),vec3(1.),uNight);
 outgoingLight=mix(outgoingLight,refl,min(fres,.66)*(1.-rvFoam));
 float sp=max(dot(R,normalize(uSunDir)),0.);
 outgoingLight+=uSunCol*(pow(sp,420.)*5.+pow(sp,60.)*.16)*(1.-uNight*.85)*(1.-rvFoam);
 // night: moonlit sheen, and broken warm streaks of city light stretching towards the viewer
 outgoingLight+=uNight*vec3(.004,.009,.019)*(1.+rvG.x*3.+fres*3.);
 vec2 to=normalize(cameraPosition.xz-vRW.xz),across=vec2(-to.y,to.x);
 float lane=texture2D(uNorm,vec2(dot(vRW.xz,across)/38.,dot(vRW.xz,across)/61.)).z;
 float br=texture2D(uNorm,vec2(dot(vRW.xz,across)/9.,dot(vRW.xz,to)/3.5-uT*.09)+rvG*.08).z;
 float wide=texture2D(uNorm,vec2(dot(vRW.xz,across)/137.,.3)).z;
 float st=smoothstep(.56,.86,lane*.65+wide*.35)*smoothstep(.42,.78,br)*(1.-smoothstep(10.,55.,rvBank))*(1.-uPlanar*.6);
 outgoingLight+=uGlow*st*vec3(.85,.46,.13)*(.35+fres);
}
#include <opaque_fragment>`);
    };
    return m;
  }

  // ---- banks: stone ghats and mud slopes, with reeds ----
  function buildBanks(polys) {
    const pos = [], col = [], reeds = [];
    const inAny = (x, z) => polys.some((p) => inPoly(x, z, p));
    const lin = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((c) => Math.pow(c / 255, 2.2));
    const H = (C.map()?.terrain ? wy + 1.1 : G) - wy; // with real terrain the banks above the ghats are ground
    const ghat = [[-2.6, -0.4], [-2.6, 0.08], [-1.7, 0.08], [-1.7, 0.34 * H], [-0.9, 0.34 * H], [-0.9, 0.68 * H], [-0.1, 0.68 * H], [-0.1, H + 0.02], [0.7, H + 0.02]];
    const mud = [[-3.6, -0.4], [-2.6, -0.02], [-1.7, 0.1], [-1.2, 0.3 * H], [-0.7, 0.55 * H], [-0.3, 0.8 * H], [-0.12, H], [0.3, H + 0.03], [0.7, H + 0.02]];
    const gc = [0x2b2a22, 0x47453a, 0x8b8271, 0x6f675a, 0x99907d, 0x7a7263, 0xa59b87, 0x938a78].map(lin);
    const mc = [0x2a2418, 0x392f1f, 0x4d3f28, 0x5d4d31, 0x6c5a39, 0x6a6338, 0x6d6a3c, 0x77704a].map(lin);
    for (const p of polys) {
      const n = p.length / 2, pts = [];
      for (let i = 0; i < n; i++) {
        const ax = p[i * 2], az = p[i * 2 + 1], bx = p[((i + 1) % n) * 2], bz = p[((i + 1) % n) * 2 + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.3 || (L > 20 && (Math.abs(bx - ax) < 0.5 || Math.abs(bz - az) < 0.5))) continue; // map clip edge
        let nx = (bz - az) / L, nz = -(bx - ax) / L;
        if (inPoly((ax + bx) / 2 + nx * 0.3, (az + bz) / 2 + nz * 0.3, p)) { nx = -nx; nz = -nz; }
        const m = Math.ceil(L / 3);
        for (let k = 0; k < m; k++) {
          const A = [ax + ((bx - ax) * k) / m, az + ((bz - az) * k) / m], B = [ax + ((bx - ax) * (k + 1)) / m, az + ((bz - az) * (k + 1)) / m];
          const cx = (A[0] + B[0]) / 2, cz = (A[1] + B[1]) / 2;
          if (inAny(cx + nx * 1.5, cz + nz * 1.5)) continue; // seam between two water polygons
          pts.push({ A, B, nx, nz, cx, cz });
        }
      }
      // smooth the outward direction at shared ends so strips join without gaps
      const key = (q) => q[0].toFixed(1) + "," + q[1].toFixed(1), ends = new Map();
      for (const s of pts) for (const q of [s.A, s.B]) { const k = key(q), v = ends.get(k) || [0, 0]; v[0] += s.nx; v[1] += s.nz; ends.set(k, v); }
      const dirAt = (q) => { const v = ends.get(key(q)), l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
      for (const s of pts) {
        const stone = hash(Math.floor(s.cx / 46), Math.floor(s.cz / 46)) > 0.42, prof = stone ? ghat : mud, cc = stone ? gc : mc;
        const na = dirAt(s.A), nb = dirAt(s.B);
        const at = (q, d, j) => [q[0] + d[0] * prof[j][0], wy + prof[j][1], q[1] + d[1] * prof[j][0]];
        for (let j = 0; j < prof.length - 1; j++) {
          const q = [at(s.A, na, j), at(s.B, nb, j), at(s.B, nb, j + 1), at(s.A, na, j + 1)];
          const shade = 0.82 + 0.36 * hash(s.cx + j * 3.1, s.cz);
          for (const t of [0, 1, 2, 0, 2, 3]) { pos.push(...q[t]); col.push(...cc[j].map((c) => c * shade)); }
        }
        if (!stone && quality !== "low" && hash(s.cx, s.cz) > 0.35)
          for (let k = 0; k < 3; k++) reeds.push([s.cx + s.nx * -(1.2 + hash(k, s.cx) * 1.9) + (hash(s.cz, k) - 0.5) * 2, s.cz + s.nz * -(1.2 + hash(k, s.cx) * 1.9), 0.6 + hash(k + 1, s.cz) * 0.9]);
      }
    }
    const geo = new Geometry();
    geo.setAttribute("position", new Attribute(new Float32Array(pos), 3));
    geo.setAttribute("color", new Attribute(new Float32Array(col), 3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const mat = new Standard({ vertexColors: true, roughness: 0.86, flatShading: true, side: 2 });
    mat.customProgramCacheKey = () => "riverbank";
    mat.onBeforeCompile = (s) => {
      s.uniforms.uNight = U.uNight; s.uniforms.uNorm = U.uNorm;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRW;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvRW=(modelMatrix*vec4(transformed,1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRW;uniform float uNight;uniform sampler2D uNorm;")
        .replace("#include <color_fragment>", `#include <color_fragment>
float blot=texture2D(uNorm,vRW.xz/7.3+vRW.y*.31).z-.5,fine=texture2D(uNorm,vRW.xz/1.4+vRW.y*.9).z-.5;
diffuseColor.rgb*=1.+blot*.7+fine*.55;
float wetk=1.-smoothstep(${(wy + 0.05).toFixed(3)},${(wy + 0.28).toFixed(3)},vRW.y+blot*.12);
diffuseColor.rgb*=1.-wetk*.45;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.075,.018),smoothstep(.06,.22,fine+blot*.5)*(1.-smoothstep(${(wy + 0.1).toFixed(3)},${(wy + 0.5).toFixed(3)},vRW.y))*.8);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.25,wetk);")
        .replace("#include <opaque_fragment>", "outgoingLight+=uNight*(diffuseColor.rgb*vec3(.34,.52,1.)+vec3(.001,.0022,.005));\n#include <opaque_fragment>");
    };
    const banks = new Mesh(geo, mat);
    banks.name = "River_Banks"; banks.receiveShadow = true; scene.add(banks); extras.push(banks);
    if (reeds.length) addReeds(reeds.slice(0, quality === "high" ? 4000 : 1600));
  }

  function addReeds(list) {
    const pos = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 0.06 + (i % 3) * 0.13, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.65 + hash(i, 7) * 0.55, w = 0.028;
      pos.push(x - w, 0, z, x + w, 0, z, x + Math.cos(a) * 0.22 * h, h, z + Math.sin(a) * 0.22 * h);
    }
    const geo = new Geometry();
    geo.setAttribute("position", new Attribute(new Float32Array(pos), 3));
    geo.computeVertexNormals();
    const mat = new Standard({ color: 0x718238, roughness: 0.9, side: 2 });
    mat.customProgramCacheKey = () => "reeds";
    mat.onBeforeCompile = (s) => {
      s.uniforms.uT = U.uT;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;
transformed.x+=position.y*position.y*(sin(uT*1.7-ph)*.10+.07);
transformed.z-=position.y*position.y*sin(uT*2.6-ph*1.3)*.05;`);
    };
    const mesh = new Instanced(geo, mat, list.length), o = new Mesh();
    list.forEach(([x, z, k], i) => { o.position.set(x, wy - 0.02, z); o.scale.set(k, k, k); o.rotation.y = hash(x, z) * 6.28; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.name = "River_Reeds"; mesh.frustumCulled = false; scene.add(mesh); extras.push(mesh);
  }

  // ---- floating leaves ----
  function buildLeaves(polys) {
    const n = quality === "low" ? 60 : quality === "medium" ? 140 : 260;
    const geo = new Geometry();
    geo.setAttribute("position", new Attribute(new Float32Array([-0.17, 0, 0, 0, 0, 0.085, 0.19, 0, 0, -0.17, 0, 0, 0.19, 0, 0, 0, 0, -0.085]), 3));
    geo.computeVertexNormals();
    const mat = new Standard({ color: 0xa08a32, roughness: 0.6, side: 2 });
    const mesh = new Instanced(geo, mat, n), o = new Mesh(), list = [];
    mesh.name = "River_Leaves"; mesh.frustumCulled = false; scene.add(mesh); extras.push(mesh);
    const spawn = (l) => {
      for (let k = 0; k < 30; k++) {
        const x = camera.position.x + (Math.random() - 0.5) * 120, z = camera.position.z + (Math.random() - 0.5) * 120;
        if (field.bankAt(x, z) > 2) { l.x = x; l.z = z; l.on = true; l.a = Math.random() * 6.28; return; }
      }
      l.on = false;
    };
    for (let i = 0; i < n; i++) { const l = { wait: 0 }; spawn(l); list.push(l); }
    leaves = (t, dt) => {
      list.forEach((l, i) => {
        if (l.on) {
          const [fx, fz] = field.flowAt(l.x, l.z), sp = (0.3 + Math.min(1, field.bankAt(l.x, l.z) / 20) * 1.1) * (RM ? 0.25 : 1);
          l.x += fx * sp * dt; l.z += fz * sp * dt; l.a += dt * 0.25 * ((i % 3) - 1);
          if (field.bankAt(l.x, l.z) < 1 || Math.abs(l.x - camera.position.x) > 75 || Math.abs(l.z - camera.position.z) > 75) spawn(l);
        } else if ((l.wait += dt) > 2) { l.wait = 0; spawn(l); }
        o.position.set(l.x || 0, l.on ? wy + 0.03 : -50, l.z || 0); o.rotation.y = l.a || 0; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
  }

  // ---- planar reflection (High only, and only when the camera is low and near the river) ----
  function reflect() {
    const c = camera.position;
    if (c.y - wy > 60) return false;
    let near = false;
    for (let r = 0; r <= 90 && !near; r += 15)
      for (let a = 0; a < 8 && !near; a++) near = field.bankAt(c.x + Math.cos(a * 0.785) * r, c.z + Math.sin(a * 0.785) * r) > 0;
    if (!near) return false;
    const w = Math.max(256, Math.round(innerWidth / 2)), h = Math.max(256, Math.round(innerHeight / 2));
    if (!rt) { rt = new RenderTarget(w, h, { type: 1016 }); mirror = camera.clone(); U.uRefl.value = rt.texture; }
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements;
    mirror.position.set(c.x, 2 * wy - c.y, c.z);
    mirror.up.set(m[4], -m[5], m[6]);
    mirror.lookAt(c.x - m[8] * 10, 2 * wy - (c.y - m[9] * 10), c.z - m[10] * 10);
    mirror.updateMatrixWorld();
    mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    U.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    // oblique near plane so nothing under the water shows up in the mirror
    const v = mirror.matrixWorldInverse.elements, P = mirror.projectionMatrix.elements;
    const nx = v[4], ny = v[5], nz = v[6];
    const px = v[4] * wy + v[12], py = v[5] * wy + v[13], pz = v[6] * wy + v[14];
    let cx = nx, cy = ny, cz = nz, cw = -(nx * px + ny * py + nz * pz);
    const qx = (Math.sign(cx) + P[8]) / P[0], qy = (Math.sign(cy) + P[9]) / P[5], qz = -1, qw = (1 + P[10]) / P[14];
    const k = 2 / (cx * qx + cy * qy + cz * qz + cw * qw);
    P[2] = cx * k; P[6] = cy * k; P[10] = cz * k + 1; P[14] = cw * k;
    const shown = extras.map((o) => o.visible), auto = renderer.shadowMap.autoUpdate, prev = renderer.getRenderTarget();
    water.visible = false; extras.forEach((o) => { if (o.name === "River_Leaves") o.visible = false; });
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mirror);
    renderer.setRenderTarget(prev);
    renderer.shadowMap.autoUpdate = auto;
    water.visible = true; extras.forEach((o, i) => (o.visible = shown[i]));
    return true;
  }

  // height of the flat surface that covers most of the river's area
  function surfaceHeight(mesh) {
    const p = mesh.geometry.attributes.position, ix = mesh.geometry.index, e = mesh.matrixWorld.elements;
    const n = ix ? ix.count : p.count, areas = new Map();
    for (let t = 0; t + 2 < n; t += 3) {
      const v = [0, 1, 2].map((k) => {
        const q = ix ? ix.getX(t + k) : t + k, x = p.getX(q), y = p.getY(q), z = p.getZ(q);
        return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
      });
      const ys = v.map((a) => a[1]);
      if (Math.max(...ys) - Math.min(...ys) > 0.05) continue;
      const area = Math.abs((v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[2][0] - v[0][0]) * (v[1][2] - v[0][2])) / 2;
      const key = Math.round(ys[0] * 20) / 20;
      areas.set(key, (areas.get(key) || 0) + area);
    }
    return [...areas].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -0.8;
  }

  // centres of water triangles that sit well above the river (tanks)
  function raisedPoints(mesh) {
    const p = mesh.geometry.attributes.position, ix = mesh.geometry.index, e = mesh.matrixWorld.elements, out = [];
    const n = ix ? ix.count : p.count;
    for (let t = 0; t + 2 < n; t += 3) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        const q = ix ? ix.getX(t + k) : t + k, a = p.getX(q), b = p.getY(q), c = p.getZ(q);
        x += (e[0] * a + e[4] * b + e[8] * c + e[12]) / 3; y += (e[1] * a + e[5] * b + e[9] * c + e[13]) / 3; z += (e[2] * a + e[6] * b + e[10] * c + e[14]) / 3;
      }
      if (y > wy + 0.5) out.push([x, z]);
    }
    return out;
  }

  function init() {
    const loader = document.getElementById("loader"), map = C.map();
    if (!loader?.classList.contains("done") || !map) return;
    scene.traverse((o) => { if (o.isMesh && /^City_Water/.test(o.name)) water = o; });
    let polys = (map.water || []).filter((p) => p.length >= 6);
    if (!water || !polys.length) { failed = true; return; }
    water.updateMatrixWorld();
    wy = surfaceHeight(water);
    const tanks = raisedPoints(water);
    polys = polys.filter((p) => !tanks.some(([x, z]) => inPoly(x, z, p)));
    if (!polys.length) { failed = true; return; }
    U.uWy.value = wy;
    field = buildField(polys);
    U.uData.value = field.tex; U.uNorm.value = normalTexture();
    U.uBox.value = { x: field.x0, y: field.z0, z: field.w, w: field.h, isVector4: true };
    U.uHor.value = scene.fog.color.clone(); U.uTop.value = scene.fog.color.clone(); U.uSunCol.value = scene.fog.color.clone();
    water.material = waterMaterial(); water.castShadow = false;
    addButton();
    buildBanks(polys);
    buildLeaves(polys);
  }

  return {
    quality,
    frame(t) {
      if (failed) return;
      try {
        if (!field) { init(); return; }
        const dt = Math.min(0.1, t - last); last = t;
        U.uT.value = t * (RM ? 0.25 : 1);
        const tod = C.tod();
        if (tod !== lastTod) {
          const p = C.preset(); lastTod = tod;
          U.uHor.value.set(p.bg); U.uTop.value.set(p.top); U.uSunCol.value.set(p.sun);
          U.uNight.value = p.night > 0.5 ? 1 : 0;
          U.uGlow.value = p.night > 0.5 ? 1 : p.night > 0 ? 0.55 : 0;
        }
        leaves(t, dt);
        U.uPlanar.value = quality === "high" && reflect() ? 1 : 0;
      } catch (e) {
        failed = true; console.error("river:", e);
      }
    },
  };
}

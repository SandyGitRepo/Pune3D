// Layer 5: drifting mist over the river and low ground, headlight beams and sun shafts.
// Mist and beams are ordinary see-through objects in the scene, so buildings hide them without a depth pass.
// Low/Medium: fewer mist banks; Low also skips sun shafts and beams.
export default function (ctx) {
  const { renderer, scene, camera, Mesh, Instanced, Geometry, Attribute, ShaderMaterial, OrthographicCamera, PlaneGeometry,
    DataTexture, RenderTarget, Vector2, Vector3, Color } = ctx;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const quality = window.__river?.quality || "medium";
  if (window.__monsoon === undefined) window.__monsoon = new URLSearchParams(location.search).get("monsoon") === "1";
  const COUNT = quality === "high" ? 180 : quality === "medium" ? 110 : 50;

  // ---- mist banks ----
  const uM = { uT: { value: 0 }, uAlpha: { value: 0 }, uCol: { value: new Color() } };
  const mistMat = new ShaderMaterial({
    uniforms: uM, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT; varying vec2 vUv; varying vec3 vW; varying float vSeed;
void main(){
  vec3 c=instanceMatrix[3].xyz; float sx=length(instanceMatrix[0].xyz), sy=length(instanceMatrix[1].xyz);
  vSeed=fract(c.x*.137+c.z*.071);
  c.x+=sin(uT*.05+vSeed*6.28)*7.; c.z+=cos(uT*.037+vSeed*11.)*5.;
  vec2 away=normalize(c.xz-cameraPosition.xz+1e-4);
  // seen from above, the bank leans back towards flat so it does not shrink to a thin line
  float t=clamp((cameraPosition.y-c.y)/(distance(c.xz,cameraPosition.xz)+1.),0.,2.5);
  vec3 up=normalize(vec3(away.x*t,1.,away.y*t));
  vec3 w=c+vec3(-away.y,0.,away.x)*position.x*sx+up*position.y*sy*(1.+t);
  vUv=uv; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float uT,uAlpha; uniform vec3 uCol; varying vec2 vUv; varying vec3 vW; varying float vSeed;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
void main(){
  float side=smoothstep(0.,.5,.5-abs(vUv.x-.5));
  float up=smoothstep(0.,.22,vUv.y)*pow(1.-vUv.y,1.1);
  vec2 q=vUv*vec2(3.,1.6)+vec2(uT*.045+vSeed*31.,vSeed*17.);
  float puff=n(q)*.65+n(q*2.3-uT*.03)*.35;
  float near=smoothstep(8.,40.,distance(cameraPosition,vW));
  float high=1.-smoothstep(220.,700.,cameraPosition.y);
  float a=side*up*smoothstep(.22,.74,puff)*near*high*uAlpha;
  if(a<.004) discard;
  gl_FragColor=vec4(uCol,a);
  #include <colorspace_fragment>
}`,
  });
  let spots, mist, lastPick = -10;

  const inPoly = (x, z, p) => {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
      if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
    return c;
  };
  const rnd = (a, b) => { const v = Math.sin(a * 12.99 + b * 78.23) * 43758.5453; return v - Math.floor(v); };

  function findSpots() {
    const map = ctx.map();
    if (!map) return;
    let water;
    scene.traverse((o) => { if (!water && /^City_Water/.test(o.name)) water = o; });
    if (water) water.updateMatrixWorld();
    const wy = water ? water.matrixWorld.elements[13] : -0.8;
    spots = [];
    const sample = (polys, step, y) => {
      for (const p of polys || []) {
        if (p.length < 6) continue;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < p.length; i += 2) {
          x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]);
        }
        for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) {
          const px = x + (rnd(x, z) - 0.5) * step * 0.7, pz = z + (rnd(z, x) - 0.5) * step * 0.7;
          if (inPoly(px, pz, p)) spots.push({ x: px, y, z: pz, k: 0.7 + rnd(px, pz) * 0.8 });
        }
      }
    };
    sample(map.water, 22, wy);
    if (Math.abs(wy) < 12) sample(map.green, 34, 0); // gardens and low ground (not in the hill districts)
    mist = new Instanced(new PlaneGeometry(1, 1), mistMat, COUNT);
    mist.frustumCulled = false; mist.count = 0; mist.renderOrder = 3; mist.raycast = () => {};
    mist.userData.fxNoMirror = true;
    scene.add(mist);
  }

  const dummy = new Mesh();
  function placeMist() {
    // centre the banks on the ground being looked at, not under a high camera
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements, p = camera.position;
    const reach = m[9] > 0.05 ? Math.min(250, Math.max(0, p.y / m[9])) : 80;
    const c = { x: p.x - m[8] * reach, z: p.z - m[10] * reach };
    const near = spots.map((s) => [(s.x - c.x) ** 2 + (s.z - c.z) ** 2, s]).sort((a, b) => a[0] - b[0]).slice(0, COUNT);
    near.forEach(([, s], i) => {
      const h = 5.5 * s.k;
      dummy.position.set(s.x, s.y + h * 0.42, s.z);
      dummy.scale.set(34 * s.k, h, 1);
      dummy.updateMatrix();
      mist.setMatrixAt(i, dummy.matrix);
    });
    mist.count = near.length;
    mist.instanceMatrix.needsUpdate = true;
  }

  // ---- headlight beams: one per drawn vehicle, sharing the vehicle's instance matrices ----
  const uH = { uAlpha: { value: 0 } };
  const beamMat = new ShaderMaterial({
    uniforms: uH, transparent: true, depthWrite: false, blending: 2, side: 2,
    vertexShader: `varying vec2 vUv; varying float vD;
void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vUv=uv; vD=distance(cameraPosition,w.xyz);
  gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uAlpha; varying vec2 vUv; varying float vD;
void main(){
  float a=uAlpha*pow(1.-vUv.x,1.6)*smoothstep(0.,1.,1.-abs(vUv.y*2.-1.))*smoothstep(3.,14.,vD)*(1.-smoothstep(120.,200.,vD));
  gl_FragColor=vec4(1.,.82,.52,a);
  #include <colorspace_fragment>
}`,
  });
  const beams = [], paired = new Set();
  let nextFind = 0;

  function beamGeometry(head, tail) {
    head.computeBoundingBox(); tail.computeBoundingBox();
    const h = head.boundingBox, t = tail.boundingBox;
    const c = [0, 1, 2].map((i) => (h.min.getComponent(i) + h.max.getComponent(i)) / 2);
    const dx = c[0] - (t.min.x + t.max.x) / 2, dz = c[2] - (t.min.z + t.max.z) / 2;
    const f = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0, 0] : [0, 0, Math.sign(dz) || 1];
    const s = [f[2], 0, -f[0]], L = 11, pos = [], uv = [];
    const w0 = Math.max(0.12, (Math.abs(s[0]) * (h.max.x - h.min.x) + Math.abs(s[2]) * (h.max.z - h.min.z)) / 2);
    const front = (Math.abs(f[0]) * (h.max.x - h.min.x) + Math.abs(f[2]) * (h.max.z - h.min.z)) / 2;
    const pt = (u, v) => {
      const d = front + u * L, w = (v - 0.5) * 2;
      return { s: w * (w0 + u * 2.2), y: -u * c[1] * 0.85, d, w };
    };
    for (const vertical of [false, true]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const p = pt(u, v), across = vertical ? 0 : p.s, lift = vertical ? p.w * (0.08 + u * 0.7) : 0;
      pos.push(c[0] + f[0] * p.d + s[0] * across, c[1] + p.y + lift, c[2] + f[2] * p.d + s[2] * across);
      uv.push(u, v);
    }
    const g = new Geometry();
    g.setAttribute("position", new Attribute(new Float32Array(pos), 3));
    g.setAttribute("uv", new Attribute(new Float32Array(uv), 2));
    return g;
  }

  function findVehicles() {
    const heads = [], tails = new Map();
    for (const o of scene.children) {
      if (!o.isInstancedMesh || !o.material?.emissive) continue;
      const hex = o.material.color.getHex();
      if (hex === 16769720) heads.push(o);
      else if (hex === 5900293) tails.set(o.instanceMatrix, o);
    }
    for (const src of heads) {
      const tail = tails.get(src.instanceMatrix);
      if (!tail || paired.has(src)) continue;
      paired.add(src);
      const mesh = new Instanced(beamGeometry(src.geometry, tail.geometry), beamMat, 1);
      mesh.instanceMatrix = src.instanceMatrix;
      mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 4; mesh.raycast = () => {};
      mesh.userData.fxNoMirror = true;
      scene.add(mesh);
      beams.push({ mesh, src });
    }
  }

  // ---- sun shafts: bright sky near the sun, smeared away from it at quarter size ----
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new PlaneGeometry(2, 2);
  const pass = (uniforms, body, extra) => {
    const m = new Mesh(geo, new ShaderMaterial(Object.assign({
      uniforms, depthTest: false, depthWrite: false, blending: 0,
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader: "varying vec2 vUv;\n" + body,
    }, extra)));
    m.frustumCulled = false;
    return m;
  };
  const uS = { tMap: { value: null }, uSun: { value: new Vector2() }, uAspect: { value: 1 } };
  const uA = { tMap: { value: null }, uCol: { value: new Color() }, uK: { value: 0 } };
  const smear = pass(uS, `uniform sampler2D tMap; uniform vec2 uSun; uniform float uAspect;
void main(){
  vec2 p=vUv, d=(uSun-vUv)/28.; float sum=0., w=1.;
  for(int i=0;i<28;i++){
    vec3 c=texture2D(tMap,clamp(p,0.,1.)).rgb;
    float r=length((p-uSun)*vec2(uAspect,1.));
    sum+=smoothstep(.6,.95,dot(c,vec3(.3,.55,.15)))*(1.-smoothstep(.04,.42,r))*w;
    p+=d; w*=.95;
  }
  gl_FragColor=vec4(vec3(sum/11.),1.); }`);
  const addShafts = pass(uA, `uniform sampler2D tMap; uniform vec3 uCol; uniform float uK;
void main(){ gl_FragColor=vec4(clamp(uCol*texture2D(tMap,vUv).r*uK,0.,1.),1.); }`,
    { transparent: true, blending: 5, blendSrc: 209, blendDst: 201 });
  const size = new Vector2(), origin = new Vector2(0, 0), sun = new Vector3();
  let copy, rt, checked = false, shaftsBroken = false;

  function shafts() {
    const tod = ctx.tod();
    const k = ({ day: 0.2, golden: 0.6, evening: 0.45 }[tod] || 0) * (window.__monsoon ? 0.5 : 1);
    if (!k) return;
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements, d = ctx.sunDir;
    const facing = -(m[8] * d.x + m[9] * d.y + m[10] * d.z) / d.length();
    if (facing < 0.25) return;
    sun.copy(d).normalize().multiplyScalar(1000).add(camera.position).project(camera);
    if (Math.abs(sun.x) > 1.5 || Math.abs(sun.y) > 1.5) return;
    renderer.getDrawingBufferSize(size);
    const w = Math.floor(size.x), h = Math.floor(size.y);
    if (!copy || copy.image.width !== w || copy.image.height !== h) {
      copy?.dispose(); rt?.dispose();
      copy = new DataTexture(new Uint8Array(w * h * 4), w, h);
      copy.minFilter = copy.magFilter = 1006; copy.needsUpdate = true;
      rt = new RenderTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), { depthBuffer: false });
      checked = false;
    }
    const gl = renderer.getContext();
    if (!checked) while (gl.getError());
    renderer.copyFramebufferToTexture(origin, copy);
    if (!checked) { checked = true; if (gl.getError()) throw new Error("cannot copy the screen"); }
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try {
      uS.tMap.value = copy; uS.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5); uS.uAspect.value = w / h;
      renderer.setRenderTarget(rt); renderer.render(smear, cam);
      uA.tMap.value = rt.texture; uA.uCol.value.set(ctx.preset().sun).convertLinearToSRGB();
      uA.uK.value = k * Math.min(1, (facing - 0.25) * 3);
      renderer.setRenderTarget(null); renderer.render(addShafts, cam);
    } finally {
      renderer.setRenderTarget(null);
      renderer.autoClear = auto;
    }
  }

  const tint = new Color(), white = new Color(0xffffff);
  const layer = {
    frame(t, dt, ready) {
      if (!ready) return;
      if (!spots) findSpots();
      if (!spots) return;
      const p = ctx.preset(), wet = window.__monsoon ? 1 : 0, tod = ctx.tod();
      const base = { day: 0.2, golden: 0.38, evening: 0.44, night: 0.4 }[tod] ?? 0.3;
      uM.uAlpha.value = base + wet * 0.18;
      tint.set(p.bg).lerp(white, p.night > 0.5 ? 0.05 : 0.28);
      uM.uCol.value.copy(tint);
      uM.uT.value = RM ? 0 : t;
      if (t - lastPick > 1.5) { lastPick = t; placeMist(); }
      if (quality === "low") return;
      uH.uAlpha.value = p.night > 0.5 ? 0.16 : p.night > 0 ? 0.11 : wet ? 0.08 : 0;
      if (uH.uAlpha.value && t >= nextFind) { nextFind = t + 3; findVehicles(); }
      for (const { mesh, src } of beams) {
        mesh.visible = uH.uAlpha.value > 0 && src.visible;
        mesh.count = src.count;
      }
    },
  };
  if (quality !== "low") layer.render = (next) => {
    next();
    if (shaftsBroken || renderer.getRenderTarget() !== null) return;
    try { shafts(); } catch (e) { shaftsBroken = true; console.error("sun shafts:", e); }
  };
  return layer;
}

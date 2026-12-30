// Layer 4: soft glow around lamps, windows, headlights, tail lights and diyas.
// The scene is drawn to the screen as before (same tone mapping, sRGB and antialiasing);
// the finished picture is then copied, its bright parts blurred at low size and screened back on top.
export default function (ctx) {
  const { renderer, Mesh, ShaderMaterial, OrthographicCamera, PlaneGeometry, DataTexture, RenderTarget, Vector2 } = ctx;
  const low = window.__river?.quality === "low";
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
  const size = new Vector2(), origin = new Vector2(0, 0);
  const uB = { tMap: { value: null }, uTexel: { value: new Vector2() }, uTh: { value: 0.8 } };
  const uG = { tMap: { value: null }, uStep: { value: new Vector2() } };
  const uC = { tA: { value: null }, tB: { value: null }, uStrength: { value: 0.5 } };
  const bright = pass(uB, `uniform sampler2D tMap; uniform vec2 uTexel; uniform float uTh;
vec3 pick(vec2 o){ vec3 c=texture2D(tMap,vUv+o*uTexel).rgb;
  float hi=max(c.r,max(c.g,c.b)), sat=hi-min(c.r,min(c.g,c.b));
  return c*smoothstep(uTh,uTh+.22,hi*(.86+.3*sat)); }
void main(){ gl_FragColor=vec4((pick(vec2(-1,-1))+pick(vec2(1,-1))+pick(vec2(-1,1))+pick(vec2(1,1)))*.25,1.); }`);
  // 9-tap gaussian in 5 reads; a zero step is a plain downsample
  const blur = pass(uG, `uniform sampler2D tMap; uniform vec2 uStep;
void main(){
  vec3 c=texture2D(tMap,vUv).rgb*.227;
  c+=(texture2D(tMap,vUv+uStep*1.385).rgb+texture2D(tMap,vUv-uStep*1.385).rgb)*.316;
  c+=(texture2D(tMap,vUv+uStep*3.231).rgb+texture2D(tMap,vUv-uStep*3.231).rgb)*.070;
  gl_FragColor=vec4(c,1.); }`);
  // screen blend: result = glow*(1-picture) + picture
  const add = pass(uC, `uniform sampler2D tA,tB; uniform float uStrength;
void main(){ gl_FragColor=vec4(clamp((texture2D(tA,vUv).rgb+texture2D(tB,vUv).rgb)*uStrength,0.,1.),1.); }`,
    { transparent: true, blending: 5, blendSrc: 209, blendDst: 201 });

  let copy, rts, checked = false, broken = false;

  function resize(w, h) {
    copy?.dispose();
    copy = new DataTexture(new Uint8Array(w * h * 4), w, h);
    copy.minFilter = copy.magFilter = 1006; copy.needsUpdate = true;
    rts?.forEach((r) => r.dispose());
    const make = (d) => new RenderTarget(Math.max(1, Math.round(w / d)), Math.max(1, Math.round(h / d)), { depthBuffer: false });
    rts = (low ? [4, 6, 6, 12, 12] : [2, 4, 4, 8, 8]).map(make); // bright, quarter a/b, eighth a/b
    checked = false;
  }

  const draw = (quad, target) => { renderer.setRenderTarget(target); renderer.render(quad, cam); };
  const gauss = (src, a, b) => {
    uG.tMap.value = src.texture; uG.uStep.value.set(0, 0); draw(blur, b);
    uG.tMap.value = b.texture; uG.uStep.value.set(1 / b.width, 0); draw(blur, a);
    uG.tMap.value = a.texture; uG.uStep.value.set(0, 1 / a.height); draw(blur, b);
  };

  function glow() {
    renderer.getDrawingBufferSize(size);
    const w = Math.floor(size.x), h = Math.floor(size.y);
    if (!copy || copy.image.width !== w || copy.image.height !== h) resize(w, h);
    const gl = renderer.getContext();
    if (!checked) while (gl.getError());
    renderer.copyFramebufferToTexture(origin, copy);
    if (!checked) { checked = true; if (gl.getError()) throw new Error("cannot copy the screen"); }
    const p = ctx.preset(), wet = window.__monsoon ? 1 : 0;
    const night = p.night;
    uB.uTh.value = (night > 0.5 ? 0.56 : night > 0 ? 0.72 : ctx.tod() === "golden" ? 0.9 : 0.95) - wet * 0.05;
    uC.uStrength.value = (night > 0.5 ? 0.95 : night > 0 ? 0.7 : ctx.tod() === "golden" ? 0.28 : 0.16) + wet * 0.12;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try {
      const [b, qa, qb, ea, eb] = rts;
      uB.tMap.value = copy; uB.uTexel.value.set(1 / w, 1 / h); draw(bright, b);
      gauss(b, qa, qb);
      gauss(qb, ea, eb);
      uC.tA.value = qb.texture; uC.tB.value = eb.texture;
      draw(add, null);
    } finally {
      renderer.setRenderTarget(null);
      renderer.autoClear = auto;
    }
  }

  return {
    render(next) {
      next();
      if (broken || renderer.getRenderTarget() !== null) return;
      try { glow(); } catch (e) { broken = true; console.error("bloom:", e); }
    },
  };
}

// Layer 6: colour grading for each time of day, the Monsoon button and falling rain.
// One full-screen pass over the finished picture. window.__monsoon is shared with the other layers.
export default function (ctx) {
  const { renderer, Mesh, ShaderMaterial, OrthographicCamera, PlaneGeometry, DataTexture, Vector2, Vector3 } = ctx;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.__monsoon === undefined) window.__monsoon = new URLSearchParams(location.search).get("monsoon") === "1";

  // shadow tint, highlight tint, [contrast, saturation, vignette]
  const LOOK = {
    day: [[0.98, 0.99, 1.02], [1.02, 1.0, 0.97], [1.04, 1.04, 0.12]],
    golden: [[0.95, 0.95, 1.02], [1.09, 1.0, 0.86], [1.07, 1.08, 0.2]],
    evening: [[0.9, 0.93, 1.1], [1.1, 0.99, 0.86], [1.07, 1.06, 0.24]],
    night: [[0.82, 0.94, 1.2], [1.13, 1.0, 0.82], [1.08, 1.04, 0.3]],
  };
  const U = {
    tMap: { value: null }, uT: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uRes: { value: new Vector2(1, 1) },
    uLo: { value: new Vector3() }, uHi: { value: new Vector3() }, uK: { value: new Vector3() },
  };
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false, blending: 0,
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `varying vec2 vUv;
uniform sampler2D tMap; uniform float uT,uWet,uRain; uniform vec2 uRes; uniform vec3 uLo,uHi,uK;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rain(vec2 p,float cols,float speed,float len){
  p.x+=p.y*.12;
  float x=p.x*cols, i=floor(x);
  float y=p.y*cols/len+uT*speed+h(vec2(i,cols))*17.;
  float on=step(.62,h(vec2(i,floor(y))));
  float f=fract(y);
  return on*smoothstep(.5,.15,abs(fract(x)-.5)*4.)*smoothstep(0.,.25,f)*smoothstep(1.,.55,f);
}
void main(){
  vec3 c=texture2D(tMap,vUv).rgb;
  float l=dot(c,vec3(.2126,.7152,.0722));
  c*=mix(uLo,uHi,smoothstep(.12,.72,l));
  c=(c-.45)*uK.x+.45;
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uK.y);
  if(uWet>0.){
    float green=clamp((c.g-max(c.r*.92,c.b))*6.,0.,1.);
    float lamp=smoothstep(.55,.85,l)*smoothstep(.04,.22,c.r-c.b);
    vec3 m=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,.76)*vec3(.88,.93,.95);
    m=mix(m,c*vec3(.66,.92,.68),green);
    m=mix(m,c*vec3(1.1,.99,.82),lamp);
    m=mix(m,vec3(dot(m,vec3(.33))),.2*smoothstep(.65,1.,l)*(1.-lamp)); // heavy grey sky
    c=mix(c,m,uWet);
  }
  vec2 v=vUv-.5;
  c*=1.-uK.z*smoothstep(.2,.75,dot(v,v)*2.);
  if(uRain>0.){
    vec2 p=vec2(vUv.x*uRes.x/uRes.y,vUv.y);
    float r=rain(p,55.,2.6,3.2)*.5+rain(p,95.,2.1,3.6)*.34+rain(p,160.,1.7,4.)*.22;
    c=mix(c,vec3(.72,.78,.86),r*uRain*.55);
  }
  c+=(h(vUv*uRes)-.5)/255.;
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`,
  }));
  quad.frustumCulled = false;

  const size = new Vector2(), origin = new Vector2(0, 0);
  let copy, checked = false, broken = false, button, now = 0;

  function addButton() {
    if (!document.querySelector("#tod") || document.getElementById("wadaMonsoon")) return;
    if (!document.getElementById("wadaMonsoonCss")) {
      const css = document.createElement("style");
      css.id = "wadaMonsoonCss";
      css.textContent = `#wadaMonsoon{position:fixed;right:12px;top:100px;z-index:1;cursor:pointer;background:rgba(30,26,22,.82);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:6px 12px;font-size:12px;font-family:inherit}
@media (max-width:560px){#wadaMonsoon{top:calc(env(safe-area-inset-top,0px) + 220px);right:max(10px,env(safe-area-inset-right,0px));font-size:11px;padding:4px 8px}}
@media (max-height:500px) and (min-width:561px){#wadaMonsoon{left:max(10px,env(safe-area-inset-left,0px));right:auto;top:calc(env(safe-area-inset-top,0px) + 86px);font-size:11px;padding:4px 8px}}`;
      document.head.appendChild(css);
    }
    button = document.createElement("button");
    button.id = "wadaMonsoon";
    button.type = "button";
    button.onclick = () => (window.__monsoon = !window.__monsoon);
    document.body.appendChild(button);
  }
  let labelled;
  function label() {
    if (!button || labelled === !!window.__monsoon) return;
    labelled = !!window.__monsoon;
    button.textContent = "Monsoon: " + (labelled ? "On" : "Off");
    button.setAttribute("aria-pressed", String(labelled));
    button.style.background = labelled ? "rgba(36,92,110,.92)" : "rgba(30,26,22,.82)";
  }

  function grade() {
    renderer.getDrawingBufferSize(size);
    const w = Math.floor(size.x), h = Math.floor(size.y);
    if (!copy || copy.image.width !== w || copy.image.height !== h) {
      copy?.dispose();
      copy = new DataTexture(new Uint8Array(w * h * 4), w, h);
      copy.minFilter = copy.magFilter = 1006; copy.needsUpdate = true;
      checked = false;
    }
    const gl = renderer.getContext();
    if (!checked) while (gl.getError());
    renderer.copyFramebufferToTexture(origin, copy);
    if (!checked) { checked = true; if (gl.getError()) throw new Error("cannot copy the screen"); }
    const look = LOOK[ctx.tod()] || LOOK.day, wet = window.__monsoon ? 1 : 0;
    U.tMap.value = copy;
    U.uLo.value.set(...look[0]); U.uHi.value.set(...look[1]); U.uK.value.set(...look[2]);
    U.uRes.value.set(w, h);
    U.uWet.value = wet;
    U.uRain.value = wet && !RM ? 1 : 0;
    U.uT.value = now % 600;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try { renderer.render(quad, cam); } finally { renderer.autoClear = auto; }
  }

  return {
    frame(t, dt, ready) {
      now = t;
      if (!ready) return;
      if (!button) addButton();
      label();
    },
    render(next) {
      next();
      if (broken || renderer.getRenderTarget() !== null) return;
      try { grade(); } catch (e) { broken = true; console.error("grade:", e); }
    },
  };
}

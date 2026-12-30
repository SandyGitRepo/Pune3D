// Layer 3: rain puddles and wet roads (Monsoon only).
// A see-through skin is drawn over the road and ground meshes; their own materials are not touched.
// High: real planar mirror of the scene. Low/Medium: sky colour and lamp streaks only.
// The river has its own reflection (river.js); water is not covered here.
export default function (ctx) {
  const { renderer, scene, camera, Mesh, ShaderMaterial, Vector3, Color, Matrix4, RenderTarget } = ctx;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PY = 0.05; // height of the mirror plane (road level)
  if (window.__monsoon === undefined) window.__monsoon = new URLSearchParams(location.search).get("monsoon") === "1";
  const U = {
    uT: { value: 0 }, uPlanar: { value: 0 }, uNight: { value: 0 }, uRefl: { value: null }, uTexMat: { value: new Matrix4() },
    uTop: { value: new Color() }, uHor: { value: new Color() }, uFog: { value: new Vector3(1e5, 2e5, 0) },
  };
  const skins = [], materials = {};
  let rt, mirror, nextScan = 0, lastTod = "", planarBroken = false;

  const material = (amount) => materials[amount] || (materials[amount] = new ShaderMaterial({
    uniforms: Object.assign({ uAmount: { value: amount } }, U),
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12,
    vertexShader: `varying vec3 vW;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW;
uniform float uT,uPlanar,uNight,uAmount; uniform sampler2D uRefl; uniform mat4 uTexMat; uniform vec3 uTop,uHor,uFog;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
vec2 ring(vec2 p){
  vec2 i=floor(p),f=fract(p)-.5; float k=h(i), a=fract(uT*1.3+k*7.);
  vec2 d=f-(vec2(h(i+3.),h(i+9.))-.5)*.5; float r=length(d);
  float w=sin((r-a*.5)*40.)*smoothstep(.09,0.,abs(r-a*.5))*(1.-a);
  return d/(r+1e-4)*w;
}
void main(){
  vec3 face=normalize(cross(dFdx(vW),dFdy(vW)));
  if(abs(face.y)<.9 || cameraPosition.y<vW.y) discard;
  vec3 toEye=cameraPosition-vW; float dist=length(toEye); vec3 V=toEye/dist;
  float m=n(vW.xz*.45)*.68+n(vW.xz*1.7+19.)*.32;
  // puddle contrast fades out with distance and camera height, so aerial views stay calm
  float detail=(1.-smoothstep(20.,90.,dist))*(1.-smoothstep(10.,45.,cameraPosition.y-vW.y));
  float puddle=smoothstep(.67,.74,m)*uAmount*detail;
  vec2 g=ring(vW.xz*1.7)*(1.-smoothstep(25.,70.,dist))*step(.001,uT);
  vec3 N=normalize(vec3(g.x*.35+(n(vW.xz*2.3)-.5)*.05*(1.-puddle),1.,g.y*.35+(n(vW.xz*2.3+7.)-.5)*.05*(1.-puddle)));
  float fres=.02+.98*pow(1.-clamp(dot(V,N),0.,1.),5.);
  vec3 R=reflect(-V,N);
  vec3 refl=mix(uHor,uTop,pow(clamp(R.y,0.,1.),.55));
  refl=mix(vec3(dot(refl,vec3(.2126,.7152,.0722))),refl,.6)*.3;   // dim, muted sky: no cream glare
  float az=atan(R.x,R.z);
  refl+=uNight*vec3(.45,.22,.06)*smoothstep(.72,.95,n(vec2(az*38.,3.)))*n(vec2(az*38.,R.y*24.))*(1.-smoothstep(.1,.6,R.y));
  if(uPlanar>.5){
    vec4 q=uTexMat*vec4(vW.x,${PY.toFixed(3)},vW.z,1.);
    vec2 uv=clamp(q.xy/q.w+N.xz*.05,.002,.998);
    refl=mix(refl,texture2D(uRefl,uv).rgb*.55,1.-smoothstep(.3,.9,abs(vW.y-${PY.toFixed(3)})));
  }
  float mirrorK=clamp(.08+fres,0.,.55);
  float wet=mix(.4,.5,detail)*mix(.7,1.,uAmount);   // how much the wet surface is darkened
  float alpha=mix(wet,.68,puddle);
  vec3 col=refl*mix(fres*.08*detail,mirrorK,puddle);
  float fog=smoothstep(uFog.x,uFog.y,dist);
  gl_FragColor=vec4(col*(1.-fog),alpha*(1.-fog));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));

  function scan() {
    const found = [];
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.fxSeen) return;
      const own = o.name || "", up = o.parent?.name || "";
      const road = /^City_Roads(?!_RaceTracks)/.test(own) || /^City_Roads(?!_RaceTracks)/.test(up);
      const ground = /^Ground(_\d+)?$/.test(own) || /^Grounds_Street/.test(own) || /^Grounds_Street/.test(up);
      if (road || ground) found.push([o, road ? 1 : 0.6]);
    });
    for (const [src, amount] of found) {
      src.userData.fxSeen = true;
      const skin = new Mesh(src.geometry, material(amount));
      skin.userData.fxSeen = skin.userData.fxNoMirror = true;
      skin.matrixAutoUpdate = false;
      skin.raycast = () => {};
      skin.renderOrder = 1;
      scene.add(skin);
      skins.push({ skin, src });
    }
  }

  function planar() {
    const c = camera.position;
    if (c.y - PY > 60 || c.y < PY + 0.2) return false;
    const k = Math.min(0.5, 960 / Math.max(1, innerWidth));
    const w = Math.max(256, Math.round(innerWidth * k)), h = Math.max(256, Math.round(innerHeight * k));
    if (!rt) { rt = new RenderTarget(w, h, { type: 1016 }); mirror = camera.clone(); U.uRefl.value = rt.texture; }
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements;
    mirror.position.set(c.x, 2 * PY - c.y, c.z);
    mirror.up.set(m[4], -m[5], m[6]);
    mirror.lookAt(c.x - m[8] * 10, 2 * PY - (c.y - m[9] * 10), c.z - m[10] * 10);
    mirror.updateMatrixWorld();
    mirror.matrixWorldInverse.copy(mirror.matrixWorld).invert();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    U.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    // oblique near plane: nothing below road level shows in the mirror
    const v = mirror.matrixWorldInverse.elements, P = mirror.projectionMatrix.elements;
    const nx = v[4], ny = v[5], nz = v[6];
    const cw = -(nx * (v[4] * PY + v[12]) + ny * (v[5] * PY + v[13]) + nz * (v[6] * PY + v[14]));
    const qx = (Math.sign(nx) + P[8]) / P[0], qy = (Math.sign(ny) + P[9]) / P[5], qw = (1 + P[10]) / P[14];
    const s = 2 / (nx * qx + ny * qy - nz + cw * qw);
    P[2] = nx * s; P[6] = ny * s; P[10] = nz * s + 1; P[14] = cw * s;
    const hidden = scene.children.filter((o) => o.userData.fxNoMirror && o.visible);
    const auto = renderer.shadowMap.autoUpdate, prev = renderer.getRenderTarget();
    try {
      hidden.forEach((o) => (o.visible = false));
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(prev);
      renderer.shadowMap.autoUpdate = auto;
      hidden.forEach((o) => (o.visible = true));
    }
    return true;
  }

  return {
    frame(t, dt, ready) {
      const on = !!window.__monsoon;
      if (ready && on && t >= nextScan) { nextScan = t + 2; scan(); }
      for (const { skin, src } of skins) {
        let shown = on;
        for (let o = src; o && shown; o = o.parent) shown = o.visible;
        skin.visible = shown;
        if (shown) { skin.matrix.copy(src.matrixWorld); skin.matrixWorldNeedsUpdate = true; }
      }
      if (!on || !skins.length) return;
      U.uT.value = RM ? 0 : t;
      const tod = ctx.tod(), p = ctx.preset();
      if (tod !== lastTod) {
        lastTod = tod;
        U.uTop.value.set(p.top); U.uHor.value.set(p.bg);
        U.uNight.value = p.night > 0.5 ? 1 : p.night > 0 ? 0.55 : 0;
      }
      if (scene.fog) U.uFog.value.set(scene.fog.near, scene.fog.far, 0);
      let real = false;
      if (!planarBroken && window.__river?.quality === "high") {
        try { real = planar(); } catch (e) { planarBroken = true; console.error("puddle mirror:", e); }
      }
      U.uPlanar.value = real ? 1 : 0;
    },
  };
}

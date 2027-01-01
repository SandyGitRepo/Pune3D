// Shader gate: stops the page from freezing while WebGL compiles shaders.
//
// Before this, every new material was compiled the first time it was drawn, and the browser
// waited for each compile on the main thread (266 programs on the old city, about 30 to 110 s
// of frozen page on an Intel laptop GPU). The gate compiles new materials ahead of the draw and,
// while a shader is still being built by the driver (KHR_parallel_shader_compile), leaves that
// object out of the frame. The city appears at once and fills in as shaders finish.
// Without the extension it lets a few new shaders through per frame, so the page stays responsive.
// ?gate=0 turns it off for comparison.
export function installShaderGate(renderer, opts = {}) {
  try { if (/[?&#]gate=0\b/.test(location.search + location.hash)) return null; } catch (e) {}
  const props = renderer.properties;
  const parallel = !!renderer.extensions.get("KHR_parallel_shader_compile");
  const perFrame = opts.perFrame || (parallel ? Infinity : 6);
  const origRender = renderer.render.bind(renderer);
  const hidden = [], fresh = [], shown = new WeakSet();
  let tick = 0, doneTick = -1, revealed = 0;
  const stats = { parallel, hiddenNow: 0, compiled: 0, firstFull: 0 };
  const t0 = performance.now();
  (function loop() { tick++; requestAnimationFrame(loop); })();

  // null = never compiled, false = compiling, true = ready
  function state(m) {
    // once shown, a material stays shown (some materials bump .version every frame, e.g. blinking lights)
    if (m.__gReady !== undefined) return true;
    const pp = props.get(m);
    if (!pp.programs || m.__gSeen !== m.version) return null;
    let nNew = 0;
    for (const p of pp.programs.values()) { if (!p.isReady()) return false; if (!shown.has(p)) nNew++; }
    // without the extension the first draw still waits for the compile: let only a few new programs through per frame
    if (nNew && revealed >= perFrame) return false;
    revealed += nNew;
    for (const p of pp.programs.values()) shown.add(p);
    m.__gReady = m.version;
    return true;
  }

  const fakeRoot = { traverse(cb) { for (const o of fresh) cb(o); }, traverseVisible() {} };

  function check(scene, camera) {
    doneTick = tick;
    hidden.length = 0; fresh.length = 0; revealed = 0;
    scene.traverseVisible((o) => {
      const mat = o.material;
      if (!mat || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      let st = true;
      if (Array.isArray(mat)) {
        for (const m of mat) { const s = state(m); if (s === null) st = null; else if (s === false && st === true) st = false; }
      } else st = state(mat);
      if (st === null) { fresh.push(o); hidden.push(o); }
      else if (st === false) hidden.push(o);
    });
    if (fresh.length) {
      try {
        renderer.compile(fakeRoot, camera, scene);
        stats.compiled += fresh.length;
        for (const o of fresh) for (const m of [].concat(o.material)) if (m) m.__gSeen = m.version;
      } catch (e) { hidden.length = 0; }
    }
    stats.hiddenNow = hidden.length;
    if (!hidden.length && !stats.firstFull) stats.firstFull = Math.round(performance.now() - t0);
  }

  renderer.render = function (scene, camera) {
    if (!scene || !scene.isScene || !camera) return origRender(scene, camera);
    if (doneTick !== tick) check(scene, camera);
    if (!hidden.length) return origRender(scene, camera);
    for (const o of hidden) o.visible = false;
    try { return origRender(scene, camera); }
    finally { for (const o of hidden) o.visible = true; }
  };
  window.__shaderGate = stats;
  return stats;
}

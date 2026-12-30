// The six visual layers. Each lives in fx/<name>.js and is optional.
// ?layers=N loads layers 1..N only (0 = none), for comparison shots. Default: all.
export function wadaLayers(ctx) {
  const names = ["detail", "surfaces", "reflect", "bloom", "fog", "grade"];
  const q = new URLSearchParams(location.search);
  const top = q.has("layers") ? Math.max(0, Math.min(6, +q.get("layers") || 0)) : 6;
  const mods = [];
  let last = 0, shown = false;
  names.slice(0, top).forEach((name, i) => {
    import("./fx/" + name + ".js?v=45")
      .then((m) => { mods[i] = m.default(ctx); })
      .catch((e) => console.warn("layer " + name + " not loaded:", e.message));
  });
  return {
    frame(t) {
      const dt = Math.min(0.1, t - last);
      last = t;
      const ready = shown || (shown = !!document.getElementById("loader")?.classList.contains("done"));
      mods.forEach((m, i) => {
        if (!m?.frame || m.off) return;
        try { m.frame(t, dt, ready); } catch (e) { m.off = true; console.error("layer " + names[i] + ":", e); }
      });
    },
    // returns true if a layer drew the frame itself
    render() {
      const chain = mods.filter((m) => m?.render && !m.off);
      if (!chain.length) return false;
      let next = () => ctx.renderer.render(ctx.scene, ctx.camera);
      for (const m of chain) {
        const inner = next;
        next = () => m.render(inner);
      }
      try { next(); } catch (e) {
        chain.forEach((m) => (m.off = true));
        ctx.renderer.setRenderTarget(null);
        console.error("layer render:", e);
        return false;
      }
      return true;
    },
  };
}

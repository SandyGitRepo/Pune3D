// Shared pieces for the v50 places (tools/newplace): stalls, bikes, lamp posts, railings, rubble walls, fort walls
// with merlons and round bastions, drifting mist sheets, scrolling water. All in world coordinates.
import { Geo, M4 } from "./heritage_kit.js?v=51.3";
const { T: Tr, RY, RX } = M4;

export const ground = (x, z) => { const f = window.__groundH; const h = f ? f(x, z) : 0; return Number.isFinite(h) ? h : 0; };

export function waterLevels(place) {
  try { const x = new XMLHttpRequest(); x.open("GET", `terrain/${place}_terrain.json`, false); x.send(); if (x.status === 200) return JSON.parse(x.responseText).water_levels || []; } catch {}
  return [];
}

// colour materials registered once per place: tarps, bikes, pipes, tin
export function stdMats(T, mats) {
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("tin", { color: 0x8e9597, roughness: 0.42, metalness: 0.7, side: T.DoubleSide });
  reg("greyPipe", { color: 0x9aa09c, roughness: 0.45, metalness: 0.6 });
  reg("yellowPipe", { color: 0xd9b21f, roughness: 0.5, metalness: 0.3 });
  reg("asphalt", { color: 0x4b4945, roughness: 0.95 });
  reg("concrete", { color: 0xc9c4b8, roughness: 0.9 });
  reg("whitePaint", { color: 0xf2f0ea, roughness: 0.6 });
  [0x1f5fa8, 0xc23b22, 0x2f7d3a, 0xe0a21c, 0x6b3fa0].forEach((c, i) => reg("tarp" + i, { color: c, roughness: 0.8, side: T.DoubleSide }));
  [0x1a1a1a, 0x8a1010, 0x16357a, 0xd0d0d0].forEach((c, i) => reg("bike" + i, { color: c, roughness: 0.4, metalness: 0.5 }));
}

export function stall(b, x, z, rot, k = 0) {
  const g = ground(x, z);
  b.with([Tr(x, g, z), RY(rot)], () => {
    for (const [px, pz] of [[-2.6, -1.8], [2.6, -1.8], [-2.6, 1.8], [2.6, 1.8]]) b.add("greyPipe", Geo.prism(0.05, 0.05, pz < 0 ? 2.9 : 2.5, 6), Tr(px, 0, pz));
    b.add("tin", Geo.loft([[[-3, 2.95, -2.2], [-3, 2.45, 2.2]], [[3, 2.95, -2.2], [3, 2.45, 2.2]]], { closed: false }));
    b.add("tarp" + (k % 5), Geo.loft([[[-2.65, 2.85, 1.85], [-2.65, 1.6, 1.95]], [[2.65, 2.85, 1.85], [2.65, 1.6, 1.95]]], { closed: false }));
    b.box("teak", 4.4, 0.95, 0.8, Tr(0, 0, -1.2)); b.box("concrete", 4.4, 0.06, 0.9, Tr(0, 0.95, -1.2));
    b.box("greyPipe", 0.6, 0.35, 0.6, Tr(-1.4, 0.95, -1.2));
    b.box("lamp", 0.5, 0.18, 0.18, Tr(0, 2.6, -1.6));
    for (let c = 0; c < 4; c++) b.box("tarp" + ((k + c + 1) % 5), 0.45, 0.45, 0.45, Tr(-1.6 + c * 1.1, 0, 0.9));
  });
}

export function bike(b, x, z, rot, k = 0) {
  const g = ground(x, z), c = "bike" + (k % 4);
  b.with([Tr(x, g, z), RY(rot)], () => {
    for (const wx of [-0.65, 0.65]) b.add("black", Geo.prism(0.3, 0.3, 0.08, 10), Tr(wx, 0.3, 0), RX(Math.PI / 2), Tr(0, -0.04, 0));
    b.box(c, 1.1, 0.35, 0.3, Tr(0, 0.45, 0)); b.box("black", 0.7, 0.12, 0.28, Tr(-0.1, 0.82, 0)); b.box(c, 0.25, 0.5, 0.2, Tr(0.55, 0.55, 0));
    b.box("greyPipe", 0.05, 0.05, 0.7, Tr(0.62, 1.05, 0));
  });
}

export function lampPost(b, x, z, h = 6.5, y) {
  const g = y ?? ground(x, z);
  b.add("black", Geo.lathe([[0.14, 0], [0.14, 0.35], [0.08, 0.45], [0.06, 0.6], [0.055, h], [0.1, h + 0.1]], 8), Tr(x, g, z));
  b.add("lamp", Geo.lathe([[0.02, 0], [0.22, 0.05], [0.24, 0.3], [0.02, 0.45]], 8), Tr(x, g + h + 0.1, z));
}

// pipe railing along a polyline of [x,z] (posts every ~2.5 m), following the ground
export function railing(b, key, pts, h = 1.0, step = 2.5) {
  const top = [], mid = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step));
    for (let k = 0; k < n; k++) { const f = k / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, g = ground(x, z); top.push([x, g + h, z]); mid.push([x, g + h * 0.55, z]); b.add(key, Geo.prism(0.045, 0.045, h, 6), Tr(x, g, z)); }
  }
  const [xl, zl] = pts[pts.length - 1]; const gl = ground(xl, zl); top.push([xl, gl + h, zl]); mid.push([xl, gl + h * 0.55, zl]);
  b.add(key, Geo.tube(top, 0.045, 6)); b.add(key, Geo.tube(mid, 0.04, 6));
}

// basalt fort wall along a closed/open ring [[x,z]...]: battered wall on the ground, walkway, rounded merlons,
// round bastions where the ring turns. Heights follow the ground (sunk 3 m so it never floats on slopes).
export function fortWall(b, ring, { h = 5, t = 2.4, merlon = 2.3, closed = true, bastionTurn = 0.45, skip = () => false, hi = true, key = "basalt", capKey = "basaltRough" } = {}) {
  const pts = closed ? [...ring, ring[0]] : ring;
  const P = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 4));
    for (let k = 0; k < n; k++) P.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]);
  }
  P.push(pts[pts.length - 1]);
  // running top height: the ground, smoothed along the wall so the parapet line does not jitter
  const gy = P.map(([x, z]) => ground(x, z));
  const sm = gy.map((_, i) => { let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const j = Math.min(gy.length - 1, Math.max(0, i + k)); s += gy[j]; w++; } return s / w; });
  let run = [];
  const flush = () => {
    if (run.length < 2) { run = []; return; }
    const out = [], inn = [], out0 = [], inn0 = [];
    for (const i of run) {
      const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      const [x, z] = P[i], top = Math.max(sm[i], gy[i]) + h, base = Math.min(gy[i], sm[i]) - 3;
      out.push([x + nx * t / 2 + nx * 0.6, base, z + nz * t / 2 + nz * 0.6]); out0.push([x + nx * t / 2, top, z + nz * t / 2]);
      inn.push([x - nx * t / 2, base, z - nz * t / 2]); inn0.push([x - nx * t / 2, top - 1.1, z - nz * t / 2]);
    }
    b.add(key, Geo.loft([out, out0], { closed: false, smooth: false }));
    b.add(key, Geo.loft([inn0, inn], { closed: false, smooth: false }));
    b.add(capKey, Geo.loft([out0, inn0], { closed: false, smooth: false }));
    // merlons on the outer edge
    if (hi) {
      let acc = 0;
      for (let k = 0; k < run.length - 1; k++) {
        const i = run[k], [x0, z0] = P[i], [x1, z1] = P[run[k + 1]], L = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(-(z1 - z0), x1 - x0);
        for (let s = merlon - (acc % merlon); s < L; s += merlon) {
          const f = s / L, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, top = Math.max(sm[i], gy[i]) + h, l = L || 1;
          const nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
          b.add(key, Geo.prism(0.55, 0.5, 0.75, 8, { cap: false }), Tr(x + nx * (t / 2 - 0.35), top - 0.02, z + nz * (t / 2 - 0.35)), RY(r));
          b.add(capKey, Geo.lathe([[0.5, 0], [0.38, 0.22], [0.001, 0.36]], 8), Tr(x + nx * (t / 2 - 0.35), top + 0.72, z + nz * (t / 2 - 0.35)));
        }
        acc += L;
      }
    }
    run = [];
  };
  for (let i = 0; i < P.length; i++) { if (skip(P[i][0], P[i][1])) flush(); else run.push(i); }
  flush();
  // bastions where the outline turns sharply
  for (let i = 0; i < pts.length - (closed ? 1 : 2); i++) {
    const a = pts[(i - 1 + pts.length - 1) % (pts.length - 1)], p = pts[i], c = pts[i + 1];
    if (!closed && i === 0) continue;
    const t1 = Math.atan2(p[1] - a[1], p[0] - a[0]), t2 = Math.atan2(c[1] - p[1], c[0] - p[0]);
    let d = Math.abs(t2 - t1); if (d > Math.PI) d = 2 * Math.PI - d;
    if (d < bastionTurn || skip(p[0], p[1])) continue;
    const g = ground(p[0], p[1]), R = 4.2 + (i % 3) * 0.6;
    b.add(key, Geo.lathe([[R + 0.7, -4], [R, h + 1.2], [R + 0.12, h + 1.25], [R + 0.12, h + 1.5]], hi ? 20 : 10), Tr(p[0], g, p[1]));
    b.add(capKey, Geo.lathe([[R, 0], [0.001, 0]], hi ? 20 : 10), Tr(p[0], g + h + 1.2, p[1]));
    if (hi) for (let m = 0; m < 12; m++) { const an = (m / 12) * Math.PI * 2; b.add(capKey, Geo.lathe([[0.45, 0], [0.45, 0.6], [0.3, 0.85], [0.001, 0.95]], 8), Tr(p[0] + Math.cos(an) * (R - 0.3), g + h + 1.5, p[1] + Math.sin(an) * (R - 0.3))); }
  }
}

// soft cloud/mist texture (alpha), shared
let MIST = null;
export function mistTexture(T) {
  if (MIST) return MIST;
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
  g.clearRect(0, 0, 512, 512);
  for (let k = 0; k < 220; k++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 120;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.18 + Math.random() * 0.3})`); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.save(); g.translate(ox, oy); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); }
  }
  MIST = new T.CanvasTexture(c); MIST.wrapS = MIST.wrapT = T.RepeatWrapping; MIST.colorSpace = T.SRGBColorSpace;
  return MIST;
}
// stacked drifting mist sheets (valley fog). Returns a Group (not merged; each sheet scrolls its own texture)
export function mistLayers(T, { cx = 0, cz = 0, size = 2600, levels = [-260, -230, -200], opacity = 0.55, tint = 0xf2efe8, speed = 0.004 } = {}) {
  const grp = new T.Group(); grp.name = "Mist_Layers";
  levels.forEach((y, i) => {
    const tex = mistTexture(T).clone(); tex.needsUpdate = true; tex.repeat.set(2.5 + i, 2.5 + i); tex.offset.set(Math.random(), Math.random());
    // only the bundled classes are passed in (no MeshBasicMaterial/PlaneGeometry): an unlit-looking standard material
    const m = new T.MeshStandardMaterial({ map: tex, transparent: true, opacity: opacity * (1 - i * 0.18), depthWrite: false, color: 0x000000, emissive: tint, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 1, side: T.DoubleSide });
    const geo = new T.BufferGeometry(), h = size / 2;
    geo.setAttribute("position", new T.Float32BufferAttribute([-h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h], 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(cx, y, cz); mesh.renderOrder = 5; mesh.castShadow = false; mesh.receiveShadow = false;
    let last = performance.now();
    mesh.onBeforeRender = () => { const t = performance.now(); const dt = (t - last) / 1000; last = t; tex.offset.x += dt * speed * (1 + i * 0.4); tex.offset.y += dt * speed * 0.3; };
    grp.add(mesh);
  });
  return grp;
}

export function scrollingFoam(T, mats, key = "foam") {
  const fc = document.createElement("canvas"); fc.width = 256; fc.height = 512;
  const g = fc.getContext("2d"); g.fillStyle = "rgba(235,242,245,0.55)"; g.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 900; k++) { const x = Math.random() * 256, y = Math.random() * 512, l = 20 + Math.random() * 90; g.strokeStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 6, y + l); g.stroke(); }
  const tex = new T.CanvasTexture(fc); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace;
  const m = new T.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.92, roughness: 0.35, emissive: 0x9fb4bb, emissiveIntensity: 0.18, depthWrite: false, side: T.DoubleSide });
  mats.register(key, m);
  return tex;
}

// a seeded random source, so a place builds the same every time
export function seeded(s = 7) { let v = s; return () => ((v = (v * 16807) % 2147483647) / 2147483647); }
// a clump of bamboo culms with drooping leaf tufts (keys "bamboo", "bambooLeaf"); skip(x,z) drops a culm
export function bambooClump(b, rnd, cx, cz, r, n, skip = () => false, hMin = 8, hVar = 4) {
  for (let k = 0; k < n; k++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (skip(x, z)) continue;
    const h = hMin + rnd() * hVar, lean = (d / r) * 0.14, g = ground(x, z);
    const top = [x + Math.cos(a) * lean * h, g + h, z + Math.sin(a) * lean * h];
    b.add("bamboo", Geo.tube([[x, g - 0.2, z], [x + Math.cos(a) * lean * h * 0.4, g + h * 0.5, z + Math.sin(a) * lean * h * 0.4], top], 0.05 + rnd() * 0.03, 4));
    for (let l = 0; l < 6; l++) { // narrow drooping leaf sprays, small enough to read as foliage up close
      const f = 0.42 + l * 0.095, px = x + (top[0] - x) * f, py = g + h * f, pz = z + (top[2] - z) * f;
      b.add("bambooLeaf", Geo.lathe([[0.001, 0.05], [0.3, -0.12], [0.16, -0.5], [0.001, -0.62]], 4), Tr(px + Math.sin(l * 2.1 + k) * 0.45, py, pz + Math.cos(l * 1.7 + k) * 0.45), RY(rnd() * 6), M4.RZ((rnd() - 0.5) * 1.2), M4.S(1.7, 0.9, 0.6));
    }
  }
}
// a rounded basalt boulder sitting a little into the ground
export function boulder(b, key, x, z, r, rot = 0, y) {
  const g = y ?? ground(x, z);
  b.add(key, Geo.lathe([[r, 0], [r * 1.1, r * 0.4], [r * 0.75, r * 0.85], [0.001, r]], 7), Tr(x, g - r * 0.25, z), RY(rot), M4.S(1.25, 0.75, 0.95));
}

// a deepmal: the tapering stone lamp tower of Maharashtra temple courts, with rows of lamp brackets
export function deepmal(b, key, x, y, z, h = 6.5, lampKey = "lamp") {
  b.with([Tr(x, y, z)], () => {
    b.add(key, Geo.prism(0.9, 0.95, 0.6, 8)); b.add(key, Geo.prism(0.75, 0.8, 0.3, 8), Tr(0, 0.6, 0));
    b.add(key, Geo.lathe([[0.55, 0.9], [0.42, h * 0.55], [0.3, h * 0.92], [0.42, h], [0.2, h + 0.3], [0.001, h + 0.55]], 12));
    const rows = Math.round(h / 0.62);
    for (let r = 0; r < rows; r++) {
      const yy = 1.2 + r * ((h - 1.4) / rows), rad = 0.55 - (0.25 * yy) / h, n = 8;
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + (r % 2) * 0.39; b.add(key, Geo.prism(0.07, 0.05, 0.1, 4), Tr(Math.cos(a) * (rad + 0.12), yy, Math.sin(a) * (rad + 0.12))); if (r % 3 === 0) b.add(lampKey, Geo.prism(0.04, 0.03, 0.06, 4), Tr(Math.cos(a) * (rad + 0.16), yy + 0.1, Math.sin(a) * (rad + 0.16))); }
    }
  });
}
// a frangipani (chafa) tree: short forked grey trunk, thick upturned branches, leaf rosettes and white flowers
export function frangipani(b, rnd, x, z, s = 1, y) {
  const g = y ?? ground(x, z);
  b.with([Tr(x, g, z), M4.S(s, s, s)], () => {
    b.add("chafaBark", Geo.tube([[0, -0.2, 0], [0.05, 1.2, 0.02]], 0.16, 6));
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + rnd() * 0.5, l = 1.3 + rnd() * 0.8, ex = Math.cos(a) * l, ez = Math.sin(a) * l;
      b.add("chafaBark", Geo.tube([[0.05, 1.2, 0.02], [ex * 0.6, 1.7 + rnd() * 0.3, ez * 0.6], [ex, 2.5 + rnd() * 0.6, ez]], 0.09, 5));
      const tip = [ex, 2.55 + rnd() * 0.5, ez];
      b.add("chafaLeaf", Geo.lathe([[0.001, 0], [0.75, 0.25], [0.5, 0.5], [0.001, 0.55]], 7), Tr(tip[0], tip[1], tip[2]));
      for (let f = 0; f < 4; f++) b.add("chafaFlower", Geo.lathe([[0.001, 0], [0.12, 0.05], [0.001, 0.1]], 5), Tr(tip[0] + Math.cos(f * 1.6) * 0.3, tip[1] + 0.5, tip[2] + Math.sin(f * 1.6) * 0.3));
    }
  });
}

// Kalyani Nagar street level (v51.5): the main avenues made to look like the real place instead of bare
// asphalt between plain blocks. Planned from the map by tools/kalyani_streets/plan.py into kalyani_streets.json:
//  - raised paver footpaths with black-and-white painted kerbs on both sides of every avenue;
//  - compound walls along the residential plots (plastered, stone or grille-topped, with pilasters and coping),
//    society gates with granite or plastered pillars, pillar lamps, sliding grille gates, name boards and guard
//    cabins, bougainvillea spilling over the walls (the look of Kalyani Nagar's lanes);
//  - shopfronts on the commercial fronts (Central Avenue, North Main Road, Nagar Road...): glazed fronts with
//    aluminium mullions, a fascia board with the shop's name from the map labels, a steel canopy with a light
//    strip, a plinth with a step, and a paved forecourt to the footpath;
//  - street lamps along the avenues. (The avenue trees are planted by trees/city_hook.js, STREET_TREES.kalyani.)
// Kept cheap for integrated graphics: everything is merged per material into a few meshes per 400 m chunk, the
// iron grilles are alpha-tested textures (2 triangles a panel) and every sign shares one canvas atlas.
// Generic society names only: no private owner's name appears. World coordinates (metres, north = -z).
import { Builder, Geo, M4, createMaterials, rng } from "./heritage_kit.js?v=51.3";

const { T: Tr, RY } = M4;
const PI = Math.PI;
const SANS = '"Inter", "Segoe UI", Arial, sans-serif';
const DEV = '"Noto Sans Devanagari", "Mangal", sans-serif';

function canvasTex(T, w, h, draw, repeat = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
  return t;
}
const name0 = (x, z, k) => `${x.toFixed(1)},${z.toFixed(1)},${k}`;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export function buildKalyaniStreets(T, { quality = 1, groundH, data } = {}) {
  const gh = (x, z) => { const h = groundH ? groundH(x, z) : 0; return Number.isFinite(h) ? h : 0; };
  const mats = createMaterials(T, { quality });
  const fast = !!(window.__quality && window.__quality.fast) || quality < 1;
  const std = (o) => new T.MeshStandardMaterial(o);
  const reg = (k, m) => mats.register(k, m);
  const R = rng(5151);

  // ---------------------------------------------------------------- materials (canvas only)
  const paverTex = canvasTex(T, 256, 256, (g, w, h) => {
    g.fillStyle = "#8d8a84"; g.fillRect(0, 0, w, h);
    const cols = ["#9b968e", "#a9705d", "#b8a063", "#8a857d", "#96604f"];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) {
      const x = i * 64 + (j % 2) * 32, y = j * 32;
      g.fillStyle = cols[(i * 7 + j * 3 + (j >> 1)) % 5];
      g.fillRect(x + 2, y + 2, 60, 28); g.fillRect(x - 256 + 2, y + 2, 60, 28);
    }
    for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.07})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  reg("paver", std({ map: paverTex, roughness: 0.92 }));
  const kerbTex = canvasTex(T, 64, 8, (g) => { g.fillStyle = "#1d1d1d"; g.fillRect(0, 0, 32, 8); g.fillStyle = "#e9e6dd"; g.fillRect(32, 0, 32, 8); });
  reg("kerb", std({ map: kerbTex, roughness: 0.8 }));
  reg("concrete", std({ color: 0xa8a39a, roughness: 0.95 }));
  const medTex = canvasTex(T, 64, 64, (g, w, h) => { g.fillStyle = "#f1efe8"; g.fillRect(0, 0, w, h); g.fillStyle = "#4a4d52"; g.fillRect(0, h * 0.42, w, h * 0.2); g.fillStyle = "rgba(60,50,40,0.25)"; g.fillRect(0, h - 8, w, 8); });
  reg("medianWall", std({ map: medTex, roughness: 0.8 }));
  const topTex = canvasTex(T, 128, 128, (g, w, h) => { g.fillStyle = "#3d4a26"; g.fillRect(0, 0, w, h); for (let k = 0; k < 500; k++) { const v = Math.random(); g.fillStyle = v < 0.5 ? "#2f5a25" : v < 0.85 ? "#4d7a2e" : "#6b4b32"; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 0, 7); g.fill(); } });
  reg("medianTop", std({ map: topTex, roughness: 0.95 }));
  const plaster = (hex) => { const t = canvasTex(T, 128, 128, (g, w, h) => { g.fillStyle = hex; g.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.fillStyle = "rgba(60,50,40,0.10)"; g.fillRect(0, h - 14, w, 14); }); return std({ map: t, roughness: 0.9 }); };
  reg("wall0", plaster("#e9dfc6")); reg("wall1", plaster("#efe6b8")); reg("wall2", plaster("#eeeeea")); reg("wall3", plaster("#dcae97"));
  const stoneTex = canvasTex(T, 128, 128, (g, w, h) => { g.fillStyle = "#6f6a63"; g.fillRect(0, 0, w, h); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const v = 90 + Math.random() * 40 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 12})`; g.fillRect(i * 32 + (j % 2) * 16 + 1, j * 21 + 1, 30, 19); } });
  reg("stoneWall", std({ map: stoneTex, roughness: 0.95 }));
  reg("coping", std({ color: 0xcfcac0, roughness: 0.7 }));
  const grilleTex = canvasTex(T, 128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = "#1b1d1f";
    for (let i = 0; i < 8; i++) g.fillRect(i * 16 + 6, 0, 4, h);
    g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6); g.fillRect(0, h / 2 - 2, w, 4);
    g.beginPath(); for (let i = 0; i < 8; i++) { g.moveTo(i * 16 + 8, h / 2); g.arc(i * 16 + 8, h / 2 - 14, 6, 0, PI * 2); } g.lineWidth = 3; g.strokeStyle = "#1b1d1f"; g.stroke();
  });
  reg("grille", std({ map: grilleTex, alphaTest: 0.5, transparent: false, side: T.DoubleSide, roughness: 0.5, metalness: 0.6 }));
  reg("granite", std({ color: 0x2c2b2d, roughness: 0.25, metalness: 0.1 }));
  reg("lampPole", std({ color: 0x41504b, roughness: 0.6, metalness: 0.5 }));
  reg("lampHead", mats.nightOf(std({ color: 0xf2efe4, emissive: 0xffd9a0, emissiveIntensity: 0.1, roughness: 0.3 }), 0.1, 2.2));
  reg("pillarLamp", mats.nightOf(std({ color: 0xfbf3da, emissive: 0xffe2b0, emissiveIntensity: 0.1, roughness: 0.2 }), 0.1, 1.8));
  reg("bougain", std({ color: 0xc2197c, roughness: 0.8 }));
  reg("bougainLeaf", std({ color: 0x2f6a2c, roughness: 0.85 }));
  reg("shopGlass", mats.nightOf(std({ color: 0x51626f, roughness: 0.1, metalness: 0.45, emissive: 0xfff0d2, emissiveIntensity: 0.12 }), 0.12, 1.1));
  reg("alu", std({ color: 0x8c9096, roughness: 0.35, metalness: 0.8 }));
  reg("canopy", std({ color: 0xd9dcdf, roughness: 0.5, metalness: 0.4 }));
  reg("strip", mats.nightOf(std({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 0.2 }), 0.2, 2.5));
  reg("fasciaBack", std({ color: 0x2b2d30, roughness: 0.6 }));
  reg("cabin", plaster("#f1ede2"));
  reg("cabinRoof", std({ color: 0x9a3b2c, roughness: 0.8 }));
  reg("cabinGlass", std({ color: 0x35526a, roughness: 0.1, metalness: 0.5 }));

  // ---------------------------------------------------------------- one atlas for every sign (512 x 64 slots)
  const AW = 2048, AH = 2048, SW = 512, SH = 64, COLS = AW / SW, ROWS = AH / SH;
  const atlas = document.createElement("canvas"); atlas.width = AW; atlas.height = AH;
  const ag = atlas.getContext("2d");
  const slots = new Map();
  const PAL = [["#0f3d5e", "#ffffff"], ["#7a1020", "#ffe9a8"], ["#f4f1e8", "#8a1a1a"], ["#14532d", "#f7f3e3"], ["#1f1f22", "#e8c770"],
    ["#f2c230", "#1b1b1b"], ["#ffffff", "#0c3f7a"], ["#5b2a86", "#ffffff"], ["#c0392b", "#ffffff"], ["#e6e1d3", "#2c3e50"]];
  const slot = (text, kind) => {
    const key = kind + "|" + text;
    if (slots.has(key)) return slots.get(key);
    const n = slots.size;
    if (n >= COLS * ROWS) return slots.get(slots.keys().next().value);
    const x = (n % COLS) * SW, y = Math.floor(n / COLS) * SH;
    if (kind === "soc") {
      ag.fillStyle = "#f3efe4"; ag.fillRect(x, y, SW, SH); ag.strokeStyle = "#6b5a3a"; ag.lineWidth = 4; ag.strokeRect(x + 3, y + 3, SW - 6, SH - 6);
      ag.fillStyle = "#3a2a18";
    } else {
      const [bg, fg] = PAL[hash(text) % PAL.length];
      ag.fillStyle = bg; ag.fillRect(x, y, SW, SH); ag.fillStyle = fg;
    }
    let px = 40; ag.font = `bold ${px}px ${SANS}`; ag.textAlign = "center"; ag.textBaseline = "middle";
    while (ag.measureText(text).width > SW - 24 && px > 14) { px -= 2; ag.font = `bold ${px}px ${SANS}`; }
    ag.fillText(text, x + SW / 2, y + SH / 2 + 2);
    const uvr = [x / AW, 1 - (y + SH) / AH, (x + SW) / AW, 1 - y / AH];
    slots.set(key, uvr); return uvr;
  };
  void DEV;
  const signPanel = (w, h, uvr) => { const g = Geo.panel(w, h); for (let k = 0; k < g.u.length; k += 2) { g.u[k] = uvr[0] + g.u[k] * (uvr[2] - uvr[0]); g.u[k + 1] = uvr[1] + g.u[k + 1] * (uvr[3] - uvr[1]); } return g; };

  // ---------------------------------------------------------------- builders per 400 m chunk (so culling works)
  // far set (footpaths, wall bodies, shop glass and fascias) in 400 m chunks, always shown; near set (lamps, gates,
  // grilles, pilasters, bougainvillea, shop details and signs) in 200 m chunks, shown only near the camera
  const builders = new Map();
  const B = (x, z, near = false) => { const CH = near ? 200 : 1200; const k = (near ? "n" : "f") + "|" + Math.floor(x / CH) + "," + Math.floor(z / CH); let b = builders.get(k); if (!b) builders.set(k, (b = new Builder())); return b; };
  const quad = (b, key, a, c, d, e, n, ua, uc, ud, ue) => {
    // wind the quad so its front face looks along n
    const x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2];
    const gx = y1 * z2 - z1 * y2, gy = z1 * x2 - x1 * z2, gz = x1 * y2 - y1 * x2;
    const i = gx * n[0] + gy * n[1] + gz * n[2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    b.add(key, { p: [...a, ...c, ...d, ...e], n: [...n, ...n, ...n, ...n], u: [...ua, ...uc, ...ud, ...ue], i });
  };

  // ---------------------------------------------------------------- footpaths and kerbs
  const TOP = 0.15;
  for (const [ax, az, bx, bz, nx, nz, w] of data.paths) {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    const n = Math.max(1, Math.round(L / 6)), st = L / n, b = B(ax, az);
    // footpath pieces follow the ground; u along, v across in metres
    let s0 = hash(ax.toFixed(1)) % 7;
    for (let k = 0; k < n; k++) {
      const p0 = [ax + ux * st * k, az + uz * st * k], p1 = [ax + ux * st * (k + 1), az + uz * st * (k + 1)];
      const o0 = [p0[0] + nx * w, p0[1] + nz * w], o1 = [p1[0] + nx * w, p1[1] + nz * w];
      const h00 = gh(...p0) + TOP, h10 = gh(...p1) + TOP, h01 = gh(...o0) + TOP, h11 = gh(...o1) + TOP;
      const sa = s0 + st * k, sb = sa + st;
      quad(b, "paver", [p0[0], h00, p0[1]], [o0[0], h01, o0[1]], [o1[0], h11, o1[1]], [p1[0], h10, p1[1]], [0, 1, 0], [sa / 1.6, 0], [sa / 1.6, w / 1.6], [sb / 1.6, w / 1.6], [sb / 1.6, 0]);
      // kerb: painted face toward the road and a top strip
      const kx = -nx * 0.02, kz = -nz * 0.02;
      quad(b, "kerb", [p1[0] + kx, h10 + 0.02, p1[1] + kz], [p1[0] + kx, h10 - TOP - 0.1, p1[1] + kz], [p0[0] + kx, h00 - TOP - 0.1, p0[1] + kz], [p0[0] + kx, h00 + 0.02, p0[1] + kz], [-nx, 0, -nz], [sb / 2, 1], [sb / 2, 0], [sa / 2, 0], [sa / 2, 1]);
    }
  }
  // medians: Central Ave's raised planter (white walls, grey band), East/South Ave's wide planter with striped kerb
  // blocks under the Metro viaduct; shrubs on top close up
  for (const [ax, az, bx, bz, w, kind] of data.medians || []) {
    const L = Math.hypot(bx - ax, bz - az); if (L < 1) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, px = -uz * w / 2, pz = ux * w / 2;
    const H = kind ? 0.3 : 0.8, side = kind ? "kerb" : "medianWall";
    const n = Math.max(1, Math.round(L / 6)), st = L / n, b = B(ax, az), bn = B(ax, az, true);
    for (let k = 0; k < n; k++) {
      const p0 = [ax + ux * st * k, az + uz * st * k], p1 = [ax + ux * st * (k + 1), az + uz * st * (k + 1)];
      const y0 = gh(...p0), y1 = gh(...p1), sa = st * k, sb = sa + st;
      for (const sg of [-1, 1]) {
        const a0 = [p0[0] + px * sg, p0[1] + pz * sg], a1 = [p1[0] + px * sg, p1[1] + pz * sg];
        quad(b, side, [a0[0], y0 - 0.1, a0[1]], [a1[0], y1 - 0.1, a1[1]], [a1[0], y1 + H, a1[1]], [a0[0], y0 + H, a0[1]], [px * sg / (w / 2), 0, pz * sg / (w / 2)], [sa / 2, 0], [sb / 2, 0], [sb / 2, 1], [sa / 2, 1]);
      }
      quad(b, "medianTop", [p0[0] - px, y0 + H - 0.05, p0[1] - pz], [p0[0] + px, y0 + H - 0.05, p0[1] + pz], [p1[0] + px, y1 + H - 0.05, p1[1] + pz], [p1[0] - px, y1 + H - 0.05, p1[1] - pz], [0, 1, 0], [0, sa / 2], [w / 2, sa / 2], [w / 2, sb / 2], [0, sb / 2]);
    }
    if (!fast) for (let s = 1; s < L - 0.5; s += kind ? 1.8 : 1.4) {
      const x = ax + ux * s + (R() - 0.5) * (w - 0.6) * -uz, z = az + uz * s + (R() - 0.5) * (w - 0.6) * ux;
      const sz = kind ? 0.9 + R() * 0.7 : 0.6 + R() * 0.4;
      bn.add(R() < 0.15 ? "bougain" : "bougainLeaf", Geo.lathe([[0.001, 0], [0.5 * sz, 0.2 * sz], [0.55 * sz, 0.5 * sz], [0.001, 0.85 * sz]], 6), Tr(x, gh(x, z) + H - 0.1, z));
    }
  }

  // paved forecourts in front of the shops
  for (const q of data.courts) {
    const b = B(q[0][0], q[0][1]);
    const P = q.map(([x, z]) => [x, gh(x, z) + TOP + 0.02, z]);
    quad(b, "paver", P[0], P[3], P[2], P[1], [0, 1, 0], [q[0][0] / 1.6, q[0][1] / 1.6], [q[3][0] / 1.6, q[3][1] / 1.6], [q[2][0] / 1.6, q[2][1] / 1.6], [q[1][0] / 1.6, q[1][1] / 1.6]);
  }

  // ---------------------------------------------------------------- compound walls
  const bush = (b, x, y, z, s) => {
    b.add("bougainLeaf", Geo.lathe ? Geo.lathe([[0.001, 0], [0.55 * s, 0.25 * s], [0.6 * s, 0.6 * s], [0.001, 0.95 * s]], 6) : Geo.box(s, s, s), Tr(x, y - 0.25 * s, z));
    b.add("bougain", Geo.lathe ? Geo.lathe([[0.001, 0], [0.45 * s, 0.2 * s], [0.5 * s, 0.5 * s], [0.001, 0.8 * s]], 5) : Geo.box(s, s, s), Tr(x + 0.15 * s, y - 0.05 * s, z + 0.1 * s));
  };
  for (const [ax, az, bx, bz, nx, nz, style] of data.walls) {
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, rot = Math.atan2(-uz, ux); // RY(rot) maps local +x onto the wall direction
    const n = Math.max(1, Math.round(L / 3)), st = L / n, b = B(ax, az), bn = B(ax, az, true);
    const nf = Math.max(1, Math.round(L / 6)), sf = L / nf;
    const key = style === 2 ? "stoneWall" : "wall" + ((hash(ax.toFixed(0)) >>> 3) % 4);
    const solidH = style === 0 ? 1.8 : style === 2 ? 1.5 : style === 1 ? 0.9 : 1.2;
    const grilleH = style === 1 ? 0.9 : style === 3 ? 0.6 : 0;
    for (let k = 0; k < n; k++) {
      const x = ax + ux * st * (k + 0.5), z = az + uz * st * (k + 0.5);
      const y = Math.min(gh(ax + ux * st * k, az + uz * st * k), gh(ax + ux * st * (k + 1), az + uz * st * (k + 1))) + TOP;
      bn.with([Tr(x, y, z), RY(rot)], () => {
        if (grilleH) bn.add("grille", Geo.panel(st - 0.35, grilleH), Tr(0, solidH + 0.07, 0));
        // pilaster at the start of every panel
        bn.box(style === 2 ? "coping" : key, 0.36, solidH + grilleH + 0.75, 0.36, Tr(-st / 2, -0.6, 0));
        bn.box("coping", 0.44, 0.08, 0.44, Tr(-st / 2, solidH + grilleH + 0.15, 0));
      });
      if (!fast && R() < 0.3) bush(bn, x + nx * 0.35, y + solidH + grilleH * 0.5, z + nz * 0.35, 0.9 + R() * 0.6);
    }
    // far: one 6 m panel = front and back faces and a coping top (6 triangles)
    for (let k = 0; k < nf; k++) {
      const x = ax + ux * sf * (k + 0.5), z = az + uz * sf * (k + 0.5);
      const y = Math.min(gh(ax + ux * sf * k, az + uz * sf * k), gh(ax + ux * sf * (k + 1), az + uz * sf * (k + 1))) + TOP;
      b.with([Tr(x, y, z), RY(rot)], () => {
        b.add(key, Geo.panel(sf, solidH + 0.6), Tr(0, -0.6, 0.115));
        b.add(key, Geo.panel(sf, solidH + 0.6), Tr(0, -0.6, -0.115), RY(PI));
        b.add("coping", Geo.panel(sf, 0.3), Tr(0, solidH, 0.15), M4.RX(-PI / 2));
      });
    }
  }

  // ---------------------------------------------------------------- society gates
  data.gates.forEach(([x, z, rot, ni, kind], gi) => {
    const b = B(x, z, true), y = gh(x, z) + TOP;
    const gran = gi % 3 !== 1;
    b.with([Tr(x, y, z), RY(rot)], () => {
      // local +z points into the plot, -z to the road; the gate spans x -2.2..2.2
      for (const s of [-1, 1]) {
        b.box(gran ? "granite" : "wall2", 0.62, 3.2, 0.62, Tr(s * 2.5, -0.6, 0));
        b.box("coping", 0.78, 0.12, 0.78, Tr(s * 2.5, 2.6, 0));
        b.add("pillarLamp", Geo.lathe([[0.001, 0], [0.16, 0.05], [0.2, 0.25], [0.12, 0.45], [0.001, 0.5]], 8), Tr(s * 2.5, 2.72, 0));
      }
      // sliding grille gate (closed, half open or open)
      const shift = kind === 0 ? 0 : kind === 1 ? 1.8 : 3.6;
      b.add("grille", Geo.panel(4.2, 1.7), Tr(shift, 0.08, 0.05));
      b.box("lampPole", 4.2, 0.08, 0.06, Tr(shift, 1.78, 0.05));
      b.box("lampPole", 4.2, 0.08, 0.06, Tr(shift, 0.04, 0.05));
      // name board on the wall beside the gate, facing the road
      b.add("atlas", signPanel(2.4, 0.3, slot(data.soc[ni % data.soc.length], "soc")), Tr(-3.9, 1.0, -0.13), RY(PI));
      if (kind === 2) {
        // guard cabin just inside
        b.with([Tr(3.9, 0, 2.2)], () => {
          b.box("cabin", 1.6, 2.3, 1.6); b.box("cabinRoof", 2.0, 0.12, 2.0, Tr(0, 2.3, 0));
          b.box("cabinGlass", 1.1, 0.8, 0.02, Tr(0, 1.1, -0.81)); b.box("cabinGlass", 0.02, 0.8, 1.0, Tr(-0.81, 1.1, 0));
        });
      }
      // a concrete ramp over the footpath to the road
      b.box("concrete", 4.4, 0.04, 2.6, Tr(0, 0.012, -1.35));
    });
  });

  // ---------------------------------------------------------------- shopfronts
  for (const [ax, az, bx, bz, nx, nz, names] of data.shops) {
    const L = Math.hypot(bx - ax, bz - az); if (L < 3) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    const rot = Math.atan2(nx, nz); // local +z out to the street, local +x = (cos, -sin) of rot
    const units = Math.max(1, Math.max(Math.ceil(L / 8), Math.min(names.length, Math.floor(L / 3.5))));
    const GEN = ["Cafe", "Pharmacy", "Bakery", "Salon", "Boutique", "Opticians", "Florist", "Mobile Store", "Stationers", "Dry Fruits", "Kirana Stores", "Tailor", "Ice Cream", "Electricals", "Clinic", "Sweets"];
    const uw = L / units;
    for (let k = 0; k < units; k++) {
      const s = (k + 0.5) * uw, x = ax + ux * s, z = az + uz * s;
      const y = Math.max(gh(ax + ux * k * uw, az + uz * k * uw), gh(ax + ux * (k + 1) * uw, az + uz * (k + 1) * uw)) + TOP;
      const b = B(x, z), bn = B(x, z, true), name = k < names.length ? names[k] : GEN[hash(name0(ax, az, k)) % GEN.length];
      b.with([Tr(x, y, z), RY(rot)], () => {
        const w = uw - 0.1;
        b.add("shopGlass", Geo.panel(w - 0.3, 2.7), Tr(0, 0.3, 0.08));
        b.box("fasciaBack", w, 0.95, 0.32, Tr(0, 3.15, 0.16));
      });
      bn.with([Tr(x, y, z), RY(rot)], () => {
        const w = uw - 0.1;
        bn.box("concrete", w, 1.3, 0.9, Tr(0, -1.0, 0.45)); // plinth and step
        bn.box("concrete", w * 0.5, 0.15, 0.35, Tr(0, -0.15, 1.05));
        const nm = Math.max(1, Math.round((w - 0.3) / 1.8));
        for (let j = 0; j <= nm; j++) bn.box("alu", 0.08, 2.75, 0.1, Tr(-(w - 0.3) / 2 + j * ((w - 0.3) / nm), 0.3, 0.08));
        bn.box("alu", w - 0.2, 0.1, 0.12, Tr(0, 2.2, 0.08)); // transom
        bn.add("atlas", signPanel(Math.min(w - 0.1, 0.85 * 8 * 0.9), 0.85, slot(name, "shop")), Tr(0, 3.2, 0.33));
        if (w > 2.5) {
          bn.box("canopy", w, 0.1, 1.3, Tr(0, 3.02, 0.75));
          bn.box("strip", w - 0.4, 0.03, 0.08, Tr(0, 2.99, 1.2));
        }
      });
    }
  }

  // ---------------------------------------------------------------- street lamps
  for (const [x, z, rot] of data.lamps) {
    if (fast && (Math.round(x * 7 + z * 3) & 1)) continue; // every other lamp in Fast mode
    const b = B(x, z, true), y = gh(x, z) + TOP;
    b.with([Tr(x, y, z), RY(rot)], () => {
      b.add("lampPole", Geo.prism(0.11, 0.07, 8.2, 6));
      b.box("lampPole", 0.08, 0.08, 1.6, Tr(0, 8.0, 0.75));
      b.box("lampHead", 0.32, 0.12, 0.6, Tr(0, 7.88, 1.5));
      b.box("lampPole", 0.24, 0.5, 0.24, Tr(0, 0, 0)); // base
    });
  }

  // atlas material (after every slot is painted)
  const at = new T.CanvasTexture(atlas); at.colorSpace = T.SRGBColorSpace; at.anisotropy = 8;
  reg("atlas", mats.nightOf(std({ map: at, roughness: 0.5, emissive: 0xffffff, emissiveMap: at, emissiveIntensity: 0.04 }), 0.04, 0.8));

  const group = new T.Group(); group.name = "HD_KalyaniStreets";
  let tris = 0;
  const near = [];
  for (const [k, b] of builders) {
    const g = b.build(T, (key) => mats.get(key), "KalyaniStreets_" + k); group.add(g); tris += b.tris;
    for (const m of g.children) m.castShadow = false; // flat or small parts: skip the shadow pass (receive only)
    if (k[0] === "n") {
      const [i, j] = k.slice(2).split(",").map(Number);
      g.userData.c = [(i + 0.5) * 200, (j + 0.5) * 200]; near.push(g);
    }
  }
  // near detail only within reach of the camera (shorter in Fast mode), and never from high aerial views
  const NEAR = fast ? 170 : 260, HIGH = fast ? 40 : 80;
  let frame = 0;
  const tick = () => {
    if (!group.parent) return;
    requestAnimationFrame(tick);
    if (frame++ % 10) return;
    const cam = window.__placeHD && window.__placeHD.camera; if (!cam) return;
    const p = cam.position;
    const gy = gh(p.x, p.z);
    for (const g of near) {
      const d = Math.hypot(p.x - g.userData.c[0], p.z - g.userData.c[1]) - 141;
      g.visible = d < NEAR && p.y - gy < HIGH;
    }
  };
  requestAnimationFrame(tick);
  return { group, mats, tris };
}

// The street plan is a data file, so the streets are built once it arrives; the group is added to the scene at once.
export function buildKalyaniStreetsAsync(T, { quality = 1, groundH, url } = {}) {
  const group = new T.Group(); group.name = "HD_KalyaniStreetsRoot";
  let inner = null, night = 0;
  const mats = { setNight(n) { night = n; if (inner) inner.mats.setNight(n); } };
  try { if (new URLSearchParams(location.search).get("kst") === "0") return { group, mats, tris: 0 }; } catch {}
  fetch(url).then((r) => r.json()).then((data) => {
    const t0 = performance.now();
    inner = buildKalyaniStreets(T, { quality, groundH, data });
    inner.mats.setNight(night);
    group.add(inner.group);
    try { const r = window.__renderer; if (r) r.shadowMap.needsUpdate = true; } catch {}
    console.info(`landmarks: Kalyani Nagar streets HD built, ${Math.round(inner.tris / 1000)}k triangles, ${Math.round(performance.now() - t0)} ms`);
  }).catch((e) => console.warn("Kalyani streets skipped:", e));
  return { group, mats, tris: 0 };
}

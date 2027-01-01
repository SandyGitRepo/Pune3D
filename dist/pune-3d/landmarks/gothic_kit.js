// Gothic / colonial building kit (v49): the 19th-century public buildings of Pune (Sassoon Hospital, Ohel David
// "Lal Deool", Council Hall, COEP, Fergusson College, St Mary's Church). Each building is a set of ranges (blocks
// with a bay system of pointed-arch windows or open arcades, buttresses, string courses, steep tile roofs with cross
// gables, or battlemented parapets) and towers (stages of lancets, clock faces, spires, pinnacles, turrets).
// All parts are given in the place's world x/z (metres); y is relative to the building's ground.
import { Builder, Geo, M4, createMaterials, pointedArch, rectOpening } from "./heritage_kit.js?v=51.3";
import { balustrade } from "./temple_kit.js?v=47.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;

function textCanvas(T, w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
function drawClock(bg) {
  return (ctx, w) => {
    const r = w / 2;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = "#f7f3e8"; ctx.beginPath(); ctx.arc(r, r, r * 0.97, 0, 2 * PI); ctx.fill();
    ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.arc(r, r, r * 0.9, 0, 2 * PI); ctx.stroke();
    ctx.fillStyle = "#1a1a1a"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${Math.round(r * 0.2)}px Georgia, serif`;
    const rn = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; ctx.fillText(rn[k], r + Math.sin(a) * r * 0.7, r - Math.cos(a) * r * 0.7); }
    ctx.lineCap = "round";
    ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.moveTo(r, r); ctx.lineTo(r + Math.sin(-PI / 3) * r * 0.45, r - Math.cos(-PI / 3) * r * 0.45); ctx.stroke();
    ctx.lineWidth = r * 0.04; ctx.beginPath(); ctx.moveTo(r, r); ctx.lineTo(r + Math.sin(PI / 3) * r * 0.66, r - Math.cos(PI / 3) * r * 0.66); ctx.stroke();
  };
}
function drawRose(ctx, w) { // stained-glass rose: petals in deep blue, red and amber, lead lines
  const r = w / 2;
  ctx.fillStyle = "#1b2740"; ctx.fillRect(0, 0, w, w);
  const cols = ["#2b4f9c", "#b3262e", "#e0a526", "#2f7a4a"];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 2 * PI;
    ctx.fillStyle = cols[k % 4]; ctx.beginPath(); ctx.ellipse(r + Math.cos(a) * r * 0.55, r + Math.sin(a) * r * 0.55, r * 0.3, r * 0.13, a, 0, 2 * PI); ctx.fill();
  }
  ctx.fillStyle = "#e0a526"; ctx.beginPath(); ctx.arc(r, r, r * 0.22, 0, 2 * PI); ctx.fill();
  ctx.strokeStyle = "#111"; ctx.lineWidth = r * 0.03; for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; ctx.beginPath(); ctx.moveTo(r, r); ctx.lineTo(r + Math.cos(a) * r, r + Math.sin(a) * r); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(r, r, r * 0.95, 0, 2 * PI); ctx.stroke();
}

// Material palettes. wall = main walling, dress = dressings (arches, quoins, string courses), roof = tiles.
export const PALETTES = {
  basalt: { wall: ["basaltRough", 0xa29c94], dress: ["paleStone", 0xe9d8b4], roof: ["roof", 0xffb89c], trim: 0xf2ead8 },
  basaltDark: { wall: ["basaltRough", 0x9a948c], dress: ["paleStone", 0xd9c8a8], roof: ["roof", 0xffb89c], trim: 0xe8e0d0 },
  coep: { wall: ["paleStone", 0x9f9284], dress: ["paleStone", 0xe7c3b0], roof: ["roof", 0xffb89c], trim: 0xf2ead8 },
  brick: { wall: ["brick", 0xd06a4e], dress: ["paleStone", 0xf0e2c4], roof: ["roof", 0xffb89c], trim: 0xf6eee0 },
  court: { wall: ["paleStone", 0x9a8e80], dress: ["paleStone", 0xc9bca8], roof: ["roof", 0xffb89c], trim: 0xd8ccb8 },
  blue: { wall: ["plaster", 0xa9c6dc], dress: ["plaster", 0xffffff], roof: ["roof", 0xf0a888], trim: 0xffffff },
};

export function createGothic(T, { quality = 1, palette = "basalt", prefix = "g" } = {}) {
  const mats = createMaterials(T, { quality });
  const hi = quality >= 1;
  const P = PALETTES[palette];
  const W = prefix + "Wall", D = prefix + "Dress", R = prefix + "Roof", TR = prefix + "Trim";
  const mk = ([base, col], key) => { const m = mats.get(base).clone(); m.color.setHex(col); mats.register(key, m); };
  mk(P.wall, W); mk(P.dress, D); mk(P.roof, R);
  mats.register(TR, new T.MeshStandardMaterial({ color: P.trim, roughness: 0.7 }));
  mats.register(prefix + "Wood", new T.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.7 }));
  const clockTex = textCanvas(T, 512, 512, drawClock("#" + P.dress[1].toString(16).padStart(6, "0")));
  mats.register(prefix + "Clock", new T.MeshStandardMaterial({ map: clockTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: clockTex, emissiveIntensity: 0.05 }));
  mats.nightOf(mats.get(prefix + "Clock"), 0.05, 1.1);
  const roseTex = textCanvas(T, 256, 256, drawRose);
  mats.register(prefix + "Rose", new T.MeshStandardMaterial({ map: roseTex, roughness: 0.2, emissive: 0xffffff, emissiveMap: roseTex, emissiveIntensity: 0.05 }));
  mats.nightOf(mats.get(prefix + "Rose"), 0.05, 0.9);
  const b = new Builder();
  const foot = []; // [x, z, rot, halfL, halfD] of every part, for clipping the old model and reading the ground

  // ---------------------------------------------------------------- geometry helpers
  // gable roof: length L along x, span Dp along z, rise h, overhang o; slopes of thickness t
  const gableRoof = (L, Dp, h, o = 0.5, key = R) => {
    const half = Dp / 2 + o, ang = Math.atan2(h, Dp / 2), sl = Math.hypot(half, h * (half / (Dp / 2)));
    for (const s of [-1, 1]) b.add(key, Geo.box(L + o * 2, 0.18, sl), Tr(0, h - 0.05, s * 0.02), RX(s * ang), Tr(0, 0, s * sl / 2));
    b.add(key, Geo.tube([[-L / 2 - o, 0, 0], [L / 2 + o, 0, 0]], 0.14, 6), Tr(0, h + 0.08, 0));
  };
  const gableWall = (Dp, h, key, d = 0.6) => b.add(key, Geo.slab([[-Dp / 2, 0], [Dp / 2, 0], [0, h]], d));
  const lancetG = new Map();
  const lancet = (w, h, d, ow, spring, rise) => {
    const k = [w, h, d, ow, spring, rise].map((v) => v.toFixed(2)).join();
    if (!lancetG.has(k)) lancetG.set(k, Geo.openingPanel(w, h, d, pointedArch(ow, spring, rise), hi ? 20 : 10));
    return lancetG.get(k);
  };
  // hood mould following a pointed arch (ow wide, springing at sp, rise rs), as a tube
  const hood = (ow, sp, rs, key, z) => {
    const f = pointedArch(ow + 0.3, sp, rs + 0.15), pts = [];
    const n = hi ? 14 : 7;
    const a0 = h0(ow, sp, rs);
    for (let k = 0; k <= n; k++) { const q = f(a0 + (k * (1 - 2 * a0)) / n); pts.push([q[0], q[1], z]); }
    b.add(key, Geo.tube(pts, 0.07, 4));
  };
  const h0 = (ow, sp, rs) => (sp / (2 * sp + ow + rs)) * 1.0; // param where the arch springs (approx)
  const pinnacle = (h, s, key) => {
    b.box(key, s, h * 0.55, s);
    b.add(key, Geo.lathe([[s * 0.72, 0], [0.001, h * 0.45]], 4, { phase: PI / 4 }), Tr(0, h * 0.55, 0));
    b.add(key, Geo.lathe([[0.001, 0], [s * 0.18, 0.05], [0.001, 0.2]], 6), Tr(0, h, 0));
  };
  const battlement = (len, key, y, z = 0) => {
    b.box(key, len, 0.7, 0.45, Tr(len / 2, y, z));
    const n = Math.max(2, Math.round(len / 1.1));
    for (let k = 0; k < n; k += 2) b.box(key, len / n, 0.6, 0.45, Tr((k + 0.5) * (len / n), y + 0.7, z));
    b.box(key, len + 0.2, 0.12, 0.6, Tr(len / 2, y - 0.12, z));
  };

  // ---------------------------------------------------------------- one facade (x = 0..len, facing +z)
  // storeys: [{ h, type: "win"|"arcade"|"verandah"|"twin"|"triple", open }]; bay width ~bw
  const facade = (len, o) => {
    const { storeys, bw: bwT = 4.2, plinth = 0.8, buttress = true, top = "eave", rich = true, centreGable = false } = o;
    const nb = Math.max(1, Math.round(len / bwT)), bw = len / nb;
    b.box(D, len + 0.2, plinth, 0.9, Tr(len / 2, 0, -0.1));
    b.box(D, len + 0.3, 0.12, 1.0, Tr(len / 2, plinth - 0.12, -0.1));
    let y = plinth;
    for (const st of storeys) {
      const h = st.h;
      for (let k = 0; k < nb; k++) {
        const cx = (k + 0.5) * bw;
        if (st.type === "arcade" || st.type === "verandah") {
          // open pointed arch on piers, the wall set back behind a deep verandah
          const ow = bw - 0.9, sp = h * 0.52, rs = Math.min(ow * 0.75, h - sp - 0.5);
          b.add(W, lancet(bw, h, 0.7, ow, sp, rs), Tr(cx, y, -0.35));
          if (rich) hood(ow, sp, rs, D, 0.05);
          if (hi && rich) for (let v = 0; v < 7; v++) { const q = pointedArch(ow + 0.1, sp, rs)(0.3 + (v * 0.4) / 6); b.box(D, 0.32, 0.32, 0.12, Tr(cx + q[0], y + q[1] - 0.05, 0.02)); }
          b.box(W, bw, 0.2, 2.8, Tr(cx, y + h - 0.2, -2.0));               // verandah ceiling slab
          b.box("dark", bw, h, 0.1, Tr(cx, y, -3.2));
          // the inner wall: a door and a window, lit at night
          b.box("window", bw * 0.3, h * 0.55, 0.05, Tr(cx - bw * 0.18, y, -3.1));
          b.box("window", bw * 0.22, h * 0.35, 0.05, Tr(cx + bw * 0.22, y + h * 0.25, -3.1));
          if (st.type === "verandah") { // upper verandah: timber balustrade between the piers
            b.with([Tr(cx - ow / 2, y, -0.05)], () => balustrade(b, prefix + "Wood", ow, 0.95, { spacing: 0.22, hi }));
          }
        } else if (st.type === "sash") {
          // colonial sash window: rectangular opening, stone lintel with keystone and sill, glazing bars
          const ow = Math.min(1.5, bw * 0.4), oh = h * 0.62, y1 = y + h * 0.18;
          b.add(W, Geo.frame(bw, h, 0.6, ow, oh + h * 0.18), Tr(cx, y, -0.3));
          b.box("window", ow, oh, 0.05, Tr(cx, y1, -0.45));
          for (let g = 1; g < 3; g++) b.box(prefix + "Wood", ow, 0.05, 0.07, Tr(cx, y1 + (g * oh) / 3, -0.4));
          b.box(prefix + "Wood", 0.05, oh, 0.07, Tr(cx, y1, -0.4));
          b.box(D, ow + 0.5, 0.35, 0.3, Tr(cx, y1 + oh, 0.02));
          b.box(D, 0.3, 0.45, 0.34, Tr(cx, y1 + oh - 0.05, 0.04));
          b.box(D, ow + 0.3, 0.14, 0.4, Tr(cx, y1 - 0.14, -0.05));
          b.box(W, ow, h * 0.18, 0.6, Tr(cx, y, -0.3));
        } else {
          // window bays: single, twin or triple lancets in dressed surrounds
          const n = st.type === "triple" ? 3 : st.type === "twin" ? 2 : 1;
          const ow = n === 1 ? Math.min(1.5, bw * 0.38) : Math.min(1.0, (bw * 0.62) / n), sp = h * 0.5, rs = ow * 0.7;
          const span = bw / n;
          for (let q = 0; q < n; q++) {
            const wx = cx - bw / 2 + (q + 0.5) * span;
            b.add(W, lancet(span, h, 0.6, ow, sp, rs), Tr(wx, y, -0.3));
            b.box("window", ow, sp + rs, 0.05, Tr(wx, y + 0.35, -0.45));
            b.box(prefix + "Wood", 0.06, sp + rs - 0.1, 0.08, Tr(wx, y + 0.35, -0.4));
            b.box(prefix + "Wood", ow, 0.06, 0.08, Tr(wx, y + sp * 0.9, -0.4));
            b.box(D, ow + 0.3, 0.14, 0.42, Tr(wx, y + 0.3, -0.12));
            if (rich) hood(ow, sp, rs, D, 0.02);
          }
          if (n > 1 && rich) b.box(D, bw - 0.6, 0.2, 0.12, Tr(cx, y + sp + rs + 0.35, 0.02));
        }
      }
      // string course at the floor line
      b.box(D, len + 0.2, 0.22, 0.75, Tr(len / 2, y + h - 0.1, 0.02));
      y += h;
    }
    // buttresses (stepped, dressed offsets) at the bay lines
    if (buttress) for (let k = 0; k <= nb; k++) {
      const x = Math.min(len - 0.35, Math.max(0.35, k * bw));
      b.box(W, 0.7, y - 1.2, 0.5, Tr(x, 0, 0.25));
      b.add(D, Geo.slab([[-0.38, 0], [0.38, 0], [0.38, 0.35], [-0.38, 0.9]], 0.6), Tr(x, y - 1.2, 0.5), RY(0));
      for (let s = 1; s < storeys.length; s++) b.box(D, 0.8, 0.18, 0.62, Tr(x, plinth + storeys.slice(0, s).reduce((a, q) => a + q.h, 0) - 0.5, 0.25));
    }
    // eave / corbel table / battlement
    if (top === "battle") {
      b.box(D, len + 0.2, 0.3, 0.9, Tr(len / 2, y, 0.05));
      battlement(len, W, y + 0.3, -0.05);
      if (hi) for (let k = 0; k <= nb; k++) b.with([Tr(Math.min(len - 0.3, Math.max(0.3, k * bw)), y + 0.3, 0.2)], () => pinnacle(2.2, 0.5, D));
    } else if (top === "balustrade") {
      b.box(D, len + 0.4, 0.35, 1.0, Tr(len / 2, y, 0.05));
      b.with([Tr(0, y + 0.35, 0)], () => balustrade(b, TR, len, 1.0, { spacing: 0.3, hi }));
    } else {
      b.box(D, len + 0.2, 0.3, 0.9, Tr(len / 2, y, 0.05));
      if (hi && rich) { const n = Math.floor(len / 0.6); const g = Geo.box(0.2, 0.22, 0.3); for (let k = 0; k < n; k++) b.add(D, g, Tr((k + 0.5) * (len / n), y - 0.22, 0.42)); }
    }
    void centreGable;
    return y;
  };

  // ---------------------------------------------------------------- a range (rectangular block) in world space
  // { x, z, rot, L, Dp, storeys, top, roof: rise (0 = flat), gables: every n bays cross-gables on the front (+z)
  //   and back, ends: [west?, east?] gable walls with rose windows, hide: { f, b, e, w }, backRich }
  const range = (o) => {
    const { x, z, rot = 0, L, Dp, storeys, roof = 5, gables = 0, rose = true, hide = {}, bw = 4.2, top = "eave", backRich = true, y0 = 0, buttress = true } = o;
    foot.push([x, z, rot, L / 2, Dp / 2]);
    b.with([Tr(x, y0, z), RY(rot)], () => {
      let H = 0;
      if (!hide.f) b.with([Tr(-L / 2, 0, Dp / 2)], () => { H = facade(L, { storeys, bw, top, buttress }); });
      if (!hide.b) b.with([Tr(L / 2, 0, -Dp / 2), RY(PI)], () => { H = facade(L, { storeys, bw, top, rich: backRich, buttress }); });
      if (!hide.e) b.with([Tr(L / 2, 0, Dp / 2), RY(PI / 2)], () => { H = facade(Dp, { storeys, bw, top, buttress }); });
      if (!hide.w) b.with([Tr(-L / 2, 0, -Dp / 2), RY(-PI / 2)], () => { H = facade(Dp, { storeys, bw, top, buttress }); });
      if (!H) H = 0.8 + storeys.reduce((a, q) => a + q.h, 0);
      b.box("dark", L - 1.2, H - 0.4, Dp - 1.2, Tr(0, 0.2, 0));
      b.box(W, L - 0.3, 0.3, Dp - 0.3, Tr(0, H - 0.3, 0));
      if (roof > 0) {
        b.with([Tr(0, H, 0)], () => gableRoof(L, Dp, roof, top === "battle" ? -0.3 : 0.5));
        // gable ends: walls with a rose window and a cross / finial
        for (const s of [-1, 1]) {
          if ((s < 0 && hide.w) || (s > 0 && hide.e)) continue;
          b.with([Tr(s * L / 2, H, 0), RY(s * PI / 2)], () => {
            gableWall(Dp + 0.2, roof, W, 0.6);
            b.add(D, Geo.tube([[-Dp / 2 - 0.2, 0, 0.05], [0, roof + 0.1, 0.05], [Dp / 2 + 0.2, 0, 0.05]], 0.14, 4));
            if (rose && Dp > 7) {
              const rr = Math.min(1.4, roof * 0.22);
              b.add(prefix + "Rose", Geo.panel(rr * 2, rr * 2), Tr(0, roof * 0.35, 0.04));
              b.add(D, Geo.lathe([[rr, -0.1], [rr + 0.22, 0], [rr + 0.22, 0.14], [rr, 0.22]], hi ? 28 : 14), Tr(0, roof * 0.35 + rr, 0.02), RX(PI / 2));
            }
            b.with([Tr(0, roof + 0.1, 0)], () => { b.box(D, 0.18, 1.2, 0.18); b.box(D, 0.7, 0.16, 0.18, Tr(0, 0.75, 0)); });
          });
        }
        // cross gables over every `gables` bays on the long faces (dormer-like, with a lancet)
        if (gables) {
          const nb = Math.max(1, Math.round(L / bw)), bwx = L / nb;
          for (let k = Math.floor(gables / 2); k < nb; k += gables) for (const s of [-1, 1]) {
            if ((s > 0 && hide.f) || (s < 0 && hide.b)) continue;
            const gx = -L / 2 + (k + 0.5) * bwx, gh = Math.min(roof * 0.8, 3.4), gw = Math.min(bwx * 1.4, 5.2);
            b.with([Tr(gx, H, s * (Dp / 2)), RY(s > 0 ? 0 : PI)], () => {
              b.box(W, gw, 0.8, 0.6, Tr(0, 0, 0));
              gableWall(gw, gh, W, 0.6); b.with([Tr(0, 0.8, 0)], () => gableWall(gw, gh - 0.8, W, 0.6));
              b.add(D, Geo.tube([[-gw / 2 - 0.15, 0.8, 0.1], [0, gh + 0.1, 0.1], [gw / 2 + 0.15, 0.8, 0.1]], 0.12, 4));
              b.add(W, lancet(gw * 0.5, gh * 0.75, 0.5, gw * 0.22, gh * 0.3, gw * 0.15), Tr(0, 0.3, 0.2));
              b.box("window", gw * 0.22, gh * 0.42, 0.05, Tr(0, 0.35, 0.1));
              b.with([Tr(0, gh + 0.1, 0)], () => b.add(D, Geo.lathe([[0.12, 0], [0.001, 0.8]], 6)));
            });
            // the cross-gable's own little roof running back into the main slope
            b.with([Tr(gx, H + 0.8, s * (Dp / 2 - gh * 0.6)), RY(PI / 2)], () => gableRoof(gh * 1.2, gw, gh - 0.8, 0.25));
          }
        }
      }
    });
  };

  // ---------------------------------------------------------------- tower
  // { x, z, w, stages: [h...], clock: stage index, top: "spire"|"pyramid"|"battle"|"oct", spireH, belfry: stage index }
  const tower = (o) => {
    const { x, z, rot = 0, w, stages, clock = -1, belfry = -1, top = "spire", spireH = w * 2.2, y0 = 0, quoins = false } = o;
    foot.push([x, z, rot, w / 2 + 0.5, w / 2 + 0.5]);
    b.with([Tr(x, y0, z), RY(rot)], () => {
      let y = 0;
      b.box(D, w + 0.6, 0.9, w + 0.6, Tr(0, 0, 0));
      for (let s = 0; s < stages.length; s++) {
        const h = stages[s];
        b.box(W, w, h, w, Tr(0, y, 0));
        for (let f = 0; f < 4; f++) b.with([RY((f * PI) / 2)], () => {
          if (s === clock) {
            b.add(prefix + "Clock", Geo.panel(w * 0.62, w * 0.62), Tr(0, y + (h - w * 0.62) / 2, w / 2 + 0.03));
            b.add(D, Geo.lathe([[w * 0.31, -0.1], [w * 0.31 + 0.2, 0], [w * 0.31 + 0.2, 0.12], [w * 0.31, 0.2]], hi ? 28 : 14), Tr(0, y + h / 2, w / 2 - 0.05), RX(PI / 2));
          } else if (s === belfry) {
            const ow = w * 0.26, sp = h * 0.5, rs = ow * 0.8;
            for (const sx of [-1, 1]) {
              b.box("dark", ow, sp + rs, 0.1, Tr(sx * w * 0.2, y + 0.4, w / 2 + 0.01));
              b.add(D, Geo.tube((() => { const f = pointedArch(ow + 0.2, sp, rs); const p = []; for (let k = 0; k <= 12; k++) { const q = f(k / 12); p.push([q[0] + sx * w * 0.2, q[1] + y + 0.4, w / 2 + 0.06]); } return p; })(), 0.08, 4));
              for (let l = 1; l < 6; l++) b.box(prefix + "Wood", ow, 0.04, 0.08, Tr(sx * w * 0.2, y + 0.4 + (l * sp) / 6, w / 2 + 0.03), RX(-0.5));
            }
          } else if (h > 2.5) {
            const ow = Math.min(0.9, w * 0.16), sp = h * 0.45, rs = ow * 0.75;
            b.box("window", ow, sp + rs, 0.05, Tr(0, y + h * 0.2, w / 2 + 0.01));
            b.add(D, Geo.tube((() => { const f = pointedArch(ow + 0.24, sp, rs); const p = []; for (let k = 0; k <= 10; k++) { const q = f(k / 10); p.push([q[0], q[1] + y + h * 0.2, w / 2 + 0.05]); } return p; })(), 0.07, 4));
          }
          b.box(D, w + 0.3, 0.22, 0.2, Tr(0, y + h - 0.15, w / 2 + 0.05));   // stage string course
          if (quoins) for (let q = 0, yy = y; yy < y + h - 0.4; q++, yy += 0.6) for (const sx of [-1, 1]) b.box(D, q % 2 ? 0.5 : 0.8, 0.5, 0.08, Tr(sx * (w / 2 - (q % 2 ? 0.25 : 0.4)), yy, w / 2 + 0.03));
        });
        // corner buttresses
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(W, 0.6, h, 0.6, Tr(sx * (w / 2 + 0.1), y, sz * (w / 2 + 0.1)));
        y += h;
      }
      b.box(D, w + 0.8, 0.35, w + 0.8, Tr(0, y, 0));
      y += 0.35;
      if (top === "battle" || top === "oct") {
        for (let f = 0; f < 4; f++) b.with([RY((f * PI) / 2), Tr(-w / 2 - 0.2, 0, w / 2 + 0.2)], () => battlement(w + 0.4, W, y, 0));
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.with([Tr(sx * (w / 2 + 0.2), y, sz * (w / 2 + 0.2))], () => pinnacle(3.2, 0.7, D));
      }
      if (top === "octbal") {
        for (let f = 0; f < 4; f++) b.with([RY((f * PI) / 2), Tr(-w / 2 - 0.2, y, w / 2 + 0.2)], () => balustrade(b, TR, w + 0.4, 1.0, { spacing: 0.28, hi }));
        b.add(R, Geo.lathe([[(w / 2) * 0.75, 0], [(w / 2) * 0.2, spireH * 0.8], [0.001, spireH]], 8, { phase: PI / 8 }), Tr(0, y, 0));
        b.add(TR, Geo.lathe([[(w / 2) * 0.8, 0], [(w / 2) * 0.8, 0.6], [(w / 2) * 0.72, 0.6]], 8, { phase: PI / 8 }), Tr(0, y, 0));
        b.add("iron", Geo.tube([[0, 0, 0], [0, 1.8, 0]], 0.05, 4), Tr(0, y + spireH, 0));
        b.box("iron", 0.8, 0.05, 0.05, Tr(0, y + spireH + 1.3, 0));
      }
      if (top === "spire" || top === "oct") {
        const sides = top === "oct" ? 8 : 4, r0 = (w / 2) * (top === "oct" ? 0.8 : 1.15);
        b.add(R, Geo.lathe([[r0, 0], [r0 * 0.25, spireH * 0.75], [0.001, spireH]], sides, { phase: PI / sides }), Tr(0, y, 0));
        if (top === "spire") for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.with([Tr(sx * (w / 2), y, sz * (w / 2))], () => pinnacle(2.4, 0.55, D));
        b.add("iron", Geo.tube([[0, 0, 0], [0, 2.2, 0]], 0.05, 4), Tr(0, y + spireH, 0));
        b.box("iron", 0.9, 0.05, 0.05, Tr(0, y + spireH + 1.5, 0));
      } else if (top === "pyramid") {
        b.add(R, Geo.lathe([[(w / 2) * 1.2, 0], [0.001, w * 0.9]], 4, { phase: PI / 4 }), Tr(0, y, 0));
      } else if (top === "cupola") { // open lantern with a small dome
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(D, 0.4, 2.2, 0.4, Tr(sx * w * 0.3, y, sz * w * 0.3));
        b.box(D, w * 0.8, 0.3, w * 0.8, Tr(0, y + 2.2, 0));
        b.add(D, Geo.lathe([[w * 0.38, 0], [w * 0.36, w * 0.15], [w * 0.22, w * 0.32], [0.001, w * 0.4]], 16), Tr(0, y + 2.5, 0));
      }
    });
  };

  // porch: a projecting pointed-arch carriage porch (or portico with paired columns if style = "tuscan")
  const porch = (o) => {
    const { x, z, rot = 0, w = 6, d = 5, h = 5, style = "gothic", y0 = 0 } = o;
    { const c = Math.cos(rot), s2 = Math.sin(rot); foot.push([x + (d / 2) * s2, z + (d / 2) * c, rot, w / 2 + 1, d / 2]); }
    b.with([Tr(x, y0, z), RY(rot)], () => {
      if (style === "tuscan") {
        for (const sx of [-1, 1]) for (const dz of [0, 1.0]) for (const zz of [d - 0.5]) b.add(TR, Geo.lathe([[0.32, 0], [0.3, 0.4], [0.26, h - 0.5], [0.36, h - 0.3], [0.36, h]], hi ? 14 : 8), Tr(sx * (w / 2 - 0.5 - dz), 0, zz));
        b.box(TR, w + 0.4, 0.6, d + 0.2, Tr(0, h, d / 2));
        b.with([Tr(-w / 2 - 0.2, h + 0.6, d + 0.1)], () => balustrade(b, TR, w + 0.4, 0.9, { spacing: 0.28, hi }));
        b.box(TR, w + 0.2, 0.15, d, Tr(0, 0, d / 2));
        return;
      }
      for (const sx of [-1, 1]) b.box(W, 1.1, h + 1.5, d, Tr(sx * (w / 2 + 0.55), 0, d / 2));
      b.add(W, lancet(w + 2.2, h + 1.5, 0.8, w, h * 0.55, w * 0.55), Tr(0, 0, d - 0.4));
      hood(w, h * 0.55, w * 0.55, D, d + 0.05);
      b.box(W, w, 0.3, d, Tr(0, h + 1.2, d / 2));
      b.with([Tr(0, h + 1.5, d / 2), RY(PI / 2)], () => gableRoof(d, w + 2.2, 2.2, 0.3));
      b.with([Tr(0, h + 1.5, d), RY(0)], () => gableWall(w + 2.2, 2.2, W, 0.5));
      for (const sx of [-1, 1]) b.with([Tr(sx * (w / 2 + 0.55), h + 1.5, d)], () => pinnacle(1.8, 0.5, D));
    });
  };

  // a low compound wall with railings and gate piers along a line (world coords)
  const railingWall = (pts, { h = 0.9, key = W, pierEvery = 3 } = {}) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1], l = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bz - az), bx - ax);
      b.with([Tr(ax, 0, az), RY(a)], () => {
        b.box(key, l, h, 0.35, Tr(l / 2, 0, 0));
        b.box(D, l, 0.1, 0.45, Tr(l / 2, h, 0));
        const n = Math.max(1, Math.round(l / pierEvery));
        for (let p = 0; p <= n; p++) { b.box(key, 0.5, h + 0.6, 0.5, Tr((p * l) / n, 0, 0)); b.box(D, 0.6, 0.12, 0.6, Tr((p * l) / n, h + 0.6, 0)); }
        if (hi) { const nr = Math.floor(l / 0.15); const g = Geo.box(0.025, 0.95, 0.025); for (let r = 0; r < nr; r++) b.add("iron", g, Tr((r + 0.5) * (l / nr), h + 0.1, 0)); }
        b.box("iron", l, 0.04, 0.04, Tr(l / 2, h + 0.95, 0));
      });
    }
  };

  // a living green wall (vertical garden) panel, facing +z of its frame
  const greenWall = ({ x, z, rot = 0, w, h, y0 = 0.8 }) => b.with([Tr(x, y0, z), RY(rot)], () => {
    b.box("leaf", w, h, 0.35, Tr(0, 0, 0.2));
    if (hi) for (let k = 0; k < Math.floor(w * h / 1.5); k++) { const u = (Math.sin(k * 12.9898) * 43758.5453) % 1, v = (Math.sin(k * 78.233) * 12345.678) % 1;
      b.add(k % 7 ? "leaf" : "marigold", lowGenBall(0.35 + Math.abs(u) * 0.3), Tr((Math.abs(u) - 0.5) * w, Math.abs(v) * h, 0.45)); }
  });
  const lowGenBall = (r) => Geo.lathe([[0.001, -r], [r, -r * 0.2], [r * 0.8, r * 0.5], [0.001, r]], 5);
  // a flag on a mast (India)
  const flag = ({ x, z, h = 8, y0 = 0 }) => {
    b.add("spike", Geo.lathe([[0.07, 0], [0.04, h], [0.001, h + 0.15]], 6), Tr(x, y0, z));
    b.box("saffron", 1.8, 0.4, 0.03, Tr(x + 0.95, y0 + h - 0.45, z));
    b.box("cloth", 1.8, 0.4, 0.03, Tr(x + 0.95, y0 + h - 0.85, z));
    b.box("greenPaint", 1.8, 0.4, 0.03, Tr(x + 0.95, y0 + h - 1.25, z));
  };
  // a formal garden: lawn, round clipped-hedge beds, red-and-white kerbs, palms, a small fountain
  const garden = ({ x, z, rot = 0, w, d }) => b.with([Tr(x, 0, z), RY(rot)], () => {
    b.box("lawn", w, 0.12, d);
    for (let i = -1; i <= 1; i++) {
      b.add("leaf", Geo.lathe([[2.2, 0], [2.2, 0.7], [1.6, 0.9], [0.001, 0.9]], hi ? 20 : 10), Tr(i * (w / 3.2), 0.12, 0));
      for (let k = 0; k < 16; k++) b.box(k % 2 ? "cloth" : "redCloth", 0.9, 0.18, 0.2, Tr(i * (w / 3.2), 0.12, 0), RY((k / 16) * 2 * PI), Tr(0, 0, 2.5));
    }
    b.add("paleStone", Geo.lathe([[0.001, 0], [1.6, 0], [1.6, 0.5], [1.4, 0.5], [1.4, 0.2], [0.001, 0.2]], 16), Tr(0, 0.12, d / 2 - 2));
    b.add("jet", Geo.lathe([[0.2, 0], [0.05, 1.4], [0.001, 1.5]], 6), Tr(0, 0.3, d / 2 - 2));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * (w / 2 - 1.5), pz = sz * (d / 2 - 1.2);
      b.add("teak", Geo.tube([[px, 0, pz], [px + 0.2, 6, pz + 0.1]], 0.16, 6));
      for (let f = 0; f < 9; f++) b.add("leaf", Geo.tube([[px + 0.2, 6, pz + 0.1], [px + 0.2 + Math.cos(f * 0.7) * 1.4, 6.5, pz + 0.1 + Math.sin(f * 0.7) * 1.4], [px + 0.2 + Math.cos(f * 0.7) * 2.6, 5.6, pz + 0.1 + Math.sin(f * 0.7) * 2.6]], 0.1, 3));
    }
  });

  const build = (name) => ({ group: b.build(T, (k) => mats.get(k), name), mats, tris: b.tris, foot });
  return { b, mats, hi, foot, greenWall, flag, garden, range, tower, porch, railingWall, gableRoof, gableWall, lancet, pinnacle, battlement, build, keys: { W, D, R, TR } };
}

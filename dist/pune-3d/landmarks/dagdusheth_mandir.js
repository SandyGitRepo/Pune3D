// Shreemant Dagdusheth Halwai Ganpati Mandir, hyper-detailed procedural rebuild (v46).
// Local frame: origin at the old Grounds_Dagdusheth centre, ground at y = 0, the street front faces +x.
//  - marble plinth and front steps, queue rails;
//  - the two-storey front: a five-bay arcade of cusped arches on marble piers with gilt capitals and bases, a gilt
//    signboard in Marathi, jharokha balconies, the central "Shri" panel, cornices, corner chhatris and a domed
//    pavilion, marigold torans and string lights;
//  - the open mandap: marble floor, pillar grid, coffered ceiling, crystal chandeliers, temple bells;
//  - the garbhagriha: silver-clad doorframe and open repousse doors, marble Jay and Vijay, the silver makhar and
//    simhasan, and the 2.2 m gold-clad Ganpati with crown, prabhaval, four arms, ornaments and the mushak;
//  - the Nagara shikhara over the sanctum with its offset (ratha) plan, tiers, gilt bands, urushringas, amalaka,
//    kalash and flag, outlined in lights;
//  - side wings and the rear block.
import { Builder, Geo, M4, X, rng, cuspedArch, pointedArch, rectOpening, createMaterials, catenary, lowGeo } from "./heritage_kit.js?v=46.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;

// ------------------------------------------------------------------ shikhara (Nagara) helpers
// plan ring for a square of half-width a with central bhadra and pratiratha offsets, ordered like a lathe ring
function planRing(a, y, { p1 = 0.14, p2 = 0.07, perSide = 28, notch = 1 } = {}) {
  const ring = [];
  const off = (s) => { // s in [-1,1] along a side
    const t = Math.abs(s);
    const b1 = 1 - smooth(0.26, 0.3, t), b2 = 1 - smooth(0.58, 0.62, t);
    return a * (p1 * b1 + p2 * (b2 - b1) * 1 + 0) * notch;
  };
  // sides: +x, -z, -x, +z (counter-clockwise like Geo.lathe: angle from +x towards -z)
  const sides = [
    (s) => [a + off(s), -s * a], // +x side, going from z=+a to z=-a
    (s) => [s * a, -(a + off(s))],
    (s) => [-(a + off(s)), s * a],
    (s) => [-s * a, a + off(s)],
  ];
  for (const f of sides) for (let k = 0; k < perSide; k++) { const s = -1 + (2 * k) / perSide; const [x, z] = f(s); ring.push([x, y, z]); }
  return ring;
}
function smooth(e0, e1, x) { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); }
function shikharaRings(a0, H, levels = 9, steps = 44, perSide = 28) {
  const rings = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const lv = (t * levels) % 1; // tier bands (bhumi) every 1/levels
    const band = lv > 0.86 ? 0.965 : 1;
    const a = a0 * (1 - 0.6 * Math.pow(t, 1.7)) * band;
    rings.push(planRing(a, t * H, { perSide, p1: 0.14 * (1 - 0.3 * t), p2: 0.07 * (1 - 0.3 * t) }));
  }
  return rings;
}
function amalakaGeo(R, h, ribs = 32) {
  const rings = [];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10, ang = -PI / 2 + t * PI;
    const r0 = Math.cos(ang) * R + 0.02, y = (Math.sin(ang) * 0.5 + 0.5) * h;
    const ring = [];
    for (let j = 0; j < ribs * 3; j++) { const a = (j / (ribs * 3)) * 2 * PI; const rr = r0 * (1 + 0.07 * Math.max(0, Math.cos(a * ribs))); ring.push([Math.cos(a) * rr, y, -Math.sin(a) * rr]); }
    rings.push(ring);
  }
  return Geo.loft(rings);
}

// ------------------------------------------------------------------ text panels (signboard, Shri panel)
function textCanvas(T, w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const paint = () => { const ctx = c.getContext("2d"); ctx.clearRect(0, 0, w, h); draw(ctx, w, h); };
  paint();
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, repaint: () => { paint(); tex.needsUpdate = true; } };
}
const DEV = '"Tiro Devanagari Marathi", "Noto Sans Devanagari", "Mangal", serif';
function drawSign(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#5a0d12"); g.addColorStop(1, "#3c0609");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#e6b24a"; ctx.lineWidth = h * 0.05; ctx.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  ctx.lineWidth = h * 0.015; ctx.strokeRect(h * 0.11, h * 0.11, w - h * 0.22, h - h * 0.22);
  // floral corners
  ctx.fillStyle = "#e6b24a";
  for (const [x, y] of [[h * 0.2, h * 0.5], [w - h * 0.2, h * 0.5]]) { for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.ellipse(x + Math.cos(k * PI / 4) * h * 0.08, y + Math.sin(k * PI / 4) * h * 0.08, h * 0.05, h * 0.025, k * PI / 4, 0, 2 * PI); ctx.fill(); } ctx.beginPath(); ctx.arc(x, y, h * 0.04, 0, 2 * PI); ctx.fillStyle = "#c0392b"; ctx.fill(); ctx.fillStyle = "#e6b24a"; }
  const gold = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.8); gold.addColorStop(0, "#fff1b0"); gold.addColorStop(0.5, "#f0c24e"); gold.addColorStop(1, "#b07a1c");
  ctx.fillStyle = gold; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `${Math.round(h * 0.5)}px ${DEV}`;
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = h * 0.03; ctx.shadowOffsetY = h * 0.02;
  ctx.fillText("श्रीमंत दगडूशेठ हलवाई गणपती", w / 2, h * 0.54, w - h * 0.8);
}
function drawShri(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7); g.addColorStop(0, "#9b1c1c"); g.addColorStop(1, "#4a0a0a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#e6b24a"; ctx.lineWidth = w * 0.03;
  ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.38, 0, 2 * PI); ctx.stroke();
  for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; ctx.beginPath(); ctx.ellipse(w / 2 + Math.cos(a) * w * 0.43, h / 2 + Math.sin(a) * w * 0.43, w * 0.045, w * 0.02, a, 0, 2 * PI); ctx.fillStyle = "#e6b24a"; ctx.fill(); }
  const gold = ctx.createLinearGradient(0, h * 0.3, 0, h * 0.75); gold.addColorStop(0, "#fff1b0"); gold.addColorStop(1, "#c08a20");
  ctx.fillStyle = gold; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `${Math.round(h * 0.42)}px ${DEV}`;
  ctx.fillText("श्री", w / 2, h * 0.52);
  ctx.font = `${Math.round(h * 0.09)}px ${DEV}`;
  ctx.fillText("॥ गणपती बाप्पा मोरया ॥", w / 2, h * 0.86);
}

// ------------------------------------------------------------------ main
export function buildDagdushethMandir(T, { quality = 1, onTextures } = {}) {
  const mats = createMaterials(T, { quality });
  const b = new Builder();
  const r = rng(1893);
  const hi = quality >= 1;

  const PL = 0.6; // plinth top
  const FX = 10.3; // front facade plane (x)
  const sphere = lowGeo.sphere(1, hi ? 10 : 7, hi ? 7 : 5);
  const bead = lowGeo.sphere(0.055, 6, 4);
  const bulb = lowGeo.sphere(0.035, 5, 3);
  const kalash = Geo.lathe([[0.001, 0], [0.1, 0.02], [0.17, 0.12], [0.18, 0.22], [0.1, 0.32], [0.07, 0.36], [0.12, 0.42], [0.05, 0.52], [0.035, 0.68], [0.001, 0.76]], 14);

  // facade (local x = depth toward street, z = across). Helper: run a function in the facade frame where
  // local +z points to the street (+x world) and local +x runs along the facade toward -z world.
  const facade = [Tr(FX, 0, 0), RY(PI / 2)];

  // ---------------------------------------------------------- plinth, steps, forecourt
  b.box("marble", 21.6, PL, 20.4, Tr(-0.5, 0, 0));
  b.box("goldSmooth", 21.7, 0.05, 20.5, Tr(-0.5, PL - 0.08, 0));
  b.box("marble", 21.9, 0.18, 20.7, Tr(-0.5, 0, 0));
  b.box("marbleFloor", 21.4, 0.02, 20.2, Tr(-0.5, PL, 0));
  for (let k = 0; k < 3; k++) b.box("marble", 0.45, PL * (k + 1) / 3, 8.6 - k * 0.4, Tr(FX + 1.75 - k * 0.45, 0, 0));
  b.box("marbleFloor", 2.6, 0.02, 20.2, Tr(FX + 1.4, 0.01, 0));
  // queue rails (steel pipes) on the forecourt
  const pipe = (pts) => b.add("spike", Geo.tube(pts, 0.028, 8));
  for (const z of [-5.2, -3.6, 3.6, 5.2]) {
    pipe([[FX + 0.4, PL + 1.0, z], [FX + 2.6, 1.0, z]]);
    pipe([[FX + 0.4, PL + 0.5, z], [FX + 2.6, 0.5, z]]);
    for (const x of [FX + 0.4, FX + 1.5, FX + 2.6]) b.add("spike", Geo.prism(0.03, 0.03, 1.02, 8), Tr(x, x < FX + 1 ? PL : x < FX + 2 ? PL * 0.5 : 0, z));
  }

  // ---------------------------------------------------------- front facade (two storeys)
  b.with(facade, () => {
    const W = 19.6, H1 = 6.4, H2 = 5.2, D = 0.7;
    // bay layout along local x: piers + arches
    const bays = [[-9.8, -6.6], [-6.6, -3.0], [-3.0, 3.0], [3.0, 6.6], [6.6, 9.8]];
    for (const [x0, x1] of bays) {
      const w = x1 - x0, xc = (x0 + x1) / 2, main = w > 5;
      const ow = main ? 4.6 : w - 1.1, spring = main ? 3.4 : 2.9, rise = main ? 2.1 : 1.6;
      b.add("templeStone", Geo.openingPanel(w, H1, D, cuspedArch(ow, spring, rise, main ? 9 : 7, 0.1), hi ? 64 : 36), Tr(xc, PL, 0));
      // gilt arch trim
      const trim = cuspedArch(ow + 0.12, spring, rise + 0.06, main ? 9 : 7, 0.1);
      const pts = []; for (let k = 0; k <= 64; k++) { const p = trim(k / 64); pts.push([p[0] + xc, p[1] + PL, D / 2 + 0.03]); }
      b.add("goldSmooth", Geo.tube(pts, 0.045, 6, { capStart: true, capEnd: true }));
      // marble pilasters with gilt capital and base on each side of the arch
      for (const sx of [x0 + 0.28, x1 - 0.28]) {
        b.box("marble", 0.5, H1 - 0.6, 0.18, Tr(sx, PL + 0.3, D / 2 + 0.06));
        b.box("goldSmooth", 0.62, 0.22, 0.26, Tr(sx, PL + 0.1, D / 2 + 0.06));
        b.box("goldSmooth", 0.62, 0.3, 0.26, Tr(sx, PL + H1 - 0.7, D / 2 + 0.06));
        b.add("goldSmooth", Geo.lathe([[0.2, 0], [0.26, 0.08], [0.18, 0.18], [0.001, 0.2]], 10), Tr(sx, PL + H1 - 0.42, D / 2 + 0.15));
      }
      // spandrel medallions
      if (main) for (const sx of [-1, 1]) b.add("gold", Geo.lathe([[0.32, 0], [0.34, 0.04], [0.26, 0.08], [0.14, 0.11], [0.001, 0.13]], 18), Tr(xc + sx * 2.45, PL + spring + rise * 0.75, D / 2 + 0.02), RX(PI / 2));
    }
    // cornice between storeys, with brackets and a gilt bead line
    b.box("templeStone", W + 0.6, 0.35, D + 0.7, Tr(0, PL + H1, 0.2));
    b.box("goldSmooth", W + 0.62, 0.06, 0.08, Tr(0, PL + H1 + 0.12, 0.92));
    for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.7) b.add("templeStone", Geo.box(0.16, 0.36, 0.42), Tr(x, PL + H1 - 0.36, D / 2 + 0.2));
    // signboard (Marathi, gilt letters on maroon) over the central arch
    const sign = textCanvas(T, 2048, 256, drawSign);
    const signMat = mats.register("signboard", new T.MeshStandardMaterial({ map: sign.tex, roughness: 0.45, metalness: 0.15, emissive: 0xffffff, emissiveMap: sign.tex, emissiveIntensity: 0.12 }));
    mats.nightOf(signMat, 0.12, 0.75);
    b.box("maroon", 7.6, 0.95, 0.06, Tr(0, PL + H1 - 0.06 - 1.0, D / 2 + 0.1));
    b.add("signboard", Geo.panel(7.56, 0.92), Tr(0, PL + H1 - 0.06 - 0.985, D / 2 + 0.135));
    b.box("goldSmooth", 7.8, 0.06, 0.1, Tr(0, PL + H1 - 1.1, D / 2 + 0.12));
    // upper storey wall
    const U0 = PL + H1 + 0.35;
    b.box("templeStone", W, H2, D, Tr(0, U0, 0));
    // jharokha balconies on the side bays (two each side) and lit windows
    for (const xc of [-8.2, -4.8, 4.8, 8.2]) {
      b.box("templeStone", 2.5, 0.25, 1.1, Tr(xc, U0 + 0.4, D / 2 + 0.5));
      for (let k = -1; k <= 1; k++) b.add("templeStone", Geo.box(0.2, 0.5, 0.7), Tr(xc + k * 0.9, U0 - 0.1, D / 2 + 0.4));
      b.box("templeStone", 2.5, 0.55, 0.08, Tr(xc, U0 + 0.65, D / 2 + 1.02));
      for (let k = 0; k < 3; k++) {
        const x = xc - 0.8 + k * 0.8;
        b.add("templeStone", Geo.openingPanel(0.8, 2.0, 0.1, cuspedArch(0.56, 1.0, 0.45, 5, 0.12), 24), Tr(x, U0 + 0.65, D / 2 + 1.0));
        b.box("window", 0.56, 1.45, 0.02, Tr(x, U0 + 0.65, D / 2 + 0.55));
      }
      b.box("goldSmooth", 2.55, 0.05, 1.15, Tr(xc, U0 + 2.62, D / 2 + 0.52));
      // bangla-style curved roof
      const roofRings = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8, y = Math.sin(t * PI / 2) * 0.7;
        const hx = 1.45 * (1 - t * 0.85), hz = 0.75 * (1 - t * 0.85);
        roofRings.push([[hx, y, hz], [hx, y, -hz], [-hx, y, -hz], [-hx, y, hz]].map(([x, yy, z]) => [x, yy, z]));
      }
      b.add("templeStone", Geo.loftOut(roofRings.map((rg) => [rg[0], rg[1], rg[2], rg[3]]), { smooth: false }), Tr(xc, U0 + 2.67, D / 2 + 0.52));
      b.add("goldSmooth", kalash, Tr(xc, U0 + 3.35, D / 2 + 0.52), S(0.7));
    }
    // central Shri panel in a gilt cusped frame, flanked by lit windows
    const shri = textCanvas(T, 512, 512, drawShri);
    const shriMat = mats.register("shriPanel", new T.MeshStandardMaterial({ map: shri.tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: shri.tex, emissiveIntensity: 0.1 }));
    mats.nightOf(shriMat, 0.1, 0.8);
    b.add("shriPanel", Geo.panel(2.6, 2.6), Tr(0, U0 + 0.65, D / 2 + 0.03));
    b.add("goldSmooth", Geo.frame(3.4, 3.4, 0.14, 2.6, 2.6, { bottom: true }), Tr(0, U0 + 0.25, D / 2 + 0.07));
    b.box("goldSmooth", 3.4, 0.4, 0.14, Tr(0, U0 + 0.25, D / 2 + 0.07));
    for (const xc of [-2.25, 2.25]) {
      b.add("templeStone", Geo.openingPanel(1.2, 2.6, 0.14, cuspedArch(0.8, 1.4, 0.6, 5, 0.12), 24), Tr(xc, U0 + 0.8, D / 2 + 0.07));
      b.box("window", 0.8, 2.0, 0.02, Tr(xc, U0 + 0.8, D / 2 + 0.01));
    }
    // top cornice and parapet with merlon-like kanguras
    const U1 = U0 + H2;
    b.box("templeStone", W + 0.5, 0.32, D + 0.5, Tr(0, U1, 0.1));
    b.box("goldSmooth", W + 0.52, 0.05, 0.06, Tr(0, U1 + 0.1, D / 2 + 0.36));
    b.box("templeStone", W, 0.7, 0.3, Tr(0, U1 + 0.32, 0.2));
    const kang = Geo.slab([[-0.22, 0], [0.22, 0], [0.22, 0.25], [0.12, 0.42], [0, 0.55], [-0.12, 0.42], [-0.22, 0.25]], 0.25);
    for (let x = -W / 2 + 0.35; x < W / 2 - 0.2; x += 0.62) b.add("templeStone", kang, Tr(x, U1 + 1.02, 0.33));
    // corner chhatris and a central domed pavilion on the facade roof
    const chhatri = (x, y, z, s) => b.with([Tr(x, y, z), S(s)], () => {
      b.box("templeStone", 1.5, 0.2, 1.5, Tr(0, 0, 0));
      for (const [px, pz] of [[-0.55, -0.55], [0.55, -0.55], [0.55, 0.55], [-0.55, 0.55]]) b.add("marble", Geo.prism(0.07, 0.06, 1.2, 8), Tr(px, 0.2, pz));
      b.box("templeStone", 1.6, 0.14, 1.6, Tr(0, 1.4, 0));
      b.add("templeStone", Geo.lathe([[0.72, 0], [0.74, 0.1], [0.7, 0.35], [0.55, 0.62], [0.3, 0.82], [0.1, 0.92], [0.001, 0.95]], 20), Tr(0, 1.54, 0));
      b.add("goldSmooth", kalash, Tr(0, 2.45, 0), S(0.8));
      for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; b.add("bulb", bulb, Tr(Math.cos(a) * 0.74, 1.62, Math.sin(a) * 0.74)); }
    });
    chhatri(-W / 2 + 0.6, U1 + 0.32, 0.2, 1.1);
    chhatri(W / 2 - 0.6, U1 + 0.32, 0.2, 1.1);
    chhatri(0, U1 + 0.32, -0.6, 1.9);
    // string lights along the cornices and the arch tops
    for (let x = -W / 2; x <= W / 2; x += 0.22) { b.add("bulb", bulb, Tr(x, PL + H1 + 0.36, D / 2 + 0.95)); b.add("bulb", bulb, Tr(x, U1 + 0.34, D / 2 + 0.62)); b.add("bulb", bulb, Tr(x, U1 + 1.05, 0.38)); }
    // marigold torans swagged across each arch and mango-leaf fringes
    for (const [x0, x1] of bays) {
      const n = Math.max(2, Math.round((x1 - x0) / 1.2));
      for (let k = 0; k < n; k++) {
        const a = [x0 + ((x1 - x0) * k) / n + 0.25, PL + H1 - 0.15, D / 2 + 0.32], c = [x0 + ((x1 - x0) * (k + 1)) / n - 0.25, PL + H1 - 0.15, D / 2 + 0.32];
        const pts = catenary(a, c, 0.38, 22);
        pts.forEach((p, i) => b.add(i % 3 === 0 ? "marigoldY" : "marigold", bead, Tr(...p)));
      }
      for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.24) b.add("leaf", Geo.slab([[0, 0], [0.05, -0.12], [0, -0.3], [-0.05, -0.12]], 0.005), Tr(x, PL + H1 - 0.02, D / 2 + 0.36));
      // hanging garland strands at the piers
      for (const sx of [x0 + 0.25, x1 - 0.25]) for (let k = 0; k < 14; k++) b.add(k % 2 ? "marigoldY" : "marigold", bead, Tr(sx, PL + H1 - 0.2 - k * 0.1, D / 2 + 0.34));
    }
  });

  // ---------------------------------------------------------- mandap (hall) behind the facade
  const MX0 = 3.0, MX1 = FX - 0.35, MZ = 8.2;
  b.box("templeStone", MX1 - MX0, 6.4, 0.5, Tr((MX0 + MX1) / 2, PL, MZ + 0.25));
  b.box("templeStone", MX1 - MX0, 6.4, 0.5, Tr((MX0 + MX1) / 2, PL, -MZ - 0.25));
  // ceiling with coffers
  b.box("templeStone", MX1 - MX0, 0.4, MZ * 2 + 1, Tr((MX0 + MX1) / 2, PL + 6.4, 0));
  for (let x = MX0 + 0.9; x < MX1 - 0.5; x += 1.8) for (let z = -MZ + 1.0; z < MZ - 0.5; z += 2.0) {
    b.box("goldSmooth", 1.3, 0.04, 1.5, Tr(x, PL + 6.36, z));
    b.add("gold", Geo.lathe([[0.4, 0], [0.3, -0.12], [0.15, -0.2], [0.001, -0.22]], 12), Tr(x, PL + 6.36, z));
  }
  // pillar grid (marble shafts, gilt capitals)
  const pillar = Geo.lathe([[0.26, 0], [0.26, 0.25], [0.2, 0.32], [0.22, 0.42], [0.17, 0.5], [0.16, 4.8], [0.2, 4.95], [0.17, 5.05], [0.3, 5.3], [0.3, 5.5]], hi ? 16 : 10);
  for (const x of [5.2, 7.8]) for (const z of [-5.6, -2.6, 2.6, 5.6]) {
    b.add("marble", pillar, Tr(x, PL, z));
    b.add("goldSmooth", Geo.lathe([[0.2, 0], [0.24, 0.05], [0.2, 0.1]], 12), Tr(x, PL + 4.8, z));
    b.box("goldSmooth", 0.65, 0.35, 0.65, Tr(x, PL + 5.5, z));
    b.box("templeStone", 0.6, 0.55, 0.6, Tr(x, PL + 5.85, z));
  }
  // chandeliers
  const chandelier = (x, z) => {
    b.add("goldSmooth", Geo.prism(0.015, 0.015, 1.2, 6), Tr(x, PL + 5.2, z));
    b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.12, 0.05], [0.45, 0.18], [0.5, 0.22], [0.2, 0.28], [0.06, 0.4], [0.001, 0.45]], 16), Tr(x, PL + 4.75, z));
    for (let ring = 0; ring < 2; ring++) {
      const R = 0.5 - ring * 0.2, y = PL + 4.95 - ring * 0.25, n = 12 - ring * 4;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * PI;
        b.add("bulb", Geo.lathe([[0.001, 0], [0.04, 0.05], [0.025, 0.12], [0.001, 0.16]], 6), Tr(x + Math.cos(a) * R, y, z + Math.sin(a) * R));
        for (let d = 0; d < 3; d++) b.add("glass", lowGeo.sphere(0.03 - d * 0.006, 5, 3), Tr(x + Math.cos(a) * R, y - 0.1 - d * 0.08, z + Math.sin(a) * R));
      }
    }
    for (let d = 0; d < 6; d++) b.add("glass", lowGeo.sphere(0.05 - d * 0.006, 6, 4), Tr(x, PL + 4.65 - d * 0.1, z));
  };
  chandelier(6.5, -4.1); chandelier(6.5, 0); chandelier(6.5, 4.1);
  // temple bells hung across the entrance
  const bell = Geo.lathe([[0.001, 0.32], [0.06, 0.3], [0.1, 0.22], [0.13, 0.08], [0.17, 0.0], [0.16, -0.02], [0.001, 0.0]], 14);
  for (const z of [-1.8, -0.9, 0, 0.9, 1.8]) { b.add("bronze", Geo.prism(0.008, 0.008, 0.7, 4), Tr(FX - 0.9, PL + 4.9, z)); b.add("bronze", bell, Tr(FX - 0.9, PL + 4.55, z)); }

  // ---------------------------------------------------------- garbhagriha (sanctum)
  const GX0 = -5.0, GX1 = 3.0, GZ = 4.2, GH = 7.6;
  b.box("marble", GX1 - GX0, GH, 0.6, Tr((GX0 + GX1) / 2, PL, GZ - 0.3));
  b.box("marble", GX1 - GX0, GH, 0.6, Tr((GX0 + GX1) / 2, PL, -GZ + 0.3));
  b.box("marble", 0.6, GH, GZ * 2, Tr(GX0 + 0.3, PL, 0));
  b.box("templeStone", GX1 - GX0 + 0.6, 0.5, GZ * 2 + 0.6, Tr((GX0 + GX1) / 2, PL + GH, 0));
  b.box("maroon", 0.05, GH - 0.4, GZ * 2 - 1.4, Tr(GX0 + 0.62, PL + 0.2, 0)); // rich red back wall behind the makhar
  // sanctum front wall with the wide silver-clad doorway, facing the street (+x)
  b.with([Tr(GX1, PL, 0), RY(PI / 2)], () => {
    b.add("marble", Geo.frame(GZ * 2, GH, 0.6, 3.4, 4.6));
    // silver doorframe: three receding bands with repousse, a gilt lintel with Ganesha band
    for (let k = 0; k < 3; k++) {
      const w = 3.4 + 0.5 + k * 0.5, h = 4.6 + 0.25 + k * 0.25;
      b.add("silver", Geo.frame(w, h, 0.12 + k * 0.04, w - 0.5, h - 0.25), Tr(0, 0, 0.32 + k * 0.05));
    }
    b.box("gold", 5.2, 0.5, 0.25, Tr(0, 5.4, 0.45));
    b.add("goldSmooth", Geo.lathe([[0.5, 0], [0.52, 0.1], [0.42, 0.4], [0.2, 0.65], [0.001, 0.75]], 16), Tr(0, 5.9, 0.4));
    for (let k = -4; k <= 4; k++) b.add("goldSmooth", Geo.lathe([[0.12, 0], [0.12, 0.05], [0.06, 0.15], [0.001, 0.22]], 8), Tr(k * 0.55, 5.9, 0.5));
    // open repousse silver doors
    for (const sx of [-1, 1]) {
      b.with([Tr(sx * 1.7, 0, 0.3), RY(sx * -1.9)], () => {
        b.box("silver", 1.7, 4.55, 0.1, Tr(sx * 0.85, 0.02, 0));
        for (let y = 0.4; y < 4.4; y += 0.55) b.add("silver", Geo.lathe([[0.12, 0], [0.12, 0.02], [0.08, 0.05], [0.001, 0.07]], 10), Tr(sx * 0.85, y, 0.05), RX(PI / 2));
        b.box("goldSmooth", 1.7, 0.06, 0.12, Tr(sx * 0.85, 2.2, 0));
      });
    }
    // threshold
    b.box("silver", 3.6, 0.12, 0.7, Tr(0, 0, 0.1));
  });
  // Jay and Vijay (marble dvarapalas) at the front entrance
  const dvarapala = (x, z, face) => b.with([Tr(x, PL, z), RY(face)], () => {
    b.box("marble", 0.9, 0.7, 0.9, Tr(0, 0, 0));
    b.box("goldSmooth", 0.96, 0.06, 0.96, Tr(0, 0.68, 0));
    const M = 0.74;
    b.add("marble", Geo.lathe([[0.001, 0], [0.32, 0.02], [0.34, 0.12], [0.26, 0.55], [0.2, 0.75], [0.24, 0.95], [0.26, 1.15], [0.22, 1.32], [0.12, 1.42], [0.1, 1.5], [0.001, 1.5]], 14), Tr(0, M, 0));
    b.add("marble", sphere, Tr(0, M + 1.62, 0), S(0.13, 0.15, 0.13));
    b.add("goldSmooth", Geo.lathe([[0.13, 0], [0.12, 0.1], [0.08, 0.22], [0.03, 0.34], [0.001, 0.36]], 10), Tr(0, M + 1.72, 0));
    b.add("marble", Geo.tube([[0.25, M + 1.3, 0], [0.33, M + 1.0, 0.08], [0.3, M + 0.78, 0.2]], 0.06, 8));
    b.add("marble", Geo.tube([[-0.25, M + 1.3, 0], [-0.34, M + 1.05, 0.05], [-0.32, M + 0.85, 0.12]], 0.06, 8));
    // the gada (mace) resting by the right hand
    b.add("marble", Geo.prism(0.03, 0.03, 1.1, 8), Tr(0.36, M, 0.22));
    b.add("marble", Geo.lathe([[0.001, 0], [0.11, 0.06], [0.13, 0.18], [0.09, 0.3], [0.001, 0.34]], 12), Tr(0.36, M + 1.02, 0.22));
    b.add("goldSmooth", Geo.tube(Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * 2 * PI; return [Math.cos(a) * 0.17, M + 1.34 - 0.18 * (1 - Math.cos(a)) * 0.5, Math.sin(a) * 0.14 + 0.06]; }), 0.012, 5, { capStart: false, capEnd: false }));
  });
  dvarapala(FX - 1.2, 3.25, PI / 2);
  dvarapala(FX - 1.2, -3.25, PI / 2);

  // ---------------------------------------------------------- makhar, simhasan and the Ganpati murti
  b.with([Tr(-1.6, PL, 0), RY(PI / 2)], () => { // local +z faces the street
    // silver makhar: stepped arch canopy with peacock-crest top
    b.box("silver", 4.2, 0.6, 1.6, Tr(0, 0, -0.6));
    b.add("silver", Geo.openingPanel(4.6, 5.4, 0.3, cuspedArch(3.3, 2.6, 1.6, 9, 0.1), 48), Tr(0, 0.6, -1.0));
    b.add("gold", Geo.openingPanel(4.0, 4.8, 0.2, cuspedArch(3.0, 2.5, 1.45, 9, 0.1), 48), Tr(0, 0.6, -0.8));
    for (let k = 0; k < 15; k++) { const a = PI * (k / 14); b.add("silver", Geo.lathe([[0.001, 0], [0.09, 0.05], [0.07, 0.25], [0.001, 0.42]], 8), Tr(Math.cos(a) * 2.0, 6.0 + Math.sin(a) * 0.55, -1.0), RZ(Math.cos(a) * -0.9)); }
    b.box("redCloth", 3.1, 4.0, 0.02, Tr(0, 0.6, -1.12));
    // simhasan (throne) with lion supports
    b.box("silver", 2.6, 0.9, 1.4, Tr(0, 0.6, 0));
    b.box("goldSmooth", 2.7, 0.08, 1.5, Tr(0, 1.5, 0));
    for (const sx of [-1.05, 1.05]) { b.add("silver", sphere, Tr(sx, 0.95, 0.72), S(0.22, 0.26, 0.2)); b.add("silver", sphere, Tr(sx, 1.22, 0.82), S(0.12, 0.13, 0.12)); }
    b.box("maroon", 2.5, 0.12, 1.3, Tr(0, 1.58, 0));
    buildMurti(b, sphere, 1.7, r, hi);
  });

  // ---------------------------------------------------------- shikhara over the sanctum
  const SH0 = PL + GH + 0.5, SA = 4.3, SHH = 15.0;
  b.with([Tr(-1.0, SH0, 0)], () => {
    // vedibandha base mouldings
    for (const [y, a, h, key] of [[0, SA + 0.35, 0.35, "templeStone"], [0.35, SA + 0.2, 0.2, "goldSmooth"], [0.55, SA + 0.1, 0.4, "templeStone"]]) {
      b.add(key, Geo.loftOut([planRing(a, y, { perSide: 28 }), planRing(a, y + h, { perSide: 28 })], { smooth: false }));
      b.add(key, Geo.loftOut([planRing(a, y + h, { perSide: 28 }), planRing(0.01, y + h, { perSide: 28 })], { smooth: false }));
    }
    const B0 = 0.95;
    b.add("templeStone", Geo.loftOut(shikharaRings(SA, SHH, 9, hi ? 54 : 32, hi ? 28 : 16)), Tr(0, B0, 0));
    // gilt tier bands
    for (let k = 1; k < 9; k++) {
      const t = k / 9 - 0.02, a = SA * (1 - 0.6 * Math.pow(t, 1.7));
      b.add("goldSmooth", Geo.loftOut([planRing(a + 0.05, B0 + t * SHH - 0.04, { p1: 0.14 * (1 - 0.3 * t), p2: 0.07 * (1 - 0.3 * t) }), planRing(a + 0.05, B0 + t * SHH + 0.04, { p1: 0.14 * (1 - 0.3 * t), p2: 0.07 * (1 - 0.3 * t) })]));
    }
    // gavakshas (chaitya-arch medallions) studding every tier on the four faces
    const gav = Geo.lathe([[0.2, 0], [0.21, 0.04], [0.15, 0.08], [0.07, 0.11], [0.001, 0.12]], 10);
    const gavS = Geo.lathe([[0.13, 0], [0.14, 0.03], [0.09, 0.06], [0.001, 0.08]], 8);
    for (let k = 1; k < 9; k++) {
      const t = (k - 0.45) / 9, a = SA * (1 - 0.6 * Math.pow(t, 1.7)), p1 = 0.14 * (1 - 0.3 * t), p2 = 0.07 * (1 - 0.3 * t);
      for (let f = 0; f < 4; f++) b.with([RY((f / 4) * 2 * PI)], () => {
        if (t > 0.45) b.add("templeStone", gav, Tr(a * (1 + p1), B0 + t * SHH, 0), RZ(-PI / 2), S(1 - t * 0.4));
        for (const sz of [-1, 1]) {
          b.add("templeStone", gavS, Tr(a * (1 + p2), B0 + t * SHH, sz * a * 0.45), RZ(-PI / 2), S(1 - t * 0.4));
          b.add("templeStone", gavS, Tr(a, B0 + t * SHH, sz * a * 0.82), RZ(-PI / 2), S(1 - t * 0.4));
        }
      });
    }
    // urushringas on the bhadra faces (two tiers) and karnashringas on the corners
    const mini = (s) => Geo.loftOut(shikharaRings(SA * s, SHH * s * 0.92, 5, hi ? 22 : 14, hi ? 12 : 8));
    const miniA = mini(0.42), miniB = mini(0.3), miniC = mini(0.22);
    const am = (R) => amalakaGeo(R, R * 0.5, 24);
    const amA = am(SA * 0.42 * 0.42), amB = am(SA * 0.3 * 0.42), amC = am(SA * 0.22 * 0.42);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * 2 * PI;
      b.with([RY(a)], () => {
        b.add("templeStone", miniA, Tr(SA * 0.93, B0, 0));
        b.add("templeStone", amA, Tr(SA * 0.93, B0 + SHH * 0.42 * 0.92, 0));
        b.add("goldSmooth", kalash, Tr(SA * 0.93, B0 + SHH * 0.42 * 0.92 + SA * 0.42 * 0.42 * 0.5, 0), S(0.8));
        b.add("templeStone", miniB, Tr(SA * 0.83, B0 + SHH * 0.3, 0));
        b.add("templeStone", amB, Tr(SA * 0.83, B0 + SHH * 0.3 + SHH * 0.3 * 0.92, 0));
        b.add("goldSmooth", kalash, Tr(SA * 0.83, B0 + SHH * 0.3 + SHH * 0.3 * 0.92 + 0.27, 0), S(0.6));
        for (const sz of [-1, 1]) {
          b.add("templeStone", miniC, Tr(SA * 0.98, B0, sz * SA * 0.98));
          b.add("templeStone", amC, Tr(SA * 0.98, B0 + SHH * 0.22 * 0.92, sz * SA * 0.98));
          b.add("goldSmooth", kalash, Tr(SA * 0.98, B0 + SHH * 0.22 * 0.92 + 0.2, sz * SA * 0.98), S(0.5));
        }
        // sukanasi-like gable niche with a gilt Ganesha medallion, facing out from each face
        b.add("gold", Geo.lathe([[0.42, 0], [0.44, 0.05], [0.34, 0.1], [0.18, 0.14], [0.001, 0.16]], 18), Tr(SA * 0.62 + 0.25, B0 + SHH * 0.58, 0), RZ(-PI / 2));
      });
    }
    // griva, amalaka, kalash, flag
    const topA = SA * 0.4;
    b.add("templeStone", Geo.lathe([[topA * 0.9, 0], [topA * 0.7, 0.3], [topA * 0.6, 0.45]], 24), Tr(0, B0 + SHH, 0));
    b.add("templeStone", amalakaGeo(topA * 1.05, 0.95, 32), Tr(0, B0 + SHH + 0.42, 0));
    b.add("templeStone", Geo.lathe([[topA * 0.6, 0], [topA * 0.4, 0.15], [topA * 0.45, 0.25]], 16), Tr(0, B0 + SHH + 1.35, 0));
    b.add("goldSmooth", kalash, Tr(0, B0 + SHH + 1.6, 0), S(2.4, 2.8, 2.4));
    b.add("iron", Geo.prism(0.035, 0.03, 3.2, 8), Tr(0.0, B0 + SHH + 3.6, 0));
    const flag = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12; flag.push([t * 1.6, 0.7 - 0.45 * t, Math.sin(t * 5) * 0.12 * t], [t * 1.6, 0, Math.sin(t * 5) * 0.12 * t]); }
    const fg = { p: [], n: [], u: [], i: [] };
    flag.forEach((q) => { fg.p.push(...q); fg.n.push(0, 0, 1); fg.u.push(q[0], q[1]); });
    for (let k = 0; k < 12; k++) { const a = k * 2; fg.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    b.add("saffron", fg, Tr(0.03, B0 + SHH + 6.0, 0), RY(-0.6));
    // light strings down the shikhara edges (bulbs follow the corner curve)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * 2 * PI + PI / 4;
      for (let s = 0; s <= 60; s++) {
        const t = s / 60, ac = SA * (1 - 0.6 * Math.pow(t, 1.7)) * Math.SQRT2 + 0.04;
        b.add("bulb", bulb, Tr(Math.cos(a) * ac, B0 + t * SHH, Math.sin(a) * ac));
      }
    }
  });

  // ---------------------------------------------------------- side wings and rear block
  const wing = (z0, z1) => {
    const x0 = -11.0, x1 = MX0, zc = (z0 + z1) / 2, d = Math.abs(z1 - z0);
    b.box("plaster", x1 - x0, 9.6, d, Tr((x0 + x1) / 2, PL, zc));
    b.box("templeStone", x1 - x0 + 0.3, 0.3, d + 0.3, Tr((x0 + x1) / 2, PL + 9.6, zc));
    b.box("templeStone", x1 - x0, 0.7, 0.25, Tr((x0 + x1) / 2, PL + 9.9, z1 > 0 ? Math.max(z0, z1) - 0.12 : Math.min(z0, z1) + 0.12));
    // windows on the outer side (lit at night) with gilt hoods
    const zf = z1 > 0 ? Math.max(z0, z1) : Math.min(z0, z1), sgn = z1 > 0 ? 1 : -1;
    for (let x = x0 + 1.2; x < x1 - 0.8; x += 2.1) for (const y of [PL + 1.4, PL + 5.6]) {
      b.with([Tr(x, y, zf), RY(sgn > 0 ? 0 : PI)], () => {
        b.add("templeStone", Geo.openingPanel(1.4, 2.6, 0.12, cuspedArch(0.9, 1.5, 0.55, 5, 0.12), 24), Tr(0, 0, 0.06));
        b.box("window", 0.9, 2.0, 0.02, Tr(0, 0, 0.0));
        b.box("templeStone", 1.5, 0.08, 0.4, Tr(0, 2.6, 0.2));
      });
    }
    b.add("templeStone", Geo.lathe([[0.9, 0], [0.92, 0.1], [0.85, 0.4], [0.6, 0.75], [0.25, 0.95], [0.001, 1.0]], 18), Tr(-6, PL + 10.6, zc));
    b.add("goldSmooth", kalash, Tr(-6, PL + 11.6, zc), S(0.9));
  };
  wing(4.2, 10.2); wing(-4.2, -10.2);
  b.box("plaster", 6.0, 9.6, 8.4, Tr(-8.0, PL, 0));
  b.box("templeStone", 6.3, 0.3, 8.7, Tr(-8.0, PL + 9.6, 0));
  // wing fronts facing the street, set back behind the facade
  for (const sz of [-1, 1]) b.box("templeStone", 0.4, 9.6, 6.0, Tr(MX0 + 0.2, PL, sz * 7.2));

  const group = b.build(T, (k) => mats.get(k), "Dagdusheth_Mandir_HD");
  // warm light inside the sanctum on the murti, and a soft fill under the mandap
  if (T.PointLight) {
    const l1 = new T.PointLight(0xffc878, 2.2, 14, 1.6); l1.position.set(1.6, PL + 3.6, 0); group.add(l1);
    const l2 = new T.PointLight(0xffe0b0, 1.0, 16, 1.8); l2.position.set(7.0, PL + 4.0, 0); group.add(l2);
    mats.nightOf({ set emissiveIntensity(v) { l1.intensity = 1.2 + v * 1.5; l2.intensity = 0.4 + v * 1.2; } }, 0.0, 1.0);
  }
  // repaint the Devanagari text once the font has loaded
  try {
    const fontReady = document.fonts?.load ? document.fonts.load(`64px "Tiro Devanagari Marathi"`, "श्रीमंत दगडूशेठ") : Promise.resolve();
    fontReady.then(() => {
      for (const k of ["signboard", "shriPanel"]) {
        const m = mats.get(k); const c = m.map?.image;
        if (c?.getContext) { const ctx = c.getContext("2d"); (k === "signboard" ? drawSign : drawShri)(ctx, c.width, c.height); m.map.needsUpdate = true; }
      }
      onTextures && onTextures();
    }).catch(() => {});
  } catch {}

  function update() {}
  return { group, mats, tris: b.tris, update };
}

// ------------------------------------------------------------------ the murti (seated Ganpati, ~2.2 m with crown)
// local frame: facing +z, seated on a cushion at y = base
function buildMurti(b, sphere, base, r, hi) {
  const G = "goldSmooth", O = "gold";
  b.with([Tr(0, base, 0.05)], () => {
    // lotus cushion
    b.add(O, Geo.lathe([[0.001, 0], [0.7, 0.0], [0.78, 0.08], [0.72, 0.16], [0.55, 0.2], [0.001, 0.2]], 24));
    for (let k = 0; k < 20; k++) { const a = (k / 20) * 2 * PI; b.add(G, sphere, Tr(Math.cos(a) * 0.74, 0.1, Math.sin(a) * 0.74), RY(-a), S(0.12, 0.06, 0.07)); }
    b.with([Tr(0, 0.2, 0)], () => {
      // folded legs and feet
      b.add(G, Geo.tube([[-0.5, 0.12, 0.25], [-0.15, 0.12, 0.42], [0.25, 0.1, 0.38], [0.42, 0.1, 0.18]], (t) => 0.17 - 0.05 * t, 12));
      b.add(G, Geo.tube([[0.5, 0.16, 0.2], [0.18, 0.2, 0.42], [-0.22, 0.18, 0.4], [-0.38, 0.16, 0.2]], (t) => 0.16 - 0.05 * t, 12));
      b.add(G, sphere, Tr(0.44, 0.08, 0.22), S(0.1, 0.06, 0.16));
      b.add(G, sphere, Tr(-0.4, 0.14, 0.24), S(0.1, 0.06, 0.16));
      // dhoti folds (maroon silk pleats)
      b.add("maroon", Geo.lathe([[0.48, 0.05], [0.56, 0.22], [0.5, 0.38], [0.36, 0.42]], 20, { arc: PI, phase: -PI }), Tr(0, 0, 0.02));
      // belly, chest, shoulders
      b.add(G, sphere, Tr(0, 0.62, 0.08), S(0.5, 0.46, 0.42));
      b.add(G, sphere, Tr(0, 0.98, 0.0), S(0.44, 0.34, 0.3));
      for (const sx of [-1, 1]) b.add(G, sphere, Tr(sx * 0.4, 1.08, -0.02), S(0.16, 0.15, 0.15));
      b.add(O, Geo.tube([[0, 0.48, 0.48], [0.1, 0.5, 0.47], [0, 0.52, 0.49]], 0.03, 6)); // navel
      // jewellery: necklaces, sacred thread, waist belt
      for (const [y, R, rr] of [[1.18, 0.28, 0.035], [1.1, 0.33, 0.03], [1.0, 0.38, 0.03]]) {
        const pts = []; for (let k = 0; k <= 24; k++) { const a = PI * 0.1 + (k / 24) * PI * 0.8; pts.push([Math.cos(a) * R, y - Math.sin(a) * 0.22, Math.sin(a) * R * 0.75 + 0.05]); }
        b.add(O, Geo.tube(pts, rr, 6));
        for (let k = 2; k < 23; k += 4) b.add("redCloth", sphere, Tr(...pts[k]), S(0.03));
      }
      b.add(O, Geo.tube([[0.32, 1.1, 0.1], [0.1, 0.85, 0.42], [-0.25, 0.48, 0.42], [-0.45, 0.42, 0.1]], 0.018, 6));
      const belt = []; for (let k = 0; k <= 24; k++) { const a = (k / 24) * PI; belt.push([Math.cos(a) * 0.5, 0.38, Math.sin(a) * 0.44 + 0.05]); }
      b.add(O, Geo.tube(belt, 0.04, 6));
      // four arms: upper right ankush, upper left pasha, lower right abhaya, lower left modak
      const arm = (pts, rad, hand, handS) => { b.add(G, Geo.tube(pts, (t) => rad * (1 - 0.35 * t), 10)); b.add(G, sphere, Tr(...hand), S(...handS)); };
      arm([[0.45, 1.05, -0.05], [0.68, 1.15, -0.1], [0.72, 1.45, -0.05]], 0.1, [0.72, 1.55, -0.04], [0.08, 0.1, 0.06]);
      arm([[-0.45, 1.05, -0.05], [-0.68, 1.15, -0.1], [-0.72, 1.45, -0.05]], 0.1, [-0.72, 1.55, -0.04], [0.08, 0.1, 0.06]);
      arm([[0.42, 0.98, 0.0], [0.56, 0.72, 0.12], [0.5, 0.62, 0.42]], 0.11, [0.5, 0.74, 0.5], [0.09, 0.12, 0.04]);
      arm([[-0.42, 0.98, 0.0], [-0.58, 0.7, 0.14], [-0.42, 0.55, 0.4]], 0.11, [-0.42, 0.55, 0.47], [0.1, 0.06, 0.09]);
      for (const p of [[0.68, 1.15, -0.1], [-0.68, 1.15, -0.1], [0.56, 0.72, 0.12], [-0.58, 0.7, 0.14]]) b.add(O, Geo.lathe([[0.1, -0.03], [0.115, 0], [0.1, 0.03]], 12), Tr(...p));
      // ankush (goad) and pasha (noose)
      b.add(O, Geo.prism(0.018, 0.015, 0.7, 6), Tr(0.72, 1.25, 0.02));
      b.add(O, Geo.tube([[0.72, 1.95, 0.02], [0.8, 2.0, 0.02], [0.82, 1.9, 0.02]], 0.02, 6));
      b.add(O, Geo.tube(Array.from({ length: 19 }, (_, k) => { const a = (k / 18) * 2 * PI; return [-0.72 + Math.cos(a) * 0.14, 1.75 + Math.sin(a) * 0.14, 0.0]; }), 0.016, 6, { capStart: false, capEnd: false }));
      // modak bowl in the lower left hand
      b.add(O, Geo.lathe([[0.001, 0], [0.12, 0.02], [0.16, 0.08], [0.17, 0.12]], 14), Tr(-0.42, 0.6, 0.47));
      for (const [dx, dz] of [[0, 0], [0.07, 0.03], [-0.06, 0.04], [0.02, -0.06]]) b.add("marigoldY", Geo.lathe([[0.001, 0], [0.05, 0.02], [0.045, 0.06], [0.001, 0.12]], 8), Tr(-0.42 + dx, 0.7, 0.47 + dz));
      // head: crown of the head, cheeks, ears, eyes, tilak, tusks, trunk
      b.with([Tr(0, 1.42, 0.05)], () => {
        b.add(G, sphere, Tr(0, 0.05, 0), S(0.33, 0.33, 0.3));
        b.add(G, sphere, Tr(0, -0.12, 0.12), S(0.24, 0.2, 0.22));
        for (const sx of [-1, 1]) {
          const ear = [];
          for (let k = 0; k <= 16; k++) { const a = -PI * 0.55 + (k / 16) * PI * 1.2; ear.push([Math.cos(a) * 0.36 * sx, Math.sin(a) * 0.42]); }
          ear.push([0, 0]);
          const eg = Geo.slab(sx > 0 ? ear : ear.slice().reverse(), 0.04);
          b.add(G, eg, Tr(sx * 0.26, 0.02, -0.06), RY(sx * -0.45));
          b.add(O, Geo.tube(ear.slice(0, -1).map(([x, y]) => [x * 0.95, y * 0.95, 0.005]), 0.02, 5, { capStart: false, capEnd: false }), Tr(sx * 0.26, 0.02, -0.06), RY(sx * -0.45));
          b.add("cloth", sphere, Tr(sx * 0.12, 0.05, 0.27), S(0.05, 0.035, 0.02));
          b.add("black", sphere, Tr(sx * 0.12, 0.05, 0.285), S(0.022, 0.022, 0.012));
          b.add("cloth", Geo.prism(0.035, 0.006, 0.22, 8), Tr(sx * 0.13, -0.2, 0.2), RX(1.9), RZ(sx * 0.4));
        }
        b.add("vermilion", sphere, Tr(0, 0.2, 0.28), S(0.03, 0.08, 0.015));
        b.add(O, Geo.lathe([[0.001, 0], [0.04, 0.01], [0.001, 0.02]], 8), Tr(0, 0.12, 0.29), RX(PI / 2));
        // trunk curving to his left and curling toward the modak
        const trunk = [];
        for (let k = 0; k <= 22; k++) {
          const t = k / 22;
          const x = -0.32 * Math.pow(t, 1.6) + (t > 0.8 ? -0.06 * (t - 0.8) * 5 : 0);
          const y = -0.1 - 0.62 * t + (t > 0.75 ? 0.25 * Math.pow((t - 0.75) * 4, 2) : 0);
          const z = 0.26 + 0.12 * Math.sin(t * PI) + 0.06 * t;
          trunk.push([x, y, z]);
        }
        b.add(G, Geo.tube(trunk, (t) => 0.11 - 0.075 * t, 12));
        for (let k = 2; k < 20; k += 2) { const p = trunk[k]; b.add(O, Geo.lathe([[0.001, -0.005], [0.11 - 0.075 * (k / 22) + 0.008, 0], [0.001, 0.005]], 12), Tr(...p)); }
        // crown (mukut)
        b.with([Tr(0, 0.3, -0.02)], () => {
          b.add(O, Geo.lathe([[0.3, 0], [0.31, 0.06], [0.27, 0.1], [0.28, 0.22], [0.22, 0.28], [0.23, 0.38], [0.17, 0.44], [0.18, 0.54], [0.11, 0.62], [0.06, 0.72], [0.02, 0.84], [0.001, 0.9]], hi ? 24 : 14));
          for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; b.add("redCloth", sphere, Tr(Math.cos(a) * 0.3, 0.06, Math.sin(a) * 0.3), S(0.025)); b.add(G, Geo.prism(0.03, 0.002, 0.16, 5), Tr(Math.cos(a) * 0.24, 0.28, Math.sin(a) * 0.24)); }
          b.add("greenPaint", sphere, Tr(0, 0.2, 0.3), S(0.05, 0.07, 0.02));
          b.add("redCloth", sphere, Tr(0, 0.42, 0.22), S(0.035, 0.05, 0.02));
          b.add(G, Geo.lathe([[0.001, 0], [0.06, 0.04], [0.04, 0.12], [0.001, 0.2]], 8), Tr(0, 0.88, 0));
        });
      });
      // prabhaval: gilt halo arch behind with flame tongues
      b.with([Tr(0, 0, -0.42)], () => {
        const halo = []; for (let k = 0; k <= 40; k++) { const a = (k / 40) * PI; halo.push([Math.cos(a) * 0.95, 1.05 + Math.sin(a) * 1.0, 0]); }
        b.add(O, Geo.tube(halo, 0.07, 8));
        for (let k = 0; k <= 20; k++) { const a = (k / 20) * PI; b.add(O, Geo.prism(0.06, 0.002, 0.22, 5), Tr(Math.cos(a) * 1.02, 1.05 + Math.sin(a) * 1.07, 0), RZ(a - PI / 2)); }
        b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.12, 0.05], [0.1, 0.2], [0.001, 0.35]], 10), Tr(0, 2.12, 0));
      });
    });
    // mushak (mouse) in front, looking up
    b.with([Tr(0.0, -0.2, 0.95)], () => {
      b.add("silver", sphere, Tr(0, 0.12, 0), S(0.14, 0.11, 0.2));
      b.add("silver", sphere, Tr(0, 0.18, 0.18), S(0.07, 0.07, 0.09));
      for (const sx of [-1, 1]) b.add("silver", sphere, Tr(sx * 0.05, 0.25, 0.15), S(0.03, 0.04, 0.01));
      b.add("silver", Geo.tube([[0, 0.08, -0.18], [0.1, 0.03, -0.3], [0.2, 0.02, -0.28]], 0.012, 5));
      b.add("marigoldY", Geo.lathe([[0.001, 0], [0.04, 0.02], [0.03, 0.05], [0.001, 0.09]], 8), Tr(0, 0.05, 0.3));
    });
  });
}

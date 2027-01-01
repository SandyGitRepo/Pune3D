// The street from Shaniwar Wada to Dagdusheth Ganpati along Chhatrapati Shivaji Maharaj Rd (v49, old city map).
// Modelled from Sandeep's Street View references (Dec 2025). Procedural, canvas-painted, no image files:
//  - shopfronts on every road-facing building front (baked in streetscape_facades.json by
//    tools/streetscape/bake_facades.js): shutters, goods, counters, painted Marathi/English signboards, striped
//    awnings, tube lights, upper-floor windows with grilles, AC units, balconies, vertical boards, footpath standees;
//  - the painted Kasba Ganpati entrance arch (ग्रामदैवत श्री कसबा गणपती मंदिर प्रवेशद्वार) at the lane mouth, with
//    the vada pav cart, snack and juice stalls under umbrellas beside it, and the white and orange temple-style front;
//  - around Dagdusheth Mandir: the red pleated canopy with its hanging lantern, the darshan pass sheds with red
//    boards, the free shoe stand, flower stalls under blue umbrellas, queue railings, the ornate lamp posts, and
//    across the road the glass-fronted jewellers and a steel frame under construction.
// Local frame = scene frame (metres, north = -z). Everything stands on window.__groundH.
import { Builder, Geo, M4, X, rng, createMaterials, catenary, lowGeo } from "./heritage_kit.js?v=51.3";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const DEV = '"Tiro Devanagari Marathi", "Noto Sans Devanagari", "Mangal", serif';
const SANS = '"Inter", "Segoe UI", Arial, sans-serif';

// ------------------------------------------------------------------ geometry helpers
function uv(g, u0, v0, u1, v1) { for (let k = 0; k < g.u.length; k += 2) { g.u[k] = u0 + g.u[k] * (u1 - u0); g.u[k + 1] = v0 + g.u[k + 1] * (v1 - v0); } return g; }
// a panel drawn on both faces (for hanging boards)
function panel2(w, h) { const g = Geo.panel(w, h); const b = Geo.panel(w, h); const base = g.p.length / 3; for (let k = 0; k < b.p.length; k += 3) { g.p.push(-b.p[k], b.p[k + 1], -b.p[k + 2] - 0.002); g.n.push(0, 0, -1); } for (let k = 0; k < b.u.length; k += 2) g.u.push(1 - b.u[k], b.u[k + 1]); for (let k = 0; k < b.i.length; k++) g.i.push(base + b.i[k]); return g; }
// corrugated sheet w (x) by d (z), wave along x, lying flat at y=0
function corrugated(w, d, pitch = 0.076, amp = 0.018) {
  const g = { p: [], n: [], u: [], i: [] }; const n = Math.max(2, Math.round(w / (pitch / 4)));
  for (let k = 0; k <= n; k++) {
    const x = -w / 2 + (k / n) * w, y = Math.sin((x / pitch) * 2 * PI) * amp, dy = Math.cos((x / pitch) * 2 * PI) * amp * 2 * PI / pitch;
    const l = Math.hypot(dy, 1);
    for (const z of [-d / 2, d / 2]) { g.p.push(x, y, z); g.n.push(-dy / l, 1 / l, 0); g.u.push(x, z); }
    if (k) { const a = (k - 1) * 2; g.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  return g;
}
// pleated fabric ceiling (accordion folds across x), w by d, fold depth f, lying at y=0 hanging down
function pleats(w, d, folds, f) {
  const g = { p: [], n: [], u: [], i: [] };
  for (let k = 0; k <= folds * 2; k++) {
    const x = -w / 2 + (k / (folds * 2)) * w, y = k % 2 ? -f : 0;
    for (let j = 0; j <= 6; j++) { const z = -d / 2 + (j / 6) * d; const sag = Math.sin((j / 6) * PI) * f * 0.8; g.p.push(x, y - sag, z); g.n.push(0, -1, 0); g.u.push(k % 2, j / 6); }
    if (k) { const a = (k - 1) * 7, b = k * 7; for (let j = 0; j < 6; j++) g.i.push(a + j, b + j, b + j + 1, a + j, b + j + 1, a + j + 1); }
  }
  return g;
}

// ------------------------------------------------------------------ painted textures
function tcanvas(T, w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const paint = () => { const ctx = c.getContext("2d"); ctx.clearRect(0, 0, w, h); draw(ctx, w, h); };
  paint();
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, repaint: () => { paint(); tex.needsUpdate = true; } };
}
function fitText(ctx, txt, x, y, maxW, px, font) { let s = px; ctx.font = `${s}px ${font}`; while (ctx.measureText(txt).width > maxW && s > 8) { s -= 2; ctx.font = `${s}px ${font}`; } ctx.fillText(txt, x, y); }

// Shop signboards (generic names of the kinds of shops on this road): [marathi, english, bg, fg, accent]
const SHOPS = [
  ["श्री गणेश ज्वेलर्स", "SHREE GANESH JEWELLERS", "#7a0d12", "#ffd36a", "#ffd36a"],
  ["लक्ष्मी साडी सेंटर", "LAXMI SAREE CENTRE", "#f7e7b4", "#9c1020", "#9c1020"],
  ["कसबा स्वीट मार्ट", "KASBA SWEET MART", "#c8102e", "#ffffff", "#ffe27a"],
  ["अमृततुल्य", "SPECIAL CHAI", "#fff4d6", "#b3261e", "#1f6b3a"],
  ["Desi Delight", "SNACKS • THALI • PARTY ORDERS", "#142b6f", "#ffffff", "#ffcc33"],
  ["मोरया पूजा साहित्य", "POOJA SAHITYA", "#ff8c1a", "#5a1a00", "#fff"],
  ["न्यू महाराष्ट्र स्टील", "STEEL & BRASS WARE", "#1d4f91", "#ffffff", "#ffd400"],
  ["आनंद फरसाण", "FARSAN • CHIKKI", "#ffd400", "#a0101a", "#a0101a"],
  ["ओम मेडिकल", "OM MEDICAL & GENERAL", "#0e7a3e", "#ffffff", "#ffffff"],
  ["सह्याद्री बुक डेपो", "BOOKS & STATIONERY", "#ffffff", "#1a3c8c", "#d62828"],
  ["पेशवाई पैठणी", "PAITHANI • SILK", "#5b1a5e", "#ffd36a", "#ffd36a"],
  ["राजमुद्रा मिसळ", "MISAL • VADA PAV", "#e8501b", "#fff", "#fff3b0"],
  ["बाप्पा फुले भंडार", "FLOWERS • GARLANDS", "#f4c20d", "#7a1d00", "#c0392b"],
  ["मोरेश्वर कटलरी", "CUTLERY & GIFTS", "#2b2b2b", "#ffcc33", "#ffcc33"],
  ["पुणेरी लस्सी", "LASSI • 20/-", "#ffffff", "#c8102e", "#0b6e4f"],
  ["साई मोबाईल", "MOBILE • RECHARGE", "#d62828", "#ffffff", "#ffffff"],
  ["शिवनेरी कापड", "CLOTH MERCHANTS", "#004e7c", "#ffffff", "#f7c948"],
  ["महालक्ष्मी बांगडी", "BANGLES • KANGAN", "#e0218a", "#ffffff", "#ffe600"],
  ["गजानन भांडार", "GENERAL STORES", "#f2efe6", "#243b6b", "#c1272d"],
  ["चैतन्य ऑप्टिक्स", "OPTICIANS", "#0b3d2e", "#e8f5e9", "#9be7b4"],
  ["वक्रतुंड फोटो", "PHOTO STUDIO", "#111111", "#ffffff", "#f39c12"],
  ["कोल्हापुरी चप्पल", "KOLHAPURI CHAPPAL", "#7b4a1e", "#fff2cc", "#fff2cc"],
  ["सुवर्ण अलंकार", "GOLD • SILVER", "#f1d27a", "#5a0d0d", "#5a0d0d"],
  ["अष्टविनायक हॉटेल", "PURE VEG RESTAURANT", "#0a5c36", "#ffffff", "#ffd400"],
];
function drawSigns(ctx, w, h) { // 4 x 8 atlas of 512 x 128 boards
  const cw = w / 4, ch = h / 8;
  SHOPS.forEach((s, k) => {
    const x = (k % 4) * cw, y = Math.floor(k / 4) * ch, [mr, en, bg, fg, ac] = s;
    ctx.fillStyle = bg; ctx.fillRect(x, y, cw, ch);
    const gr = ctx.createLinearGradient(0, y, 0, y + ch); gr.addColorStop(0, "rgba(255,255,255,0.18)"); gr.addColorStop(0.5, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(0,0,0,0.18)");
    ctx.fillStyle = gr; ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = ac; ctx.lineWidth = 5; ctx.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = fg;
    ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 2;
    fitText(ctx, mr, x + cw / 2, y + ch * 0.42, cw - 40, 62, /[a-z]/i.test(mr) ? SANS : DEV);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.fillStyle = ac;
    fitText(ctx, en, x + cw / 2, y + ch * 0.8, cw - 60, 22, SANS);
    // a small Ganpati / swastik roundel on some
    if (k % 3 === 0) { ctx.fillStyle = ac; ctx.beginPath(); ctx.arc(x + 34, y + ch / 2, 18, 0, 2 * PI); ctx.fill(); ctx.fillStyle = bg; ctx.font = `24px ${DEV}`; ctx.fillText("ॐ", x + 34, y + ch / 2 + 2); }
  });
  // row 7: vertical board faces (used rotated) and menu standees
  const y = 6 * ch;
  const vert = [["लस्सी", "20", "#e31b23"], ["वडापाव", "15", "#1b7f3a"], ["चहा", "10", "#ff9f1c"], ["कुल्फी", "30", "#1d4f91"]];
  vert.forEach(([t, p, bg], k) => {
    const x = k * cw; ctx.fillStyle = bg; ctx.fillRect(x, y, cw, ch);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    fitText(ctx, t, x + cw * 0.35, y + ch / 2, cw * 0.55, 64, DEV);
    ctx.fillStyle = "#ffe600"; ctx.beginPath(); ctx.arc(x + cw * 0.8, y + ch / 2, 46, 0, 2 * PI); ctx.fill();
    ctx.fillStyle = bg; ctx.font = `bold 56px ${SANS}`; ctx.fillText(p, x + cw * 0.8, y + ch / 2 + 3);
  });
  const y2 = 7 * ch; // menu boards with food photos (blocks of colour)
  for (let k = 0; k < 4; k++) {
    const x = k * cw; ctx.fillStyle = ["#fff3d6", "#1f1f1f", "#ffe9b0", "#102a5c"][k]; ctx.fillRect(x, y2, cw, ch);
    for (let j = 0; j < 6; j++) { ctx.fillStyle = ["#d9822b", "#f2c14e", "#b5451b", "#7fb069", "#e4572e", "#f6d55c"][(j + k) % 6]; ctx.fillRect(x + 14 + (j % 3) * 164, y2 + 10 + Math.floor(j / 3) * 58, 150, 50); ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.ellipse(x + 89 + (j % 3) * 164, y2 + 35 + Math.floor(j / 3) * 58, 50, 16, 0, 0, 2 * PI); ctx.fill(); }
  }
}
function drawFlex(ctx, w, h) { // big first-floor flex boards; row 0 (bottom) is the co-op bank sign
  const rows = [
    ["श्री गणेश सहकारी बँक लि., पुणे", "SHREE GANESH SAHAKARI BANK LTD.", "#f3ead8", "#12306b", "#b3261e"],
    ["न्यू फॅशन कलेक्शन", "LADIES WEAR • DRESS MATERIAL • KURTIS", "#e0218a", "#ffffff", "#ffe600"],
    ["श्री समर्थ ज्वेलर्स", "GOLD • SILVER • DIAMONDS  ☎ 020-2445", "#1d4f91", "#ffd400", "#ffffff"],
    ["महावीर साडी सेंटर", "SAREES • PAITHANI • WHOLESALE & RETAIL", "#ffd400", "#b3101a", "#1d3b8c"],
  ];
  const rh = h / 4;
  rows.forEach(([mr, en, bg, fg, ac], k) => {
    const y = h - (k + 1) * rh;
    ctx.fillStyle = bg; ctx.fillRect(0, y, w, rh);
    ctx.fillStyle = ac; ctx.fillRect(0, y, w, 8); ctx.fillRect(0, y + rh - 8, w, 8);
    ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = fg;
    fitText(ctx, mr, 110, y + rh * 0.42, w * 0.58, 64, DEV);
    ctx.fillStyle = ac; fitText(ctx, en, 110, y + rh * 0.8, w * 0.8, 20, `bold ${SANS}`);
    ctx.beginPath(); ctx.arc(55, y + rh / 2, 40, 0, 2 * PI); ctx.fillStyle = ac; ctx.fill(); ctx.fillStyle = bg; ctx.textAlign = "center"; ctx.font = `44px ${DEV}`; ctx.fillText("श्री", 55, y + rh / 2 + 3);
    for (let j = 0; j < 3; j++) { ctx.fillStyle = `hsl(${(k * 70 + j * 40) % 360},55%,${55 + j * 8}%)`; ctx.fillRect(w * 0.72 + j * 92, y + 16, 84, rh - 32); ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.beginPath(); ctx.arc(w * 0.72 + j * 92 + 42, y + rh * 0.42, 22, 0, 2 * PI); ctx.fill(); }
  });
}
function drawGoods(ctx, w, h) { // 4 stock variants side by side, each 256 x 256: shelves of saree stacks, brass, sweets, jewellery cases
  const R = rng(7);
  for (let v = 0; v < 4; v++) {
    const x0 = v * (w / 4), cw = w / 4;
    ctx.fillStyle = ["#2a1a12", "#1d1510", "#3a2a1c", "#140c0c"][v]; ctx.fillRect(x0, 0, cw, h);
    for (let row = 0; row < 5; row++) {
      const y = h - (row + 1) * (h / 5);
      ctx.fillStyle = "#5b3b22"; ctx.fillRect(x0, y + h / 5 - 6, cw, 6); // shelf
      let x = x0 + 4;
      while (x < x0 + cw - 8) {
        const iw = 10 + R() * 22, ih = (h / 5) * (0.45 + R() * 0.45);
        if (v === 0) ctx.fillStyle = `hsl(${Math.floor(R() * 360)},${60 + R() * 30}%,${40 + R() * 20}%)`;
        else if (v === 1) ctx.fillStyle = R() < 0.6 ? `hsl(40,${60 + R() * 20}%,${45 + R() * 20}%)` : `hsl(0,0%,${65 + R() * 20}%)`;
        else if (v === 2) ctx.fillStyle = R() < 0.5 ? `hsl(${20 + R() * 30},80%,${50 + R() * 20}%)` : (R() < 0.5 ? "#f5f0e1" : "#c0392b");
        else ctx.fillStyle = R() < 0.7 ? `hsl(45,${70 + R() * 20}%,${50 + R() * 15}%)` : "#e8e8f0";
        if (v === 1) { ctx.beginPath(); ctx.ellipse(x + iw / 2, y + h / 5 - 6 - ih / 2, iw / 2, ih / 2, 0, 0, 2 * PI); ctx.fill(); }
        else ctx.fillRect(x, y + h / 5 - 6 - ih, iw, ih);
        x += iw + 2;
      }
    }
    if (v === 3) { ctx.fillStyle = "rgba(255,240,200,0.25)"; ctx.fillRect(x0, h * 0.78, cw, h * 0.22); }
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(255,235,190,0.25)"); g.addColorStop(1, "rgba(0,0,0,0.25)"); ctx.fillStyle = g; ctx.fillRect(x0, 0, cw, h);
  }
}
function drawShutter(ctx, w, h) { // rolling shutter slats, 1 m tile
  for (let y = 0; y < h; y += 8) { const g = ctx.createLinearGradient(0, y, 0, y + 8); g.addColorStop(0, "#9aa3a8"); g.addColorStop(0.5, "#c9d0d3"); g.addColorStop(1, "#6f787d"); ctx.fillStyle = g; ctx.fillRect(0, y, w, 8); }
  const R = rng(3); for (let k = 0; k < 60; k++) { ctx.fillStyle = `rgba(90,60,30,${R() * 0.15})`; ctx.fillRect(R() * w, R() * h, 4 + R() * 30, 2 + R() * 30); }
}
function drawAwning(ctx, w, h) { // 3 stripe schemes in thirds of v
  const sch = [["#d62828", "#f8f1e5"], ["#1b7f3a", "#f8f1e5"], ["#1d4f91", "#ffd400"]];
  sch.forEach(([a, b], k) => { for (let x = 0; x < w; x += 32) { ctx.fillStyle = (x / 32) % 2 ? a : b; ctx.fillRect(x, (k * h) / 3, 32, h / 3); } });
  ctx.fillStyle = "rgba(0,0,0,0.12)"; for (let k = 0; k < 3; k++) ctx.fillRect(0, (k * h) / 3 + h / 3 - 10, w, 10);
}
function drawTin(ctx, w, h) {
  ctx.fillStyle = "#8d8f88"; ctx.fillRect(0, 0, w, h); const R = rng(11);
  for (let k = 0; k < 220; k++) { ctx.fillStyle = R() < 0.5 ? `rgba(120,70,30,${0.15 + R() * 0.3})` : `rgba(230,230,220,${R() * 0.15})`; const x = R() * w, y = R() * h; ctx.fillRect(x, y, 3 + R() * 20, 1 + R() * 60); }
}
function drawArchSign(ctx, w, h) {
  ctx.fillStyle = "#fbf7ee"; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#c0392b"; ctx.lineWidth = 8; ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#5a2a0a"; fitText(ctx, "पुणे महानगरपालिका", w / 2, h * 0.17, w * 0.4, 44, DEV);
  ctx.fillStyle = "#b0171f"; ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = 4;
  fitText(ctx, "ग्रामदैवत श्री कसबा गणपती मंदिर प्रवेशद्वार", w / 2, h * 0.55, w - 60, 120, DEV);
  ctx.shadowBlur = 0; ctx.fillStyle = "#3a2a1a";
  fitText(ctx, "संकल्पना : पुणे महानगरपालिका • कसबा पेठ", w / 2, h * 0.87, w * 0.6, 28, DEV);
}
function drawFan(ctx, w, h) { // the crown's scalloped fans: concentric red / cream / ochre rings on a half disc
  ctx.clearRect(0, 0, w, h); const cx = w / 2, cy = h;
  const cols = ["#b3261e", "#f4e4c1", "#d9822b", "#f4e4c1", "#b3261e", "#f2c14e", "#b3261e", "#f4e4c1"];
  for (let k = 0; k < cols.length; k++) { const r = h * (1 - k / cols.length); ctx.fillStyle = cols[k]; ctx.beginPath(); ctx.arc(cx, cy, r, PI, 2 * PI); ctx.fill(); }
  ctx.strokeStyle = "rgba(90,30,10,0.6)"; ctx.lineWidth = 3;
  for (let k = 0; k < 24; k++) { const a = PI + (k / 24) * PI; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * h * 0.55, cy + Math.sin(a) * h * 0.55); ctx.lineTo(cx + Math.cos(a) * h, cy + Math.sin(a) * h); ctx.stroke(); }
  ctx.fillStyle = "#c0392b"; ctx.beginPath(); ctx.arc(cx, cy - h * 0.18, h * 0.12, 0, 2 * PI); ctx.fill();
}
function drawLotus(ctx, w, h) {
  ctx.fillStyle = "#e8a33c"; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2, 0, 2 * PI); ctx.fill();
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI + ring * 0.26; ctx.fillStyle = ring ? "#f7d9a8" : "#c0392b"; ctx.beginPath(); ctx.ellipse(w / 2 + Math.cos(a) * w * (0.3 - ring * 0.12), h / 2 + Math.sin(a) * h * (0.3 - ring * 0.12), w * 0.13, w * 0.05, a, 0, 2 * PI); ctx.fill(); }
  ctx.fillStyle = "#f2c14e"; ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.08, 0, 2 * PI); ctx.fill();
}
function drawTemple(ctx, w, h) { // boards near Dagdusheth: 0 darshan pass, 1 darshan pass (short), 2 free shoe stand, 3 Shrimant sign roundel
  const rows = h / 4;
  const board = (y, mr, en, price) => {
    ctx.fillStyle = "#d7261e"; ctx.fillRect(0, y, w, rows); ctx.strokeStyle = "#fff"; ctx.lineWidth = 5; ctx.strokeRect(6, y + 6, w - 12, rows - 12);
    ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    fitText(ctx, mr, 24, y + rows * 0.36, w * 0.4, 46, DEV);
    if (price) fitText(ctx, price, 24, y + rows * 0.74, w * 0.25, 30, SANS);
    ctx.beginPath(); ctx.arc(w * 0.47, y + rows / 2, rows * 0.32, 0, 2 * PI); ctx.fillStyle = "#fff"; ctx.fill(); ctx.fillStyle = "#d7261e"; ctx.textAlign = "center"; ctx.font = `bold ${Math.round(rows * 0.4)}px ${DEV}`; ctx.fillText("ॐ", w * 0.47, y + rows / 2 + 2);
    ctx.fillStyle = "#fff"; ctx.textAlign = "left"; fitText(ctx, en, w * 0.55, y + rows / 2, w * 0.42, 54, `bold ${SANS}`);
  };
  board(0, "तात्काळ दर्शन", "DARSHAN PASS 100/-", "१००/-");
  board(rows, "दर्शन रांग", "DARSHAN QUEUE  →", "");
  ctx.fillStyle = "#d7261e"; ctx.fillRect(0, rows * 2, w, rows); ctx.strokeStyle = "#fff"; ctx.lineWidth = 5; ctx.strokeRect(6, rows * 2 + 6, w - 12, rows - 12);
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  fitText(ctx, "मोफत चप्पल स्टँड", w * 0.27, rows * 2.5, w * 0.45, 52, DEV); fitText(ctx, "FREE SHOE STAND", w * 0.74, rows * 2.5, w * 0.45, 56, `bold ${SANS}`);
  ctx.fillStyle = "#c8102e"; ctx.fillRect(0, rows * 3, w, rows); ctx.fillStyle = "#ffe08a";
  fitText(ctx, "श्रीमंत दगडूशेठ हलवाई गणपती मंदिर", w / 2, rows * 3.5, w - 40, 60, DEV);
}

// ------------------------------------------------------------------ main
export function buildStreetscape(T, { quality = 1, facades, groundH } = {}) {
  const mats = createMaterials(T, { quality });
  const G = groundH || (() => 0);
  const hi = quality >= 1;
  const R = rng(49);
  const b = new Builder();
  const stalls = []; // for the people: where customers stand (x, z, facing yaw)

  // custom materials
  const signs = tcanvas(T, 2048, 1024, drawSigns);
  mats.nightOf(mats.register("signs", new T.MeshStandardMaterial({ map: signs.tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: signs.tex, emissiveIntensity: 0.05 })), 0.05, 0.7);
  const flex = tcanvas(T, 1024, 512, drawFlex);
  mats.nightOf(mats.register("flex", new T.MeshStandardMaterial({ map: flex.tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: flex.tex, emissiveIntensity: 0.05 })), 0.05, 0.55);
  const goods = tcanvas(T, 1024, 256, drawGoods);
  mats.nightOf(mats.register("goods", new T.MeshStandardMaterial({ map: goods.tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: goods.tex, emissiveIntensity: 0.15 })), 0.15, 0.9);
  const shut = tcanvas(T, 128, 128, drawShutter); shut.tex.wrapS = shut.tex.wrapT = T.RepeatWrapping;
  mats.register("shutter", new T.MeshStandardMaterial({ map: shut.tex, roughness: 0.5, metalness: 0.6 }));
  const awn = tcanvas(T, 256, 192, drawAwning); awn.tex.wrapS = T.RepeatWrapping;
  mats.register("awning", new T.MeshStandardMaterial({ map: awn.tex, roughness: 0.85, side: T.DoubleSide }));
  const tin = tcanvas(T, 256, 256, drawTin); tin.tex.wrapS = tin.tex.wrapT = T.RepeatWrapping; tin.tex.repeat.set(0.5, 0.5);
  mats.register("tin", new T.MeshStandardMaterial({ map: tin.tex, roughness: 0.55, metalness: 0.55, side: T.DoubleSide }));
  const archSign = tcanvas(T, 2048, 256, drawArchSign);
  mats.register("archSign", new T.MeshStandardMaterial({ map: archSign.tex, roughness: 0.6 }));
  const fan = tcanvas(T, 512, 256, drawFan);
  mats.register("archFan", new T.MeshStandardMaterial({ map: fan.tex, roughness: 0.7, transparent: true, alphaTest: 0.5, side: T.DoubleSide }));
  const lotus = tcanvas(T, 256, 256, drawLotus);
  mats.register("lotus", new T.MeshStandardMaterial({ map: lotus.tex, roughness: 0.7, transparent: true, alphaTest: 0.5 }));
  const boards = tcanvas(T, 1024, 512, drawTemple);
  mats.nightOf(mats.register("boards", new T.MeshStandardMaterial({ map: boards.tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: boards.tex, emissiveIntensity: 0.06, side: T.DoubleSide })), 0.06, 0.6);
  const col = (k, c, o = {}) => mats.register(k, new T.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }));
  col("ochre", 0xd9a441); col("archRed", 0xb3261e); col("cream", 0xf3ead8, { roughness: 0.9 }); col("orangePaint", 0xe8731c);
  col("whitePaint", 0xf4f1ea, { roughness: 0.9 }); col("steel", 0x8b949a, { roughness: 0.45, metalness: 0.7 }); col("rust", 0x7a5a44, { roughness: 0.7, metalness: 0.4 });
  col("acUnit", 0xe8e8e2, { roughness: 0.6 }); col("blueGlass", 0x5d89a8, { roughness: 0.08, metalness: 0.5 }); col("umbBlue", 0x2f4fa8, { side: T.DoubleSide });
  col("umbR", 0xd62828, { side: T.DoubleSide }); col("umbY", 0xf4c20d, { side: T.DoubleSide }); col("umbG", 0x1b7f3a, { side: T.DoubleSide }); col("umbB", 0x1d4f91, { side: T.DoubleSide });
  col("tarp", 0x2d6cdf, { side: T.DoubleSide }); col("lantern", 0xe0301e, { emissive: 0x501000, emissiveIntensity: 0.3 }); col("elephant", 0x8f8a86);
  col("tile", 0xc9c1b0, { roughness: 0.8 }); col("plastic", 0x3a7bd5, { roughness: 0.5 }); col("concrete", 0xa8a39a, { roughness: 0.95 });
  col("wireBlack", 0x151515, { roughness: 0.6 });
  const sign = (k) => { const c = k % 4, r = Math.floor(k / 4); return [c / 4, 1 - (r + 1) / 8, (c + 1) / 4, 1 - r / 8]; };

  // ---------------------------------------------------------------- umbrellas, stalls, lamps (shared parts)
  function umbrella(x, y, z, r, scheme, h = 2.3, tilt = 0) {
    const keys = scheme === "blue" ? ["umbBlue"] : scheme === "rainbow" ? ["umbR", "umbY", "umbG", "umbB"] : ["umbR", "cloth"];
    b.with([Tr(x, y, z), RZ(tilt)], () => {
      b.add("steel", Geo.prism(0.02, 0.02, h + 0.35, 6));
      const n = 8;
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * 2 * PI, a1 = ((k + 1) / n) * 2 * PI;
        const g = { p: [0, h + 0.35, 0, Math.cos(a0) * r, h, -Math.sin(a0) * r, Math.cos(a1) * r, h, -Math.sin(a1) * r], n: [0, 1, 0, 0, 1, 0, 0, 1, 0], u: [0.5, 1, 0, 0, 1, 0], i: [0, 1, 2] };
        b.add(keys[k % keys.length], g);
        b.add(keys[k % keys.length], { p: [Math.cos(a0) * r, h, -Math.sin(a0) * r, Math.cos(a1) * r, h, -Math.sin(a1) * r, Math.cos(a1) * r, h - 0.12, -Math.sin(a1) * r, Math.cos(a0) * r, h - 0.12, -Math.sin(a0) * r], n: [Math.cos(a0), 0, -Math.sin(a0), Math.cos(a1), 0, -Math.sin(a1), Math.cos(a1), 0, -Math.sin(a1), Math.cos(a0), 0, -Math.sin(a0)], u: [0, 1, 1, 1, 1, 0, 0, 0], i: [0, 3, 2, 0, 2, 1] });
      }
    });
  }
  function ornateLamp(x, z, yaw = 0, arms = 4) { // bronze post with scroll arms, lotus crown and lanterns (Dagdusheth / Laxmi Rd style)
    const y = G(x, z);
    b.with([Tr(x, y, z), RY(yaw)], () => {
      b.box("concrete", 0.7, 0.45, 0.7); b.box("bronze", 0.5, 0.35, 0.5, Tr(0, 0.45, 0));
      b.add("bronze", Geo.lathe([[0.24, 0.8], [0.2, 1.0], [0.14, 1.25], [0.12, 4.6], [0.17, 4.75], [0.11, 4.9], [0.09, 5.6]], hi ? 12 : 8));
      for (const yy of [1.6, 2.8, 4.0]) b.add("bronze", Geo.lathe([[0.09, yy], [0.14, yy + 0.06], [0.09, yy + 0.12]], 10));
      for (let k = 0; k < arms; k++) {
        const a = (k / arms) * 2 * PI + PI / 4;
        const path = []; for (let s = 0; s <= 10; s++) { const t = s / 10; const rr = 0.15 + t * 0.95, yy = 4.7 + Math.sin(t * PI) * 0.45 - t * 0.15; path.push([Math.cos(a) * rr, yy, -Math.sin(a) * rr]); }
        b.add("bronze", Geo.tube(path, 0.05, 6));
        // curl under the arm
        const curl = []; for (let s = 0; s <= 10; s++) { const t = s / 10, ang = t * 1.6 * PI; curl.push([Math.cos(a) * (0.35 + Math.cos(ang) * 0.12), 4.45 + Math.sin(ang) * 0.12, -Math.sin(a) * (0.35 + Math.cos(ang) * 0.12)]); }
        b.add("bronze", Geo.tube(curl, 0.02, 5));
        const lx = Math.cos(a) * 1.1, lz = -Math.sin(a) * 1.1;
        b.add("bronze", Geo.lathe([[0.001, 0], [0.09, 0.05], [0.12, 0.12]], 8), Tr(lx, 4.55, lz));
        b.add("lamp", Geo.lathe([[0.12, 0.12], [0.2, 0.32], [0.16, 0.52], [0.07, 0.6]], 10), Tr(lx, 4.55, lz));
        b.add("bronze", Geo.lathe([[0.08, 0.55], [0.12, 0.62], [0.02, 0.78]], 8), Tr(lx, 4.55, lz));
      }
      // lotus crown with a lantern on top
      const petals = hi ? 10 : 6;
      for (let k = 0; k < petals; k++) b.add("bronze", Geo.lathe([[0.001, 0], [0.09, 0.15], [0.001, 0.38]], 5), Tr(0, 5.55, 0), RY((k / petals) * 2 * PI), RZ(-0.55), Tr(0, 0, 0));
      b.add("lamp", Geo.lathe([[0.12, 5.75], [0.2, 5.95], [0.17, 6.2], [0.06, 6.3]], 10));
      b.add("bronze", Geo.lathe([[0.1, 6.3], [0.14, 6.36], [0.02, 6.6]], 8));
    });
  }
  function railing(x0, z0, x1, z1, h = 1.0, post = 2.0) {
    const y0 = G(x0, z0), y1 = G(x1, z1), L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / post));
    for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t; b.add("steel", Geo.prism(0.03, 0.03, h, 6), Tr(x, y, z)); }
    for (const hh of [h * 0.45, h]) b.add("steel", Geo.tube([[x0, y0 + hh, z0], [x1, y1 + hh, z1]], 0.025, 6));
  }
  function counterStall(x, z, yaw, w, d, { roof = null, goodsV = 2, glass = false, board = -1 } = {}) { // a street stall/cart
    const y = G(x, z);
    b.with([Tr(x, y, z), RY(yaw)], () => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add("steel", Geo.prism(0.03, 0.03, 0.85, 6), Tr(sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05)));
      b.box("steel", w, 0.06, d, Tr(0, 0.85, 0)); b.box("teak", w - 0.04, 0.7, d - 0.04, Tr(0, 0.12, 0));
      if (glass) { b.box("glass", w * 0.9, 0.55, d * 0.6, Tr(0, 0.91, 0)); b.add("goods", uv(Geo.panel(w * 0.85, 0.45), goodsV / 4, 0, (goodsV + 1) / 4, 0.4), Tr(0, 0.95, d * 0.2)); }
      else {
        const heaps = Math.max(2, Math.round(w / 0.45));
        for (let k = 0; k < heaps; k++) {
          const key = ["marigold", "marigoldY", "redCloth", "cloth", "marigold"][(k + goodsV) % 5], hx = -w / 2 + 0.25 + k * ((w - 0.5) / Math.max(1, heaps - 1));
          b.add(key, lowGeo.sphere(0.16, 8, 5), Tr(hx, 0.9, 0), S(1.2, 0.55, 1.6));
          for (let j = 0; j < (hi ? 7 : 3); j++) b.add(key, lowGeo.sphere(0.05 + R() * 0.03, 6, 4), Tr(hx + (R() - 0.5) * 0.3, 0.98 + R() * 0.06, (R() - 0.5) * d * 0.6));
        }
        // garland strings hanging along the front
        for (let k = 0; k < Math.round(w / 0.18); k++) { const gx = -w / 2 + 0.1 + k * 0.18; b.add(k % 3 ? "marigold" : "marigoldY", Geo.tube([[gx, 0.85, d / 2 + 0.04], [gx, 0.2, d / 2 + 0.04]], 0.035, 5)); }
        for (let k = 0; k < 3; k++) b.add("leaf", lowGeo.sphere(0.09, 6, 4), Tr(-w / 2 + 0.3 + k * (w - 0.6) / 2, 0.93, -d * 0.3), S(1.5, 0.5, 1));
      }
      if (board >= 0) { const [u0, v0, u1, v1] = sign(board); b.add("signs", uv(Geo.panel(w, w / 4), u0, v0, u1, v1), Tr(0, 2.05, d / 2 + 0.02)); b.box("steel", 0.04, 2.3, 0.04, Tr(-w / 2 + 0.02, 0, d / 2)); b.box("steel", 0.04, 2.3, 0.04, Tr(w / 2 - 0.02, 0, d / 2)); }
    });
    if (roof) umbrella(x, y, z, Math.max(w, d) * 0.85, roof);
    stalls.push({ x: +(x + Math.sin(yaw) * (d / 2 + 0.6)).toFixed(2), z: +(z + Math.cos(yaw) * (d / 2 + 0.6)).toFixed(2), yaw: +(yaw + PI).toFixed(3) });
  }

  // ---------------------------------------------------------------- shopfronts on the baked building fronts
  const fronts = facades?.fronts || [];
  const special = (x, z) => {
    if (x > 100 && z > 41 && z < 55) return "templeFront";   // the white and orange temple-style building beside the arch
    if (x > 100 && z > 305 && z < 318) return "glass";       // jewellers with a glass front, opposite the darshan sheds
    if (x > 100 && z > 318 && z < 327.5) return "sweet";     // sweet and farsan shop with a red and white board
    if (x > 100 && z > 327.5 && z < 336) return "bank";      // co-op bank: big Marathi sign, cream scalloped awning
    if (x > 100 && z > 336 && z < 348) return "steelFrame";  // six-storey steel frame going up
    return null;
  };
  let bayCount = 0;
  for (const f of fronts) {
    let [ax, az] = f.a, [ex, ez] = f.e;
    let ux = ex - ax, uz = ez - az; const L = Math.hypot(ux, uz); ux /= L; uz /= L;
    if (-uz * f.n[0] + ux * f.n[1] < 0) { [ax, az, ex, ez] = [ex, ez, ax, az]; ux = -ux; uz = -uz; }
    const yaw = Math.atan2(-uz, ux);
    const y0 = f.y0; let H = f.y1 - f.y0; if (H < 2.6) continue;
    const kind = f.road === "kasba" ? (f.n[1] > 0 ? "wada" : null) : special((ax + ex) / 2, (az + ez) / 2);
    const nb = Math.max(1, Math.round(L / 3.8)), bw = L / nb;
    b.push(Tr(ax, y0, az), RY(yaw), Tr(0, 0, 0.04)); // local: x along the front, z out to the road, y up from the lowest ground
    const gf = Math.min(3.5, H - 0.2);
    if (kind === "glass") { // glass curtain wall over a jewellery showroom, six storeys
      const HH = Math.max(H, 19); if (HH > H) { b.box("concrete", L, HH - H, 6, Tr(L / 2, H, -3)); } const H0 = H; H = HH;
      b.box("black", L, 0.35, 0.3, Tr(L / 2, gf - 0.35, 0.15));
      b.add("blueGlass", Geo.panel(L - 0.2, H - gf - 0.4), Tr(L / 2, gf + 0.1, 0.35));
      for (let k = 0; k <= Math.round(L / 1.5); k++) b.box("steel", 0.07, H - gf - 0.3, 0.1, Tr((k * L) / Math.round(L / 1.5), gf, 0.38));
      for (let yy = gf + 1.5; yy < H - 0.5; yy += 1.5) b.box("steel", L, 0.06, 0.1, Tr(L / 2, yy, 0.38));
      b.add("glass", Geo.panel(L - 0.6, gf - 0.5), Tr(L / 2, 0.15, 0.32)); b.add("goods", uv(Geo.panel(L - 0.8, gf - 0.8), 0.75, 0, 1, 1), Tr(L / 2, 0.3, 0.2));
      const [u0, v0, u1, v1] = sign(22); b.add("signs", uv(Geo.panel(Math.min(L - 1, 9), Math.min(L - 1, 9) / 4), u0, v0, u1, v1), Tr(L / 2, gf + 0.25, 0.45));
      b.box("tile", L - 0.4, 0.18, 1.2, Tr(L / 2, 0, 0.9)); b.box("tile", L - 0.4, 0.18, 0.6, Tr(L / 2, 0.18, 0.6)); // steps
      b.add("steel", Geo.tube([[0.4, 1.0, 1.5], [L - 0.4, 1.0, 1.5]], 0.025, 6));
      b.pop(); bayCount += nb; continue;
    }
    if (kind === "wada") { // old timber-fronted wada: basalt plinth, carved teak posts, projecting balcony, tiled eaves
      const one = H < 4.2, gfh = one ? H - 0.3 : Math.min(3.0, H * 0.48);
      b.box("basalt", L, 0.5, 0.6, Tr(L / 2, 0, 0.3));
      const np = Math.max(2, Math.round(L / 1.8));
      for (let k = 0; k <= np; k++) { const x = (k * L) / np; b.box("carvedTeak", 0.2, gfh - 0.5, 0.2, Tr(x, 0.5, 0.45)); b.add("carvedTeak", Geo.lathe([[0.001, 0], [0.18, 0.02], [0.05, 0.3]], 6), Tr(x, gfh - 0.3, 0.45), RX(PI)); }
      b.box("teak", L, 0.22, 0.5, Tr(L / 2, gfh, 0.3)); // beam
      for (let k = 0; k < np; k++) { const x = ((k + 0.5) * L) / np, r = R();
        if (r < 0.5) { b.add("teak", Geo.panel(L / np - 0.3, gfh - 0.7), Tr(x, 0.55, 0.05)); b.add("iron", Geo.frame(L / np - 0.3, gfh - 0.7, 0.03, L / np - 0.5, gfh - 0.9, { bottom: true }), Tr(x, 0.55, 0.08)); }
        else { b.add("goods", uv(Geo.panel(L / np - 0.3, gfh - 0.7), (k % 4) / 4, 0, (k % 4 + 1) / 4, 1), Tr(x, 0.55, 0.05)); }
      }
      if (!one) { // first floor: projecting balcony and tall shutters
        b.box("teak", L, 0.15, 0.9, Tr(L / 2, gfh + 0.22, 0.45));
        b.add("carvedTeak", Geo.panel(L - 0.1, 0.75), Tr(L / 2, gfh + 0.37, 0.9));
        b.box("teak", L, 0.08, 0.1, Tr(L / 2, gfh + 1.1, 0.88));
        for (let k = 0; k <= np; k++) b.box("teak", 0.14, H - gfh - 0.8, 0.14, Tr((k * L) / np, gfh + 0.37, 0.85));
        for (let k = 0; k < np; k++) { const x = ((k + 0.5) * L) / np; b.add("window", Geo.panel(L / np - 0.6, 1.6), Tr(x, gfh + 0.5, 0.04)); b.add("teak", Geo.panel((L / np - 0.6) / 2, 1.6), Tr(x - (L / np - 0.6) * 0.5 - 0.15, gfh + 0.5, 0.2), RY(0.5)); }
      }
      // tiled eave sloping to the lane
      b.add("roof", { p: [0, H + 0.05, -0.2, L, H + 0.05, -0.2, L, H - 0.55, 1.5, 0, H - 0.55, 1.5], n: [0, 0.94, 0.33, 0, 0.94, 0.33, 0, 0.94, 0.33, 0, 0.94, 0.33], u: [0, 0, L, 0, L, 1.8, 0, 1.8], i: [0, 3, 2, 0, 2, 1] });
      b.add("roof", { p: [0, H - 0.55, 1.5, L, H - 0.55, 1.5, L, H - 0.62, 1.5, 0, H - 0.62, 1.5], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, L, 0, L, 0.1, 0, 0.1], i: [0, 1, 2, 0, 2, 3] });
      for (let k = 0; k <= np; k++) b.box("teak", 0.1, 0.12, 1.6, Tr((k * L) / np, H - 0.5, 0.75), RX(-0.34));
      b.pop(); bayCount += nb; continue;
    }
    if (kind === "steelFrame") { // RCC/steel frame rising a storey above the old roof, with scaffold and green net
      const top = Math.max(H + 3.2, 19.5);
      for (let k = 0; k <= Math.round(L / 3); k++) { const x = (k * L) / Math.round(L / 3); b.box("rust", 0.3, top, 0.3, Tr(x, 0, 0.5)); }
      for (let yy = 3.3; yy <= top; yy += 3.2) { b.box("rust", L, 0.35, 0.25, Tr(L / 2, yy - 0.35, 0.5)); }
      for (let k = 0; k < Math.round(L / 1.5); k++) { const x = 0.75 + k * 1.5; b.add("steel", Geo.tube([[x, 0, 1.3], [x, top, 1.3]], 0.025, 5)); b.add("steel", Geo.tube([[x, 0.2, 1.3], [x + 1.5, Math.min(top, 3.2), 1.3]], 0.02, 4)); }
      for (let yy = 1; yy < top; yy += 2) b.add("steel", Geo.tube([[0, yy, 1.3], [L, yy, 1.3]], 0.02, 4));
      b.add("greenPaint", Geo.panel(L * 0.6, top - 3.5), Tr(L * 0.65, 3.5, 1.35));
      b.box("tin", L, 2.4, 0.05, Tr(L / 2, 0, 1.6)); // site hoarding
      b.pop(); bayCount += nb; continue;
    }
    for (let k = 0; k < nb; k++) {
      const x0 = k * bw, cx = x0 + bw / 2, r = R();
      const si = kind === "sweet" ? 2 : Math.floor(R() * SHOPS.length);
      // pilasters
      b.box(kind === "templeFront" ? "whitePaint" : "plaster", 0.3, gf, 0.25, Tr(x0 + 0.15, 0, 0.12));
      if (k === nb - 1) b.box(kind === "templeFront" ? "whitePaint" : "plaster", 0.3, gf, 0.25, Tr(L - 0.15, 0, 0.12));
      const ow = bw - 0.3, oh = gf - 0.85;
      const shutDown = r < 0.14;
      const halfDown = !shutDown && r < 0.24;
      if (shutDown) b.add("shutter", uv(Geo.panel(ow, oh), 0, 0, ow, oh), Tr(cx, 0.05, 0.05));
      else if (halfDown) { b.add("goods", uv(Geo.panel(ow, oh), (si % 4) / 4 + 0.002, 0, ((si % 4) + 1) / 4 - 0.002, 1), Tr(cx, 0.05, 0.02)); b.add("shutter", uv(Geo.panel(ow, oh * 0.45), 0, 0, ow, oh * 0.45), Tr(cx, 0.05 + oh * 0.55, 0.06)); }
      if (!shutDown && !halfDown) {
        b.add("goods", uv(Geo.panel(ow, oh), (si % 4) / 4 + 0.002, 0, ((si % 4) + 1) / 4 - 0.002, 1), Tr(cx, 0.05, 0.02));
        b.add("shutter", Geo.prism(0.16, 0.16, ow, 10), Tr(cx - ow / 2, oh - 0.05, 0.2), RZ(-PI / 2)); // rolled-up shutter drum
        if (r < 0.75) { b.box("teak", ow * 0.8, 0.9, 0.55, Tr(cx, 0, 0.35)); b.box("glass", ow * 0.75, 0.3, 0.45, Tr(cx, 0.9, 0.35)); }
        if (r > 0.45 && r < 0.75) b.box("tile", ow, 0.3, 0.9, Tr(cx, 0, 0.45)); // step / otta
        b.add("bulb", Geo.box(ow * 0.6, 0.04, 0.04), Tr(cx, oh - 0.15, 0.3));
      }
      // fascia signboard
      const [u0, v0, u1, v1] = sign(si);
      const sh = Math.min(0.95, gf - oh - 0.05);
      b.box("black", bw - 0.05, sh + 0.08, 0.12, Tr(cx, oh + 0.02, 0.2));
      b.add("signs", uv(Geo.panel(bw - 0.15, sh), u0, v0, u1, v1), Tr(cx, oh + 0.06, 0.27));
      // awning below the board
      if (r > 0.35 && !shutDown) {
        const sc = Math.floor(R() * 3), dep = 0.9 + R() * 0.5;
        const g = { p: [-ow / 2, 0, 0, ow / 2, 0, 0, ow / 2, -0.35, dep, -ow / 2, -0.35, dep], n: [0, 0.94, 0.34, 0, 0.94, 0.34, 0, 0.94, 0.34, 0, 0.94, 0.34], u: [0, 1 - sc / 3, ow, 1 - sc / 3, ow, 1 - (sc + 1) / 3 + 0.02, 0, 1 - (sc + 1) / 3 + 0.02], i: [0, 3, 2, 0, 2, 1] };
        b.add("awning", g, Tr(cx, oh, 0.3));
        b.add("awning", { p: [-ow / 2, -0.35, dep, ow / 2, -0.35, dep, ow / 2, -0.6, dep, -ow / 2, -0.6, dep], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 1 - sc / 3, ow, 1 - sc / 3, ow, 1 - (sc + 1) / 3 + 0.02, 0, 1 - (sc + 1) / 3 + 0.02], i: [0, 1, 2, 0, 2, 3] }, Tr(cx, oh, 0.3));
      }
      // footpath standee / menu board
      if (r > 0.6 && r < 0.72) {
        const [a0, c0, a1, c1] = sign(28 + Math.floor(R() * 4));
        b.with([Tr(cx + (R() - 0.5) * bw * 0.5, 0, 1.6 + R() * 0.8), RY((R() - 0.5) * 0.6)], () => {
          b.add("signs", uv(Geo.panel(0.62, 1.1), a0 + (a1 - a0) * 0.2, c0, a0 + (a1 - a0) * 0.45, c1), Tr(0, 0.35, 0.02));
          b.box("steel", 0.66, 1.15, 0.03, Tr(0, 0.32, 0)); b.box("steel", 0.04, 0.35, 0.3, Tr(-0.28, 0, 0)); b.box("steel", 0.04, 0.35, 0.3, Tr(0.28, 0, 0));
        });
      }
      // upper floors
      for (let yy = gf + 0.2; yy + 2.6 < H; yy += 3.0) {
        const wr = R();
        if (kind === "templeFront") { // cream wall, orange trims, arched windows
          b.box("orangePaint", bw, 0.18, 0.2, Tr(cx, yy - 0.1, 0.12));
          b.add("window", Geo.panel(1.0, 1.5), Tr(cx, yy + 0.6, 0.03));
          b.add("orangePaint", Geo.lathe([[0.55, 0], [0.5, 0.02]], 10, { arc: PI, phase: 0 }), Tr(cx, yy + 2.1, 0.06), RX(PI / 2));
          b.add("whitePaint", Geo.frame(1.3, 2.2, 0.12, 1.0, 1.9, { bottom: true }), Tr(cx, yy + 0.45, 0.08));
          continue;
        }
        const ww = Math.min(bw - 0.9, 1.6 + R() * 0.6);
        b.add("window", Geo.panel(ww, 1.35), Tr(cx, yy + 0.75, 0.03));
        b.add(wr < 0.5 ? "teak" : "whitePaint", Geo.frame(ww + 0.16, 1.5, 0.1, ww, 1.35, { bottom: true }), Tr(cx, yy + 0.68, 0.06));
        b.box("concrete", ww + 0.5, 0.08, 0.45, Tr(cx, yy + 2.3, 0.22)); // chajja
        if (wr < 0.55) for (let g = 0; g <= Math.round(ww / 0.14); g++) b.box("iron", 0.02, 1.35, 0.02, Tr(cx - ww / 2 + g * 0.14, yy + 0.75, 0.16)); // grille
        if (wr > 0.6 && wr < 0.85) { // balcony with railing and washing
          b.box("concrete", bw - 0.4, 0.12, 0.9, Tr(cx, yy + 0.05, 0.45));
          b.add("iron", Geo.frame(bw - 0.4, 1.0, 0.03, bw - 0.5, 0.92, { bottom: false }), Tr(cx, yy + 0.17, 0.88));
          for (let g = 0; g < Math.round((bw - 0.4) / 0.12); g++) b.box("iron", 0.015, 0.92, 0.015, Tr(cx - (bw - 0.4) / 2 + g * 0.12, yy + 0.17, 0.88));
          if (hi && R() < 0.6) b.add(["cloth", "redCloth", "saffron", "tarp"][Math.floor(R() * 4)], panel2(0.5 + R() * 0.5, 0.7), Tr(cx + (R() - 0.5) * bw * 0.4, yy + 0.4, 0.92));
        }
        if (wr > 0.3 && wr < 0.55) { b.box("acUnit", 0.8, 0.55, 0.3, Tr(cx + ww / 2 + 0.05, yy + 0.2, 0.18)); b.box("black", 0.5, 0.42, 0.02, Tr(cx + ww / 2 + 0.05, yy + 0.27, 0.34)); }
        if (wr > 0.9 && yy < gf + 1) { const [a0, c0, a1, c1] = sign(24 + Math.floor(R() * 4)); b.add("signs", uv(Geo.panel(2.6, 0.62), a0, c0, a1, c1), Tr(cx + bw / 2 - 0.1, yy + 0.4, 0.75), RY(PI / 2), RZ(PI / 2)); }
      }
      // rain pipe and parapet
      if (k % 2 === 0) b.add("plastic", Geo.prism(0.05, 0.05, H, 6), Tr(x0 + 0.08, 0, 0.28));
    }
    b.box(kind === "templeFront" ? "orangePaint" : "concrete", L, 0.25, 0.3, Tr(L / 2, H - 0.25, 0.1));
    const midZ = (az + ez) / 2;
    if (kind === "bank") { // big sign across the first floor, cream scalloped awning over the ground floor
      b.add("flex", uv(Geo.panel(L - 0.4, 1.6), 0, 0, 1, 0.25), Tr(L / 2, gf + 0.4, 0.55)); b.box("black", L - 0.2, 1.75, 0.1, Tr(L / 2, gf + 0.33, 0.48));
      for (let k = 0; k < Math.round(L / 0.6); k++) b.add("cream", Geo.lathe([[0.001, 0], [0.3, 0.001]], 8, { arc: PI }), Tr(0.3 + k * 0.6, gf - 0.55, 1.35), RX(PI / 2));
      b.add("cream", { p: [0, 0, 0, L, 0, 0, L, -0.55, 1.35, 0, -0.55, 1.35], n: [0, 0.93, 0.37, 0, 0.93, 0.37, 0, 0.93, 0.37, 0, 0.93, 0.37], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 3, 2, 0, 2, 1] }, Tr(0, gf, 0.05));
    } else if (!kind && H > 7 && midZ > 150 && midZ < 305 && R() < 0.75) { // flex boards across the first floor
      const fv = Math.floor(R() * 3) + 1; b.add("flex", uv(Geo.panel(L - 0.3, 1.9), 0, fv / 4, 1, (fv + 1) / 4), Tr(L / 2, gf + 0.35, 0.62));
      b.box("steel", L - 0.2, 2.0, 0.06, Tr(L / 2, gf + 0.3, 0.56));
    }
    if (kind === "templeFront") { // small shikhara-like crests on the parapet
      const ng = 3, gw = L / ng;
      for (let k = 0; k < ng; k++) {
        const x = gw / 2 + k * gw, gh = gw * 0.55;
        const out = []; for (let j = 0; j <= 24; j++) { const t = j / 24, xx = -gw / 2 + t * gw, yy = gh * (1 - Math.abs(2 * t - 1)) * (1 + 0.12 * Math.sin(t * PI * 10)); out.push([xx, yy]); }
        const g = { p: [], n: [], u: [], i: [] }; g.p.push(0, 0, 0); g.n.push(0, 0, 1); g.u.push(0.5, 0);
        out.forEach(([xx, yy]) => { g.p.push(xx, yy, 0); g.n.push(0, 0, 1); g.u.push(xx / gw + 0.5, yy / gh); });
        for (let j = 1; j < out.length; j++) g.i.push(0, j, j + 1);
        b.add("whitePaint", g, Tr(x, H, 0.26)); b.add("orangePaint", Geo.tube(out.map(([xx, yy]) => [xx, yy + 0.04, 0]), 0.06, 5), Tr(x, H, 0.28));
        b.add("goldSmooth", Geo.lathe([[0.06, 0], [0.1, 0.12], [0.01, 0.4]], 8), Tr(x, H + gh + 0.05, 0.26));
        if (k === 1) { b.add("steel", Geo.prism(0.02, 0.02, 2.2, 5), Tr(x, H + gh, 0.26)); b.add("saffron", Geo.panel(0.9, 0.5), Tr(x + 0.45, H + gh + 1.55, 0.26)); }
      }
    }
    b.pop(); bayCount += nb;
  }

  // ---------------------------------------------------------------- footpath railings and cast-iron lamp posts along the road
  const ROAD = facades?.road || [];
  const roadX = (z) => { for (let i = 0; i + 1 < ROAD.length; i++) { const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1]; if (z >= az && z <= bz) return ax + (bx - ax) * ((z - az) / (bz - az)); } return null; };
  for (const f of fronts) {
    const [ax, az] = f.a, [ex, ez] = f.e, off = f.d - 6.8; if (off < 1.2) continue;
    const L = Math.hypot(ex - ax, ez - az); if (L < 4) continue;
    if (az > 290 && az < 352 && ax < 96) continue; // the temple forecourt has its own queue rails
    const k0 = [ax + f.n[0] * off, az + f.n[1] * off], k1 = [ex + f.n[0] * off, ez + f.n[1] * off];
    const gap = Math.min(2.4, L * 0.3), t0 = 0.5 - gap / 2 / L, t1 = 0.5 + gap / 2 / L;
    railing(k0[0], k0[1], k0[0] + (k1[0] - k0[0]) * t0, k0[1] + (k1[1] - k0[1]) * t0);
    railing(k0[0] + (k1[0] - k0[0]) * t1, k0[1] + (k1[1] - k0[1]) * t1, k1[0], k1[1]);
  }
  for (let z = -20; z <= 380; z += 27) { // overhead cables strung across the road, some with bunting
    const rx = roadX(z); if (rx == null || (z > 322 && z < 356)) continue; const gy = G(rx, z);
    for (const [dy, sg] of [[7.6, 0.7], [7.1, 0.9]]) b.add("wireBlack", Geo.tube(catenary([rx - 9, gy + dy, z], [rx + 9, gy + dy + 0.2, z + 1.5], sg, 14), 0.018, 4));
    if (hi && (z / 27) % 2 < 1 && z > 100) { const pts = catenary([rx - 9, gy + 6.6, z + 0.5], [rx + 9, gy + 6.8, z + 2], 0.8, 24); pts.forEach(([x, y, zz], k) => { if (k % 1 === 0 && k < pts.length - 1) b.add(["umbR", "umbY", "umbG", "umbB", "saffron"][k % 5], { p: [-0.18, 0, 0, 0.18, 0, 0, 0, -0.35, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 1, 1, 1, 0.5, 0], i: [0, 2, 1] }, Tr(x, y, zz)); }); }
  }
  for (let z = -40; z <= 240; z += 32) { const rx = roadX(z); if (rx != null && !(z > 20 && z < 50)) ornateLamp(rx + 7.4, z, 0, 2); }

  // ---------------------------------------------------------------- Kasba Ganpati entrance arch at the lane mouth
  {
    const cx = 101.6, cz = 33.5, laneYaw = Math.atan2(-(36.9 - 33.1), 131.2 - 99.0); // lane runs east; arch faces west
    const y = G(cx, cz), span = 9.2, P = 1.25, Hp = 6.0;
    b.push(Tr(cx, y, cz), RY(laneYaw + PI / 2)); // local x across the lane, local z towards the road (west)
    for (const s of [-1, 1]) {
      const px = s * (span / 2);
      b.box("brick", P + 0.2, 1.6, P + 0.2, Tr(px, 0, 0));              // red brick base
      b.box("ochre", P, Hp - 1.6, P, Tr(px, 1.6, 0));                   // painted pier
      b.box("cream", P + 0.15, 0.15, P + 0.15, Tr(px, 1.6, 0));
      b.box("cream", P + 0.2, 0.25, P + 0.2, Tr(px, Hp - 0.25, 0));
      for (const fz of [1, -1]) {
        b.add("lotus", Geo.panel(0.9, 0.9), Tr(px, 4.3, fz * (P / 2 + 0.01)), RY(fz > 0 ? 0 : PI));
        b.add("vermilion", Geo.lathe([[0.001, 0], [0.22, 0.08], [0.3, 0.28], [0.24, 0.48], [0.1, 0.56], [0.14, 0.62], [0.001, 0.66]], 10), Tr(px, 2.35, fz * (P / 2 + 0.2))); // painted kalash
        b.add("marigold", Geo.tube(catenary([px - 0.5, 3.4, fz * (P / 2 + 0.05)], [px + 0.5, 3.4, fz * (P / 2 + 0.05)], 0.25, 8), 0.05, 5));
      }
    }
    // beam with the sign on both faces
    const bw = span + P;
    b.box("ochre", bw, 1.3, 0.9, Tr(0, Hp - 0.1, 0));
    b.add("archSign", Geo.panel(span - 0.6, 1.05), Tr(0, Hp + 0.02, 0.46));
    b.add("archSign", Geo.panel(span - 0.6, 1.05), Tr(0, Hp + 0.02, -0.46), RY(PI));
    b.box("cream", bw + 0.2, 0.15, 1.0, Tr(0, Hp + 1.2, 0));
    // elephant head panel over the left pier (as seen from the road)
    for (const fz of [1, -1]) b.with([Tr(-span / 2, Hp + 0.75, fz * 0.55), RY(fz > 0 ? 0 : PI)], () => {
      b.add("elephant", lowGeo.sphere(0.42, 10, 8), S(1, 0.9, 0.6));
      b.add("elephant", Geo.tube(catenary([0, -0.1, 0.2], [0.05, -0.75, 0.45], -0.15, 8), (t) => 0.12 - t * 0.07, 6));
      for (const s of [-1, 1]) b.add("elephant", Geo.panel(0.45, 0.55), Tr(s * 0.42, -0.25, -0.05), RY(s * 0.5));
      b.add("goldSmooth", Geo.lathe([[0.001, 0.25], [0.2, 0.32], [0.05, 0.6]], 8));
    });
    // crown: three scalloped fans, the middle one larger, with kalash finials
    for (const [fx, fr] of [[-3.0, 1.45], [0, 1.85], [3.0, 1.45]]) {
      for (const fz of [0.51, -0.51]) b.add("archFan", Geo.panel(fr * 2, fr), Tr(fx, Hp + 1.35, fz), RY(fz > 0 ? 0 : PI));
      b.add("ochre", Geo.lathe([[fr + 0.08, 0], [fr + 0.08, 0.001]], 16, { arc: PI }), Tr(fx, Hp + 1.35, 0), RX(PI / 2), S(1, 1, 1));
      b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.14, 0.06], [0.2, 0.2], [0.12, 0.34], [0.05, 0.38], [0.08, 0.44], [0.001, 0.65]], 10), Tr(fx, Hp + 1.35 + fr, 0));
    }
    for (const s of [-1, 1]) b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.16, 0.08], [0.24, 0.26], [0.14, 0.42], [0.001, 0.75]], 10), Tr(s * span / 2, Hp + 1.35, 0));
    b.pop();
    // stalls beside the arch (south side, as in the photo): rainbow-umbrella cart, vada pav counter, juice stall
    counterStall(100.2, 40.6, -PI / 2, 1.6, 0.9, { roof: "rainbow", goodsV: 2, glass: true });
    counterStall(101.2, 44.2, -PI / 2, 2.4, 1.1, { goodsV: 2, glass: true, board: 11 });
    counterStall(101.0, 48.4, -PI / 2, 2.0, 1.0, { roof: "stripe", goodsV: 0, board: 14 });
    counterStall(102.6, 27.0, -PI / 2, 1.8, 1.0, { roof: "rainbow", goodsV: 1, board: 5 });
    // the lane behind: tarp and cables over the old timber-fronted wada side
    b.add("wireBlack", Geo.tube(catenary([103, y + 7.2, 29.5], [126, y + 7.5, 38.5], 0.8, 14), 0.02, 4));
    b.add("wireBlack", Geo.tube(catenary([103, y + 6.6, 37.5], [126, y + 6.9, 31.0], 0.7, 14), 0.02, 4));
  }

  // ---------------------------------------------------------------- around Dagdusheth Mandir (west side of the road)
  {
    const fx = 92.4; // road edge in front of the temple (the temple front plane is x = 92.7)
    // red pleated canopy over the passage just north of the temple front, with the hanging red lantern
    const cz = 328.8, cw = 5.0, cd = 8.5, top = G(fx - 4, cz) + 5.2;
    b.with([Tr(fx - cd / 2 + 0.6, top, cz)], () => {
      const sl = Math.atan2(1.0, cd);
      b.add("redCloth", pleats(cd, cw, 30, 0.1), RZ(-sl));
      b.add("saffron", Geo.panel(cd, cw), Tr(0, 0.12, cw / 2), RZ(-sl), RX(-PI / 2)); // backing sheet seen from above
      // scalloped valance along the road
      for (let k = 0; k < 10; k++) b.add("redCloth", Geo.lathe([[0.001, 0], [0.26, 0.001]], 10, { arc: PI }), Tr(cd / 2, -0.75, -cw / 2 + 0.25 + k * 0.5), RY(PI / 2), RX(PI / 2));
      b.box("steel", 0.08, 0.08, cw, Tr(cd / 2, 0, 0));
      for (const s of [-1, 1]) b.add("steel", Geo.prism(0.06, 0.06, 5.2, 8), Tr(cd / 2, -5.2, s * cw / 2));
      // lantern (akash kandil)
      b.add("wireBlack", Geo.tube([[cd / 2 - 1.6, 0, 0], [cd / 2 - 1.6, -1.0, 0]], 0.01, 4));
      b.add("lantern", Geo.lathe([[0.001, -1.0], [0.22, -1.12], [0.38, -1.45], [0.34, -1.75], [0.18, -1.95], [0.001, -2.0]], 8), Tr(cd / 2 - 1.6, 0, 0));
      for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * PI; b.add("saffron", Geo.panel(0.03, 0.75), Tr(cd / 2 - 1.6 + Math.cos(a) * 0.12, -2.75, Math.sin(a) * 0.12)); }
    });
    // sign board on the canopy front
    b.add("boards", uv(Geo.panel(4.6, 0.62), 0, 0.0, 1, 0.25), Tr(fx + 0.65, top - 1.0, cz), RY(PI / 2), RX(0.2));
    // darshan pass and shoe stand sheds: a long lean-to on steel posts in front of the buildings
    const z0 = 297.5, z1 = cz - cw / 2 - 0.2, back = 88.6, front = fx + 0.4;
    const ys = G(front, (z0 + z1) / 2), sd = front - back, eave = 3.2, ridge = 3.9;
    b.with([Tr((back + front) / 2, ys, (z0 + z1) / 2)], () => {
      const len = z1 - z0;
      // sloped tin roof
      b.add("tin", corrugated(sd + 0.6, len), Tr(0, (eave + ridge) / 2, 0), RZ(-Math.atan2(ridge - eave, sd)));
      for (let k = 0; k <= Math.round(len / 3.2); k++) {
        const z = -len / 2 + (k * len) / Math.round(len / 3.2);
        b.add("steel", Geo.prism(0.05, 0.05, eave, 8), Tr(sd / 2 - 0.05, 0, z));
        b.add("steel", Geo.prism(0.05, 0.05, ridge, 8), Tr(-sd / 2 + 0.05, 0, z));
        b.box("steel", sd, 0.08, 0.06, Tr(0, (eave + ridge) / 2 - 0.1, z), RZ(-Math.atan2(ridge - eave, sd)));
      }
      b.box("plaster", 0.15, ridge, len, Tr(-sd / 2 + 0.08, 0, 0));
      for (const [pz, v] of [[-3.5, 3], [4.5, 1], [8.5, 0]]) b.add("flex", uv(Geo.panel(2.6, 0.9), 0, v / 4, 1, (v + 1) / 4), Tr(-sd / 2 + 0.17, 2.6, pz), RY(PI / 2));
      b.box("tile", sd, 0.12, len, Tr(0, 0, 0)); // raised floor
      // front boards
      b.add("boards", uv(Geo.panel(6.5, 0.85), 0, 0.75, 1, 1), Tr(sd / 2 + 0.08, eave - 0.9, 3.5), RY(PI / 2));
      b.add("boards", uv(Geo.panel(6.5, 0.85), 0, 0.75, 1, 1), Tr(sd / 2 + 0.08, eave - 0.9, -6.5), RY(PI / 2));
      b.add("boards", uv(Geo.panel(3.4, 0.85), 0, 0.25, 1, 0.5), Tr(sd / 2 + 0.08, eave - 0.9, -11.2), RY(PI / 2));
      b.add("boards", uv(Geo.panel(3.0, 0.75), 0, 0.5, 1, 0.75), Tr(sd / 2 + 0.12, eave - 0.2, -1.5), RY(PI / 2));
      // pass counter with window and queue pens
      b.box("teak", 1.0, 1.05, 3.5, Tr(sd / 2 - 0.6, 0.12, 3.5)); b.box("glass", 0.06, 1.0, 3.2, Tr(sd / 2 - 0.55, 1.17, 3.5));
      b.box("whitePaint", 0.9, 2.1, 1.4, Tr(sd / 2 - 0.55, 0.12, 0.5)); // kiosk
      // shoe racks (pigeon holes with chappals)
      for (let k = 0; k < 4; k++) {
        const z = -len / 2 + 1.2 + k * 1.6;
        b.box("steel", 0.5, 1.8, 1.4, Tr(-sd / 2 + 0.45, 0.12, z));
        for (let r2 = 0; r2 < 5; r2++) for (let c2 = 0; c2 < 4; c2++) b.box(["black", "rust", "redCloth", "tarp"][(r2 + c2 + k) % 4], 0.28, 0.06, 0.12, Tr(-sd / 2 + 0.72, 0.25 + r2 * 0.34, z - 0.5 + c2 * 0.33));
      }
      b.box("teak", 0.8, 0.9, 5.0, Tr(sd / 2 - 0.5, 0.12, -len / 2 + 3.2)); // shoe counter
    });
    // flower and garland stalls under blue umbrellas along the road edge in front of the sheds
    for (const [z, v] of [[300.2, 0], [303.6, 1], [307.0, 2], [317.5, 3], [321.0, 0]]) counterStall(front + 0.8, z, PI / 2, 1.5, 0.9, { roof: "blue", goodsV: v });
    // queue railings: along the temple front and the shed, plus the queue pen
    railing(front + 0.2, z0, front + 0.2, 299.2); railing(front + 0.2, 309.5, front + 0.2, 316.0);
    railing(fx + 0.6, 331.8, fx + 0.6, 336.0); railing(fx + 0.6, 346.5, fx + 0.6, 351.0);
    railing(fx - 1.0, 324.0, fx - 1.0, 326.2, 1.1, 1.0); railing(fx - 2.0, 324.0, fx - 2.0, 326.2, 1.1, 1.0);
    // dustbin and the ornate lamp posts beside the canopy and along both footpaths
    b.add("plastic", Geo.prism(0.32, 0.38, 0.8, 12), Tr(front + 0.5, G(front, 314), 314.0));
    ornateLamp(fx + 0.5, cz + cw / 2 + 0.6);
    ornateLamp(fx + 0.6, 296.2);
    ornateLamp(fx + 0.6, 352.5);
    for (let z = 250; z <= 372; z += 24) ornateLamp(99 + 7.6, z + 4, 0, 4);
    // railing along the east footpath kerb
    railing(106.4, 290.0, 106.4, 305.0); railing(106.4, 313.0, 106.4, 328.0); railing(106.4, 336.0, 106.4, 350.0);
  }

  const group = b.build(T, (k) => mats.get(k), "Streetscape_HD");
  // repaint the Devanagari boards once the font has loaded
  try {
    const ready = document.fonts?.load ? document.fonts.load(`64px "Tiro Devanagari Marathi"`, "कसबा गणपती") : Promise.resolve();
    ready.then(() => { signs.repaint(); archSign.repaint(); boards.repaint(); flex.repaint(); }).catch(() => {});
  } catch {}
  return { group, mats, tris: b.tris, stalls, bays: bayCount };
}

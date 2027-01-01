// FC Road (Gopal Krishna Gokhale Path) and JM Road (Jangli Maharaj Path) on the Deccan map (v52).
// The road-facing fronts of the buildings along both roads are baked in fcjm_fronts.js (tools/fcjm/bake_fronts.js),
// and the empty stretches get infill shop blocks (tools/fcjm/infill.py). This module dresses every front the way the
// two roads look: cafés and eateries with open fronts, glass fashion showrooms under white/grey ACP cladding with
// lit fascia boxes, banks, bookshops, opticians and mobile shops, older two and three storey buildings with shops
// below and balconies, grilles and chajjas above, glass office fronts on the taller JM Road blocks, vertical
// projecting boards, AC units, black water tanks on the roofs. Nothing stands on the footpath: every part is within
// 1.3 m of the wall, and awnings and boards start above 2.5 m.
// Not yet checked against Street View (the PC link failed on 2027-01-01): the shop mix and facades are generic for
// each road, built from the map data, the earlier survey notes and published descriptions of the 2018 redesign.
// Performance: one palette material for all plain colours, a handful of other materials, near detail merged per
// 90 m cell and shown only near the camera (Quality Fast: closer), a cheap far version (sign band + shop glass) always.
import { Builder, Geo, M4, rng, createMaterials } from "./heritage_kit.js?v=51.3";
import { FCJM } from "./fcjm_fronts.js?v=52.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const DEV = '"Tiro Devanagari Marathi", "Noto Sans Devanagari", "Mangal", serif';
const SANS = '"Inter", "Segoe UI", Arial, sans-serif';

// ------------------------------------------------------------------ palette (one material for all plain colours)
const PAL = [
  "#efe6d2", "#f6f3ec", "#e9d9c0", "#d9c7a7", "#cfd3d6", "#f1efe9", "#e2c9b6", "#c9b48f", // 0-7 plasters: cream, white, beige, sand, grey, off-white, pink, ochre
  "#e9ebec", "#9aa1a6", "#2b2e31", "#3d4a57", "#7b2a2a", "#1c5a7a", "#c9a227", "#4b4f54", // 8-15 ACP white, ACP grey, ACP black, slate, maroon, teal, gold, charcoal
  "#b9bec2", "#8d9296", "#141414", "#a6a096", "#c8c2b4", "#e6e4de", "#20262b", "#5b3a24", // 16-23 aluminium, steel, black, concrete, tile, AC white, tank black, teak
  "#2f6b2a", "#4d8a34", "#8a5a2b", "#d8d2c4", "#b22222", "#1f4f91", "#e07b1a", "#ffffff", // 24-31 leaf, light leaf, terracotta pot, kerb stone, red, blue, orange, white
];
const P = Object.fromEntries(["cream", "white", "beige", "sand", "grey", "offwhite", "pink", "ochre", "acp", "acpGrey", "acpBlack", "slate", "maroon", "teal", "gold", "charcoal",
  "alu", "steel", "black", "concrete", "tile", "acWhite", "tank", "teak", "leaf", "leaf2", "pot", "kerb", "red", "blue", "orange", "pure"].map((k, i) => [k, i]));
function solid(g, c) { const u = ((c % 8) + 0.5) / 8, v = 1 - (Math.floor(c / 8) + 0.5) / 4; for (let k = 0; k < g.u.length; k += 2) { g.u[k] = u; g.u[k + 1] = v; } return g; }
function flexUV(g, row) { return uvr(g, 0, 1 - (row + 1) / FLEXR + 0.003, 1, 1 - row / FLEXR - 0.003); }
function uvr(g, u0, v0, u1, v1) { for (let k = 0; k < g.u.length; k += 2) { g.u[k] = u0 + g.u[k] * (u1 - u0); g.u[k + 1] = v0 + g.u[k + 1] * (v1 - v0); } return g; }

// ------------------------------------------------------------------ painted textures
function tcanvas(T, w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d"); draw(ctx, w, h);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function fitText(ctx, txt, x, y, maxW, px, font, weight = "") { let s = px; ctx.font = `${weight} ${s}px ${font}`; while (ctx.measureText(txt).width > maxW && s > 8) { s -= 2; ctx.font = `${weight} ${s}px ${font}`; } ctx.fillText(txt, x, y); }

// Generic names of the kinds of shops on FC Road and JM Road (no real brands): [marathi, english, bg, fg, accent, style]
// style 0 = Marathi over English, 1 = modern English word with a Marathi tag, 2 = light box with coloured band
const SHOPS = [
  ["अमृततुल्य चहा", "AMRUTTULYA TEA", "#fff3d6", "#a0241b", "#1f6b3a", 0],
  ["कॉलेज कॉर्नर कॅफे", "COLLEGE CORNER CAFE", "#1d1d1d", "#ffd23f", "#e4572e", 1],
  ["पुस्तक भांडार", "BOOK DEPOT", "#0f3d5e", "#ffffff", "#f2c14e", 0],
  ["फॅशन हब", "FASHION HUB", "#111111", "#ffffff", "#e63946", 1],
  ["डेनिम स्टुडिओ", "DENIM STUDIO", "#1f3b73", "#ffffff", "#9ecbff", 1],
  ["मोबाईल वर्ल्ड", "MOBILE WORLD", "#ffffff", "#d7263d", "#1b998b", 2],
  ["चष्मा घर", "OPTICIANS", "#ffffff", "#123c69", "#ac3b61", 2],
  ["आईस्क्रीम पार्लर", "ICE CREAM PARLOUR", "#ffd6e0", "#8b1e3f", "#3f88c5", 0],
  ["नागरी सहकारी बँक", "NAGARI SAHAKARI BANK", "#0b4f8a", "#ffffff", "#f5b700", 0],
  ["डोसा कॉर्नर", "DOSA CORNER", "#fff8e1", "#2e7d32", "#c62828", 0],
  ["शूज अँड मोअर", "SHOES & MORE", "#222222", "#f4a261", "#f4a261", 1],
  ["ज्यूस सेंटर", "FRESH JUICE CENTRE", "#ffe14d", "#1b5e20", "#e65100", 0],
  ["फोटो स्टुडिओ", "PHOTO STUDIO", "#ffffff", "#333333", "#ff6f00", 2],
  ["ज्वेलर्स", "JEWELLERS", "#5c0b12", "#f7d774", "#f7d774", 0],
  ["मिसळ हाऊस", "MISAL HOUSE", "#b71c1c", "#ffffff", "#ffca28", 0],
  ["स्पोर्ट्स झोन", "SPORTS ZONE", "#0d47a1", "#ffffff", "#ffeb3b", 1],
  ["साडी दालन", "SAREE DALAN", "#f8e7c0", "#7b1fa2", "#c2185b", 0],
  ["इलेक्ट्रॉनिक्स", "ELECTRONICS", "#ffffff", "#0052a5", "#e31b23", 2],
  ["बेकरी", "BAKERY & CAKES", "#4e342e", "#ffe0b2", "#ff8a65", 1],
  ["फॅमिली रेस्टॉरंट", "FAMILY RESTAURANT", "#1b1b1b", "#ffb300", "#ffb300", 0],
  ["मेडिकल", "MEDICAL & GENERAL", "#ffffff", "#0a8f3c", "#0a8f3c", 2],
  ["एटीएम", "ATM", "#0e2a47", "#ffffff", "#ff9f1c", 1],
  ["कोचिंग क्लासेस", "COACHING CLASSES", "#ffffff", "#1a237e", "#d50000", 2],
  ["झेरॉक्स अँड प्रिंट्स", "XEROX & PRINTS", "#fffde7", "#263238", "#0277bd", 0],
  ["वडापाव", "VADA PAV", "#ff6f00", "#ffffff", "#3e2723", 0],
  ["आर्ट गॅलरी", "ART GALLERY", "#f5f5f5", "#212121", "#9c27b0", 1],
  ["कॉफी हाऊस", "COFFEE HOUSE", "#3b2a20", "#f3e5ab", "#c49a6c", 1],
  ["टूर्स अँड ट्रॅव्हल्स", "TOURS & TRAVELS", "#ffffff", "#00695c", "#f57c00", 2],
  ["डेंटल क्लिनिक", "DENTAL CLINIC", "#e0f7fa", "#006064", "#00acc1", 2],
  ["घड्याळे", "WATCH CENTRE", "#101820", "#fee715", "#fee715", 1],
  ["गिफ्ट्स", "GIFTS & TOYS", "#ff4f79", "#ffffff", "#ffd166", 1],
  ["पिझ्झेरिया", "PIZZERIA", "#1e5631", "#ffffff", "#d62828", 1],
];
const SIGN_COLS = 4, SIGN_ROWS = 8;
function drawSigns(ctx, w, h) {
  const cw = w / SIGN_COLS, ch = h / SIGN_ROWS;
  SHOPS.forEach(([mr, en, bg, fg, ac, st], k) => {
    const x = (k % SIGN_COLS) * cw, y = Math.floor(k / SIGN_COLS) * ch;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip();
    ctx.fillStyle = bg; ctx.fillRect(x, y, cw, ch);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (st === 0) {
      ctx.fillStyle = ac; ctx.fillRect(x, y + ch - 12, cw, 12); ctx.fillRect(x, y, cw, 6);
      ctx.fillStyle = fg; fitText(ctx, mr, x + cw / 2, y + ch * 0.38, cw - 30, 60, DEV, "bold");
      fitText(ctx, en, x + cw / 2, y + ch * 0.76, cw - 40, 28, SANS, "bold");
    } else if (st === 1) {
      ctx.fillStyle = ac; ctx.fillRect(x + 18, y + ch * 0.2, 10, ch * 0.6);
      ctx.fillStyle = fg; ctx.textAlign = "left"; fitText(ctx, en, x + 44, y + ch * 0.45, cw - 70, 56, SANS, "800");
      ctx.fillStyle = ac; fitText(ctx, mr, x + 46, y + ch * 0.82, cw - 80, 22, DEV);
    } else {
      const gr = ctx.createLinearGradient(0, y, 0, y + ch); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#e8e8e8");
      ctx.fillStyle = gr; ctx.fillRect(x, y, cw, ch); ctx.fillStyle = ac; ctx.fillRect(x, y, 90, ch);
      ctx.fillStyle = "#ffffff"; ctx.font = `bold 60px ${SANS}`; ctx.fillText(en[0], x + 45, y + ch / 2);
      ctx.fillStyle = fg; fitText(ctx, en, x + 90 + (cw - 90) / 2, y + ch * 0.4, cw - 120, 44, SANS, "bold");
      fitText(ctx, mr, x + 90 + (cw - 90) / 2, y + ch * 0.78, cw - 130, 26, DEV);
    }
    ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
    ctx.restore();
  });
}
const signUV = (k) => { const c = k % SIGN_COLS, r = Math.floor(k / SIGN_COLS); return [c / SIGN_COLS, 1 - (r + 1) / SIGN_ROWS, (c + 1) / SIGN_COLS, 1 - r / SIGN_ROWS]; };

// shop interiors seen through the glass: 8 variants of 256 x 256 in a 2048 x 256 strip
const GOODS = 8;
function drawGoods(ctx, w, h) {
  const cw = w / GOODS; const R = rng(7);
  for (let k = 0; k < GOODS; k++) {
    const x = k * cw;
    ctx.save(); ctx.beginPath(); ctx.rect(x, 0, cw, h); ctx.clip();
    const warm = [0, 1, 4, 5].includes(k);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, warm ? "#f6e3c0" : "#eef2f5"); g.addColorStop(1, warm ? "#8a6a48" : "#8c959c");
    ctx.fillStyle = g; ctx.fillRect(x, 0, cw, h);
    ctx.fillStyle = "rgba(255,255,240,0.9)"; for (let i = 0; i < 3; i++) ctx.fillRect(x + 20 + i * 80, 8, 50, 6); // ceiling lights
    if (k === 0) { // clothes racks and mannequins
      for (let i = 0; i < 14; i++) { ctx.fillStyle = `hsl(${R() * 360},55%,${40 + R() * 25}%)`; ctx.fillRect(x + 10 + i * 17, 80, 13, 70 + R() * 30); }
      ctx.fillStyle = "#333"; ctx.fillRect(x + 8, 76, cw - 16, 4);
      for (const mx of [60, 190]) { ctx.fillStyle = "#e8e2da"; ctx.beginPath(); ctx.arc(x + mx, 120, 10, 0, 7); ctx.fill(); ctx.fillStyle = `hsl(${R() * 360},60%,45%)`; ctx.fillRect(x + mx - 14, 132, 28, 60); ctx.fillStyle = "#2a3a5a"; ctx.fillRect(x + mx - 11, 192, 22, 55); }
    } else if (k === 1) { // café: tables, chairs, menu board, counter
      ctx.fillStyle = "#2b2118"; ctx.fillRect(x + 20, 40, 110, 60); ctx.fillStyle = "#f3e7c9"; ctx.font = `16px ${SANS}`; for (let i = 0; i < 5; i++) ctx.fillRect(x + 30, 50 + i * 10, 60 + R() * 30, 3);
      ctx.fillStyle = "#6b4a2e"; ctx.fillRect(x + 150, 130, 100, 60);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = "#4a3222"; ctx.fillRect(x + 20 + i * 45, 180, 34, 6); ctx.fillRect(x + 35 + i * 45, 186, 4, 50); }
      for (let i = 0; i < 4; i++) { ctx.fillStyle = `hsl(${R() * 40},40%,${30 + R() * 30}%)`; ctx.beginPath(); ctx.arc(x + 30 + i * 40, 160, 9, 0, 7); ctx.fill(); ctx.fillRect(x + 22 + i * 40, 168, 16, 26); }
    } else if (k === 2) { // bookshop shelves
      for (let r = 0; r < 6; r++) { ctx.fillStyle = "#5b3a24"; ctx.fillRect(x + 6, 30 + r * 36, cw - 12, 4); for (let i = 0; i < 28; i++) { ctx.fillStyle = `hsl(${R() * 360},45%,${30 + R() * 35}%)`; ctx.fillRect(x + 8 + i * 8.6, 34 + r * 36 - 0, 7, 30 - R() * 8); } }
    } else if (k === 3) { // mobile / electronics: white counters, lit display walls
      ctx.fillStyle = "#1b2430"; ctx.fillRect(x + 10, 30, cw - 20, 90);
      for (let i = 0; i < 12; i++) { ctx.fillStyle = `hsl(${200 + R() * 80},70%,${50 + R() * 20}%)`; ctx.fillRect(x + 18 + (i % 6) * 38, 40 + Math.floor(i / 6) * 40, 26, 32); }
      ctx.fillStyle = "#fafafa"; ctx.fillRect(x + 20, 170, cw - 40, 40); ctx.fillStyle = "#d32f2f"; ctx.fillRect(x + 20, 170, cw - 40, 6);
    } else if (k === 4) { // jewellery: glass cases, gold glints, red back wall
      ctx.fillStyle = "#6d1418"; ctx.fillRect(x, 20, cw, 110);
      for (let i = 0; i < 20; i++) { ctx.fillStyle = `rgba(255,${190 + R() * 50},80,0.9)`; ctx.beginPath(); ctx.arc(x + 14 + R() * (cw - 28), 40 + R() * 80, 3 + R() * 4, 0, 7); ctx.fill(); }
      ctx.fillStyle = "rgba(220,235,240,0.8)"; ctx.fillRect(x + 10, 160, cw - 20, 50); ctx.fillStyle = "#c9a227"; ctx.fillRect(x + 10, 208, cw - 20, 6);
    } else if (k === 5) { // restaurant: warm tables, people silhouettes
      for (let i = 0; i < 6; i++) { ctx.fillStyle = "#7a2e1e"; ctx.fillRect(x + 10 + (i % 3) * 82, 150 + Math.floor(i / 3) * 50, 60, 6); ctx.fillStyle = `hsl(${R() * 50},30%,${25 + R() * 30}%)`; ctx.beginPath(); ctx.arc(x + 25 + (i % 3) * 82, 125 + Math.floor(i / 3) * 50, 9, 0, 7); ctx.fill(); ctx.fillRect(x + 17 + (i % 3) * 82, 133 + Math.floor(i / 3) * 50, 16, 20); }
      ctx.fillStyle = "#ffcc80"; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + 32 + i * 64, 40, 10, 0, 7); ctx.fill(); }
    } else if (k === 6) { // bank: blue counters, queue
      ctx.fillStyle = "#0b4f8a"; ctx.fillRect(x, 140, cw, 50); ctx.fillStyle = "#e3f2fd"; ctx.fillRect(x, 120, cw, 20);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = "#cfd8dc"; ctx.fillRect(x + 20 + i * 48, 100, 30, 18); }
      ctx.fillStyle = "#f5b700"; ctx.fillRect(x + 10, 30, 120, 30);
    } else { // shoes on shelves
      for (let r = 0; r < 5; r++) { ctx.fillStyle = "#ddd"; ctx.fillRect(x + 6, 50 + r * 40, cw - 12, 4); for (let i = 0; i < 9; i++) { ctx.fillStyle = `hsl(${R() * 360},40%,${25 + R() * 50}%)`; ctx.fillRect(x + 12 + i * 27, 38 + r * 40, 20, 12); } }
    }
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(x, 0, cw, h);
    ctx.restore();
  }
}
function drawAwning(ctx, w, h) { // 4 stripe schemes in quarters of v
  const sch = [["#c62828", "#ffffff"], ["#1b5e20", "#f1f8e9"], ["#0d47a1", "#e3f2fd"], ["#3e2723", "#d7ccc8"]];
  sch.forEach(([a, b], k) => { for (let x = 0; x < w; x += 16) { ctx.fillStyle = (x / 16) % 2 ? a : b; ctx.fillRect(x, (k * h) / 4, 16, h / 4); } });
}
const FLEXR = 6;
function drawFlex(ctx, w, h) { // first-floor flex boards stacked: coaching, sale, rooftop café, exhibition, exam coaching billboard, fashion street
  const rows = [["#ffffff", "#1a237e", "कोचिंग क्लासेस · प्रवेश सुरू", "ADMISSIONS OPEN · SCIENCE · COMMERCE"], ["#ffeb3b", "#b71c1c", "भव्य सेल · ५०% सूट", "BIG SALE · UP TO 50% OFF"],
    ["#212121", "#ffffff", "रूफटॉप कॅफे · पहिला मजला", "ROOFTOP CAFE · FIRST FLOOR"], ["#00796b", "#ffffff", "प्रदर्शन · कला दालन", "EXHIBITION · ART & CRAFT"],
    ["#0d2b6b", "#ffd600", "स्पर्धा परीक्षा मार्गदर्शन · UPSC · MPSC", "CIVIL SERVICES COACHING · NEW BATCH"], ["#1565c0", "#ffffff", "फॅशन स्ट्रीट", "FASHION STREET · FC ROAD"]];
  rows.forEach(([bg, fg, mr, en], k) => { const y = (k * h) / FLEXR, hh = h / FLEXR; ctx.fillStyle = bg; ctx.fillRect(0, y, w, hh); ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle"; fitText(ctx, mr, w / 2, y + hh * 0.38, w - 40, 52, DEV, "bold"); fitText(ctx, en, w / 2, y + hh * 0.75, w - 60, 28, SANS, "bold"); });
}

function drawHoarding(ctx, w, h) { // green corrugated tin with graffiti (Fergusson College boundary on FC Rd)
  const R = rng(11); ctx.fillStyle = "#2f6f3e"; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 8) { ctx.fillStyle = (x / 8) % 2 ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.08)"; ctx.fillRect(x, 0, 4, h); }
  const cols = ["#ffeb3b", "#ff5722", "#e91e63", "#00bcd4", "#ffffff", "#8bc34a", "#9c27b0"];
  for (let i = 0; i < 9; i++) { const x = R() * w, y = h * (0.25 + R() * 0.5); ctx.fillStyle = cols[Math.floor(R() * cols.length)]; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(x, y, 40 + R() * 80, 20 + R() * 30, R() * 0.6 - 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = cols[Math.floor(R() * cols.length)]; ctx.font = `bold ${30 + R() * 30}px ${SANS}`; ctx.textAlign = "center"; ctx.fillText(["PUNE", "FC", "ART", "KATTA", "१८८५", "PEACE", "DECCAN"][i % 7], x, y + 12); }
  ctx.globalAlpha = 1; ctx.fillStyle = "#c9c2b0"; ctx.fillRect(0, h - 10, w, 10);
}
function drawGranite(ctx, w, h) { // dark green granite cladding with posters
  const R = rng(5); ctx.fillStyle = "#1f3b2d"; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 600; i++) { ctx.fillStyle = R() < 0.5 ? "rgba(0,0,0,0.3)" : "rgba(180,200,190,0.15)"; ctx.fillRect(R() * w, R() * h, 2, 2); }
  ctx.strokeStyle = "rgba(0,0,0,0.5)"; for (let x = 0; x < w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let i = 0; i < 7; i++) { ctx.fillStyle = `hsl(${R() * 360},70%,${50 + R() * 30}%)`; const x = 10 + R() * (w - 60), y = h * 0.3 + R() * h * 0.3; ctx.fillRect(x, y, 36, 50); ctx.fillStyle = "#222"; ctx.fillRect(x + 4, y + 6, 28, 5); ctx.fillRect(x + 4, y + 16, 20, 3); }
}

// Street View 2026 notes (thread "View Pune streets in Street View"): fronts that get their own treatment
function special(road, side, z) {
  if (road === "fc" && side === "L" && z > 5 && z < 62) return "fashion";       // FC Rd fashion street market (east, 18.5197)
  if (road === "fc" && side === "L" && z > 150 && z < 190) return "brick";      // maroon brick-front 2-storey block (18.5185)
  if (road === "fc" && side === "L" && z > -300 && z < -200) return "glass";    // glass and white commercial blocks opposite the college
  if (road === "fc" && side === "L" && z > -665 && z < -585) return "redglass"; // red glass shop under a grey/blue glass block (18.5256)
  if (road === "fc" && side === "R" && z > -665 && z < -585) return "coaching"; // coaching boards and a red fascia band
  if (road === "jm" && side === "L" && z > -5 && z < 30) return "redband";      // 4 storeys, red band on the 2nd floor, blue fascia (18.5199)
  if (road === "jm" && side === "L" && z > -170 && z < -120) return "blueband"; // eye hospital: white, blue glass band (18.5213)
  if (road === "jm" && side === "L" && z > -365 && z < -295) return "saisq";    // blue glass curtain block with a coaching billboard (Ghole Rd corner)
  if (road === "jm" && side === "L" && z > -580 && z < -530) return "granite";  // dark green granite wall with posters (18.5250)
  return null;
}

// ------------------------------------------------------------------ builder
export function buildFCJMStreet(T, { quality = 1 } = {}) {
  const mats = createMaterials(T, { quality });
  const fast = !!window.__quality?.fast;
  const NEAR_R = fast ? 85 : 140, CELL = 90;
  const hi = quality >= 1 && !fast;
  const R = rng(52);

  // materials
  const pal = tcanvas(T, 64, 32, (ctx) => PAL.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect((i % 8) * 8, Math.floor(i / 8) * 8, 8, 8); }));
  pal.magFilter = T.NearestFilter; pal.minFilter = T.NearestFilter; pal.generateMipmaps = false; pal.anisotropy = 1;
  mats.register("pal", new T.MeshStandardMaterial({ map: pal, roughness: 0.8, metalness: 0.05 }));
  const signs = tcanvas(T, 2048, 1024, drawSigns);
  mats.nightOf(mats.register("signs", new T.MeshStandardMaterial({ map: signs, roughness: 0.5, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.08 })), 0.08, 0.85);
  const goods = tcanvas(T, 2048, 256, drawGoods);
  mats.nightOf(mats.register("goods", new T.MeshStandardMaterial({ map: goods, roughness: 0.8, emissive: 0xffffff, emissiveMap: goods, emissiveIntensity: 0.18 })), 0.18, 1.0);
  const awn = tcanvas(T, 256, 256, drawAwning); awn.wrapS = T.RepeatWrapping;
  mats.register("awning", new T.MeshStandardMaterial({ map: awn, roughness: 0.85, side: T.DoubleSide }));
  const flex = tcanvas(T, 1024, 768, drawFlex);
  mats.nightOf(mats.register("flex", new T.MeshStandardMaterial({ map: flex, roughness: 0.6, emissive: 0xffffff, emissiveMap: flex, emissiveIntensity: 0.05 })), 0.05, 0.6);
  mats.register("glassF", new T.MeshStandardMaterial({ color: 0x9fc3d6, roughness: 0.06, metalness: 0.4, transparent: true, opacity: 0.32, depthWrite: false }));
  const hoard = tcanvas(T, 512, 256, drawHoarding); hoard.wrapS = T.RepeatWrapping;
  mats.register("hoarding", new T.MeshStandardMaterial({ map: hoard, roughness: 0.6, metalness: 0.3, side: T.DoubleSide }));
  const gran = tcanvas(T, 256, 256, drawGranite); gran.wrapS = gran.wrapT = T.RepeatWrapping;
  mats.register("granite", new T.MeshStandardMaterial({ map: gran, roughness: 0.35, metalness: 0.1 }));
  mats.register("tin", new T.MeshStandardMaterial({ color: 0x8a8f93, roughness: 0.5, metalness: 0.6, side: T.DoubleSide }));
  mats.register("curtain", new T.MeshStandardMaterial({ color: 0x5f8aa6, roughness: 0.08, metalness: 0.6 }));
  const getMat = (k) => mats.get(k);

  const far = new Builder();
  const cells = new Map(); // key -> { b: Builder, x, z }
  const cellOf = (x, z) => { const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let c = cells.get(k); if (!c) { c = { b: new Builder(), x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL }; cells.set(k, c); } return c; };
  const pbox = (b, c, w, h, d, ...ms) => b.add("pal", solid(Geo.box(w, h, d), c), ...ms);
  const ppanel = (b, c, w, h, ...ms) => b.add("pal", solid(Geo.panel(w, h), c), ...ms);

  const fronts = FCJM.fronts;
  let bays = 0, infills = 0;
  for (const f of fronts) {
    let [ax, az] = f.a, [ex, ez] = f.e;
    let ux = ex - ax, uz = ez - az; const L = Math.hypot(ux, uz); if (L < 2.5) continue; ux /= L; uz /= L;
    if (-uz * f.n[0] + ux * f.n[1] < 0) { [ax, az, ex, ez] = [ex, ez, ax, az]; ux = -ux; uz = -uz; }
    const yaw = Math.atan2(-uz, ux);
    const y0 = f.y0; let H = f.y1 - f.y0; if (H < 2.8) continue;
    const mx = (ax + ex) / 2, mz = (az + ez) / 2;
    const near = cellOf(mx, mz).b;
    const rr = rng(Math.round(mx * 13 + mz * 7) >>> 0);
    const fc = f.road === "fc";
    // building style
    const sr = rr();
    // infill blocks get full windows; existing buildings already show windows in their texture, so they either keep
    // them (with AC units and boards added) or get a new face that covers them: glass curtain wall or ACP cladding
    const sp = special(f.road, f.side, mz);
    let style = f.infill ? (sr < 0.4 ? "old" : sr < 0.7 ? "acp" : "plain")
      : (H > 10 && sr < (fc ? 0.3 : 0.5)) ? "glass" : sr < 0.62 ? "clad" : "keep";
    if (sp === "glass" || sp === "redglass" || sp === "saisq") style = H > 7 ? "glass" : "clad";
    else if (sp === "fashion" || sp === "brick" || sp === "redband" || sp === "blueband") style = sp;
    else if (sp === "coaching" || sp === "granite") style = "keep";
    const wallC = [P.cream, P.white, P.beige, P.sand, P.grey, P.offwhite, P.pink, P.ochre][Math.floor(rr() * 8)];
    const gf = Math.min(4.2, H - 0.3);
    const nb = Math.max(1, Math.round(L / (style === "glass" ? 6 : 4.2))), bw = L / nb;
    const M = [Tr(ax, y0, az), RY(yaw)];
    near.push(...M); far.push(...M);

    if (f.infill) { // the block itself: walls, slab, parapet, tank (all in the far builder, it is a whole building)
      const D = f.infill; infills++;
      far.add("pal", solid(Geo.box(L, H, D, { top: true }), wallC), Tr(L / 2, -0.3, -D / 2 - 0.05));
      far.add("pal", solid(Geo.box(L + 0.1, 0.9, 0.2), P.concrete), Tr(L / 2, H - 0.3, -0.05));
      far.add("pal", solid(Geo.box(0.2, 0.9, D), P.concrete), Tr(0.1, H - 0.3, -D / 2 - 0.05));
      far.add("pal", solid(Geo.box(0.2, 0.9, D), P.concrete), Tr(L - 0.1, H - 0.3, -D / 2 - 0.05));
      far.add("pal", solid(Geo.box(L, 0.9, 0.2), P.concrete), Tr(L / 2, H - 0.3, -D + 0.05));
      // upper-floor windows on the side walls (cheap)
      for (let yy = gf + 0.9; yy + 1.6 < H; yy += 3.1) for (const sx of [0, L]) for (let dz = 1.8; dz < D - 1; dz += 3.2) {
        far.add("window", Geo.panel(1.1, 1.3), Tr(sx + (sx ? 0.02 : -0.02), yy, -dz), RY(sx ? PI / 2 : -PI / 2));
        near.add("pal", solid(Geo.frame(1.26, 1.42, 0.08, 1.1, 1.3, { bottom: true }), P.white), Tr(sx + (sx ? 0.04 : -0.04), yy - 0.06, -dz), RY(sx ? PI / 2 : -PI / 2));
        near.add("pal", solid(Geo.box(1.5, 0.08, 0.45), P.concrete), Tr(sx + (sx ? 0.22 : -0.22), yy + 1.5, -dz), RY(PI / 2));
      }
      // black plastic water tanks and the stair head room
      const nt = L > 10 ? 2 : 1;
      for (let t = 0; t < nt; t++) near.add("pal", solid(Geo.prism(0.7, 0.7, 1.3, 12), P.tank), Tr(L * (t + 1) / (nt + 1), H + 0.6, -D * 0.6));
      for (let t = 0; t < nt; t++) near.add("pal", solid(Geo.box(1.6, 0.6, 1.6), P.concrete), Tr(L * (t + 1) / (nt + 1), H, -D * 0.6));
      pbox(far, P.concrete, 2.6, 2.4, 3, Tr(L * 0.2 + 1.3, H - 0.3, -D + 1.8));
    }

    // ---- ground floor bays
    for (let k = 0; k < nb; k++) {
      const x0 = k * bw, cx = x0 + bw / 2, r = rr();
      const si = Math.floor(rr() * SHOPS.length);
      const kind = fc ? (r < 0.3 ? "cafe" : r < 0.72 ? "glass" : r < 0.94 ? "shop" : "shut") : (r < 0.16 ? "cafe" : r < 0.76 ? "glass" : r < 0.95 ? "shop" : "shut");
      const ow = bw - 0.35, oh = gf - 1.2;
      const gi = kind === "cafe" ? (rr() < 0.5 ? 1 : 5) : [0, 2, 3, 4, 6, 7, 0, 3][Math.floor(rr() * 8)];
      const [g0, g1] = [gi / GOODS + 0.002, (gi + 1) / GOODS - 0.002];
      // far: interior picture + fascia board (2 quads)
      far.add("goods", uvr(Geo.panel(ow, oh), g0, 0, g1, 1), Tr(cx, 0.08, 0.06));
      const [u0, v0, u1, v1] = signUV(si);
      const sh = Math.min(1.0, gf - oh - 0.15);
      far.add("signs", uvr(Geo.panel(bw - 0.2, sh), u0, v0, u1, v1), Tr(cx, oh + 0.12, 0.34));
      bays++;
      // near: pilasters, frames, doors, awnings, lights
      pbox(near, style === "acp" || style === "clad" ? P.acpGrey : wallC, 0.35, gf, 0.3, Tr(x0 + 0.175, 0, 0.15));
      if (k === nb - 1) pbox(near, style === "acp" || style === "clad" ? P.acpGrey : wallC, 0.35, gf, 0.3, Tr(L - 0.175, 0, 0.15));
      pbox(near, P.acpBlack, bw, sh + 0.2, 0.28, Tr(cx, oh + 0.02, 0.14)); // fascia box behind the board
      pbox(near, P.tile, ow, 0.18, 0.7, Tr(cx, 0, 0.35)); // granite step / otta
      if (kind === "glass") {
        near.add("glassF", Geo.panel(ow, oh - 0.1), Tr(cx, 0.2, 0.22));
        for (let m = 0; m <= 3; m++) pbox(near, P.alu, 0.06, oh - 0.1, 0.08, Tr(cx - ow / 2 + (m * ow) / 3, 0.2, 0.24));
        pbox(near, P.alu, ow, 0.07, 0.08, Tr(cx, 0.18, 0.24)); pbox(near, P.alu, ow, 0.07, 0.08, Tr(cx, oh + 0.03, 0.24));
        if (hi) near.add("bulb", Geo.box(0.5, 0.05, 0.05), Tr(cx - ow / 4, oh - 0.05, 0.5)), near.add("bulb", Geo.box(0.5, 0.05, 0.05), Tr(cx + ow / 4, oh - 0.05, 0.5));
      } else if (kind === "cafe") { // open front, rolled shutter drum, counter, striped awning
        pbox(near, P.steel, ow, 0.32, 0.32, Tr(cx, oh - 0.3, 0.2));
        pbox(near, P.teak, ow * 0.45, 1.0, 0.6, Tr(cx - ow * 0.22, 0.18, 0.5));
        near.add("glassF", Geo.box(ow * 0.42, 0.35, 0.5), Tr(cx - ow * 0.22, 1.18, 0.5));
        const sc = Math.floor(rr() * 4), dep = 1.1;
        const v0a = 1 - sc / 4, v1a = 1 - (sc + 1) / 4 + 0.01;
        near.add("awning", { p: [-ow / 2, 0, 0, ow / 2, 0, 0, ow / 2, -0.4, dep, -ow / 2, -0.4, dep], n: [0, 0.94, 0.34, 0, 0.94, 0.34, 0, 0.94, 0.34, 0, 0.94, 0.34], u: [0, v0a, ow, v0a, ow, v1a, 0, v1a], i: [0, 3, 2, 0, 2, 1] }, Tr(cx, oh + 0.02, 0.3));
        near.add("awning", { p: [-ow / 2, -0.4, dep, ow / 2, -0.4, dep, ow / 2, -0.65, dep, -ow / 2, -0.65, dep], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, v0a, ow, v0a, ow, v1a, 0, v1a], i: [0, 1, 2, 0, 2, 3] }, Tr(cx, oh + 0.02, 0.3));
        near.add("bulb", Geo.box(ow * 0.6, 0.05, 0.05), Tr(cx, oh - 0.45, 0.2));
      } else if (kind === "shop") { // traditional: rolled-up shutter, goods hanging at the front, tube light
        pbox(near, P.steel, ow, 0.3, 0.3, Tr(cx, oh - 0.28, 0.2));
        if (hi) for (let m = 0; m < 5; m++) near.add("pal", solid(Geo.box(0.35, 0.6, 0.05), [P.red, P.blue, P.orange, P.teal, P.gold][m]), Tr(cx - ow / 2 + 0.4 + m * (ow - 0.8) / 4, oh - 1.0, 0.35));
        near.add("bulb", Geo.box(ow * 0.5, 0.04, 0.04), Tr(cx, oh - 0.5, 0.15));
      } else { // shutter down (corrugated grey), padlocked
        near.add("pal", solid(Geo.panel(ow, oh), P.steel), Tr(cx, 0.1, 0.1));
        for (let m = 0; m < Math.round(oh / 0.12); m++) pbox(near, P.concrete, ow, 0.02, 0.03, Tr(cx, 0.15 + m * 0.12, 0.11));
      }
      // vertical projecting board on some bays (above 2.6 m, 0.9 m out)
      if (rr() < 0.22 && H > 6.5) {
        const [a0, c0, a1, c1] = signUV(Math.floor(rr() * SHOPS.length));
        near.with([Tr(x0 + 0.4, gf + 0.3, 0.9), RY(PI / 2)], () => {
          near.add("signs", uvr(panel2(1.6, 0.55), a0, c0, a1, c1), RZ(PI / 2), Tr(0, -0.8, 0));
          pbox(near, P.steel, 0.05, 0.05, 0.9, Tr(0, 1.7, 0.45));
        });
      }
    }

    // ---- Street View extras on the ground floor
    if (sp === "fashion") { // market stalls under red umbrellas, pressed against the building line
      for (let x = 1.2; x < L - 1; x += 2.6) {
        pbox(near, P.teak, 1.6, 0.85, 0.7, Tr(x, 0, 0.75));
        near.add("goods", uvr(Geo.panel(1.5, 0.5), 0 / GOODS + 0.01, 0.2, 1 / GOODS - 0.01, 0.8), Tr(x, 0.85, 0.75), RX(-PI / 2 + 0.3));
        near.add("pal", solid(Geo.prism(0.025, 0.025, 2.4, 5), P.steel), Tr(x, 0, 1.0));
        near.add("pal", solid(Geo.lathe([[1.05, 0], [0.001, 0.45]], 10), P.red), Tr(x, 2.3, 1.0));
      }
    } else if (sp === "redglass") { far.add("pal", solid(Geo.panel(Math.min(L - 0.4, 8), gf - 1.3), P.red), Tr(Math.min(L - 0.4, 8) / 2 + 0.2, 0.15, 0.2)); }
    else if (sp === "coaching") { far.add("pal", solid(Geo.panel(L, 0.6), P.red), Tr(L / 2, gf - 0.2, 0.36)); if (H > 7) { far.add("flex", flexUV(Geo.panel(L - 0.6, 1.8), 0), Tr(L / 2, gf + 0.5, 0.62)); if (H > 10) far.add("flex", flexUV(Geo.panel(L - 0.6, 1.8), 4), Tr(L / 2, gf + 3.6, 0.62)); } }
    else if (sp === "granite") { far.add("granite", uvr(Geo.panel(L, gf - 0.2), 0, 0, L / 3, (gf - 0.2) / 3), Tr(L / 2, 0, 0.42)); }
    if (sp === "saisq" && style === "glass") { // coaching billboard on the roof edge
      const bwid = Math.min(L - 1, 14);
      far.add("flex", flexUV(Geo.panel(bwid, 2.6), 4), Tr(L / 2, H + 0.6, 0.3));
      for (const x of [L / 2 - bwid / 2 + 0.5, L / 2, L / 2 + bwid / 2 - 0.5]) pbox(near, P.steel, 0.12, 3.3, 0.12, Tr(x, H - 0.2, 0.1));
    }

    // ---- upper floors
    const upper = H - gf;
    if (upper > 2.4) {
      if (style === "glass") { // glass office front in an aluminium grid, ACP bands
        far.add("curtain", Geo.panel(L - 0.4, upper - 0.8), Tr(L / 2, gf + 0.3, 0.12));
        pbox(near, P.acp, L, 0.5, 0.35, Tr(L / 2, gf - 0.1, 0.17));
        const nm = Math.max(2, Math.round(L / 1.5));
        for (let m = 0; m <= nm; m++) pbox(near, P.alu, 0.08, upper - 0.8, 0.12, Tr(0.2 + (m * (L - 0.4)) / nm, gf + 0.3, 0.18));
        for (let yy = gf + 0.3; yy < H - 0.4; yy += 3.1) pbox(near, P.alu, L - 0.4, 0.1, 0.14, Tr(L / 2, yy, 0.18));
        pbox(far, P.acp, L, 0.5, 0.4, Tr(L / 2, H - 0.5, 0.2));
      } else if (style === "fashion") { // grey-cream market block: arched upper panels with painted boards
        const na = Math.max(2, Math.round(L / 3.2)), aw = L / na, top = Math.min(H, gf + 6.4);
        far.add("pal", solid(Geo.panel(L, top - gf), P.grey), Tr(L / 2, gf, 0.14));
        for (let k = 0; k < na; k++) {
          const cx = (k + 0.5) * aw, ph = Math.min(2.6, top - gf - 0.6);
          far.add("flex", flexUV(Geo.panel(aw - 0.7, ph - 0.5), (k + 1) % 4), Tr(cx, gf + 0.4, 0.17));
          near.add("pal", solid(Geo.lathe([[aw / 2 - 0.2, 0], [aw / 2 - 0.35, 0.001]], 12, { arc: PI }), P.cream), Tr(cx, gf + ph - 0.1, 0.2), RX(PI / 2));
          pbox(near, P.cream, 0.35, top - gf, 0.3, Tr(k * aw + 0.175, gf, 0.15));
        }
        pbox(near, P.cream, 0.35, top - gf, 0.3, Tr(L - 0.175, gf, 0.15));
        pbox(far, P.cream, L, 0.5, 0.4, Tr(L / 2, top - 0.5, 0.2));
        far.add("flex", flexUV(Geo.panel(Math.min(L - 1, 9), 1.2), 5), Tr(L / 2, top - 1.9, 0.42)); // blue FASHION STREET board
      } else if (style === "brick") { // maroon brick-front two-storey block
        far.add("pal", solid(Geo.panel(L, upper), P.maroon), Tr(L / 2, gf, 0.14));
        for (let yy = gf + 0.6; yy + 1.8 < H; yy += 3.1) for (let k = 0; k < Math.max(1, Math.round(L / 3)); k++) { const cx = (k + 0.5) * L / Math.max(1, Math.round(L / 3)); far.add("window", Geo.panel(1.5, 1.5), Tr(cx, yy, 0.17)); near.add("pal", solid(Geo.frame(1.75, 1.7, 0.12, 1.5, 1.5, { bottom: true }), P.cream), Tr(cx, yy - 0.1, 0.2)); }
        for (let yy = gf; yy < H; yy += 0.5) pbox(near, P.red, L, 0.02, 0.02, Tr(L / 2, yy, 0.16)); // brick courses
      } else if (style === "redband" || style === "blueband") { // white block with one coloured band (education board / blue glass)
        far.add("pal", solid(Geo.panel(L, upper), P.white), Tr(L / 2, gf, 0.14));
        const by = gf + 3.2;
        if (style === "redband") { far.add("pal", solid(Geo.panel(L, 1.6), P.red), Tr(L / 2, by, 0.3)); pbox(near, P.red, L, 1.7, 0.2, Tr(L / 2, by - 0.05, 0.2)); }
        else far.add("curtain", Geo.panel(L - 0.3, 2.6), Tr(L / 2, gf + 0.3, 0.2));
        for (let yy = gf + (style === "blueband" ? 3.5 : 0.5); yy + 1.8 < H; yy += 3.1) { if (style === "redband" && Math.abs(yy - by) < 1.6) continue; const nwin = Math.max(1, Math.round(L / 2.6)); for (let k = 0; k < nwin; k++) far.add("window", Geo.panel(1.6, 1.4), Tr((k + 0.5) * L / nwin, yy + 0.4, 0.17)); }
        pbox(far, P.white, L, 0.5, 0.35, Tr(L / 2, H - 0.45, 0.18));
      } else if (style === "clad") { // ACP cladding over the old face: white/grey panels with a glass strip per floor
        const cc = [P.acp, P.acpGrey, P.acp, P.slate][Math.floor(rr() * 4)];
        far.add("pal", solid(Geo.panel(L, upper - 0.1), cc), Tr(L / 2, gf, 0.14));
        for (let yy = gf + 0.9; yy + 1.5 < H; yy += 3.1) { far.add("curtain", Geo.panel(L - 0.8, 1.2), Tr(L / 2, yy, 0.17)); pbox(near, P.alu, L - 0.7, 0.07, 0.08, Tr(L / 2, yy - 0.05, 0.18)); pbox(near, P.alu, L - 0.7, 0.07, 0.08, Tr(L / 2, yy + 1.2, 0.18)); }
        const ng = Math.max(2, Math.round(L / 1.2)); for (let m = 1; m < ng; m++) pbox(near, cc === P.slate ? P.charcoal : P.steel, 0.02, upper - 0.1, 0.02, Tr((m * L) / ng, gf, 0.16)); // panel joints
        pbox(far, cc, L, 0.5, 0.35, Tr(L / 2, H - 0.45, 0.18));
      } else if (style === "keep") { // old face stays: AC units, a dish, a first-floor board
        for (let yy = gf + 0.5; yy + 2.4 < H; yy += 3.1) for (let k = 0; k < Math.round(L / 4); k++) if (rr() < 0.35) { const x = 1 + rr() * (L - 2); pbox(near, P.acWhite, 0.85, 0.55, 0.32, Tr(x, yy + 0.2, 0.16)); near.add("pal", solid(Geo.panel(0.5, 0.42), P.charcoal), Tr(x, yy + 0.26, 0.33)); }
        if (rr() < (fc ? 0.45 : 0.35) && H > 7 && L > 5) { const fv = Math.floor(rr() * 4); far.add("flex", flexUV(Geo.panel(L - 0.6, 1.7), fv), Tr(L / 2, gf + 0.4, 0.62)); pbox(near, P.steel, L - 0.4, 1.8, 0.06, Tr(L / 2, gf + 0.35, 0.57)); }
      } else {
        const nwb = Math.max(1, Math.round(L / 3.4)), ww = L / nwb;
        for (let yy = gf + 0.35, fl = 0; yy + 2.4 < H; yy += 3.1, fl++) {
          for (let k = 0; k < nwb; k++) {
            const cx = (k + 0.5) * ww, wr = rr();
            const wW = Math.min(ww - 0.9, 1.5 + rr() * 0.7), wH = 1.4;
            far.add("window", Geo.panel(wW, wH), Tr(cx, yy + 0.7, 0.05));
            if (style === "acp") { // ACP cladding band with a strip window
              pbox(near, P.acp, ww, 0.55, 0.2, Tr(cx, yy + 2.15, 0.1)); pbox(near, P.alu, wW + 0.1, 0.08, 0.12, Tr(cx, yy + 0.66, 0.12));
              pbox(near, P.alu, wW + 0.1, 0.08, 0.12, Tr(cx, yy + 0.7 + wH, 0.12));
              continue;
            }
            near.add("pal", solid(Geo.frame(wW + 0.16, wH + 0.12, 0.1, wW, wH, { bottom: true }), style === "old" ? P.teak : P.white), Tr(cx, yy + 0.64, 0.07));
            pbox(near, P.concrete, wW + 0.5, 0.08, 0.5, Tr(cx, yy + 2.25, 0.25)); // chajja
            if (style === "old" && wr < 0.6) for (let g = 0; g <= Math.round(wW / 0.15); g++) pbox(near, P.charcoal, 0.02, wH, 0.02, Tr(cx - wW / 2 + g * 0.15, yy + 0.7, 0.16)); // grille
            if (wr > 0.62 && wr < 0.82) { // balcony with railing (and a plant)
              pbox(near, P.concrete, ww - 0.3, 0.12, 0.95, Tr(cx, yy + 0.02, 0.48));
              near.add("pal", solid(Geo.frame(ww - 0.3, 1.0, 0.04, ww - 0.4, 0.92), P.charcoal), Tr(cx, yy + 0.14, 0.93));
              if (hi) { pbox(near, P.charcoal, ww - 0.3, 0.04, 0.04, Tr(cx, yy + 0.6, 0.93)); near.add("pal", solid(Geo.prism(0.14, 0.18, 0.3, 6), P.pot), Tr(cx + ww / 3, yy + 0.14, 0.8)); near.add("pal", solid(Geo.prism(0.28, 0.05, 0.5, 6), P.leaf2), Tr(cx + ww / 3, yy + 0.42, 0.8)); }
            }
            if (wr > 0.3 && wr < 0.55) { pbox(near, P.acWhite, 0.85, 0.55, 0.3, Tr(cx + wW / 2 + 0.55, yy + 0.3, 0.2)); near.add("pal", solid(Geo.panel(0.5, 0.42), P.charcoal), Tr(cx + wW / 2 + 0.55, yy + 0.36, 0.36)); }
          }
        }
        // first-floor flex board across some fronts (coaching classes, sale, rooftop café)
        if (rr() < (fc ? 0.35 : 0.25) && H > 7 && L > 5) {
          const fv = Math.floor(rr() * 4);
          far.add("flex", flexUV(Geo.panel(L - 0.6, 1.7), fv), Tr(L / 2, gf + 0.4, 0.62));
          pbox(near, P.steel, L - 0.4, 1.8, 0.06, Tr(L / 2, gf + 0.35, 0.57));
        }
        pbox(far, style === "acp" ? P.acp : P.concrete, L, 0.35, 0.3, Tr(L / 2, H - 0.35, 0.12)); // parapet band
      }
    }
    near.pop(); far.pop();
  }

  // ---- boundary walls at the back of the footpath (Street View 2026): Fergusson tin hoarding, Sambhaji Park wall
  for (const w of FCJM.walls || []) {
    let [ax, az] = w.a, [ex, ez] = w.e; let ux = ex - ax, uz = ez - az; const L = Math.hypot(ux, uz); if (L < 1) continue; ux /= L; uz /= L;
    if (-uz * w.n[0] + ux * w.n[1] < 0) { [ax, az, ex, ez] = [ex, ez, ax, az]; ux = -ux; uz = -uz; }
    const yaw = Math.atan2(-uz, ux), mx = (ax + ex) / 2, mz = (az + ez) / 2, near = cellOf(mx, mz).b;
    far.push(Tr(ax, w.gy, az), RY(yaw)); near.push(Tr(ax, w.gy, az), RY(yaw));
    if (w.kind === "hoarding") {
      far.add("hoarding", uvr(Geo.panel(L + 0.05, 2.6), 0, 0, L / 6, 1), Tr(L / 2, -0.2, 0));
      for (let x = 0; x <= L; x += 3) pbox(near, P.charcoal, 0.08, 2.5, 0.08, Tr(x, -0.2, -0.08));
      if (hi) for (let x = 1.5; x < L; x += 4.5) near.add("pal", solid(Geo.prism(0.9, 0.5, 1.4, 6), P.leaf), Tr(x, 2.1, -0.5)); // creepers over the top
    } else {
      pbox(far, P.red, L + 0.05, 0.75, 0.3, Tr(L / 2, -0.2, -0.15));
      pbox(far, P.kerb, L + 0.05, 0.08, 0.36, Tr(L / 2, 0.55, -0.15));
      for (let x = 0; x <= L; x += 2.2) pbox(near, P.pure, 0.06, 0.9, 0.06, Tr(x, 0.6, -0.15));
      pbox(near, P.pure, L, 0.06, 0.06, Tr(L / 2, 1.45, -0.15)); pbox(near, P.pure, L, 0.04, 0.04, Tr(L / 2, 1.0, -0.15));
      for (let x = 0.55; x < L; x += 0.55) pbox(near, P.pure, 0.025, 0.85, 0.025, Tr(x, 0.6, -0.15));
    }
    far.pop(); near.pop();
  }
  // ---- single landmarks
  for (const p of FCJM.props || []) {
    const near = cellOf(p.x, p.z).b;
    if (p.kind === "fob") { // rust-red steel truss foot-over bridge across the road, stair towers at the back of the footpaths
      const yaw = Math.atan2(-p.uz, p.ux) + PI / 2; // local x across the road
      const Lh = p.half, clr = 6.2, dh = 2.6;
      far.push(Tr(p.x, p.gy, p.z), RY(yaw));
      for (const sdn of [-1, 1]) {
        const x = sdn * Lh;
        for (const dz of [-1.1, 1.1]) for (const dx of [-0.9, 0.9]) pbox(far, P.maroon, 0.3, clr + dh, 0.3, Tr(x + dx, 0, dz));
        const fh = clr / 4, tilt = Math.atan2(fh, 2.0); // four flights zig-zagging inside the tower
        for (let k = 0; k < 4; k++) far.add("pal", solid(Geo.box(0.85, 0.16, Math.hypot(fh, 2.0)), P.concrete), Tr(x + (k % 2 ? 0.45 : -0.45), fh * k + fh / 2 - 0.08, 0), RX(k % 2 ? tilt : -tilt), Tr(0, 0, 0));
        for (let k = 1; k < 4; k++) pbox(far, P.concrete, 1.9, 0.16, 0.8, Tr(x, fh * k - 0.16, k % 2 ? -1.0 : 1.0)); // landings
      }
      for (const dz of [-1.1, 1.1]) { pbox(far, P.maroon, Lh * 2 + 2, 0.3, 0.3, Tr(0, clr, dz)); pbox(far, P.maroon, Lh * 2 + 2, 0.25, 0.25, Tr(0, clr + dh, dz)); }
      pbox(far, P.concrete, Lh * 2 + 2, 0.15, 2.4, Tr(0, clr + 0.3, 0));
      for (let x = -Lh; x <= Lh; x += 2) for (const dz of [-1.1, 1.1]) { pbox(near, P.maroon, 0.16, dh, 0.16, Tr(x, clr, dz)); near.add("pal", solid(Geo.tube([[x, clr + 0.2, dz], [x + 2, clr + dh - 0.2, dz]], 0.06, 4), P.maroon), Tr(0, 0, 0)); }
      far.add("tin", { p: [-Lh - 1, clr + dh + 0.2, -1.5, Lh + 1, clr + dh + 0.2, -1.5, Lh + 1, clr + dh + 0.6, 0, -Lh - 1, clr + dh + 0.6, 0], n: [0, 0.97, -0.26, 0, 0.97, -0.26, 0, 0.97, -0.26, 0, 0.97, -0.26], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 2, 1, 0, 3, 2] });
      far.add("tin", { p: [-Lh - 1, clr + dh + 0.6, 0, Lh + 1, clr + dh + 0.6, 0, Lh + 1, clr + dh + 0.2, 1.5, -Lh - 1, clr + dh + 0.2, 1.5], n: [0, 0.97, 0.26, 0, 0.97, 0.26, 0, 0.97, 0.26, 0, 0.97, 0.26], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 2, 1, 0, 3, 2] });
      far.pop();
    } else if (p.kind === "shrine") { // small roadside temple kiosk with a gold shikhara dome
      far.push(Tr(p.x, p.gy, p.z), RY(p.rot));
      pbox(far, P.kerb, 2.2, 0.5, 2.2, Tr(0, 0, 0)); pbox(far, P.white, 1.8, 2.2, 1.8, Tr(0, 0.5, 0)); pbox(far, P.orange, 1.9, 0.2, 1.9, Tr(0, 2.7, 0));
      far.add("pal", solid(Geo.panel(0.9, 1.5), P.charcoal), Tr(0, 0.6, 0.91));
      far.add("pal", solid(Geo.lathe([[0.85, 0], [0.8, 0.3], [0.55, 0.9], [0.25, 1.3], [0.06, 1.55], [0.001, 1.6]], 12), P.gold), Tr(0, 2.9, 0));
      near.add("pal", solid(Geo.prism(0.015, 0.015, 1.2, 4), P.steel), X0(p, 0, 4.4, 0)); near.add("pal", solid(Geo.panel(0.5, 0.3), P.orange), X0(p, 0.25, 5.2, 0));
      far.pop();
    } else if (p.kind === "postbox") { // red pillar postbox at the lane mouth
      far.push(Tr(p.x, p.gy, p.z), RY(p.rot));
      far.add("pal", solid(Geo.prism(0.28, 0.28, 1.2, 10), P.red), Tr(0, 0, 0)); far.add("pal", solid(Geo.lathe([[0.3, 0], [0.2, 0.12], [0.001, 0.2]], 10), P.red), Tr(0, 1.2, 0));
      far.add("pal", solid(Geo.panel(0.25, 0.05), P.black), Tr(0, 0.95, 0.285));
      far.pop();
    }
  }
  function X0(p, x, y, z) { const c = Math.cos(p.rot), s = Math.sin(p.rot); return Tr(p.x + x * c + z * s, p.gy + y, p.z - x * s + z * c); }

  // build meshes
  const group = new T.Group(); group.name = "HD_FCJM";
  const farG = far.build(T, getMat, "HD_FCJM_far"); farG.children.forEach((m) => { if (m.material.name !== "HD_pal") m.castShadow = false; }); // only the solid parts (infill blocks, walls) cast shadows group.add(farG);
  const nearCells = [];
  let tris = far.tris;
  for (const c of cells.values()) {
    if (!c.b.buckets.size) continue;
    const g = c.b.build(T, getMat, "HD_FCJM_near"); g.visible = false; group.add(g); tris += c.b.tris;
    g.children.forEach((m) => { m.castShadow = false; });
    nearCells.push({ g, x: c.x, z: c.z });
  }
  try { console.info(`fcjm: ${fronts.length} fronts (${infills} infill blocks), ${bays} shop bays, ${nearCells.length} near cells, near radius ${NEAR_R} m`); } catch {}
  const r2 = (NEAR_R + CELL * 0.71) ** 2;
  let tick = 0;
  function update(camera) {
    if (!camera || (tick++ % 10)) return;
    const p = camera.position;
    for (const c of nearCells) { const dx = p.x - c.x, dz = p.z - c.z; c.g.visible = dx * dx + dz * dz < r2 && p.y < 160; }
  }
  return { group, mats, tris, update, foot: [] };
}

// a board drawn on both faces
function panel2(w, h) {
  const g = Geo.panel(w, h); const b = Geo.panel(w, h); const base = g.p.length / 3;
  for (let k = 0; k < b.p.length; k += 3) { g.p.push(-b.p[k], b.p[k + 1], -b.p[k + 2] - 0.02); g.n.push(0, 0, -1); }
  for (let k = 0; k < b.u.length; k += 2) g.u.push(1 - b.u[k], b.u[k + 1]);
  for (let k = 0; k < b.i.length; k++) g.i.push(base + b.i[k]);
  return g;
}

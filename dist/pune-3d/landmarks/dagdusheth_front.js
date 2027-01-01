// Dagdusheth Mandir street front, rebuilt from Sandeep's Street View photos (Dec 2025, v48.3).
// The front is one long low hall, not a two-storey arcade:
//  - carved sandstone-gold panels: a pair of elephants with raised trunks over a vase, a lotus and floral scrolls
//    below, divided by carved pilasters; a small window in the third panel from the south end;
//  - scalloped marigold garlands (orange, yellow, maroon, white rows) with small bells, one swag per panel;
//  - a deep fascia band of raised kalash motifs with swastikas and small scroll ornaments between the pots;
//  - an arched entrance hung with a striped marigold curtain and the temple name in raised maroon letters above;
//  - floodlights on the roof edge;
//  - the tall free-standing red signboard (cream and gold arched frame, five lines of white letters) at the south end.
// Built in the facade frame of dagdusheth_mandir.js: local +x runs along the front toward the north (-z world),
// local +z points to the street. The wall face is at z = D/2.
import { Geo, M4, lowGeo, catenary } from "./heritage_kit.js?v=51.3";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const DEV = '"Tiro Devanagari Marathi", "Noto Sans Devanagari", "Mangal", serif';

// ------------------------------------------------------------------ relief textures (height -> shaded colour + bump)
function reliefTextures(T, w, h, drawHeight, { lo = [150, 104, 52], hi = [236, 196, 128], shade = 1.0 } = {}) {
  const hc = document.createElement("canvas"); hc.width = w; hc.height = h;
  const hx = hc.getContext("2d");
  hx.fillStyle = "#808080"; hx.fillRect(0, 0, w, h);
  drawHeight(hx, w, h);
  const H = hx.getImageData(0, 0, w, h).data;
  const cc = document.createElement("canvas"); cc.width = w; cc.height = h;
  const cx = cc.getContext("2d"); const img = cx.createImageData(w, h); const C = img.data;
  const at = (x, y) => H[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4] / 255;
  let s = 7;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = at(x, y);
    const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1);
    const lit = 1 + shade * (-gx * 2.2 - gy * 2.6); // light from the upper left
    const cav = Math.min(1, 0.55 + v * 0.9); // recesses darker
    s = (s * 16807) % 2147483647; const n = 0.94 + ((s & 255) / 255) * 0.1;
    const k = (Math.min(1, Math.max(0, (v - 0.3) / 0.6)));
    const i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) C[i + c] = Math.max(0, Math.min(255, (lo[c] + (hi[c] - lo[c]) * k) * lit * cav * n));
    C[i + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  const map = new T.CanvasTexture(cc); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const bump = new T.CanvasTexture(hc); bump.anisotropy = 4;
  return { map, bump };
}
const raised = (ctx, v, blur) => { ctx.filter = blur ? `blur(${blur}px)` : "none"; const g = Math.round(v * 255); ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.strokeStyle = ctx.fillStyle; };

// one carved panel tile: pilaster halves at both edges, elephants over a vase, lotus and scrolls below
function drawPanel(ctx, w, h) {
  const P = w * 0.11; // pilaster half width
  // sunken field
  raised(ctx, 0.38); ctx.fillRect(P, h * 0.03, w - 2 * P, h * 0.9);
  // pilasters: stacked beads and lozenges
  for (const x0 of [0, w - P]) {
    raised(ctx, 0.72); ctx.fillRect(x0, 0, P, h);
    for (let y = 6; y < h - 6; y += 14) {
      raised(ctx, 0.9, 0.6); ctx.beginPath(); ctx.ellipse(x0 + P / 2, y, P * 0.32, 5.5, 0, 0, 2 * PI); ctx.fill();
      raised(ctx, 0.5); ctx.fillRect(x0 + 2, y + 6, P - 4, 1.5);
    }
  }
  const cx = w / 2;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // vase (kalash) on a stand between the elephants
  raised(ctx, 0.85, 0.8);
  ctx.beginPath(); ctx.ellipse(cx, h * 0.33, w * 0.1, h * 0.05, 0, 0, 2 * PI); ctx.fill();
  ctx.fillRect(cx - w * 0.04, h * 0.36, w * 0.08, h * 0.05);
  ctx.beginPath(); ctx.moveTo(cx - w * 0.1, h * 0.42); ctx.lineTo(cx + w * 0.1, h * 0.42); ctx.lineTo(cx + w * 0.05, h * 0.38); ctx.lineTo(cx - w * 0.05, h * 0.38); ctx.fill();
  for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(cx + k * w * 0.045, h * 0.26 - Math.abs(k) * -h * 0.008, w * 0.03, h * 0.035, k * 0.35, 0, 2 * PI); ctx.fill(); } // flowers over the vase
  // the two elephants, trunks raised toward the vase
  for (const sx of [-1, 1]) {
    const ex = cx + sx * w * 0.24, ey = h * 0.31;
    raised(ctx, 0.88, 1);
    ctx.beginPath(); ctx.ellipse(ex + sx * w * 0.04, ey, w * 0.13, h * 0.06, 0, 0, 2 * PI); ctx.fill(); // body
    ctx.beginPath(); ctx.ellipse(ex - sx * w * 0.08, ey - h * 0.03, w * 0.065, h * 0.045, 0, 0, 2 * PI); ctx.fill(); // head
    for (const lx of [-0.07, -0.01, 0.06, 0.12]) ctx.fillRect(ex + sx * w * lx - w * 0.018, ey + h * 0.035, w * 0.036, h * 0.055); // legs
    ctx.lineWidth = w * 0.028; ctx.beginPath(); ctx.moveTo(ex - sx * w * 0.13, ey - h * 0.02); ctx.quadraticCurveTo(ex - sx * w * 0.2, ey - h * 0.02, ex - sx * w * 0.17, ey - h * 0.075); ctx.stroke(); // trunk
    raised(ctx, 0.97, 0.6); ctx.beginPath(); ctx.ellipse(ex - sx * w * 0.06, ey - h * 0.025, w * 0.035, h * 0.03, 0, 0, 2 * PI); ctx.fill(); // ear
    raised(ctx, 0.62, 0.6); ctx.beginPath(); ctx.ellipse(ex + sx * w * 0.04, ey - h * 0.045, w * 0.09, h * 0.018, 0, 0, 2 * PI); ctx.fill(); // saddle cloth line
  }
  // scroll band under the elephants
  raised(ctx, 0.66, 0.6); ctx.fillRect(P + 4, h * 0.44, w - 2 * P - 8, h * 0.02);
  // lotus rosette and leaf scrolls in the lower half
  const ry = h * 0.62;
  raised(ctx, 0.8, 0.8);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 2 * PI; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * w * 0.13, ry + Math.sin(a) * w * 0.13, w * 0.07, w * 0.03, a, 0, 2 * PI); ctx.fill(); }
  raised(ctx, 0.95, 0.6); ctx.beginPath(); ctx.arc(cx, ry, w * 0.07, 0, 2 * PI); ctx.fill();
  raised(ctx, 0.75, 0.8); ctx.lineWidth = w * 0.02;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(cx + sx * w * 0.2, ry); ctx.bezierCurveTo(cx + sx * w * 0.36, ry - h * 0.1, cx + sx * w * 0.4, ry + h * 0.08, cx + sx * w * 0.26, ry + h * 0.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + sx * w * 0.08, ry + h * 0.12); ctx.bezierCurveTo(cx + sx * w * 0.2, ry + h * 0.22, cx + sx * w * 0.34, ry + h * 0.16, cx + sx * w * 0.36, ry + h * 0.26); ctx.stroke();
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(cx + sx * w * (0.18 + k * 0.05), ry + h * (0.2 - k * 0.02) + h * 0.08, w * 0.03, w * 0.014, sx * 0.6, 0, 2 * PI); ctx.fill(); }
  }
  // small vase at the foot
  raised(ctx, 0.82, 0.8); ctx.beginPath(); ctx.ellipse(cx, h * 0.84, w * 0.07, h * 0.03, 0, 0, 2 * PI); ctx.fill();
  // base moulding
  raised(ctx, 0.7); ctx.fillRect(0, h * 0.93, w, h * 0.07);
  raised(ctx, 0.88); ctx.fillRect(0, h * 0.95, w, h * 0.015);
  ctx.filter = "none";
}

// one kalash tile of the fascia band: a raised pot with a swastika, leaf crown, and a small scroll between pots
function drawKalashBand(ctx, w, h) {
  raised(ctx, 0.5); ctx.fillRect(0, 0, w, h);
  raised(ctx, 0.8); ctx.fillRect(0, 0, w, h * 0.05); ctx.fillRect(0, h * 0.95, w, h * 0.05);
  const cx = w * 0.42, cy = h * 0.55, R = h * 0.27;
  // pot body (teardrop) and rim
  raised(ctx, 0.78, 1.2);
  ctx.beginPath(); ctx.moveTo(cx, cy - R * 1.55); ctx.bezierCurveTo(cx + R * 1.45, cy - R * 0.9, cx + R * 1.2, cy + R, cx, cy + R); ctx.bezierCurveTo(cx - R * 1.2, cy + R, cx - R * 1.45, cy - R * 0.9, cx, cy - R * 1.55); ctx.fill();
  raised(ctx, 0.9, 1); ctx.beginPath(); ctx.ellipse(cx, cy - R * 0.05, R * 0.88, R * 0.78, 0, 0, 2 * PI); ctx.fill();
  // leaf crown and coconut on top
  raised(ctx, 0.86, 0.8);
  for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { ctx.beginPath(); ctx.ellipse(cx + Math.sin(a) * R * 0.55, cy - R * 1.35 - Math.cos(a) * R * 0.15, R * 0.12, R * 0.34, a, 0, 2 * PI); ctx.fill(); }
  raised(ctx, 0.96, 0.8); ctx.beginPath(); ctx.ellipse(cx, cy - R * 1.6, R * 0.2, R * 0.26, 0, 0, 2 * PI); ctx.fill();
  // incised swastika
  raised(ctx, 0.55, 0.4); ctx.lineWidth = R * 0.11; ctx.lineCap = "square";
  const q = R * 0.38; ctx.beginPath();
  ctx.moveTo(cx, cy - q); ctx.lineTo(cx, cy + q); ctx.moveTo(cx - q, cy); ctx.lineTo(cx + q, cy);
  ctx.moveTo(cx, cy - q); ctx.lineTo(cx + q, cy - q); ctx.moveTo(cx + q, cy); ctx.lineTo(cx + q, cy + q);
  ctx.moveTo(cx, cy + q); ctx.lineTo(cx - q, cy + q); ctx.moveTo(cx - q, cy); ctx.lineTo(cx - q, cy - q); ctx.stroke();
  // scroll ornament between the pots (lower right of the tile)
  const sx = w * 0.9, sy = h * 0.72;
  raised(ctx, 0.78, 0.8); ctx.lineWidth = h * 0.025; ctx.lineCap = "round";
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(sx + d * h * 0.06, sy, h * 0.045, d > 0 ? PI : 0, d > 0 ? PI * 2.6 : PI * 1.6); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(sx, sy + h * 0.08); ctx.lineTo(sx, sy - h * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(sx, sy - h * 0.13, h * 0.025, h * 0.045, 0, 0, 2 * PI); ctx.fill();
  ctx.filter = "none";
}

function drawName(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${Math.round(h * 0.62)}px ${DEV}`;
  const t = "श्रीमंत दगडूशेठ हलवाई गणपती मंदिर";
  ctx.fillStyle = "rgba(255,230,190,0.9)"; ctx.fillText(t, w / 2 - 2, h * 0.52 - 2, w * 0.98);
  ctx.fillStyle = "rgba(40,10,10,0.55)"; ctx.fillText(t, w / 2 + 3, h * 0.52 + 3, w * 0.98);
  ctx.fillStyle = "#7a1f1f"; ctx.fillText(t, w / 2, h * 0.52, w * 0.98);
}

// signboard face: cream/gold arched frame, red face, five lines of raised white letters
const SIGN_LINES = ["श्रीमंत", "दगडूशेठ", "हलवाई", "गणपती", "मंदिर"];
function signOutline(w, h, top) { // polygon (bottom centre origin), arched and cusped top
  const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h]];
  for (let k = 0; k <= 24; k++) {
    const t = k / 24, a = PI * t;
    const cusp = 1 - 0.12 * Math.abs(Math.sin(a * 3.5)) * Math.sin(a);
    pts.push([Math.cos(a) * w / 2 * cusp, h + Math.sin(a) * top * cusp]);
  }
  pts.push([-w / 2, h]);
  return pts;
}
function drawSignFace(ctx, W, Hc, w, h, top) {
  ctx.clearRect(0, 0, W, Hc);
  const sx = W / w, sy = Hc / (h + top);
  const path = (inset) => {
    const pts = signOutline(w - inset * 2, h - inset, top - inset * 0.6);
    ctx.beginPath(); pts.forEach(([x, y], i) => { const px = W / 2 + x * sx, py = Hc - (y + inset * 0.5) * sy; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
  };
  path(0); ctx.fillStyle = "#efe0bf"; ctx.fill();
  path(0.06); ctx.fillStyle = "#c99a3c"; ctx.fill();
  path(0.11); ctx.fillStyle = "#f3e6c8"; ctx.fill();
  path(0.2); const g = ctx.createLinearGradient(0, 0, 0, Hc); g.addColorStop(0, "#c8283a"); g.addColorStop(1, "#a51c2c"); ctx.fillStyle = g; ctx.fill();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const lh = (h - 0.5) / SIGN_LINES.length * sy;
  ctx.font = `bold ${Math.round(lh * 0.72)}px ${DEV}`;
  SIGN_LINES.forEach((t, i) => {
    const y = Hc - (h - 0.35) * sy + lh * (i + 0.5) + top * sy * 0.15;
    ctx.fillStyle = "rgba(60,0,0,0.5)"; ctx.fillText(t, W / 2 + 4, y + 5, W * 0.8);
    ctx.fillStyle = "#fff8ee"; ctx.fillText(t, W / 2, y, W * 0.8);
  });
}

// ------------------------------------------------------------------ build
export function buildFrontHall(T, b, mats, { PL, W = 19.6, hi = true, bulb }) {
  const D = 0.6, F = D / 2; // wall face at z = F
  const HW = 3.0, HB = 1.45, HT = 0.28; // panel wall, kalash band, top cornice
  const panelW = 1.5, south = 3, archW = 4.0;
  const x0 = -W / 2, archX0 = x0 + south * panelW, archX1 = archX0 + archW, archC = (archX0 + archX1) / 2;
  const north = Math.round((W / 2 - archX1) / panelW), nW = (W / 2 - archX1) / north;
  const bays = [];
  for (let k = 0; k < south; k++) bays.push([x0 + k * panelW, x0 + (k + 1) * panelW, k === 2]);
  for (let k = 0; k < north; k++) bays.push([archX1 + k * nW, archX1 + (k + 1) * nW, false]);

  // materials
  const pT = reliefTextures(T, 320, 576, drawPanel);
  mats.register("dgPanel", new T.MeshStandardMaterial({ map: pT.map, bumpMap: pT.bump, bumpScale: 3, roughness: 0.62, metalness: 0.15 }));
  const kT = reliefTextures(T, 256, 320, drawKalashBand, { lo: [170, 128, 86], hi: [232, 200, 160], shade: 1.2 });
  kT.map.wrapS = kT.bump.wrapS = T.RepeatWrapping;
  mats.register("dgBand", new T.MeshStandardMaterial({ map: kT.map, bumpMap: kT.bump, bumpScale: 4, roughness: 0.75, metalness: 0.05 }));
  mats.register("dgStone", new T.MeshStandardMaterial({ color: 0xd8b98a, roughness: 0.75, metalness: 0.05 }));
  { // dressed sandstone blocks for the plain side walls of the hall
    const c = document.createElement("canvas"); c.width = 256; c.height = 256; const x = c.getContext("2d");
    x.fillStyle = "#cdb089"; x.fillRect(0, 0, 256, 256);
    let sd = 11; const rn = () => ((sd = (sd * 16807) % 2147483647) & 1023) / 1023;
    for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
      const bx = col * 64 + (row % 2) * 32, by = row * 32, v = 196 + rn() * 30;
      x.fillStyle = `rgb(${v + 14},${v - 10},${v - 52})`; x.fillRect(bx + 2, by + 2, 60, 28);
    }
    x.fillStyle = "rgba(255,255,255,0.15)"; for (let row = 0; row < 8; row++) x.fillRect(0, row * 32 + 2, 256, 2);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(0.5, 0.5);
    mats.register("dgSideWall", new T.MeshStandardMaterial({ map: t, roughness: 0.85 }));
  }
  mats.register("dgGoldStone", new T.MeshStandardMaterial({ color: 0xcfa25e, roughness: 0.5, metalness: 0.35 }));
  mats.register("dgJasmine", new T.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.8, emissive: 0x302820, emissiveIntensity: 0.3 }));
  mats.register("dgMaroonFl", new T.MeshStandardMaterial({ color: 0x7a1020, roughness: 0.85 }));
  mats.register("dgLamp", new T.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.45, metalness: 0.6 }));
  const glass = mats.nightOf(mats.register("dgLampGlass", new T.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.2, emissive: 0xfff2d0, emissiveIntensity: 0.1 })), 0.1, 2.2);
  const nameC = document.createElement("canvas"); nameC.width = 2048; nameC.height = 160; drawName(nameC.getContext("2d"), 2048, 160);
  const nameTex = new T.CanvasTexture(nameC); nameTex.colorSpace = T.SRGBColorSpace; nameTex.anisotropy = 8;
  mats.register("dgName", new T.MeshStandardMaterial({ map: nameTex, transparent: true, alphaTest: 0.35, roughness: 0.6 }));
  const SW = 2.3, SH = 5.0, STOP = 0.75;
  const signC = document.createElement("canvas"); signC.width = 512; signC.height = Math.round(512 * (SH + STOP) / SW);
  drawSignFace(signC.getContext("2d"), signC.width, signC.height, SW, SH, STOP);
  const signTex = new T.CanvasTexture(signC); signTex.colorSpace = T.SRGBColorSpace; signTex.anisotropy = 8;
  const signMat = mats.register("dgSign", new T.MeshStandardMaterial({ map: signTex, alphaTest: 0.5, roughness: 0.5, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.05 }));
  mats.nightOf(signMat, 0.05, 0.7);
  const repaint = () => { drawName(nameC.getContext("2d"), 2048, 160); nameTex.needsUpdate = true; drawSignFace(signC.getContext("2d"), signC.width, signC.height, SW, SH, STOP); signTex.needsUpdate = true; };

  // ---------------------------------------------------------- wall, panels, pilasters
  // solid wall either side of the arch, then the arch surround
  b.box("dgStone", archX0 - x0, HW, D, Tr((x0 + archX0) / 2, PL, 0));
  b.box("dgStone", W / 2 - archX1, HW, D, Tr((archX1 + W / 2) / 2, PL, 0));
  const AO = 2.8, ASP = 2.3, AR = 1.15; // arch opening, spring, rise
  const archFn = (t) => { // round-headed opening (bottom centre origin)
    const L = ASP * 2 + PI * AO / 2, q = t * L;
    if (q <= ASP) return [-AO / 2, q];
    if (q >= L - ASP) return [AO / 2, L - q];
    const a = PI - ((q - ASP) / (PI * AO / 2)) * PI; return [Math.cos(a) * AO / 2, ASP + Math.sin(a) * AR];
  };
  b.add("dgStone", Geo.openingPanel(archW, HW + HB, D, archFn, hi ? 48 : 28), Tr(archC, PL, 0));
  for (const [a, c, win] of bays) {
    const w = c - a, xc = (a + c) / 2;
    b.add("dgPanel", Geo.panel(w, HW - 0.05), Tr(xc, PL + 0.02, F + 0.012));
    if (win) { // small framed window with a picture of Bappa behind the glass
      b.box("dgGoldStone", 0.95, 0.85, 0.1, Tr(xc, PL + 1.15, F + 0.02));
      b.box("window", 0.8, 0.7, 0.02, Tr(xc, PL + 1.225, F + 0.075));
      b.box("vermilion", 0.32, 0.4, 0.01, Tr(xc, PL + 1.35, F + 0.088));
      b.box("redCloth", 0.5, 0.12, 0.02, Tr(xc, PL + 1.0, F + 0.1));
    }
  }
  // projecting pilasters at the bay joints
  for (const [a] of bays.concat([[W / 2]])) if (Math.abs(a - archX1) > 0.01 || true) {
    b.box("dgGoldStone", 0.2, HW - 0.1, 0.08, Tr(a, PL + 0.05, F + 0.04));
    b.box("dgGoldStone", 0.28, 0.18, 0.12, Tr(a, PL + 0.02, F + 0.06));
    b.box("dgGoldStone", 0.28, 0.16, 0.12, Tr(a, PL + HW - 0.22, F + 0.06));
  }
  // arch: carved gold reveal, archivolt, and the floor threshold
  const archPts = []; for (let k = 0; k <= 40; k++) { const p = archFn(k / 40); archPts.push([p[0] + archC, p[1] + PL, F + 0.05]); }
  b.add("dgGoldStone", Geo.tube(archPts, 0.11, 6, { capStart: true, capEnd: true }));
  const archOut = archPts.map(([x, y]) => [archC + (x - archC) * 1.13, PL + (y - PL) * 1.05, F + 0.07]);
  b.add("dgGoldStone", Geo.tube(archOut, 0.06, 6, { capStart: true, capEnd: true }));
  b.box("marble", AO, 0.12, D + 0.6, Tr(archC, PL - 0.1, 0.2));
  for (const sx of [-1, 1]) b.add("dgPanel", Geo.panel(D, ASP), Tr(archC + sx * AO / 2, PL, 0), RY(sx * -PI / 2)); // carved jambs

  // ---------------------------------------------------------- striped marigold curtain in the arch
  const stripes = ["marigold", "marigold", "marigoldY", "marigoldY", "dgMaroonFl", "dgJasmine", "dgJasmine", "marigold", "marigoldY", "dgMaroonFl"];
  const nStr = hi ? 46 : 28;
  for (let k = 0; k <= nStr; k++) {
    const p = archFn(0.5 * (ASP / (ASP * 2 + PI * AO / 2)) * 0 + (ASP + (k / nStr) * PI * AO / 2) / (ASP * 2 + PI * AO / 2));
    const x = p[0] + archC, y = p[1] + PL - 0.05, len = 0.55 + 0.12 * Math.sin(k * 0.7);
    b.add(stripes[Math.floor(k / 2) % stripes.length], Geo.prism(0.045, 0.04, len, 6), Tr(x, y - len, F + 0.18));
  }
  for (let k = 0; k < 12; k++) { // scalloped fringe across the top of the curtain
    const a = archFn((ASP + (k / 12) * PI * AO / 2) / (ASP * 2 + PI * AO / 2)), c = archFn((ASP + ((k + 1) / 12) * PI * AO / 2) / (ASP * 2 + PI * AO / 2));
    b.add(k % 2 ? "marigoldY" : "marigold", Geo.tube(catenary([a[0] + archC, a[1] + PL - 0.5, F + 0.25], [c[0] + archC, c[1] + PL - 0.5, F + 0.25], 0.12, 8), 0.05, 6));
  }

  // ---------------------------------------------------------- scalloped garlands with bells
  const GY = PL + HW - 0.05, GZ = F + 0.22;
  const bell = Geo.lathe([[0.001, 0.09], [0.025, 0.085], [0.04, 0.04], [0.05, 0.0], [0.001, 0.0]], 8);
  // concentric rows, innermost (top) first: jasmine, maroon, yellow, orange outermost, packed into one deep swag
  const rows = [["dgJasmine", 0.055], ["dgJasmine", 0.055], ["dgMaroonFl", 0.05], ["marigoldY", 0.06], ["marigoldY", 0.06], ["marigold", 0.065], ["marigold", 0.065]];
  const swag = (a, c) => {
    const span = c - a;
    let sag = Math.min(0.2, span * 0.12);
    rows.forEach(([key, r], i) => {
      b.add(key, Geo.tube(catenary([a + 0.05, GY, GZ + i * 0.018], [c - 0.05, GY, GZ + i * 0.018], sag, hi ? 14 : 9), r, hi ? 6 : 5));
      sag += r * 1.7;
    });
    b.add("bronze", bell, Tr(a, GY - 0.32, GZ + 0.04));
    b.add("marigold", Geo.prism(0.05, 0.045, 0.3, 6), Tr(a, GY - 0.3, GZ + 0.02));
  };
  for (const [a, c] of bays) swag(a, c);
  // the same swags along the arch surround's flanks
  swag(archX0, archX0 + 0.55); swag(archX1 - 0.55, archX1);

  // ---------------------------------------------------------- kalash band (deep fascia) with the name over the arch
  const BY = PL + HW;
  b.box("dgGoldStone", W + 0.3, 0.14, D + 0.5, Tr(0, BY, 0.25));
  const bandZ = F + 0.5;
  b.box("dgStone", W + 0.3, HB, 0.5, Tr(0, BY + 0.14, bandZ - 0.25));
  const tile = 1.12;
  const bandPanel = (a, c) => {
    const w = c - a, g = Geo.panel(w, HB - 0.06);
    for (let i = 0; i < g.u.length; i += 2) g.u[i] *= w / tile;
    b.add("dgBand", g, Tr((a + c) / 2, BY + 0.17, bandZ + 0.005));
  };
  bandPanel(-W / 2 - 0.15, archX0 - 0.2);
  bandPanel(archX1 + 0.2, W / 2 + 0.15);
  // over the arch: plain field, archivolt hood and the raised name
  b.add("dgName", Geo.panel(archW + 1.6, (archW + 1.6) * 160 / 2048 * 2.2), Tr(archC, BY + 0.62, bandZ + 0.02));
  b.box("dgGoldStone", W + 0.5, HT, D + 0.8, Tr(0, BY + 0.14 + HB, 0.35));
  b.box("dgStone", W + 0.2, 0.35, 0.25, Tr(0, BY + 0.14 + HB + HT, bandZ - 0.1)); // parapet
  // roof deck over the hall
  b.box("dgStone", W, 0.3, 7.2, Tr(0, BY + HB - 0.2, -3.7));

  // ---------------------------------------------------------- floodlights on the roof edge
  const RY0 = BY + 0.14 + HB + HT + 0.35;
  for (let x = -W / 2 + 1.2; x < W / 2; x += 3.6) {
    b.with([Tr(x, RY0, bandZ - 0.1)], () => {
      b.add("dgLamp", Geo.prism(0.03, 0.03, 0.45, 6), Tr(0, 0, 0));
      b.with([Tr(0, 0.5, 0.12), RX(0.75)], () => {
        b.box("dgLamp", 0.5, 0.36, 0.14, Tr(0, -0.18, 0));
        b.box("dgLampGlass", 0.42, 0.28, 0.01, Tr(0, -0.14, 0.075));
      });
    });
  }

  // ---------------------------------------------------------- the free-standing signboard at the south end
  b.with([Tr(x0 - 0.9, 0, F + 0.7), RY(0.22)], () => {
    b.box("dgStone", 0.9, 0.5, 0.9, Tr(0, 0, 0));
    for (const sx of [-0.55, 0.55]) { b.add("dgStone", Geo.prism(0.13, 0.11, 4.4, 10), Tr(sx, 0.4, 0)); b.box("dgGoldStone", 0.34, 0.2, 0.34, Tr(sx, 4.6, 0)); }
    b.box("dgStone", 2.0, 0.25, 0.45, Tr(0, 4.75, 0));
    const body = Geo.slab(signOutline(SW, SH, STOP), 0.34);
    b.add("dgStone", body, Tr(0, 5.0, -0.17));
    b.add("dgSign", (() => { const g = Geo.panel(SW, SH + STOP); return g; })(), Tr(0, 5.0, 0.18));
    b.add("dgSign", Geo.panel(SW, SH + STOP), Tr(0, 5.0, -0.18), RY(PI));
    b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.12, 0.03], [0.14, 0.12], [0.06, 0.24], [0.04, 0.3], [0.08, 0.36], [0.001, 0.5]], 10), Tr(0, 5.0 + SH + STOP - 0.04, 0));
    // lamps washing the board
    for (const sx of [-0.7, 0.7]) b.with([Tr(sx, 4.9, 0.6), RX(-0.5)], () => { b.box("dgLamp", 0.3, 0.2, 0.12, Tr(0, 0, 0)); b.box("dgLampGlass", 0.24, 0.14, 0.01, Tr(0, 0.03, -0.065)); });
  });

  return { repaint, top: RY0, glass };
}

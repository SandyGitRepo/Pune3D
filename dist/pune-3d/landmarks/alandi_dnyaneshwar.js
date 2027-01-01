// Alandi: Sant Dnyaneshwar Samadhi Mandir on the Indrayani (v50), for the `alandi` map.
// From the Street View notes: a dark basalt shikhara of 20-24 m over the samadhi shrine; a pillared mandap with fluted
// columns; a walled court; the white Mahadwar with a scalloped parapet and a Marathi name board; stone ghats that step
// down to the 60-80 m wide river with little platforms and orange boats; an old multi-arch stone bridge. The best view
// is from the bridge at sunrise.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=51.3";
import { shikhara, mandovara } from "./temple_kit.js?v=47.0";
import { ground as gh, stdMats, waterLevels, deepmal, lampPost, seeded } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, S } = M4;
const PI = Math.PI;

function boardTexture(T) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, "#7a1f12"); grd.addColorStop(1, "#5a140b"); g.fillStyle = grd; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = "#e7b94a"; g.lineWidth = 10; g.strokeRect(12, 12, 1000, 232);
  g.fillStyle = "#ffd77a"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "700 74px 'Noto Sans Devanagari', 'Mangal', serif"; g.fillText("श्री ज्ञानेश्वर महाराज समाधी मंदिर", 512, 104);
  g.font = "600 40px 'Noto Sans Devanagari', 'Mangal', serif"; g.fillText("महाद्वार · आळंदी देवाची", 512, 196);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / 7, 1 / 1.8); return t;
}

export function buildAlandiDnyaneshwar(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const tint = (src, key, hex) => { const m = mats.get(src).clone(); m.color.setHex(hex); mats.register(key, m); };
  tint("basalt", "darkBasalt", 0x5a5650);
  tint("templeStone", "spireWhite", 0xfbf7ee);
  tint("plaster", "gateWhite", 0xf6f2e8);
  tint("saffron", "boatOrange", 0xe8742a);
  tint("teak", "boatWood", 0x7a4a26);
  mats.register("oilLamp", new T.MeshStandardMaterial({ color: 0xffc766, emissive: 0xff9a2a, emissiveIntensity: 0.8 }));
  mats.register("board", new T.MeshStandardMaterial({ map: boardTexture(T), roughness: 0.6 }));
  const b = new Builder(), rnd = seeded(47);
  const lv = waterLevels("alandi"); const W = Number.isFinite(lv[0]) ? lv[0] : -7.5;
  const G = gh(0, -11);
  const kangura = (key, x0, x1, z, y, along = "x", step = 0.9) => { // the white scalloped parapet
    const n = Math.max(1, Math.round(Math.abs(x1 - x0) / step));
    for (let k = 0; k <= n; k++) { const t = x0 + ((x1 - x0) * k) / n; b.add(key, Geo.lathe([[0.32, 0], [0.34, 0.25], [0.2, 0.5], [0.001, 0.75]], 6), along === "x" ? Tr(t, y, z) : Tr(z, y, t)); }
  };

  b.with([Tr(0, G, -11)], () => {
    // ---------------------------------------------------------------- court and enclosure wall (dark basalt, white parapet)
    b.box("darkBasalt", 42, 0.35, 46, Tr(0, -0.25, 0));
    for (const s of [-1, 1]) { b.box("darkBasalt", 42, 4.4, 1.1, Tr(0, 0, s * 22.5)); kangura("gateWhite", -20.5, 20.5, s * 22.5, 4.4); }
    b.box("darkBasalt", 1.1, 4.4, 46, Tr(20.5, 0, 0)); kangura("gateWhite", -22, 22, 20.5, 4.4, "z");
    for (const s of [-1, 1]) { b.box("darkBasalt", 1.1, 4.4, 17, Tr(-20.5, 0, s * 14.5)); kangura("gateWhite", s * 6, s * 22, -20.5, 4.4, "z"); }

    // ---------------------------------------------------------------- the Mahadwar: white gateway facing the river (west)
    b.with([Tr(-20.5, 0, 0)], () => {
      for (const s of [-1, 1]) { b.box("gateWhite", 3.4, 8.6, 2.6, Tr(0, 0, s * 4.2)); b.box("gateWhite", 3.8, 0.4, 3.0, Tr(0, 8.6, s * 4.2)); }
      b.box("gateWhite", 3.4, 3.2, 11, Tr(0, 6.0, 0));
      for (const s of [-1, 1]) b.box("teak", 0.12, 5.4, 2.8, Tr(0.9, 0, s * 2.75), RY(s * 1.2)); // the open teak door leaves
      b.box("gateWhite", 3.6, 0.5, 6.0, Tr(0, 5.5, 0));
      b.add("gateWhite", Geo.lathe([[2.8, 0], [2.6, 0.5], [1.8, 1.0], [0.001, 1.2]], 4, { phase: PI / 4 }), Tr(0, 9.2, 0), S(0.6, 1, 1.9));
      b.box("board", 0.2, 1.5, 7.0, Tr(-1.82, 6.55, 0));
      kangura("gateWhite", -5.4, 5.4, -1.6, 9.2, "z", 0.6); kangura("gateWhite", -5.4, 5.4, 1.6, 9.2, "z", 0.6);
      for (const s of [-1, 1]) b.with([Tr(0, 9.0, s * 4.2)], () => { // little chhatris on the two piers
        for (const [x, z] of [[-1.1, -1.0], [1.1, -1.0], [-1.1, 1.0], [1.1, 1.0]]) b.add("gateWhite", Geo.prism(0.14, 0.14, 1.6, 6), Tr(x, 0, z));
        b.box("gateWhite", 2.8, 0.25, 2.6, Tr(0, 1.6, 0));
        b.add("gateWhite", Geo.lathe([[1.2, 0], [1.1, 0.5], [0.7, 1.0], [0.001, 1.3]], 10), Tr(0, 1.85, 0));
        b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.12, 0.1], [0.13, 0.3], [0.001, 0.55]], 8), Tr(0, 3.15, 0));
        b.add("iron", Geo.prism(0.03, 0.03, 2.6, 4), Tr(0, 3.4, 0)); b.box("saffron", 0.02, 0.7, 1.1, Tr(0, 5.2, 0.55));
      });
      for (let k = 0; k < 10; k++) b.add("marigold", Geo.prism(0.07, 0.07, 0.07, 5), Tr(-1.85, 5.6 - Math.sin((k / 9) * PI) * 0.8, -2.6 + k * 0.58));
    });

    // ---------------------------------------------------------------- the samadhi shrine with its dark basalt shikhara
    b.with([Tr(9, 0.1, 0)], () => {
      b.box("darkBasalt", 10.4, 1.3, 10.4);
      b.with([Tr(0, 1.3, 0), RY(PI)], () => mandovara(b, { key: "darkBasalt", a: 3.8, h: 5.6, hi, niches: true, statueKey: "vermilion" }));
      b.with([Tr(0, 6.9, 0)], () => shikhara(b, { key: "darkBasalt", gold: "goldSmooth", a: 3.9, H: 16.5, levels: 11, hi, kalashScale: 2.6 }));
      b.add("iron", Geo.prism(0.04, 0.04, 3.2, 4), Tr(0, 23.6, 0)); b.box("saffron", 0.02, 0.9, 1.5, Tr(0, 25.8, 0.75));
    });
    // the mandap: open pillared hall with fluted columns, stepped roof
    b.with([Tr(-2.5, 0.1, 0)], () => {
      b.box("darkBasalt", 12.5, 0.9, 11.5);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
        if (i > 0 && i < 4 && j > 0 && j < 3) continue;
        const x = -5.4 + i * 2.7, z = -4.5 + j * 3.0;
        b.box("darkBasalt", 0.75, 0.7, 0.75, Tr(x, 0.9, z));
        b.add("darkBasalt", Geo.lathe([[0.3, 0], [0.3, 2.3], [0.36, 2.45], [0.26, 2.6], [0.3, 2.75]], hi ? 16 : 8), Tr(x, 1.6, z));
        b.add("darkBasalt", Geo.prism(0.55, 0.55, 0.35, 4), Tr(x, 4.35, z), RY(PI / 4));
      }
      for (const [x, z] of [[-1.35, -1.5], [1.35, -1.5], [-1.35, 1.5], [1.35, 1.5]]) b.add("darkBasalt", Geo.lathe([[0.32, 0], [0.32, 2.8], [0.4, 3.1]], hi ? 16 : 8), Tr(x, 0.9, z));
      b.box("darkBasalt", 13, 0.45, 12, Tr(0, 4.7, 0)); b.box("darkBasalt", 12, 0.35, 11, Tr(0, 5.15, 0));
      kangura("gateWhite", -5.8, 5.8, -5.6, 5.5); kangura("gateWhite", -5.8, 5.8, 5.6, 5.5);
      b.add("darkBasalt", Geo.lathe([[4.6, 0], [4.2, 0.9], [3.2, 1.6], [2.2, 2.4], [1.0, 3.0], [0.001, 3.2]], 4, { phase: PI / 4 }), Tr(0, 5.5, 0)); // stepped pyramid roof
      b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.25, 0.15], [0.28, 0.5], [0.1, 0.85], [0.001, 1.1]], 10), Tr(0, 8.7, 0));
    });
    // small white shrines at the back corners (Vitthal-Rukmini, Ganesh)
    for (const z of [-15, 15]) b.with([Tr(15, 0.1, z)], () => {
      b.box("darkBasalt", 4.6, 0.8, 4.6);
      b.with([Tr(0, 0.8, 0), RY(PI)], () => mandovara(b, { key: "spireWhite", a: 1.6, h: 2.6, hi: false, niches: false, statueKey: "vermilion" }));
      b.with([Tr(0, 3.4, 0)], () => shikhara(b, { key: "spireWhite", gold: "goldSmooth", a: 1.65, H: 5.5, levels: 5, hi: false, kalashScale: 1.6 }));
    });
    // the ajanvriksha (sacred tree) on its round platform, deepmals and tulsi
    b.with([Tr(-11, 0.1, 13)], () => {
      b.add("darkBasalt", Geo.lathe([[3.0, 0], [3.0, 0.8], [2.7, 0.9], [0.001, 0.9]], 18), Tr(0, 0, 0));
      b.add("teak", Geo.lathe([[0.6, 0], [0.45, 2.0], [0.35, 3.6], [0.001, 4.2]], 8), Tr(0, 0.9, 0));
      for (let k = 0; k < (hi ? 14 : 7); k++) { const a = rnd() * 2 * PI, r = 1 + rnd() * 2.4; b.add("leaf", Geo.lathe([[0.001, 0], [1.2, 0.5], [1.3, 1.1], [0.8, 1.7], [0.001, 2.0]], 7), Tr(Math.cos(a) * r, 3.6 + rnd() * 2.2, Math.sin(a) * r), S(1.1 + rnd() * 0.5, 0.8, 1.1 + rnd() * 0.5)); }
    });
    deepmal(b, "darkBasalt", -13, 0.1, -7, 6.8, "oilLamp");
    deepmal(b, "darkBasalt", -13, 0.1, 6, 6.4, "oilLamp");
    b.with([Tr(-11, 0.1, -14)], () => { b.box("darkBasalt", 1.6, 1.3, 1.6); b.add("leaf", Geo.lathe([[0.001, 0], [0.5, 0.3], [0.3, 0.9], [0.001, 1.1]], 8), Tr(0, 1.3, 0)); });
  });
  for (const [x, z] of [[-26, -20], [-26, -2], [-26, 20]]) lampPost(b, x, z, 4.5);
  { // paved approach from the Mahadwar down to the ghat terrace
    const x0 = -22.5, z0 = -11, x1 = -56, z1 = -17.5, L = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(-(z1 - z0), x1 - x0), n = Math.ceil(L / 2.5);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; b.box("paleStone", L / n + 0.4, 0.5, 8, Tr(x, gh(x, z) - 0.38, z), RY(rot)); }
  }

  // ---------------------------------------------------------------- the ghats on the Indrayani bank (local +x = into the river)
  const top = -3.4, bottom = W - 0.35, n = 18, rise = (top - bottom) / n, tread = 1.2, zL = -30, zR = 40, Lz = zR - zL, zc = (zL + zR) / 2;
  b.with([Tr(-76.9, 0, 2.0), RY(-137 * PI / 180)], () => {
    b.box("paleStone", 30, top + 9, Lz, Tr(-15, -9, zc)); // the paved terrace with its retaining wall
    for (let k = 0; k < n; k++) { const y = top - (k + 1) * rise; b.box("paleStone", tread + 0.05, y + 9, Lz, Tr(k * tread + tread / 2, -9, zc)); }
    for (const z of [zL + 1, -8, 14, zR - 1]) b.box("basalt", n * tread + 1.2, 0.55, 2.0, Tr((n * tread) / 2, top - 0.1 - (z === zL + 1 || z === zR - 1 ? 0 : 0), z)); // dividing walls (kept level; their lower ends stand proud like piers)
    for (const z of [zL + 1, -8, 14, zR - 1]) for (let k = 0; k < n; k += 3) b.box("basalt", 1.2, top - (k + 1) * rise + 9.4, 2.0, Tr(k * tread + 0.6, -9, z));
    // chhatris on the terrace
    for (const [x, z] of [[-14, -20], [-10, 3], [-14, 28]]) b.with([Tr(x, top, z)], () => {
      b.box("darkBasalt", 4.2, 0.7, 4.2);
      for (const [px, pz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) b.add("darkBasalt", Geo.prism(0.2, 0.2, 2.6, 8), Tr(px, 0.7, pz));
      b.box("darkBasalt", 4.0, 0.3, 4.0, Tr(0, 3.3, 0));
      b.add("darkBasalt", Geo.lathe([[1.9, 0], [1.75, 0.7], [1.1, 1.4], [0.001, 1.75]], 12), Tr(0, 3.6, 0));
      b.add("goldSmooth", Geo.lathe([[0.001, 0], [0.13, 0.1], [0.14, 0.32], [0.001, 0.55]], 8), Tr(0, 5.35, 0));
      b.add("vermilion", Geo.lathe([[0.22, 0], [0.2, 0.25], [0.001, 0.45]], 8), Tr(0, 0.7, 0));
    });
    // small wooden platforms at the water and the orange boats
    for (let k = 0; k < 5; k++) b.box("boatWood", 2.2, 0.35, 3.2, Tr(n * tread + 1.1, bottom + 0.05, zL + 6 + k * 14));
    const boat = (x, z, rot, s = 1) => b.with([Tr(x, W - 0.18, z), RY(rot), S(s, s, s)], () => {
      b.add("boatOrange", Geo.lathe([[0.001, 0], [0.55, 0.08], [0.72, 0.35], [0.78, 0.6]], 12), S(4.2, 1, 1));
      b.box("boatWood", 0.15, 0.1, 1.3, Tr(-1.2, 0.5, 0)); b.box("boatWood", 0.15, 0.1, 1.3, Tr(1.2, 0.5, 0));
      if (s > 1) { for (const x2 of [-1, 1]) for (const z2 of [-0.55, 0.55]) b.add("iron", Geo.prism(0.03, 0.03, 1.2, 4), Tr(x2, 0.55, z2)); b.box("saffron", 2.4, 0.06, 1.3, Tr(0, 1.75, 0)); }
    });
    for (let k = 0; k < 7; k++) boat(n * tread + 4 + rnd() * 9, zL + 4 + k * 10 + rnd() * 3, (rnd() - 0.5) * 0.8 + PI / 2, k % 3 === 0 ? 1.25 : 1);
    for (const z of [zL + 3, zc, zR - 3]) lampPost(b, -2, z, 4.2, top);
  });

  // ---------------------------------------------------------------- the old multi-arch stone bridge (local +x = across the river)
  const deck = -3.5, spring = W - 0.1, span = 12, pier = 2.0, rise2 = 2.8, half = (span - pier) / 2, R = (half * half + rise2 * rise2) / (2 * rise2), yc = spring + rise2 - R, bw = 5.2, s0 = -16, s1 = 136;
  b.with([Tr(-56, 0, 35), RY(Math.atan2(-0.412, -0.911))], () => {
    const nSp = Math.floor((s1 - s0) / span);
    for (let i = 0; i <= nSp; i++) { // piers with pointed cutwaters on both faces
      const x = s0 + i * span;
      b.box("basaltRough", pier, spring + 11, bw, Tr(x, -11, 0));
      for (const s of [-1, 1]) b.add("basaltRough", Geo.prism(pier * 0.72, pier * 0.72, spring + 11 + 1.0, 4), Tr(x, -11, s * bw / 2), RY(PI / 4), S(1, 1, 1));
    }
    for (let i = 0; i < nSp; i++) { // spandrel fill above each segmental arch, in 1 m columns
      const mid = s0 + i * span + span / 2, cols = hi ? 10 : 5, cw = (span - pier) / cols;
      for (let c = 0; c < cols; c++) { const x = mid - half + (c + 0.5) * cw, yArch = yc + Math.sqrt(Math.max(0, R * R - (x - mid) * (x - mid))); b.box("basalt", cw + 0.02, deck - yArch, bw, Tr(x, yArch, 0)); }
      b.box("basalt", pier + 0.02, deck - spring, bw, Tr(mid - span / 2, spring, 0));
    }
    b.box("basalt", s1 - s0, 0.3, bw + 0.3, Tr((s0 + s1) / 2, deck - 0.15, 0)); // the cornice
    b.box("paleStone", s1 - s0, 0.12, bw - 0.6, Tr((s0 + s1) / 2, deck, 0));
    for (const s of [-1, 1]) b.box("basaltRough", s1 - s0, 0.95, 0.35, Tr((s0 + s1) / 2, deck, s * (bw / 2 - 0.2))); // parapets
    for (let k = 0; k <= 8; k++) lampPost(b, s0 + 6 + k * 16, (k % 2 ? 1 : -1) * (bw / 2 - 0.2), 4.0, deck + 0.95);
  });

  const group = b.build(T, (k) => mats.get(k), "Alandi_Dnyaneshwar_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

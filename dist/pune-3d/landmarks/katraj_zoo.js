// Katraj: Rajiv Gandhi Zoological Park (v50), for the `katraj` map.
//  - the main gate: two tall cream columns carrying the blue PMC board (Marathi + English), black iron double
//    gates between stone piers, tin-roofed ticket and guard booths, steel queue railings; the plaza with its round
//    fountain basin, statue on a pedestal and planter;
//  - moated enclosures (stone moat wall, dry moat, grassy mound with rocks, chain-link fence): white tigers,
//    sloth bears, gaur; the snake park's glass houses; battery carts on the paths;
//  - Katraj lake: the stone-pitched bund at its north end with a railing and lamps, reeds along the shore.
import { Builder, Geo, M4, createMaterials } from "./heritage_kit.js?v=46.0";
import { hipRoofGeo } from "./temple_kit.js?v=47.0";
import { ground as gh, stdMats, lampPost, railing, waterLevels } from "./newplace_kit.js?v=50.0";

const { T: Tr, RY, RX, RZ, S } = M4;
const PI = Math.PI;
const GATE = { x: -121, z: -194 };
const LAKE = [[83,-481],[46,-467],[13,-343],[-51,-223],[-67,-135],[-94,-102],[-118,58],[-86,97],[-102,118],[-137,126],[-109,145],[-66,151],[-48,167],[-19,175],[-2,226],[25,237],[38,234],[62,-2],[157,-105],[174,-219],[227,-267],[242,-314],[260,-331],[269,-358],[262,-383],[201,-441]];
const ENCL = [{ x: -150, z: -120, r: 17, kind: "tiger", n: 2 }, { x: -165, z: -40, r: 15, kind: "bear", n: 2 }, { x: -170, z: 50, r: 21, kind: "gaur", n: 3 }];

function signTexture(T) {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 384; const g = c.getContext("2d");
  g.fillStyle = "#1d4f9c"; g.fillRect(0, 0, 2048, 384);
  g.strokeStyle = "#ffffff"; g.lineWidth = 10; g.strokeRect(14, 14, 2020, 356);
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = '600 72px "Tiro Devanagari Marathi", "Noto Sans Devanagari", serif'; g.fillText("पुणे महानगरपालिका", 1024, 70);
  g.font = '600 66px "Tiro Devanagari Marathi", "Noto Sans Devanagari", serif'; g.fillText("राजीव गांधी प्राणिसंग्रहालय व वन्यजीव संशोधन केंद्र, कात्रज", 1024, 160);
  g.font = "700 50px Inter, system-ui, sans-serif"; g.fillText("PUNE MUNICIPAL CORPORATION", 1024, 240);
  g.font = "600 44px Inter, system-ui, sans-serif"; g.fillText("RAJIV GANDHI ZOOLOGICAL PARK AND WILDLIFE RESEARCH CENTRE, KATRAJ", 1024, 312);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(1 / 14.6, 1 / 2.7); // the box's uvs run in metres
  return t;
}
function stripeTexture(T, base, stripe, n = 26) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 256, 128); g.fillStyle = stripe;
  for (let k = 0; k < n; k++) { const x = (k / n) * 256 + Math.sin(k * 3.1) * 3; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 7 * Math.sin(k), 64, x + 2, 128); g.lineTo(x + 5, 128); g.quadraticCurveTo(x + 10 * Math.sin(k), 64, x + 4, 0); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

// a low-poly quadruped facing local +x
function quadruped(b, key, { L = 1.6, H = 1.0, W = 0.55, leg = 0.55, head = 0.42, neck = 0.15, tail = 0.9, hornKey = null, sockKey = null, hump = 0 }) {
  b.add(key, Geo.lathe([[0.001, -L / 2], [W * 0.42, -L * 0.45], [W / 2, -L * 0.25], [W / 2 + hump * 0.2, L * 0.15], [W * 0.46, L * 0.38], [0.001, L / 2]], 10), Tr(0, leg + H * 0.35, 0), RZ(-PI / 2), S(1, 1, H / W * 0.75));
  if (hump) b.add(key, Geo.lathe([[W * 0.35, 0], [W * 0.25, hump * 0.6], [0.001, hump]], 8), Tr(L * 0.2, leg + H * 0.55, 0));
  for (const [sx, sz] of [[0.36, 0.2], [0.36, -0.2], [-0.34, 0.2], [-0.34, -0.2]]) {
    b.add(key, Geo.lathe([[0.09 * W / 0.55, 0], [0.07 * W / 0.55, leg * 0.5], [0.1 * W / 0.55, leg + 0.12]], 6), Tr(sx * L, 0, sz * W / 0.55 * 0.55 * 0.9));
    if (sockKey) b.add(sockKey, Geo.lathe([[0.085 * W / 0.55, 0], [0.075 * W / 0.55, leg * 0.35]], 6), Tr(sx * L, 0, sz * W / 0.55 * 0.55 * 0.9));
  }
  b.add(key, Geo.lathe([[0.001, 0], [head * 0.45, head * 0.15], [head * 0.5, head * 0.55], [head * 0.3, head * 0.95], [0.001, head * 1.1]], 8), Tr(L / 2 + neck, leg + H * 0.55, 0), RZ(-PI / 2 - 0.35));
  b.add(key, Geo.tube([[-L / 2, leg + H * 0.5, 0], [-L / 2 - tail * 0.5, leg + H * 0.25, 0.05], [-L / 2 - tail * 0.8, leg + 0.15, 0.12]], 0.04 + W * 0.03, 5));
  if (hornKey) for (const sz of [-1, 1]) b.add(hornKey, Geo.tube([[L / 2 + neck + 0.05, leg + H * 0.75, sz * 0.12], [L / 2 + neck + 0.02, leg + H * 0.9, sz * 0.3], [L / 2 + neck + 0.12, leg + H * 1.02, sz * 0.24]], 0.045, 5));
}

export function buildKatrajZoo(T, { quality = 1 } = {}) {
  const hi = quality >= 1;
  const mats = createMaterials(T, { quality });
  stdMats(T, mats);
  const reg = (k, o) => mats.register(k, new T.MeshStandardMaterial(o));
  reg("cream", { color: 0xf0e8d6, roughness: 0.8 });
  reg("sign", { map: signTexture(T), roughness: 0.5, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 });
  reg("tiger", { map: stripeTexture(T, "#f3efe6", "#1b1a18"), roughness: 0.85 });
  reg("bear", { color: 0x141211, roughness: 1 });
  reg("gaur", { color: 0x2b1d14, roughness: 0.9 });
  reg("sock", { color: 0xe6e0d2, roughness: 0.9 });
  reg("horn", { color: 0xc9b98c, roughness: 0.6 });
  reg("fence", { color: 0x6b7070, roughness: 0.6, metalness: 0.6, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false });
  reg("moatGrass", { color: 0x8a8a52, roughness: 1 });
  reg("cartGreen", { color: 0x1f6b3a, roughness: 0.6, side: T.DoubleSide });
  reg("reed", { color: 0x7f8f3a, roughness: 0.9, side: T.DoubleSide });
  const b = new Builder();

  // ---------------------------------------------------------------- main gate (faces west to the Satara road)
  {
    const g = gh(GATE.x, GATE.z);
    b.with([Tr(GATE.x, g, GATE.z), RY(PI / 2)], () => { // local +x = south, local +z = west (the road side)
      for (const sx of [-7.6, 7.6]) {
        b.box("cream", 1.3, 7.2, 1.3, Tr(sx, 0, 0));
        b.box("cream", 1.6, 0.35, 1.6, Tr(sx, 7.2, 0)); b.box("cream", 1.55, 0.3, 1.55, Tr(sx, 0, 0));
        for (const y of [2.2, 4.4]) b.box("cream", 1.42, 0.12, 1.42, Tr(sx, y, 0));
      }
      b.box("sign", 14.6, 2.7, 0.3, Tr(0, 4.55, 0.02));
      b.box("cream", 15.4, 0.25, 0.6, Tr(0, 7.25, 0));
      // black iron double gates between low stone piers
      for (const sx of [-3.2, 3.2]) b.box("basalt", 0.9, 1.6, 0.9, Tr(sx, 0, 0));
      for (const [sx, rot] of [[-2.75, 0.35], [2.75, -0.35]]) {
        b.with([Tr(sx, 0, 0), RY(rot)], () => {
          const w = 2.7, dir = sx < 0 ? 1 : -1;
          b.box("iron", w, 0.08, 0.06, Tr(dir * w / 2, 0.15, 0)); b.box("iron", w, 0.08, 0.06, Tr(dir * w / 2, 2.1, 0)); b.box("iron", w, 0.06, 0.06, Tr(dir * w / 2, 1.1, 0));
          for (let k = 0; k <= 14; k++) { const x = dir * (k / 14) * w; b.box("iron", 0.035, 2.2, 0.035, Tr(x, 0.1, 0)); if (hi) b.add("iron", Geo.prism(0.04, 0.001, 0.14, 4), Tr(x, 2.3, 0)); }
        });
      }
      // ticket and guard booths, tin roofs
      for (const sx of [-11.5, 11.5]) {
        b.box("cream", 3.4, 2.6, 3, Tr(sx, 0, -0.5));
        b.box("window", 1.6, 0.9, 0.06, Tr(sx, 1.2, 1.02));
        b.add("tin", Geo.loft([[[sx - 2.1, 3.0, -2.3], [sx - 2.1, 2.7, 1.6]], [[sx + 2.1, 3.0, -2.3], [sx + 2.1, 2.7, 1.6]]], { closed: false }));
      }
      // queue railings on the road side
      for (let k = 0; k < 5; k++) { const z = 3 + k * 1.3; b.add("greyPipe", Geo.tube([[-9, 1.0, z], [-3.6, 1.0, z]], 0.04, 6)); for (const x of [-9, -6.3, -3.6]) b.add("greyPipe", Geo.prism(0.04, 0.04, 1.0, 6), Tr(x, 0, z)); }
      // the plaza inside: round fountain basin with a jet, a statue on a pedestal, a planter, paving
      b.with([Tr(0, 0, -16)], () => {
        b.add("concrete", Geo.prism(14, 14, 0.06, 40), Tr(0, 0, 0));
        b.add("basalt", Geo.lathe([[4.2, 0], [4.2, 0.6], [4.5, 0.62], [4.5, 0.75], [3.9, 0.75], [3.9, 0.3]], 32));
        b.add("water", Geo.prism(3.9, 3.9, 0.5, 32), Tr(0, 0, 0));
        b.add("jet", Geo.lathe([[0.18, 0], [0.12, 1.6], [0.04, 3.0], [0.001, 3.2]], 10), Tr(0, 0.5, 0));
        b.box("basalt", 1.4, 1.8, 1.4, Tr(7.5, 0, 6)); b.add("bronze", Geo.lathe([[0.28, 0], [0.25, 0.7], [0.3, 1.1], [0.16, 1.35], [0.2, 1.55], [0.001, 1.75]], 10), Tr(7.5, 1.8, 6));
        b.add("basaltRough", Geo.lathe([[2.4, 0], [2.4, 0.55], [2.1, 0.55]], 24), Tr(-7.5, 0, 6)); b.add("lawn", Geo.prism(2.1, 2.1, 0.5, 24), Tr(-7.5, 0, 6));
      });
    });
    for (const [lx, lz] of [[-10, 14], [10, 14], [-10, 24], [10, 24]]) lampPost(b, GATE.x + lz, GATE.z + lx, 4.2);
  }

  // ---------------------------------------------------------------- moated enclosures with animals
  ENCL.forEach((e, ei) => {
    const g = gh(e.x, e.z), face = Math.atan2(GATE.z - e.z, GATE.x - e.x) * 0 + PI; // visitors on the west (road side)
    b.with([Tr(e.x, g, e.z)], () => {
      // visitor-side moat wall (arc on the west), dry moat, the inner mound
      const arc = [], arcTop = [];
      for (let k = 0; k <= 24; k++) { const a = PI * 0.55 + (k / 24) * PI * 0.9; arc.push([Math.cos(a) * (e.r + 4), -2.5, Math.sin(a) * (e.r + 4)]); arcTop.push([Math.cos(a) * (e.r + 4), 1.1, Math.sin(a) * (e.r + 4)]); }
      b.add("basaltRough", Geo.loft([arc, arcTop], { closed: false, smooth: false }));
      b.add("basaltRough", Geo.tube(arcTop, 0.35, 6));
      b.add("dark", Geo.prism(e.r + 3.6, e.r + 3.6, 0.02, 32), Tr(0, -1.8, 0));
      b.add("moatGrass", Geo.lathe([[e.r + 0.5, -2.2], [e.r, -0.1], [e.r * 0.7, 0.55], [e.r * 0.3, 0.9], [0.001, 1.0]], 28));
      for (let k = 0; k < 7; k++) { const a = k * 2.1 + ei, rr = e.r * (0.2 + (k % 4) * 0.17); b.add("basalt", Geo.lathe([[1.1, 0], [1.2, 0.5], [0.8, 1.1], [0.001, 1.35]], 7), Tr(Math.cos(a) * rr, 0.8 + (1 - rr / e.r) * 0.7, Math.sin(a) * rr), S(1 + (k % 3) * 0.3, 0.8, 0.9)); }
      // chain-link fence round the back of the enclosure
      const fpts = []; for (let k = 0; k <= 30; k++) { const a = -PI * 0.45 + (k / 30) * PI * 0.9; fpts.push([Math.cos(a) * (e.r + 1.5), Math.sin(a) * (e.r + 1.5)]); }
      const fb = fpts.map(([x, z]) => [x, -0.5, z]), ft = fpts.map(([x, z]) => [x, 4.2, z]);
      b.add("fence", Geo.loft([fb, ft], { closed: false, smooth: false }));
      fpts.forEach(([x, z], k) => { if (k % 3 === 0) b.add("greyPipe", Geo.prism(0.06, 0.06, 4.6, 6), Tr(x, -0.5, z)); });
      b.add("greyPipe", Geo.tube(ft, 0.04, 5));
      // animals
      for (let k = 0; k < e.n; k++) {
        const a = PI * 0.75 + k * 0.5, rr = e.r * (0.45 + k * 0.15), x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = 1.0 - (rr / e.r) * 0.95;
        b.with([Tr(x, y, z), RY(k * 1.9 + 0.5)], () => {
          if (e.kind === "tiger") quadruped(b, "tiger", { L: 1.75, H: 0.78, W: 0.55, leg: 0.52, head: 0.42, tail: 1.0 });
          else if (e.kind === "bear") quadruped(b, "bear", { L: 1.4, H: 0.85, W: 0.75, leg: 0.42, head: 0.42, tail: 0.1, hump: 0.15 });
          else quadruped(b, "gaur", { L: 2.5, H: 1.35, W: 0.9, leg: 0.85, head: 0.6, tail: 0.8, hornKey: "horn", sockKey: "sock", hump: 0.35 });
        });
      }
    });
    // a keeper's railing and a board for the visitors
    const bx = e.x - (e.r + 6), bz = e.z;
    railing(b, "greyPipe", [[bx, e.z - e.r], [bx, e.z + e.r]], 1.0);
    b.box("greenPaint", 0.1, 1.0, 1.8, Tr(bx - 0.6, gh(bx - 0.6, bz + e.r * 0.8) + 0.8, bz + e.r * 0.8));
    void face;
  });

  // ---------------------------------------------------------------- snake park: glass houses and a pit
  {
    const sx = -100, sz = -300, g = gh(sx, sz);
    b.with([Tr(sx, g, sz)], () => {
      for (let k = 0; k < 3; k++) {
        b.with([Tr(-12 + k * 12, 0, 0), RY(0.2)], () => {
          b.box("concrete", 8, 0.6, 5, Tr(0, 0, 0));
          b.box("glass", 7.6, 2.4, 4.6, Tr(0, 0.6, 0));
          for (const [px, pz] of [[-3.8, -2.3], [3.8, -2.3], [-3.8, 2.3], [3.8, 2.3]]) b.box("greenPaint", 0.12, 2.6, 0.12, Tr(px, 0.6, pz));
          b.add("cartGreen", hipRoofGeo(8.6, 5.6, 1.4), Tr(0, 3.2, 0));
          b.add("lawn", Geo.prism(1.6, 1.6, 0.3, 12), Tr(-1.5, 0.6, 0)); b.add("basalt", Geo.lathe([[0.8, 0], [0.5, 0.6], [0.001, 0.7]], 7), Tr(2, 0.6, 0.6));
        });
      }
      b.add("basalt", Geo.lathe([[7.5, -1.8], [7.5, 1.0], [7.9, 1.0], [7.9, -1.8]], 32), Tr(0, 0, 14)); // the round pit
      b.add("moatGrass", Geo.prism(7.4, 7.4, 0.05, 32), Tr(0, -1.2, 14));
    });
  }

  // ---------------------------------------------------------------- battery carts on the paths
  for (const [cx, cz, r] of [[-130, -170, 0.4], [-120, -70, 1.9], [-135, 20, 1.6]]) {
    const g = gh(cx, cz);
    b.with([Tr(cx, g, cz), RY(r)], () => {
      for (const [wx, wz] of [[-1.3, -0.65], [1.3, -0.65], [-1.3, 0.65], [1.3, 0.65]]) b.add("black", Geo.prism(0.28, 0.28, 0.18, 10), Tr(wx, 0.28, wz), RX(PI / 2), Tr(0, -0.09, 0));
      b.box("whitePaint", 3.6, 0.5, 1.4, Tr(0, 0.35, 0));
      for (let k = 0; k < 3; k++) { b.box("greenPaint", 0.9, 0.12, 1.3, Tr(-1.2 + k * 1.1, 0.95, 0)); b.box("greenPaint", 0.12, 0.6, 1.3, Tr(-1.6 + k * 1.1, 1.0, 0)); }
      for (const [px, pz] of [[-1.7, -0.62], [1.7, -0.62], [-1.7, 0.62], [1.7, 0.62]]) b.box("greyPipe", 0.05, 1.5, 0.05, Tr(px, 0.85, pz));
      b.box("cartGreen", 3.8, 0.06, 1.6, Tr(0, 2.35, 0));
    });
  }

  // ---------------------------------------------------------------- Katraj lake: stone-pitched bund, reeds
  {
    const W = (waterLevels("katraj")[0] ?? -6.3);
    const north = LAKE.filter(([, z]) => z < -430);
    const bund = [[40, -476], [83, -487], [140, -470], [201, -447]];
    for (let i = 0; i < bund.length - 1; i++) {
      const [x0, z0] = bund[i], [x1, z1] = bund[i + 1], L = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(-(z1 - z0), x1 - x0);
      b.with([Tr((x0 + x1) / 2, W - 2, (z0 + z1) / 2), RY(r)], () => {
        b.add("basaltRough", Geo.loft([[[-L / 2, 0, 6], [-L / 2, 4.2, -1]], [[L / 2, 0, 6], [L / 2, 4.2, -1]]], { closed: false, smooth: false }));
        b.box("concrete", L, 0.3, 4, Tr(0, 4.0, -3));
      });
      railing(b, "greyPipe", [[x0, z0 - 1.5], [x1, z1 - 1.5]], 1.0);
      lampPost(b, (x0 + x1) / 2, (z0 + z1) / 2 - 4, 4.5, W + 2.3);
    }
    void north;
    if (hi) {
      // reed beds in the shallows along the west shore
      for (let i = 0; i < LAKE.length; i++) {
        const [x0, z0] = LAKE[i], [x1, z1] = LAKE[(i + 1) % LAKE.length], L = Math.hypot(x1 - x0, z1 - z0);
        if (x0 > 80 || i % 2) continue;
        for (let s = 0; s < L; s += 4) {
          const f = s / L, x = x0 + (x1 - x0) * f + 2.5, z = z0 + (z1 - z0) * f;
          for (let k = 0; k < 5; k++) b.add("reed", Geo.prism(0.05, 0.001, 1.4 + (k % 3) * 0.5, 3), Tr(x + Math.sin(k * 7 + s) * 0.9, W - 0.2, z + Math.cos(k * 5 + s) * 0.9), RZ(Math.sin(k + s) * 0.15));
        }
      }
    }
  }

  const group = b.build(T, (k) => mats.get(k), "Katraj_Zoo_HD");
  group.userData.tris = b.tris;
  return { group, mats, tris: b.tris };
}

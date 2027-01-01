// HD people: the nearest walkers and standing people are drawn as rigged, animated characters (the 6 bodies in
// wada_characters.glb.txt), each one made into a different person: own clothes colours, skin tone, hair,
// height and build, walk speed and gait, phone in hand or not. Everyone further away stays on the cheap
// instanced figures. The instanced copy of anyone shown in HD is skipped (mover.hd = true).
//
// ?hdp=0 turns it off. window.__wadaHDPeople.stats() reports what is drawn.

const BODIES = ["E1", "E2", "E3", "E4", "E5", "G"]; // office, western, saree, elder, student, casual
const NATURAL = { E1: 1.25, E2: 1.25, E3: 1.15, E4: 1.0, E5: 1.2, G: 1.25 }; // m/s at timeScale 1

// Pune street palettes (linear-ish sRGB 0..1). Picked per person by a seeded random.
const SHIRTS = [[0.93, 0.93, 0.9], [0.62, 0.74, 0.88], [0.18, 0.24, 0.42], [0.55, 0.12, 0.14], [0.86, 0.62, 0.2], [0.2, 0.42, 0.3], [0.9, 0.5, 0.55], [0.35, 0.35, 0.38], [0.95, 0.82, 0.55], [0.5, 0.2, 0.5], [0.15, 0.55, 0.6], [0.78, 0.3, 0.18], [0.1, 0.1, 0.12], [0.72, 0.8, 0.62]];
const TROUSERS = [[0.12, 0.14, 0.22], [0.3, 0.36, 0.5], [0.42, 0.33, 0.24], [0.2, 0.2, 0.2], [0.62, 0.56, 0.45], [0.55, 0.6, 0.72], [0.08, 0.08, 0.1], [0.36, 0.3, 0.2]];
const SAREES = [[0.85, 0.18, 0.42], [0.95, 0.55, 0.1], [0.2, 0.45, 0.25], [0.55, 0.1, 0.18], [0.2, 0.3, 0.6], [0.6, 0.2, 0.55], [0.9, 0.75, 0.2], [0.1, 0.55, 0.55], [0.95, 0.4, 0.3]];
const SKIN = [0.72, 0.8, 0.88, 0.95, 1.0, 1.08, 1.15]; // multiplies the modelled skin tone

function rng(seed) { let a = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ 0xc2b2ae35) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const MIX = [["E1", 20], ["E2", 18], ["E3", 20], ["E4", 11], ["E5", 16], ["G", 15]]; // share of each body on the street
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

function rgb2hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; }

// Give each vertex of a body a role, once per body: 0 keep (hair, shoes, eyes, small accents), 1 skin, 2 top,
// 3 bottom, 4 drape (saree pallu). Tops and bottoms are the biggest cloth colour above / below the hip; other
// cloth colours on the same side follow it, scaled by their brightness, so prints and shading survive.
function classify(col, pos, body) {
  const n = col.count, role = new Uint8Array(n), rel = new Float32Array(n);
  let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { const y = pos.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const hip = y0 + (y1 - y0) * 0.5, groups = new Map(), lum = (i) => (col.getX(i) + col.getY(i) + col.getZ(i)) / 3;
  for (let i = 0; i < n; i++) {
    const [h, s, v] = rgb2hsv(col.getX(i), col.getY(i), col.getZ(i));
    if (v < 0.09) { role[i] = 0; continue; }
    if (h >= 8 && h <= 40 && s > 0.3 && s < 0.75 && v > 0.2 && v < 0.62) { role[i] = 1; continue; }
    const key = [col.getX(i), col.getY(i), col.getZ(i)].map((c) => c.toFixed(2)).join(",");
    let g = groups.get(key); if (!g) groups.set(key, g = { idx: [], up: 0, h, s, v });
    g.idx.push(i); if (pos.getY(i) > hip) g.up++;
  }
  const gs = [...groups.values()], top = gs.filter((g) => g.up > g.idx.length / 2).sort((a, b) => b.idx.length - a.idx.length)[0];
  const bot = gs.filter((g) => g.up <= g.idx.length / 2).sort((a, b) => b.idx.length - a.idx.length)[0];
  const lt = top ? lum(top.idx[0]) : 1, lb = bot ? lum(bot.idx[0]) : 1;
  for (const g of gs) {
    const up = g.up > g.idx.length / 2, small = g.idx.length < 30;
    let r = small ? 0 : up ? 2 : 3;
    if (body === "E3" && !small && g.s > 0.6 && (g.h > 300 || g.h < 10)) r = 4; // magenta pallu and border
    if (body === "E3" && r === 3) r = 4;                                          // saree skirt
    for (const i of g.idx) { role[i] = r; rel[i] = Math.max(0.45, Math.min(1.5, lum(i) / (r === 2 ? lt : lb))); }
  }
  return { role, rel };
}

function cloneSkinned(src) {
  const clone = src.clone(true), sMap = new Map(), cMap = new Map();
  const walk = (a, b) => { sMap.set(b, a); cMap.set(a, b); for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i]); };
  walk(src, clone);
  clone.traverse((n) => {
    if (!n.isSkinnedMesh) return;
    const s = sMap.get(n);
    n.skeleton = s.skeleton.clone();
    n.bindMatrix.copy(s.bindMatrix);
    n.skeleton.bones = s.skeleton.bones.map((b) => cMap.get(b));
    n.bind(n.skeleton, n.bindMatrix);
  });
  return clone;
}

// Loads the 6 bodies once and makes people from them. Used by the map (initHDPeople) and people_showcase.html.
export function makePeopleFactory({ gltfLoader, decode, AnimationMixer, makeMaterial, addShadow, url = "wada_characters.glb.txt" }) {
  let templates = null, clips = null, mat = null; const roles = new Map();
  const ready = fetch(url).then((r) => (r.ok ? r.text() : null)).then(async (txt) => {
    if (!txt) return null;
    const g = await gltfLoader.parseAsync(decode(txt), "");
    templates = {}; clips = {};
    mat = makeMaterial();
    g.scene.traverse((o) => {
      const m = /^Char_(G|E\d)$/.exec(o.name || ""); if (m) templates[m[1]] = o;
      if (o.isMesh) { const gm = o.geometry; if (gm.attributes.color_1) gm.setAttribute("color", gm.attributes.color_1); }
    });
    for (const k of BODIES) {
      const t = templates[k]; if (!t) continue;
      t.removeFromParent(); t.position.set(0, 0, 0);
      clips[k] = {}; for (const a of g.animations) if (a.name.startsWith(k + "_")) clips[k][a.name.slice(k.length + 1)] = a;
      t.traverse((o) => { if (o.isSkinnedMesh && o.geometry.attributes.color) roles.set(o.geometry, classify(o.geometry.attributes.color, o.geometry.attributes.position, k)); });
    }
    return api;
  });
  // one person = body + colours + proportions, fixed by the seed so the same walker always looks the same
  function buildPerson(seed, standing, anim) {
    const r = rng(seed + 7);
    let body = "E1", u = r() * 100; for (const [k, w] of MIX) { if ((u -= w) < 0) { body = k; break; } }
    if (!templates[body]) body = "E1";
    const root = cloneSkinned(templates[body]);
    const skin = pick(r, SKIN), pants = pick(r, TROUSERS), saree = pick(r, SAREES);
    const shirt = body === "E4" ? (r() < 0.6 ? [0.95, 0.94, 0.9] : pick(r, [[0.93, 0.88, 0.75], [0.8, 0.86, 0.92], [0.9, 0.85, 0.7], [0.75, 0.62, 0.45]])) : pick(r, SHIRTS);
    const bottom = body === "E4" ? (r() < 0.7 ? [0.95, 0.94, 0.9] : [0.85, 0.82, 0.74]) : body === "E3" ? saree : pants;
    const blouse = body === "E3" ? pick(r, SAREES.concat(SHIRTS)) : shirt;
    const hairGrey = body === "E4" || r() < 0.08;
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.material = mat; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      const info = roles.get(o.geometry); o.geometry = o.geometry.clone();
      const col = o.geometry.attributes.color; if (!col || !info) return;
      const { role, rel } = info;
      for (let i = 0; i < col.count; i++) {
        const c = role[i], k = rel[i];
        if (c === 1) col.setXYZ(i, col.getX(i) * skin, col.getY(i) * skin, col.getZ(i) * skin);
        else if (c === 0) { if (hairGrey && col.getX(i) + col.getY(i) + col.getZ(i) < 0.27 && col.getX(i) + col.getY(i) + col.getZ(i) > 0.03) col.setXYZ(i, 0.3, 0.29, 0.28); }
        else if (c === 2) col.setXYZ(i, Math.min(1, blouse[0] * k), Math.min(1, blouse[1] * k), Math.min(1, blouse[2] * k));
        else if (c === 3) col.setXYZ(i, Math.min(1, bottom[0] * k), Math.min(1, bottom[1] * k), Math.min(1, bottom[2] * k));
        else if (c === 4) col.setXYZ(i, Math.min(1, saree[0] * k), Math.min(1, saree[1] * k), Math.min(1, saree[2] * k));
      }
      col.needsUpdate = true;
    });
    const h = 0.92 + r() * 0.15 * (body === "E4" ? 0.6 : 1), w = 0.94 + r() * 0.14;
    root.scale.set(w, h, w);
    const mixer = new AnimationMixer(root), cl = clips[body];
    const phone = body === "E5" ? r() < 0.6 : r() < 0.12;
    const walk = mixer.clipAction((phone && cl.walk_phone) || cl.walk);
    const idleName = anim || (standing ? pick(r, ["idle", "talk", "phone", "look_around", "idle", "think"]) : "idle");
    const idle = mixer.clipAction(cl[idleName] || cl.idle);
    walk.play(); idle.play(); walk.setEffectiveWeight(0); idle.setEffectiveWeight(1);
    walk.time = r() * 2; idle.time = r() * 3;
    const pace = (body === "E4" ? 0.82 : 1) * (0.92 + r() * 0.16);
    addShadow && addShadow(root);
    return { root, mixer, walk, idle, body, pace, nat: NATURAL[body] * h, wW: 0, last: 0 };
  }

  const api = { ready, build: buildPerson };
  return api;
}

export function initHDPeople(ctx) {
  const { scene, camera, gltfLoader, decode, AnimationMixer, makeMaterial, addShadow, getMovers, getWalkPos, quality, dir = "", groundAt, isOpen } = ctx;
  if (new URLSearchParams(location.search).get("hdp") === "0") return null;
  const low = quality === "low" || (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
  const qm = +new URLSearchParams(location.search).get("hdpmax"), MAX = qm > 0 ? Math.min(60, qm) : low ? 10 : 22, RADIUS = low ? 30 : 42;
  const api = { ready: false, slots: [], stats: () => ({ ready: api.ready, drawn: api.slots.filter((s) => s.m !== null).length, scenes: scenes.length, max: MAX }) };

  const kit = makePeopleFactory({ gltfLoader, decode, AnimationMixer, makeMaterial, addShadow });
  kit.ready.then((k) => { if (!k) return; for (let i = 0; i < MAX; i++) api.slots.push({ m: null, person: null }); api.ready = true; }).catch((e) => console.warn("HD people skipped:", e));
  const cache = new Map(); // seed -> built person (kept for a while so turning around does not rebuild)
  const buildPerson = (seed, standing, anim) => kit.build(seed, standing, anim);
  // street life: small groups at food carts and shop fronts (HD only, shown when near)
  const scenes = [];
  api.scenes = scenes;
  fetch(dir + "wada_props.json").then((r) => (r.ok ? r.json() : null)).then((pr) => {
    if (!pr) return;
    const r = rng(4242);
    for (const [name, list] of Object.entries(pr)) {
      const cart = /Cart/.test(name), shop = /Shop_/.test(name); if (!cart && !shop) continue;
      for (const e of list) {
        const x = e[0], z = -e[1], rot = e[3];
        const fx = -Math.sin(rot), fz = -Math.cos(rot); // front of the shop / cart
        const n = cart ? 2 + Math.floor(r() * 3) : r() < 0.55 ? 1 + Math.floor(r() * 2) : 0;
        const cx = x + fx * (cart ? 1.6 : 2.2), cz = z + fz * (cart ? 1.6 : 2.2);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 1.2 - 0.6 + (r() - 0.5) * 0.4, rad = cart ? 0.9 + r() * 0.3 : 0.5 + r() * 0.5;
          // a loose arc in front: everyone faces the cart/shop, turned a little towards the others
          const px = cx + (fz * Math.sin(a) + fx * (1 - Math.cos(a))) * rad * 1.2, pz = cz + (-fx * Math.sin(a) + fz * (1 - Math.cos(a))) * rad * 1.2;
          if (isOpen && !isOpen(px, pz)) continue;
          const lx = x - px, lz = z - pz, l = Math.hypot(lx, lz) || 1;
          const anim = cart ? pick(r, ["talk", "laugh", "phone", "idle", "talk"]) : pick(r, ["look_around", "idle", "think", "talk", "point_up"]);
          scenes.push({ scene: true, still: true, rx: px, ry: 0, rz: pz, hx: lx / l, hz: lz / l, anim, hdSeed: 50000 + scenes.length * 31, yOk: false });
        }
      }
    }
    console.info(`HD people: ${scenes.length} people at shops and carts`);
  }).catch(() => {});
  // customers at the streetscape stalls (landmarks/streetscape.js publishes window.__wadaStreet.stalls = [{x, z, yaw}])
  let stallsDone = false;
  function addStalls() {
    const st = window.__wadaStreet?.stalls; if (!st?.length) return;
    stallsDone = true; const r = rng(777); let n0 = scenes.length;
    for (const sp of st) {
      const n = 1 + Math.floor(r() * 3), fx = Math.sin(sp.yaw), fz = Math.cos(sp.yaw);
      for (let k = 0; k < n; k++) {
        const side = (k - (n - 1) / 2) * 0.75 + (r() - 0.5) * 0.2, back = k % 2 ? 0.45 : 0;
        const px = sp.x + fz * side - fx * back, pz = sp.z - fx * side - fz * back;
        const yaw = sp.yaw + (r() - 0.5) * 0.5;
        scenes.push({ scene: true, still: true, rx: px, ry: 0, rz: pz, hx: Math.sin(yaw), hz: Math.cos(yaw), anim: pick(r, ["talk", "laugh", "phone", "idle", "temple", "look_around"]), hdSeed: 70000 + scenes.length * 37, yOk: false });
      }
    }
    console.info(`HD people: ${scenes.length - n0} customers at ${st.length} stalls`);
  }
  const M = (movers, i) => (i < movers.length ? movers[i] : scenes[i - movers.length]);
  function getPerson(seed, standing, anim) {
    let p = cache.get(seed);
    if (!p) { p = buildPerson(seed, standing, anim); cache.set(seed, p); }
    if (cache.size > MAX * 3) { // drop the oldest ones not on screen
      for (const [k, v] of cache) { if (!v.root.parent) { cache.delete(k); v.root.traverse((o) => o.isSkinnedMesh && o.geometry.dispose()); } if (cache.size <= MAX * 2) break; }
    }
    return p;
  }

  const tmp = [];
  api.update = (dt) => {
    if (!api.ready) return;
    if (!stallsDone && performance.now() - (api.t || 0) > 1000) { api.t = performance.now(); addStalls(); }
    const movers = getMovers(); if (!movers) return;
    const c = getWalkPos ? getWalkPos() : camera.position, cx = c.x, cz = c.z, R2 = RADIUS * RADIUS;
    // nearest people (walking or standing, not seated, not vehicles)
    tmp.length = 0;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i]; if (m.car || m.seat) continue;
      const dx = m.rx - cx, dz = m.rz - cz, d2 = dx * dx + dz * dz;
      if (d2 < R2) tmp.push(d2, i);
    }
    for (let j = 0; j < scenes.length; j++) {
      const m = scenes[j], dx = m.rx - cx, dz = m.rz - cz, d2 = dx * dx + dz * dz;
      if (d2 < R2 * 0.6) tmp.push(d2 * 1.15, movers.length + j); // a little lower priority than passers-by
    }
    const want = new Set();
    if (tmp.length) {
      const idx = []; for (let k = 0; k < tmp.length; k += 2) idx.push(k);
      idx.sort((a, b) => tmp[a] - tmp[b]);
      for (let k = 0; k < Math.min(MAX, idx.length); k++) want.add(tmp[idx[k] + 1]);
    }
    // release slots whose mover is no longer wanted
    for (const s of api.slots) if (s.m !== null && !want.has(s.m)) { const mv = M(movers, s.m); if (mv) mv.hd = false; s.person.root.removeFromParent(); s.m = null; s.person = null; }
    const held = new Set(api.slots.filter((s) => s.m !== null).map((s) => s.m));
    for (const i of want) {
      if (held.has(i)) continue;
      const s = api.slots.find((q) => q.m === null); if (!s) break;
      const mv = M(movers, i);
      if (mv.scene && !mv.yOk) { mv.ry = groundAt ? groundAt(mv.rx, mv.rz) : 0; mv.yOk = true; }
      if (mv.hdSeed === undefined) mv.hdSeed = (i * 7919 + 13) % 100003;
      s.m = i; s.person = getPerson(mv.hdSeed, !!mv.still, mv.anim);
      s.person.px = mv.rx; s.person.pz = mv.rz; s.person.wW = mv.still ? 0 : 1;
      scene.add(s.person.root); mv.hd = true;
    }
    const d = Math.min(0.1, dt || 0.016);
    for (const s of api.slots) {
      if (s.m === null) continue;
      const mv = M(movers, s.m), p = s.person, root = p.root;
      const sp = d > 0 ? Math.hypot(mv.rx - p.px, mv.rz - p.pz) / d : 0;
      p.px = mv.rx; p.pz = mv.rz;
      p.spd = (p.spd ?? sp) + (Math.min(sp, 3) - (p.spd ?? sp)) * Math.min(1, d * 6);
      const moving = !mv.still && p.spd > 0.2;
      p.wW += ((moving ? 1 : 0) - p.wW) * Math.min(1, d * 5);
      p.walk.setEffectiveWeight(p.wW); p.idle.setEffectiveWeight(1 - p.wW);
      p.walk.timeScale = Math.max(0.5, Math.min(1.6, (p.spd || 0.01) / p.nat)) * p.pace; // stride matches ground speed
      root.position.set(mv.rx, mv.ry - 0.02, mv.rz);
      const yaw = Math.atan2(mv.hx, mv.hz);
      let dy = yaw - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      root.rotation.y += dy * Math.min(1, d * 8); // turn smoothly at corners
      p.mixer.update(d);
    }
  };
  return api;
}

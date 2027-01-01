// Heritage kit: procedural geometry + canvas-painted PBR textures for the hyper-detailed landmarks.
// Everything is generated in the browser at load time: no image files, no blob: URLs (the live CSP blocks
// blob:, which broke GLB-embedded textures), and every primitive is merged into one mesh per material so a
// landmark with hundreds of thousands of triangles still costs only a handful of draw calls.
//
// Units: metres. UVs are in metres too; each material sets texture.repeat = 1 / tile so a 4 m stone texture
// stays 4 m on every face, whatever the size of the face.

// ---------------------------------------------------------------- random + noise
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed) {
  const r = rng(seed);
  const P = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const G = new Float32Array(256);
  for (let i = 0; i < 256; i++) G[i] = r();
  const fade = (t) => t * t * (3 - 2 * t);
  // tileable value noise with period `per` (in lattice cells)
  function n2(x, y, per) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % per) + per) % per, y0 = ((yi % per) + per) % per;
    const x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
    const a = G[P[P[x0] + y0]], b = G[P[P[x1] + y0]], c = G[P[P[x0] + y1]], d = G[P[P[x1] + y1]];
    const u = fade(xf), v = fade(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // fBm on [0,1)^2, tileable
  return function fbm(u, v, base = 4, oct = 5, gain = 0.5) {
    let amp = 1, f = base, sum = 0, norm = 0;
    for (let o = 0; o < oct; o++) { sum += amp * n2(u * f, v * f, f); norm += amp; amp *= gain; f *= 2; }
    return sum / norm;
  };
}

// ---------------------------------------------------------------- tiny 4x4 matrix helpers (column-major)
export const M4 = {
  I: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  S: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  RY: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  RX: (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  RZ: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
};
// compose left-to-right: X(a,b,c) = a*b*c (c applied first)
export const X = (...ms) => ms.reduce((acc, m) => M4.mul(acc, m), M4.I());

function normalMat(m) {
  const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const D = -(b * i - c * h), E = a * i - c * g, F = -(a * h - b * g);
  const G = b * f - c * e, H = -(a * f - c * d), I = a * e - b * d;
  // inverse-transpose (up to scale): cofactor matrix
  return [A, B, C, D, E, F, G, H, I];
}

// ---------------------------------------------------------------- geometry primitives (local space)
// Every primitive returns {p, n, u, i}: flat arrays of positions, normals, uvs (metres), indices.
function G() { return { p: [], n: [], u: [], i: [] }; }
function quadInto(g, a, b, c, d, n, ua, ub, uc, ud) {
  const k = g.p.length / 3;
  g.p.push(...a, ...b, ...c, ...d);
  g.n.push(...n, ...n, ...n, ...n);
  g.u.push(...ua, ...ub, ...uc, ...ud);
  g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
function triNormal(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

export const Geo = {
  // box from y=0 to y=h, centred on x/z
  box(w, h, d, { top = true, bottom = false } = {}) {
    const g = G(), x = w / 2, z = d / 2;
    quadInto(g, [-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z], [0, 0, 1], [0, 0], [w, 0], [w, h], [0, h]);
    quadInto(g, [x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z], [0, 0, -1], [0, 0], [w, 0], [w, h], [0, h]);
    quadInto(g, [x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z], [1, 0, 0], [0, 0], [d, 0], [d, h], [0, h]);
    quadInto(g, [-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z], [-1, 0, 0], [0, 0], [d, 0], [d, h], [0, h]);
    if (top) quadInto(g, [-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z], [0, 1, 0], [-x, z], [x, z], [x, -z], [-x, -z]);
    if (bottom) quadInto(g, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], [0, -1, 0], [-x, -z], [x, -z], [x, z], [-x, z]);
    return g;
  },
  // generic ring loft: rings = [[ [x,y,z], ... ], ...] each ring same length, closed loop if `closed`
  loft(rings, { closed = true, capStart = false, capEnd = false, smooth = true } = {}) {
    const g = G();
    const R = rings.length, N = rings[0].length;
    const segs = closed ? N : N - 1;
    // v distance along rings (per column average), u along ring
    const vAcc = new Float32Array(R * N);
    for (let j = 0; j < N; j++) for (let r = 1; r < R; r++) {
      const a = rings[r - 1][j], b = rings[r][j];
      vAcc[r * N + j] = vAcc[(r - 1) * N + j] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }
    if (smooth) {
      // shared vertices with averaged normals
      const cols = closed ? N + 1 : N;
      const base = 0;
      const uAcc = [];
      for (let r = 0; r < R; r++) {
        const ring = rings[r]; let acc = 0; const row = [0];
        for (let j = 1; j < cols; j++) { const a = ring[(j - 1) % N], b = ring[j % N]; acc += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); row.push(acc); }
        uAcc.push(row);
      }
      const nrm = (r, j) => {
        const jm = closed ? (j - 1 + N) % N : Math.max(0, j - 1), jp = closed ? (j + 1) % N : Math.min(N - 1, j + 1);
        const rm = Math.max(0, r - 1), rp = Math.min(R - 1, r + 1);
        const A = rings[r][jm], B = rings[r][jp], C = rings[rm][j], D = rings[rp][j];
        const tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2];
        const sx = D[0] - C[0], sy = D[1] - C[1], sz = D[2] - C[2];
        let x = ty * sz - tz * sy, y = tz * sx - tx * sz, z = tx * sy - ty * sx;
        const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
      };
      for (let r = 0; r < R; r++) for (let j = 0; j < cols; j++) {
        const q = rings[r][j % N];
        g.p.push(q[0], q[1], q[2]);
        g.n.push(...nrm(r, j % N));
        g.u.push(uAcc[r][j], vAcc[r * N + (j % N)]);
      }
      for (let r = 0; r < R - 1; r++) for (let j = 0; j < segs; j++) {
        const a = base + r * cols + j, b = a + 1, c = a + cols + 1, d = a + cols;
        g.i.push(a, b, c, a, c, d);
      }
    } else {
      for (let r = 0; r < R - 1; r++) for (let j = 0; j < segs; j++) {
        const j2 = (j + 1) % N;
        const a = rings[r][j], b = rings[r][j2], c = rings[r + 1][j2], d = rings[r + 1][j];
        const n = triNormal(a, b, c);
        const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const v0 = vAcc[r * N + j], v1 = vAcc[(r + 1) * N + j];
        quadInto(g, a, b, c, d, n, [0, v0], [w, v0], [w, v1], [0, v1]);
      }
    }
    const cap = (ring, up) => {
      const k = g.p.length / 3; let cx = 0, cy = 0, cz = 0;
      for (const q of ring) { cx += q[0]; cy += q[1]; cz += q[2]; }
      cx /= N; cy /= N; cz /= N;
      const n = up ? [0, 1, 0] : [0, -1, 0];
      g.p.push(cx, cy, cz); g.n.push(...n); g.u.push(cx, cz);
      for (const q of ring) { g.p.push(...q); g.n.push(...n); g.u.push(q[0], q[2]); }
      for (let j = 0; j < N; j++) {
        const a = k + 1 + j, b = k + 1 + ((j + 1) % N);
        if (up) g.i.push(k, a, b); else g.i.push(k, b, a);
      }
    };
    if (capStart) cap(rings[0], false);
    if (capEnd) cap(rings[R - 1], true);
    return g;
  },
  // loft whose normals are forced to point away from each ring's centre (for hand-built cross-sections)
  loftOut(rings, opts = {}) {
    const g = Geo.loft(rings, opts);
    let cx = 0, cy = 0, cz = 0; const n = g.p.length / 3;
    for (let k = 0; k < g.p.length; k += 3) { cx += g.p[k]; cy += g.p[k + 1]; cz += g.p[k + 2]; }
    cx /= n; cy /= n; cz /= n;
    let s = 0;
    for (let k = 0; k < g.p.length; k += 3) s += (g.p[k] - cx) * g.n[k] + (g.p[k + 1] - cy) * g.n[k + 1] + (g.p[k + 2] - cz) * g.n[k + 2];
    if (s < 0) flip(g);
    return g;
  },
  // lathe around y: profile [[r,y],...] bottom -> top
  lathe(profile, sides = 24, { phase = 0, capStart = false, capEnd = false, smooth = true, arc = Math.PI * 2 } = {}) {
    const full = Math.abs(arc - Math.PI * 2) < 1e-6;
    const n = full ? sides : sides + 1;
    const rings = profile.map(([r, y]) => {
      const ring = [];
      for (let j = 0; j < n; j++) { const a = phase + (j / sides) * arc; ring.push([Math.cos(a) * r, y, -Math.sin(a) * r]); }
      return ring;
    });
    return Geo.loft(rings, { closed: full, capStart, capEnd, smooth });
  },
  prism(r0, r1, h, sides = 12, opts = {}) {
    return Geo.lathe([[r0, 0], [r1, h]], sides, { smooth: opts.smooth ?? sides > 10, capEnd: opts.cap ?? true, capStart: false, phase: opts.phase ?? 0 });
  },
  // tube along a polyline; radius may be a number or fn(t)
  tube(path, radius, sides = 8, { capStart = true, capEnd = true } = {}) {
    const N = path.length; const rings = [];
    let prevN = null;
    for (let k = 0; k < N; k++) {
      const a = path[Math.max(0, k - 1)], b = path[Math.min(N - 1, k + 1)];
      let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(...t) || 1; t = t.map((v) => v / tl);
      let nn;
      if (!prevN) { nn = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; }
      else nn = prevN;
      // Gram-Schmidt
      const d = nn[0] * t[0] + nn[1] * t[1] + nn[2] * t[2];
      let nx = [nn[0] - d * t[0], nn[1] - d * t[1], nn[2] - d * t[2]]; const nl = Math.hypot(...nx) || 1; nx = nx.map((v) => v / nl);
      prevN = nx;
      const bx = [t[1] * nx[2] - t[2] * nx[1], t[2] * nx[0] - t[0] * nx[2], t[0] * nx[1] - t[1] * nx[0]];
      const r = typeof radius === "function" ? radius(k / (N - 1)) : radius;
      const ring = [];
      for (let j = 0; j < sides; j++) {
        const ang = (j / sides) * Math.PI * 2, c = Math.cos(ang) * r, s = Math.sin(ang) * r;
        ring.push([path[k][0] + nx[0] * c + bx[0] * s, path[k][1] + nx[1] * c + bx[1] * s, path[k][2] + nx[2] * c + bx[2] * s]);
      }
      rings.push(ring);
    }
    const g = Geo.loft(rings, { closed: true });
    // tube rings wind the other way round; flip normals + winding if needed by checking first normal vs radial
    const p0 = rings[0][0], c0 = path[0];
    const rad = [p0[0] - c0[0], p0[1] - c0[1], p0[2] - c0[2]];
    if (g.n[0] * rad[0] + g.n[1] * rad[1] + g.n[2] * rad[2] < 0) flip(g);
    if (capStart || capEnd) {
      const add = (k, sgn) => {
        const ring = rings[k], c = path[k], base = g.p.length / 3;
        const a = path[Math.max(0, k - 1)], b = path[Math.min(N - 1, k + 1)];
        let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(...t) || 1; t = t.map((v) => (sgn * v) / tl);
        g.p.push(...c); g.n.push(...t); g.u.push(0, 0);
        for (const q of ring) { g.p.push(...q); g.n.push(...t); g.u.push(q[0] - c[0], q[1] - c[1]); }
        for (let j = 0; j < sides; j++) {
          const A = base + 1 + j, B = base + 1 + ((j + 1) % sides);
          g.i.push(base, A, B);
        }
        // fix winding against normal
        const L = g.i.length;
        const pa = g.p.slice(base * 3, base * 3 + 3), pb = ring[0], pc = ring[1];
        const nn = triNormal(pa, pb, pc);
        if (nn[0] * t[0] + nn[1] * t[1] + nn[2] * t[2] < 0) for (let q = L - sides * 3; q < L; q += 3) { const tmp = g.i[q + 1]; g.i[q + 1] = g.i[q + 2]; g.i[q + 2] = tmp; }
      };
      if (capStart) add(0, -1);
      if (capEnd) add(N - 1, 1);
    }
    return g;
  },
  // flat polygon (convex or simple concave via ear clipping) in the XY plane facing +z, extruded by depth toward -z
  slab(poly, depth, { back = true, sides = true } = {}) {
    const g = G();
    const tris = earcut2(poly);
    const k = 0;
    for (const q of poly) { g.p.push(q[0], q[1], 0); g.n.push(0, 0, 1); g.u.push(q[0], q[1]); }
    for (const t of tris) g.i.push(t[0], t[1], t[2]);
    if (back) {
      const b = g.p.length / 3;
      for (const q of poly) { g.p.push(q[0], q[1], -depth); g.n.push(0, 0, -1); g.u.push(-q[0], q[1]); }
      for (const t of tris) g.i.push(b + t[0], b + t[2], b + t[1]);
    }
    if (sides && depth > 0) {
      const ccw = area2(poly) > 0;
      for (let j = 0; j < poly.length; j++) {
        const a = poly[j], c = poly[(j + 1) % poly.length];
        const ex = c[0] - a[0], ey = c[1] - a[1]; const l = Math.hypot(ex, ey) || 1;
        const n = ccw ? [ey / l, -ex / l, 0] : [-ey / l, ex / l, 0];
        quadInto(g, [a[0], a[1], 0], [a[0], a[1], -depth], [c[0], c[1], -depth], [c[0], c[1], 0], n, [0, 0], [0, depth], [l, depth], [l, 0]);
      }
    }
    void k;
    fixWinding(g);
    return g;
  },
  // flat quad w x h facing +z, bottom at y=0, uv 0..1 (for painted signboards)
  panel(w, h) { const g = G(); quadInto(g, [-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1]); return g; },
  // rectangular frame (outer w x h, opening ow x oh from the bottom, centred), depth d along z centred on z=0
  frame(w, h, d, ow, oh, { bottom = false } = {}) {
    const parts = [];
    const side = (w - ow) / 2;
    const add = (g, x, y) => { for (let k = 0; k < g.p.length; k += 3) { g.p[k] += x; g.p[k + 1] += y; } parts.push(g); };
    add(Geo.box(side, h, d, { bottom: true }), -(ow + side) / 2, 0);
    add(Geo.box(side, h, d, { bottom: true }), (ow + side) / 2, 0);
    add(Geo.box(ow, h - oh, d, { bottom: true }), 0, oh);
    if (bottom) add(Geo.box(ow, 0.08, d), 0, 0);
    const g = G();
    for (const p of parts) { const base = g.p.length / 3; g.p.push(...p.p); g.n.push(...p.n); g.u.push(...p.u); for (const i of p.i) g.i.push(base + i); }
    return g;
  },
  // wall panel (width w, height h, thickness d, centred on x, from y=0, front face at z=+d/2) with an opening.
  // outline(t) for t in [0,1] returns [x,y] of the opening edge, going from bottom-left up over the top to bottom-right.
  openingPanel(w, h, d, outline, samples = 48) {
    const g = G();
    const inner = []; for (let s = 0; s <= samples; s++) inner.push(outline(s / samples));
    // matching outer points: map by angle-ish parameter along left edge -> top -> right edge
    const L = h + w + h; const outer = [];
    for (let s = 0; s <= samples; s++) {
      const q = (s / samples) * L;
      if (q <= h) outer.push([-w / 2, q]);
      else if (q <= h + w) outer.push([-w / 2 + (q - h), h]);
      else outer.push([w / 2, h - (q - h - w)]);
    }
    // re-pair: for better triangles, map inner points to outer by nearest param along x for the top part
    const z1 = d / 2, z0 = -d / 2;
    for (const [zz, nz] of [[z1, 1], [z0, -1]]) {
      const b = g.p.length / 3;
      for (let s = 0; s <= samples; s++) {
        g.p.push(inner[s][0], inner[s][1], zz, outer[s][0], outer[s][1], zz);
        g.n.push(0, 0, nz, 0, 0, nz);
        g.u.push(nz * inner[s][0], inner[s][1], nz * outer[s][0], outer[s][1]);
      }
      for (let s = 0; s < samples; s++) {
        const a = b + s * 2, o = a + 1, a2 = a + 2, o2 = a + 3;
        if (nz > 0) g.i.push(a, o, o2, a, o2, a2); else g.i.push(a, o2, o, a, a2, o2);
      }
    }
    // reveal (soffit) along inner outline
    for (let s = 0; s < samples; s++) {
      const a = inner[s], c = inner[s + 1];
      const ex = c[0] - a[0], ey = c[1] - a[1]; const l = Math.hypot(ex, ey) || 1;
      const n = [ey / l, -ex / l, 0]; // points into the opening
      quadInto(g, [a[0], a[1], z0], [a[0], a[1], z1], [c[0], c[1], z1], [c[0], c[1], z0], n, [0, 0], [d, 0], [d, l], [0, l]);
    }
    // fix reveal winding to match normal (computed per quad)
    fixWinding(g);
    // outer sides + top
    quadInto(g, [-w / 2, 0, z0], [-w / 2, 0, z1], [-w / 2, h, z1], [-w / 2, h, z0], [-1, 0, 0], [0, 0], [d, 0], [d, h], [0, h]);
    quadInto(g, [w / 2, 0, z1], [w / 2, 0, z0], [w / 2, h, z0], [w / 2, h, z1], [1, 0, 0], [0, 0], [d, 0], [d, h], [0, h]);
    quadInto(g, [-w / 2, h, z1], [w / 2, h, z1], [w / 2, h, z0], [-w / 2, h, z0], [0, 1, 0], [-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d]);
    fixWinding(g);
    return g;
  },
};

export function flip(g) {
  for (let k = 0; k < g.n.length; k++) g.n[k] = -g.n[k];
  for (let k = 0; k < g.i.length; k += 3) { const t = g.i[k + 1]; g.i[k + 1] = g.i[k + 2]; g.i[k + 2] = t; }
}
// make every triangle's winding agree with its first vertex normal
function fixWinding(g) {
  const P = g.p, N = g.n, I = g.i;
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
    const n = triNormal([P[a], P[a + 1], P[a + 2]], [P[b], P[b + 1], P[b + 2]], [P[c], P[c + 1], P[c + 2]]);
    if (n[0] * N[a] + n[1] * N[a + 1] + n[2] * N[a + 2] < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
  }
}
function area2(poly) { let s = 0; for (let j = 0; j < poly.length; j++) { const a = poly[j], b = poly[(j + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function earcut2(poly) {
  const n = poly.length; const idx = Array.from({ length: n }, (_, i) => i);
  if (area2(poly) < 0) idx.reverse();
  const tris = []; let guard = 0;
  const inside = (p, a, b, c) => {
    const s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
    return s(a, b, p) >= 0 && s(b, c, p) >= 0 && s(c, a, p) >= 0;
  };
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const ia = idx[(k - 1 + idx.length) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length];
      const a = poly[ia], b = poly[ib], c = poly[ic];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) continue;
      let ok = true;
      for (const j of idx) { if (j === ia || j === ib || j === ic) continue; if (inside(poly[j], a, b, c)) { ok = false; break; } }
      if (!ok) continue;
      tris.push([ia, ib, ic]); idx.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
  return tris;
}

// opening outlines -------------------------------------------------
// two-centred pointed arch on jambs; s in [0,1] runs across the arch from the left springing to the right one
function pointedPt(w, spring, rise, s) {
  const c = (rise * rise - (w * w) / 4) / w, R = w / 2 + c;
  const thA = Math.acos(Math.max(-1, Math.min(1, -c / R)));
  if (s <= 0.5) { const th = Math.PI - (s * 2) * (Math.PI - thA); return [c + R * Math.cos(th), spring + R * Math.sin(th)]; }
  const th = Math.PI - ((1 - s) * 2) * (Math.PI - thA); return [-(c + R * Math.cos(th)), spring + R * Math.sin(th)];
}
function archOutline(w, spring, rise, f) {
  return (t) => {
    const L = spring * 2 + w * 1.6; const q = t * L;
    if (q <= spring) return [-w / 2, q];
    if (q >= L - spring) return [w / 2, L - q];
    return f((q - spring) / (L - 2 * spring));
  };
}
export function pointedArch(w, spring, rise) { return archOutline(w, spring, rise, (s) => pointedPt(w, spring, rise, s)); }
// Maratha cusped (multifoil) arch: a pointed arch scalloped into `cusps` lobes with sharp points between them
export function cuspedArch(w, spring, rise, cusps = 7, depth = 0.1) {
  const cy = spring + rise * 0.25;
  return archOutline(w, spring, rise, (s) => {
    const p = pointedPt(w, spring, rise, s);
    const k = 1 - Math.abs(Math.sin(Math.PI * cusps * s));
    const env = Math.pow(Math.sin(Math.PI * s), 0.6);
    const f = 1 - depth * k * env;
    return [p[0] * f, cy + (p[1] - cy) * f];
  });
}
export function rectOpening(w, h) {
  return (t) => {
    const L = h * 2 + w; const q = t * L;
    if (q <= h) return [-w / 2, q];
    if (q <= h + w) return [-w / 2 + (q - h), h];
    return [w / 2, h - (q - h - w)];
  };
}

// ---------------------------------------------------------------- builder: accumulate + merge per material
export class Builder {
  constructor() { this.buckets = new Map(); this.stack = [M4.I()]; this.tris = 0; }
  get m() { return this.stack[this.stack.length - 1]; }
  push(...ms) { this.stack.push(M4.mul(this.m, X(...ms))); return this; }
  pop() { this.stack.pop(); return this; }
  with(ms, fn) { this.push(...(Array.isArray(ms) ? ms : [ms])); try { fn(); } finally { this.pop(); } }
  add(key, g, ...ms) {
    const m = ms.length ? M4.mul(this.m, X(...ms)) : this.m;
    let b = this.buckets.get(key);
    if (!b) { b = { p: [], n: [], u: [], i: [] }; this.buckets.set(key, b); }
    const nm = normalMat(m);
    const base = b.p.length / 3;
    const P = g.p, N = g.n;
    for (let k = 0; k < P.length; k += 3) {
      const x = P[k], y = P[k + 1], z = P[k + 2];
      b.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      const a = N[k], bb = N[k + 1], c = N[k + 2];
      let nx = nm[0] * a + nm[3] * bb + nm[6] * c, ny = nm[1] * a + nm[4] * bb + nm[7] * c, nz = nm[2] * a + nm[5] * bb + nm[8] * c;
      const l = Math.hypot(nx, ny, nz) || 1;
      b.n.push(nx / l, ny / l, nz / l);
    }
    for (let k = 0; k < g.u.length; k++) b.u.push(g.u[k]);
    // mirrored transforms flip winding
    const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
    if (det < 0) for (let k = 0; k < g.i.length; k += 3) b.i.push(base + g.i[k], base + g.i[k + 2], base + g.i[k + 1]);
    else for (let k = 0; k < g.i.length; k++) b.i.push(base + g.i[k]);
    this.tris += g.i.length / 3;
    return this;
  }
  // convenience
  box(key, w, h, d, ...ms) { return this.add(key, Geo.box(w, h, d), ...ms); }
  build(T, materials, name) {
    const group = new T.Group(); group.name = name;
    for (const [key, b] of this.buckets) {
      if (!b.i.length) continue;
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(b.p, 3));
      geo.setAttribute("normal", new T.Float32BufferAttribute(b.n, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(b.u, 2));
      geo.setIndex(b.i);
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      const mat = materials(key);
      const mesh = new T.Mesh(geo, mat);
      mesh.name = `${name}_${key}`;
      mesh.castShadow = !mat.transparent;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

// ---------------------------------------------------------------- texture painting
const TEX_CACHE = new Map();
// full-size texture painting, one job per task (v51.3)
const PAINT_Q = [];
function queuePaint(job) {
  PAINT_Q.push(job);
  if (PAINT_Q.length === 1) setTimeout(runPaint, 120);
}
function runPaint() {
  const job = PAINT_Q.shift();
  try { job && job(); } catch (e) { console.warn("landmark texture skipped:", e); }
  if (PAINT_Q.length) setTimeout(runPaint, 16);
}
function canvas(w, h = w) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

// paint(px,py,u,v) => [r,g,b,height(0..1)]
function paintPixels(size, fn) {
  const c = canvas(size), ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size), d = img.data;
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = fn(x, y, x / size, y / size);
    const k = (y * size + x) * 4;
    d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = 255;
    H[y * size + x] = o[3] ?? 0.5;
  }
  ctx.putImageData(img, 0, 0);
  return { c, H };
}
function normalFromHeight(H, size, strength = 2) {
  const c = canvas(size), ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size), d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const l = H[y * size + ((x - 1 + size) % size)], r = H[y * size + ((x + 1) % size)];
    const u = H[((y - 1 + size) % size) * size + x], dn = H[((y + 1) % size) * size + x];
    let nx = (l - r) * strength, ny = (dn - u) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    const k = (y * size + x) * 4;
    d[k] = (nx / len * 0.5 + 0.5) * 255; d[k + 1] = (ny / len * 0.5 + 0.5) * 255; d[k + 2] = (nz / len * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
const clamp = (v, a = 0, b = 255) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// Block layout helper: running-bond courses, returns {edge distance (m), block id}
function blockField(u, v, tile, courseH, minL, maxL, seed) {
  const y = v * tile, row = Math.floor(y / courseH);
  const r = rng(seed + row * 7919);
  let x = u * tile + r() * maxL; // row offset
  // walk blocks along the row (tile-periodic: lengths are scaled to fit exactly)
  const lens = []; let tot = 0;
  while (tot < tile) { const l = minL + r() * (maxL - minL); lens.push(l); tot += l; }
  const sc = tile / tot;
  x = ((x % tile) + tile) % tile;
  let acc = 0, id = 0;
  for (; id < lens.length; id++) { const l = lens[id] * sc; if (x < acc + l) break; acc += l; }
  const l = lens[Math.min(id, lens.length - 1)] * sc;
  const dx = Math.min(x - acc, acc + l - x), dy = Math.min(y - row * courseH, (row + 1) * courseH - y);
  return { e: Math.min(dx, dy), dx, dy, id: row * 131 + id, row, local: (x - acc) / l };
}

const PAINTERS = {
  basalt(size) { // Deccan trap ashlar: dark grey-brown dressed blocks, lime pointing, lichen and soot streaks
    const nz = makeNoise(11), tile = 4;
    return paintPixels(size, (x, y, u, v) => {
      const b = blockField(u, v, tile, 0.48, 0.55, 1.25, 3);
      const r = rng(b.id * 97 + 5)(); const n = nz(u, v, 8, 5), fine = nz(u, v, 64, 3);
      const mortar = 1 - smooth(0.012, 0.03, b.e);
      const tone = 62 + r * 26 + (n - 0.5) * 40 + (fine - 0.5) * 26;
      const streak = Math.max(0, nz(u * 0.3, v * 3, 4, 3) - 0.55) * 90 * (1 - v * 0.3);
      const lichen = Math.max(0, nz(u + 0.3, v, 6, 4) - 0.62) * 3;
      let R = tone * 1.02 - streak + lichen * 30, Gc = tone * 0.98 - streak + lichen * 34, B = tone * 0.93 - streak;
      const chip = smooth(0.03, 0.08, b.e) * (fine > 0.7 ? -0.15 : 0);
      R = mix(R, 150, mortar * 0.8); Gc = mix(Gc, 142, mortar * 0.8); B = mix(B, 128, mortar * 0.8);
      const h = (1 - mortar) * (0.65 + 0.35 * smooth(0, 0.06, b.e)) + (fine - 0.5) * 0.12 + chip;
      return [clamp(R), clamp(Gc), clamp(B), h];
    });
  },
  basaltDark(size) { // rough rubble core for wall tops and bastion caps
    const nz = makeNoise(17);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 6, 6), f = nz(u, v, 48, 3);
      const t = 48 + n * 40 + f * 18;
      return [clamp(t * 1.03), clamp(t), clamp(t * 0.92), n * 0.7 + f * 0.3];
    });
  },
  brick(size) { // thin Peshwa-era bricks in lime mortar, weathered to a dusty brown, with traces of lime plaster
    const nz = makeNoise(23), tile = 2;
    return paintPixels(size, (x, y, u, v) => {
      const b = blockField(u, v, tile, 0.085, 0.2, 0.3, 9);
      const r = rng(b.id * 31 + 1)(); const n = nz(u, v, 6, 5), f = nz(u, v, 96, 2);
      const mortar = 1 - smooth(0.006, 0.014, b.e);
      let R = 122 + r * 34 + (n - 0.5) * 40, Gc = 74 + r * 16 + (n - 0.5) * 24, B = 58 + r * 10;
      if (r > 0.88) { R *= 0.72; Gc *= 0.72; B *= 0.78; } // over-fired bricks
      if (r < 0.1) { R = mix(R, 150, 0.5); Gc = mix(Gc, 120, 0.5); B = mix(B, 96, 0.5); } // pale under-fired
      const grime = smooth(0.45, 0.8, nz(u * 0.5, v * 1.5, 3, 4)) * 0.35;
      R = mix(R, 92, grime); Gc = mix(Gc, 80, grime); B = mix(B, 70, grime);
      const plaster = smooth(0.72, 0.76, nz(u + 0.5, v + 0.2, 8, 4)) * 0.85;
      R = mix(R, 178, mortar * 0.8); Gc = mix(Gc, 168, mortar * 0.8); B = mix(B, 150, mortar * 0.8);
      const pl = 176 + (f - 0.5) * 30;
      R = mix(R, pl, plaster); Gc = mix(Gc, pl * 0.95, plaster); B = mix(B, pl * 0.86, plaster);
      const h = plaster > 0.5 ? 0.85 + f * 0.1 : (1 - mortar) * 0.7 + f * 0.1;
      return [clamp(R + (f - 0.5) * 16), clamp(Gc + (f - 0.5) * 10), clamp(B), h];
    });
  },
  paleStone(size) { // dressed trap with lighter limewash, used on the Dilli Darwaza facade
    const nz = makeNoise(29), tile = 3;
    return paintPixels(size, (x, y, u, v) => {
      const b = blockField(u, v, tile, 0.38, 0.45, 0.9, 13);
      const r = rng(b.id * 17)(); const n = nz(u, v, 6, 5), f = nz(u, v, 64, 3);
      const mortar = 1 - smooth(0.008, 0.02, b.e);
      const t = 118 + r * 24 + (n - 0.5) * 36 + (f - 0.5) * 18;
      const dirt = Math.max(0, nz(u * 0.5, v * 2.5, 4, 3) - 0.5) * 70;
      return [clamp(mix(t * 1.04 - dirt, 170, mortar * 0.7)), clamp(mix(t - dirt, 162, mortar * 0.7)), clamp(mix(t * 0.9 - dirt, 145, mortar * 0.7)), (1 - mortar) * 0.8 + f * 0.15];
    });
  },
  teak(size) { // weathered teak planks with grain
    const nz = makeNoise(31);
    return paintPixels(size, (x, y, u, v) => {
      const plank = Math.floor(u * 8), pr = rng(plank * 13 + 2)();
      const g = nz(u * 0.5 + pr, v * 0.05, 32, 4);
      const ring = Math.sin((u * 8 + g * 3) * Math.PI * 6 + pr * 10) * 0.5 + 0.5;
      const gap = smooth(0.0, 0.03, Math.abs((u * 8) % 1 - 0.5) * 2 - 0.94) ;
      const t = 70 + pr * 25 + ring * 22 + (nz(u, v, 16, 3) - 0.5) * 30;
      const dark = 1 - gap * 0.7;
      return [clamp(t * 1.25 * dark), clamp(t * 0.82 * dark), clamp(t * 0.52 * dark), 0.6 + ring * 0.15 - gap * 0.5];
    });
  },
  carvedTeak(size) { // teak with carved rosettes and borders (used for nagarkhana pillars, brackets, panels)
    const nz = makeNoise(37);
    return paintPixels(size, (x, y, u, v) => {
      const cu = (u * 4) % 1 - 0.5, cv = (v * 4) % 1 - 0.5;
      const r = Math.hypot(cu, cv), a = Math.atan2(cv, cu);
      const petal = Math.cos(a * 8) * 0.06 + 0.3;
      const ros = smooth(petal + 0.02, petal - 0.02, r) * (0.6 + 0.4 * Math.cos(r * 60));
      const border = smooth(0.44, 0.47, Math.max(Math.abs(cu), Math.abs(cv)));
      const g = nz(u * 0.6, v * 0.05, 32, 4);
      const t = 66 + g * 40;
      const h = 0.4 + ros * 0.45 + border * 0.3;
      const ao = 0.75 + h * 0.35;
      return [clamp(t * 1.25 * ao), clamp(t * 0.8 * ao), clamp(t * 0.5 * ao), h];
    });
  },
  iron(size) {
    const nz = makeNoise(41);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 8, 5), f = nz(u, v, 64, 3);
      const rust = smooth(0.5, 0.75, n);
      const t = 38 + f * 20;
      return [clamp(mix(t, 120, rust)), clamp(mix(t, 62, rust)), clamp(mix(t * 1.05, 34, rust)), n * 0.5 + f * 0.5];
    });
  },
  plaster(size) { // lime plaster / chunam, warm off-white with damp stains
    const nz = makeNoise(43);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 4, 6), f = nz(u, v, 64, 3);
      const stain = Math.max(0, nz(u * 0.4, v * 2, 4, 4) - 0.55) * 120;
      const t = 214 + (n - 0.5) * 26 + (f - 0.5) * 10 - stain;
      return [clamp(t), clamp(t * 0.97), clamp(t * 0.9), 0.5 + f * 0.1];
    });
  },
  roofTile(size) { // half-round country tiles (kaul) in rows
    const nz = makeNoise(47);
    return paintPixels(size, (x, y, u, v) => {
      const col = (u * 10) % 1, row = (v * 6) % 1, ri = Math.floor(v * 6), ci = Math.floor(u * 10);
      const r = rng(ri * 101 + ci)();
      const bulge = Math.sin(col * Math.PI);
      const lap = smooth(0.85, 1.0, row);
      const n = nz(u, v, 8, 4);
      const t = 120 + r * 40 + (n - 0.5) * 40;
      const sh = 0.55 + bulge * 0.45 - lap * 0.35;
      const moss = Math.max(0, n - 0.65) * 2;
      return [clamp(t * 1.05 * sh - moss * 40), clamp(t * 0.55 * sh + moss * 10), clamp(t * 0.38 * sh - moss * 10), bulge * 0.7 + (1 - lap) * 0.3];
    });
  },
  rubble(size) { // random-rubble basalt paving: rounded stones of mixed size in dusty lime mortar (Shaniwar Wada walks)
    const nz = makeNoise(71);
    const cells = 7, pts = [], r = rng(71);
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + 0.15 + r() * 0.7) / cells, (j + 0.15 + r() * 0.7) / cells, r()]);
    return paintPixels(size, (x, y, u, v) => {
      // nearest and second-nearest stone centre (tile-periodic)
      let d1 = 9, d2 = 9, id = 0;
      for (let k = 0; k < pts.length; k++) {
        let dx = Math.abs(u - pts[k][0]); dx = Math.min(dx, 1 - dx);
        let dy = Math.abs(v - pts[k][1]); dy = Math.min(dy, 1 - dy);
        const d = Math.hypot(dx, dy) * (0.85 + pts[k][2] * 0.3);
        if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
      }
      const edge = (d2 - d1) * cells; // 0 on the joint
      const mortar = 1 - smooth(0.06, 0.16, edge + (nz(u, v, 32, 2) - 0.5) * 0.05);
      const tr = pts[id][2], n = nz(u, v, 12, 4), f = nz(u, v, 96, 2);
      const tone = 70 + tr * 46 + (n - 0.5) * 30 + (f - 0.5) * 22;
      const warm = tr > 0.7 ? 14 : 0;
      let R = tone * 1.04 + warm, G = tone * 0.98 + warm * 0.5, B = tone * 0.9;
      R = mix(R, 146, mortar * 0.85); G = mix(G, 136, mortar * 0.85); B = mix(B, 118, mortar * 0.85);
      const dome = smooth(0.0, 0.5, edge);
      return [clamp(R), clamp(G), clamp(B), (1 - mortar) * (0.45 + 0.55 * dome) + (f - 0.5) * 0.1];
    });
  },
  shrub(size) { // clipped garden shrub (duranta / golden dewdrop): small yellow-green leaves, darker hollows
    const nz = makeNoise(83);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 10, 4), f = nz(u, v, 90, 2), g = nz(u + 0.37, v, 48, 2);
      const leaf = smooth(0.45, 0.7, g) * 0.6 + f * 0.4;
      const hollow = smooth(0.62, 0.35, n);
      const R = mix(120, 180, leaf) * (1 - hollow * 0.55), G = mix(140, 190, leaf) * (1 - hollow * 0.45), B = mix(30, 60, leaf) * (1 - hollow * 0.5);
      return [clamp(R), clamp(G), clamp(B), leaf * 0.7 + (1 - hollow) * 0.3];
    });
  },
  gravel(size) { // murum (laterite gravel) paths
    const nz = makeNoise(53);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 6, 4), f = nz(u, v, 128, 2), g = nz(u + 0.3, v, 48, 2);
      const pebble = smooth(0.62, 0.7, g);
      const t = 150 + (n - 0.5) * 40 + (f - 0.5) * 40;
      return [clamp(t * 1.0 + pebble * 20), clamp(t * 0.76 + pebble * 10), clamp(t * 0.56), 0.4 + pebble * 0.5 + f * 0.1];
    });
  },
  lawn(size) {
    const nz = makeNoise(59);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 6, 5), f = nz(u, v, 128, 2);
      const dry = smooth(0.55, 0.8, nz(u + 0.7, v, 3, 4));
      const R = mix(58, 120, dry) + (f - 0.5) * 30, Gc = mix(110, 122, dry) + (n - 0.5) * 40 + (f - 0.5) * 30, B = mix(42, 62, dry);
      return [clamp(R), clamp(Gc), clamp(B), f];
    });
  },
  marble(size) { // white Makrana-style marble with soft grey veins
    const nz = makeNoise(61);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 3, 6);
      const vein = Math.pow(1 - Math.abs(Math.sin((u * 3 + v * 1.5 + n * 2.2) * Math.PI * 2)), 18);
      const f = nz(u, v, 64, 2);
      const t = 236 + (f - 0.5) * 10 - vein * 60;
      return [clamp(t), clamp(t * 0.99), clamp(t * 0.97 + vein * 6), 0.5 - vein * 0.2];
    });
  },
  marbleTiles(size) { // floor: 0.6 m marble squares with a black-stone border grid
    const nz = makeNoise(67);
    return paintPixels(size, (x, y, u, v) => {
      const gu = (u * 4) % 1, gv = (v * 4) % 1;
      const e = Math.min(gu, 1 - gu, gv, 1 - gv);
      const n = nz(u, v, 3, 5); const vein = Math.pow(1 - Math.abs(Math.sin((u * 5 + n * 3) * Math.PI * 2)), 20);
      const line = 1 - smooth(0.012, 0.02, e);
      const alt = (Math.floor(u * 4) + Math.floor(v * 4)) % 2;
      const t = (alt ? 232 : 220) - vein * 40;
      return [clamp(mix(t, 40, line)), clamp(mix(t * 0.98, 36, line)), clamp(mix(t * 0.95, 34, line)), 0.6 - line * 0.3];
    });
  },
  templeStone(size) { // painted temple masonry: cream base with fine carved horizontal mouldings
    const nz = makeNoise(71);
    return paintPixels(size, (x, y, u, v) => {
      const band = (v * 8) % 1; const n = nz(u, v, 6, 4), f = nz(u, v, 96, 2);
      const groove = smooth(0.9, 0.96, band) - smooth(0.96, 1.0, band);
      const dent = Math.cos((u * 32) * Math.PI * 2) * 0.5 + 0.5;
      const patt = band > 0.15 && band < 0.32 ? dent * 0.4 : 0;
      const t = 232 + (n - 0.5) * 16 + (f - 0.5) * 8 - groove * 50 - patt * 25;
      return [clamp(t), clamp(t * 0.95), clamp(t * 0.84), 0.6 - groove * 0.4 + patt * 0.25 + f * 0.05];
    });
  },
  gold(size) { // hammered gold leaf / gilt sheet with chased floral relief
    const nz = makeNoise(73);
    return paintPixels(size, (x, y, u, v) => {
      const cu = (u * 6) % 1 - 0.5, cv = (v * 6) % 1 - 0.5; const r = Math.hypot(cu, cv), a = Math.atan2(cv, cu);
      const fl = smooth(0.32, 0.28, r + Math.cos(a * 6) * 0.06) * (0.5 + 0.5 * Math.cos(r * 50));
      const ham = nz(u, v, 64, 2);
      const t = 1 + (ham - 0.5) * 0.18 - fl * 0.1;
      return [clamp(232 * t), clamp(176 * t), clamp(68 * t), 0.4 + fl * 0.5 + ham * 0.1];
    });
  },
  silver(size) { // repousse silver sheet (temple doors, makhar): bright, softly hammered, low floral relief
    const nz = makeNoise(79);
    return paintPixels(size, (x, y, u, v) => {
      const cu = (u * 4) % 1 - 0.5, cv = (v * 4) % 1 - 0.5; const r = Math.hypot(cu, cv), a = Math.atan2(cv, cu);
      const fl = smooth(0.34, 0.28, r + Math.cos(a * 8) * 0.05) * (0.6 + 0.4 * Math.cos(r * 70));
      const vine = smooth(0.03, 0.0, Math.abs(Math.sin((u * 4 + Math.sin(v * 8 * Math.PI) * 0.08) * Math.PI)) - 0.04) * 0.5;
      const ham = nz(u, v, 64, 2);
      const t = 214 + (ham - 0.5) * 18 + fl * 14 - vine * 20;
      return [clamp(t), clamp(t * 1.0), clamp(t * 1.03), 0.4 + fl * 0.35 + vine * 0.3 + ham * 0.05];
    });
  },
  vermilion(size) { // shendur / kumkum red-orange painted surfaces
    const nz = makeNoise(83);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 8, 4);
      return [clamp(196 + (n - 0.5) * 30), clamp(62 + (n - 0.5) * 20), clamp(28), n];
    });
  },
  maroon(size) {
    const nz = makeNoise(89);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 8, 4), f = nz(u, v, 64, 2);
      const vel = 0.85 + f * 0.15;
      return [clamp((120 + (n - 0.5) * 20) * vel), clamp(22 * vel), clamp(34 * vel), f];
    });
  },
  saffron(size) {
    const nz = makeNoise(97);
    return paintPixels(size, (x, y, u, v) => {
      const n = nz(u, v, 8, 4), w = Math.sin(u * 60) * 0.5 + 0.5;
      return [clamp(240 + (n - 0.5) * 20), clamp(120 + (n - 0.5) * 30 + w * 10), clamp(20), w];
    });
  },
};

export function createMaterials(T, { quality = 1 } = {}) {
  const size = quality >= 1 ? 512 : 256;
  const made = new Map();
  const nightMats = [];
  const tex = (name, tile, normalStrength) => {
    const k = name + size;
    let t = TEX_CACHE.get(k);
    if (!t) {
      // v51.3: paint a 16 px preview now (right average colours) and the full-size texture later in its own task,
      // one texture per task, so building a landmark no longer freezes the page for every texture at once.
      const lo = PAINTERS[name](16);
      const c = canvas(size), nc = canvas(size);
      const cx = c.getContext("2d"); cx.imageSmoothingEnabled = true; cx.drawImage(lo.c, 0, 0, size, size);
      const nx = nc.getContext("2d"); nx.fillStyle = "rgb(128,128,255)"; nx.fillRect(0, 0, size, size);
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 8;
      const nmap = new T.CanvasTexture(nc); nmap.wrapS = nmap.wrapT = T.RepeatWrapping; nmap.anisotropy = 8;
      t = { map, nmap, users: [] };
      TEX_CACHE.set(k, t);
      const tt = t;
      queuePaint(() => {
        const { c: full, H } = PAINTERS[name](size);
        cx.drawImage(full, 0, 0);
        nx.drawImage(normalFromHeight(H, size, normalStrength), 0, 0);
        for (const u of tt.users) u.needsUpdate = true;
      });
    }
    const map = t.map.clone(), nmap = t.nmap.clone();
    map.repeat.set(1 / tile, 1 / tile); nmap.repeat.set(1 / tile, 1 / tile);
    map.needsUpdate = nmap.needsUpdate = true;
    t.users.push(map, nmap);
    return { map, nmap };
  };
  const std = (o) => new T.MeshStandardMaterial(o);
  const defs = {
    basalt: () => { const t = tex("basalt", 4, 5); return std({ map: t.map, normalMap: t.nmap, roughness: 0.92, metalness: 0 }); },
    basaltRough: () => { const t = tex("basaltDark", 3, 4); return std({ map: t.map, normalMap: t.nmap, roughness: 0.97, metalness: 0 }); },
    brick: () => { const t = tex("brick", 2, 4); return std({ map: t.map, normalMap: t.nmap, roughness: 0.9, metalness: 0 }); },
    paleStone: () => { const t = tex("paleStone", 3, 4); return std({ map: t.map, normalMap: t.nmap, roughness: 0.88, metalness: 0 }); },
    teak: () => { const t = tex("teak", 2, 3); return std({ map: t.map, normalMap: t.nmap, roughness: 0.75, metalness: 0 }); },
    carvedTeak: () => { const t = tex("carvedTeak", 1, 6); return std({ map: t.map, normalMap: t.nmap, roughness: 0.7, metalness: 0 }); },
    iron: () => { const t = tex("iron", 1, 3); return std({ map: t.map, normalMap: t.nmap, roughness: 0.55, metalness: 0.75 }); },
    spike: () => std({ color: 0x9aa0a6, roughness: 0.3, metalness: 1.0 }),
    plaster: () => { const t = tex("plaster", 4, 2); return std({ map: t.map, normalMap: t.nmap, roughness: 0.95, metalness: 0 }); },
    roof: () => { const t = tex("roofTile", 2, 5); return std({ map: t.map, normalMap: t.nmap, roughness: 0.85, metalness: 0 }); },
    gravel: () => { const t = tex("gravel", 4, 3); return std({ map: t.map, normalMap: t.nmap, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); },
    rubble: () => { const t = tex("rubble", 1.6, 5); return std({ map: t.map, normalMap: t.nmap, roughness: 0.96, metalness: 0 }); },
    shrub: () => std({ color: 0x9aa23c, roughness: 0.9, metalness: 0 }),
    lawn: () => { const t = tex("lawn", 4, 2); return std({ map: t.map, normalMap: t.nmap, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); },
    marble: () => { const t = tex("marble", 2, 1); return std({ map: t.map, normalMap: t.nmap, roughness: 0.32, metalness: 0 }); },
    marbleFloor: () => { const t = tex("marbleTiles", 2.4, 1.5); return std({ map: t.map, normalMap: t.nmap, roughness: 0.25, metalness: 0 }); },
    templeStone: () => { const t = tex("templeStone", 2, 3); return std({ map: t.map, normalMap: t.nmap, roughness: 0.8, metalness: 0 }); },
    gold: () => { const t = tex("gold", 1, 3); return std({ map: t.map, normalMap: t.nmap, roughness: 0.3, metalness: 0.85, emissive: 0x4a3000, emissiveIntensity: 0.35 }); },
    goldSmooth: () => std({ color: 0xebb34c, roughness: 0.25, metalness: 0.85, emissive: 0x4a3000, emissiveIntensity: 0.35 }),
    silver: () => { const t = tex("silver", 1.2, 2.5); return std({ map: t.map, normalMap: t.nmap, roughness: 0.34, metalness: 0.55, emissive: 0x2a2a2e, emissiveIntensity: 0.35 }); },
    vermilion: () => { const t = tex("vermilion", 1, 1); return std({ map: t.map, roughness: 0.6, metalness: 0 }); },
    maroon: () => { const t = tex("maroon", 1, 1); return std({ map: t.map, roughness: 0.9, metalness: 0, side: T.DoubleSide }); },
    saffron: () => { const t = tex("saffron", 1, 1); return std({ map: t.map, roughness: 0.85, metalness: 0, side: T.DoubleSide }); },
    dark: () => std({ color: 0x0b0a09, roughness: 1, metalness: 0 }),
    water: () => std({ color: 0x3e7f95, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.82 }),
    jet: () => std({ color: 0xdff4ff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.55, emissive: 0x6fa8c8, emissiveIntensity: 0.15 }),
    marigold: () => std({ color: 0xff9a12, roughness: 0.8, metalness: 0, emissive: 0x401800, emissiveIntensity: 0.2 }),
    marigoldY: () => std({ color: 0xffd21a, roughness: 0.8, metalness: 0, emissive: 0x403000, emissiveIntensity: 0.2 }),
    leaf: () => std({ color: 0x2f6b25, roughness: 0.8, metalness: 0, side: T.DoubleSide }),
    lamp: () => { const m = std({ color: 0xfff1c8, emissive: 0xffc46a, emissiveIntensity: 0.3, roughness: 0.4 }); nightMats.push({ m, day: 0.3, night: 3.2 }); return m; },
    bulb: () => { const m = std({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 0.15, roughness: 0.4 }); nightMats.push({ m, day: 0.15, night: 4.5 }); return m; },
    window: () => { const m = std({ color: 0x1a1410, emissive: 0xff9c40, emissiveIntensity: 0.0, roughness: 0.6 }); nightMats.push({ m, day: 0.0, night: 1.6 }); return m; },
    glass: () => std({ color: 0xbfd8e6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }),
    black: () => std({ color: 0x141414, roughness: 0.5, metalness: 0.2 }),
    skin: () => std({ color: 0xd8a070, roughness: 0.6 }),
    cloth: () => std({ color: 0xf4efe4, roughness: 0.9, side: T.DoubleSide }),
    redCloth: () => std({ color: 0xb3121e, roughness: 0.85, side: T.DoubleSide }),
    greenPaint: () => std({ color: 0x1f5e3a, roughness: 0.7 }),
    bronze: () => std({ color: 0x9a7038, roughness: 0.4, metalness: 0.6, emissive: 0x1a1006, emissiveIntensity: 0.4 }),
  };
  function get(key) {
    let m = made.get(key);
    if (!m) {
      const f = defs[key] || (() => std({ color: 0xff00ff }));
      m = f(); m.name = "HD_" + key; made.set(key, m);
    }
    return m;
  }
  function setNight(night) {
    for (const nm of nightMats) nm.m.emissiveIntensity = nm.day + (nm.night - nm.day) * night;
  }
  // custom one-off material registration (e.g. signboards painted with text)
  function register(key, mat) { mat.name = "HD_" + key; made.set(key, mat); return mat; }
  function nightOf(mat, day, night) { nightMats.push({ m: mat, day, night }); return mat; }
  return { get, setNight, register, nightOf, canvas, T };
}

// ---------------------------------------------------------------- shared helpers for both landmarks
export function catenary(a, b, sag, n = 16) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  return pts;
}
export const lowGeo = {
  sphere: (r, w = 8, h = 6) => {
    const prof = []; for (let k = 0; k <= h; k++) { const a = -Math.PI / 2 + (k / h) * Math.PI; prof.push([Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r]); }
    return Geo.lathe(prof, w);
  },
};

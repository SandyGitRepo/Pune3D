// Extra detail for hero trees baked from TreeGen Studio meshes:
//  - a curtain of hanging aerial roots dropped from the limbs (a few reach the ground as props)
//  - root strands wrapped around the trunk (the fused, twisted banyan trunk)
//  - a lime-wash white band painted on the lower trunk (vertex colour > 1, stored with colScale)
// Everything is appended to the bark mesh of each LOD, so it shares the bark texture and wind.

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Sweep a polyline with a small tube. pts: [[x,y,z],...], rad(t) radius along it.
function tube(out, pts, rad, sides, vLen, colour) {
  const base = out.pos.length / 3;
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // frame: any vector not parallel to t
    let ux = Math.abs(ty) < 0.9 ? 0 : 1, uy = Math.abs(ty) < 0.9 ? 1 : 0, uz = 0;
    // n = normalize(u x t), bn = t x n
    let nx = uy * tz - uz * ty, ny = uz * tx - ux * tz, nz = ux * ty - uy * tx;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    if (i) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
    const r = rad(i / (pts.length - 1));
    for (let k = 0; k <= sides; k++) {
      const ang = (k / sides) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const dx = nx * c + bx * s, dy = ny * c + by * s, dz = nz * c + bz * s;
      out.pos.push(p[0] + dx * r, p[1] + dy * r, p[2] + dz * r);
      out.nrm.push(dx, dy, dz);
      out.uv.push(k / sides * 0.5, acc / vLen);
      out.col.push(...colour);
    }
  }
  const ring = sides + 1;
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < sides; k++) {
      const a = base + i * ring + k, b = a + 1, c = a + ring, d = c + 1;
      out.idx.push(a, c, b, b, c, d);
    }
}

function trunkProfile(pos) {
  // median radial distance of bark vertices near the axis, per 0.5 m band up to 8 m
  const bands = Array.from({ length: 16 }, () => []);
  for (let i = 0; i < pos.length; i += 3) {
    const y = pos[i + 1], r = Math.hypot(pos[i], pos[i + 2]);
    if (y >= 0 && y < 8 && r < 3) bands[Math.floor(y / 0.5)].push(r);
  }
  const med = bands.map((b) => (b.length ? b.sort((p, q) => p - q)[Math.floor(b.length * 0.5)] : 0.6));
  return (y) => med[Math.max(0, Math.min(15, Math.floor(y / 0.5)))];
}

function addToMesh(THREE, mesh, opts, seed, detail) {
  const g = mesh.geometry;
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array;
  const n = g.attributes.position.count;
  const C = g.attributes.color ? g.attributes.color.array : new Float32Array(n * 3).fill(1);
  const out = { pos: Array.from(P), nrm: Array.from(N), uv: Array.from(U), col: Array.from(C), idx: Array.from(g.index.array) };
  const R = rng(seed * 7919 + detail);
  const trunkR = trunkProfile(P);
  const rootCol = [0.78, 0.72, 0.64];

  // anchors on the limbs
  const anchors = [];
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], r = Math.hypot(x, z);
    if (y > 3.5 && y < 13 && r > 1.2 && r < 8.5 && N[i * 3 + 1] < 0.2) anchors.push([x, y, z, r]);
  }
  const curtain = Math.round(opts.curtain * (detail ? 0.35 : 1));
  const sides = detail ? 3 : 3, segs = detail ? 4 : 7;
  for (let s = 0; s < curtain && anchors.length; s++) {
    const a = anchors[Math.floor(R() * anchors.length)];
    const prop = a[3] < 3.5 && R() < 0.06;
    const len = prop ? a[1] : Math.min(a[1] - 0.6, 0.8 + R() ** 1.4 * 7.5);
    const thick = prop ? 0.04 + R() * 0.06 : 0.008 + R() * 0.016;
    const count = prop ? 1 : 1 + Math.floor(R() * 3);
    for (let c = 0; c < count; c++) {
      const ox = (R() - 0.5) * 0.35, oz = (R() - 0.5) * 0.35;
      const l = len * (0.6 + 0.4 * R());
      const pts = [];
      const wx = (R() - 0.5) * 0.25, wz = (R() - 0.5) * 0.25;
      for (let k = 0; k <= segs; k++) {
        const t = k / segs;
        pts.push([a[0] + ox + wx * Math.sin(t * 5 + c), a[1] - (prop ? a[1] * t : l * t), a[2] + oz + wz * Math.cos(t * 4 + c)]);
      }
      tube(out, pts, (t) => thick * (1 - 0.55 * t * (prop ? 0.2 : 1)), prop ? 4 : sides, 3, rootCol);
    }
  }

  // strands wrapped round the trunk
  const wraps = detail ? Math.round(opts.wraps * 0.5) : opts.wraps;
  for (let w = 0; w < wraps; w++) {
    const a0 = R() * Math.PI * 2, turns = (R() - 0.5) * 1.2, top = 3.5 + R() * 4.5;
    const th = 0.05 + R() * 0.1;
    const pts = [];
    const m = detail ? 8 : 16;
    for (let k = 0; k <= m; k++) {
      const t = k / m, y = -0.1 + t * top;
      const ang = a0 + turns * Math.PI * 2 * t;
      const flare = (1 - t) ** 3 * (0.5 + R() * 0.2);
      const rr = trunkR(Math.max(0, y)) + th * 0.45 + flare;
      pts.push([Math.cos(ang) * rr, y, Math.sin(ang) * rr]);
    }
    tube(out, pts, (t) => th * (1 - 0.6 * t), 4, 2, rootCol);
  }

  // lime-wash paint on the lower trunk (white x texture; colours above 1 are stored with colScale)
  const paint = opts.paint || 0;
  if (paint) {
    const W = [3.1, 3.05, 2.9];
    for (let i = 0; i < out.pos.length / 3; i++) {
      const x = out.pos[i * 3], y = out.pos[i * 3 + 1], z = out.pos[i * 3 + 2];
      const r = Math.hypot(x, z), ang = Math.atan2(z, x);
      const edge = paint + 0.12 * Math.sin(ang * 5) + 0.07 * Math.sin(ang * 13 + 1);
      if (y < edge && r < trunkR(Math.max(0, y)) + 0.3) {
        const f = Math.min(1, (edge - y) / 0.12);
        for (let k = 0; k < 3; k++) out.col[i * 3 + k] = out.col[i * 3 + k] * (1 - f) + W[k] * f * (0.9 + 0.1 * out.col[i * 3 + k]);
      }
    }
  }

  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  ng.setAttribute('normal', new THREE.Float32BufferAttribute(out.nrm, 3));
  ng.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  ng.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  const big = out.pos.length / 3 >= 65536;
  ng.setIndex(new (big ? THREE.Uint32BufferAttribute : THREE.Uint16BufferAttribute)(out.idx, 1));
  mesh.geometry = ng;
  mesh.userData.colScale = paint ? 4 : 1;
}

export function addHeroDetail(THREE, chain, opts, seed) {
  for (const [idx, detail] of [[0, 0], [2, 1]]) {
    chain.children[idx].traverse((m) => {
      if (m.isMesh && m.name !== 'leaf') addToMesh(THREE, m, opts, seed, detail);
    });
  }
}

// Procedural canvas textures for Pune 3D featured characters, crowd fabrics,
// animal coats, and soft AO contact shadow blobs.

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")];
}

let _cache = null;
export function getCrowdTextures(THREE) {
  if (_cache) return _cache;
  const r = rng(4242);

  // 1. Soft AO contact shadow blob (shared under every person, bike & animal!)
  const [aoc, actx] = makeCanvas(128, 128);
  const ag = actx.createRadialGradient(64, 64, 6, 64, 64, 58);
  ag.addColorStop(0.0, "rgba(10,8,6,0.72)");
  ag.addColorStop(0.45, "rgba(10,8,6,0.34)");
  ag.addColorStop(1.0, "rgba(10,8,6,0)");
  actx.fillStyle = ag; actx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(aoc);

  // 2. Explorer Girl: bright yellow floral t-shirt
  const [fyc, fyctx] = makeCanvas(128, 128);
  fyctx.fillStyle = "#f7d12e"; fyctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 24; i++) {
    const cx = r() * 128, cy = r() * 128;
    fyctx.fillStyle = ["#e85d75", "#ff8a3d", "#2ea37b", "#5c6bc0", "#ffffff"][i % 5];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      fyctx.beginPath(); fyctx.arc(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 3.4, 0, Math.PI * 2); fyctx.fill();
    }
    fyctx.fillStyle = "#fff1a8"; fyctx.beginPath(); fyctx.arc(cx, cy, 2.5, 0, Math.PI * 2); fyctx.fill();
  }
  const floralYellowTex = new THREE.CanvasTexture(fyc); floralYellowTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Explorer Girl: colorful floral bucket hat
  const [bhc, bhctx] = makeCanvas(128, 64);
  bhctx.fillStyle = "#2b4570"; bhctx.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 28; i++) {
    bhctx.fillStyle = ["#ff6b81", "#ffd166", "#06d6a0", "#a29bfe", "#ff9f43"][i % 5];
    bhctx.beginPath(); bhctx.arc(r() * 128, r() * 64, 3 + r() * 4, 0, Math.PI * 2); bhctx.fill();
  }
  const floralHatTex = new THREE.CanvasTexture(bhc); floralHatTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Explorer Girl: dark navy botanical-print cargo joggers
  const [bnc, bnctx] = makeCanvas(128, 128);
  bnctx.fillStyle = "#16243d"; bnctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    const cx = r() * 128, cy = r() * 128;
    bnctx.fillStyle = ["#2d7a5e", "#46a67e", "#76c893", "#e9c46a"][i % 4];
    bnctx.save(); bnctx.translate(cx, cy); bnctx.rotate(r() * Math.PI);
    bnctx.beginPath(); bnctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2); bnctx.fill();
    bnctx.restore();
  }
  const botanicalNavyTex = new THREE.CanvasTexture(bnc); botanicalNavyTex.colorSpace = THREE.SRGBColorSpace;

  // 5. Traditional Couple Woman: golden-brown embroidered salwar kameez
  const [skc, skctx] = makeCanvas(128, 128);
  skctx.fillStyle = "#9e6b2d"; skctx.fillRect(0, 0, 128, 128);
  skctx.strokeStyle = "rgba(245,212,118,0.65)"; skctx.lineWidth = 2;
  for (let y = 12; y < 128; y += 22) {
    for (let x = 12; x < 128; x += 22) {
      skctx.beginPath(); skctx.moveTo(x, y - 6); skctx.lineTo(x + 5, y); skctx.lineTo(x, y + 6); skctx.lineTo(x - 5, y); skctx.closePath(); skctx.stroke();
    }
  }
  // Ornate border band along bottom hem
  skctx.fillStyle = "#d9a441"; skctx.fillRect(0, 108, 128, 14);
  skctx.fillStyle = "#6e3b16"; skctx.fillRect(0, 112, 128, 4);
  const embroideredSalwarTex = new THREE.CanvasTexture(skc); embroideredSalwarTex.colorSpace = THREE.SRGBColorSpace;

  // 6. Traditional Couple Man: dark patterned button-down shirt
  const [msc, msctx] = makeCanvas(128, 128);
  msctx.fillStyle = "#24303e"; msctx.fillRect(0, 0, 128, 128);
  msctx.fillStyle = "rgba(186,204,224,0.28)";
  for (let y = 8; y < 128; y += 16) {
    for (let x = 8; x < 128; x += 16) {
      msctx.beginPath(); msctx.arc(x + ((y / 16) % 2) * 8, y, 2.5, 0, Math.PI * 2); msctx.fill();
    }
  }
  msctx.fillStyle = "rgba(15,18,22,0.45)"; msctx.fillRect(61, 0, 6, 128); // placket
  const manPatternTex = new THREE.CanvasTexture(msc); manPatternTex.colorSpace = THREE.SRGBColorSpace;

  // 7. Generic woven cotton grain map (subtle matte variation for crowd clothes!)
  const [wvc, wvctx] = makeCanvas(64, 64);
  wvctx.fillStyle = "#ecebe8"; wvctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    wvctx.fillStyle = y % 4 === 0 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.06)";
    wvctx.fillRect(0, y, 64, 1);
  }
  for (let x = 0; x < 64; x += 2) {
    wvctx.fillStyle = x % 4 === 0 ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.05)";
    wvctx.fillRect(x, 0, 1, 64);
  }
  const weaveTex = new THREE.CanvasTexture(wvc);
  weaveTex.wrapS = weaveTex.wrapT = THREE.RepeatWrapping; weaveTex.repeat.set(3, 3);
  weaveTex.colorSpace = THREE.SRGBColorSpace;

  // 8. Spotted dog / cow coat texture
  const [spc, spctx] = makeCanvas(128, 128);
  spctx.fillStyle = "#e8e3d9"; spctx.fillRect(0, 0, 128, 128);
  spctx.fillStyle = "#6e4b2e";
  for (let i = 0; i < 12; i++) {
    spctx.beginPath(); spctx.ellipse(r() * 128, r() * 128, 12 + r() * 18, 9 + r() * 14, r() * Math.PI, 0, Math.PI * 2); spctx.fill();
  }
  const spotCoatTex = new THREE.CanvasTexture(spc); spotCoatTex.colorSpace = THREE.SRGBColorSpace;

  _cache = {
    shadowTex,
    floralYellowTex,
    floralHatTex,
    botanicalNavyTex,
    embroideredSalwarTex,
    manPatternTex,
    weaveTex,
    spotCoatTex,
  };
  return _cache;
}

// 100% procedural textures for vehicles: chunky tyre treads, roughness/dust,
// MH 12 plate, "07" spare cover, AO contact shadow, tyre marks, dust puff, and sky env map.

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let _cache = null;
export function getVehicleTextures(THREE, plateText = "MH 12", spareNum = "07") {
  if (_cache) return _cache;

  // 1. Chunky off-road tyre tread (color + normal + roughness)
  const TW = 128, TH = 256;
  const tc = document.createElement("canvas"); tc.width = TW; tc.height = TH;
  const tctx = tc.getContext("2d");
  const tn = document.createElement("canvas"); tn.width = TW; tn.height = TH;
  const nctx = tn.getContext("2d");
  const tr = document.createElement("canvas"); tr.width = TW; tr.height = TH;
  const rctx = tr.getContext("2d");

  tctx.fillStyle = "#1c1b1a"; tctx.fillRect(0, 0, TW, TH);
  nctx.fillStyle = "rgb(128,128,255)"; nctx.fillRect(0, 0, TW, TH);
  rctx.fillStyle = "rgb(225,225,225)"; rctx.fillRect(0, 0, TW, TH);

  const r = rng(1024);
  const rows = 14;
  for (let i = 0; i < rows; i++) {
    const y = (i / rows) * TH;
    const h = TH / rows - 4;
    // Alternating aggressive off-road lug blocks
    const blocks = [[6, 32], [44, 38], [88, 34]];
    for (let bi = 0; bi < blocks.length; bi++) {
      const [bx, bw] = blocks[bi];
      const oy = (bi % 2) * (TH / rows * 0.45);
      const yy = (y + oy) % TH;
      tctx.fillStyle = "#2b2926";
      tctx.fillRect(bx, yy, bw, h * 0.72);
      // Slight dusty rubber tint in grooves
      tctx.fillStyle = "rgba(130,108,82,0.22)";
      tctx.fillRect(bx - 2, yy + h * 0.72, bw + 4, 4);
      // Raised tread normal bevel
      nctx.fillStyle = "rgb(128,185,235)"; nctx.fillRect(bx, yy, bw, 3);
      nctx.fillStyle = "rgb(128,70,235)";  nctx.fillRect(bx, yy + h * 0.72 - 3, bw, 3);
      rctx.fillStyle = "rgb(198,198,198)"; rctx.fillRect(bx, yy, bw, h * 0.72);
    }
  }
  for (let i = 0; i < 240; i++) {
    tctx.fillStyle = `rgba(145,120,88,${0.05 + r() * 0.1})`;
    tctx.fillRect(r() * TW, r() * TH, 2 + r() * 4, 2 + r() * 4);
  }
  const tyreMap = new THREE.CanvasTexture(tc); tyreMap.wrapS = tyreMap.wrapT = THREE.RepeatWrapping; tyreMap.colorSpace = THREE.SRGBColorSpace;
  const tyreNormal = new THREE.CanvasTexture(tn); tyreNormal.wrapS = tyreNormal.wrapT = THREE.RepeatWrapping;
  const tyreRough = new THREE.CanvasTexture(tr); tyreRough.wrapS = tyreRough.wrapT = THREE.RepeatWrapping;

  // 2. Lower-body subtle paint roughness + dust gradient
  const pc = document.createElement("canvas"); pc.width = 64; pc.height = 128;
  const pctx = pc.getContext("2d");
  const pg = pctx.createLinearGradient(0, 0, 0, 128);
  pg.addColorStop(0.0, "rgb(52,52,52)");   // glossy upper roof/panels
  pg.addColorStop(0.68, "rgb(72,72,72)");
  pg.addColorStop(1.0, "rgb(195,195,195)"); // dusty matte lower skirt
  pctx.fillStyle = pg; pctx.fillRect(0, 0, 64, 128);
  const paintRough = new THREE.CanvasTexture(pc);

  // 3. Fictional licence plate "MH 12"
  const plc = document.createElement("canvas"); plc.width = 256; plc.height = 64;
  const plctx = plc.getContext("2d");
  plctx.fillStyle = "#f2f2ee"; plctx.fillRect(0, 0, 256, 64);
  plctx.fillStyle = "#1d4ed8"; plctx.fillRect(0, 0, 24, 64);
  plctx.strokeStyle = "#1e2024"; plctx.lineWidth = 4; plctx.strokeRect(2, 2, 252, 60);
  plctx.fillStyle = "#17191c"; plctx.font = "bold 36px system-ui, sans-serif"; plctx.textAlign = "center"; plctx.textBaseline = "middle";
  plctx.fillText(plateText, 138, 34);
  const plateTex = new THREE.CanvasTexture(plc); plateTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Spare wheel cover with "07"
  const spc = document.createElement("canvas"); spc.width = 256; spc.height = 256;
  const spctx = spc.getContext("2d");
  spctx.fillStyle = "#1c1f24"; spctx.fillRect(0, 0, 256, 256);
  spctx.strokeStyle = "#f1f3f5"; spctx.lineWidth = 10;
  spctx.beginPath(); spctx.arc(128, 128, 112, 0, Math.PI * 2); spctx.stroke();
  spctx.strokeStyle = "#1e56a0"; spctx.lineWidth = 6;
  spctx.beginPath(); spctx.arc(128, 128, 96, 0, Math.PI * 2); spctx.stroke();
  spctx.fillStyle = "#f4f6f8"; spctx.font = "bold 108px system-ui, sans-serif"; spctx.textAlign = "center"; spctx.textBaseline = "middle";
  spctx.fillText(spareNum, 128, 134);
  const spareTex = new THREE.CanvasTexture(spc); spareTex.colorSpace = THREE.SRGBColorSpace;

  // 5. Soft ambient occlusion contact shadow
  const aoc = document.createElement("canvas"); aoc.width = 128; aoc.height = 128;
  const aoctx = aoc.getContext("2d");
  const ag = aoctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  ag.addColorStop(0, "rgba(10,8,6,0.72)");
  ag.addColorStop(0.55, "rgba(10,8,6,0.36)");
  ag.addColorStop(1, "rgba(10,8,6,0)");
  aoctx.fillStyle = ag; aoctx.fillRect(0, 0, 128, 128);
  const aoTex = new THREE.CanvasTexture(aoc);

  // 6. Faint dusty tyre track mark
  const mkc = document.createElement("canvas"); mkc.width = 64; mkc.height = 64;
  const mkctx = mkc.getContext("2d");
  mkctx.fillStyle = "rgba(85,68,48,0.28)";
  for (let y = 0; y < 64; y += 12) { mkctx.fillRect(6, y, 20, 7); mkctx.fillRect(38, y + 4, 20, 7); }
  const markTex = new THREE.CanvasTexture(mkc); markTex.colorSpace = THREE.SRGBColorSpace;

  // 7. Soft wheel dust puff
  const dc = document.createElement("canvas"); dc.width = 64; dc.height = 64;
  const dctx = dc.getContext("2d");
  const dg = dctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  dg.addColorStop(0, "rgba(218,195,160,0.62)");
  dg.addColorStop(0.5, "rgba(196,170,132,0.28)");
  dg.addColorStop(1, "rgba(180,152,115,0)");
  dctx.fillStyle = dg; dctx.fillRect(0, 0, 64, 64);
  const dustTex = new THREE.CanvasTexture(dc); dustTex.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft headlight pool glow (for night roads)
  const hlc = document.createElement("canvas"); hlc.width = 64; hlc.height = 128;
  const hlctx = hlc.getContext("2d");
  const hg = hlctx.createRadialGradient(32, 114, 4, 32, 66, 66);
  hg.addColorStop(0, "rgba(255,244,210,0.95)");
  hg.addColorStop(0.45, "rgba(255,222,165,0.34)");
  hg.addColorStop(1, "rgba(255,205,135,0)");
  hlctx.fillStyle = hg; hlctx.fillRect(0, 0, 64, 128);
  const headPoolTex = new THREE.CanvasTexture(hlc); headPoolTex.colorSpace = THREE.SRGBColorSpace;

  // 9. Procedural HDRI-style Golden-Hour Equirectangular Sky Environment Map (reflections on paint & glass!)
  const ec = document.createElement("canvas"); ec.width = 256; ec.height = 128;
  const ectx = ec.getContext("2d");
  const eg = ectx.createLinearGradient(0, 0, 0, 128);
  eg.addColorStop(0.0, "#2b528c");  // crisp zenith blue
  eg.addColorStop(0.36, "#6f8fb3"); // mid sky
  eg.addColorStop(0.50, "#f5be7c"); // warm golden-hour horizon
  eg.addColorStop(0.56, "#a67d54"); // sunlit dusty earth bounce
  eg.addColorStop(1.0, "#3b3026");  // warm dark ground bounce
  ectx.fillStyle = eg; ectx.fillRect(0, 0, 256, 128);
  // Soft sunlit golden clouds
  for (let i = 0; i < 18; i++) {
    const cx = r() * 256, cy = 22 + r() * 34, cw = 18 + r() * 32, ch = 4 + r() * 8;
    const cg = ectx.createRadialGradient(cx, cy, 1, cx, cy, cw);
    cg.addColorStop(0, "rgba(255,232,190,0.42)"); cg.addColorStop(1, "rgba(255,220,170,0)");
    ectx.fillStyle = cg; ectx.fillRect(cx - cw, cy - ch, cw * 2, ch * 2);
  }
  // Bright golden sun specular lobe
  const sg = ectx.createRadialGradient(178, 52, 2, 178, 52, 28);
  sg.addColorStop(0, "rgba(255,250,232,1)");
  sg.addColorStop(0.3, "rgba(255,212,135,0.75)");
  sg.addColorStop(1, "rgba(255,190,110,0)");
  ectx.fillStyle = sg; ectx.fillRect(140, 20, 76, 68);
  const envMap = new THREE.CanvasTexture(ec);
  envMap.colorSpace = THREE.SRGBColorSpace;
  envMap.mapping = 303; // THREE.EquirectangularReflectionMapping

  // 10. Lower-body warm Pune dust albedo tint (multiply map: white glossy top -> soft warm dusty skirt)
  const dc2 = document.createElement("canvas"); dc2.width = 64; dc2.height = 128;
  const dctx2 = dc2.getContext("2d");
  const dg2 = dctx2.createLinearGradient(0, 0, 0, 128);
  dg2.addColorStop(0.0, "#ffffff");
  dg2.addColorStop(0.62, "#f8f4ee");
  dg2.addColorStop(0.84, "#e2cdb0");
  dg2.addColorStop(1.0, "#c8a982");
  dctx2.fillStyle = dg2; dctx2.fillRect(0, 0, 64, 128);
  const dustCoatMap = new THREE.CanvasTexture(dc2); dustCoatMap.colorSpace = THREE.SRGBColorSpace;

  // Deepen AO contact shadow core slightly for crisp grounded feel
  aoctx.clearRect(0, 0, 128, 128);
  const ag2 = aoctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  ag2.addColorStop(0, "rgba(8,6,4,0.84)");
  ag2.addColorStop(0.45, "rgba(10,8,6,0.46)");
  ag2.addColorStop(0.78, "rgba(10,8,6,0.14)");
  ag2.addColorStop(1, "rgba(10,8,6,0)");
  aoctx.fillStyle = ag2; aoctx.fillRect(0, 0, 128, 128);
  aoTex.needsUpdate = true;

  _cache = { tyreMap, tyreNormal, tyreRough, paintRough, dustCoatMap, envMap, plateTex, spareTex, aoTex, markTex, dustTex, headPoolTex };
  return _cache;
}

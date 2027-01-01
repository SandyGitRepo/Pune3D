// Bake TreeGen Studio (threejs-tree-gen, MIT) trees into compact web assets for Pune 3D.
import { createTree, createTreeLODChain } from 'threejs-tree-gen'
import * as THREE from 'three'
import { addHeroDetail } from './hero.mjs'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const OUT = process.argv[2]
const ONLY = process.argv.slice(3)
const RECIPES = {
  neem:     { species: 'Neem', seed: 11, height: 10.5 },
  peepal:   { species: 'Sacred Fig', seed: 21, height: 12.5 },
  banyan:   { species: 'Indian Banyan', seed: 31, height: 12.5 },
  raintree: { species: 'Flat-crown Albizia', seed: 41, height: 12.0 },
  gulmohar: { species: 'Royal Poinciana', seed: 51, height: 9.5 },
  palm:     { species: 'Coconut Palm', seed: 61, height: 12.0 },
  mango:    { species: 'Mango', seed: 71, height: 11.0 },
  tamarind: { species: 'Tamarind', seed: 81, height: 13.0 },
  palash:   { species: 'Flame of the Forest', seed: 91, height: 8.5 },
  amaltas:  { species: 'Indian Laburnum', seed: 101, height: 9.0 },
  // No Polyalthia longifolia in the catalogue: a narrow, drooping lance-leaf stand-in
  // Hero: the old banyan on Shivaji Road outside Shaniwar Wada's east wall (from Sandeep's Street View photo).
  // Thick fused trunk wrapped in roots, curtain of hanging aerial roots, white-painted base.
  wadabanyan: { species: 'Sacred Fig', seed: 37, height: 18.5, radius: 1.35, flare: 1.2, trunkNoise: 0.8, bend: 0.6, surfaceRoots: 0.15, leafSize: 0.17,
    branches: 26, start: 0.36, spread: 1.0, lift: 0.62, density: 1.3, irregularity: 0.7, lean: 0.03, leaf: '#1f4a22', tips: '#6f9a3a', bark: '#8a8070',
    hero: { profile: 'game', curtain: 520, wraps: 26, paint: 1.5 } },
  ashoka:   { species: 'Mango', seed: 111, height: 14.0, widthCap: 3.2, spread: 0.18, lift: 1.2, droop: 1.6, branches: 16, density: 0.8, start: 0.08, leafForm: 'lance', margin: 'wavy', leaf: '#2b5a22', tips: '#3f7a2c' },
}
const meta = {}
function writePNG(tex, file) {
  const img = tex.image; const raw = file + '.rgba'
  fs.writeFileSync(raw, Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength))
  execFileSync('python3', ['-I', new URL('./topng.py', import.meta.url).pathname, raw, String(img.width), String(img.height), file])
  fs.unlinkSync(raw)
}
const prev = ONLY.length && fs.existsSync(`${OUT}/index.json`) ? JSON.parse(fs.readFileSync(`${OUT}/index.json`)).species : {}
Object.assign(meta, prev)
for (const [key, full] of Object.entries(RECIPES)) {
  if (ONLY.length && !ONLY.includes(key)) continue
  const { hero, ...recipe } = full
  const tree = createTree({ resolution: 256, ...recipe })
  const chain = createTreeLODChain(tree, null, { profile: hero?.profile || 'mobile', count: 3, system: 'none' })
  if (hero) addHeroDetail(THREE, chain, hero, recipe.seed)
  const dir = `${OUT}/${key}`; fs.mkdirSync(dir, { recursive: true })
  const parts = []; const chunks = []; let off = 0
  const push = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad } chunks.push(b); const o = off; off += b.length; return o }
  let mats = null
  for (const [lod, idx] of [['near', 0], ['mid', 2]]) {
    const ms = []; chain.children[idx].traverse(m => { if (m.isMesh) ms.push(m) })
    for (const m of ms) {
      const g = m.geometry, a = g.attributes
      const n = a.position.count
      const nrm = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) nrm[i] = Math.round(Math.max(-1, Math.min(1, a.normal.array[i])) * 127)
      const colScale = m.userData.colScale || 1; const col = new Uint8Array(n * 3); if (a.color) { const c = a.color; for (let i = 0; i < n * 3; i++) col[i] = Math.round(Math.min(1, c.array[i] / colScale) * 255) } else col.fill(Math.round(255 / colScale))
      const ix = n < 65536 ? new Uint16Array(g.index.array) : new Uint32Array(g.index.array)
      const q16 = (arr, comps) => {
        const mn = Array(comps).fill(Infinity), mx = Array(comps).fill(-Infinity)
        for (let i = 0; i < arr.length; i++) { const k = i % comps; mn[k] = Math.min(mn[k], arr[i]); mx[k] = Math.max(mx[k], arr[i]) }
        const sc = mn.map((v, k) => (mx[k] - v) || 1), out = new Uint16Array(arr.length)
        for (let i = 0; i < arr.length; i++) { const k = i % comps; out[i] = Math.round(((arr[i] - mn[k]) / sc[k]) * 65535) }
        return { out, mn, sc }
      }
      const P = q16(a.position.array, 3), U = q16(a.uv.array, 2)
      parts.push({ colScale, lod, name: m.name === 'leaf' ? 'leaf' : 'bark', count: n, index: ix.length, i32: n >= 65536,
        pos: push(P.out), posMin: P.mn, posScale: P.sc, nrm: push(nrm), uv: push(U.out), uvMin: U.mn, uvScale: U.sc, col: push(col), idx: push(ix) })
      if (idx === 0) { mats = mats || {}; mats[m.name === 'leaf' ? 'leaf' : 'bark'] = m.material }
    }
  }
  fs.writeFileSync(`${dir}/mesh.bin`, Buffer.concat(chunks))
  writePNG(mats.bark.map, `${dir}/bark.jpg`)
  if (mats.bark.normalMap) writePNG(mats.bark.normalMap, `${dir}/bark_n.jpg`)
  writePNG(mats.leaf.map, `${dir}/leaf.png`)
  const b = tree.bounds
  meta[key] = { source: recipe.species, recipe, parts, alphaTest: mats.leaf.alphaTest || 0.43,
    leafRough: mats.leaf.roughness, barkRough: mats.bark.roughness, height: +(b.max.y - b.min.y).toFixed(2) }
  const tris = parts.reduce((s, p) => s + (p.lod === 'near' ? p.index / 3 : 0), 0), trisM = parts.reduce((s, p) => s + (p.lod === 'mid' ? p.index / 3 : 0), 0)
  console.log(key.padEnd(9), recipe.species.padEnd(20), 'near', tris, 'mid', trisM, 'bin', (off / 1024).toFixed(0) + 'KB', 'h', meta[key].height)
  tree.dispose?.()
}
fs.writeFileSync(`${OUT}/index.json`, JSON.stringify({ generator: 'TreeGen Studio (threejs-tree-gen v2.33.1, MIT)', profile: 'mobile', species: meta }, null, 1))

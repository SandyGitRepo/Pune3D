// Pune's 19th-century public buildings, built with gothic_kit.js (v49). Positions follow the old simplified models
// in each place's world coordinates; forms follow public photos and the Street View notes (2025-26):
//  - Sassoon Hospital (1867): Gothic, dark basalt with buff trachyte dressings, arcaded verandahs, clock tower.
//  - Ohel David Synagogue "Lal Deool" (1867): red brick Gothic, lancet windows, tall brick clock tower with spire.
//  - Council Hall (1870): red brick Gothic, pointed arches, corner tower; brick-pier railing wall on the road.
//  - College of Engineering, Pune (main building, 1868): rough brown-grey basalt, pinkish dressings, triple lancets,
//    battlemented parapet with pinnacles, tower over a pointed carriage porch, octagonal corner turret with lantern.
//  - Fergusson College main building: dark basalt Gothic, pointed ground arcade, upper verandah with timber
//    balustrade, steep red-tile gables with rose windows and cross finials.
//  - St Mary's Church (1825): pale blue with white trim, cruciform, balustraded parapets over the tile roofs,
//    3-stage front tower with clock faces, open belfry with balustrade and a slim octagonal terracotta spire,
//    porte-cochere with paired white Tuscan columns.
import { createGothic } from "./gothic_kit.js?v=49.0";

const PI = Math.PI;
const arc = [{ h: 5.2, type: "arcade" }, { h: 4.8, type: "verandah" }];

export function buildSassoon(T, { quality = 1 } = {}) {
  const k = createGothic(T, { quality, palette: "basalt", prefix: "sas" });
  k.range({ x: -364, z: -193, L: 24, Dp: 14, storeys: arc, roof: 5.5, gables: 3 });
  k.range({ x: -363, z: -169, rot: PI / 2, L: 34, Dp: 14, storeys: arc, roof: 5.5, gables: 3, hide: { e: true, w: true } });
  k.range({ x: -357, z: -143, L: 50, Dp: 18, storeys: arc, roof: 6, gables: 3 });
  k.range({ x: -368, z: -115, rot: PI / 2, L: 38, Dp: 16, storeys: arc, roof: 5.5, gables: 3, hide: { e: true } });
  k.tower({ x: -354, z: -156, w: 7, stages: [6, 6, 5, 4.5], clock: 2, belfry: 3, top: "spire", spireH: 7.5, quoins: true });
  k.porch({ x: -350.5, z: -156, rot: PI / 2, w: 4.6, d: 4 });
  return k.build("HD_Sassoon");
}

const LD = -0.594; // Lal Deool hall axis (world bearing of local +x)
export function buildLalDeool(T, { quality = 1 } = {}) {
  const k = createGothic(T, { quality, palette: "brick", prefix: "ld" });
  k.range({ x: 55, z: 516, rot: LD, L: 32, Dp: 12.5, storeys: [{ h: 5.2, type: "win" }, { h: 5, type: "twin" }], roof: 6.5, bw: 4 });
  k.range({ x: 73.5, z: 517, rot: LD, L: 12, Dp: 9, storeys: [{ h: 4.2, type: "win" }, { h: 3.8, type: "win" }], roof: 3.8, bw: 3.2 });
  k.tower({ x: 77, z: 504, rot: LD, w: 6, stages: [6, 6, 5.5, 5], clock: 2, belfry: 3, top: "spire", spireH: 6.5, quoins: true });
  k.porch({ x: 77 + Math.sin(LD) * 0, z: 504 + 3.2, rot: LD, w: 2.6, d: 2.2, h: 3.2 });
  return k.build("HD_LalDeool");
}

// Council Hall appears on the east and camp maps (different origins): dx/dz shift the east coordinates
export function councilHallBuilder(dx = 0, dz = 0) {
  return (T, { quality = 1 } = {}) => {
    const k = createGothic(T, { quality, palette: "brick", prefix: "ch" });
    k.range({ x: 585 + dx, z: -168 + dz, rot: PI / 2, L: 52, Dp: 15, storeys: arc, roof: 5.5, gables: 3, hide: { w: true } });
    k.range({ x: 582 + dx, z: -128 + dz, L: 26, Dp: 15, storeys: arc, roof: 5, gables: 2 });
    k.tower({ x: 592 + dx, z: -191 + dz, w: 6.5, stages: [5.5, 5, 5, 4], clock: 2, belfry: 3, top: "spire", spireH: 6, quoins: true });
    k.porch({ x: 593.5 + dx, z: -160 + dz, rot: PI / 2, w: 4.4, d: 3.6 });
    return k.build("HD_CouncilHall");
  };
}

const CO = -PI / 4; // COEP main range axis
export function buildCOEP(T, { quality = 1 } = {}) {
  const k = createGothic(T, { quality, palette: "coep", prefix: "co" });
  const L = 62, c = Math.cos(CO), s = -Math.sin(CO); // local +x -> world (c, s)
  const OX = 114, OZ = 93;
  const at = (lx, lz) => [OX + lx * c + lz * Math.sin(CO), OZ + lx * s + lz * Math.cos(CO)];
  const st = [{ h: 5.6, type: "triple" }, { h: 5.2, type: "triple" }];
  k.range({ x: OX, z: OZ, rot: CO, L, Dp: 16, storeys: st, roof: 4.5, top: "battle", bw: 4.6, rose: false });
  // a short cross wing at the north end
  const [wx, wz] = at(-24, -12);
  k.range({ x: wx, z: wz, rot: CO + PI / 2, L: 10, Dp: 12, storeys: st, roof: 4, top: "battle", bw: 4.6, hide: { e: true }, rose: false });
  const [tx, tz] = at(9, 0);
  k.tower({ x: tx, z: tz, rot: CO, w: 8.5, stages: [6.4, 5.8, 5.5, 5.5], clock: 3, top: "battle", quoins: true });
  const [px, pz] = at(9, 8);
  k.porch({ x: px, z: pz, rot: CO, w: 5.5, d: 5, h: 5 });
  const [ux, uz] = at(-L / 2, 8);
  k.tower({ x: ux, z: uz, rot: CO, w: 4.2, stages: [5.8, 5.4, 3.6], top: "cupola" });
  return k.build("HD_COEP");
}

export function buildFergusson(T, { quality = 1 } = {}) {
  const k = createGothic(T, { quality, palette: "basaltDark", prefix: "fc" });
  const st = [{ h: 5, type: "arcade" }, { h: 4.6, type: "verandah" }];
  k.range({ x: -781.5, z: -327, L: 51, Dp: 16, storeys: st, roof: 6.5, gables: 3 });
  k.range({ x: -798, z: -309, rot: PI / 2, L: 20, Dp: 16, storeys: st, roof: 6, gables: 2, hide: { e: true } });
  k.range({ x: -763.5, z: -309, rot: PI / 2, L: 20, Dp: 14, storeys: st, roof: 6, gables: 2, hide: { e: true } });
  k.porch({ x: -781.5, z: -335.2, rot: PI, w: 5, d: 4.2, h: 5.2 });
  k.tower({ x: -797, z: -333, w: 5.5, stages: [5.5, 5, 4.5, 4.5], belfry: 3, top: "pyramid", quoins: true });
  return k.build("HD_Fergusson");
}

export function buildStMarys(T, { quality = 1 } = {}) {
  const k = createGothic(T, { quality, palette: "blue", prefix: "sm" });
  const st = [{ h: 7.5, type: "win" }];
  k.range({ x: -99, z: 856, L: 26, Dp: 13, storeys: st, roof: 4.5, top: "balustrade", bw: 4.3 });
  k.range({ x: -96, z: 856, rot: PI / 2, L: 34, Dp: 10, storeys: st, roof: 4, top: "balustrade", bw: 4.3 });
  k.tower({ x: -115, z: 856, w: 6, stages: [7.5, 5.5, 5, 4.5], clock: 2, belfry: 3, top: "octbal", spireH: 9.5, quoins: true });
  k.porch({ x: -118, z: 856, rot: -PI / 2, w: 5, d: 4, h: 4.6, style: "tuscan" });
  return k.build("HD_StMarys");
}

// District Court, Shivajinagar (coep map): 2-storey grey-brown dressed basalt ashlar blocks, tall sash windows with
// stone lintels and sills, heavy cornice and parapet, corner pilasters; one block's front is a green vertical garden
// with a flag on the roof, in front of a formal garden with round clipped-hedge beds and a small fountain.
const DC = 0.71; // the court ranges run NW-SE along the old model
export function buildDistrictCourt(T, { quality = 1 } = {}) {
  const k = createGothic(T, { quality, palette: "court", prefix: "dc" });
  const st = [{ h: 5.2, type: "sash" }, { h: 4.8, type: "sash" }];
  const c = Math.cos(DC), s = -Math.sin(DC);
  const at = (lx, lz) => [82 + lx * c + lz * Math.sin(DC), 251 + lx * s + lz * Math.cos(DC)];
  for (const [lx, lz, L, Dp] of [[-30, 0, 56, 16], [30, 0, 52, 16], [0, -20, 18, 14]]) {
    const [x, z] = at(lx, lz);
    k.range({ x, z, rot: DC, L, Dp, storeys: st, roof: 0, top: "balustrade", bw: 3.6, rose: false, buttress: false });
  }
  // the green wall: a living facade over the middle of the SE block, and a flag on its roof
  const [gx, gz] = at(30, 8.4);
  k.greenWall({ x: gx, z: gz, rot: DC, w: 24, h: 10.6 });
  k.flag({ x: gx, z: gz - 2, h: 8, y0: 11.4 });
  // the formal garden in front: round hedge beds, palms and a fountain
  const [fx, fz] = at(30, 22);
  k.garden({ x: fx, z: fz, rot: DC, w: 36, d: 14 });
  return k.build("HD_DistrictCourt");
}

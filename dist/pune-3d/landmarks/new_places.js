// HD landmarks for the places added in v50 (tools/newplace). Merged into places_loader's PLACES table.
// Each builder works in world coordinates with absolute heights (it reads window.__groundH itself).
import { buildKhadakwaslaDam } from "./khadakwasla_dam.js?v=50.0";
import { buildSinhagadFort } from "./sinhagad_fort.js?v=50.0";
import { buildKatrajZoo } from "./katraj_zoo.js?v=50.0";
import { buildPulaGarden } from "./pula_garden.js?v=50.0";
import { buildKoregaonPark } from "./koregaon_park.js?v=50.0";
import { buildMagarpattaAditi } from "./magarpatta_aditi.js?v=51.6";
import { buildBalewadiStadium } from "./balewadi_stadium.js?v=50.0";
import { buildHinjewadiMhatoba } from "./hinjewadi_mhatoba.js?v=51.6";
import { buildChinchwadMorya } from "./chinchwad_morya.js?v=50.0";
import { buildAlandiDnyaneshwar } from "./alandi_dnyaneshwar.js?v=50.0";

const none = () => false;
export const NEW_PLACES = {
  khadakwasla: [{ name: "Khadakwasla Dam", build: buildKhadakwaslaDam, old: /^Old_KhadakwaslaDam/, clip: none, footprint: null, place: () => {} }],
  katraj: [{ name: "Rajiv Gandhi Zoo", build: buildKatrajZoo, old: /^Old_KatrajZoo/, clip: none, footprint: null, place: () => {} }],
  sinhagad: [{ name: "Sinhagad Fort", build: buildSinhagadFort, old: /^Old_SinhagadFort/, clip: none, footprint: null, place: () => {} }],
  pula: [{ name: "Pu La Deshpande Garden", build: buildPulaGarden, old: /^Old_PuLaGarden/, clip: none, footprint: null, place: () => {} }],
  koregaon: [{ name: "Koregaon Park", build: buildKoregaonPark, old: /^Old_KoregaonPark/, clip: none, footprint: null, place: () => {} }],
  magarpatta: [{ name: "Aditi Garden", build: buildMagarpattaAditi, old: /^Old_MagarpattaCity/, clip: none, footprint: null, place: () => {} }],
  balewadi: [{ name: "Shiv Chhatrapati Stadium", build: buildBalewadiStadium, old: /^Old_BalewadiStadium/, clip: none, footprint: null, place: () => {} }],
  hinjewadi: [{ name: "Mhatoba Mandir", build: buildHinjewadiMhatoba, old: /^Old_HinjewadiPhase1/, clip: none, footprint: null, place: () => {} }],
  alandi: [{ name: "Dnyaneshwar Samadhi Mandir", build: buildAlandiDnyaneshwar, old: /^Old_AlandiTemple/, clip: none, footprint: null, place: () => {} }],
  chinchwad: [{ name: "Morya Gosavi Samadhi Mandir", build: buildChinchwadMorya, old: /^Old_MoryaGosavi/, clip: none, footprint: null, place: () => {} }],
};

// HD landmarks for the places added in v50 (tools/newplace). Merged into places_loader's PLACES table.
// Each builder works in world coordinates with absolute heights (it reads window.__groundH itself).
import { buildKhadakwaslaDam } from "./khadakwasla_dam.js?v=50.0";

const none = () => false;
export const NEW_PLACES = {
  khadakwasla: [{ name: "Khadakwasla Dam", build: buildKhadakwaslaDam, old: /^Old_KhadakwaslaDam/, clip: none, footprint: null, place: () => {} }],
};

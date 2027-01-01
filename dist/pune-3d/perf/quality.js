// Quality mode: Auto (default), Full or Fast. Saved in localStorage so it sticks between visits.
// Auto picks Fast on integrated / mobile GPUs (Intel UHD/Iris, Mali, Adreno, PowerVR, software renderers, touch phones)
// and Full elsewhere. Fast keeps every landmark model as it is; it only lowers what costs the GPU most on weak chips:
// no MSAA, a lower render resolution floor, cheaper shadow filtering and a 1024 shadow map, and shorter detail ranges
// for trees, crowds and vehicles. `?q=full|fast|auto` overrides for one visit. Read by viewer.js and the modules
// through window.__quality (this module is imported first, so it is set before the renderer exists).
const KEY = "pune3d-quality";
const MODES = ["auto", "full", "fast"];

function readMode() {
  const q = new URLSearchParams(location.search).get("q");
  if (MODES.includes(q)) return { mode: q, fromUrl: true };
  try { const s = localStorage.getItem(KEY); if (MODES.includes(s)) return { mode: s, fromUrl: false }; } catch {}
  return { mode: "auto", fromUrl: false };
}

function gpuName() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return "";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return String(name || "");
  } catch { return ""; }
}

function weakGpu(name) {
  if (matchMedia("(pointer: coarse)").matches) return "touch device";
  if (/SwiftShader|llvmpipe|Microsoft Basic|Software/i.test(name)) return "software renderer";
  if (/Intel/i.test(name) && !/\bArc\b/i.test(name)) return "integrated Intel graphics";
  if (/Mali|Adreno|PowerVR|Vivante|VideoCore/i.test(name)) return "mobile graphics";
  return "";
}

const { mode, fromUrl } = readMode();
const gpu = gpuName();
const weak = weakGpu(gpu);
const fast = mode === "fast" || (mode === "auto" && !!weak);
export const quality = { mode, fast, gpu, weak, fromUrl };
try { window.__quality = quality; } catch {}
console.info(`Pune3D quality: ${mode}${mode === "auto" ? ` -> ${fast ? "fast" : "full"}` : ""} (${gpu || "unknown GPU"}${weak ? `, ${weak}` : ""})`);

// Small "Quality" switch next to the version label (bottom-right). Tap cycles Auto -> Full -> Fast and reloads,
// because anti-aliasing can only be chosen when the 3D view is created.
function label() {
  const now = fast ? "Fast" : "Full";
  return mode === "auto" ? `Quality: Auto (${now})` : `Quality: ${now}`;
}
function mount() {
  if (document.getElementById("p3dQuality")) return true;
  const host = document.querySelector(".sf-credit");
  if (!host) return false;
  const el = document.createElement("span");
  el.id = "p3dQuality";
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  el.textContent = label();
  el.title = "Tap to switch: Auto picks Fast on laptops with built-in graphics and phones; Full is the complete look; Fast is smoother on weak graphics. The page reloads.";
  el.style.cssText = "cursor:pointer;margin-right:8px;pointer-events:auto;text-decoration:underline dotted;text-underline-offset:2px";
  const go = (e) => {
    e.stopPropagation();
    e.preventDefault();
    const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    try { localStorage.setItem(KEY, next); } catch {}
    const u = new URL(location.href);
    if (u.searchParams.has("q")) { u.searchParams.delete("q"); location.replace(u.toString()); }
    else location.reload();
  };
  el.addEventListener("click", go);
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
  host.prepend(el);
  return true;
}
function start() {
  if (mount()) return;
  const mo = new MutationObserver(() => { if (mount()) mo.disconnect(); });
  mo.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => mo.disconnect(), 30000);
}
if (document.body) start(); else addEventListener("DOMContentLoaded", start, { once: true });

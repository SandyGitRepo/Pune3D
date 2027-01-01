// Shows the running Pune3D version next to the OSM credit (bottom-right), e.g. "v51.0".
// The number comes from this file's own ?v= in index.html, which tools/release/set_version.py keeps equal to
// viewer.js?v=, so the label can't disagree with the cache-bust. Tap/click the label to see the build date and commit
// from version.txt (the same file you can `cat` on the server).
const v = new URL(import.meta.url).searchParams.get("v") || "dev";
let info = null;
fetch(new URL(`version.txt?v=${v}`, import.meta.url), { cache: "no-store" })
  .then((r) => (r.ok ? r.text() : ""))
  .then((t) => { info = Object.fromEntries(t.split("\n").map((l) => l.split("=")).filter((p) => p.length === 2).map(([k, x]) => [k.trim(), x.trim()])); })
  .catch(() => {});
try { window.PUNE3D_VERSION = v; } catch {}
console.info(`Pune3D v${v}`);

function mount() {
  if (document.getElementById("p3dVersion")) return true;
  const host = document.querySelector(".sf-credit");
  const el = document.createElement("span");
  el.id = "p3dVersion";
  el.textContent = `v${v}`;
  el.title = "Pune3D version (tap for build details)";
  el.style.cssText = "cursor:pointer;margin-right:6px;font-variant-numeric:tabular-nums;pointer-events:auto";
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    const long = el.dataset.long === "1";
    el.dataset.long = long ? "0" : "1";
    el.textContent = long || !info ? `v${v}` : `v${v} · ${info.built || ""} · ${info.commit || ""}`;
  });
  if (host) { host.prepend(el); return true; }
  return false;
}
if (!mount()) {
  const mo = new MutationObserver(() => { if (mount()) mo.disconnect(); });
  mo.observe(document.body, { childList: true });
  // fallback if the HUD never adds its credit: own corner label
  setTimeout(() => {
    if (document.getElementById("p3dVersion")) return;
    mo.disconnect();
    const box = document.createElement("div");
    box.className = "sf-credit";
    document.body.appendChild(box);
    mount();
  }, 15000);
}

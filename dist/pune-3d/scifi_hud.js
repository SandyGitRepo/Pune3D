// Compact sci-fi circular HUD controller for Pune 3D.
// Reparents the real viewer/plugin controls into clean pop-up orbs without duplicating listeners.
(function () {
  function svg(d) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  }

  function closeAll(except) {
    if (except !== "views") {
      document.body.classList.remove("sf-views-open");
      const vb = document.getElementById("sfViewsOrb");
      if (vb) vb.setAttribute("aria-expanded", "false");
    }
    if (except !== "controls") {
      const dr = document.getElementById("sfControlsDrawer");
      const cb = document.getElementById("sfSettingsOrb");
      if (dr) dr.hidden = true;
      if (cb) cb.setAttribute("aria-expanded", "false");
    }
    if (except !== "places") {
      const pp = document.getElementById("placesPanel");
      const pb = document.getElementById("placesBtn");
      if (pp && !pp.hidden && pb) pb.click();
    }
  }

  function updateViewLabel() {
    const lbl = document.getElementById("sfViewLabel");
    if (!lbl) return;
    const active = document.querySelector('#views button[aria-pressed="true"]');
    lbl.textContent = active ? active.textContent.trim() : "Views";
  }

  function mountSettingsDrawer(topRight) {
    const orb = document.createElement("button");
    orb.id = "sfSettingsOrb";
    orb.type = "button";
    orb.className = "sf-orb";
    orb.setAttribute("aria-label", "Display, time, sound and voice settings");
    orb.setAttribute("aria-expanded", "false");
    orb.setAttribute("aria-controls", "sfControlsDrawer");
    orb.innerHTML = svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>');
    topRight.appendChild(orb);

    const drawer = document.createElement("div");
    drawer.id = "sfControlsDrawer";
    drawer.className = "sf-controls-drawer";
    drawer.hidden = true;
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-label", "HUD controls");
    drawer.innerHTML = `<div class="sf-drawer-head"><span>Controls</span><button type="button" class="sf-drawer-close" aria-label="Close controls">&#10005;</button></div><div class="sf-drawer-tod"></div><div class="sf-drawer-grid"></div>`;
    document.body.appendChild(drawer);

    const todSlot = drawer.querySelector(".sf-drawer-tod");
    const grid = drawer.querySelector(".sf-drawer-grid");
    const tod = document.getElementById("tod");
    const sound = document.getElementById("sound");
    if (tod) todSlot.appendChild(tod);
    if (sound) grid.appendChild(sound);

    // Watch dynamically-injected buttons (wadaQuality, wadaMonsoon, wadaMrVoice) and dock them inside the drawer.
    const adoptDynamic = () => {
      for (const id of ["wadaMonsoon", "wadaQuality", "wadaMrVoice", "wadaWind", "wadaTraffic", "wadaFollowCar", "wadaCrowd", "wadaCrowdDensity", "wadaFollowChar"]) {
        const el = document.getElementById(id);
        if (el && el.parentElement !== grid) grid.appendChild(el);
      }
    };
    adoptDynamic();
    const obs = new MutationObserver(adoptDynamic);
    obs.observe(document.body, { childList: true });
    setTimeout(() => adoptDynamic(), 1500);
    setTimeout(() => adoptDynamic(), 4000);

    orb.addEventListener("click", (e) => {
      e.stopPropagation();
      adoptDynamic();
      const open = drawer.hidden;
      closeAll(open ? "controls" : "");
      drawer.hidden = !open;
      orb.setAttribute("aria-expanded", String(open));
    });
    drawer.querySelector(".sf-drawer-close").addEventListener("click", () => {
      drawer.hidden = true;
      orb.setAttribute("aria-expanded", "false");
    });

    const placesBtn = document.getElementById("placesBtn");
    if (placesBtn) {
      placesBtn.title = "Places & maps";
      placesBtn.addEventListener("click", () => {
        setTimeout(() => {
          const pp = document.getElementById("placesPanel");
          if (pp && !pp.hidden) closeAll("places");
        }, 0);
      });
    }
  }

  function enhancePlacesSearch() {
    const panel = document.getElementById("placesPanel");
    const list = document.getElementById("placesList");
    if (!panel || !list || panel.querySelector(".sf-search")) return;
    const inp = document.createElement("input");
    inp.type = "search";
    inp.className = "sf-search";
    inp.placeholder = "Filter maps / places…";
    inp.setAttribute("aria-label", "Filter maps and places");
    panel.insertBefore(inp, list);
    inp.addEventListener("input", () => {
      const q = inp.value.trim().toLowerCase();
      for (const item of list.querySelectorAll(".placeItem")) {
        item.hidden = !!q && !(item.textContent || "").toLowerCase().includes(q);
      }
    });
  }

  function mountBottomDock() {
    const bottom = document.getElementById("hudBottom");
    const views = document.getElementById("views");
    const row = bottom && bottom.querySelector(".row");
    if (!bottom || !views || !row) return;

    const dock = document.createElement("div");
    dock.className = "sf-dock";

    const wrap = document.createElement("div");
    wrap.className = "sf-views-wrap";

    const orb = document.createElement("button");
    orb.id = "sfViewsOrb";
    orb.type = "button";
    orb.className = "sf-orb sf-orb-sm";
    orb.setAttribute("aria-label", "Viewpoints menu");
    orb.setAttribute("aria-expanded", "false");
    orb.setAttribute("aria-controls", "views");
    orb.innerHTML = svg('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>');

    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "sf-views-pill";
    pill.setAttribute("aria-label", "Open viewpoints selector");
    pill.innerHTML = '<span id="sfViewLabel">Views</span>';

    const toggleViews = (e) => {
      e.stopPropagation();
      const open = !document.body.classList.contains("sf-views-open");
      closeAll(open ? "views" : "");
      document.body.classList.toggle("sf-views-open", open);
      orb.setAttribute("aria-expanded", String(open));
    };
    orb.addEventListener("click", toggleViews);
    pill.addEventListener("click", toggleViews);

    wrap.appendChild(orb);
    wrap.appendChild(pill);
    dock.appendChild(wrap);
    dock.appendChild(row);
    bottom.appendChild(dock);

    // Move #views out of bottom flex so its fixed pop-up centers cleanly above the dock
    document.body.appendChild(views);
    views.addEventListener("click", (e) => {
      if (e.target.closest("button")) {
        setTimeout(() => {
          updateViewLabel();
          document.body.classList.remove("sf-views-open");
          orb.setAttribute("aria-expanded", "false");
        }, 40);
      }
    });
    new MutationObserver(updateViewLabel).observe(views, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed"],
    });
    updateViewLabel();

    // Compact corner attribution link
    const oldCredit = bottom.querySelector(".credit");
    if (oldCredit && !document.querySelector(".sf-credit")) {
      const c = document.createElement("div");
      c.className = "sf-credit";
      c.innerHTML = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OSM</a>';
      document.body.appendChild(c);
    }
  }

  function init() {
    const topRight = document.querySelector(".top-right");
    if (topRight) mountSettingsDrawer(topRight);
    enhancePlacesSearch();
    mountBottomDock();

    document.addEventListener("click", (e) => {
      if (
        !e.target.closest("#views") &&
        !e.target.closest("#sfViewsOrb") &&
        !e.target.closest(".sf-views-pill") &&
        !e.target.closest("#sfControlsDrawer") &&
        !e.target.closest("#sfSettingsOrb")
      ) {
        closeAll("places");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll("");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

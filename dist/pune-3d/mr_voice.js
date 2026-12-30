// Marathi neural voice narrator (mr-IN-AarohiNeural clips in audio/mr/).
// Standalone module: observes game UI cleanly without modifying minified viewer internals.
(function () {
  const BASE = "audio/mr/";
  let enabled = true;
  try {
    const saved = localStorage.getItem("wadaMrVoice");
    if (saved === "off") enabled = false;
  } catch {}

  const audio = new Audio();
  audio.preload = "none";
  audio.volume = 0.92;
  let queue = [];
  let pending = null;
  let welcomed = false;
  let walkedTip = false;
  let lastClue = -1;
  let answeredFor = -1;
  let won = false;
  let btn;

  function playSeq(names, force = false) {
    if (!enabled && !force) return;
    queue = names.slice(1);
    startClip(names[0]);
  }

  function startClip(name) {
    if (!name) return;
    try {
      audio.pause();
      audio.src = BASE + name + ".mp3?v=45.3";
      audio.currentTime = 0;
      const p = audio.play();
      if (p && p.catch) {
        p.catch(() => {
          // Autoplay blocked until first user gesture; remember this line.
          pending = name;
        });
      } else {
        pending = null;
      }
    } catch {}
  }

  audio.addEventListener("ended", () => {
    if (!enabled || !queue.length) return;
    startClip(queue.shift());
  });

  function stopVoice() {
    queue = [];
    pending = null;
    try { audio.pause(); } catch {}
  }

  function paintBtn() {
    if (!btn) return;
    btn.textContent = enabled ? "मराठी आवाज: चालू" : "मराठी आवाज: बंद";
    btn.setAttribute("aria-pressed", String(enabled));
    btn.style.background = enabled ? "rgba(201,90,23,.92)" : "rgba(30,26,22,.82)";
  }

  function addButton() {
    if (document.getElementById("wadaMrVoice")) return;
    if (!document.getElementById("wadaMrVoiceCss")) {
      const css = document.createElement("style");
      css.id = "wadaMrVoiceCss";
      css.textContent = `#wadaMrVoice{position:fixed;right:12px;top:136px;z-index:1;cursor:pointer;color:#fff;border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:6px 12px;font-size:12px;font-family:var(--font-ui,inherit)}
@media (max-width:560px){#wadaMrVoice{top:calc(env(safe-area-inset-top,0px) + 250px);right:max(10px,env(safe-area-inset-right,0px));font-size:11px;padding:4px 8px}}
@media (max-height:500px) and (min-width:561px){#wadaMrVoice{left:max(10px,env(safe-area-inset-left,0px));right:auto;top:calc(env(safe-area-inset-top,0px) + 118px);font-size:11px;padding:4px 8px}}`;
      document.head.appendChild(css);
    }
    btn = document.createElement("button");
    btn.id = "wadaMrVoice";
    btn.type = "button";
    btn.title = "मराठी मार्गदर्शक आवाज चालू किंवा बंद करा";
    btn.addEventListener("click", () => {
      enabled = !enabled;
      try { localStorage.setItem("wadaMrVoice", enabled ? "on" : "off"); } catch {}
      paintBtn();
      if (enabled) {
        welcomed = true;
        playSeq(["welcome"], true);
      } else {
        stopVoice();
      }
    });
    document.body.appendChild(btn);
    paintBtn();
  }

  function unlock() {
    if (enabled && pending) {
      const n = pending;
      pending = null;
      startClip(n);
    }
  }

  function parseClueIndex() {
    const el = document.getElementById("huntStep");
    const m = el && /(\d+)\s*\/\s*\d+/.exec(el.textContent || "");
    return m ? Math.max(0, Math.min(9, parseInt(m[1], 10) - 1)) : -1;
  }

  function watchGame() {
    // 1. Clue step changes
    const stepEl = document.getElementById("huntStep");
    if (stepEl) {
      const checkStep = () => {
        const huntEl = document.getElementById("hunt");
        if (!huntEl || huntEl.hidden) { lastClue = -1; return; }
        const idx = parseClueIndex();
        if (idx >= 0 && idx !== lastClue) {
          lastClue = idx;
          answeredFor = -1;
          won = false;
          playSeq(["clue_" + idx]);
        }
      };
      new MutationObserver(checkStep).observe(stepEl, { childList: true, subtree: true, characterData: true });
      const huntEl = document.getElementById("hunt");
      if (huntEl) new MutationObserver(checkStep).observe(huntEl, { attributes: true, attributeFilter: ["hidden"] });
    }

    // 2. Hunt card: intro, right/wrong + fact, win
    const card = document.getElementById("huntCard");
    if (card) {
      const checkCard = () => {
        if (card.hidden) return;
        const txt = card.textContent || "";
        if (/Heritage hunt complete/i.test(txt)) {
          if (!won) { won = true; playSeq(["win"]); }
          return;
        }
        const idx = parseClueIndex();
        if (card.querySelector(".hc-opts button.right") || card.querySelector(".hc-opts button.wrong")) {
          const isRight = !card.querySelector(".hc-opts button.wrong");
          const key = idx >= 0 ? idx : lastClue;
          if (key >= 0 && answeredFor !== key) {
            answeredFor = key;
            playSeq([isRight ? "right" : "wrong", "fact_" + key]);
          }
          return;
        }
        if (/data-act="start"/.test(card.innerHTML) && !/Play again/i.test(txt)) {
          playSeq(["hunt_intro"]);
        }
      };
      new MutationObserver(checkCard).observe(card, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    }

    // 3. Direct button triggers
    const hintBtn = document.getElementById("huntHint");
    if (hintBtn) hintBtn.addEventListener("click", () => playSeq(["hint"]));

    const soundBtn = document.getElementById("sound");
    if (soundBtn) soundBtn.addEventListener("click", () => {
      if (enabled && !welcomed && soundBtn.getAttribute("aria-pressed") === "false") {
        welcomed = true;
        setTimeout(() => playSeq(["welcome"]), 180);
      }
    });

    const walkBtn = document.querySelector('#mode button[data-mode="walk"]');
    if (walkBtn) walkBtn.addEventListener("click", () => {
      if (enabled && !walkedTip) {
        walkedTip = true;
        setTimeout(() => playSeq(["walk"]), 220);
      }
    });

    const playBtn = document.getElementById("playBtn");
    if (playBtn) playBtn.addEventListener("click", () => {
      welcomed = true;
      unlock();
    });
  }

  function init() {
    addButton();
    watchGame();
    document.addEventListener("pointerdown", unlock, { once: false, passive: true });
    document.addEventListener("keydown", unlock, { once: false, passive: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

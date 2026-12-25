/* ==========================================================================
   AIAADC Study Portal v4 — Interactive Constellation Canvas & Dual-Ring FX Engine
   - Interactive constellation & drifting champagne/amethyst motes (#ambientCanvas)
   - Dual-ring + 8-spark (gold / lilac / iris) tactile click burst (#fxLayer)
   - Delegated RAF-throttled cursor spotlight ([data-spotlight], .btn-primary)
   - Clean toggle (#fxToggleBtn -> html[data-fx]) + prefers-reduced-motion respect
   ========================================================================== */

const FX_STORAGE_KEY = "aiaadc-fx";
const MAX_FX_NODES = 64;
const SPARK_CLASSES = ["fx-drop--gold", "fx-drop--lilac", "fx-drop--iris"];

export function initFX({ onToggle } = {}) {
  const root = document.documentElement;
  const reducedMotionMQ = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const fxBtn = document.getElementById("fxToggleBtn");
  const fxLayer = document.getElementById("fxLayer");
  const canvas = document.getElementById("ambientCanvas");

  let fxEnabled = resolveInitialState();
  let rafId = null;
  let particles = [];
  let canvasW = 0;
  let canvasH = 0;
  let dpr = 1;
  let palette = readCanvasPalette();
  let pointerX = -999;
  let pointerY = -999;
  let pointerActive = false;

  function resolveInitialState() {
    const saved = localStorage.getItem(FX_STORAGE_KEY);
    if (saved === "on" || saved === "off") return saved === "on";
    if (reducedMotionMQ?.matches) return false;
    return true;
  }

  function isFXActive() {
    return fxEnabled && !reducedMotionMQ?.matches;
  }

  function readCanvasPalette() {
    const styles = getComputedStyle(root);
    return {
      purple: styles.getPropertyValue("--canvas-particle-purple").trim() || "rgba(110, 62, 194, 0.34)",
      gold: styles.getPropertyValue("--canvas-particle-gold").trim() || "rgba(194, 148, 62, 0.40)",
      link: styles.getPropertyValue("--canvas-link").trim() || "rgba(116, 68, 189, 0.12)",
    };
  }

  function syncFXButton() {
    root.dataset.fx = fxEnabled ? "on" : "off";
    if (!fxBtn) return;
    fxBtn.classList.toggle("is-active", fxEnabled);
    fxBtn.setAttribute("aria-pressed", String(fxEnabled));
    const label = fxEnabled ? "关闭背景流光与点击特效" : "开启背景流光与点击特效";
    fxBtn.title = label;
    fxBtn.setAttribute("aria-label", label);
  }

  /* ---------- 1. Organic Water-Silk Ripple Bloom + Soft Dew-Drops ---------- */
  function spawnClickBurst(clientX, clientY) {
    if (!fxLayer || !isFXActive()) return;

    while (fxLayer.childElementCount > MAX_FX_NODES) {
      fxLayer.firstElementChild?.remove();
    }

    const frag = document.createDocumentFragment();
    const created = [];

    const bloom = document.createElement("span");
    bloom.className = "fx-bloom";
    bloom.style.left = `${clientX}px`;
    bloom.style.top = `${clientY}px`;
    frag.appendChild(bloom);
    created.push(bloom);

    const outerRing = document.createElement("span");
    outerRing.className = "fx-ripple";
    outerRing.style.left = `${clientX}px`;
    outerRing.style.top = `${clientY}px`;
    frag.appendChild(outerRing);
    created.push(outerRing);

    const innerRing = document.createElement("span");
    innerRing.className = "fx-ripple fx-ripple--inner";
    innerRing.style.left = `${clientX}px`;
    innerRing.style.top = `${clientY}px`;
    frag.appendChild(innerRing);
    created.push(innerRing);

    const dropCount = 7;
    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < dropCount; i++) {
      const drop = document.createElement("span");
      drop.className = `fx-drop ${SPARK_CLASSES[i % SPARK_CLASSES.length]}`;
      const angle = baseAngle + (i * Math.PI * 2) / dropCount + (Math.random() - 0.5) * 0.42;
      const dist = 36 + Math.random() * 34;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      const size = (4.6 + Math.random() * 3.8).toFixed(1);

      drop.style.left = `${clientX}px`;
      drop.style.top = `${clientY}px`;
      drop.style.setProperty("--dx", `${dx.toFixed(1)}px`);
      drop.style.setProperty("--dy", `${dy.toFixed(1)}px`);
      drop.style.setProperty("--size", `${size}px`);
      frag.appendChild(drop);
      created.push(drop);
    }

    fxLayer.appendChild(frag);
    window.setTimeout(() => {
      for (const el of created) el.remove();
    }, 820);
  }

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!isFXActive()) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      spawnClickBurst(e.clientX, e.clientY);
    },
    { passive: true }
  );

  /* ---------- 2. Cursor-Tracking Specular Spotlight ---------- */
  let pendingMoveEvent = null;
  let moveRaf = null;

  function applySpotlight() {
    moveRaf = null;
    const e = pendingMoveEvent;
    pendingMoveEvent = null;
    if (!e || !isFXActive()) return;

    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerActive = true;

    const target = e.target?.closest?.("[data-spotlight], .btn-primary");
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
    target.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
  }

  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch" || !isFXActive()) return;
      pendingMoveEvent = e;
      if (!moveRaf) {
        moveRaf = requestAnimationFrame(applySpotlight);
      }
    },
    { passive: true }
  );

  document.addEventListener("pointerleave", () => {
    pointerActive = false;
  });

  /* ---------- 3. Interactive Constellation & Mote Canvas ---------- */
  const ctx = canvas?.getContext?.("2d") || null;

  function buildParticles() {
    const count = canvasW < 768 ? 22 : 44;
    particles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * canvasW,
      y: Math.random() * canvasH,
      r: 1.45 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.34,
      vy: -(0.14 + Math.random() * 0.26),
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: 0.008 + Math.random() * 0.012,
      alpha: 0.5 + Math.random() * 0.45,
      isGold: idx % 3 === 0,
    }));
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvasW * dpr);
    canvas.height = Math.round(canvasH * dpr);
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildParticles();
  }

  function stopCanvas() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (ctx && canvasW && canvasH) {
      ctx.clearRect(0, 0, canvasW, canvasH);
    }
  }

  function tickCanvas() {
    if (!ctx || !isFXActive() || document.hidden) {
      rafId = null;
      return;
    }

    ctx.clearRect(0, 0, canvasW, canvasH);
    const linkRadius = canvasW < 768 ? 85 : 118;
    const linkRadiusSq = linkRadius * linkRadius;
    const cursorRadiusSq = 148 * 148;

    for (const p of particles) {
      p.phase += p.phaseSpeed;
      p.x += p.vx + Math.sin(p.phase) * 0.14;
      p.y += p.vy;

      if (p.y < -14) {
        p.y = canvasH + 14;
        p.x = Math.random() * canvasW;
      }
      if (p.x < -14) p.x = canvasW + 14;
      else if (p.x > canvasW + 14) p.x = -14;
    }

    // Soft constellation links between adjacent motes
    ctx.lineWidth = 0.85;
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkRadiusSq) {
          const factor = 1 - Math.sqrt(d2) / linkRadius;
          ctx.save();
          ctx.globalAlpha = factor * 0.65;
          ctx.strokeStyle = palette.link;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Gentle cursor constellation tether on desktop
      if (pointerActive && canvasW >= 960) {
        const cdx = a.x - pointerX;
        const cdy = a.y - pointerY;
        const cd2 = cdx * cdx + cdy * cdy;
        if (cd2 < cursorRadiusSq) {
          const factor = 1 - Math.sqrt(cd2) / 148;
          ctx.save();
          ctx.globalAlpha = factor * 0.55;
          ctx.strokeStyle = a.isGold ? palette.gold : palette.link;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(pointerX, pointerY);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Luminous motes with soft glowing halos
    for (const p of particles) {
      const pulse = 0.72 + 0.28 * Math.sin(p.phase * 1.6);
      const col = p.isGold ? palette.gold : palette.purple;
      ctx.save();
      ctx.globalAlpha = p.alpha * pulse * 0.34;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = p.alpha * pulse;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    rafId = requestAnimationFrame(tickCanvas);
  }

  function syncCanvasLoop() {
    if (!canvas || !ctx) return;
    if (isFXActive() && !document.hidden) {
      if (rafId === null) {
        palette = readCanvasPalette();
        rafId = requestAnimationFrame(tickCanvas);
      }
    } else {
      stopCanvas();
    }
  }

  /* ---------- 4. Lifecycle & Observers ---------- */
  syncFXButton();
  if (canvas && ctx) {
    resizeCanvas();
    syncCanvasLoop();
  }

  fxBtn?.addEventListener("click", () => {
    fxEnabled = !fxEnabled;
    localStorage.setItem(FX_STORAGE_KEY, fxEnabled ? "on" : "off");
    syncFXButton();
    syncCanvasLoop();
    onToggle?.(fxEnabled ? "on" : "off");
  });

  document.addEventListener("visibilitychange", syncCanvasLoop);

  let resizeTimer;
  window.addEventListener(
    "resize",
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeCanvas();
        syncCanvasLoop();
      }, 160);
    },
    { passive: true }
  );

  const themeObserver = new MutationObserver(() => {
    palette = readCanvasPalette();
  });
  themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  reducedMotionMQ?.addEventListener?.("change", () => {
    if (!localStorage.getItem(FX_STORAGE_KEY)) {
      fxEnabled = !reducedMotionMQ.matches;
    }
    syncFXButton();
    syncCanvasLoop();
  });

  return {
    isEnabled: () => isFXActive(),
    burst: spawnClickBurst,
  };
}

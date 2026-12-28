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
    try {
      const raw = localStorage.getItem("aiaadc-ui-prefs-v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.fx === "on" || parsed.fx === "off")) {
          return parsed.fx === "on";
        }
      }
    } catch {
      // ignore malformed prefs JSON
    }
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

    const dropCount = window.innerWidth < 768 ? 4 : 7;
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

  document.documentElement.addEventListener("mouseleave", () => {
    pointerActive = false;
  });

  /* ---------- 3. Interactive Constellation & Mote Canvas ---------- */
  const ctx = canvas?.getContext?.("2d") || null;

  const TAU = Math.PI * 2;
  const LINK_BUCKET_ALPHAS = [0.16, 0.32, 0.48, 0.65];
  const TETHER_BUCKET_ALPHAS = [0.18, 0.36, 0.55];
  const linkBuckets = [[], [], [], []];
  const goldTetherBuckets = [[], [], []];
  const linkTetherBuckets = [[], [], []];

  function buildParticles() {
    const count = canvasW < 768 ? 22 : 44;
    particles = Array.from({ length: count }, (_, idx) => {
      const alpha = 0.5 + Math.random() * 0.45;
      return {
        x: Math.random() * canvasW,
        y: Math.random() * canvasH,
        r: 1.45 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 0.34,
        vy: -(0.14 + Math.random() * 0.26),
        phase: Math.random() * TAU,
        phaseSpeed: 0.008 + Math.random() * 0.012,
        alpha,
        alphaBand: alpha >= 0.72 ? 1 : 0,
        isGold: idx % 3 === 0,
      };
    });
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const prevW = canvasW;
    const prevH = canvasH;
    const nextW = window.innerWidth;
    const nextH = window.innerHeight;
    if (nextW === prevW && nextH === prevH && particles.length) return;

    canvasW = nextW;
    canvasH = nextH;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvasW * dpr);
    canvas.height = Math.round(canvasH * dpr);
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const widthChanged = nextW !== prevW;
    const heightDiff = Math.abs(nextH - prevH);
    if (!prevW || !prevH || !particles.length || widthChanged || heightDiff > 120) {
      buildParticles();
    } else {
      const scaleY = nextH / prevH;
      for (const p of particles) {
        p.y *= scaleY;
      }
    }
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

  function flushSegments(buckets, alphas, strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    for (let b = 0; b < buckets.length; b++) {
      const segs = buckets[b];
      if (!segs.length) continue;
      ctx.globalAlpha = alphas[b];
      ctx.beginPath();
      for (let k = 0; k < segs.length; k += 4) {
        ctx.moveTo(segs[k], segs[k + 1]);
        ctx.lineTo(segs[k + 2], segs[k + 3]);
      }
      ctx.stroke();
      segs.length = 0;
    }
  }

  function drawParticleGroup(isGold, band, fillStyle, haloAlpha, coreAlpha) {
    let hasAny = false;
    for (const p of particles) {
      if (p.isGold === isGold && p.alphaBand === band) {
        hasAny = true;
        break;
      }
    }
    if (!hasAny) return;

    ctx.fillStyle = fillStyle;
    ctx.globalAlpha = haloAlpha;
    ctx.beginPath();
    for (const p of particles) {
      if (p.isGold !== isGold || p.alphaBand !== band) continue;
      const haloR = p.r * (2.65 + 0.55 * p.pulse);
      ctx.moveTo(p.x + haloR, p.y);
      ctx.arc(p.x, p.y, haloR, 0, TAU);
    }
    ctx.fill();

    ctx.globalAlpha = coreAlpha;
    ctx.beginPath();
    for (const p of particles) {
      if (p.isGold !== isGold || p.alphaBand !== band) continue;
      const coreR = p.r * (0.88 + 0.18 * p.pulse);
      ctx.moveTo(p.x + coreR, p.y);
      ctx.arc(p.x, p.y, coreR, 0, TAU);
    }
    ctx.fill();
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
    const tetherActive = pointerActive && canvasW >= 960;

    for (const p of particles) {
      p.phase += p.phaseSpeed;
      p.pulse = 0.72 + 0.28 * Math.sin(p.phase * 1.6);
      p.x += p.vx + Math.sin(p.phase) * 0.14;
      p.y += p.vy;

      if (p.y < -14) {
        p.y = canvasH + 14;
        p.x = Math.random() * canvasW;
      }
      if (p.x < -14) p.x = canvasW + 14;
      else if (p.x > canvasW + 14) p.x = -14;
    }

    // Batch constellation links & cursor tethers by color/opacity bucket (no save/restore, no Math.sqrt)
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkRadiusSq) {
          const t = 1 - d2 / linkRadiusSq;
          const bucket = linkBuckets[Math.min(3, (t * 4) | 0)];
          bucket.push(a.x, a.y, b.x, b.y);
        }
      }

      if (tetherActive) {
        const cdx = a.x - pointerX;
        const cdy = a.y - pointerY;
        const cd2 = cdx * cdx + cdy * cdy;
        if (cd2 < cursorRadiusSq) {
          const t = 1 - cd2 / cursorRadiusSq;
          const idx = Math.min(2, (t * 3) | 0);
          const bucket = a.isGold ? goldTetherBuckets[idx] : linkTetherBuckets[idx];
          bucket.push(a.x, a.y, pointerX, pointerY);
        }
      }
    }

    ctx.lineWidth = 0.85;
    flushSegments(linkBuckets, LINK_BUCKET_ALPHAS, palette.link);
    if (tetherActive) {
      flushSegments(linkTetherBuckets, TETHER_BUCKET_ALPHAS, palette.link);
      flushSegments(goldTetherBuckets, TETHER_BUCKET_ALPHAS, palette.gold);
    }

    // Batch luminous motes & soft glowing halos (2 colors x 2 static alpha bands = max 8 fills)
    drawParticleGroup(false, 0, palette.purple, 0.19, 0.56);
    drawParticleGroup(false, 1, palette.purple, 0.28, 0.82);
    drawParticleGroup(true, 0, palette.gold, 0.2, 0.58);
    drawParticleGroup(true, 1, palette.gold, 0.29, 0.84);
    ctx.globalAlpha = 1;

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

  const themeObserver = new MutationObserver((mutations) => {
    let paletteDirty = false;
    let fxDirty = false;
    for (const m of mutations) {
      if (m.attributeName === "data-theme" || m.attributeName === "data-palette") {
        paletteDirty = true;
      } else if (m.attributeName === "data-fx") {
        fxDirty = true;
      }
    }
    if (paletteDirty) {
      palette = readCanvasPalette();
    }
    if (fxDirty) {
      const attrFx = root.dataset.fx;
      if (attrFx === "on" || attrFx === "off") {
        const nextEnabled = attrFx === "on";
        if (nextEnabled !== fxEnabled) {
          fxEnabled = nextEnabled;
          syncFXButton();
          syncCanvasLoop();
        }
      }
    }
  });
  themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-palette", "data-fx"] });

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

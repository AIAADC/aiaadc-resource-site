/* ==========================================================================
   AIAADC Wrongbook Studio UI Controller
   - Own Studio Grid, KPIs, 4-way filters, inline star rater, Self-Test veil
   - Editor Modal with Ctrl+V clipboard image paste, drag-drop, AI draft helper
   - Share & Export Modal (Printable Full/Quiz PDF, Markdown, JSON Pack, D1 Link)
   - Public Read-Only Shared Wrongbook Viewer & 1-Click Clone
   ========================================================================== */

import {
  WB_ERROR_TAGS,
  WB_MASTERY_LABELS,
  WB_DIFFICULTY_LABELS,
  blobToCompressedDataUrl,
  escapeHtml,
  sortWeakPriorityEntries,
} from "./wrongbook.js?v=32";

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

/* ---------- On-Demand KaTeX Math Detection & Safe Loader ---------- */

export const KATEX_CDN_BASE = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/";
const KATEX_CSS_URL = `${KATEX_CDN_BASE}katex.min.css`;
const KATEX_JS_URL = `${KATEX_CDN_BASE}katex.min.js`;
const KATEX_AUTORENDER_URL = `${KATEX_CDN_BASE}contrib/auto-render.min.js`;
const KATEX_LOAD_TIMEOUT_MS = 5000;

export const KATEX_SAFE_OPTIONS = Object.freeze({
  delimiters: Object.freeze([
    Object.freeze({ left: "$$", right: "$$", display: true }),
    Object.freeze({ left: "$", right: "$", display: false }),
  ]),
  throwOnError: false,
  strict: "ignore",
  trust: false,
  ignoredTags: Object.freeze(["script", "noscript", "style", "textarea", "pre", "code", "option"]),
});

const WB_MATH_TARGET_SELECTOR =
  ".wb-card-title, .wb-note-block p, .wb-ai-body, .wb-review-title, .wb-review-note-body, .wb-review-ai-body";

const BLOCK_MATH_RE = /\$\$[\s\S]*?\S[\s\S]*?\$\$/;
const INLINE_MATH_RE = /(?:^|[^\\$])\$(?!\s)(?:[^$\n]*?[^\s\\$]|[^\s\\$])\$(?!\$)/;

export function hasLatexMath(text) {
  if (typeof text !== "string" || text.indexOf("$") === -1) return false;
  return BLOCK_MATH_RE.test(text) || INLINE_MATH_RE.test(text);
}

export function buildReviewDeck(entries) {
  return sortWeakPriorityEntries(entries);
}

export function computeReviewSummary(deck, initialMasteryById = new Map(), ratedById = new Map()) {
  const list = Array.isArray(deck) ? deck : [];
  let newlyMastered = 0;
  let remainingWeak = 0;
  let ratedHardCount = 0;
  let ratedMidCount = 0;
  let ratedEasyCount = 0;
  const weakEntries = [];
  const courseSet = new Set();

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const before = initialMasteryById.has(item.id)
      ? Number(initialMasteryById.get(item.id))
      : Number(item.mastery || 2);
    const hasRated = ratedById.has(item.id);
    const after = hasRated ? Number(ratedById.get(item.id)) : Number(item.mastery || 2);

    courseSet.add(item.courseRepo || item.courseTitle || "未分类课程");
    if (before < 4 && after >= 4) {
      newlyMastered += 1;
    }
    if (after <= 2) {
      remainingWeak += 1;
      weakEntries.push({ ...item, mastery: after });
    }
    if (hasRated) {
      if (after <= 2) ratedHardCount += 1;
      else if (after === 3) ratedMidCount += 1;
      else ratedEasyCount += 1;
    }
  }

  return {
    totalReviewed: list.length,
    newlyMastered,
    remainingWeak,
    ratedHardCount,
    ratedMidCount,
    ratedEasyCount,
    weakEntries,
    courseCount: courseSet.size,
  };
}

const wbScriptPromises = new Map();
let wbKatexLoadPromise = null;

function withTimeout(promise, ms, label = "Operation") {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    timer?.unref?.();
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer != null) clearTimeout(timer);
  });
}

function ensureStylesheetOnce(href) {
  if (typeof document === "undefined" || !document.head) return;
  try {
    if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  } catch {
    // Offline or minimal DOM environment
  }
}

function loadScriptOnce(src, timeoutMs = KATEX_LOAD_TIMEOUT_MS, readyCheck = null) {
  if (typeof readyCheck === "function" && readyCheck()) {
    return Promise.resolve();
  }
  if (wbScriptPromises.has(src)) return wbScriptPromises.get(src);
  if (typeof document === "undefined" || !document.head) {
    return Promise.reject(new Error("DOM unavailable for script loading"));
  }
  const p = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset?.loaded === "1" || (typeof readyCheck === "function" && readyCheck())) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.addEventListener(
      "load",
      () => {
        if (s.dataset) s.dataset.loaded = "1";
        resolve();
      },
      { once: true }
    );
    s.addEventListener(
      "error",
      () => {
        wbScriptPromises.delete(src);
        try {
          s.remove?.();
        } catch {
          // ignore
        }
        reject(new Error(`Failed to load ${src}`));
      },
      { once: true }
    );
    document.head.appendChild(s);
  });
  const tracked =
    timeoutMs > 0
      ? withTimeout(p, timeoutMs, `Script ${src}`).catch((err) => {
          wbScriptPromises.delete(src);
          throw err;
        })
      : p;
  wbScriptPromises.set(src, tracked);
  return tracked;
}

export async function ensureWrongbookKatex() {
  if (typeof window === "undefined") return null;
  ensureStylesheetOnce(KATEX_CSS_URL);
  if (typeof window.renderMathInElement === "function") {
    return window.renderMathInElement;
  }
  if (wbKatexLoadPromise) return wbKatexLoadPromise;
  wbKatexLoadPromise = withTimeout(
    (async () => {
      await loadScriptOnce(KATEX_JS_URL, KATEX_LOAD_TIMEOUT_MS, () => Boolean(window.katex));
      await loadScriptOnce(
        KATEX_AUTORENDER_URL,
        KATEX_LOAD_TIMEOUT_MS,
        () => typeof window.renderMathInElement === "function"
      );
      if (typeof window.renderMathInElement !== "function") {
        throw new Error("KaTeX auto-render failed to initialize");
      }
      return window.renderMathInElement;
    })(),
    KATEX_LOAD_TIMEOUT_MS,
    "KaTeX load"
  ).catch(() => {
    wbKatexLoadPromise = null;
    return null;
  });
  return wbKatexLoadPromise;
}

function buildKatexRuntimeOptions() {
  return {
    delimiters: KATEX_SAFE_OPTIONS.delimiters.map((d) => ({ ...d })),
    throwOnError: false,
    strict: "ignore",
    trust: false,
    ignoredTags: [...KATEX_SAFE_OPTIONS.ignoredTags],
  };
}

export function renderSafeMathInContainer(container, { getToken, expectedToken } = {}) {
  if (!container || typeof container.querySelectorAll !== "function") return Promise.resolve(0);
  const candidates = Array.from(container.querySelectorAll(WB_MATH_TARGET_SELECTOR)).filter(
    (el) => el && el.dataset?.wbMathRendered !== "1" && hasLatexMath(el.textContent || "")
  );
  if (!candidates.length) return Promise.resolve(0);

  const applyRender = (renderMathInElement) => {
    if (typeof renderMathInElement !== "function") return 0;
    if (typeof getToken === "function" && getToken() !== expectedToken) return 0;
    let rendered = 0;
    for (const el of candidates) {
      if (el.isConnected === false) continue;
      if (el.dataset?.wbMathRendered === "1") continue;
      try {
        renderMathInElement(el, buildKatexRuntimeOptions());
        if (el.dataset) el.dataset.wbMathRendered = "1";
        rendered += 1;
      } catch {
        // Safe offline/syntax fallback: preserve escaped text cleanly
      }
    }
    return rendered;
  };

  if (typeof window !== "undefined" && typeof window.renderMathInElement === "function") {
    ensureStylesheetOnce(KATEX_CSS_URL);
    return Promise.resolve(applyRender(window.renderMathInElement));
  }

  return ensureWrongbookKatex()
    .then((renderMathInElement) => applyRender(renderMathInElement))
    .catch(() => 0);
}

function fmtShortTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

export function createWrongbookUI({
  wb,
  auth,
  studyHub,
  getCourses,
  onToast,
  onCopy,
  onJumpToDoc,
  onNavigate,
  onRequestLogin,
  onSyncBodyLock,
}) {
  const uiState = {
    course: "",
    masteryMode: "all",
    tag: "",
    query: "",
    sort: "newest",
    selfTest: false,
    revealedIds: new Set(),

    // Public Share View State (#wrongbook?share=<id>)
    sharedMode: false,
    sharedId: "",
    sharedData: null,

    // Editor State
    editingId: "",
    edMeta: { courseRepo: "", docName: "", docPath: "", sourceType: "manual" },
    edSnipDataUrl: "",
    edMastery: 2,
    edDifficulty: 3,
    edTags: new Set(),
  };

  const reviewState = {
    open: false,
    readOnly: false,
    deck: [],
    initialMasteryById: new Map(),
    ratedById: new Map(),
    index: 0,
    flipped: false,
    done: false,
    busy: false,
  };

  let editorSaving = false;
  let gridMathToken = 0;
  let reviewMathToken = 0;

  function updateSidebarBadge() {
    const badge = $("#badgeWrongbook");
    if (!badge) return;
    const total = wb.getEntries().length;
    badge.textContent = String(total);
  }

  function renderSyncPill() {
    const pill = $("#wbSyncPill");
    const txt = $("#wbSyncText");
    if (!pill || !txt) return;
    const rawSync = wb.getSyncState?.();
    const st =
      typeof rawSync === "string"
        ? rawSync
        : rawSync?.syncState ?? rawSync?.state ?? rawSync?.status ?? "local";
    const authSt = auth?.getState?.();
    const isRemoteMode =
      typeof rawSync === "object" && rawSync && "isRemoteMode" in rawSync
        ? Boolean(rawSync.isRemoteMode)
        : Boolean(authSt?.isRemoteMode);
    const isAuthed =
      typeof rawSync === "object" && rawSync && "isAuthedRemote" in rawSync
        ? Boolean(rawSync.isAuthedRemote)
        : Boolean(authSt?.session);
    pill.classList.remove("is-synced", "is-local", "is-syncing", "is-error");
    if (st === "syncing") {
      pill.classList.add("is-syncing");
      txt.textContent = "正在同步云端 D1…";
      pill.title = "";
    } else if (st === "synced") {
      pill.classList.add("is-synced");
      txt.textContent = "云端 D1 已实时同步";
      pill.title = "";
    } else if (st === "error") {
      pill.classList.add("is-error");
      txt.textContent = "云端暂不可达 · 已存本机";
      pill.title = (typeof rawSync === "object" && rawSync?.lastSyncError) || "";
    } else {
      pill.classList.add("is-local");
      txt.textContent = isRemoteMode && !isAuthed
        ? "本机保存 · 登录后自动云同步"
        : "本机按账号隔离保存";
      pill.title = "";
    }
  }

  function activeSourceList() {
    return uiState.sharedMode ? (uiState.sharedData?.entries || []) : wb.getEntries();
  }

  function getFilteredList() {
    return wb.filterEntries(
      {
        course: uiState.course,
        masteryMode: uiState.masteryMode,
        tag: uiState.tag,
        query: uiState.query,
        sort: uiState.sort,
      },
      activeSourceList()
    );
  }

  function populateCourseDatalist() {
    const dl = $("#wbCourseDatalist");
    if (!dl) return;
    const names = new Set();
    for (const c of getCourses?.() || []) {
      if (c?.title) names.add(c.title);
    }
    for (const e of wb.getEntries()) {
      if (e.courseTitle) names.add(e.courseTitle);
    }
    dl.innerHTML = Array.from(names)
      .slice(0, 60)
      .map((n) => `<option value="${escapeHtml(n)}"></option>`)
      .join("");
  }

  function renderFilterControls(stats) {
    // Course filter dropdown
    const courseSel = $("#wbCourseFilter");
    if (courseSel) {
      const prev = uiState.course;
      const opts = [
        `<option value="">全部课程（${stats.total}）</option>`,
        ...stats.courses.map(
          (c) => `<option value="${escapeHtml(c.key)}">${escapeHtml(c.label)}（${c.count}）</option>`
        ),
      ];
      courseSel.innerHTML = opts.join("");
      courseSel.value = stats.courses.some((c) => c.key === prev) ? prev : "";
      if (courseSel.value !== prev) uiState.course = "";
    }

    // Mastery segmented tabs
    $$("#wbMasteryTabs [data-wb-mastery]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.wbMastery === uiState.masteryMode);
    });

    // Tag filter chips
    const tagBar = $("#wbTagBar");
    if (tagBar) {
      const allTags = [
        `<button type="button" class="wb-tag-filter${!uiState.tag ? " is-active" : ""}" data-wb-tag="">全部标签</button>`,
        ...WB_ERROR_TAGS.map((t) => {
          const cnt = stats.tagCounts?.[t] || 0;
          const active = uiState.tag === t ? " is-active" : "";
          return `<button type="button" class="wb-tag-filter${active}" data-wb-tag="${escapeHtml(t)}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}${cnt ? ` <span>${cnt}</span>` : ""}</button>`;
        }),
      ];
      tagBar.innerHTML = allTags.join("");
    }

    // Self-test toggle state
    const stBtn = $("#wbSelfTestToggle");
    if (stBtn) {
      stBtn.classList.toggle("is-active", uiState.selfTest);
      stBtn.setAttribute("aria-pressed", String(uiState.selfTest));
    }
  }

  function starIconsHtml(entryId, currentMastery, interactive) {
    return [1, 2, 3, 4, 5]
      .map((n) => {
        const filled = n <= currentMastery ? " is-filled" : "";
        const label = `${n} 星：${WB_MASTERY_LABELS[n] || ""}`;
        if (!interactive) {
          return `<span class="wb-star-btn${filled}" title="${escapeHtml(label)}" aria-hidden="true">★</span>`;
        }
        return `<button type="button" class="wb-star-btn${filled}" data-wb-rate-id="${escapeHtml(entryId)}" data-wb-rate-val="${n}" title="点击标记掌握度为 ${escapeHtml(label)}" aria-label="${escapeHtml(label)}">★</button>`;
      })
      .join("");
  }

  function renderCardHtml(e, readOnly) {
    const levelClass = e.mastery <= 2 ? "is-weak" : e.mastery === 3 ? "is-mid" : "is-strong";
    const revealed = !uiState.selfTest || uiState.revealedIds.has(e.id);
    const hasNotes = Boolean(e.thinking || e.summary || e.reflection || e.aiExplanation);
    const canJump = Boolean(e.courseRepo && e.docPath);
    const diffLabel = WB_DIFFICULTY_LABELS[e.difficulty] || `难度 ${e.difficulty}`;
    const masteryLabel = WB_MASTERY_LABELS[e.mastery] || `${e.mastery} 星`;

    const tagsHtml = (e.errorTags || [])
      .map((t) => `<span class="wb-tag" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`)
      .join("");

    const notesHtml = hasNotes
      ? `
      <div class="wb-card-notes">
        ${e.thinking ? `<div class="wb-note-block wb-note-block--thinking"><strong>解题思路</strong><p>${escapeHtml(e.thinking)}</p></div>` : ""}
        ${e.summary ? `<div class="wb-note-block wb-note-block--summary"><strong>方法总结</strong><p>${escapeHtml(e.summary)}</p></div>` : ""}
        ${e.reflection ? `<div class="wb-note-block wb-note-block--reflection"><strong>避坑感悟</strong><p>${escapeHtml(e.reflection)}</p></div>` : ""}
        ${
          e.aiExplanation
            ? `<details class="wb-ai-collapse"><summary>查看 AI 助教精讲留存</summary><div class="wb-ai-body">${escapeHtml(e.aiExplanation)}</div></details>`
            : ""
        }
        ${
          uiState.selfTest && !revealed
            ? `<button type="button" class="wb-reveal-curtain" data-wb-reveal="${escapeHtml(e.id)}"><span class="wb-reveal-pill">自测隐藏中 · 点击核对思路、总结与感悟</span></button>`
            : uiState.selfTest && revealed
              ? `<button type="button" class="wb-rehide-btn" data-wb-reveal="${escapeHtml(e.id)}">重新遮住思路</button>`
              : ""
        }
      </div>`
      : `<p class="wb-card-notes-empty muted-small">暂未填写思路与总结${readOnly ? "" : "，点下方「精修编辑」补充你的解题心得。"}</p>`;

    return `
      <article class="wb-card ${levelClass}${revealed ? " is-revealed" : ""}" data-wb-id="${escapeHtml(e.id)}">
        <div class="wb-card-head">
          <div class="wb-card-head-left">
            <span class="wb-course-badge">${escapeHtml(e.courseTitle || e.courseRepo || "通用课程")}</span>
            ${
              canJump
                ? `<button type="button" class="wb-source-link" data-wb-jump-repo="${escapeHtml(e.courseRepo)}" data-wb-jump-path="${escapeHtml(e.docPath)}" data-wb-jump-page="${e.docPage || 1}" title="跳回原文档第 ${e.docPage || 1} 页">
                    <span>${escapeHtml(e.docName || "查看原卷")} · P${e.docPage || 1}</span>
                    <span aria-hidden="true">↗</span>
                  </button>`
                : e.docName
                  ? `<span class="wb-source-plain">${escapeHtml(e.docName)}${e.docPage ? ` · P${e.docPage}` : ""}</span>`
                  : ""
            }
          </div>
          <div class="wb-stars" title="当前掌握度：${escapeHtml(masteryLabel)}">
            ${starIconsHtml(e.id, e.mastery, !readOnly)}
          </div>
        </div>

        <h3 class="wb-card-title">${escapeHtml(e.title || "未命名错题")}</h3>

        ${
          e.snipDataUrl
            ? `<button type="button" class="wb-card-snip" data-wb-zoom-id="${escapeHtml(e.id)}" title="点击放大查看高清原题">
                <img src="${e.snipDataUrl}" alt="${escapeHtml(e.title || "错题截图")}" loading="lazy" />
                <span class="wb-snip-zoom-hint">点击放大</span>
              </button>`
            : ""
        }

        <div class="wb-card-meta">
          <span class="wb-diff-badge" data-diff="${e.difficulty}">难度 · ${escapeHtml(diffLabel)}</span>
          <span class="wb-mastery-chip ${levelClass}">${e.mastery}★ ${escapeHtml(masteryLabel)}</span>
          ${tagsHtml}
        </div>

        ${notesHtml}

        <div class="wb-card-foot">
          <span class="wb-card-time">${fmtShortTime(e.updatedAt || e.createdAt)}</span>
          <div class="wb-card-actions">
            ${
              !readOnly
                ? `<button type="button" class="wb-card-btn" data-wb-edit="${escapeHtml(e.id)}">精修编辑</button>
                   <button type="button" class="wb-card-btn wb-card-btn--ai" data-wb-ai-one="${escapeHtml(e.id)}">AI 提炼</button>
                   <button type="button" class="wb-card-btn wb-card-btn--danger" data-wb-del="${escapeHtml(e.id)}">删除</button>`
                : canJump
                  ? `<button type="button" class="wb-card-btn" data-wb-jump-repo="${escapeHtml(e.courseRepo)}" data-wb-jump-path="${escapeHtml(e.docPath)}" data-wb-jump-page="${e.docPage || 1}">打开原文档</button>`
                  : ""
            }
          </div>
        </div>
      </article>
    `;
  }

  function render() {
    updateSidebarBadge();
    renderSyncPill();

    const sharedBanner = $("#wbSharedBanner");
    const ownHero = $("#wbOwnHero");
    if (sharedBanner) sharedBanner.hidden = !uiState.sharedMode;
    if (ownHero) ownHero.hidden = uiState.sharedMode;

    if (uiState.sharedMode && uiState.sharedData) {
      const s = uiState.sharedData;
      if ($("#wbSharedTitle")) $("#wbSharedTitle").textContent = s.title || "A 院同学分享错题集";
      if ($("#wbSharedDesc")) {
        $("#wbSharedDesc").textContent = s.description || "由 A 院同学公开分享的脱敏错题笔记，可直接自测或打印复习。";
      }
      if ($("#wbSharedMeta")) {
        $("#wbSharedMeta").innerHTML = `
          <span class="wb-shared-author">整理者：${escapeHtml(s.authorLabel || "A院同学")}</span>
          <span class="wb-shared-stat">共 ${s.entryCount || (s.entries || []).length} 题</span>
          <span class="wb-shared-stat">浏览 ${s.viewCount || 0} 次</span>
          <span class="wb-shared-stat">克隆 ${s.cloneCount || 0} 次</span>
        `;
      }
      const cloneBtn = $("#wbCloneShareBtn");
      if (cloneBtn) {
        cloneBtn.hidden = s.allowClone === false;
      }
    }

    const src = activeSourceList();
    const stats = wb.getStats(src);
    if ($("#wbKpiTotal")) $("#wbKpiTotal").textContent = String(stats.total);
    if ($("#wbKpiWeak")) $("#wbKpiWeak").textContent = String(stats.weakCount);
    if ($("#wbKpiStrong")) $("#wbKpiStrong").textContent = String(stats.strongCount);
    if ($("#wbKpiCourses")) $("#wbKpiCourses").textContent = String(stats.courseCount);

    renderFilterControls(stats);

    const list = getFilteredList();
    syncReviewStartButtons(list.length, src.length);

    const grid = $("#wbGrid");
    const empty = $("#wbEmpty");
    if (!grid) return;

    grid.classList.toggle("is-self-test", uiState.selfTest);
    if (!list.length) {
      grid.innerHTML = "";
      if (empty) {
        empty.hidden = false;
        const h3 = empty.querySelector("h3");
        if (h3) {
          h3.textContent = src.length
            ? "当前筛选条件下没有匹配的错题"
            : uiState.sharedMode
              ? "该分享链接暂无错题内容"
              : "还没有收录错题，3 秒开始打造你的专属错题本";
        }
      }
      return;
    }

    if (empty) empty.hidden = true;
    grid.innerHTML = list.map((e) => renderCardHtml(e, uiState.sharedMode)).join("");
    const mathToken = ++gridMathToken;
    void renderSafeMathInContainer(grid, {
      getToken: () => gridMathToken,
      expectedToken: mathToken,
    });
  }

  /* ---------- Active-Recall Flashcard Review Mode ---------- */
  function syncSingleReviewStartBtn(container, id, insertAfterSelector, filteredCount, sourceCount) {
    if (!container) return;
    let btn = container.querySelector(`#${id}`);
    if (!btn && typeof document !== "undefined") {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = id;
      btn.className = "wb-review-start-btn";
      btn.dataset.wbStartReview = "1";
      btn.addEventListener("click", () => openReview());
      const anchor = insertAfterSelector ? container.querySelector(insertAfterSelector) : null;
      if (anchor && anchor.parentNode === container) {
        anchor.insertAdjacentElement("afterend", btn);
      } else {
        container.appendChild(btn);
      }
    }
    if (!btn) return;
    if (filteredCount > 0) {
      btn.textContent = `✦ 闪卡刷题复习 (${filteredCount} 题)`;
      btn.disabled = false;
      btn.title = "优先按掌握度从低到高刷当前错题（支持 Space / 1 / 2 / 3 / ← / → 快捷键）";
    } else if (sourceCount > 0) {
      btn.textContent = `✦ 闪卡刷题复习 (全部 ${sourceCount} 题)`;
      btn.disabled = false;
      btn.title = "当前筛选为 0 题，点击将复习全部错题（薄弱题优先）";
    } else {
      btn.textContent = "✦ 闪卡刷题复习 (0 题)";
      btn.disabled = true;
      btn.title = "先收录错题即可开启闪卡刷题复习";
    }
  }

  function syncReviewStartButtons(filteredCount, sourceCount) {
    const heroActions = $("#view-wrongbook .wb-hero-actions") || $(".wb-hero-actions");
    const sharedActions = $("#view-wrongbook .wb-shared-actions") || $(".wb-shared-actions");
    syncSingleReviewStartBtn(heroActions, "wbStartReviewBtn", "#wbNewBtn", filteredCount, sourceCount);
    syncSingleReviewStartBtn(sharedActions, "wbSharedReviewBtn", "#wbCloneShareBtn", filteredCount, sourceCount);
  }

  function isReviewOpen() {
    const modal = $("#wbReviewModal");
    return Boolean(reviewState.open && modal && !modal.hidden);
  }

  function isLightboxOpen() {
    const lb = $("#wbLightbox");
    return Boolean(lb && !lb.hidden);
  }

  function isModalAboveReviewOpen() {
    if (isLightboxOpen()) return true;
    const shortcuts = $("#shortcutsModal");
    if (shortcuts && !shortcuts.hidden) return true;
    return false;
  }

  function ensureReviewModalDom() {
    if (typeof document === "undefined" || !document.body) {
      return { backdrop: null, modal: null };
    }
    let backdrop = $("#wbReviewBackdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "wbReviewBackdrop";
      backdrop.className = "modal-backdrop wb-backdrop wb-review-backdrop";
      backdrop.hidden = true;
      backdrop.addEventListener("click", () => closeReview());
      document.body.appendChild(backdrop);
    }

    let modal = $("#wbReviewModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "wbReviewModal";
      modal.className = "modal-shell wb-modal-shell wb-review-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "wbReviewModalTitle");
      modal.hidden = true;
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          closeReview();
          return;
        }
        const closeBtn = e.target.closest?.("#wbReviewCloseBtn, [data-wb-review-close]");
        if (closeBtn) {
          closeReview();
          return;
        }
        const flipBtn = e.target.closest?.("[data-wb-review-flip]");
        if (flipBtn) {
          toggleReviewFlip();
          return;
        }
        const rateBtn = e.target.closest?.("[data-wb-review-rate]");
        if (rateBtn) {
          const val = Number(rateBtn.dataset.wbReviewRate);
          if (val >= 1 && val <= 5) void rateCurrentCard(val);
          return;
        }
        const prevBtn = e.target.closest?.("[data-wb-review-prev]");
        if (prevBtn) {
          goPrevReviewCard();
          return;
        }
        const nextBtn = e.target.closest?.("[data-wb-review-next]");
        if (nextBtn) {
          goNextReviewCard();
          return;
        }
        const zoomBtn = e.target.closest?.("[data-wb-review-zoom]");
        if (zoomBtn) {
          const current = reviewState.deck[reviewState.index];
          if (current?.snipDataUrl) openLightbox(current.snipDataUrl, current.title || "");
          return;
        }
        const retryWeakBtn = e.target.closest?.("[data-wb-review-retry-weak]");
        if (retryWeakBtn) {
          const summary = computeReviewSummary(
            reviewState.deck,
            reviewState.initialMasteryById,
            reviewState.ratedById
          );
          if (summary.weakEntries.length) {
            openReview({ entries: summary.weakEntries, readOnly: reviewState.readOnly });
          } else {
            onToast?.("当前已没有薄弱题啦！");
          }
          return;
        }
        const restartBtn = e.target.closest?.("[data-wb-review-restart]");
        if (restartBtn) {
          const refreshed = reviewState.deck.map((item) => {
            if (!reviewState.readOnly) {
              const latest = wb.getEntry?.(item.id);
              if (latest) return latest;
            }
            const rated = reviewState.ratedById.get(item.id);
            return rated ? { ...item, mastery: rated } : item;
          });
          openReview({ entries: refreshed, readOnly: reviewState.readOnly });
        }
      });
      document.body.appendChild(modal);
    }

    return { backdrop, modal };
  }

  function renderReviewModal() {
    const modal = $("#wbReviewModal");
    if (!modal || !reviewState.open) return;

    const total = reviewState.deck.length;
    if (!total) {
      closeReview();
      return;
    }

    const isDone = reviewState.done || reviewState.index >= total;
    const progressPct = isDone ? 100 : Math.max(4, Math.round(((reviewState.index + 1) / total) * 100));
    const headProgressText = isDone
      ? `复习战报 · 共 ${total} 题`
      : `第 ${reviewState.index + 1} / ${total} 题`;

    let bodyHtml = "";
    let footHtml = "";

    if (isDone) {
      const summary = computeReviewSummary(
        reviewState.deck,
        reviewState.initialMasteryById,
        reviewState.ratedById
      );
      const allCleared = !reviewState.readOnly && summary.remainingWeak === 0;
      const ratedTotal = summary.ratedHardCount + summary.ratedMidCount + summary.ratedEasyCount;

      bodyHtml = `
        <div class="wb-review-done">
          <div class="wb-review-done-icon" aria-hidden="true">${allCleared ? "★" : "✦"}</div>
          <h3>${
            reviewState.readOnly
              ? "本轮公享错题自测完成！"
              : allCleared
                ? "太棒了！本轮薄弱错题已全部攻克！"
                : "本轮闪卡刷题复习完成！"
          }</h3>
          <p>${
            reviewState.readOnly
              ? "可将这套优质错题一键克隆到你的个人错题本，随时追踪掌握度。"
              : ratedTotal > 0
                ? `本轮评估：还没会 ${summary.ratedHardCount} 题 · 有点印象 ${summary.ratedMidCount} 题 · 彻底吃透 ${summary.ratedEasyCount} 题`
                : "主动回忆能显著提升考场检索速度，建议考前重点回刷薄弱题。"
          }</p>
          <div class="wb-review-done-stats">
            <div class="wb-review-stat">
              <strong>${summary.totalReviewed}</strong>
              <span>共复习（题）</span>
            </div>
            <div class="wb-review-stat wb-review-stat--easy">
              <strong>${reviewState.readOnly ? summary.courseCount : summary.newlyMastered}</strong>
              <span>${reviewState.readOnly ? "涉及课程（门）" : "新吃透（题）"}</span>
            </div>
            <div class="wb-review-stat wb-review-stat--weak">
              <strong>${summary.remainingWeak}</strong>
              <span>剩余薄弱题（≤2★）</span>
            </div>
          </div>
          <div class="wb-review-done-actions">
            ${
              !reviewState.readOnly && summary.weakEntries.length > 0
                ? `<button type="button" class="btn-primary" data-wb-review-retry-weak="1">再刷一遍薄弱题 (${summary.weakEntries.length} 题)</button>`
                : ""
            }
            <button type="button" class="${
              !reviewState.readOnly && summary.weakEntries.length > 0 ? "btn-soft" : "btn-primary"
            }" data-wb-review-restart="1">${reviewState.readOnly ? "再看一遍" : "再刷一遍本组"}</button>
            <button type="button" class="btn-soft" data-wb-review-close="1">${
              reviewState.readOnly ? "返回错题集" : "返回错题本"
            }</button>
          </div>
        </div>
      `;
    } else {
      const e = reviewState.deck[reviewState.index];
      const curMastery = reviewState.ratedById.has(e.id) ? reviewState.ratedById.get(e.id) : e.mastery;
      const levelClass = curMastery <= 2 ? "is-weak" : curMastery === 3 ? "is-mid" : "is-strong";
      const masteryLabel = WB_MASTERY_LABELS[curMastery] || `${curMastery} 星`;
      const diffLabel = WB_DIFFICULTY_LABELS[e.difficulty] || `难度 ${e.difficulty}`;
      const tagsHtml = (e.errorTags || [])
        .map((t) => `<span class="wb-tag" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`)
        .join("");
      const hasNotes = Boolean(e.thinking || e.summary || e.reflection || e.aiExplanation);

      const backBlocks = [];
      if (e.thinking) {
        backBlocks.push(
          `<div class="wb-review-note"><span class="wb-review-note-label">解题思路</span><div class="wb-review-note-body">${escapeHtml(e.thinking)}</div></div>`
        );
      }
      if (e.summary) {
        backBlocks.push(
          `<div class="wb-review-note wb-review-note--sum"><span class="wb-review-note-label">方法总结</span><div class="wb-review-note-body">${escapeHtml(e.summary)}</div></div>`
        );
      }
      if (e.reflection) {
        backBlocks.push(
          `<div class="wb-review-note wb-review-note--ref"><span class="wb-review-note-label">避坑感悟</span><div class="wb-review-note-body">${escapeHtml(e.reflection)}</div></div>`
        );
      }
      if (e.aiExplanation) {
        backBlocks.push(
          `<div class="wb-review-note wb-review-note--ai"><span class="wb-review-note-label">AI 助教精讲留存</span><div class="wb-review-ai-body">${escapeHtml(e.aiExplanation)}</div></div>`
        );
      }

      const backHtml = reviewState.flipped
        ? `
          <div class="wb-review-back is-revealed">
            ${
              hasNotes
                ? backBlocks.join("")
                : `<p class="wb-card-notes-empty muted-small">本题暂未填写思路、总结与感悟${
                    reviewState.readOnly ? "。" : "，复习完后可回错题本点「精修编辑」补充。"
                  }</p>`
            }
          </div>
        `
        : "";

      bodyHtml = `
        <div class="wb-review-front">
          <div class="wb-review-meta">
            <div class="wb-review-badges">
              <span class="wb-course-badge">${escapeHtml(e.courseTitle || e.courseRepo || "通用课程")}</span>
              ${
                e.docName
                  ? `<span class="wb-source-plain">${escapeHtml(e.docName)}${e.docPage ? ` · P${e.docPage}` : ""}</span>`
                  : ""
              }
            </div>
            <div class="wb-review-stars" title="当前掌握度：${escapeHtml(masteryLabel)}">
              <span aria-hidden="true">${"★".repeat(curMastery)}${"☆".repeat(5 - curMastery)}</span>
              <span class="wb-mastery-chip ${levelClass}">${curMastery}★ ${escapeHtml(masteryLabel)}</span>
            </div>
          </div>

          <h3 class="wb-review-title">${escapeHtml(e.title || "未命名错题")}</h3>

          ${
            e.snipDataUrl
              ? `<button type="button" class="wb-card-snip wb-review-snip wb-review-img-wrap" data-wb-review-zoom="1" title="点击放大查看高清原题">
                  <img class="wb-review-img" src="${e.snipDataUrl}" alt="${escapeHtml(e.title || "错题截图")}" />
                  <span class="wb-snip-zoom-hint">点击放大查看高清原题</span>
                </button>`
              : ""
          }

          <div class="wb-card-meta">
            <span class="wb-diff-badge" data-diff="${e.difficulty}">难度 · ${escapeHtml(diffLabel)}</span>
            ${tagsHtml}
          </div>

          ${
            !reviewState.flipped
              ? `<button type="button" class="wb-review-flip-btn" id="wbReviewFlipBtn" data-wb-review-flip="1">
                  <span>显示思路、总结与感悟（Space）</span>
                </button>`
              : ""
          }
        </div>
        ${backHtml}
      `;

      if (reviewState.readOnly) {
        footHtml = `
          <div class="wb-review-rate-bar is-readonly" role="group" aria-label="公享错题切换">
            <button type="button" data-wb-review-prev="1"${reviewState.index === 0 ? " disabled" : ""}>
              <span>← 上一题</span>
              <small>按 ←</small>
            </button>
            <button type="button" data-wb-review-next="1">
              <span>${reviewState.index + 1 >= total ? "完成自测 ✓" : "下一题 →"}</span>
              <small>按 →</small>
            </button>
          </div>
          <div class="wb-review-kbd-hint">快捷键：Space 显示/收起解析 · ← / → 切题 · Esc 关闭</div>
        `;
      } else if (reviewState.flipped) {
        const disabledAttr = reviewState.busy ? " disabled" : "";
        footHtml = `
          <div class="wb-review-rate-bar" role="group" aria-label="评估本题掌握程度">
            <button type="button" class="wb-rate-hard" data-wb-review-rate="1"${disabledAttr}>
              <span>还没会 (1★)</span>
              <small>重点二刷 · 按 1</small>
            </button>
            <button type="button" class="wb-rate-mid" data-wb-review-rate="3"${disabledAttr}>
              <span>有点印象 (3★)</span>
              <small>继续巩固 · 按 2</small>
            </button>
            <button type="button" class="wb-rate-easy" data-wb-review-rate="5"${disabledAttr}>
              <span>彻底吃透 (5★)</span>
              <small>已掌握 · 按 3</small>
            </button>
          </div>
          <div class="wb-review-kbd-hint">快捷键：Space 收起 · 1 / 2 / 3 立即评分并切下一题 · ← / → 切题 · Esc 关闭</div>
        `;
      } else {
        footHtml = `
          <div class="wb-review-rate-bar wb-review-rate-bar--nav" role="group" aria-label="题目切换">
            <button type="button" data-wb-review-prev="1"${reviewState.index === 0 ? " disabled" : ""}>
              <span>← 上一题</span>
              <small>按 ←</small>
            </button>
            <button type="button" data-wb-review-next="1">
              <span>${reviewState.index + 1 >= total ? "结束本轮 →" : "跳过此题 →"}</span>
              <small>按 →</small>
            </button>
          </div>
          <div class="wb-review-kbd-hint">先尝试独立回忆，按 Space 显示思路与总结 · ← / → 切题 · Esc 关闭</div>
        `;
      }
    }

    modal.innerHTML = `
      <div class="modal-card wb-review-card${reviewState.flipped ? " is-flipped" : ""}${isDone ? " is-done" : ""}" tabindex="-1">
        <div class="wb-review-head">
          <div class="wb-review-head-left">
            <h3 id="wbReviewModalTitle">${reviewState.readOnly ? "公享错题集 · 闪卡自测" : "闪卡刷题复习"}</h3>
            <span class="wb-review-counter">${escapeHtml(headProgressText)}</span>
          </div>
          <button type="button" id="wbReviewCloseBtn" class="wb-modal-close" aria-label="关闭闪卡复习">×</button>
        </div>

        <div class="wb-review-progress" role="progressbar" aria-label="复习进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPct}">
          <div class="wb-review-bar" style="width:${progressPct}%"></div>
        </div>

        <div class="wb-review-body">
          ${bodyHtml}
        </div>
        ${footHtml}
      </div>
    `;

    const token = ++reviewMathToken;
    void renderSafeMathInContainer(modal, {
      getToken: () => reviewMathToken,
      expectedToken: token,
    });
  }

  function openReview(entriesOrOpts = null) {
    let candidates = null;
    let isReadOnly = Boolean(uiState.sharedMode);

    if (Array.isArray(entriesOrOpts)) {
      candidates = entriesOrOpts;
    } else if (entriesOrOpts && typeof entriesOrOpts === "object") {
      if (Array.isArray(entriesOrOpts.entries)) candidates = entriesOrOpts.entries;
      if (typeof entriesOrOpts.readOnly === "boolean") isReadOnly = entriesOrOpts.readOnly;
    }

    if (!candidates) {
      const filtered = getFilteredList();
      candidates = filtered.length ? filtered : activeSourceList();
    }

    const deck = buildReviewDeck(candidates);
    if (!deck.length) {
      onToast?.(
        isReadOnly
          ? "该分享错题集暂无可复习的题目"
          : "错题本暂无可复习题目，先收录几道错题吧"
      );
      return false;
    }

    const { backdrop, modal } = ensureReviewModalDom();
    if (!modal) return false;

    reviewState.open = true;
    reviewState.readOnly = isReadOnly;
    reviewState.deck = deck;
    reviewState.initialMasteryById = new Map(deck.map((e) => [e.id, e.mastery]));
    reviewState.ratedById = new Map();
    reviewState.index = 0;
    reviewState.flipped = false;
    reviewState.done = false;
    reviewState.busy = false;

    modal.hidden = false;
    if (backdrop) backdrop.hidden = false;
    onSyncBodyLock?.();
    if (typeof document !== "undefined" && document.body) {
      document.body.style.overflow = "hidden";
    }

    renderReviewModal();
    const card = modal.querySelector?.(".wb-review-card");
    card?.focus?.();
    return true;
  }

  function closeReview() {
    if (!reviewState.open && (!$("#wbReviewModal") || $("#wbReviewModal").hidden)) return false;
    reviewState.open = false;
    reviewState.busy = false;
    const modal = $("#wbReviewModal");
    const backdrop = $("#wbReviewBackdrop");
    if (modal) modal.hidden = true;
    if (backdrop) backdrop.hidden = true;
    onSyncBodyLock?.();
    return true;
  }

  function toggleReviewFlip() {
    if (!isReviewOpen() || reviewState.done) return;
    reviewState.flipped = !reviewState.flipped;
    renderReviewModal();
    if (reviewState.flipped) {
      const back = $("#wbReviewModal")?.querySelector?.(".wb-review-back");
      back?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
    }
  }

  function goPrevReviewCard() {
    if (!isReviewOpen() || reviewState.busy) return;
    if (reviewState.done) {
      reviewState.done = false;
      reviewState.index = Math.max(0, reviewState.deck.length - 1);
      reviewState.flipped = false;
      renderReviewModal();
      return;
    }
    if (reviewState.index <= 0) return;
    reviewState.index -= 1;
    reviewState.flipped = false;
    renderReviewModal();
    const body = $("#wbReviewModal")?.querySelector?.(".wb-review-body");
    if (body) body.scrollTop = 0;
  }

  function goNextReviewCard() {
    if (!isReviewOpen() || reviewState.busy || reviewState.done) return;
    if (reviewState.index + 1 >= reviewState.deck.length) {
      reviewState.done = true;
      reviewState.flipped = false;
      renderReviewModal();
      return;
    }
    reviewState.index += 1;
    reviewState.flipped = false;
    renderReviewModal();
    const body = $("#wbReviewModal")?.querySelector?.(".wb-review-body");
    if (body) body.scrollTop = 0;
  }

  async function rateCurrentCard(mastery) {
    if (!isReviewOpen() || reviewState.readOnly || reviewState.done || reviewState.busy) return false;
    const entry = reviewState.deck[reviewState.index];
    if (!entry) return false;

    const cleanMastery = Math.max(1, Math.min(5, Math.round(Number(mastery) || 3)));
    reviewState.busy = true;
    renderReviewModal();
    try {
      const updated = await wb.updateEntry(entry.id, { mastery: cleanMastery });
      if (!updated) {
        onToast?.("当前错题已变更或切换了账号，未保存本次评分");
        return false;
      }
      reviewState.ratedById.set(entry.id, cleanMastery);
      entry.mastery = cleanMastery;
      onToast?.(`已标记「${WB_MASTERY_LABELS[cleanMastery] || `${cleanMastery}★`}」(${cleanMastery}★)`);

      if (reviewState.index + 1 >= reviewState.deck.length) {
        reviewState.done = true;
        reviewState.flipped = false;
      } else {
        reviewState.index += 1;
        reviewState.flipped = false;
      }
      return true;
    } catch (err) {
      onToast?.(`更新掌握度失败：${err.message}`);
      return false;
    } finally {
      reviewState.busy = false;
      if (isReviewOpen()) {
        renderReviewModal();
        const body = $("#wbReviewModal")?.querySelector?.(".wb-review-body");
        if (body) body.scrollTop = 0;
      }
    }
  }

  /* ---------- Editor Modal ---------- */
  function renderEditorRaters() {
    const mWrap = $("#wbEdMasteryStars");
    if (mWrap) {
      mWrap.innerHTML = [1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="wb-rater-btn${n <= uiState.edMastery ? " is-filled" : ""}" data-ed-mastery="${n}" aria-label="${n} 星">★</button>`
        )
        .join("");
    }
    if ($("#wbEdMasteryLabel")) {
      $("#wbEdMasteryLabel").textContent = `${uiState.edMastery}★ ${WB_MASTERY_LABELS[uiState.edMastery] || ""}`;
    }

    const dWrap = $("#wbEdDiffStars");
    if (dWrap) {
      dWrap.innerHTML = [1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="wb-rater-btn wb-rater-btn--diff${n <= uiState.edDifficulty ? " is-active" : ""}" data-ed-diff="${n}" aria-label="难度 ${n}">${n}</button>`
        )
        .join("");
    }
    if ($("#wbEdDiffLabel")) {
      $("#wbEdDiffLabel").textContent = WB_DIFFICULTY_LABELS[uiState.edDifficulty] || `${uiState.edDifficulty}`;
    }
  }

  function renderEditorTags() {
    const wrap = $("#wbEdTagPicker");
    if (!wrap) return;
    wrap.innerHTML = WB_ERROR_TAGS.map((t) => {
      const sel = uiState.edTags.has(t);
      return `<button type="button" class="wb-tag-pick${sel ? " is-selected" : ""}" data-ed-tag="${escapeHtml(t)}" data-tag="${escapeHtml(t)}" aria-pressed="${sel}">${escapeHtml(t)}</button>`;
    }).join("");
  }

  function syncEditorImagePreview() {
    const zone = $("#wbPasteZone");
    const img = $("#wbEditorImg");
    const ph = $("#wbPastePlaceholder");
    const clr = $("#wbClearImgBtn");
    const has = Boolean(uiState.edSnipDataUrl);
    if (zone) zone.classList.toggle("has-image", has);
    if (img) {
      img.hidden = !has;
      img.src = has ? uiState.edSnipDataUrl : "";
    }
    if (ph) ph.hidden = has;
    if (clr) clr.hidden = !has;
  }

  function openEditor(prefill = {}) {
    const modal = $("#wbEditorModal");
    const backdrop = $("#wbEditorBackdrop");
    if (!modal) return;

    populateCourseDatalist();

    const isEdit = Boolean(prefill.id && wb.getEntry(prefill.id));
    const base = isEdit ? wb.getEntry(prefill.id) : prefill;

    uiState.editingId = isEdit ? base.id : "";
    uiState.edMeta = {
      courseRepo: base.courseRepo || base.repo || "",
      docName: base.docName || "",
      docPath: base.docPath || "",
      sourceType: base.sourceType || (base.snipDataUrl ? "pdf" : "manual"),
    };
    uiState.edSnipDataUrl = base.snipDataUrl || "";
    uiState.edMastery = Math.max(1, Math.min(5, Number(base.mastery || 2)));
    uiState.edDifficulty = Math.max(1, Math.min(5, Number(base.difficulty || 3)));
    uiState.edTags = new Set(Array.isArray(base.errorTags) ? base.errorTags : []);

    if ($("#wbEditorTitle")) $("#wbEditorTitle").textContent = isEdit ? "精修编辑错题" : "收录到我的错题本";
    if ($("#wbEdTitle")) $("#wbEdTitle").value = base.title || "";
    if ($("#wbEdCourse")) $("#wbEdCourse").value = base.courseTitle || base.course || base.courseRepo || "";
    if ($("#wbEdPage")) $("#wbEdPage").value = String(base.docPage || base.page || 1);
    if ($("#wbEdThinking")) $("#wbEdThinking").value = base.thinking || "";
    if ($("#wbEdSummary")) $("#wbEdSummary").value = base.summary || "";
    if ($("#wbEdReflection")) $("#wbEdReflection").value = base.reflection || "";
    if ($("#wbAiDraftStatus")) $("#wbAiDraftStatus").textContent = "";

    const aiDet = $("#wbEdAiDetails");
    const aiTxt = $("#wbEdAiText");
    if (aiTxt) aiTxt.value = base.aiExplanation || "";
    if (aiDet) {
      aiDet.hidden = !base.aiExplanation;
      aiDet.open = Boolean(base.aiExplanation);
    }

    const srcHint = $("#wbEdSourceHint");
    if (srcHint) {
      if (uiState.edMeta.docName) {
        srcHint.hidden = false;
        srcHint.textContent = `关联原文档：${uiState.edMeta.docName}${uiState.edMeta.sourceType === "office" ? "（看 PPT 时可截屏后直接在此 Ctrl+V 粘贴）" : ""}`;
      } else {
        srcHint.hidden = true;
      }
    }

    syncEditorImagePreview();
    renderEditorRaters();
    renderEditorTags();

    const saveBtn = $("#wbEditorSaveBtn");
    if (saveBtn) {
      saveBtn.title = "快捷键：Ctrl+Enter / Cmd+Enter 快速保存";
    }

    modal.hidden = false;
    if (backdrop) backdrop.hidden = false;
    modal.scrollTop = 0;
    const editorCard = modal.querySelector?.(".wb-editor-card");
    if (editorCard) editorCard.scrollTop = 0;
    onSyncBodyLock?.();
    if (typeof window !== "undefined" && window.innerWidth > 760) {
      window.setTimeout(() => $("#wbEdTitle")?.focus(), 40);
    }
  }

  function closeEditor() {
    const modal = $("#wbEditorModal");
    const backdrop = $("#wbEditorBackdrop");
    if (modal) modal.hidden = true;
    if (backdrop) backdrop.hidden = true;
    onSyncBodyLock?.();
  }

  async function attachImageBlob(blob) {
    if (!blob) return;
    try {
      const compressed = await blobToCompressedDataUrl(blob);
      uiState.edSnipDataUrl = compressed;
      syncEditorImagePreview();
      onToast?.("已自动高清压缩并载入题目截图");
    } catch (err) {
      onToast?.(`图片处理失败：${err.message}`);
    }
  }

  /* ---------- Share & Export Modal ---------- */
  function getExportScopeMode() {
    return document.querySelector('input[name="wbShareScope"]:checked')?.value || "filtered";
  }

  function getExportScopeEntries() {
    if (getExportScopeMode() === "all") return activeSourceList();
    return getFilteredList();
  }

  function emptyScopeNotice(action = "export") {
    if (getExportScopeMode() === "filtered") {
      return "当前筛选结果为 0 题，请放宽筛选或切为「全部错题」";
    }
    return action === "share" ? "当前没有可分享的错题" : "当前没有可导出的错题";
  }

  async function renderShareHistory() {
    const listEl = $("#wbShareHistoryList");
    if (!listEl) return;
    const authSt = auth?.getState?.();
    if (!authSt?.isRemoteMode || !authSt?.session) {
      listEl.innerHTML = `<p class="muted-small">登录后可查看和管理你创建的云端只读分享链接（未登录仍可使用左侧「下载 / 打印」与「含图分享包」）。</p>`;
      return;
    }
    listEl.innerHTML = `<p class="muted-small">正在加载云端分享记录…</p>`;
    try {
      const shares = await wb.listMyShares();
      if (!shares.length) {
        listEl.innerHTML = `<p class="muted-small">还没有生成过云端分享链接。</p>`;
        return;
      }
      listEl.innerHTML = shares
        .map((s) => {
          const url = wb.buildShareUrl(s.shareId);
          return `
            <div class="wb-share-item">
              <div class="wb-share-item-main">
                <strong>${escapeHtml(s.title)}</strong>
                <small>${s.entryCount} 题 · 浏览 ${s.viewCount} · 克隆 ${s.cloneCount} · ${fmtShortTime(s.createdAt)}</small>
              </div>
              <div class="wb-share-item-btns">
                <button type="button" class="btn-soft btn-xs" data-wb-copy-url="${escapeHtml(url)}">复制链接</button>
                <button type="button" class="btn-danger-ghost btn-xs" data-wb-del-share="${escapeHtml(s.shareId)}">撤销</button>
              </div>
            </div>
          `;
        })
        .join("");
    } catch (err) {
      listEl.innerHTML = `<p class="muted-small">加载失败：${escapeHtml(err.message)}</p>`;
    }
  }

  function openShareModal(defaultTab = "export") {
    const modal = $("#wbShareModal");
    const backdrop = $("#wbShareBackdrop");
    if (!modal) return;

    const allCnt = activeSourceList().length;
    const filtCnt = getFilteredList().length;
    if ($("#wbScopeAllCnt")) $("#wbScopeAllCnt").textContent = String(allCnt);
    if ($("#wbScopeFilteredCnt")) $("#wbScopeFilteredCnt").textContent = String(filtCnt);

    if ($("#wbShareTitleInput") && !$("#wbShareTitleInput").value.trim()) {
      const courseLabel = uiState.course
        ? ($("#wbCourseFilter")?.selectedOptions?.[0]?.textContent || "").replace(/（\d+）$/, "")
        : "";
      $("#wbShareTitleInput").value = courseLabel
        ? `${courseLabel} · 个人错题精编`
        : "AIAADC 个人错题复盘笔记";
    }
    if ($("#wbShareAuthorInput") && !$("#wbShareAuthorInput").value.trim()) {
      $("#wbShareAuthorInput").value = "A院同学";
    }
    if ($("#wbShareResultBox")) $("#wbShareResultBox").hidden = true;

    setShareModalTab(defaultTab);
    modal.hidden = false;
    if (backdrop) backdrop.hidden = false;
    onSyncBodyLock?.();
  }

  function closeShareModal() {
    const modal = $("#wbShareModal");
    const backdrop = $("#wbShareBackdrop");
    if (modal) modal.hidden = true;
    if (backdrop) backdrop.hidden = true;
    onSyncBodyLock?.();
  }

  function setShareModalTab(tab) {
    const isCloud = tab === "cloud";
    $$("[data-wb-share-tab]").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.wbShareTab === (isCloud ? "cloud" : "export"))
    );
    if ($("#wbShareTabExport")) $("#wbShareTabExport").hidden = isCloud;
    if ($("#wbShareTabCloud")) $("#wbShareTabCloud").hidden = !isCloud;
    if (isCloud) renderShareHistory();
  }

  /* ---------- Lightbox ---------- */
  function openLightbox(src, caption = "") {
    const lb = $("#wbLightbox");
    if (!lb || !src) return;
    if ($("#wbLightboxImg")) $("#wbLightboxImg").src = src;
    if ($("#wbLightboxCaption")) $("#wbLightboxCaption").textContent = caption;
    lb.hidden = false;
    onSyncBodyLock?.();
  }

  function closeLightbox() {
    const lb = $("#wbLightbox");
    if (lb) lb.hidden = true;
    onSyncBodyLock?.();
    if (isReviewOpen() && typeof document !== "undefined" && document.body) {
      document.body.style.overflow = "hidden";
    }
  }

  /* ---------- Shared Public View Loader ---------- */
  async function openSharedWrongbook(shareId) {
    closeReview();
    const id = String(shareId || "").trim();
    if (!id) {
      exitSharedMode();
      return;
    }
    uiState.sharedMode = true;
    uiState.sharedId = id;
    uiState.sharedData = { title: "正在加载分享错题集…", entries: [] };
    uiState.course = "";
    uiState.masteryMode = "all";
    uiState.tag = "";
    uiState.query = "";
    render();
    try {
      const share = await wb.fetchPublicShare(id);
      uiState.sharedData = share;
      render();
    } catch (err) {
      onToast?.(`打开分享链接失败：${err.message}`);
      exitSharedMode();
    }
  }

  function exitSharedMode() {
    closeReview();
    uiState.sharedMode = false;
    uiState.sharedId = "";
    uiState.sharedData = null;
    uiState.revealedIds.clear();
    render();
  }

  /* ---------- AI Helper inside Editor ---------- */
  async function runAiDraftForEditor() {
    const btn = $("#wbAiDraftBtn");
    const status = $("#wbAiDraftStatus");
    const title = $("#wbEdTitle")?.value.trim() || "";
    const course = $("#wbEdCourse")?.value.trim() || "";
    const thinking = $("#wbEdThinking")?.value.trim() || "";
    const snip = uiState.edSnipDataUrl || "";

    if (!title && !snip && !thinking) {
      onToast?.("请先填写题目标题或粘贴原题截图，再让 AI 提炼");
      return;
    }

    const prompt = [
      `我正在华科人工智能与自动化学院（AIAADC）错题本整理一道【${course || "课程"}】错题：${title || "见截图"}。`,
      thinking ? `我目前的思路/卡壳点：${thinking}` : "",
      "请严格按下面 3 段中文结构输出，简洁精准、适合写入考前错题本：",
      "【解题思路】分步说明核心切入点与关键推导；",
      "【方法总结】提炼同类题型的通用套路与核心定理/公式；",
      "【避坑感悟】列出 2~3 条考场最容易扣分的细节提醒。",
    ]
      .filter(Boolean)
      .join("\n");

    if (btn) btn.disabled = true;
    if (status) status.textContent = "AI 助教正在分析本题…";
    try {
      const res = await auth.chatWithAi({
        prompt,
        imageDataUrl: snip,
        docName: uiState.edMeta.docName || title || "错题本",
        page: Number($("#wbEdPage")?.value || 1),
        stream: false,
      });
      const reply = typeof res === "string" ? res : String(res?.reply || "");
      if (!reply.trim()) {
        throw new Error("模型未返回有效文本内容，请稍后重试");
      }
      // Parse sections if formatted cleanly, and also preserve full AI explanation
      const mThink = reply.match(/【解题思路】([\s\S]*?)(?=【方法总结】|【避坑感悟】|$)/);
      const mSum = reply.match(/【方法总结】([\s\S]*?)(?=【避坑感悟】|$)/);
      const mRef = reply.match(/【避坑感悟】([\s\S]*)$/);
      if (mThink && $("#wbEdThinking") && !$("#wbEdThinking").value.trim()) {
        $("#wbEdThinking").value = mThink[1].trim();
      }
      if (mSum && $("#wbEdSummary") && !$("#wbEdSummary").value.trim()) {
        $("#wbEdSummary").value = mSum[1].trim();
      }
      if (mRef && $("#wbEdReflection") && !$("#wbEdReflection").value.trim()) {
        $("#wbEdReflection").value = mRef[1].trim();
      }
      if ($("#wbEdAiText")) $("#wbEdAiText").value = reply;
      if ($("#wbEdAiDetails")) {
        $("#wbEdAiDetails").hidden = false;
        $("#wbEdAiDetails").open = true;
      }
      if (status) status.textContent = "已生成并填入，可自由修改";
      onToast?.("AI 已帮你提炼思路与避坑要点！");
    } catch (err) {
      if (err.code === "LOGIN_REQUIRED") {
        onToast?.("请先登录 A 院同学账号后再调用在线 AI 提炼");
        onRequestLogin?.("student");
      } else if (err.code === "NO_LIVE_AI") {
        onCopy?.(prompt, "管理员尚未开启在线 AI，已自动复制提炼提示词！");
      } else {
        onToast?.(`AI 提炼失败：${err.message}`);
      }
      if (status) status.textContent = "";
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ---------- Event Bindings ---------- */
  function bindEvents() {
    $("#wbNewBtn")?.addEventListener("click", () => openEditor({}));
    $("#wbEmptyNewBtn")?.addEventListener("click", () => openEditor({}));
    $("#wbEmptyExamsBtn")?.addEventListener("click", () => onNavigate?.("exams"));
    $("#wbEmptyImportBtn")?.addEventListener("click", async () => {
      if (!uiState.sharedMode && studyHub && typeof wb.importFromLegacyNotes === "function") {
        try {
          const added = await wb.importFromLegacyNotes(studyHub);
          if (added > 0) {
            render();
            onToast?.(`已从已有 PDF 批注/疑问便签同步导入 ${added} 条错题！`);
            return;
          }
        } catch (err) {
          onToast?.(`导入旧批注失败：${err.message}`);
          return;
        }
      }
      openShareModal("export");
    });
    $("#wbShareExportBtn")?.addEventListener("click", () => openShareModal("export"));

    $("#wbImportLegacyBtn")?.addEventListener("click", async () => {
      if (!studyHub) return;
      try {
        const added = await wb.importFromLegacyNotes(studyHub);
        render();
        onToast?.(
          added > 0
            ? `已从 PDF 批注/疑问便签导入 ${added} 条到错题本！`
            : "暂无可导入的新批注（或已全部导入过）"
        );
      } catch (err) {
        onToast?.(`导入失败：${err.message}`);
      }
    });

    $("#wbSearchInput")?.addEventListener("input", (e) => {
      uiState.query = e.target.value;
      render();
    });
    $("#wbCourseFilter")?.addEventListener("change", (e) => {
      uiState.course = e.target.value;
      render();
    });
    $("#wbSortSelect")?.addEventListener("change", (e) => {
      uiState.sort = e.target.value || "newest";
      render();
    });
    $("#wbSelfTestToggle")?.addEventListener("click", () => {
      uiState.selfTest = !uiState.selfTest;
      uiState.revealedIds.clear();
      render();
      onToast?.(uiState.selfTest ? "已开启自测模式：思路与感悟已隐藏，点击卡片可核对" : "已退出自测模式");
    });

    $("#wbMasteryTabs")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-wb-mastery]");
      if (!btn) return;
      uiState.masteryMode = btn.dataset.wbMastery || "all";
      render();
    });

    $("#wbTagBar")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-wb-tag]");
      if (!btn) return;
      uiState.tag = btn.dataset.wbTag || "";
      render();
    });

    // Shared Showcase Actions
    $("#wbExitShareBtn")?.addEventListener("click", () => {
      exitSharedMode();
      history.replaceState(null, "", "#wrongbook");
    });
    $("#wbExportSharePdfBtn")?.addEventListener("click", () => {
      const s = uiState.sharedData;
      if (!s?.entries?.length) {
        onToast?.("该分享错题集暂无可导出的题目");
        return;
      }
      const list = getFilteredList();
      if (!list.length) {
        onToast?.("当前筛选结果为 0 题，请放宽筛选或重置条件后再导出 PDF");
        return;
      }
      wb.exportPrintablePdf(list, {
        title: s.title || "A 院同学分享错题集",
        subtitle: s.description || "",
        authorLabel: s.authorLabel || "A院同学",
        includeAnswers: !uiState.selfTest,
      });
    });
    $("#wbCloneShareBtn")?.addEventListener("click", async () => {
      const s = uiState.sharedData;
      if (!s?.entries?.length) return;
      try {
        const res = await wb.clonePublicShare(uiState.sharedId, s.entries);
        onToast?.(`已成功克隆 ${res.cloned} 道错题到你的个人错题本！`);
        exitSharedMode();
        history.replaceState(null, "", "#wrongbook");
      } catch (err) {
        onToast?.(`克隆失败：${err.message}`);
      }
    });

    // Grid Card Delegation (rate stars, reveal curtain, zoom image, jump source, edit, AI, delete)
    $("#wbGrid")?.addEventListener("click", async (e) => {
      const rateBtn = e.target.closest("[data-wb-rate-id]");
      if (rateBtn) {
        const id = rateBtn.dataset.wbRateId;
        const val = Number(rateBtn.dataset.wbRateVal);
        try {
          await wb.updateEntry(id, { mastery: val });
          onToast?.(`已更新掌握度：${val}★ ${WB_MASTERY_LABELS[val] || ""}`);
        } catch (err) {
          onToast?.(`更新失败：${err.message}`);
        }
        return;
      }

      const revBtn = e.target.closest("[data-wb-reveal]");
      if (revBtn) {
        const id = revBtn.dataset.wbReveal;
        if (uiState.revealedIds.has(id)) uiState.revealedIds.delete(id);
        else uiState.revealedIds.add(id);
        render();
        return;
      }

      const zoomBtn = e.target.closest("[data-wb-zoom-id]");
      if (zoomBtn) {
        const entry = activeSourceList().find((x) => x.id === zoomBtn.dataset.wbZoomId);
        if (entry?.snipDataUrl) openLightbox(entry.snipDataUrl, entry.title || "");
        return;
      }

      const jumpBtn = e.target.closest("[data-wb-jump-repo]");
      if (jumpBtn) {
        onJumpToDoc?.(
          jumpBtn.dataset.wbJumpRepo,
          jumpBtn.dataset.wbJumpPath,
          Number(jumpBtn.dataset.wbJumpPage || 1)
        );
        return;
      }

      const editBtn = e.target.closest("[data-wb-edit]");
      if (editBtn) {
        const entry = wb.getEntry(editBtn.dataset.wbEdit);
        if (entry) openEditor(entry);
        return;
      }

      const aiOneBtn = e.target.closest("[data-wb-ai-one]");
      if (aiOneBtn) {
        const entry = wb.getEntry(aiOneBtn.dataset.wbAiOne);
        if (entry) {
          openEditor(entry);
          window.setTimeout(() => runAiDraftForEditor(), 120);
        }
        return;
      }

      const delBtn = e.target.closest("[data-wb-del]");
      if (delBtn) {
        const id = delBtn.dataset.wbDel;
        const entry = wb.getEntry(id);
        if (!entry) return;
        await wb.deleteEntry(id);
        onToast?.(`已移除错题「${(entry.title || "").slice(0, 18)}」`);
      }
    });

    // Editor Modal Events
    $("#wbEditorCloseBtn")?.addEventListener("click", closeEditor);
    $("#wbEditorCancelBtn")?.addEventListener("click", closeEditor);
    $("#wbEditorBackdrop")?.addEventListener("click", closeEditor);

    $("#wbPickImgBtn")?.addEventListener("click", () => $("#wbImgFileInput")?.click());
    $("#wbClearImgBtn")?.addEventListener("click", () => {
      uiState.edSnipDataUrl = "";
      syncEditorImagePreview();
    });
    $("#wbImgFileInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (f) await attachImageBlob(f);
      e.target.value = "";
    });

    const pasteZone = $("#wbPasteZone");
    pasteZone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      pasteZone.classList.add("is-dragover");
    });
    pasteZone?.addEventListener("dragleave", () => pasteZone.classList.remove("is-dragover"));
    pasteZone?.addEventListener("drop", async (e) => {
      e.preventDefault();
      pasteZone.classList.remove("is-dragover");
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith("image/")) await attachImageBlob(f);
    });

    // Global Ctrl+V Image Paste while Editor Modal is open!
    window.addEventListener("paste", async (e) => {
      const modal = $("#wbEditorModal");
      if (!modal || modal.hidden) return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type && it.type.startsWith("image/"));
      if (!imgItem) return;
      e.preventDefault();
      const blob = imgItem.getAsFile();
      if (blob) await attachImageBlob(blob);
    });

    $("#wbEdMasteryStars")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ed-mastery]");
      if (!btn) return;
      uiState.edMastery = Number(btn.dataset.edMastery);
      renderEditorRaters();
    });
    $("#wbEdDiffStars")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ed-diff]");
      if (!btn) return;
      uiState.edDifficulty = Number(btn.dataset.edDiff);
      renderEditorRaters();
    });
    $("#wbEdTagPicker")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ed-tag]");
      if (!btn) return;
      const t = btn.dataset.edTag;
      if (uiState.edTags.has(t)) uiState.edTags.delete(t);
      else if (uiState.edTags.size < 8) uiState.edTags.add(t);
      else onToast?.("每道题最多选择 8 个标签");
      renderEditorTags();
    });

    $("#wbAiDraftBtn")?.addEventListener("click", runAiDraftForEditor);

    async function handleEditorSubmit(e) {
      e?.preventDefault?.();
      if (editorSaving) return false;
      const title = $("#wbEdTitle")?.value.trim() || "";
      if (!title) {
        onToast?.("请填写题目标题或核心考点");
        $("#wbEdTitle")?.focus?.();
        return false;
      }
      const saveBtn = $("#wbEditorSaveBtn");
      editorSaving = true;
      if (saveBtn) saveBtn.disabled = true;
      try {
        const payload = {
          title,
          courseTitle: $("#wbEdCourse")?.value.trim() || "通用课程",
          courseRepo: uiState.edMeta.courseRepo,
          docName: uiState.edMeta.docName,
          docPath: uiState.edMeta.docPath,
          docPage: Math.max(1, Number($("#wbEdPage")?.value || 1)),
          sourceType: uiState.edMeta.sourceType,
          snipDataUrl: uiState.edSnipDataUrl,
          mastery: uiState.edMastery,
          difficulty: uiState.edDifficulty,
          errorTags: Array.from(uiState.edTags),
          thinking: $("#wbEdThinking")?.value.trim() || "",
          summary: $("#wbEdSummary")?.value.trim() || "",
          reflection: $("#wbEdReflection")?.value.trim() || "",
          aiExplanation: $("#wbEdAiText")?.value.trim() || "",
        };
        if (uiState.editingId) {
          await wb.updateEntry(uiState.editingId, payload);
          onToast?.("已保存错题修改");
        } else {
          await wb.addEntry(payload);
          onToast?.("已收录到「我的错题本」！可在左侧栏随时查看与导出");
        }
        closeEditor();
        render();
        return true;
      } catch (err) {
        onToast?.(`保存失败：${err.message}`);
        return false;
      } finally {
        editorSaving = false;
        if (saveBtn) saveBtn.disabled = false;
      }
    }

    $("#wbEditorForm")?.addEventListener("submit", handleEditorSubmit);

    // Editor Ctrl+Enter / Cmd+Enter Quick-Save Shortcut
    const onEditorKeydown = (e) => {
      const editorModal = $("#wbEditorModal");
      if (!editorModal || editorModal.hidden) return;
      const isSaveHotkey =
        (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "Enter" || e.code === "Enter");
      if (!isSaveHotkey) return;
      e.preventDefault();
      e.stopPropagation();
      void handleEditorSubmit();
    };
    $("#wbEditorForm")?.addEventListener("keydown", onEditorKeydown);
    $("#wbEditorModal")?.addEventListener("keydown", onEditorKeydown);

    // Share & Export Modal Events
    $("#wbShareCloseBtn")?.addEventListener("click", closeShareModal);
    $("#wbShareBackdrop")?.addEventListener("click", closeShareModal);
    $$("[data-wb-share-tab]").forEach((btn) =>
      btn.addEventListener("click", () => setShareModalTab(btn.dataset.wbShareTab))
    );

    $("#wbExpPdfFullBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportPrintablePdf(list, {
        title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题复盘集",
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
        includeAnswers: true,
      });
      onToast?.("已打开 A4 完整复盘打印视图，可在打印窗口选择「另存为 PDF」");
    });

    $("#wbExpPdfQuizBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportPrintablePdf(list, {
        title: `${$("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题集"}（考前空白自测版）`,
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
        includeAnswers: false,
      });
      onToast?.("已打开 A4 空白自测版打印视图（已隐藏思路并留答题线）");
    });

    $("#wbExpMdBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportMarkdown(list, {
        title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题本",
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
        includeAnswers: true,
      });
      onToast?.("已下载 Markdown 错题笔记 (.md)");
    });

    $("#wbExpJsonBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportJsonPack(list, {
        title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题本",
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
      });
      onToast?.("已导出含图分享包 (.aiaadc-wb.json)，可直接发给同学导入");
    });

    $("#wbImportJsonInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        const res = await wb.importJsonPack(text);
        render();
        onToast?.(`导入完成：新增 ${res.imported} 题${res.skipped ? `（跳过重复/无效 ${res.skipped} 题）` : ""}`);
        closeShareModal();
      } catch (err) {
        onToast?.(`导入失败：${err.message}`);
      } finally {
        e.target.value = "";
      }
    });

    $("#wbCreateShareBtn")?.addEventListener("click", async () => {
      const authSt = auth?.getState?.();
      if (!authSt?.session) {
        onToast?.("生成云端分享链接需先登录账号（也可使用左侧离线 JSON 分享包）");
        onRequestLogin?.("student");
        return;
      }
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("share"));
      const btn = $("#wbCreateShareBtn");
      if (btn) btn.disabled = true;
      try {
        const res = await wb.createCloudShare({
          title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题精编",
          description: $("#wbShareDescInput")?.value.trim() || "",
          authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
          entries: list,
          allowClone: Boolean($("#wbShareAllowClone")?.checked),
        });
        if ($("#wbShareUrlOutput")) $("#wbShareUrlOutput").value = res.shareUrl;
        if ($("#wbOpenShareUrlBtn")) $("#wbOpenShareUrlBtn").href = res.shareUrl;
        if ($("#wbShareResultBox")) $("#wbShareResultBox").hidden = false;
        onCopy?.(res.shareUrl, "云端只读分享链接已生成并复制到剪贴板！");
        renderShareHistory();
      } catch (err) {
        onToast?.(`生成分享链接失败：${err.message}`);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    $("#wbCopyShareUrlBtn")?.addEventListener("click", () => {
      const url = $("#wbShareUrlOutput")?.value || "";
      if (url) onCopy?.(url, "已复制分享链接！");
    });

    $("#wbShareHistoryList")?.addEventListener("click", async (e) => {
      const cp = e.target.closest("[data-wb-copy-url]");
      if (cp) {
        onCopy?.(cp.dataset.wbCopyUrl, "已复制分享链接！");
        return;
      }
      const del = e.target.closest("[data-wb-del-share]");
      if (del) {
        try {
          await wb.deleteCloudShare(del.dataset.wbDelShare);
          onToast?.("已撤销该分享链接");
          renderShareHistory();
        } catch (err) {
          onToast?.(`撤销失败：${err.message}`);
        }
      }
    });

    // Lightbox Close
    $("#wbLightboxClose")?.addEventListener("click", closeLightbox);
    $("#wbLightbox")?.addEventListener("click", (e) => {
      if (e.target === $("#wbLightbox")) closeLightbox();
    });

    // Global Keyboard Shortcuts for Flashcard Review & Editor Quick-Save
    document.addEventListener("keydown", (e) => {
      const editorModal = $("#wbEditorModal");
      if (editorModal && !editorModal.hidden) {
        const isSaveHotkey =
          (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "Enter" || e.code === "Enter");
        if (isSaveHotkey) {
          e.preventDefault();
          e.stopPropagation();
          void handleEditorSubmit();
          return;
        }
      }

      if (!isReviewOpen() || isModalAboveReviewOpen()) return;

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        e.stopPropagation();
        closeReview();
        return;
      }

      const activeEl = document.activeElement;
      const activeTag = activeEl?.tagName || "";
      const isEditable =
        /INPUT|TEXTAREA|SELECT/.test(activeTag) || Boolean(activeEl?.isContentEditable);
      if (isEditable) return;

      // Prevent global search shortcuts from leaking behind the active review modal
      const isSlash = !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "/" || (e.code === "Slash" && !e.shiftKey));
      const isCmdK = (e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || "").toLowerCase() === "k";
      if (isSlash || isCmdK) {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        e.stopPropagation();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (reviewState.done) {
        if (e.key === " " || e.code === "Space" || e.key === "Spacebar") {
          e.preventDefault();
        }
        return;
      }

      if (e.key === " " || e.code === "Space" || e.key === "Spacebar") {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        e.stopPropagation();
        toggleReviewFlip();
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        e.stopPropagation();
        goPrevReviewCard();
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopImmediatePropagation?.();
        e.stopPropagation();
        goNextReviewCard();
        return;
      }

      if (!reviewState.readOnly) {
        const rateKeyMap = {
          "1": 1,
          "2": 3,
          "3": 5,
          Digit1: 1,
          Digit2: 3,
          Digit3: 5,
          Numpad1: 1,
          Numpad2: 3,
          Numpad3: 5,
        };
        const mapped = rateKeyMap[e.key] ?? rateKeyMap[e.code];
        if (mapped) {
          e.preventDefault();
          e.stopImmediatePropagation?.();
          e.stopPropagation();
          void rateCurrentCard(mapped);
        }
      }
    });
  }

  function closeTopModal() {
    if ($("#wbLightbox") && !$("#wbLightbox").hidden) {
      closeLightbox();
      return true;
    }
    if (isReviewOpen()) {
      closeReview();
      return true;
    }
    if ($("#wbEditorModal") && !$("#wbEditorModal").hidden) {
      closeEditor();
      return true;
    }
    if ($("#wbShareModal") && !$("#wbShareModal").hidden) {
      closeShareModal();
      return true;
    }
    return false;
  }

  bindEvents();
  render();

  return {
    render,
    openEditor,
    closeEditor,
    openShareModal,
    closeShareModal,
    openReview,
    startReview: openReview,
    closeReview,
    openSharedWrongbook,
    exitSharedMode,
    closeTopModal,
  };
}

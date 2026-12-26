/* ==========================================================================
   AIAADC Study Portal v4 — Reader Annotation, Notes, Export & AI Prep Engine
   - Normalized [0..1] PDF ink/highlighter strokes & clickable text note pins
   - Per-page status flags (不会/疑问, 重点, 已掌握, 勘误) + general doc notes
   - localStorage persistence per document (zero backend required)
   - Real annotated PDF export via pdf-lib (preserves crisp vector original!)
   - Markdown (.md) review sheet & JSON (.json) backup export
   - Current-page annotated PNG snapshot for multimodal AI questioning
   - Unsaved-export guard (in-app frosted modal + browser beforeunload)
   - Pluggable AI Study Assistant slot (Prompt builder now + live OpenAI-compat API)
   ========================================================================== */

const STORE_PREFIX = "aiaadc-anno-v1::";
const AI_CFG_KEY = "aiaadc-ai-cfg-v1";
const PDFLIB_SCRIPT = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";

export const ANNO_KINDS = {
  hard: { label: "不会 / 疑问", short: "不会", color: "#E11D48", bg: "rgba(225, 29, 72, 0.12)", border: "rgba(225, 29, 72, 0.34)" },
  key: { label: "重点必背", short: "重点", color: "#D97706", bg: "rgba(217, 119, 6, 0.13)", border: "rgba(217, 119, 6, 0.36)" },
  done: { label: "已掌握", short: "掌握", color: "#059669", bg: "rgba(5, 150, 105, 0.12)", border: "rgba(5, 150, 105, 0.34)" },
  err: { label: "勘误 / 备注", short: "勘误", color: "#6D28D9", bg: "rgba(109, 40, 217, 0.12)", border: "rgba(109, 40, 217, 0.32)" },
};

const PEN_COLORS = [
  { id: "yellow", hex: "#FACC15", label: "荧光黄" },
  { id: "rose", hex: "#E11D48", label: "疑问玫红" },
  { id: "purple", hex: "#7C3AED", label: "学院紫" },
  { id: "emerald", hex: "#10B981", label: "掌握翡翠" },
];

let pdfLibPromise = null;
function ensurePdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (pdfLibPromise) return pdfLibPromise;
  pdfLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = PDFLIB_SCRIPT;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(new Error("PDFLib missing")));
    s.onerror = () => reject(new Error("pdf-lib CDN failed"));
    document.head.appendChild(s);
  });
  return pdfLibPromise;
}

function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function safeFileStem(name) {
  return String(name || "document")
    .replace(/\.[^.]+$/, "")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .trim() || "document";
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function makeDocKey(file) {
  if (!file) return "";
  if (file.repo && file.path) return `${file.repo}::${file.path}`;
  return `local::${file.name || "untitled"}::${file.size || 0}`;
}

function emptyDocData(file) {
  return {
    docKey: makeDocKey(file),
    docName: file?.name || "未命名文档",
    docPath: file?.path || "",
    repo: file?.repo || "",
    course: file?.repoTitle || "",
    updatedAt: 0,
    exportedAt: 0,
    marks: {}, // { "1": "hard" | "key" | "done" | "err" }
    strokes: {}, // { "1": [{ tool, color, width, pts: [[x,y],...] }] }
    pins: [], // [{ id, page, x, y, kind, text, ts }]
    notes: [], // [{ id, page, kind, text, ts }]
  };
}

function loadDocData(file) {
  const key = makeDocKey(file);
  if (!key) return emptyDocData(file);
  try {
    const raw = localStorage.getItem(STORE_PREFIX + key);
    if (!raw) return emptyDocData(file);
    const parsed = JSON.parse(raw);
    return {
      ...emptyDocData(file),
      ...parsed,
      docKey: key,
      docName: file?.name || parsed.docName,
      docPath: file?.path || parsed.docPath || "",
    };
  } catch {
    return emptyDocData(file);
  }
}

function saveDocData(data) {
  if (!data?.docKey) return;
  try {
    localStorage.setItem(STORE_PREFIX + data.docKey, JSON.stringify(data));
  } catch (err) {
    console.warn("[AIAADC Anno] localStorage save failed:", err);
  }
}

const MARK_ORDER = ["hard", "key", "done", "err"];

function ensureAnnoUxStyles() {
  if (typeof document === "undefined" || !document.head) return;
  if (document.getElementById("annoUxProStyle")) return;
  const style = document.createElement("style");
  style.id = "annoUxProStyle";
  style.textContent = `
:where(.pdf-page-flag-stack) {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 6px;
  pointer-events: none;
}
:where(.pdf-page-flag-stack .pdf-page-flag-badge) {
  position: static;
  top: auto;
  right: auto;
}
#annoWbSnipBtn.is-active,
html[data-theme="dark"] #annoWbSnipBtn.is-active {
  background: var(--purple, #7C3AED) !important;
  border-color: var(--purple, #7C3AED) !important;
  color: var(--on-purple, #ffffff) !important;
}
:where(.pdf-snip-size) {
  line-height: 1.35;
}
`;
  document.head.appendChild(style);
}

function normalizePageMarks(raw) {
  const set = new Set();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string" && item.trim()) set.add(item.trim());
    }
  } else if (typeof raw === "string" && raw.trim()) {
    set.add(raw.trim());
  }
  return set;
}

function isEditableEventTarget(target) {
  if (!target || typeof target !== "object") return false;
  const tag = String(target.tagName || "").toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  if (typeof target.closest === "function" && target.closest("[contenteditable='true']")) return true;
  return false;
}

function countItems(data) {
  if (!data) return 0;
  let markCnt = 0;
  for (const raw of Object.values(data.marks || {})) {
    markCnt += normalizePageMarks(raw).size;
  }
  const pinCnt = (data.pins || []).length;
  const noteCnt = (data.notes || []).length;
  const strokePages = Object.values(data.strokes || {}).filter((arr) => Array.isArray(arr) && arr.length > 0).length;
  return markCnt + pinCnt + noteCnt + strokePages;
}

function countHardAndKey(data) {
  if (!data) return 0;
  let m = 0;
  for (const raw of Object.values(data.marks || {})) {
    for (const fl of normalizePageMarks(raw)) {
      if (fl === "hard" || fl === "key") m += 1;
    }
  }
  const p = (data.pins || []).filter((x) => x.kind === "hard" || x.kind === "key").length;
  const n = (data.notes || []).filter((x) => x.kind === "hard" || x.kind === "key").length;
  return m + p + n;
}

function drawStrokesToCtx(ctx, strokes, w, h) {
  if (!Array.isArray(strokes) || !strokes.length) return;
  for (const s of strokes) {
    const pts = s.pts || [];
    if (pts.length < 1) continue;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = s.color || "#FACC15";
    ctx.fillStyle = s.color || "#FACC15";
    if (s.tool === "hl") {
      ctx.globalAlpha = 0.34;
      ctx.globalCompositeOperation = "multiply";
      ctx.lineWidth = Math.max(8, (s.width || 0.022) * w);
    } else {
      ctx.globalAlpha = 0.92;
      ctx.globalCompositeOperation = "source-over";
      ctx.lineWidth = Math.max(1.8, (s.width || 0.0038) * w);
    }
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0][0] * w, pts[0][1] * h, ctx.lineWidth * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0] * w, pts[i][1] * h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPinMarkersToCtx(ctx, pins, w, h) {
  for (const pin of pins || []) {
    const k = ANNO_KINDS[pin.kind] || ANNO_KINDS.hard;
    const x = pin.x * w;
    const y = pin.y * h;
    const r = Math.max(10, w * 0.013);
    ctx.save();
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `bold ${Math.round(r * 1.15)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pin.kind === "hard" ? "?" : pin.kind === "key" ? "!" : pin.kind === "done" ? "✓" : "注", x, y + 0.5);
    ctx.restore();
  }
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function inferSourceType(file, pdfFlag) {
  if (pdfFlag) return "pdf";
  const ext = String(file?.ext || file?.name?.split(".").pop() || "").toLowerCase().replace(/^\./, "");
  if (["ppt", "pptx", "doc", "docx", "xls", "xlsx"].includes(ext)) return "office";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"].includes(ext)) return "image";
  return "manual";
}

export function createAnnotationManager({ siteConfig, auth, onRequestLogin, onToast, onCopy, onJumpToPage, getCurrentPage, getPdfBytes, getPageCanvas, onAddToWrongbook }) {
  const $ = (s) => document.querySelector(s);
  ensureAnnoUxStyles();

  let currentFile = null;
  let isPdf = false;
  let data = null;
  let activeTool = "cursor"; // cursor | hl | pen | pin | eraser | snip
  let snipIntent = "ai"; // "ai" | "wrongbook"
  let activeColor = "#FACC15";
  let activeNoteKind = "hard";
  let panelOpen = false;
  let panelTab = "notes"; // notes | ai
  let noteFilter = "all";
  let ribbonOpen = false;
  let undoStack = []; // [{ page, stroke }]
  const redoStacks = new Map(); // pageKey -> [stroke, ...]
  let aiHistory = [];
  let aiBusy = false;
  let pendingSnip = null; // { page, dataUrl, width, height, ts }
  let activeScope = auth?.getActiveScopeId?.() || "";

  function getPageMarks(page) {
    return normalizePageMarks(data?.marks?.[String(page)]);
  }

  function setPageMarks(page, markSet) {
    if (!data) return;
    if (!data.marks || typeof data.marks !== "object") data.marks = {};
    const key = String(page);
    const ordered = Array.from(markSet).filter((x) => typeof x === "string" && x.trim());
    ordered.sort((a, b) => {
      const ia = MARK_ORDER.indexOf(a);
      const ib = MARK_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    if (ordered.length === 0) {
      delete data.marks[key];
    } else {
      data.marks[key] = ordered;
    }
  }

  function togglePageMark(page, kind) {
    if (!data) return false;
    const marks = getPageMarks(page);
    let added = false;
    if (marks.has(kind)) {
      marks.delete(kind);
      added = false;
    } else {
      marks.add(kind);
      added = true;
    }
    setPageMarks(page, marks);
    return added;
  }

  function clearPageRedo(page) {
    redoStacks.delete(String(page));
  }

  function hasPageStroke(page = getCurrentPage?.() || 1) {
    if (!data) return false;
    const pg = String(page || 1);
    const arr = data.strokes?.[pg];
    return Array.isArray(arr) && arr.length > 0;
  }

  function undoLastStroke() {
    if (!data) return false;
    const curPg = String(getCurrentPage?.() || 1);
    const arr = data.strokes?.[curPg];
    if (!Array.isArray(arr) || arr.length === 0) return false;

    let stroke = null;
    for (let i = undoStack.length - 1; i >= 0; i--) {
      if (undoStack[i].page === curPg) {
        const [last] = undoStack.splice(i, 1);
        const idx = arr.lastIndexOf(last.stroke);
        if (idx !== -1) {
          arr.splice(idx, 1);
          stroke = last.stroke;
          break;
        }
      }
    }
    if (!stroke) {
      stroke = arr.pop();
    }
    if (arr.length === 0) {
      delete data.strokes[curPg];
    }

    let stack = redoStacks.get(curPg);
    if (!stack) {
      stack = [];
      redoStacks.set(curPg, stack);
    }
    stack.push(stroke);
    if (stack.length > 50) stack.shift();

    refreshAllOverlays();
    touch();
    return true;
  }

  function clearCurrentPage() {
    if (!data) return false;
    const pg = String(getCurrentPage?.() || 1);
    const strokeCount = Array.isArray(data.strokes?.[pg]) ? data.strokes[pg].length : 0;
    const pinCount = (data.pins || []).filter((p) => String(p.page) === pg).length;
    const markCount = getPageMarks(pg).size;

    if (strokeCount === 0 && pinCount === 0 && markCount === 0) {
      onToast?.(`第 ${pg} 页当前没有可清空的手绘笔迹、便签钉或页面标记`);
      return false;
    }

    delete data.strokes[pg];
    data.pins = (data.pins || []).filter((p) => String(p.page) !== pg);
    delete data.marks[pg];
    undoStack = undoStack.filter((item) => item.page !== pg);
    clearPageRedo(pg);
    refreshAllOverlays();
    touch();

    const parts = [];
    if (strokeCount > 0) parts.push(`${strokeCount} 笔手绘`);
    if (pinCount > 0) parts.push(`${pinCount} 枚便签钉`);
    if (markCount > 0) parts.push(`${markCount} 项页面标记`);
    onToast?.(`已清空第 ${pg} 页的 ${parts.join("、")}`);
    return true;
  }

  function redoLastStroke() {
    if (!data) return false;
    const curPg = String(getCurrentPage?.() || 1);
    const stack = redoStacks.get(curPg);
    if (!stack || !stack.length) return false;
    const stroke = stack.pop();
    if (stack.length === 0) redoStacks.delete(curPg);
    if (!data.strokes || typeof data.strokes !== "object") data.strokes = {};
    if (!Array.isArray(data.strokes[curPg])) data.strokes[curPg] = [];
    data.strokes[curPg].push(stroke);
    undoStack.push({ page: curPg, stroke });
    if (undoStack.length > 50) undoStack.shift();

    refreshAllOverlays();
    touch();
    return true;
  }

  function scopedDocKey(file) {
    const base = makeDocKey(file);
    if (!base) return "";
    return activeScope ? `${activeScope}::${base}` : base;
  }

  function loadScopedDoc(file) {
    const key = scopedDocKey(file);
    if (!key) return emptyDocData(file);
    try {
      const raw = localStorage.getItem(STORE_PREFIX + key);
      if (!raw) return { ...emptyDocData(file), docKey: key };
      const parsed = JSON.parse(raw);
      return {
        ...emptyDocData(file),
        ...parsed,
        docKey: key,
        docName: file?.name || parsed.docName,
        docPath: file?.path || parsed.docPath || "",
      };
    } catch {
      return { ...emptyDocData(file), docKey: key };
    }
  }

  const isDirty = () => Boolean(data && countItems(data) > 0 && (data.updatedAt || 0) > (data.exportedAt || 0));

  function touch() {
    if (!data) return;
    data.updatedAt = Date.now();
    saveDocData(data);
    updateBadges();
    renderPanel();
  }

  function markExported() {
    if (!data) return;
    data.exportedAt = Date.now();
    saveDocData(data);
    updateBadges();
  }

  function updateBadges() {
    const cnt = countItems(data);
    const badge = $("#readerAnnoBadge");
    if (badge) {
      badge.textContent = String(cnt);
      badge.hidden = cnt === 0;
    }
    const dirtyDot = $("#readerAnnoDirtyDot");
    if (dirtyDot) dirtyDot.hidden = !isDirty();
    const mBadge = $("#mAnnoBadge");
    if (mBadge) {
      mBadge.textContent = String(cnt);
      mBadge.hidden = cnt === 0;
    }
    const mDirtyDot = $("#mAnnoDirtyDot");
    if (mDirtyDot) mDirtyDot.hidden = !isDirty();
    const curPage = getCurrentPage?.() || 1;
    const curMarks = getPageMarks(curPage);
    const hardBtn = $("#annoMarkHardBtn");
    const keyBtn = $("#annoMarkKeyBtn");
    hardBtn?.classList.toggle("is-active", curMarks.has("hard"));
    hardBtn?.setAttribute("aria-pressed", String(curMarks.has("hard")));
    keyBtn?.classList.toggle("is-active", curMarks.has("key"));
    keyBtn?.setAttribute("aria-pressed", String(curMarks.has("key")));
    const canUndoPage = hasPageStroke(curPage);
    const canRedoPage = (redoStacks.get(String(curPage))?.length || 0) > 0;
    const undoBtn = $("#annoUndoBtn");
    if (undoBtn) {
      undoBtn.disabled = !canUndoPage;
      undoBtn.title = canUndoPage
        ? `撤销第 ${curPage} 页上一笔 (Ctrl+Z)`
        : `第 ${curPage} 页暂无可撤销笔迹`;
    }
    const redoBtn = $("#annoRedoBtn");
    if (redoBtn) {
      redoBtn.disabled = !canRedoPage;
      redoBtn.title = canRedoPage
        ? `重做第 ${curPage} 页上一笔 (Ctrl+Y / Ctrl+Shift+Z)`
        : `第 ${curPage} 页暂无可重做笔迹`;
    }
  }

  function setTool(tool) {
    if (tool !== "snip") {
      snipIntent = "ai";
    }
    if (tool === "snip" && snipIntent !== "wrongbook") {
      const rt = auth?.getAiRuntime?.();
      if (rt?.requireLoginForAi && !auth?.getState?.().session && !rt?.hasPersonalKey) {
        onToast?.("请先登录或注册 A 院同学账号后再使用框选问 AI");
        onRequestLogin?.("student");
        return;
      }
    }
    activeTool = tool;
    const isWbSnip = tool === "snip" && snipIntent === "wrongbook";
    document.querySelectorAll("#annoRibbon [data-anno-tool]").forEach((b) => {
      const shouldActive = b.dataset.annoTool === tool && !(b.dataset.annoTool === "snip" && isWbSnip);
      b.classList.toggle("is-active", shouldActive);
    });
    const wbSnipBtn = $("#annoWbSnipBtn");
    if (wbSnipBtn) {
      wbSnipBtn.classList.toggle("is-active", isWbSnip);
      wbSnipBtn.setAttribute("aria-pressed", String(isWbSnip));
    }
    const host = $("#readerCanvasHost");
    if (host) {
      host.dataset.annoTool = tool;
      host.dataset.snipIntent = tool === "snip" ? snipIntent : "";
    }
    document.querySelectorAll(".pdf-anno-layer").forEach((c) => {
      c.classList.toggle("is-drawing", tool !== "cursor");
      c.classList.toggle("is-snipping", tool === "snip");
      c.dataset.snipIntent = tool === "snip" ? snipIntent : "";
    });
    if (tool === "snip" && !isPdf) {
      onToast?.(
        snipIntent === "wrongbook"
          ? "框选截图适用于 PDF；其他格式可打开错题本粘贴截图"
          : "框选截图适用于 PDF；其他格式可直接在右侧输入问题"
      );
    } else if (tool !== "cursor" && !isPdf) {
      onToast?.("画笔与荧光笔适用于 PDF；其他格式可在右侧直接记录文字笔记");
    }
  }

  function setColor(hex) {
    activeColor = hex;
    document.querySelectorAll("#annoRibbon [data-anno-color]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.annoColor === hex);
    });
  }

  function toggleRibbon(force) {
    ribbonOpen = typeof force === "boolean" ? force : !ribbonOpen;
    if (ribbonOpen) {
      document.body.classList.remove("is-reader-zen");
      if (typeof window !== "undefined" && window.innerWidth < 960) {
        const sp = $("#readerSidePanel");
        if (panelOpen || (sp && !sp.hidden)) {
          closePanel();
        }
      }
    }
    const el = $("#annoRibbon");
    if (el) el.hidden = !ribbonOpen;
    $("#readerAnnoToggleBtn")?.classList.toggle("is-active", ribbonOpen);
    $("#mAnnoToggleBtn")?.classList.toggle("is-active", ribbonOpen);
    if (!ribbonOpen && activeTool !== "cursor") {
      setTool("cursor");
    }
  }

  function openPanel(tab = "notes") {
    panelTab = tab;
    panelOpen = true;
    document.body.classList.remove("is-reader-zen");
    if (typeof window !== "undefined" && window.innerWidth < 960) {
      const rb = $("#annoRibbon");
      if (ribbonOpen || (rb && !rb.hidden)) {
        toggleRibbon(false);
      }
    }
    const layout = $("#readerLayout");
    layout?.classList.add("is-anno-open");
    const railEl = $("#readerFileRail");
    const railHiddenByCss = Boolean(
      railEl &&
        typeof window !== "undefined" &&
        typeof window.getComputedStyle === "function" &&
        window.getComputedStyle(railEl).display === "none"
    );
    if ((typeof window !== "undefined" && window.innerWidth <= 1520) || railHiddenByCss) {
      layout?.classList.add("is-rail-collapsed");
      $("#readerRailToggle")?.setAttribute("aria-expanded", "false");
    }
    const panel = $("#readerSidePanel");
    if (panel) panel.hidden = false;
    $("#readerNotesToggleBtn")?.classList.toggle("is-active", tab === "notes");
    $("#readerAiToggleBtn")?.classList.toggle("is-active", tab === "ai");
    $("#mNotesToggleBtn")?.classList.toggle("is-active", tab === "notes");
    $("#mAiToggleBtn")?.classList.toggle("is-active", tab === "ai");
    document.querySelectorAll("#readerSidePanel [data-panel-tab]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.panelTab === tab);
    });
    const notesBody = $("#readerNotesTabBody");
    const aiBody = $("#readerAiTabBody");
    if (notesBody) notesBody.hidden = tab !== "notes";
    if (aiBody) aiBody.hidden = tab !== "ai";
    renderPanel();
    // Auto-refit PDF canvas slightly after grid expands/shrinks so formulas stay unclipped
    if (isPdf && window.innerWidth >= 960) {
      window.setTimeout(() => document.querySelector("#pdfFitBtn")?.click(), 80);
    }
  }

  function closePanel() {
    panelOpen = false;
    $("#readerLayout")?.classList.remove("is-anno-open");
    const panel = $("#readerSidePanel");
    if (panel) panel.hidden = true;
    $("#readerNotesToggleBtn")?.classList.remove("is-active");
    $("#readerAiToggleBtn")?.classList.remove("is-active");
    $("#mNotesToggleBtn")?.classList.remove("is-active");
    $("#mAiToggleBtn")?.classList.remove("is-active");
    if (isPdf && window.innerWidth >= 960) {
      window.setTimeout(() => document.querySelector("#pdfFitBtn")?.click(), 80);
    }
  }

  function togglePanel(tab) {
    if (panelOpen && panelTab === tab) closePanel();
    else openPanel(tab);
  }

  /* ---------- Per-Page PDF Overlay Canvas & Pin Hydration ---------- */
  function attachPageOverlay(sheetEl, pageNum) {
    if (!sheetEl || !data) return;
    const pdfCanvas = sheetEl.querySelector("canvas");
    if (!pdfCanvas) return;

    // Wrap canvas in relative box so overlay matches exact rendered sheet dimensions
    let wrap = sheetEl.querySelector(".pdf-sheet-inner");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "pdf-sheet-inner";
      pdfCanvas.parentNode.insertBefore(wrap, pdfCanvas);
      wrap.appendChild(pdfCanvas);
    }

    const oldLayer = wrap.querySelector(".pdf-anno-layer");
    if (oldLayer) oldLayer.remove();
    const oldPins = wrap.querySelector(".pdf-pins-layer");
    if (oldPins) oldPins.remove();
    const oldBadge = wrap.querySelector(".pdf-page-flag-badge");
    if (oldBadge) oldBadge.remove();
    const oldBadgeStack = wrap.querySelector(".pdf-page-flag-stack");
    if (oldBadgeStack) oldBadgeStack.remove();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = parseFloat(pdfCanvas.style.width) || pdfCanvas.clientWidth || 600;
    const cssH = parseFloat(pdfCanvas.style.height) || pdfCanvas.clientHeight || 800;

    const layer = document.createElement("canvas");
    layer.className = `pdf-anno-layer${activeTool !== "cursor" ? " is-drawing" : ""}${activeTool === "snip" ? " is-snipping" : ""}`;
    layer.width = Math.max(1, Math.floor(cssW * dpr));
    layer.height = Math.max(1, Math.floor(cssH * dpr));
    layer.style.width = `${cssW}px`;
    layer.style.height = `${cssH}px`;
    layer.dataset.page = String(pageNum);
    wrap.appendChild(layer);

    const pinsLayer = document.createElement("div");
    pinsLayer.className = "pdf-pins-layer";
    pinsLayer.dataset.page = String(pageNum);
    wrap.appendChild(pinsLayer);

    const redrawLayer = () => {
      const ctx = layer.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      drawStrokesToCtx(ctx, data?.strokes?.[String(pageNum)] || [], cssW, cssH);
    };
    redrawLayer();
    renderPagePins(pinsLayer, pageNum);
    renderPageFlagBadge(wrap, pageNum);

    // Interactive drawing / erasing / pinning / box-select snip to AI
    let drawing = null;
    let snipStart = null;
    let snipBoxEl = null;
    const getNormPos = (e) => {
      const rect = layer.getBoundingClientRect();
      return [
        Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
        Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
      ];
    };

    const removeSnipBox = () => {
      if (snipBoxEl) {
        snipBoxEl.remove();
        snipBoxEl = null;
      }
      snipStart = null;
    };

    layer.addEventListener("pointerdown", (e) => {
      if (activeTool === "cursor" || !data) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const [nx, ny] = getNormPos(e);
      if (activeTool === "snip") {
        removeSnipBox();
        layer.setPointerCapture?.(e.pointerId);
        snipStart = [nx, ny];
        snipBoxEl = document.createElement("div");
        snipBoxEl.className = "pdf-snip-box";
        snipBoxEl.innerHTML = `<span class="pdf-snip-size">${snipIntent === "wrongbook" ? "拖动框选题目入错题本" : "拖动框选题目"}</span>`;
        wrap.appendChild(snipBoxEl);
        return;
      }
      if (activeTool === "pin") {
        openPinComposer(pageNum, nx, ny);
        return;
      }

      if (activeTool === "eraser") {
        const key = String(pageNum);
        const list = data.strokes[key] || [];
        const removed = new Set();
        const kept = list.filter((st) => {
          const pts = st.pts || [];
          const hitTol = st.tool === "hl" ? 0.032 : 0.02;
          for (let i = 0; i < pts.length; i++) {
            if (Math.hypot(nx - pts[i][0], ny - pts[i][1]) < hitTol) {
              removed.add(st);
              return false;
            }
            if (i > 0 && distToSegment(nx, ny, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) < hitTol) {
              removed.add(st);
              return false;
            }
          }
          return true;
        });
        if (removed.size > 0) {
          data.strokes[key] = kept;
          undoStack = undoStack.filter((item) => !(item.page === key && removed.has(item.stroke)));
          clearPageRedo(key);
          redrawLayer();
          touch();
          onToast?.("已擦除一笔批注");
        }
        return;
      }

      layer.setPointerCapture?.(e.pointerId);
      const isHl = activeTool === "hl";
      drawing = {
        tool: activeTool,
        color: activeColor,
        width: isHl ? 0.024 : 0.0036,
        pts: [[Number(nx.toFixed(4)), Number(ny.toFixed(4))]],
      };
    });

    layer.addEventListener("pointermove", (e) => {
      if (snipStart && snipBoxEl) {
        e.preventDefault();
        const [nx, ny] = getNormPos(e);
        const x0 = Math.min(snipStart[0], nx);
        const y0 = Math.min(snipStart[1], ny);
        const rw = Math.abs(nx - snipStart[0]);
        const rh = Math.abs(ny - snipStart[1]);
        snipBoxEl.style.left = `${(x0 * 100).toFixed(2)}%`;
        snipBoxEl.style.top = `${(y0 * 100).toFixed(2)}%`;
        snipBoxEl.style.width = `${(rw * 100).toFixed(2)}%`;
        snipBoxEl.style.height = `${(rh * 100).toFixed(2)}%`;
        const pxW = Math.round(rw * pdfCanvas.width);
        const pxH = Math.round(rh * pdfCanvas.height);
        const sizeEl = snipBoxEl.querySelector(".pdf-snip-size");
        if (sizeEl) sizeEl.textContent = `${pxW} × ${pxH} px · ${snipIntent === "wrongbook" ? "松开加入错题本" : "松开发给 AI"}`;
        return;
      }
      if (!drawing) return;
      e.preventDefault();
      const [nx, ny] = getNormPos(e);
      const last = drawing.pts[drawing.pts.length - 1];
      if (Math.hypot(nx - last[0], ny - last[1]) < 0.0025) return;
      drawing.pts.push([Number(nx.toFixed(4)), Number(ny.toFixed(4))]);
      const ctx = layer.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cssW, cssH);
        drawStrokesToCtx(ctx, [...(data.strokes[String(pageNum)] || []), drawing], cssW, cssH);
      }
    });

    const finishStroke = (e) => {
      if (snipStart && snipBoxEl) {
        const [nx, ny] = getNormPos(e);
        const x0 = Math.min(snipStart[0], nx);
        const y0 = Math.min(snipStart[1], ny);
        const rw = Math.abs(nx - snipStart[0]);
        const rh = Math.abs(ny - snipStart[1]);
        removeSnipBox();

        const sx = Math.max(0, Math.floor(x0 * pdfCanvas.width));
        const sy = Math.max(0, Math.floor(y0 * pdfCanvas.height));
        const sw = Math.min(pdfCanvas.width - sx, Math.ceil(rw * pdfCanvas.width));
        const sh = Math.min(pdfCanvas.height - sy, Math.ceil(rh * pdfCanvas.height));
        if (sw < 24 || sh < 24) {
          onToast?.("框选区域太小啦，按住拖动圈出一整道题试试");
          return;
        }
        const scale = Math.min(1, 1440 / sw);
        const out = document.createElement("canvas");
        out.width = Math.max(1, Math.round(sw * scale));
        out.height = Math.max(1, Math.round(sh * scale));
        const octx = out.getContext("2d");
        octx.fillStyle = "#FFFFFF";
        octx.fillRect(0, 0, out.width, out.height);
        octx.drawImage(pdfCanvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
        drawStrokesToCtx(
          octx,
          (data?.strokes?.[String(pageNum)] || []).map((st) => ({
            ...st,
            pts: (st.pts || []).map(([px, py]) => [
              (px * pdfCanvas.width - sx) / sw,
              (py * pdfCanvas.height - sy) / sh,
            ]),
          })),
          out.width,
          out.height
        );
        const dataUrl = out.toDataURL("image/png");
        if (snipIntent === "wrongbook") {
          snipIntent = "ai";
          setTool("cursor");
          onAddToWrongbook?.({
            title: `${data.docName} · 第 ${pageNum} 页错题`,
            snipDataUrl: dataUrl,
            docName: data.docName,
            docPath: data.docPath || currentFile?.path || "",
            repo: data.repo || currentFile?.repo || "",
            courseTitle: data.course || currentFile?.repoTitle || "",
            page: pageNum,
            aiExplanation: "",
            thinking: "",
            sourceType: "pdf",
          });
          onToast?.(`已截取第 ${pageNum} 页题目（${out.width}×${out.height}），正在打开错题本编辑器`);
          return;
        }
        pendingSnip = {
          page: pageNum,
          dataUrl,
          width: out.width,
          height: out.height,
          ts: Date.now(),
        };
        setTool("cursor");
        openPanel("ai");
        onToast?.(`已截取第 ${pageNum} 页题目（${out.width}×${out.height}），已发送到 AI 助教`);
        return;
      }
      if (!drawing || !data) return;
      const key = String(pageNum);
      if (!Array.isArray(data.strokes[key])) data.strokes[key] = [];
      data.strokes[key].push(drawing);
      undoStack.push({ page: key, stroke: drawing });
      if (undoStack.length > 50) undoStack.shift();
      clearPageRedo(key);
      drawing = null;
      redrawLayer();
      touch();
    };
    layer.addEventListener("pointerup", finishStroke);
    layer.addEventListener("pointercancel", (e) => {
      if (snipStart) {
        removeSnipBox();
        return;
      }
      finishStroke(e);
    });
  }

  function renderPageFlagBadge(wrap, pageNum) {
    wrap.querySelector(".pdf-page-flag-stack")?.remove();
    wrap.querySelector(".pdf-page-flag-badge")?.remove();
    const flags = Array.from(getPageMarks(pageNum)).filter((f) => Boolean(ANNO_KINDS[f]));
    if (!flags.length) return;
    if (flags.length === 1) {
      const k = ANNO_KINDS[flags[0]];
      const badge = document.createElement("span");
      badge.className = "pdf-page-flag-badge";
      badge.style.background = k.color;
      badge.textContent = k.label;
      wrap.appendChild(badge);
      return;
    }
    const stack = document.createElement("div");
    stack.className = "pdf-page-flag-stack";
    for (const fl of flags) {
      const k = ANNO_KINDS[fl];
      const badge = document.createElement("span");
      badge.className = "pdf-page-flag-badge";
      badge.style.background = k.color;
      badge.textContent = k.label;
      stack.appendChild(badge);
    }
    wrap.appendChild(stack);
  }

  function renderPagePins(pinsLayer, pageNum) {
    if (!pinsLayer || !data) return;
    const pins = (data.pins || []).filter((p) => Number(p.page) === Number(pageNum));
    pinsLayer.innerHTML = pins
      .map((p) => {
        const k = ANNO_KINDS[p.kind] || ANNO_KINDS.hard;
        const sym = p.kind === "hard" ? "?" : p.kind === "key" ? "!" : p.kind === "done" ? "✓" : "注";
        return `<button type="button" class="pdf-pin-dot" data-pin-id="${esc(p.id)}" style="left:${(p.x * 100).toFixed(2)}%;top:${(p.y * 100).toFixed(2)}%;background:${k.color};" title="${esc(`${k.label}：${p.text}`)}">${sym}</button>`;
      })
      .join("");
    pinsLayer.querySelectorAll("[data-pin-id]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const pin = (data.pins || []).find((x) => x.id === btn.dataset.pinId);
        if (pin) {
          openPanel("notes");
          onToast?.(`第 ${pin.page} 页 · ${ANNO_KINDS[pin.kind]?.label || ""}：${pin.text}`);
        }
      });
    });
  }

  function refreshAllOverlays() {
    document.querySelectorAll(".pdf-page-sheet[data-page]").forEach((sheet) => {
      const p = Number(sheet.dataset.page);
      const wrap = sheet.querySelector(".pdf-sheet-inner");
      const layer = sheet.querySelector(".pdf-anno-layer");
      const pinsLayer = sheet.querySelector(".pdf-pins-layer");
      if (layer) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = parseFloat(layer.style.width) || layer.clientWidth || 600;
        const cssH = parseFloat(layer.style.height) || layer.clientHeight || 800;
        const ctx = layer.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, cssW, cssH);
          drawStrokesToCtx(ctx, data?.strokes?.[String(p)] || [], cssW, cssH);
        }
      }
      if (pinsLayer) renderPagePins(pinsLayer, p);
      if (wrap) renderPageFlagBadge(wrap, p);
    });
  }

  /* ---------- Inline Pin Composer Modal ---------- */
  function openPinComposer(pageNum, nx, ny) {
    const existing = $("#annoPinDialog");
    if (existing) existing.remove();
    const dlg = document.createElement("div");
    dlg.id = "annoPinDialog";
    dlg.className = "anno-modal-backdrop";
    dlg.innerHTML = `
      <div class="anno-modal-card glass-surface" role="dialog" aria-modal="true" aria-label="添加页内批注">
        <div class="anno-modal-head">
          <strong>在第 ${pageNum} 页贴一枚批注</strong>
          <button type="button" class="icon-btn" id="annoPinCancel" aria-label="关闭">×</button>
        </div>
        <div class="anno-kind-row" id="annoPinKinds">
          ${Object.entries(ANNO_KINDS)
            .map(([k, v]) => `<button type="button" class="anno-kind-pill${k === activeNoteKind ? " is-active" : ""}" data-kind="${k}" style="--kc:${v.color}">${v.label}</button>`)
            .join("")}
        </div>
        <textarea id="annoPinInput" rows="3" placeholder="写下哪里卡住了、易错点、公式推导或你想问 AI 的问题…"></textarea>
        <div class="anno-modal-actions">
          <button type="button" class="btn-soft btn-sm" id="annoPinCancel2">取消</button>
          <button type="button" class="btn-primary btn-sm" id="annoPinSave">贴到这页</button>
        </div>
      </div>`;
    document.body.appendChild(dlg);

    let chosenKind = activeNoteKind;
    dlg.querySelectorAll("[data-kind]").forEach((btn) => {
      btn.addEventListener("click", () => {
        chosenKind = btn.dataset.kind;
        activeNoteKind = chosenKind;
        dlg.querySelectorAll("[data-kind]").forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });
    const close = () => dlg.remove();
    dlg.querySelector("#annoPinCancel")?.addEventListener("click", close);
    dlg.querySelector("#annoPinCancel2")?.addEventListener("click", close);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) close();
    });
    dlg.querySelector("#annoPinSave")?.addEventListener("click", () => {
      const text = dlg.querySelector("#annoPinInput")?.value.trim();
      if (!text) {
        onToast?.("请先输入批注内容");
        return;
      }
      data.pins.push({ id: uid(), page: pageNum, x: Number(nx.toFixed(4)), y: Number(ny.toFixed(4)), kind: chosenKind, text, ts: Date.now() });
      refreshAllOverlays();
      touch();
      close();
      openPanel("notes");
      onToast?.(`已在第 ${pageNum} 页添加批注`);
    });
    dlg.querySelector("#annoPinInput")?.focus();
  }

  /* ---------- Right Side Panel Rendering (Notes + AI Assistant) ---------- */
  function buildReviewMarkdown() {
    if (!data) return "";
    const lines = [
      `# ${data.docName} · 学习批注与复习笔记`,
      "",
      `- **课程 / 来源**：${data.course || data.repo || "本地文件"}`,
      `- **导出时间**：${new Date().toLocaleString("zh-CN")}`,
      `- **记录统计**：${countItems(data)} 处标记/笔记（其中重点/疑问 ${countHardAndKey(data)} 处）`,
      "",
    ];

    const markEntries = Object.entries(data.marks || {})
      .map(([pg, raw]) => [pg, Array.from(normalizePageMarks(raw))])
      .filter(([, flags]) => flags.length > 0)
      .sort((a, b) => Number(a[0]) - Number(b[0]));
    if (markEntries.length) {
      lines.push("## 一、页面标记");
      for (const [pg, flags] of markEntries) {
        const labels = flags.map((fl) => `【${ANNO_KINDS[fl]?.label || fl}】`).join(" ");
        lines.push(`- **第 ${pg} 页**：${labels}`);
      }
      lines.push("");
    }

    const combined = [
      ...(data.pins || []).map((p) => ({ ...p, src: "页内批注" })),
      ...(data.notes || []).map((n) => ({ ...n, src: "笔记" })),
    ].sort((a, b) => (a.page || 0) - (b.page || 0) || (a.ts || 0) - (b.ts || 0));

    if (combined.length) {
      lines.push("## 二、批注与疑问详情");
      for (const item of combined) {
        const pgTxt = item.page ? `第 ${item.page} 页 · ` : "";
        lines.push(`- **${pgTxt}【${ANNO_KINDS[item.kind]?.label || item.kind}】**（${item.src}）：${item.text}`);
      }
      lines.push("");
    }

    const strokePages = Object.entries(data.strokes || {}).filter(([, arr]) => Array.isArray(arr) && arr.length > 0).sort((a, b) => Number(a[0]) - Number(b[0]));
    if (strokePages.length) {
      lines.push("## 三、手绘高亮 / 圈画页");
      for (const [pg, arr] of strokePages) {
        lines.push(`- **第 ${pg} 页**：共 ${arr.length} 笔高亮或圈画（详见带批注导出的 PDF）`);
      }
      lines.push("");
    }
    return lines.join("\n");
  }

  function buildAiPrompt(question = "") {
    if (!data) return "";
    const curPg = getCurrentPage?.() || 1;
    const hardPages = Object.entries(data.marks || {})
      .filter(([, raw]) => normalizePageMarks(raw).has("hard"))
      .map(([p]) => `第 ${p} 页`);
    const keyPages = Object.entries(data.marks || {})
      .filter(([, raw]) => normalizePageMarks(raw).has("key"))
      .map(([p]) => `第 ${p} 页`);
    const notesList = [
      ...(data.pins || []),
      ...(data.notes || []),
    ]
      .sort((a, b) => (a.page || 0) - (b.page || 0))
      .map((x) => `- ${x.page ? `[第 ${x.page} 页] ` : ""}[${ANNO_KINDS[x.kind]?.label || x.kind}] ${x.text}`);

    const parts = [
      `我正在华中科技大学人工智能与自动化学院（AIAADC）资源库复习《${data.course || "课程资料"}》的「${data.docName}」（当前看到第 ${curPg} 页）。`,
      hardPages.length ? `\n我标记为「不会 / 疑问」的页面：${hardPages.join("、")}。` : "",
      keyPages.length ? `\n我标记为「重点必背」的页面：${keyPages.join("、")}。` : "",
      notesList.length ? `\n我的批注与疑问记录如下：\n${notesList.join("\n")}` : "",
      question.trim() ? `\n我想重点问你：\n${question.trim()}` : "\n请你帮我：\n1. 逐条梳理这些疑问背后的核心知识点与易错点；\n2. 给出清晰的解题思路/推导框架；\n3. 推荐 2 道巩固练习方向。",
    ];
    return parts.filter(Boolean).join("\n");
  }

  function renderPanel() {
    const notesBody = $("#readerNotesTabBody");
    const aiBody = $("#readerAiTabBody");

    if (notesBody) {
      const marks = [];
      for (const [pg, raw] of Object.entries(data?.marks || {})) {
        for (const flag of normalizePageMarks(raw)) {
          marks.push({
            type: "mark",
            id: `mark-${pg}-${flag}`,
            page: Number(pg),
            kind: flag,
            text: `已将第 ${pg} 页标为「${ANNO_KINDS[flag]?.label || flag}」`,
          });
        }
      }
      const pins = (data?.pins || []).map((p) => ({ type: "pin", ...p }));
      const notes = (data?.notes || []).map((n) => ({ type: "note", ...n }));
      const strokes = Object.entries(data?.strokes || {})
        .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
        .map(([pg, arr]) => ({ type: "stroke", id: `st-${pg}`, page: Number(pg), kind: "err", badgeLabel: "手绘", text: `手绘荧光笔 / 画笔批注（共 ${arr.length} 笔）` }));

      const allItems = [...marks, ...pins, ...notes, ...strokes]
        .filter((it) => noteFilter === "all" || it.kind === noteFilter)
        .sort((a, b) => (a.page || 999) - (b.page || 999));

      const totalCnt = countItems(data);
      const curPg = getCurrentPage?.() || 1;

      notesBody.innerHTML = `
        <div class="anno-composer">
          <div class="anno-kind-row anno-kind-row--compact">
            ${Object.entries(ANNO_KINDS)
              .map(([k, v]) => `<button type="button" class="anno-kind-pill${k === activeNoteKind ? " is-active" : ""}" data-new-kind="${k}" style="--kc:${v.color}">${v.short}</button>`)
              .join("")}
          </div>
          <textarea id="annoNewNoteInput" rows="2" placeholder="记一条笔记或不会的问题${isPdf ? `（自动关联第 ${curPg} 页）` : ""}…"></textarea>
          <button type="button" class="btn-primary btn-xs" id="annoAddNoteBtn">保存笔记</button>
        </div>

        <div class="anno-filter-row">
          ${[
            ["all", `全部 ${totalCnt}`],
            ["hard", "不会"],
            ["key", "重点"],
            ["done", "掌握"],
            ["err", "勘误"],
          ]
            .map(([k, lbl]) => `<button type="button" class="pill${noteFilter === k ? " is-active" : ""}" data-note-filter="${k}">${lbl}</button>`)
            .join("")}
        </div>

        <div class="anno-list">
          ${
            allItems.length
              ? allItems
                  .map((it) => {
                    const k = ANNO_KINDS[it.kind] || ANNO_KINDS.err;
                    return `
                <article class="anno-item" style="--kc:${k.color}">
                  <div class="anno-item-top">
                    <span class="anno-item-tag">${esc(it.badgeLabel || k.short)}</span>
                    ${it.page && isPdf ? `<button type="button" class="anno-page-jump" data-jump-page="${it.page}">第 ${it.page} 页 →</button>` : `<span class="anno-item-src">${it.type === "note" ? "文档笔记" : "标记"}</span>`}
                    <button type="button" class="anno-del-btn" data-del-type="${it.type}" data-del-id="${esc(it.id)}" data-del-page="${it.page || ""}" data-del-kind="${esc(it.kind || "")}" title="删除">×</button>
                  </div>
                  <p>${esc(it.text)}</p>
                </article>`;
                  })
                  .join("")
              : `<div class="anno-empty">还没有批注或笔记。<br/>${isPdf ? "点上方「批注」可用荧光笔、红笔圈画或贴疑问便签。" : "在上方直接记下你的疑问或重点吧。"}</div>`
          }
        </div>

        <div class="anno-export-box">
          ${isPdf ? `<button type="button" class="btn-primary btn-sm" id="annoExportPdfBtn">下载带批注 PDF</button>` : ""}
          <div class="anno-export-sub">
            <button type="button" class="btn-soft btn-xs" id="annoExportMdBtn">导出笔记 (.md)</button>
            <button type="button" class="btn-soft btn-xs" id="annoExportJsonBtn">导出备份 (.json)</button>
          </div>
          ${isDirty() ? `<small class="anno-dirty-tip">有未导出的新批注，关闭或离开前会提醒保存</small>` : `<small class="anno-clean-tip">批注自动保存在当前浏览器</small>`}
        </div>`;

      notesBody.querySelectorAll("[data-new-kind]").forEach((b) => {
        b.addEventListener("click", () => {
          activeNoteKind = b.dataset.newKind;
          renderPanel();
        });
      });
      notesBody.querySelector("#annoAddNoteBtn")?.addEventListener("click", () => {
        const inp = notesBody.querySelector("#annoNewNoteInput");
        const text = inp?.value.trim();
        if (!text) {
          onToast?.("请先输入笔记内容");
          return;
        }
        data.notes.push({ id: uid(), page: isPdf ? getCurrentPage?.() || 1 : 0, kind: activeNoteKind, text, ts: Date.now() });
        touch();
        onToast?.("已保存笔记");
      });
      notesBody.querySelectorAll("[data-note-filter]").forEach((b) => {
        b.addEventListener("click", () => {
          noteFilter = b.dataset.noteFilter;
          renderPanel();
        });
      });
      notesBody.querySelectorAll("[data-jump-page]").forEach((b) => {
        b.addEventListener("click", () => onJumpToPage?.(Number(b.dataset.jumpPage)));
      });
      notesBody.querySelectorAll("[data-del-id]").forEach((b) => {
        b.addEventListener("click", () => {
          const t = b.dataset.delType;
          const id = b.dataset.delId;
          const pg = b.dataset.delPage;
          const kind = b.dataset.delKind;
          if (t === "mark") {
            if (kind) {
              const s = getPageMarks(pg);
              s.delete(kind);
              setPageMarks(pg, s);
            } else {
              delete data.marks[pg];
            }
          } else if (t === "pin") {
            data.pins = data.pins.filter((x) => x.id !== id);
          } else if (t === "note") {
            data.notes = data.notes.filter((x) => x.id !== id);
          } else if (t === "stroke") {
            delete data.strokes[pg];
            undoStack = undoStack.filter((item) => item.page !== String(pg));
            clearPageRedo(pg);
          }
          refreshAllOverlays();
          touch();
        });
      });
      notesBody.querySelector("#annoExportPdfBtn")?.addEventListener("click", () => exportAnnotatedPdf());
      notesBody.querySelector("#annoExportMdBtn")?.addEventListener("click", () => exportMarkdown());
      notesBody.querySelector("#annoExportJsonBtn")?.addEventListener("click", () => exportJson());
    }

    if (aiBody) {
      const rt = auth?.getAiRuntime?.() || {};
      const savedCfg = getSavedAiConfig();
      const readyLive = Boolean(rt.canUseLive || (savedCfg.endpoint && savedCfg.model && savedCfg.apiKey));
      const curPg = pendingSnip?.page || getCurrentPage?.() || 1;
      const itemCnt = countItems(data);
      const qInfo = auth?.getAiQuotaInfo?.() || { used: 0, quota: 20, unlimited: true };
      const statusText = rt.canUseLive
        ? `已连接 · ${rt.modelLabel || savedCfg.model}`
        : readyLive
          ? `已连接 · ${savedCfg.model}`
          : "框选截图 & 提问词就绪";
      const needsAiLogin = Boolean(rt.requireLoginForAi && !auth?.getState?.().session && !rt.hasPersonalKey);

      aiBody.innerHTML = `
        <div class="anno-ai-status">
          <div class="anno-ai-status-row">
            <span class="anno-ai-pill ${readyLive ? "is-live" : ""}">${esc(statusText)}</span>
            ${!qInfo.unlimited ? `<span class="anno-ai-quota tabular-nums">今日 ${qInfo.used}/${qInfo.quota}</span>` : ""}
          </div>
          <small>已关联当前文档${itemCnt ? `及 ${itemCnt} 处标记/笔记` : ""}${pendingSnip ? ` · 已附第 ${pendingSnip.page} 页截图` : ""}</small>
        </div>

        ${
          needsAiLogin
            ? `<div class="anno-snip-preview" style="text-align:center;gap:8px;padding:10px">
                <small style="color:var(--ink-soft)">为保护 API 额度与账号安全，AI 助教与框选讲解需登录后使用</small>
                <div style="display:flex;gap:6px;justify-content:center">
                  <button type="button" class="btn-primary btn-xs" id="aiPanelLoginBtn">登录</button>
                  <button type="button" class="btn-soft btn-xs" id="aiPanelRegBtn">首次注册</button>
                </div>
              </div>`
            : ""
        }

        ${
          isPdf
            ? `<div class="anno-ai-quick">
                <button type="button" class="btn-ai btn-sm anno-ai-snip-trigger" id="aiStartSnipBtn">
                  <svg class="icon-xs" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><rect x="8" y="8" width="8" height="8" rx="1" stroke-dasharray="2 2" /></svg>
                  <span>${pendingSnip ? "重新框选试卷题目" : "框选试卷题目发给 AI"}</span>
                </button>
              </div>`
            : ""
        }

        ${
          pendingSnip
            ? `<div class="anno-snip-preview">
                <img src="${pendingSnip.dataUrl}" alt="框选的试卷题目截图" />
                <div class="anno-snip-meta">
                  <span>第 ${pendingSnip.page} 页 · ${pendingSnip.width}×${pendingSnip.height}</span>
                  <div class="anno-snip-actions">
                    <button type="button" class="wb-snip-save-btn" id="aiSaveSnipWbBtn">加入错题本</button>
                    <button type="button" class="link-btn" id="aiCopySnipImgBtn">复制图</button>
                    <button type="button" class="link-btn" id="aiDlSnipImgBtn">下载</button>
                    <button type="button" class="link-btn anno-snip-remove" id="aiClearSnipBtn">移除</button>
                  </div>
                </div>
              </div>`
            : ""
        }

        <div class="anno-ai-chips" aria-label="快捷提问">
          <button type="button" class="anno-ai-chip" data-ai-chip="请先讲解这道题考查的核心知识点与解题突破口，思路讲清楚。">讲解思路</button>
          <button type="button" class="anno-ai-chip" data-ai-chip="请给出这道题规范、有条理的分步解答与关键公式推导。">详细步骤</button>
          <button type="button" class="anno-ai-chip" data-ai-chip="我在图中勾画了自己的做法或疑问，请帮我检查哪里可能出错或漏了条件。">检查错因</button>
          <button type="button" class="anno-ai-chip" data-ai-chip="请根据这道题出 1 道同难度的变式巩固题，并给出简要提示。">举一反三</button>
        </div>

        <div class="anno-ai-quick anno-ai-quick--row">
          <button type="button" class="btn-soft btn-xs" id="aiCopyPromptBtn">复制提问词</button>
          ${isPdf ? `<button type="button" class="btn-soft btn-xs" id="aiExportPngBtn">导出第 ${curPg} 页图</button>` : ""}
        </div>

        <div class="anno-ai-chat" id="aiChatLog">
          ${
            aiHistory.length
              ? aiHistory
                  .map(
                    (m, idx) => `<div class="anno-ai-msg is-${m.role}"><strong>${m.role === "user" ? "我" : "AI 助教"}</strong>${m.imageDataUrl ? `<img class="anno-ai-msg-img" src="${m.imageDataUrl}" alt="提问截图" />` : ""}<p>${esc(m.content)}</p>${m.role === "assistant" && !m.isError ? `<div class="anno-ai-msg-actions"><button type="button" class="wb-snip-save-btn" data-ai-save-wb="${idx}">连同此解析收入错题本</button></div>` : ""}</div>`
                  )
                  .join("")
              : `<div class="anno-empty">点击上方「框选试卷题目发给 AI」，在卷面上按住拖动圈出任意题目，截图就会自动送到这里！<br/><br/>管理员统一配置接口后可直接对话讲题；当前也可一键复制截图和提问词发给任意 AI。</div>`
          }
        </div>

        <div class="anno-ai-input-wrap">
          <textarea id="aiQuestionInput" rows="2" placeholder="输入你想问这题的问题（已自动带上框选截图与页码）…"></textarea>
          <button type="button" class="btn-primary btn-xs" id="aiAskBtn" ${aiBusy ? "disabled" : ""}>${aiBusy ? "思考中…" : "发送给 AI"}</button>
        </div>

        <details class="anno-ai-cfg">
          <summary>自备个人 AI Key（可选 · 仅存本机）</summary>
          <div class="anno-ai-cfg-grid">
            <input type="url" id="aiCfgEndpoint" placeholder="OpenAI 兼容接口地址（.../chat/completions）" value="${esc(savedCfg.endpoint)}" />
            <input type="text" id="aiCfgModel" placeholder="模型名（如 gpt-4o-mini / gemini-2.5-flash / deepseek-chat）" value="${esc(savedCfg.model)}" />
            <input type="password" id="aiCfgKey" placeholder="API Key（仅存本机 localStorage）" value="${esc(savedCfg.apiKey)}" />
            <button type="button" class="btn-soft btn-xs" id="aiCfgSaveBtn">保存个人配置</button>
          </div>
        </details>`;

      aiBody.querySelector("#aiPanelLoginBtn")?.addEventListener("click", () => onRequestLogin?.("student"));
      aiBody.querySelector("#aiPanelRegBtn")?.addEventListener("click", () => onRequestLogin?.("register"));
      aiBody.querySelector("#aiStartSnipBtn")?.addEventListener("click", () => {
        startSnipTool();
      });
      aiBody.querySelector("#aiClearSnipBtn")?.addEventListener("click", () => {
        pendingSnip = null;
        renderPanel();
      });
      aiBody.querySelector("#aiSaveSnipWbBtn")?.addEventListener("click", () => {
        if (!pendingSnip?.dataUrl || !data) return;
        const pg = pendingSnip.page || getCurrentPage?.() || 1;
        const draftQ = aiBody.querySelector("#aiQuestionInput")?.value?.trim() || "";
        onAddToWrongbook?.({
          title: `${data.docName} · 第 ${pg} 页错题`,
          snipDataUrl: pendingSnip.dataUrl,
          docName: data.docName,
          docPath: data.docPath || currentFile?.path || "",
          repo: data.repo || currentFile?.repo || "",
          courseTitle: data.course || currentFile?.repoTitle || "",
          page: pg,
          aiExplanation: "",
          thinking: draftQ,
          sourceType: "pdf",
        });
      });
      aiBody.querySelectorAll("[data-ai-save-wb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!data) return;
          const idx = Number(btn.dataset.aiSaveWb);
          const msg = aiHistory[idx];
          if (!msg || msg.role !== "assistant") return;
          let prevUser = null;
          for (let i = idx - 1; i >= 0; i--) {
            if (aiHistory[i]?.role === "user") {
              prevUser = aiHistory[i];
              break;
            }
          }
          const pg = msg.page || prevUser?.page || pendingSnip?.page || getCurrentPage?.() || 1;
          const snipDataUrl = prevUser?.imageDataUrl || pendingSnip?.dataUrl || "";
          const sourceType = inferSourceType(currentFile, isPdf);
          onAddToWrongbook?.({
            title: isPdf ? `${data.docName} · 第 ${pg} 页错题` : `${data.docName} · 重点/错题`,
            snipDataUrl,
            docName: data.docName,
            docPath: data.docPath || currentFile?.path || "",
            repo: data.repo || currentFile?.repo || "",
            courseTitle: data.course || currentFile?.repoTitle || "",
            page: isPdf ? pg : 1,
            aiExplanation: msg.content || "",
            thinking: prevUser?.content || "",
            sourceType,
          });
        });
      });
      aiBody.querySelector("#aiDlSnipImgBtn")?.addEventListener("click", () => {
        if (!pendingSnip?.dataUrl) return;
        fetch(pendingSnip.dataUrl)
          .then((r) => r.blob())
          .then((blob) => {
            downloadBlob(blob, `${safeFileStem(data.docName)}_第${pendingSnip.page}页_框选题目.png`);
            onToast?.("已下载框选题目截图");
          });
      });
      aiBody.querySelector("#aiCopySnipImgBtn")?.addEventListener("click", async () => {
        if (!pendingSnip?.dataUrl) return;
        try {
          const blob = await (await fetch(pendingSnip.dataUrl)).blob();
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          onToast?.("截图已复制，可直接 Ctrl+V 粘贴给 AI！");
        } catch {
          onToast?.("当前浏览器不支持直接复制图片，请点「下载」");
        }
      });
      aiBody.querySelectorAll("[data-ai-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const inp = aiBody.querySelector("#aiQuestionInput");
          if (inp) {
            inp.value = btn.dataset.aiChip;
            inp.focus();
          }
        });
      });
      aiBody.querySelector("#aiCopyPromptBtn")?.addEventListener("click", () => {
        const q = aiBody.querySelector("#aiQuestionInput")?.value || "";
        onCopy?.(buildAiPrompt(q), "已复制 AI 复盘提问词，可直接粘贴到 Gemini / DeepSeek / Kimi");
      });
      aiBody.querySelector("#aiExportPngBtn")?.addEventListener("click", () => exportCurrentPagePng());
      aiBody.querySelector("#aiCfgSaveBtn")?.addEventListener("click", () => {
        const cfg = {
          endpoint: aiBody.querySelector("#aiCfgEndpoint")?.value.trim() || "",
          model: aiBody.querySelector("#aiCfgModel")?.value.trim() || "",
          apiKey: aiBody.querySelector("#aiCfgKey")?.value.trim() || "",
        };
        try {
          localStorage.setItem(AI_CFG_KEY, JSON.stringify(cfg));
        } catch {}
        onToast?.("已保存个人 AI 配置");
        renderPanel();
      });
      aiBody.querySelector("#aiAskBtn")?.addEventListener("click", () => sendAiQuestion(aiBody.querySelector("#aiQuestionInput")?.value || ""));
    }
  }

  function getSavedAiConfig() {
    let local = {};
    try {
      local = JSON.parse(localStorage.getItem(AI_CFG_KEY) || "{}");
    } catch {}
    return {
      endpoint: local.endpoint || siteConfig?.ai?.endpoint || "",
      model: local.model || siteConfig?.ai?.model || "",
      apiKey: local.apiKey || "",
    };
  }

  async function sendAiQuestion(rawQ) {
    const q = rawQ.trim();
    const snip = pendingSnip;
    const rt = auth?.getAiRuntime?.();
    if (rt?.requireLoginForAi && !auth?.getState?.().session && !rt?.hasPersonalKey) {
      onToast?.("请先登录或注册 A 院同学账号后再使用 AI 助教");
      onRequestLogin?.("student");
      return;
    }
    if (!q && !snip && countItems(data) === 0) {
      onToast?.("请先框选题目、输入问题或添加一些批注标记");
      return;
    }
    const prompt = buildAiPrompt(q || (snip ? `请详细讲解我框选的这道题（来自第 ${snip.page} 页），先讲知识点和思路，再给出分步推导与易错点。` : ""));
    if (auth?.chatWithAi) {
      const msgPage = snip?.page || getCurrentPage?.() || 1;
      aiHistory.push({
        role: "user",
        content: q || (snip ? `讲解第 ${snip.page} 页框选的这道题` : "请结合我的全部标记与疑问笔记，给我做一次复盘讲解。"),
        imageDataUrl: snip?.dataUrl || "",
        page: msgPage,
      });
      aiBusy = true;
      renderPanel();
      try {
        const reply = await auth.chatWithAi({
          prompt,
          imageDataUrl: snip?.dataUrl || "",
          docName: data?.docName || "",
          page: msgPage,
        });
        aiHistory.push({ role: "assistant", content: reply, page: msgPage });
        pendingSnip = null;
      } catch (err) {
        aiHistory.pop();
        if (err.code === "LOGIN_REQUIRED") {
          onToast?.(err.message);
          onRequestLogin?.("student");
        } else if (err.code === "NO_LIVE_AI") {
          onCopy?.(prompt, snip ? "尚未连接在线 AI，已自动复制提问词！可点「复制图/下载」把截图一并发给大模型" : "尚未配置在线 AI，已自动复制结构化提问词！");
        } else {
          aiHistory.push({ role: "assistant", content: `调用失败：${err.message}`, isError: true });
        }
      } finally {
        aiBusy = false;
        renderPanel();
      }
      return;
    }
    onCopy?.(prompt, "已复制 AI 复盘提问词！");
  }

  function startSnipTool() {
    snipIntent = "ai";
    const rt = auth?.getAiRuntime?.();
    if (rt?.requireLoginForAi && !auth?.getState?.().session && !rt?.hasPersonalKey) {
      onToast?.("请先登录或注册 A 院同学账号后再使用框选问 AI");
      onRequestLogin?.("student");
      return;
    }
    if (!isPdf) {
      onToast?.("框选截图适用于 PDF，其他格式可直接在右侧输入问题");
      openPanel("ai");
      return;
    }
    if (window.matchMedia("(max-width: 959px)").matches) {
      closePanel();
    }
    toggleRibbon(true);
    setTool("snip");
    onToast?.("在试卷上按住拖动框选任意题目，松开即自动发给 AI 助教");
  }

  function startWrongbookSnip() {
    if (!isPdf) {
      if (data && onAddToWrongbook) {
        onAddToWrongbook({
          title: `${data.docName} · 重点/错题`,
          snipDataUrl: "",
          docName: data.docName,
          docPath: data.docPath || currentFile?.path || "",
          repo: data.repo || currentFile?.repo || "",
          courseTitle: data.course || currentFile?.repoTitle || "",
          page: 1,
          aiExplanation: "",
          thinking: window.getSelection?.()?.toString?.().trim() || "",
          sourceType: inferSourceType(currentFile, false),
        });
        onToast?.("当前非 PDF 文档，已打开错题本编辑器，可 Ctrl+V 粘贴截图");
      } else {
        onToast?.("框选截图适用于 PDF；其他格式可直接在错题本中粘贴截图");
      }
      return;
    }
    if (window.matchMedia("(max-width: 959px)").matches) {
      closePanel();
    }
    toggleRibbon(true);
    snipIntent = "wrongbook";
    setTool("snip");
    onToast?.("拖动框选试卷题目区域，松手即打开错题本编辑器");
  }

  function captureCurrentPageToWrongbook({ useSnip = true } = {}) {
    if (!data) {
      onToast?.("请先打开一篇文档");
      return false;
    }
    if (!isPdf) {
      let imgDataUrl = "";
      const imgEl = $("#readerImageEl");
      if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        try {
          const scale = Math.min(1, 1440 / imgEl.naturalWidth, 1800 / imgEl.naturalHeight);
          const out = document.createElement("canvas");
          out.width = Math.max(1, Math.round(imgEl.naturalWidth * scale));
          out.height = Math.max(1, Math.round(imgEl.naturalHeight * scale));
          const octx = out.getContext("2d");
          if (octx) {
            octx.fillStyle = "#FFFFFF";
            octx.fillRect(0, 0, out.width, out.height);
            octx.drawImage(imgEl, 0, 0, out.width, out.height);
            imgDataUrl = out.toDataURL("image/png");
          }
        } catch {
          imgDataUrl = "";
        }
      }
      onAddToWrongbook?.({
        title: `${data.docName} · 重点/错题`,
        snipDataUrl: imgDataUrl,
        docName: data.docName,
        docPath: data.docPath || currentFile?.path || "",
        repo: data.repo || currentFile?.repo || "",
        courseTitle: data.course || currentFile?.repoTitle || "",
        page: 1,
        aiExplanation: "",
        thinking: window.getSelection?.()?.toString?.().trim() || "",
        sourceType: inferSourceType(currentFile, false),
      });
      return true;
    }

    const pg = getCurrentPage?.() || 1;
    let snipDataUrl = "";
    if (useSnip && pendingSnip?.dataUrl && Number(pendingSnip.page) === Number(pg)) {
      snipDataUrl = pendingSnip.dataUrl;
    } else {
      const baseCanvas = getPageCanvas?.(pg);
      if (!baseCanvas) {
        if (useSnip && pendingSnip?.dataUrl) {
          snipDataUrl = pendingSnip.dataUrl;
        } else {
          onToast?.("当前页尚未渲染完成");
          return false;
        }
      } else {
        const scale = Math.min(1, 1440 / Math.max(1, baseCanvas.width));
        const out = document.createElement("canvas");
        out.width = Math.max(1, Math.round(baseCanvas.width * scale));
        out.height = Math.max(1, Math.round(baseCanvas.height * scale));
        const octx = out.getContext("2d");
        octx.fillStyle = "#FFFFFF";
        octx.fillRect(0, 0, out.width, out.height);
        octx.drawImage(baseCanvas, 0, 0, out.width, out.height);
        drawStrokesToCtx(octx, data?.strokes?.[String(pg)] || [], out.width, out.height);
        drawPinMarkersToCtx(
          octx,
          (data?.pins || []).filter((x) => Number(x.page) === Number(pg)),
          out.width,
          out.height
        );
        snipDataUrl = out.toDataURL("image/png");
      }
    }

    onAddToWrongbook?.({
      title: `${data.docName} · 第 ${pg} 页错题`,
      snipDataUrl,
      docName: data.docName,
      docPath: data.docPath || currentFile?.path || "",
      repo: data.repo || currentFile?.repo || "",
      courseTitle: data.course || currentFile?.repoTitle || "",
      page: pg,
      aiExplanation: "",
      thinking: "",
      sourceType: "pdf",
    });
    return true;
  }

  /* ---------- Export Engines: Annotated PDF / Markdown / JSON / Page PNG ---------- */
  function exportMarkdown() {
    if (!data || countItems(data) === 0) {
      onToast?.("当前文档还没有批注或笔记");
      return false;
    }
    const md = buildReviewMarkdown();
    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${safeFileStem(data.docName)}_批注笔记.md`);
    markExported();
    onToast?.("已导出复习笔记 (.md)");
    return true;
  }

  function exportJson() {
    if (!data || countItems(data) === 0) {
      onToast?.("当前文档还没有批注或笔记");
      return false;
    }
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" }), `${safeFileStem(data.docName)}_批注备份.json`);
    markExported();
    onToast?.("已导出批注备份 (.json)");
    return true;
  }

  async function exportCurrentPagePng() {
    const pg = getCurrentPage?.() || 1;
    const baseCanvas = getPageCanvas?.(pg);
    if (!baseCanvas) {
      onToast?.("当前页尚未渲染完成");
      return;
    }
    const out = document.createElement("canvas");
    out.width = baseCanvas.width;
    out.height = baseCanvas.height;
    const ctx = out.getContext("2d");
    ctx.drawImage(baseCanvas, 0, 0);
    drawStrokesToCtx(ctx, data?.strokes?.[String(pg)] || [], out.width, out.height);
    drawPinMarkersToCtx(ctx, (data?.pins || []).filter((x) => Number(x.page) === pg), out.width, out.height);
    out.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `${safeFileStem(data.docName)}_第${pg}页_标注图.png`);
        onToast?.(`已导出第 ${pg} 页标注图 (PNG)`);
      }
    }, "image/png");
  }

  async function exportAnnotatedPdf() {
    if (!isPdf || !data) {
      return exportMarkdown();
    }
    if (countItems(data) === 0) {
      onToast?.("当前 PDF 还没有任何批注或标记");
      return false;
    }
    onToast?.("正在生成带批注 PDF，请稍候…");
    try {
      const [PDFLib, srcBytes] = await Promise.all([ensurePdfLib(), getPdfBytes?.()]);
      if (!srcBytes) throw new Error("无法获取原始 PDF 字节流");
      const pdfDoc = await PDFLib.PDFDocument.load(srcBytes, { ignoreEncryption: true });
      const pages = pdfDoc.getPages();

      for (let i = 0; i < pages.length; i++) {
        const pgNum = i + 1;
        const key = String(pgNum);
        const strokes = data.strokes?.[key] || [];
        const pins = (data.pins || []).filter((x) => Number(x.page) === pgNum);
        const flags = Array.from(normalizePageMarks(data.marks?.[key])).filter((fl) => Boolean(ANNO_KINDS[fl]));
        if (!strokes.length && !pins.length && !flags.length) continue;

        const pg = pages[i];
        const { width, height } = pg.getSize();
        const scale = 2;
        const overlay = document.createElement("canvas");
        overlay.width = Math.max(1, Math.round(width * scale));
        overlay.height = Math.max(1, Math.round(height * scale));
        const ctx = overlay.getContext("2d");
        drawStrokesToCtx(ctx, strokes, overlay.width, overlay.height);
        drawPinMarkersToCtx(ctx, pins, overlay.width, overlay.height);
        if (flags.length) {
          // Crisp corner marker tags placed side-by-side from right to left on exported PDF
          const bw = 112 * scale * 0.5;
          const bh = 22 * scale;
          const gap = 6 * scale;
          flags.forEach((flag, idx) => {
            const x = overlay.width - bw - 14 * scale - idx * (bw + gap);
            const y = 12 * scale;
            ctx.save();
            ctx.fillStyle = ANNO_KINDS[flag].color;
            ctx.fillRect(x, y, bw, bh);
            ctx.fillStyle = "#FFFFFF";
            ctx.font = `bold ${11 * scale}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(ANNO_KINDS[flag].short, x + bw / 2, y + bh / 2);
            ctx.restore();
          });
        }
        const pngData = overlay.toDataURL("image/png");
        const pngImg = await pdfDoc.embedPng(pngData);
        pg.drawImage(pngImg, { x: 0, y: 0, width, height });
      }

      const outBytes = await pdfDoc.save();
      downloadBlob(new Blob([outBytes], { type: "application/pdf" }), `${safeFileStem(data.docName)}_已批注.pdf`);
      const hasTextNotes = (data.pins || []).length > 0 || (data.notes || []).length > 0;
      markExported();
      if (!hasTextNotes) {
        onToast?.("已下载带批注 PDF！");
      } else {
        onToast?.("已下载带手绘/角标 PDF（如需纯文本文字笔记也可另点「导出笔记 (.md)」）");
      }
      return true;
    } catch (err) {
      console.warn("[AIAADC Anno] pdf-lib export failed:", err);
      onToast?.("生成带批注 PDF 失败，已改为导出复习笔记 (.md)");
      return exportMarkdown();
    }
  }

  /* ---------- Unsaved-Export Exit Guard ---------- */
  function confirmLeaveIfDirty() {
    if (!isDirty()) return Promise.resolve(true);
    return new Promise((resolve) => {
      $("#annoExitModal")?.remove();
      const cnt = countItems(data);
      const wrap = document.createElement("div");
      wrap.id = "annoExitModal";
      wrap.className = "anno-modal-backdrop";
      wrap.innerHTML = `
        <div class="anno-modal-card glass-surface" role="alertdialog" aria-modal="true" aria-label="未导出的批注提醒">
          <div class="anno-modal-head">
            <strong>你有 ${cnt} 处尚未导出的批注 / 笔记</strong>
            <button type="button" class="icon-btn" id="exitStayX" aria-label="留在本页">×</button>
          </div>
          <p class="anno-exit-desc">离开前要不要先下载保存到本地？即使直接离开，记录也会暂存在当前浏览器中。</p>
          <div class="anno-exit-actions">
            ${isPdf ? `<button type="button" class="btn-primary btn-sm" id="exitSavePdf">下载带批注 PDF 并离开</button>` : ""}
            <button type="button" class="btn-soft btn-sm" id="exitSaveMd">导出笔记 (.md) 并离开</button>
            <button type="button" class="btn-soft btn-sm" id="exitLeaveOnly">暂存浏览器，直接离开</button>
            <button type="button" class="btn-danger-ghost btn-sm" id="exitDiscardLeave">不保留，清空并直接离开</button>
            <button type="button" class="btn-ghost-plain btn-sm" id="exitStay">取消，继续阅读</button>
          </div>
        </div>`;
      document.body.appendChild(wrap);
      const done = (allow) => {
        wrap.remove();
        resolve(allow);
      };
      wrap.querySelector("#exitStayX")?.addEventListener("click", () => done(false));
      wrap.querySelector("#exitStay")?.addEventListener("click", () => done(false));
      wrap.querySelector("#exitLeaveOnly")?.addEventListener("click", () => done(true));
      wrap.querySelector("#exitDiscardLeave")?.addEventListener("click", () => {
        if (data?.docKey) {
          try {
            localStorage.removeItem(STORE_PREFIX + data.docKey);
          } catch {}
          data = emptyDocData(currentFile);
          undoStack = [];
          redoStacks.clear();
          refreshAllOverlays();
          updateBadges();
          if (panelOpen) renderPanel();
        }
        onToast?.("已清空当前文档批注");
        done(true);
      });
      wrap.querySelector("#exitSaveMd")?.addEventListener("click", () => {
        exportMarkdown();
        done(true);
      });
      wrap.querySelector("#exitSavePdf")?.addEventListener("click", async () => {
        const ok = await exportAnnotatedPdf();
        if (ok !== false) markExported();
        done(ok !== false);
      });
    });
  }

  /* ---------- Toolbar & Ribbon Bindings ---------- */
  function bindStaticControls() {
    $("#readerAnnoToggleBtn")?.addEventListener("click", () => {
      if (!isPdf && !ribbonOpen) {
        openPanel("notes");
        onToast?.("画笔适用于 PDF，已为你打开文字笔记栏");
        return;
      }
      toggleRibbon();
    });
    $("#readerNotesToggleBtn")?.addEventListener("click", () => togglePanel("notes"));
    $("#readerAiToggleBtn")?.addEventListener("click", () => togglePanel("ai"));
    $("#readerSidePanelClose")?.addEventListener("click", () => closePanel());

    document.querySelectorAll("#readerSidePanel [data-panel-tab]").forEach((b) => {
      b.addEventListener("click", () => openPanel(b.dataset.panelTab));
    });

    document.querySelectorAll("#annoRibbon [data-anno-tool]").forEach((b) => {
      b.addEventListener("click", () => {
        if (b.dataset.annoTool === "snip") snipIntent = "ai";
        setTool(b.dataset.annoTool);
      });
    });
    document.querySelectorAll("#annoRibbon [data-anno-color]").forEach((b) => {
      b.addEventListener("click", () => setColor(b.dataset.annoColor));
    });

    $("#annoMarkHardBtn")?.addEventListener("click", () => {
      if (!data) return;
      const pg = String(getCurrentPage?.() || 1);
      const added = togglePageMark(pg, "hard");
      refreshAllOverlays();
      touch();
      onToast?.(added ? `已将第 ${pg} 页标为「不会 / 疑问」` : `已取消第 ${pg} 页「不会 / 疑问」标记`);
    });

    $("#annoMarkKeyBtn")?.addEventListener("click", () => {
      if (!data) return;
      const pg = String(getCurrentPage?.() || 1);
      const added = togglePageMark(pg, "key");
      refreshAllOverlays();
      touch();
      onToast?.(added ? `已将第 ${pg} 页标为「重点必背」` : `已取消第 ${pg} 页「重点必背」标记`);
    });

    const undoBtn = $("#annoUndoBtn");
    undoBtn?.addEventListener("click", () => {
      undoLastStroke();
    });

    let redoBtn = $("#annoRedoBtn");
    if (!redoBtn && undoBtn && undoBtn.parentNode) {
      redoBtn = document.createElement("button");
      redoBtn.type = "button";
      redoBtn.className = "anno-tool-btn";
      redoBtn.id = "annoRedoBtn";
      redoBtn.disabled = true;
      redoBtn.title = "重做上一笔 (Ctrl+Y / Ctrl+Shift+Z)";
      redoBtn.textContent = "重做";
      undoBtn.parentNode.insertBefore(redoBtn, undoBtn.nextSibling);
    }
    redoBtn?.addEventListener("click", () => {
      redoLastStroke();
    });

    $("#annoClearPageBtn")?.addEventListener("click", () => {
      clearCurrentPage();
    });

    $("#annoRibbonExportPdfBtn")?.addEventListener("click", () => exportAnnotatedPdf());
    $("#annoRibbonExportMdBtn")?.addEventListener("click", () => exportMarkdown());

    const isAnnoModalOpen = () => {
      for (const sel of [
        "#annoPinDialog",
        "#annoExitModal",
        "#authModal",
        "#noteModal",
        "#wbEditorModal",
        "#wbShareModal",
        "#wbLightbox",
        "#wbReviewModal",
        "#shortcutsModal",
        "#mobileReaderSheet",
      ]) {
        const el = $(sel);
        if (el && !el.hidden) return true;
      }
      return false;
    };

    document.addEventListener("keydown", (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;
      if (!isPdf || !data) return;
      const readerActive =
        document.body?.classList?.contains("is-reader-active") ||
        $("#view-reader")?.classList?.contains("is-active");
      if (!readerActive) return;
      if (isEditableEventTarget(e.target) || isEditableEventTarget(document.activeElement)) return;
      if (isAnnoModalOpen()) return;

      const key = String(e.key || "").toLowerCase();
      const curPg = String(getCurrentPage?.() || 1);
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        if (hasPageStroke(curPg)) {
          undoLastStroke();
        }
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        if ((redoStacks.get(curPg)?.length || 0) > 0) {
          redoLastStroke();
        }
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth < 960 && panelOpen && ribbonOpen) {
        toggleRibbon(false);
      }
    });

    window.addEventListener("beforeunload", (e) => {
      if (document.body.classList.contains("is-reader-active") && isDirty()) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  bindStaticControls();

  function setDocument(file, pdfMode = false) {
    currentFile = file;
    isPdf = Boolean(pdfMode);
    activeScope = auth?.getActiveScopeId?.() || "";
    data = file ? loadScopedDoc(file) : null;
    if (data && file) {
      data.docPath = file.path || data.docPath || "";
    }
    snipIntent = "ai";
    undoStack = [];
    redoStacks.clear();
    aiHistory = [];
    pendingSnip = null;
    if (!isPdf && ribbonOpen) toggleRibbon(false);
    setTool("cursor");
    setColor(activeColor);
    updateBadges();
    if (panelOpen) renderPanel();
  }

  function refreshScope() {
    const nextScope = auth?.getActiveScopeId?.() || "";
    if (nextScope === activeScope) {
      if (panelOpen && panelTab === "ai") renderPanel();
      return;
    }
    activeScope = nextScope;
    if (currentFile) {
      data = loadScopedDoc(currentFile);
      undoStack = [];
      redoStacks.clear();
      refreshAllOverlays();
      updateBadges();
      if (panelOpen) renderPanel();
    }
  }

  return {
    setDocument,
    refreshScope,
    attachPageOverlay,
    confirmLeaveIfDirty,
    isDirty,
    toggleRibbon,
    openPanel,
    closePanel,
    isPanelOpen: () => panelOpen,
    updateBadges,
    getPageMarks,
    hasCurrentPageStroke: hasPageStroke,
    undoLastStroke,
    redoLastStroke,
    clearCurrentPage,
    exportAnnotatedPdf,
    exportMarkdown,
    startSnipTool,
    startWrongbookSnip,
    captureCurrentPageToWrongbook,
    getActiveTool: () => activeTool,
    rerenderAi: () => {
      if (panelOpen && panelTab === "ai") renderPanel();
    },
  };
}

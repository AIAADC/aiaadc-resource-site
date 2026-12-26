/* ==========================================================================
   AIAADC Study Portal v4 — Built-in Multi-Format Online Reader Engine
   Supports:
   - PDF (PDF.js multi-page DPR-crisp canvas + zoom + page nav + fit width)
   - Markdown (marked GFM prose + sanitized HTML + source copy)
   - Code / TeX / Text (line-numbered monospace viewer + copy)
   - Images (zoomable viewer)
   - Office (.ppt/.pptx/.doc/.docx/.xls/.xlsx via Office Online embed + fallback)
   - Remote rawUrl AND local Blob URLs (for Student Upload & Admin Review!)
   ========================================================================== */

const PDFJS_SCRIPTS = [
  "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js",
  "https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js",
];
const PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
const MARKED_SCRIPTS = [
  "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js",
  "https://unpkg.com/marked@12.0.2/marked.min.js",
];

const CODE_EXTS = new Set([
  "tex", "txt", "c", "cpp", "cc", "h", "hpp", "py", "js", "mjs", "ts", "jsx", "tsx",
  "json", "css", "html", "htm", "xml", "yml", "yaml", "sh", "bash", "m", "v", "sv",
  "sql", "csv", "ini", "cfg", "toml", "java", "rs", "go", "rb", "php", "gitignore",
]);

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"]);
const OFFICE_EXTS = new Set(["ppt", "pptx", "doc", "docx", "xls", "xlsx"]);
const OFFICE_PREVIEW_EXTS = new Set(["ppt", "pptx", "doc", "docx"]);

function ensureReaderUxStyles() {
  if (typeof document === "undefined" || !document.head) return;
  if (document.getElementById("readerUxProStyle")) return;
  const style = document.createElement("style");
  style.id = "readerUxProStyle";
  style.textContent = `
:where(body.is-reader-active .reader-layout.is-split-compare.is-rail-collapsed) {
  grid-template-columns: minmax(0, 1fr);
}
:where(body.is-reader-active .reader-layout.is-split-compare.is-rail-collapsed.is-anno-open) {
  grid-template-columns: minmax(0, 1fr) 316px;
}
:where(.reader-layout.is-split-compare .reader-stage) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  overflow: hidden;
  padding: 10px 12px;
  align-items: stretch;
}
:where(.reader-layout.is-split-compare .reader-canvas-host) {
  order: 1;
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  overflow-x: auto;
  overscroll-behavior: contain;
  padding-right: 4px;
}
:where(.reader-twin-pane) {
  order: 2;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-left: 1px solid var(--line, rgba(120, 110, 150, 0.22));
  padding-left: 12px;
}
:where(.reader-stage.is-split-swapped .reader-canvas-host) {
  order: 2;
}
:where(.reader-stage.is-split-swapped .reader-twin-pane) {
  order: 1;
  border-left: 0;
  border-right: 1px solid var(--line, rgba(120, 110, 150, 0.22));
  padding-left: 0;
  padding-right: 12px;
}
:where(.reader-twin-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 6px 10px;
  margin-bottom: 10px;
  border-radius: 10px;
  background: var(--surface-soft, rgba(124, 58, 237, 0.06));
  border: 1px solid var(--line, rgba(120, 110, 150, 0.2));
  flex-shrink: 0;
}
:where(.reader-twin-head-left) {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1 1 160px;
}
:where(.reader-twin-title) {
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
:where(.reader-twin-controls) {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
:where(.reader-twin-body) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: auto;
  overscroll-behavior: contain;
}
:where(.twin-pages-stack) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  min-width: 100%;
}
:where(.twin-page-sheet) {
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
:where(.twin-render-canvas) {
  display: block;
  background: #ffffff;
  border-radius: 6px;
  box-shadow: 0 2px 12px rgba(15, 10, 36, 0.12);
}
:where(.reader-twin-loading) {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 12px;
  font-size: 13px;
  color: var(--ink-soft, inherit);
}
:where(.reader-office-pdf-bar) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  width: 100%;
  padding: 8px 12px;
  margin-bottom: 12px;
  border-radius: 10px;
  background: var(--purple-soft, rgba(124, 58, 237, 0.08));
  border: 1px solid var(--purple-border, rgba(124, 58, 237, 0.24));
  font-size: 12.5px;
}
:where(.reader-office-pdf-msg) {
  color: var(--ink, inherit);
  font-weight: 500;
}
:where(.reader-office-pdf-actions) {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
:where(.reader-page-jump-input) {
  width: 54px;
  padding: 1px 4px;
  border: 1px solid var(--purple, #7C3AED);
  border-radius: 6px;
  background: var(--surface, #ffffff);
  color: var(--ink, inherit);
  font: inherit;
  text-align: center;
  outline: none;
  -moz-appearance: textfield;
}
:where(.reader-page-jump-input::-webkit-outer-spin-button),
:where(.reader-page-jump-input::-webkit-inner-spin-button) {
  -webkit-appearance: none;
  margin: 0;
}
`;
  document.head.appendChild(style);
}

function getFileMemoryKey(file) {
  if (!file) return "";
  if (file.repo || file.path) return `${file.repo || ""}::${file.path || ""}`;
  if (file.rawUrl) return `url::${file.rawUrl}`;
  return `local::${file.name || "untitled"}::${file.size || 0}`;
}

function normalizePreviewUrls(info) {
  if (!info || typeof info !== "object") return [];
  if (Array.isArray(info.pdfUrls)) {
    return info.pdfUrls.map((u) => String(u || "").trim()).filter(Boolean);
  }
  if (typeof info.pdfUrl === "string" && info.pdfUrl.trim()) {
    return [info.pdfUrl.trim()];
  }
  return [];
}

function setBtnLabel(btn, text) {
  if (!btn) return;
  const span = btn.querySelector("span");
  if (span) span.textContent = text;
  else btn.textContent = text;
}

const scriptPromises = new Map();

function loadScriptOnce(src) {
  if (scriptPromises.has(src)) return scriptPromises.get(src);
  const p = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "1") {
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
        s.dataset.loaded = "1";
        resolve();
      },
      { once: true }
    );
    s.addEventListener("error", () => {
      scriptPromises.delete(src);
      s.remove();
      reject(new Error(`Failed to load ${src}`));
    }, { once: true });
    document.head.appendChild(s);
  });
  scriptPromises.set(src, p);
  return p;
}

async function loadScriptWithFallback(urls) {
  let lastErr = new Error("No script URLs");
  for (const url of urls) {
    try {
      await loadScriptOnce(url);
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function ensurePdfJs() {
  if (!window.pdfjsLib) {
    await loadScriptWithFallback(PDFJS_SCRIPTS);
  }
  if (!window.pdfjsLib) throw new Error("PDF.js failed to initialize");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  return window.pdfjsLib;
}

async function ensureMarked() {
  if (!window.marked) {
    await loadScriptWithFallback(MARKED_SCRIPTS);
  }
  if (!window.marked) throw new Error("marked failed to initialize");
  return window.marked;
}

function escHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function fmtSize(bytes) {
  const b = Number(bytes || 0);
  if (b <= 0) return "";
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${b} B`;
}

function toJsDelivr(rawUrl) {
  const m = String(rawUrl || "").match(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/
  );
  if (!m) return null;
  return `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}`;
}

function getCandidateUrls(file) {
  const raw = String(file?.rawUrl || "").trim();
  if (!raw) return [];
  if (raw.startsWith("blob:") || raw.startsWith("data:")) return [raw];
  const jd = toJsDelivr(raw);
  const size = Number(file?.size || 0);
  // jsDelivr is blazing-fast & CORS-clean in Mainland China for files <= 18 MB
  if (jd && (size <= 0 || size <= 18 * 1024 * 1024)) {
    return [jd, raw];
  }
  return jd ? [raw, jd] : [raw];
}

async function fetchTextWithFallback(file) {
  const urls = getCandidateUrls(file);
  let lastErr = new Error("No readable URL");
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) return await res.text();
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function inferExt(file) {
  if (file.ext) return String(file.ext).toLowerCase().replace(/^\./, "");
  const name = String(file.name || "");
  const idx = name.lastIndexOf(".");
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : "";
}

function sanitizeHtml(rawHtml) {
  const tpl = document.createElement("template");
  tpl.innerHTML = rawHtml;
  const blockedTags = ["script", "iframe", "object", "embed", "style", "form", "input", "meta", "link"];
  tpl.content.querySelectorAll(blockedTags.join(",")).forEach((n) => n.remove());
  tpl.content.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
      } else if ((name === "href" || name === "src") && val.startsWith("javascript:")) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === "A") {
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noreferrer");
    }
  });
  return tpl.innerHTML;
}

export function createReader({
  onBack,
  onSelectSibling,
  onToast,
  copyText,
  onAttachPdfPage,
  onDocumentOpen,
  onPageChange,
  onAddToWrongbook,
  resolveTwinPair,
  resolveOfficePreviewUrl,
}) {
  const $ = (sel) => document.querySelector(sel);
  ensureReaderUxStyles();

  const pageMemory = new Map();
  let currentFile = null;
  let currentSiblings = [];
  let currentTwinPair = null;
  let pendingTwinRestore = null;
  let activeOfficePreview = null; // { file, ext, pdfUrls, pages }
  let renderSeq = 0;
  let pdfDoc = null;
  let pdfScale = 1;
  let pdfCurrentPage = 1;
  let pdfTotalPages = 1;
  let pdfRenderedPages = 0;
  let pageObserver = null;
  let imageZoom = 1;
  let isEditingPageJump = false;

  // Wide-screen split-compare right pane state
  let splitCompareActive = false;
  let twinRenderSeq = 0;
  let twinPdfDoc = null;
  let twinFile = null;
  let twinScale = 1;
  let twinCurrentPage = 1;
  let twinTotalPages = 1;
  let twinRenderedPages = 0;
  let twinPageObserver = null;
  let twinLazyObserver = null;
  let twinIsEditingPageJump = false;

  const railToggleBtn = $("#readerRailToggle");
  const readerLayout = $("#readerLayout");
  const pdfControls = $("#readerPdfControls");

  function rememberPage(file, page) {
    const key = getFileMemoryKey(file);
    const pg = Math.max(1, Math.floor(Number(page) || 0));
    if (key && pg >= 1) {
      pageMemory.set(key, pg);
    }
  }

  function rememberCurrentPage() {
    if (currentFile && pdfDoc && pdfCurrentPage >= 1) {
      rememberPage(currentFile, pdfCurrentPage);
    }
    if (twinFile && twinPdfDoc && twinCurrentPage >= 1) {
      rememberPage(twinFile, twinCurrentPage);
    }
  }

  function syncPdfModeButtons(isPdfMode) {
    const showPdfOnly = Boolean(isPdfMode);
    for (const sel of ["#readerAnnoToggleBtn", "#readerNotesToggleBtn", "#mAnnoToggleBtn", "#mNotesToggleBtn"]) {
      const el = $(sel);
      if (el) el.hidden = !showPdfOnly;
    }
    const mExpPdfBtn = $("#mSheetExportPdfBtn");
    if (mExpPdfBtn) mExpPdfBtn.hidden = !showPdfOnly;
    const mSheetSnipBtn = $("#mSheetSnipBtn");
    if (mSheetSnipBtn) mSheetSnipBtn.hidden = !showPdfOnly;

    if (!showPdfOnly) {
      const ribbon = $("#annoRibbon");
      if (ribbon) ribbon.hidden = true;
      $("#readerAnnoToggleBtn")?.classList.remove("is-active");
      $("#mAnnoToggleBtn")?.classList.remove("is-active");
      const sidePanel = $("#readerSidePanel");
      const notesBody = $("#readerNotesTabBody");
      if (sidePanel && !sidePanel.hidden && notesBody && !notesBody.hidden) {
        const closeBtn = $("#readerSidePanelClose");
        if (closeBtn) closeBtn.click();
        else {
          sidePanel.hidden = true;
          readerLayout?.classList.remove("is-anno-open");
        }
      }
    }
  }

  function ensureTwinButtons() {
    let switchBtn = $("#readerTwinSwitchBtn");
    let splitBtn = $("#readerTwinSplitBtn");
    const toolbarRight = $(".reader-toolbar-right");
    if (toolbarRight && (!switchBtn || !splitBtn)) {
      const anchor = $("#readerAnnoToggleBtn") || toolbarRight.firstElementChild;
      if (!switchBtn) {
        switchBtn = document.createElement("button");
        switchBtn.id = "readerTwinSwitchBtn";
        switchBtn.type = "button";
        switchBtn.className = "btn-soft btn-sm";
        switchBtn.hidden = true;
        switchBtn.textContent = "切解析版";
        if (anchor) toolbarRight.insertBefore(switchBtn, anchor);
        else toolbarRight.appendChild(switchBtn);
      }
      if (!splitBtn) {
        splitBtn = document.createElement("button");
        splitBtn.id = "readerTwinSplitBtn";
        splitBtn.type = "button";
        splitBtn.className = "btn-soft btn-sm desktop-only-inline";
        splitBtn.hidden = true;
        splitBtn.textContent = "分屏对照";
        if (anchor) toolbarRight.insertBefore(splitBtn, anchor);
        else toolbarRight.appendChild(splitBtn);
      }
    }
    return { switchBtn, splitBtn };
  }

  function getCounterpartLabel(pair) {
    if (!pair) return "";
    if (pair.counterpartLabel) return String(pair.counterpartLabel);
    return pair.kind === "print" ? "解析版" : "试题版";
  }

  function updateTwinButtons() {
    const { switchBtn, splitBtn } = ensureTwinButtons();
    const hasPair = Boolean(currentTwinPair?.counterpart);
    const label = getCounterpartLabel(currentTwinPair);
    const switchText = label ? (label.startsWith("切") ? label : `切${label}`) : "切解析版";

    if (switchBtn) {
      switchBtn.hidden = !hasPair;
      if (hasPair) {
        setBtnLabel(switchBtn, switchText);
        switchBtn.title = `一键切换到${label}（自动记忆各自页码）`;
      }
    }
    if (splitBtn) {
      const canSplit = hasPair && (typeof window === "undefined" || window.innerWidth >= 1024);
      splitBtn.hidden = !canSplit;
      setBtnLabel(splitBtn, splitCompareActive ? "退出分屏" : "分屏对照");
      splitBtn.classList.toggle("is-active", splitCompareActive);
      splitBtn.setAttribute("aria-pressed", String(splitCompareActive));
      splitBtn.title = splitCompareActive ? "退出左右分屏双 PDF 对照" : "宽屏左右分屏双 PDF 对照阅读";
    }
  }

  function setLoading(show, msg = "正在加载文档内容…") {
    const el = $("#readerLoading");
    if (!el) return;
    el.hidden = !show;
    const textSpan = el.querySelector("span:last-child");
    if (textSpan) textSpan.textContent = msg;
  }

  function cleanupTwinPane() {
    if (twinFile && twinPdfDoc && twinCurrentPage >= 1) {
      rememberPage(twinFile, twinCurrentPage);
    }
    twinRenderSeq += 1;
    if (twinPageObserver) {
      twinPageObserver.disconnect();
      twinPageObserver = null;
    }
    if (twinLazyObserver) {
      twinLazyObserver.disconnect();
      twinLazyObserver = null;
    }
    if (twinPdfDoc) {
      try {
        twinPdfDoc.destroy();
      } catch {
        // ignore cleanup error
      }
      twinPdfDoc = null;
    }
    twinFile = null;
    twinCurrentPage = 1;
    twinTotalPages = 1;
    twinRenderedPages = 0;
    twinIsEditingPageJump = false;
    splitCompareActive = false;

    $("#readerTwinPane")?.remove();
    readerLayout?.classList.remove("is-split-compare");
    $("#readerStage")?.classList.remove("is-split-swapped");
    updateTwinButtons();
  }

  function cleanupPdfState() {
    rememberCurrentPage();
    if (pageObserver) {
      pageObserver.disconnect();
      pageObserver = null;
    }
    if (pdfDoc) {
      try {
        pdfDoc.destroy();
      } catch {
        // ignore cleanup error
      }
      pdfDoc = null;
    }
    activeOfficePreview = null;
    pdfCurrentPage = 1;
    pdfTotalPages = 1;
    pdfRenderedPages = 0;
    isEditingPageJump = false;
    $("#pdfPageInfo")?.classList.remove("is-editing");
    if (pdfControls) pdfControls.hidden = true;
    const mDockPager = $("#mDockPager");
    const mSheetZoomRow = $("#mSheetZoomRow");
    if (mDockPager) mDockPager.hidden = true;
    if (mSheetZoomRow) mSheetZoomRow.hidden = true;
  }

  function updatePdfToolbar() {
    const pageInfo = $("#pdfPageInfo");
    const zoomInfo = $("#pdfZoomInfo");
    const prevBtn = $("#pdfPrevBtn");
    const nextBtn = $("#pdfNextBtn");
    if (pageInfo) {
      pageInfo.style.cursor = "pointer";
      pageInfo.title = "点击输入页码回车跳转";
      pageInfo.setAttribute("role", "button");
      pageInfo.setAttribute("tabindex", "0");
      pageInfo.setAttribute("aria-label", `当前第 ${pdfCurrentPage} 页，共 ${pdfTotalPages} 页，点击输入页码跳转`);
      if (!isEditingPageJump) {
        pageInfo.textContent = `${pdfCurrentPage} / ${pdfTotalPages}`;
      }
    }
    if (zoomInfo) zoomInfo.textContent = `${Math.round(pdfScale * 100)}%`;
    if (prevBtn) prevBtn.disabled = pdfCurrentPage <= 1;
    if (nextBtn) nextBtn.disabled = pdfCurrentPage >= pdfTotalPages;

    const mPageInfo = $("#mPdfPageInfo");
    const mZoomInfo = $("#mPdfZoomInfo");
    const mPrevBtn = $("#mPdfPrevBtn");
    const mNextBtn = $("#mPdfNextBtn");
    if (mPageInfo) mPageInfo.textContent = `${pdfCurrentPage}/${pdfTotalPages}`;
    if (mZoomInfo) mZoomInfo.textContent = `${Math.round(pdfScale * 100)}%`;
    if (mPrevBtn) mPrevBtn.disabled = pdfCurrentPage <= 1;
    if (mNextBtn) mNextBtn.disabled = pdfCurrentPage >= pdfTotalPages;
  }

  function beginInlinePageJump({
    el,
    getCurrent,
    getTotal,
    isEditing,
    setEditing,
    isStale,
    formatText,
    onJump,
  }) {
    if (!el || isEditing()) return;
    const total = Math.max(1, Number(getTotal()) || 1);
    const cur = Math.max(1, Math.min(total, Number(getCurrent()) || 1));
    setEditing(true);
    el.classList.add("is-editing");

    const input = document.createElement("input");
    input.className = "reader-page-jump-input";
    input.type = "number";
    input.min = "1";
    input.max = String(total);
    input.setAttribute("min", "1");
    input.setAttribute("max", String(total));
    input.value = String(cur);
    input.setAttribute("aria-label", "输入页码回车跳转");

    el.innerHTML = "";
    el.appendChild(input);
    input.focus();
    input.select?.();

    let settled = false;
    const finish = (apply) => {
      if (settled) return;
      settled = true;
      const raw = input.value.trim();
      setEditing(false);
      el.classList.remove("is-editing");
      if (isStale?.()) return;
      if (apply && raw !== "" && Number.isFinite(Number(raw))) {
        const target = Math.max(1, Math.min(total, Math.round(Number(raw))));
        el.textContent = formatText(target, total);
        onJump(target);
      } else {
        const latestCur = Math.max(1, Math.min(total, Number(getCurrent()) || 1));
        el.textContent = formatText(latestCur, total);
      }
    };

    input.addEventListener("click", (e) => e.stopPropagation());
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        finish(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener("blur", () => finish(true));
  }

  function renderSiblingRail(file, siblings) {
    const railTitle = $("#readerRailTitle");
    const railList = $("#readerRailList");
    if (!railList) return;

    const list = Array.isArray(siblings) && siblings.length ? siblings : [file];
    if (railTitle) {
      railTitle.textContent = `同目录文件（${list.length}）`;
    }

    railList.innerHTML = list
      .map((item, idx) => {
        const isCurrent =
          (file.path && item.path && file.path === item.path && file.repo === item.repo) ||
          (file.rawUrl && item.rawUrl && file.rawUrl === item.rawUrl) ||
          item.name === file.name;
        const ext = inferExt(item).toUpperCase() || "FILE";
        return `
        <button
          type="button"
          class="reader-rail-item${isCurrent ? " is-active" : ""}"
          data-rail-idx="${idx}"
          title="${escHtml(item.name)}"
        >
          <span class="reader-rail-name">${escHtml(item.name)}</span>
          <span class="reader-rail-meta">
            <span class="ext-badge">${escHtml(ext)}</span>
            ${item.size ? `<span>${fmtSize(item.size)}</span>` : ""}
          </span>
        </button>`;
      })
      .join("");

    // Scroll active sibling into view softly
    railList.querySelector(".reader-rail-item.is-active")?.scrollIntoView({ block: "nearest" });
  }

  function renderFallbackCard(host, file, headline, desc) {
    const canDownload = Boolean(file.rawUrl) && inferExt(file) !== "project";
    host.innerHTML = `
      <div class="reader-fallback-card">
        <h3>${escHtml(headline)}</h3>
        <p>${escHtml(desc)}</p>
        <div class="reader-fallback-actions">
          ${
            canDownload
              ? `<a class="btn-primary" href="${escHtml(file.rawUrl)}" target="_blank" rel="noreferrer" download="${escHtml(file.name)}">下载原文件</a>`
              : ""
          }
          ${
            file.viewUrl
              ? `<a class="btn-soft" href="${escHtml(file.viewUrl)}" target="_blank" rel="noreferrer">在 GitHub 打开</a>`
              : ""
          }
        </div>
      </div>`;
  }

  async function renderPdfPages(token, startPage, endPage, stackEl) {
    if (!pdfDoc || token !== renderSeq) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (let p = startPage; p <= endPage; p++) {
      if (token !== renderSeq || !pdfDoc) return;
      const page = await pdfDoc.getPage(p);
      if (token !== renderSeq) return;

      const viewport = page.getViewport({ scale: pdfScale });
      const sheet = document.createElement("figure");
      sheet.className = "pdf-page-sheet";
      sheet.dataset.page = String(p);

      const canvas = document.createElement("canvas");
      canvas.className = "pdf-render-canvas";
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      canvas.setAttribute("aria-label", `第 ${p} 页`);

      const caption = document.createElement("figcaption");
      caption.className = "pdf-page-caption tabular-nums";
      caption.textContent = `第 ${p} 页 / 共 ${pdfTotalPages} 页`;

      sheet.appendChild(canvas);
      sheet.appendChild(caption);
      stackEl.appendChild(sheet);

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
      onAttachPdfPage?.(sheet, p);
      pdfRenderedPages = Math.max(pdfRenderedPages, p);
      pageObserver?.observe(sheet);
    }
  }

  function renderOfficePdfBar(host, token) {
    if (!activeOfficePreview || !host) return;
    const { file, ext } = activeOfficePreview;
    const bar = document.createElement("div");
    bar.className = "reader-office-pdf-bar";
    bar.innerHTML = `
      <span class="reader-office-pdf-msg">已启用高清 PDF 极速预览（支持批注 / 跳页 / 框选问 AI 与错题本）</span>
      <div class="reader-office-pdf-actions">
        ${
          file.rawUrl
            ? `<a class="btn-soft btn-xs" href="${escHtml(file.rawUrl)}" target="_blank" rel="noreferrer" download="${escHtml(file.name)}">下载原文件</a>`
            : ""
        }
        <button type="button" class="btn-soft btn-xs" id="officeSwitchOnlineBtn">切微软在线预览</button>
        <button type="button" class="btn-soft btn-xs wb-capture-btn" id="officePdfAddWbBtn">+ 加入错题本</button>
      </div>`;
    host.appendChild(bar);

    bar.querySelector("#officeSwitchOnlineBtn")?.addEventListener("click", () => {
      if (token !== renderSeq) return;
      const savedPreview = activeOfficePreview;
      switchOfficeToOnline(file, ext, savedPreview);
    });
    bar.querySelector("#officePdfAddWbBtn")?.addEventListener("click", () => {
      let snipDataUrl = "";
      try {
        const baseCanvas = getPageCanvas(pdfCurrentPage);
        if (baseCanvas && baseCanvas.width > 0 && baseCanvas.height > 0) {
          const scale = Math.min(1, 1440 / baseCanvas.width);
          const out = document.createElement("canvas");
          out.width = Math.max(1, Math.round(baseCanvas.width * scale));
          out.height = Math.max(1, Math.round(baseCanvas.height * scale));
          const octx = out.getContext("2d");
          if (octx) {
            octx.fillStyle = "#FFFFFF";
            octx.fillRect(0, 0, out.width, out.height);
            octx.drawImage(baseCanvas, 0, 0, out.width, out.height);
            snipDataUrl = out.toDataURL("image/png");
          }
        }
      } catch {
        snipDataUrl = "";
      }
      onAddToWrongbook?.({
        title: `${file.name} · 第 ${pdfCurrentPage} 页重点/错题`,
        snipDataUrl,
        docName: file.name,
        docPath: file.path || "",
        repo: file.repo || "",
        courseTitle: file.repoTitle || file.repo || "",
        page: pdfCurrentPage,
        aiExplanation: "",
        thinking: "",
        sourceType: "office",
      });
    });
  }

  function switchOfficeToOnline(file, ext, savedPreview = null) {
    cleanupTwinPane();
    cleanupPdfState();
    const host = $("#readerCanvasHost");
    if (host) {
      host.innerHTML = "";
      host.classList.add("is-office-mode");
    }
    syncPdfModeButtons(false);
    onDocumentOpen?.(file, false);
    openOffice(file, ext, savedPreview);
  }

  async function rebuildPdfCanvas(token) {
    const host = $("#readerCanvasHost");
    if (!host || !pdfDoc || token !== renderSeq) return;
    const savedPage = Math.max(1, Math.min(pdfTotalPages, pdfCurrentPage || 1));

    if (pageObserver) {
      pageObserver.disconnect();
      pageObserver = null;
    }

    host.innerHTML = "";
    renderOfficePdfBar(host, token);
    const stack = document.createElement("div");
    stack.className = "pdf-pages-stack";
    host.appendChild(stack);

    const pageRatios = new Map();
    pageObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pg = Number(entry.target?.dataset?.page);
          if (!pg) continue;
          if (entry.isIntersecting) {
            pageRatios.set(pg, entry.intersectionRatio);
          } else {
            pageRatios.delete(pg);
          }
        }
        let bestPg = 0;
        let bestRatio = -1;
        for (const [pg, ratio] of pageRatios.entries()) {
          if (ratio > bestRatio + 0.01 || (Math.abs(ratio - bestRatio) <= 0.01 && (bestPg === 0 || pg < bestPg))) {
            bestRatio = ratio;
            bestPg = pg;
          }
        }
        if (bestPg > 0 && bestPg !== pdfCurrentPage) {
          pdfCurrentPage = bestPg;
          rememberPage(currentFile, pdfCurrentPage);
          updatePdfToolbar();
          onPageChange?.(pdfCurrentPage);
        }
      },
      { threshold: [0, 0.15, 0.35, 0.55, 0.75, 0.95] }
    );

    const initialBatch = Math.min(pdfTotalPages, Math.max(12, savedPage));
    pdfRenderedPages = 0;
    await renderPdfPages(token, 1, initialBatch, stack);
    if (token !== renderSeq) return;
    pdfCurrentPage = savedPage;
    rememberPage(currentFile, pdfCurrentPage);
    if (savedPage > 1) {
      host.querySelector(`.pdf-page-sheet[data-page="${savedPage}"]`)?.scrollIntoView({ behavior: "instant", block: "start" });
    }

    if (pdfRenderedPages < pdfTotalPages) {
      const moreWrap = document.createElement("div");
      moreWrap.className = "pdf-more-wrap";
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "btn-soft";
      const updateMoreText = () => {
        const left = pdfTotalPages - pdfRenderedPages;
        moreBtn.textContent = `继续渲染剩余 ${left} 页`;
      };
      updateMoreText();
      moreBtn.addEventListener("click", async () => {
        moreBtn.disabled = true;
        moreBtn.textContent = "正在渲染页面…";
        const nextEnd = Math.min(pdfTotalPages, pdfRenderedPages + 12);
        await renderPdfPages(token, pdfRenderedPages + 1, nextEnd, stack);
        if (token !== renderSeq) return;
        if (pdfRenderedPages >= pdfTotalPages) {
          moreWrap.remove();
        } else {
          moreBtn.disabled = false;
          updateMoreText();
        }
      });
      moreWrap.appendChild(moreBtn);
      host.appendChild(moreWrap);
    }

    updatePdfToolbar();
  }

  async function computeFitScale() {
    if (!pdfDoc) return 1;
    const host = $("#readerCanvasHost");
    const stage = $("#readerStage");
    const page1 = await pdfDoc.getPage(1);
    const vp = page1.getViewport({ scale: 1 });
    const gutter = window.innerWidth < 768 ? 8 : splitCompareActive ? 28 : 44;
    const containerW = splitCompareActive
      ? (host?.clientWidth || Math.floor((stage?.clientWidth || 960) / 2))
      : (stage?.clientWidth || 960);
    const availW = Math.max(240, containerW - gutter);
    return Math.max(0.42, Math.min(1.85, availW / vp.width));
  }

  async function openPdf(file, token, initialPage = 1, overrideUrls = null) {
    const host = $("#readerCanvasHost");
    if (!host) return false;
    setLoading(true, activeOfficePreview ? "正在加载高清 PDF 极速预览…" : "正在加载 PDF 引擎与文档页面…");

    try {
      const pdfjsLib = await ensurePdfJs();
      if (token !== renderSeq) return false;

      const urls = Array.isArray(overrideUrls) && overrideUrls.length
        ? overrideUrls
        : getCandidateUrls(file);
      let doc = null;
      let lastErr = new Error("PDF URL unavailable");
      for (const candidateUrl of urls) {
        if (token !== renderSeq) return false;
        try {
          const loadingTask = pdfjsLib.getDocument({
            url: candidateUrl,
            withCredentials: false,
            isEvalSupported: false,
            cMapUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/",
            cMapPacked: true,
            standardFontDataUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/",
          });
          doc = await loadingTask.promise;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (!doc) throw lastErr;
      if (token !== renderSeq) {
        doc.destroy();
        return false;
      }

      pdfDoc = doc;
      pdfTotalPages = doc.numPages || 1;
      pdfCurrentPage = Math.max(1, Math.min(pdfTotalPages, Number(initialPage) || 1));
      rememberPage(file, pdfCurrentPage);
      pdfScale = await computeFitScale();
      if (token !== renderSeq) return false;

      if (pdfControls) pdfControls.hidden = false;
      const mDockPager = $("#mDockPager");
      const mSheetZoomRow = $("#mSheetZoomRow");
      if (mDockPager) mDockPager.hidden = false;
      if (mSheetZoomRow) mSheetZoomRow.hidden = false;
      updatePdfToolbar();
      setLoading(false);
      await rebuildPdfCanvas(token);
      if (token !== renderSeq) return false;
      onPageChange?.(pdfCurrentPage);
      return true;
    } catch (err) {
      if (token !== renderSeq) return false;
      console.warn("[AIAADC Reader] PDF.js render fallback:", err);
      setLoading(false);
      if (activeOfficePreview) {
        const { file: officeFile, ext: officeExt } = activeOfficePreview;
        switchOfficeToOnline(officeFile, officeExt, null);
        return false;
      }
      renderFallbackCard(
        host,
        file,
        "PDF 暂时无法直接渲染",
        "可能是外部网络拦截或文件体积较大，你可以直接下载原文件或在 GitHub 打开查看。"
      );
      return false;
    }
  }

  /* ---------- Wide-Screen Split-Compare Twin PDF Pane ---------- */
  function updateTwinToolbar() {
    const pageInfo = $("#twinPageInfo");
    const zoomInfo = $("#twinZoomInfo");
    const prevBtn = $("#twinPrevBtn");
    const nextBtn = $("#twinNextBtn");
    if (pageInfo) {
      pageInfo.style.cursor = "pointer";
      pageInfo.title = "点击输入页码回车跳转";
      if (!twinIsEditingPageJump) {
        pageInfo.textContent = `${twinCurrentPage} / ${twinTotalPages}`;
      }
    }
    if (zoomInfo) zoomInfo.textContent = `${Math.round(twinScale * 100)}%`;
    if (prevBtn) prevBtn.disabled = twinCurrentPage <= 1;
    if (nextBtn) nextBtn.disabled = twinCurrentPage >= twinTotalPages;
  }

  async function computeTwinFitScale() {
    if (!twinPdfDoc) return 1;
    const body = $("#readerTwinBody");
    const stage = $("#readerStage");
    const page1 = await twinPdfDoc.getPage(1);
    const vp = page1.getViewport({ scale: 1 });
    const availW = Math.max(220, (body?.clientWidth || Math.floor((stage?.clientWidth || 960) / 2)) - 28);
    return Math.max(0.42, Math.min(1.85, availW / vp.width));
  }

  async function renderTwinPages(token, startPage, endPage, stackEl) {
    if (!twinPdfDoc || token !== twinRenderSeq || !stackEl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (let p = startPage; p <= endPage; p++) {
      if (token !== twinRenderSeq || !twinPdfDoc) return;
      const page = await twinPdfDoc.getPage(p);
      if (token !== twinRenderSeq) return;

      const viewport = page.getViewport({ scale: twinScale });
      const sheet = document.createElement("figure");
      sheet.className = "twin-page-sheet";
      sheet.dataset.twinPage = String(p);

      const canvas = document.createElement("canvas");
      canvas.className = "twin-render-canvas";
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      canvas.setAttribute("aria-label", `对照卷第 ${p} 页`);

      const caption = document.createElement("figcaption");
      caption.className = "pdf-page-caption tabular-nums";
      caption.textContent = `第 ${p} 页 / 共 ${twinTotalPages} 页`;

      sheet.appendChild(canvas);
      sheet.appendChild(caption);
      stackEl.appendChild(sheet);

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
      twinRenderedPages = Math.max(twinRenderedPages, p);
      twinPageObserver?.observe(sheet);
    }
  }

  async function rebuildTwinCanvas(token) {
    const body = $("#readerTwinBody");
    if (!body || !twinPdfDoc || token !== twinRenderSeq) return;
    const savedPage = Math.max(1, Math.min(twinTotalPages, twinCurrentPage || 1));

    if (twinPageObserver) {
      twinPageObserver.disconnect();
      twinPageObserver = null;
    }
    if (twinLazyObserver) {
      twinLazyObserver.disconnect();
      twinLazyObserver = null;
    }

    body.innerHTML = "";
    const stack = document.createElement("div");
    stack.className = "twin-pages-stack";
    body.appendChild(stack);

    const ratios = new Map();
    twinPageObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pg = Number(entry.target?.dataset?.twinPage);
          if (!pg) continue;
          if (entry.isIntersecting) ratios.set(pg, entry.intersectionRatio);
          else ratios.delete(pg);
        }
        let bestPg = 0;
        let bestRatio = -1;
        for (const [pg, ratio] of ratios.entries()) {
          if (ratio > bestRatio + 0.01 || (Math.abs(ratio - bestRatio) <= 0.01 && (bestPg === 0 || pg < bestPg))) {
            bestRatio = ratio;
            bestPg = pg;
          }
        }
        if (bestPg > 0 && bestPg !== twinCurrentPage) {
          twinCurrentPage = bestPg;
          rememberPage(twinFile, twinCurrentPage);
          updateTwinToolbar();
        }
      },
      { root: body, threshold: [0, 0.15, 0.35, 0.55, 0.75, 0.95] }
    );

    const initialBatch = Math.min(twinTotalPages, Math.max(6, savedPage + 2));
    twinRenderedPages = 0;
    await renderTwinPages(token, 1, initialBatch, stack);
    if (token !== twinRenderSeq) return;

    twinCurrentPage = savedPage;
    rememberPage(twinFile, twinCurrentPage);
    if (savedPage > 1) {
      body.querySelector(`.twin-page-sheet[data-twin-page="${savedPage}"]`)?.scrollIntoView({ behavior: "instant", block: "start" });
    }

    if (twinRenderedPages < twinTotalPages) {
      const moreWrap = document.createElement("div");
      moreWrap.className = "pdf-more-wrap twin-lazy-sentinel";
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "btn-soft btn-xs";
      let loadingMore = false;

      const updateMoreText = () => {
        const left = twinTotalPages - twinRenderedPages;
        moreBtn.textContent = `继续渲染剩余 ${left} 页`;
      };
      const loadNextBatch = async () => {
        if (loadingMore || token !== twinRenderSeq || twinRenderedPages >= twinTotalPages) return;
        loadingMore = true;
        moreBtn.disabled = true;
        moreBtn.textContent = "正在渲染页面…";
        try {
          const nextEnd = Math.min(twinTotalPages, twinRenderedPages + 6);
          await renderTwinPages(token, twinRenderedPages + 1, nextEnd, stack);
          if (token !== twinRenderSeq) return;
          if (twinRenderedPages >= twinTotalPages) {
            twinLazyObserver?.disconnect();
            twinLazyObserver = null;
            moreWrap.remove();
          } else {
            moreBtn.disabled = false;
            updateMoreText();
          }
        } finally {
          loadingMore = false;
        }
      };

      updateMoreText();
      moreBtn.addEventListener("click", loadNextBatch);
      moreWrap.appendChild(moreBtn);
      body.appendChild(moreWrap);

      if (typeof IntersectionObserver !== "undefined") {
        twinLazyObserver = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              loadNextBatch();
            }
          },
          { root: body, rootMargin: "280px 0px" }
        );
        twinLazyObserver.observe(moreWrap);
      }
    }

    updateTwinToolbar();
  }

  async function scrollTwinToPage(targetPage) {
    if (!twinPdfDoc) return;
    const p = Math.max(1, Math.min(twinTotalPages, Number(targetPage) || 1));
    const body = $("#readerTwinBody");
    const stack = body?.querySelector(".twin-pages-stack");
    if (p > twinRenderedPages && stack) {
      await renderTwinPages(twinRenderSeq, twinRenderedPages + 1, p, stack);
      if (twinRenderedPages >= twinTotalPages) {
        body?.querySelector(".twin-lazy-sentinel")?.remove();
      }
    }
    twinCurrentPage = p;
    rememberPage(twinFile, twinCurrentPage);
    updateTwinToolbar();
    body?.querySelector(`.twin-page-sheet[data-twin-page="${p}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function refitPrimaryPdfAfterLayout() {
    if (!pdfDoc) return;
    const token = renderSeq;
    await new Promise((r) => {
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => r());
      else window.setTimeout(r, 16);
    });
    if (token !== renderSeq || !pdfDoc) return;
    pdfScale = await computeFitScale();
    if (token !== renderSeq || !pdfDoc) return;
    await rebuildPdfCanvas(token);
  }

  function exitSplitCompare({ refit = true } = {}) {
    if (!splitCompareActive && !$("#readerTwinPane")) return;
    cleanupTwinPane();
    if (refit && pdfDoc) {
      refitPrimaryPdfAfterLayout();
    }
  }

  async function openTwinPane(pair) {
    if (!pair?.counterpart) return;
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      onToast?.("左右分屏对照需要在宽屏桌面端（≥ 1024px）使用");
      return;
    }
    const stage = $("#readerStage");
    if (!stage) return;

    cleanupTwinPane();
    splitCompareActive = true;
    twinFile = pair.counterpart;
    const token = ++twinRenderSeq;
    const label = getCounterpartLabel(pair);

    // Auto-collapse left sibling rail and right annotation drawer to maximize dual-PDF area
    readerLayout?.classList.add("is-split-compare", "is-rail-collapsed");
    railToggleBtn?.setAttribute("aria-expanded", "false");
    const sidePanel = $("#readerSidePanel");
    if (sidePanel && !sidePanel.hidden) {
      const closeBtn = $("#readerSidePanelClose");
      if (closeBtn) closeBtn.click();
      else {
        sidePanel.hidden = true;
        readerLayout?.classList.remove("is-anno-open");
      }
    }
    updateTwinButtons();

    const pane = document.createElement("section");
    pane.id = "readerTwinPane";
    pane.className = "reader-twin-pane";
    pane.setAttribute("aria-label", `${label}分屏对照`);
    pane.innerHTML = `
      <div class="reader-twin-head">
        <div class="reader-twin-head-left">
          <span class="chip chip-neutral">${escHtml(label)}</span>
          <strong class="reader-twin-title" title="${escHtml(pair.counterpart.name)}">${escHtml(pair.counterpart.name)}</strong>
        </div>
        <div class="reader-twin-controls">
          <button type="button" class="icon-btn reader-tool-btn" id="twinPrevBtn" title="对照卷上一页" aria-label="对照卷上一页">&lt;</button>
          <span id="twinPageInfo" class="reader-pill tabular-nums" title="点击输入页码回车跳转">1 / 1</span>
          <button type="button" class="icon-btn reader-tool-btn" id="twinNextBtn" title="对照卷下一页" aria-label="对照卷下一页">&gt;</button>
          <span class="reader-sep" aria-hidden="true"></span>
          <button type="button" class="icon-btn reader-tool-btn" id="twinZoomOutBtn" title="对照卷缩小" aria-label="对照卷缩小">−</button>
          <span id="twinZoomInfo" class="reader-pill tabular-nums">100%</span>
          <button type="button" class="icon-btn reader-tool-btn" id="twinZoomInBtn" title="对照卷放大" aria-label="对照卷放大">+</button>
          <button type="button" class="btn-soft btn-xs" id="twinSwapBtn" title="一键互换左右屏幕位置">互换左右</button>
          <button type="button" class="btn-soft btn-xs" id="twinCloseBtn" title="关闭分屏对照">关闭分屏</button>
        </div>
      </div>
      <div id="readerTwinBody" class="reader-twin-body">
        <div class="reader-twin-loading">
          <span class="reader-spinner" aria-hidden="true"></span>
          <span>正在加载${escHtml(label)}…</span>
        </div>
      </div>`;
    stage.appendChild(pane);

    pane.querySelector("#twinPrevBtn")?.addEventListener("click", () => {
      if (!twinPdfDoc || twinCurrentPage <= 1) return;
      scrollTwinToPage(twinCurrentPage - 1);
    });
    pane.querySelector("#twinNextBtn")?.addEventListener("click", () => {
      if (!twinPdfDoc || twinCurrentPage >= twinTotalPages) return;
      scrollTwinToPage(twinCurrentPage + 1);
    });
    pane.querySelector("#twinPageInfo")?.addEventListener("click", () => {
      if (!twinPdfDoc) return;
      const startSeq = twinRenderSeq;
      beginInlinePageJump({
        el: $("#twinPageInfo"),
        getCurrent: () => twinCurrentPage,
        getTotal: () => twinTotalPages,
        isEditing: () => twinIsEditingPageJump,
        setEditing: (v) => {
          twinIsEditingPageJump = v;
        },
        isStale: () => startSeq !== twinRenderSeq || !twinPdfDoc,
        formatText: (c, t) => `${c} / ${t}`,
        onJump: (pg) => scrollTwinToPage(pg),
      });
    });
    pane.querySelector("#twinZoomOutBtn")?.addEventListener("click", async () => {
      if (!twinPdfDoc) return;
      twinScale = Math.max(0.42, Number((twinScale - 0.15).toFixed(2)));
      updateTwinToolbar();
      const zoomToken = ++twinRenderSeq;
      await rebuildTwinCanvas(zoomToken);
    });
    pane.querySelector("#twinZoomInBtn")?.addEventListener("click", async () => {
      if (!twinPdfDoc) return;
      twinScale = Math.min(2.2, Number((twinScale + 0.15).toFixed(2)));
      updateTwinToolbar();
      const zoomToken = ++twinRenderSeq;
      await rebuildTwinCanvas(zoomToken);
    });
    pane.querySelector("#twinSwapBtn")?.addEventListener("click", () => {
      stage.classList.toggle("is-split-swapped");
    });
    pane.querySelector("#twinCloseBtn")?.addEventListener("click", () => {
      exitSplitCompare({ refit: true });
    });

    // Refit left PDF in parallel while loading right PDF
    if (pdfDoc) {
      refitPrimaryPdfAfterLayout();
    }

    try {
      const pdfjsLib = await ensurePdfJs();
      if (token !== twinRenderSeq) return;

      let urls = getCandidateUrls(pair.counterpart);
      const twinExt = inferExt(pair.counterpart);
      if (OFFICE_PREVIEW_EXTS.has(twinExt)) {
        const previewInfo = await Promise.resolve(resolveOfficePreviewUrl?.(pair.counterpart));
        if (token !== twinRenderSeq) return;
        const previewUrls = normalizePreviewUrls(previewInfo);
        if (previewUrls.length) urls = previewUrls;
      }

      let doc = null;
      let lastErr = new Error("Twin PDF URL unavailable");
      for (const candidateUrl of urls) {
        if (token !== twinRenderSeq) return;
        try {
          const loadingTask = pdfjsLib.getDocument({
            url: candidateUrl,
            withCredentials: false,
            isEvalSupported: false,
            cMapUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/",
            cMapPacked: true,
            standardFontDataUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/",
          });
          doc = await loadingTask.promise;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (!doc) throw lastErr;
      if (token !== twinRenderSeq) {
        doc.destroy();
        return;
      }

      twinPdfDoc = doc;
      twinTotalPages = doc.numPages || 1;
      const remembered = pageMemory.get(getFileMemoryKey(pair.counterpart));
      twinCurrentPage = Math.max(1, Math.min(twinTotalPages, Number(remembered) || 1));
      twinScale = await computeTwinFitScale();
      if (token !== twinRenderSeq) return;

      updateTwinToolbar();
      await rebuildTwinCanvas(token);
    } catch (err) {
      if (token !== twinRenderSeq) return;
      console.warn("[AIAADC Reader] Twin PDF render failed:", err);
      const body = $("#readerTwinBody");
      if (body) {
        renderFallbackCard(
          body,
          pair.counterpart,
          `${label}暂时无法分屏渲染`,
          "你可以直接下载该卷查看，或点击上方「切" + label + "」单独打开。"
        );
      }
    }
  }

  function toggleSplitCompare() {
    if (splitCompareActive) {
      exitSplitCompare({ refit: true });
      return;
    }
    if (!currentTwinPair?.counterpart) return;
    openTwinPane(currentTwinPair);
  }

  async function switchTwinPair() {
    if (!currentTwinPair?.counterpart) return;
    rememberCurrentPage();
    const target = currentTwinPair.counterpart;
    const targetKey = getFileMemoryKey(target);
    const rememberedPage = pageMemory.get(targetKey);
    const nextSiblings = currentSiblings.some((s) => getFileMemoryKey(s) === targetKey)
      ? currentSiblings
      : [...currentSiblings, target];

    if (rememberedPage && rememberedPage >= 1) {
      pendingTwinRestore = { key: targetKey, page: rememberedPage };
    } else {
      pendingTwinRestore = null;
    }

    if (onSelectSibling) {
      try {
        await onSelectSibling(
          target,
          nextSiblings,
          rememberedPage ? { initialPage: rememberedPage } : {}
        );
      } finally {
        if (pendingTwinRestore?.key === targetKey) {
          pendingTwinRestore = null;
        }
      }
    } else {
      await openFile(target, nextSiblings);
    }
  }

  async function openMarkdown(file, token) {
    const host = $("#readerCanvasHost");
    if (!host) return;
    setLoading(true, "正在加载 Markdown 文档…");

    try {
      const [marked, rawText] = await Promise.all([
        ensureMarked(),
        fetchTextWithFallback(file),
      ]);
      if (token !== renderSeq) return;

      const html = sanitizeHtml(marked.parse(rawText, { gfm: true, breaks: true }));
      setLoading(false);
      host.innerHTML = `
        <div class="reader-doc-bar">
          <span class="chip chip-neutral">Markdown 文档</span>
          <button type="button" class="btn-soft btn-xs" id="readerCopySourceBtn">复制 Markdown 源码</button>
        </div>
        <article class="reader-prose">${html}</article>`;

      $("#readerCopySourceBtn")?.addEventListener("click", () => {
        copyText?.(rawText, "已复制 Markdown 源码");
      });
    } catch (err) {
      if (token !== renderSeq) return;
      console.warn("[AIAADC Reader] Markdown load error:", err);
      setLoading(false);
      renderFallbackCard(host, file, "Markdown 文档加载失败", "请检查网络连接，或直接前往 GitHub 查看原始内容。");
    }
  }

  async function openCodeText(file, ext, token) {
    const host = $("#readerCanvasHost");
    if (!host) return;
    setLoading(true, "正在加载文本 / 代码内容…");

    try {
      const rawText = await fetchTextWithFallback(file);
      if (token !== renderSeq) return;

      const lines = rawText.replace(/\r\n/g, "\n").split("\n");
      const lineRows = lines
        .map(
          (line, idx) =>
            `<div class="code-line"><span class="code-line-num">${idx + 1}</span><span class="code-line-text">${escHtml(line) || " "}</span></div>`
        )
        .join("");

      setLoading(false);
      host.innerHTML = `
        <div class="reader-doc-bar">
          <span class="chip chip-neutral">${escHtml((ext || "TEXT").toUpperCase())} · ${lines.length} 行</span>
          <button type="button" class="btn-soft btn-xs" id="readerCopyCodeBtn">复制全部内容</button>
        </div>
        <div class="reader-code-view">${lineRows}</div>`;

      $("#readerCopyCodeBtn")?.addEventListener("click", () => {
        copyText?.(rawText, "已复制文件内容");
      });
    } catch (err) {
      if (token !== renderSeq) return;
      console.warn("[AIAADC Reader] Code load error:", err);
      setLoading(false);
      renderFallbackCard(host, file, "文本文件加载失败", "请直接下载原文件或在 GitHub 中打开查看。");
    }
  }

  function drawImageToDataUrl(imgEl) {
    if (!imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return "";
    const scale = Math.min(1, 1440 / imgEl.naturalWidth, 1800 / imgEl.naturalHeight);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(imgEl.naturalWidth * scale));
    out.height = Math.max(1, Math.round(imgEl.naturalHeight * scale));
    const ctx = out.getContext("2d");
    if (!ctx) return "";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(imgEl, 0, 0, out.width, out.height);
    return out.toDataURL("image/png");
  }

  async function tryExportImageDataUrl(imgEl, srcUrl) {
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      try {
        const direct = drawImageToDataUrl(imgEl);
        if (direct) return direct;
      } catch {
        // Cross-origin image tainted canvas; fall back to CORS fetch below
      }
    }
    if (!srcUrl || !/^https?:\/\//i.test(srcUrl)) return "";
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 5000) : null;
    try {
      const res = await fetch(srcUrl, { mode: "cors", signal: ctrl?.signal });
      if (!res.ok) return "";
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        const loaded = await new Promise((resolve, reject) => {
          const tmp = new Image();
          tmp.onload = () => resolve(tmp);
          tmp.onerror = () => reject(new Error("Image decode failed"));
          tmp.src = objUrl;
        });
        return drawImageToDataUrl(loaded);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    } catch {
      return "";
    } finally {
      if (timer) window.clearTimeout(timer);
    }
  }

  function openImage(file) {
    const host = $("#readerCanvasHost");
    if (!host) return;
    setLoading(false);
    imageZoom = 1;
    const imgSrc = getCandidateUrls(file)[0] || file.rawUrl;

    host.innerHTML = `
      <div class="reader-doc-bar">
        <span class="chip chip-neutral">图片预览</span>
        <div class="reader-img-controls">
          <button type="button" class="btn-soft btn-xs" id="imgZoomOutBtn">缩小</button>
          <span class="reader-pill tabular-nums" id="imgZoomLabel">100%</span>
          <button type="button" class="btn-soft btn-xs" id="imgZoomInBtn">放大</button>
          <button type="button" class="btn-soft btn-xs" id="imgZoomResetBtn">复原</button>
          <button type="button" class="btn-soft btn-xs wb-capture-btn" id="imageAddWbBtn" title="将当前图片收入错题本（跨域受限时支持 Ctrl+V 粘贴）">+ 加入错题本</button>
        </div>
      </div>
      <div class="reader-image-stage">
        <img id="readerImageEl" src="${escHtml(imgSrc)}" alt="${escHtml(file.name)}" />
      </div>`;

    const applyImgZoom = () => {
      const img = $("#readerImageEl");
      const lbl = $("#imgZoomLabel");
      if (img) {
        const baseW = img.dataset.baseW ? Number(img.dataset.baseW) : (img.naturalWidth || 640);
        img.dataset.baseW = String(baseW);
        img.style.width = `${Math.max(120, Math.round(baseW * imageZoom))}px`;
        img.style.transform = "none";
      }
      if (lbl) lbl.textContent = `${Math.round(imageZoom * 100)}%`;
    };
    $("#readerImageEl")?.addEventListener("load", () => {
      const img = $("#readerImageEl");
      if (!img) return;
      const stageW = Math.max(240, ($("#readerStage")?.clientWidth || 800) - 48);
      img.dataset.baseW = String(Math.min(img.naturalWidth || stageW, stageW));
      applyImgZoom();
    }, { once: true });

    $("#imgZoomOutBtn")?.addEventListener("click", () => {
      imageZoom = Math.max(0.4, Number((imageZoom - 0.2).toFixed(2)));
      applyImgZoom();
    });
    $("#imgZoomInBtn")?.addEventListener("click", () => {
      imageZoom = Math.min(2.6, Number((imageZoom + 0.2).toFixed(2)));
      applyImgZoom();
    });
    $("#imgZoomResetBtn")?.addEventListener("click", () => {
      imageZoom = 1;
      applyImgZoom();
    });
    $("#imageAddWbBtn")?.addEventListener("click", async () => {
      const btn = $("#imageAddWbBtn");
      if (btn) btn.disabled = true;
      let snipDataUrl = "";
      try {
        snipDataUrl = await tryExportImageDataUrl($("#readerImageEl"), imgSrc);
      } catch {
        snipDataUrl = "";
      } finally {
        if (btn) btn.disabled = false;
      }
      onAddToWrongbook?.({
        title: `${file.name} · 重点/错题`,
        snipDataUrl,
        docName: file.name,
        docPath: file.path || "",
        repo: file.repo || "",
        courseTitle: file.repoTitle || file.repo || "",
        page: 1,
        aiExplanation: "",
        thinking: "",
        sourceType: "image",
      });
    });
  }

  function openOffice(file, ext, savedPreview = null) {
    const host = $("#readerCanvasHost");
    if (!host) return;
    setLoading(false);

    const isRemoteHttp = /^https?:\/\//i.test(file.rawUrl || "");
    if (!isRemoteHttp) {
      renderFallbackCard(
        host,
        file,
        `本地 ${ext.toUpperCase()} 文件已就绪`,
        "Office 在线预览仅支持公网 URL。该本地文件已成功挂载到上传队列，可点击下载按钮确认或直接提交审核。"
      );
      return;
    }

    // Prefer direct raw.githubusercontent.com URL for Office/Google embeds (jsDelivr rejects some binary PPTX/DOCX with 403)
    const officeSrc = /^https?:\/\//i.test(file.rawUrl || "") ? file.rawUrl : (getCandidateUrls(file)[0] || file.rawUrl);
    const msUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(officeSrc)}`;
    const ggUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(officeSrc)}`;
    const hasSavedPreview = Boolean(savedPreview?.pdfUrls?.length);
    host.innerHTML = `
      <div class="reader-doc-bar">
        <div class="reader-viewer-switch">
          <span class="reader-engine-label">${escHtml(ext.toUpperCase())} 预览引擎</span>
          ${hasSavedPreview ? `<button type="button" class="btn-soft btn-xs" id="officeBackPdfBtn">切回高清 PDF 预览</button>` : ""}
          <button type="button" class="btn-soft btn-xs is-active" id="officeEngineMs">微软 Office 预览</button>
          <button type="button" class="btn-soft btn-xs" id="officeEngineGoogle">Google 文档预览</button>
          <a class="btn-soft btn-xs" id="officeOpenNewTab" href="${escHtml(msUrl)}" target="_blank" rel="noreferrer">新标签打开</a>
          <button type="button" class="btn-soft btn-xs wb-capture-btn" id="officeAddWbBtn" title="记录当前课件并支持 Ctrl+V 粘贴截图入错题本">+ 加入错题本</button>
        </div>
        <span class="muted-small" id="officeHintText">正在连接微软在线预览服务，若 10 秒内空白可点「下载」本地查看</span>
      </div>
      <iframe
        id="readerOfficeFrame"
        class="reader-office-frame"
        src="${escHtml(msUrl)}"
        title="${escHtml(file.name)}"
        loading="lazy"
        referrerpolicy="no-referrer"
      ></iframe>`;
    const officeHint = $("#officeHintText");
    window.setTimeout(() => {
      if (currentFile === file && officeHint) {
        officeHint.textContent = "若画面仍空白或加载较慢，请点右上角「下载」本地打开或切换「Google 文档预览」";
      }
    }, 9000);

    const frame = $("#readerOfficeFrame");
    const msBtn = $("#officeEngineMs");
    const ggBtn = $("#officeEngineGoogle");
    const newTabLink = $("#officeOpenNewTab");
    $("#officeBackPdfBtn")?.addEventListener("click", async () => {
      if (!savedPreview?.pdfUrls?.length) return;
      const token = ++renderSeq;
      cleanupPdfState();
      activeOfficePreview = savedPreview;
      host.innerHTML = "";
      host.classList.remove("is-office-mode");
      syncPdfModeButtons(true);
      onDocumentOpen?.(file, true);
      const remembered = pageMemory.get(getFileMemoryKey(file)) || 1;
      await openPdf(file, token, remembered, savedPreview.pdfUrls);
    });
    msBtn?.addEventListener("click", () => {
      if (frame) frame.src = msUrl;
      if (newTabLink) newTabLink.href = msUrl;
      msBtn.classList.add("is-active");
      ggBtn?.classList.remove("is-active");
    });
    ggBtn?.addEventListener("click", () => {
      if (frame) frame.src = ggUrl;
      if (newTabLink) newTabLink.href = ggUrl;
      ggBtn.classList.add("is-active");
      msBtn?.classList.remove("is-active");
    });
    $("#officeAddWbBtn")?.addEventListener("click", () => {
      onAddToWrongbook?.({
        title: `${file.name} · 重点/错题`,
        snipDataUrl: "",
        docName: file.name,
        docPath: file.path || "",
        repo: file.repo || "",
        courseTitle: file.repoTitle || file.repo || "",
        page: 1,
        aiExplanation: "",
        thinking: "",
        sourceType: "office",
      });
    });
  }

  function showLaunchpad({ samples = [], onOpenSample, onOpenLocal } = {}) {
    cleanupTwinPane();
    cleanupPdfState();
    currentFile = null;
    currentTwinPair = null;
    currentSiblings = samples.slice();
    setLoading(false);
    updateTwinButtons();
    syncPdfModeButtons(false);
    onDocumentOpen?.(null, false);

    const titleEl = $("#readerFileTitle");
    const metaEl = $("#readerFileMeta");
    const dlBtn = $("#readerDownloadBtn");
    const ghBtn = $("#readerGithubBtn");
    if (titleEl) titleEl.textContent = "在线文档阅读器";
    if (metaEl) metaEl.textContent = "支持 PDF / PPT / Word / Markdown / 代码 / 图片";
    if (dlBtn) dlBtn.hidden = true;
    if (ghBtn) ghBtn.hidden = true;
    const mDlBtn = $("#mSheetDownloadBtn");
    const mGhBtn = $("#mSheetGithubBtn");
    const mExpPdfBtn = $("#mSheetExportPdfBtn");
    const mSheetTitle = $("#mSheetTitle");
    if (mDlBtn) mDlBtn.hidden = true;
    if (mGhBtn) mGhBtn.hidden = true;
    if (mExpPdfBtn) mExpPdfBtn.hidden = true;
    if (mSheetTitle) mSheetTitle.textContent = "阅读工具与操作";

    const railTitle = $("#readerRailTitle");
    const railList = $("#readerRailList");
    if (railTitle) railTitle.textContent = `快捷示例（${samples.length}）`;
    if (railList) {
      railList.innerHTML = samples
        .map(
          (item, idx) => `
        <button type="button" class="reader-rail-item" data-rail-idx="${idx}" title="${escHtml(item.name)}">
          <span class="reader-rail-name">${escHtml(item.label || item.name)}</span>
          <span class="reader-rail-meta">
            <span class="ext-badge">${escHtml(inferExt(item).toUpperCase() || "FILE")}</span>
            ${item.size ? `<span>${fmtSize(item.size)}</span>` : ""}
          </span>
        </button>`
        )
        .join("");
    }

    const host = $("#readerCanvasHost");
    if (!host) return;
    host.classList.remove("is-office-mode");
    host.innerHTML = `
      <div class="reader-launchpad">
        <div class="reader-dropzone" id="readerLocalDropzone" aria-label="选择或拖拽本地文档阅读">
          <div class="reader-drop-badge">PDF · MD · 代码 · 图片 · Office</div>
          <h3>把本地文件拖到这里，立即站内打开</h3>
          <p>PDF、Markdown、代码、TeX 与图片直接在浏览器本地渲染，不经过任何服务器上传。</p>
          <div class="reader-drop-actions">
            <button type="button" class="btn-primary btn-sm" id="readerPickLocalBtn">选择本地文件</button>
          </div>
          <input type="file" id="readerLocalInput" hidden accept=".pdf,.md,.markdown,.txt,.tex,.c,.cpp,.h,.py,.js,.json,.css,.html,.sql,.png,.jpg,.jpeg,.webp,.gif,.svg,.ppt,.pptx,.doc,.docx,.xls,.xlsx" />
        </div>

        <div class="reader-format-pills">
          <span class="chip chip-neutral">PDF · PDF.js 原生逐页渲染</span>
          <span class="chip chip-neutral">PPT / Word · 微软 / Google 双引擎</span>
          <span class="chip chip-neutral">Markdown · GFM 排版渲染</span>
          <span class="chip chip-neutral">代码 / TeX · 行号等宽高亮</span>
        </div>

        ${
          samples.length
            ? `
        <div class="reader-sample-head">
          <h4>直接试开仓库里的真实资料</h4>
          <span>一键实测 PDF、PPTX、DOCX 与 Markdown</span>
        </div>
        <div class="reader-sample-grid">
          ${samples
            .map(
              (s, i) => `
            <button type="button" class="reader-sample-card" data-launch-sample="${i}">
              <span class="ext-badge">${escHtml(inferExt(s).toUpperCase())}</span>
              <strong>${escHtml(s.label || s.name)}</strong>
              <small>${escHtml(s.desc || s.repoTitle || "")}</small>
            </button>`
            )
            .join("")}
        </div>`
            : ""
        }
      </div>`;

    const dz = $("#readerLocalDropzone");
    const inp = $("#readerLocalInput");
    const handleFile = (f) => {
      if (!f) return;
      onOpenLocal?.(f);
    };
    $("#readerPickLocalBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      inp?.click();
    });
    dz?.addEventListener("click", () => inp?.click());
    dz?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        inp?.click();
      }
    });
    inp?.addEventListener("change", () => {
      handleFile(inp.files?.[0]);
      inp.value = "";
    });
    dz?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("is-dragover");
    });
    dz?.addEventListener("dragleave", () => dz.classList.remove("is-dragover"));
    dz?.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("is-dragover");
      handleFile(e.dataTransfer?.files?.[0]);
    });
    host.querySelectorAll("[data-launch-sample]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const s = samples[Number(btn.dataset.launchSample)];
        if (s) onOpenSample?.(s, samples);
      });
    });
  }

  async function openFile(file, siblingsOrOpts = [], maybeOpts = {}) {
    if (!file) return;
    let siblings = [];
    let opts = {};
    if (Array.isArray(siblingsOrOpts)) {
      siblings = siblingsOrOpts;
      opts = maybeOpts && typeof maybeOpts === "object" ? maybeOpts : {};
    } else if (siblingsOrOpts && typeof siblingsOrOpts === "object") {
      opts = siblingsOrOpts;
      siblings = Array.isArray(opts.siblings) ? opts.siblings : [];
    }

    const token = ++renderSeq;
    cleanupTwinPane();
    cleanupPdfState();

    currentFile = file;
    currentSiblings = Array.isArray(siblings) && siblings.length ? siblings : [file];

    const fileKey = getFileMemoryKey(file);
    let resolvedInitialPage = 1;
    if (pendingTwinRestore && pendingTwinRestore.key === fileKey) {
      resolvedInitialPage = Math.max(1, Number(pendingTwinRestore.page) || 1);
      pendingTwinRestore = null;
    } else if (
      opts &&
      Object.prototype.hasOwnProperty.call(opts, "initialPage") &&
      opts.initialPage != null &&
      opts.initialPage !== "" &&
      Number.isFinite(Number(opts.initialPage)) &&
      Number(opts.initialPage) >= 1
    ) {
      resolvedInitialPage = Math.max(1, Math.floor(Number(opts.initialPage)));
    } else if (pageMemory.has(fileKey)) {
      resolvedInitialPage = Math.max(1, Number(pageMemory.get(fileKey)) || 1);
    }

    const twinPair = resolveTwinPair?.(file) || null;
    currentTwinPair = twinPair?.counterpart ? twinPair : null;
    updateTwinButtons();

    const ext = inferExt(file);
    const titleEl = $("#readerFileTitle");
    const metaEl = $("#readerFileMeta");
    const dlBtn = $("#readerDownloadBtn");
    const ghBtn = $("#readerGithubBtn");
    const host = $("#readerCanvasHost");

    if (titleEl) titleEl.textContent = file.name || "未命名文档";
    if (metaEl) {
      const parts = [
        file.repoTitle || file.repo || "",
        file.path && file.path !== file.name && file.path.includes("/")
          ? file.path.slice(0, file.path.lastIndexOf("/"))
          : "",
        ext ? ext.toUpperCase() : "",
        fmtSize(file.size),
      ].filter(Boolean);
      metaEl.textContent = parts.join(" · ") || "在线文档阅览";
    }

    if (dlBtn) {
      const hasDownload = Boolean(file.rawUrl) && ext !== "project";
      dlBtn.hidden = !hasDownload;
      if (hasDownload) {
        dlBtn.href = file.rawUrl;
        dlBtn.setAttribute("download", file.name || "download");
      }
    }

    if (ghBtn) {
      const hasGh = Boolean(file.viewUrl);
      ghBtn.hidden = !hasGh;
      if (hasGh) ghBtn.href = file.viewUrl;
    }

    const mDlBtn = $("#mSheetDownloadBtn");
    if (mDlBtn) {
      const hasDownload = Boolean(file.rawUrl) && ext !== "project";
      mDlBtn.hidden = !hasDownload;
      if (hasDownload) {
        mDlBtn.href = file.rawUrl;
        mDlBtn.setAttribute("download", file.name || "download");
      }
    }
    const mGhBtn = $("#mSheetGithubBtn");
    if (mGhBtn) {
      const hasGh = Boolean(file.viewUrl);
      mGhBtn.hidden = !hasGh;
      if (hasGh) mGhBtn.href = file.viewUrl;
    }
    const mSheetTitle = $("#mSheetTitle");
    if (mSheetTitle) mSheetTitle.textContent = file.name || "阅读工具与操作";

    renderSiblingRail(file, currentSiblings);
    if (host) {
      host.innerHTML = "";
    }

    if (ext === "pdf") {
      host?.classList.remove("is-office-mode");
      syncPdfModeButtons(true);
      onDocumentOpen?.(file, true);
      await openPdf(file, token, resolvedInitialPage);
    } else if (OFFICE_PREVIEW_EXTS.has(ext)) {
      const previewInfo = await Promise.resolve(resolveOfficePreviewUrl?.(file));
      if (token !== renderSeq) return;
      const previewUrls = normalizePreviewUrls(previewInfo);
      if (previewUrls.length > 0) {
        activeOfficePreview = {
          file,
          ext,
          pdfUrls: previewUrls,
          pages: previewInfo?.pages,
        };
        host?.classList.remove("is-office-mode");
        syncPdfModeButtons(true);
        onDocumentOpen?.(file, true);
        await openPdf(file, token, resolvedInitialPage, previewUrls);
      } else {
        host?.classList.add("is-office-mode");
        syncPdfModeButtons(false);
        onDocumentOpen?.(file, false);
        openOffice(file, ext);
      }
    } else if (ext === "md") {
      host?.classList.remove("is-office-mode");
      syncPdfModeButtons(false);
      onDocumentOpen?.(file, false);
      await openMarkdown(file, token);
    } else if (CODE_EXTS.has(ext)) {
      host?.classList.remove("is-office-mode");
      syncPdfModeButtons(false);
      onDocumentOpen?.(file, false);
      await openCodeText(file, ext, token);
    } else if (IMAGE_EXTS.has(ext)) {
      host?.classList.remove("is-office-mode");
      syncPdfModeButtons(false);
      onDocumentOpen?.(file, false);
      openImage(file);
    } else if (OFFICE_EXTS.has(ext)) {
      host?.classList.add("is-office-mode");
      syncPdfModeButtons(false);
      onDocumentOpen?.(file, false);
      openOffice(file, ext);
    } else {
      host?.classList.remove("is-office-mode");
      syncPdfModeButtons(false);
      onDocumentOpen?.(file, false);
      setLoading(false);
      renderFallbackCard(
        host,
        file,
        ext === "project" ? "同学开源项目目录" : `${(ext || "文件").toUpperCase()} 格式暂不支持站内直接翻页`,
        ext === "project"
          ? "这是一个完整开源项目目录，请前往 GitHub 浏览 README 与源码结构。"
          : "压缩包或工程文件建议直接下载到本地解压查看，或前往 GitHub 仓库定位。"
      );
    }
  }

  /* ---------- Reader Toolbar Bindings ---------- */
  $("#readerBackBtn")?.addEventListener("click", () => {
    onBack?.();
  });

  const { switchBtn: initTwinSwitchBtn, splitBtn: initTwinSplitBtn } = ensureTwinButtons();
  initTwinSwitchBtn?.addEventListener("click", () => {
    switchTwinPair();
  });
  initTwinSplitBtn?.addEventListener("click", () => {
    toggleSplitCompare();
  });

  railToggleBtn?.addEventListener("click", () => {
    if (!readerLayout) return;
    const sidePanel = $("#readerSidePanel");
    const isSideOpen = Boolean(
      (sidePanel && !sidePanel.hidden) || readerLayout.classList.contains("is-anno-open")
    );
    const isCollapsed = readerLayout.classList.contains("is-rail-collapsed");
    const railEl = $("#readerFileRail");
    const railHiddenByCss = Boolean(
      railEl &&
        typeof window !== "undefined" &&
        typeof window.getComputedStyle === "function" &&
        window.getComputedStyle(railEl).display === "none"
    );

    if (isCollapsed || railHiddenByCss) {
      if (isSideOpen && ((typeof window !== "undefined" && window.innerWidth < 1280) || railHiddenByCss)) {
        const closeBtn = $("#readerSidePanelClose");
        if (closeBtn) closeBtn.click();
        else {
          readerLayout.classList.remove("is-anno-open");
          if (sidePanel) sidePanel.hidden = true;
        }
      }
      readerLayout.classList.remove("is-rail-collapsed");
      railToggleBtn.setAttribute("aria-expanded", "true");
    } else {
      readerLayout.classList.add("is-rail-collapsed");
      railToggleBtn.setAttribute("aria-expanded", "false");
    }
  });

  $("#readerRailList")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-rail-idx]");
    if (!btn) return;
    const idx = Number(btn.dataset.railIdx);
    const chosen = currentSiblings[idx];
    if (!chosen) return;
    if (window.matchMedia("(max-width: 959px)").matches && readerLayout) {
      readerLayout.classList.add("is-rail-collapsed");
      railToggleBtn?.setAttribute("aria-expanded", "false");
    }
    if (onSelectSibling) {
      onSelectSibling(chosen, currentSiblings);
    } else {
      openFile(chosen, currentSiblings);
    }
  });

  let isJumping = false;
  $("#pdfPrevBtn")?.addEventListener("click", () => {
    if (!pdfDoc || pdfCurrentPage <= 1 || isJumping) return;
    pdfCurrentPage -= 1;
    rememberPage(currentFile, pdfCurrentPage);
    updatePdfToolbar();
    onPageChange?.(pdfCurrentPage);
    $("#readerCanvasHost")
      ?.querySelector(`.pdf-page-sheet[data-page="${pdfCurrentPage}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#pdfNextBtn")?.addEventListener("click", async () => {
    if (!pdfDoc || pdfCurrentPage >= pdfTotalPages || isJumping) return;
    const nextPg = pdfCurrentPage + 1;
    isJumping = true;
    try {
      const host = $("#readerCanvasHost");
      let sheet = host?.querySelector(`.pdf-page-sheet[data-page="${nextPg}"]`);
      if (!sheet && nextPg > pdfRenderedPages) {
        const stack = host?.querySelector(".pdf-pages-stack");
        if (stack) {
          await renderPdfPages(renderSeq, pdfRenderedPages + 1, Math.min(pdfTotalPages, nextPg + 5), stack);
          sheet = host?.querySelector(`.pdf-page-sheet[data-page="${nextPg}"]`);
        }
      }
      pdfCurrentPage = nextPg;
      rememberPage(currentFile, pdfCurrentPage);
      updatePdfToolbar();
      onPageChange?.(pdfCurrentPage);
      sheet?.scrollIntoView({ behavior: "smooth", block: "start" });
    } finally {
      isJumping = false;
    }
  });

  const pdfPageInfoEl = $("#pdfPageInfo");
  if (pdfPageInfoEl) {
    pdfPageInfoEl.style.cursor = "pointer";
    pdfPageInfoEl.title = "点击输入页码回车跳转";
    pdfPageInfoEl.setAttribute("role", "button");
    pdfPageInfoEl.setAttribute("tabindex", "0");
    const triggerPageJumpInput = () => {
      if (!pdfDoc) return;
      const startSeq = renderSeq;
      beginInlinePageJump({
        el: pdfPageInfoEl,
        getCurrent: () => pdfCurrentPage,
        getTotal: () => pdfTotalPages,
        isEditing: () => isEditingPageJump,
        setEditing: (v) => {
          isEditingPageJump = v;
        },
        isStale: () => startSeq !== renderSeq || !pdfDoc,
        formatText: (c, t) => `${c} / ${t}`,
        onJump: (target) => {
          const mPageInfo = $("#mPdfPageInfo");
          if (mPageInfo) mPageInfo.textContent = `${target}/${pdfTotalPages}`;
          scrollToPage(target);
        },
      });
    };
    pdfPageInfoEl.addEventListener("click", triggerPageJumpInput);
    pdfPageInfoEl.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !isEditingPageJump) {
        e.preventDefault();
        triggerPageJumpInput();
      }
    });
  }

  $("#pdfZoomOutBtn")?.addEventListener("click", async () => {
    if (!pdfDoc) return;
    pdfScale = Math.max(0.42, Number((pdfScale - 0.15).toFixed(2)));
    updatePdfToolbar();
    const zoomToken = ++renderSeq;
    await rebuildPdfCanvas(zoomToken);
  });

  $("#pdfZoomInBtn")?.addEventListener("click", async () => {
    if (!pdfDoc) return;
    pdfScale = Math.min(2.2, Number((pdfScale + 0.15).toFixed(2)));
    updatePdfToolbar();
    const zoomToken = ++renderSeq;
    await rebuildPdfCanvas(zoomToken);
  });

  $("#pdfFitBtn")?.addEventListener("click", async () => {
    if (!pdfDoc) return;
    pdfScale = await computeFitScale();
    updatePdfToolbar();
    const zoomToken = ++renderSeq;
    await rebuildPdfCanvas(zoomToken);
  });

  $("#readerFullscreenBtn")?.addEventListener("click", async () => {
    const viewEl = $("#view-reader");
    if (!viewEl) return;
    try {
      if (!document.fullscreenElement && viewEl.requestFullscreen) {
        await viewEl.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        viewEl.classList.toggle("is-expanded-reader");
      }
    } catch {
      viewEl.classList.toggle("is-expanded-reader");
      onToast?.("已切换沉浸阅读尺寸");
    }
  });

  if (typeof window !== "undefined") {
    window.addEventListener("resize", () => {
      if (splitCompareActive && window.innerWidth < 1024) {
        exitSplitCompare({ refit: true });
      } else {
        updateTwinButtons();
      }
    });
  }

  async function scrollToPage(pageNum) {
    if (!pdfDoc) return;
    const p = Math.max(1, Math.min(pdfTotalPages, Number(pageNum) || 1));
    pdfCurrentPage = p;
    rememberPage(currentFile, pdfCurrentPage);
    updatePdfToolbar();
    onPageChange?.(p);
    const host = $("#readerCanvasHost");
    let sheet = host?.querySelector(`.pdf-page-sheet[data-page="${p}"]`);
    if (!sheet && p > pdfRenderedPages) {
      const stack = host?.querySelector(".pdf-pages-stack");
      if (stack) {
        await renderPdfPages(renderSeq, pdfRenderedPages + 1, p, stack);
        sheet = host?.querySelector(`.pdf-page-sheet[data-page="${p}"]`);
      }
    }
    sheet?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const jumpToPage = scrollToPage;

  async function getPdfBytes() {
    if (!pdfDoc) return null;
    return await pdfDoc.getData();
  }

  function getPageCanvas(pageNum) {
    return $("#readerCanvasHost")?.querySelector(`.pdf-page-sheet[data-page="${pageNum}"] canvas.pdf-render-canvas`);
  }

  function cleanupAll() {
    cleanupTwinPane();
    cleanupPdfState();
  }

  return {
    openFile,
    showLaunchpad,
    cleanup: cleanupAll,
    getCurrentFile: () => currentFile,
    getCurrentPage: () => pdfCurrentPage,
    getRememberedPage: (file) => pageMemory.get(getFileMemoryKey(file)) || 1,
    scrollToPage,
    jumpToPage,
    getPdfBytes,
    getPageCanvas,
    switchTwinPair,
    toggleSplitCompare,
    exitSplitCompare,
    isSplitCompareActive: () => splitCompareActive,
  };
}

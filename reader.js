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

export function createReader({ onBack, onSelectSibling, onToast, copyText, onAttachPdfPage, onDocumentOpen, onPageChange }) {
  const $ = (sel) => document.querySelector(sel);

  let currentFile = null;
  let currentSiblings = [];
  let renderSeq = 0;
  let pdfDoc = null;
  let pdfScale = 1;
  let pdfCurrentPage = 1;
  let pdfTotalPages = 1;
  let pdfRenderedPages = 0;
  let pageObserver = null;
  let imageZoom = 1;

  const railToggleBtn = $("#readerRailToggle");
  const readerLayout = $("#readerLayout");
  const pdfControls = $("#readerPdfControls");

  function setLoading(show, msg = "正在加载文档内容…") {
    const el = $("#readerLoading");
    if (!el) return;
    el.hidden = !show;
    const textSpan = el.querySelector("span:last-child");
    if (textSpan) textSpan.textContent = msg;
  }

  function cleanupPdfState() {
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
    pdfCurrentPage = 1;
    pdfTotalPages = 1;
    pdfRenderedPages = 0;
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
    if (pageInfo) pageInfo.textContent = `${pdfCurrentPage} / ${pdfTotalPages}`;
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

  async function rebuildPdfCanvas(token) {
    const host = $("#readerCanvasHost");
    if (!host || !pdfDoc || token !== renderSeq) return;
    const savedPage = Math.max(1, Math.min(pdfTotalPages, pdfCurrentPage || 1));

    if (pageObserver) {
      pageObserver.disconnect();
      pageObserver = null;
    }

    host.innerHTML = "";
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
    if (savedPage > 1) {
      document.querySelector(`.pdf-page-sheet[data-page="${savedPage}"]`)?.scrollIntoView({ behavior: "instant", block: "start" });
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
    const stage = $("#readerStage");
    const page1 = await pdfDoc.getPage(1);
    const vp = page1.getViewport({ scale: 1 });
    const gutter = window.innerWidth < 768 ? 8 : 44;
    const availW = Math.max(240, (stage?.clientWidth || 960) - gutter);
    return Math.max(0.42, Math.min(1.85, availW / vp.width));
  }

  async function openPdf(file, token, initialPage = 1) {
    const host = $("#readerCanvasHost");
    if (!host) return;
    setLoading(true, "正在加载 PDF 引擎与文档页面…");

    try {
      const pdfjsLib = await ensurePdfJs();
      if (token !== renderSeq) return;

      const urls = getCandidateUrls(file);
      let doc = null;
      let lastErr = new Error("PDF URL unavailable");
      for (const candidateUrl of urls) {
        if (token !== renderSeq) return;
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
        return;
      }

      pdfDoc = doc;
      pdfTotalPages = doc.numPages || 1;
      pdfCurrentPage = Math.max(1, Math.min(pdfTotalPages, Number(initialPage) || 1));
      pdfScale = await computeFitScale();
      if (token !== renderSeq) return;

      if (pdfControls) pdfControls.hidden = false;
      const mDockPager = $("#mDockPager");
      const mSheetZoomRow = $("#mSheetZoomRow");
      if (mDockPager) mDockPager.hidden = false;
      if (mSheetZoomRow) mSheetZoomRow.hidden = false;
      updatePdfToolbar();
      setLoading(false);
      await rebuildPdfCanvas(token);
    } catch (err) {
      if (token !== renderSeq) return;
      console.warn("[AIAADC Reader] PDF.js render fallback:", err);
      setLoading(false);
      renderFallbackCard(
        host,
        file,
        "PDF 暂时无法直接渲染",
        "可能是外部网络拦截或文件体积较大，你可以直接下载原文件或在 GitHub 打开查看。"
      );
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
  }

  function openOffice(file, ext) {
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
    host.innerHTML = `
      <div class="reader-doc-bar">
        <div class="reader-viewer-switch">
          <span class="reader-engine-label">${escHtml(ext.toUpperCase())} 预览引擎</span>
          <button type="button" class="btn-soft btn-xs is-active" id="officeEngineMs">微软 Office 预览</button>
          <button type="button" class="btn-soft btn-xs" id="officeEngineGoogle">Google 文档预览</button>
          <a class="btn-soft btn-xs" id="officeOpenNewTab" href="${escHtml(msUrl)}" target="_blank" rel="noreferrer">新标签打开</a>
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
  }

  function showLaunchpad({ samples = [], onOpenSample, onOpenLocal } = {}) {
    cleanupPdfState();
    currentFile = null;
    currentSiblings = samples.slice();
    setLoading(false);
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

  async function openFile(file, siblings = [], { initialPage = 1 } = {}) {
    if (!file) return;
    const token = ++renderSeq;
    cleanupPdfState();

    currentFile = file;
    currentSiblings = Array.isArray(siblings) && siblings.length ? siblings : [file];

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
    const mExpPdfBtn = $("#mSheetExportPdfBtn");
    if (mExpPdfBtn) mExpPdfBtn.hidden = ext !== "pdf";
    const mSheetTitle = $("#mSheetTitle");
    if (mSheetTitle) mSheetTitle.textContent = file.name || "阅读工具与操作";

    renderSiblingRail(file, currentSiblings);
    if (host) {
      host.innerHTML = "";
      host.classList.toggle("is-office-mode", OFFICE_EXTS.has(ext));
    }
    onDocumentOpen?.(file, ext === "pdf");

    if (ext === "pdf") {
      await openPdf(file, token, initialPage);
    } else if (ext === "md") {
      await openMarkdown(file, token);
    } else if (CODE_EXTS.has(ext)) {
      await openCodeText(file, ext, token);
    } else if (IMAGE_EXTS.has(ext)) {
      openImage(file);
    } else if (OFFICE_EXTS.has(ext)) {
      openOffice(file, ext);
    } else {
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

  railToggleBtn?.addEventListener("click", () => {
    if (!readerLayout) return;
    const collapsed = readerLayout.classList.toggle("is-rail-collapsed");
    railToggleBtn.setAttribute("aria-expanded", String(!collapsed));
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
    updatePdfToolbar();
    document
      .querySelector(`.pdf-page-sheet[data-page="${pdfCurrentPage}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#pdfNextBtn")?.addEventListener("click", async () => {
    if (!pdfDoc || pdfCurrentPage >= pdfTotalPages || isJumping) return;
    const nextPg = pdfCurrentPage + 1;
    isJumping = true;
    try {
      let sheet = document.querySelector(`.pdf-page-sheet[data-page="${nextPg}"]`);
      if (!sheet && nextPg > pdfRenderedPages) {
        const stack = document.querySelector(".pdf-pages-stack");
        if (stack) {
          await renderPdfPages(renderSeq, pdfRenderedPages + 1, Math.min(pdfTotalPages, nextPg + 5), stack);
          sheet = document.querySelector(`.pdf-page-sheet[data-page="${nextPg}"]`);
        }
      }
      pdfCurrentPage = nextPg;
      updatePdfToolbar();
      sheet?.scrollIntoView({ behavior: "smooth", block: "start" });
    } finally {
      isJumping = false;
    }
  });

  $("#pdfZoomOutBtn")?.addEventListener("click", async () => {
    if (!pdfDoc) return;
    pdfScale = Math.max(0.42, Number((pdfScale - 0.15).toFixed(2)));
    await rebuildPdfCanvas(renderSeq);
  });

  $("#pdfZoomInBtn")?.addEventListener("click", async () => {
    if (!pdfDoc) return;
    pdfScale = Math.min(2.2, Number((pdfScale + 0.15).toFixed(2)));
    await rebuildPdfCanvas(renderSeq);
  });

  $("#pdfFitBtn")?.addEventListener("click", async () => {
    if (!pdfDoc) return;
    pdfScale = await computeFitScale();
    await rebuildPdfCanvas(renderSeq);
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

  async function jumpToPage(pageNum) {
    if (!pdfDoc) return;
    const p = Math.max(1, Math.min(pdfTotalPages, Number(pageNum) || 1));
    pdfCurrentPage = p;
    updatePdfToolbar();
    onPageChange?.(p);
    let sheet = document.querySelector(`.pdf-page-sheet[data-page="${p}"]`);
    if (!sheet && p > pdfRenderedPages) {
      const stack = document.querySelector(".pdf-pages-stack");
      if (stack) {
        await renderPdfPages(renderSeq, pdfRenderedPages + 1, p, stack);
        sheet = document.querySelector(`.pdf-page-sheet[data-page="${p}"]`);
      }
    }
    sheet?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function getPdfBytes() {
    if (!pdfDoc) return null;
    return await pdfDoc.getData();
  }

  function getPageCanvas(pageNum) {
    return document.querySelector(`.pdf-page-sheet[data-page="${pageNum}"] canvas.pdf-render-canvas`);
  }

  return {
    openFile,
    showLaunchpad,
    cleanup: cleanupPdfState,
    getCurrentFile: () => currentFile,
    getCurrentPage: () => pdfCurrentPage,
    jumpToPage,
    getPdfBytes,
    getPageCanvas,
  };
}

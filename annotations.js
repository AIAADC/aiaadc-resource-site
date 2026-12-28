/* ==========================================================================
   AIAADC Study Portal v31 — Reader Annotation, Notes, Export & AI Study Drawer
   - Normalized [0..1] PDF ink/highlighter strokes & clickable text note pins
   - Per-page status flags (不会/疑问, 重点, 已掌握, 勘误) + general doc notes
   - localStorage persistence per document (zero backend required)
   - Real annotated PDF export via pdf-lib (preserves crisp vector original!)
   - Markdown (.md) review sheet & JSON (.json) backup export
   - Unsaved-export guard (in-app frosted modal + browser beforeunload)
   - Minimalist 3-part AI Study Drawer with drag-resizable width, quick width
     toggle, header slot switcher, 10x smart JPEG screenshot compression,
     real-time SSE streaming typewriter with Stop button, and full-format
     XSS-safe rich renderer (block/matrix LaTeX + KaTeX, GFM tables, safe
     images, Mermaid diagrams, whitelist-sanitized SVG, and copyable code).
   ========================================================================== */

const STORE_PREFIX = "aiaadc-anno-v1::";
const PDFLIB_SCRIPT = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
const KATEX_CDN_BASE = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/";
const KATEX_CSS_URL = `${KATEX_CDN_BASE}katex.min.css`;
const KATEX_JS_URL = `${KATEX_CDN_BASE}katex.min.js`;
const KATEX_AUTORENDER_URL = `${KATEX_CDN_BASE}contrib/auto-render.min.js`;
const KATEX_LOAD_TIMEOUT_MS = 5000;
const MERMAID_JS_URL = "https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js";
const MERMAID_LOAD_TIMEOUT_MS = 6000;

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
    let settled = false;
    const fail = (msg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pdfLibPromise = null;
      s.remove();
      reject(new Error(msg));
    };
    const timer = window.setTimeout(() => fail("pdf-lib CDN timeout"), 15000);
    s.src = PDFLIB_SCRIPT;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onload = () => {
      if (settled) return;
      if (window.PDFLib) {
        settled = true;
        clearTimeout(timer);
        resolve(window.PDFLib);
      } else {
        fail("PDFLib missing");
      }
    };
    s.onerror = () => fail("pdf-lib CDN failed");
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

/* ---------- Screenshot 10x Smart Compression for AI Upload ---------- */

/**
 * Compress a high-res PNG screenshot onto a white-background offscreen canvas
 * capped at `maxSide` px and exported as crisp JPEG (~70-130KB vs ~1.5MB PNG).
 * Original PNG stays untouched for local Wrongbook archival.
 */
export async function compressSnipForAi(dataUrl, { maxSide = 1280, quality = 0.88 } = {}) {
  const src = String(dataUrl || "").trim();
  if (!src || !src.startsWith("data:image/")) return src;
  if (typeof document === "undefined" || typeof Image === "undefined") return src;

  const limit = Math.max(256, Number(maxSide) || 1280);
  const q = Math.max(0.4, Math.min(0.98, Number(quality) || 0.88));

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width || 0;
        const srcH = img.naturalHeight || img.height || 0;
        if (!srcW || !srcH) {
          resolve(src);
          return;
        }
        const maxDim = Math.max(srcW, srcH);
        const scale = maxDim > limit ? limit / maxDim : 1;
        const dstW = Math.max(1, Math.round(srcW * scale));
        const dstH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement("canvas");
        canvas.width = dstW;
        canvas.height = dstH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, dstW, dstH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, dstW, dstH);

        const jpeg = canvas.toDataURL("image/jpeg", q);
        if (jpeg && jpeg.startsWith("data:image/jpeg") && (scale < 1 || jpeg.length < src.length)) {
          resolve(jpeg);
          return;
        }
        resolve(src);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

/* ---------- Safe AI Reply Rich Markdown, Table, Image, Mermaid, SVG & KaTeX Engine ---------- */

const AI_BLOCK_MATH_RE =
  /(\$\$(?:(?!\$\$)[\s\S])*?\S(?:(?!\$\$)[\s\S])*?\$\$|\\\[(?:(?!\\\])[\s\S])*?\S(?:(?!\\\])[\s\S])*?\\\])/;
const AI_INLINE_MATH_RE =
  /((?:^|[^\\$])\$(?!\s)(?:[^$\n]*?[^\s\\$]|[^\s\\$])\$(?!\$)|\\\((?:(?!\\\))[\s\S])*?\S(?:(?!\\\))[\s\S])*?\\\))/;

export function hasAiLatexMath(text) {
  const s = String(text ?? "");
  if (!s || (s.indexOf("$") === -1 && s.indexOf("\\(") === -1 && s.indexOf("\\[") === -1)) return false;
  return AI_BLOCK_MATH_RE.test(s) || AI_INLINE_MATH_RE.test(s);
}

export function extractThinkAndBody(rawContent, explicitReasoning = "") {
  const thoughts = [];
  if (typeof explicitReasoning === "string" && explicitReasoning.trim()) {
    thoughts.push(explicitReasoning.trim());
  }
  const text = String(rawContent ?? "");
  const cleaned = text.replace(/<think>([\s\S]*?)<\/think>/gi, (_, inner) => {
    const t = String(inner || "").trim();
    if (t && !thoughts.includes(t)) thoughts.push(t);
    return "";
  });
  return {
    reasoning: thoughts.join("\n\n").trim(),
    body: cleaned.trim(),
  };
}

function unescapeHtmlEntities(str) {
  return String(str ?? "")
    .replaceAll("&quot;", '"')
    .replaceAll("&#039;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

const SAFE_DATA_IMG_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Strict URL allowlist for Markdown images in AI replies:
 * ONLY https:// URLs and data:image/(png|jpeg|webp|gif);base64,... are permitted.
 * Explicitly blocks javascript:, http:, data:text/html, data:image/svg+xml, vbscript:, etc.
 */
export function isSafeAiImageUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s || /[\u0000-\u001f\u007f]/.test(s)) return false;
  if (/^data:/i.test(s)) {
    const compact = s.replace(/\s+/g, "");
    return SAFE_DATA_IMG_RE.test(compact);
  }
  if (/^https:\/\//i.test(s)) {
    if (/\s/.test(s)) return false;
    try {
      const u = new URL(s);
      return u.protocol === "https:" && Boolean(u.hostname);
    } catch {
      return false;
    }
  }
  return false;
}

/* ---------- Strict Whitelist SVG Sanitizer (Browser DOMParser + Node Fallback) ---------- */

const SAFE_SVG_TAGS = new Set([
  "svg",
  "g",
  "path",
  "circle",
  "ellipse",
  "rect",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "defs",
  "marker",
  "lineargradient",
  "radialgradient",
  "stop",
  "title",
  "desc",
  "clippath",
]);

const SVG_TAG_CANONICAL = {
  lineargradient: "linearGradient",
  radialgradient: "radialGradient",
  clippath: "clipPath",
};

const SVG_TEXT_CONTAINER_TAGS = new Set(["text", "tspan", "title", "desc"]);

const SVG_ATTR_CANONICAL = {
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
  refx: "refX",
  refy: "refY",
  markerwidth: "markerWidth",
  markerheight: "markerHeight",
  markerunits: "markerUnits",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  spreadmethod: "spreadMethod",
  clippathunits: "clipPathUnits",
  pathlength: "pathLength",
};

const SAFE_SVG_ATTRS = new Set([
  "xmlns",
  "viewbox",
  "width",
  "height",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "d",
  "points",
  "dx",
  "dy",
  "transform",
  "preserveaspectratio",
  "refx",
  "refy",
  "markerwidth",
  "markerheight",
  "markerunits",
  "orient",
  "offset",
  "gradientunits",
  "gradienttransform",
  "spreadmethod",
  "fx",
  "fy",
  "clippathunits",
  "pathlength",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-miterlimit",
  "opacity",
  "color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-anchor",
  "dominant-baseline",
  "alignment-baseline",
  "letter-spacing",
  "stop-color",
  "stop-opacity",
  "vector-effect",
  "paint-order",
  "display",
  "visibility",
  "shape-rendering",
  "id",
  "class",
  "clip-path",
  "marker-start",
  "marker-mid",
  "marker-end",
  "role",
  "aria-label",
  "aria-hidden",
  "style",
]);

const SAFE_SVG_STYLE_PROPS = new Set([
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
  "opacity",
  "color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-anchor",
  "dominant-baseline",
  "alignment-baseline",
  "letter-spacing",
  "stop-color",
  "stop-opacity",
  "display",
  "visibility",
  "vector-effect",
  "paint-order",
]);

const SVG_URL_REF_ATTRS = new Set(["fill", "stroke", "clip-path", "marker-start", "marker-mid", "marker-end"]);
const SVG_DANGEROUS_VAL_RE = /(?:javascript|vbscript|data)\s*:|expression\s*\(|@import|behavior\s*:|\\0|&#/i;
const SVG_LOCAL_URL_RE = /^url\(\s*#[A-Za-z_][A-Za-z0-9_-]{0,63}\s*\)$/;

function sanitizeSvgStyle(rawStyle) {
  const s = String(rawStyle || "").trim();
  if (!s || SVG_DANGEROUS_VAL_RE.test(s) || /url\s*\(/i.test(s)) return "";
  const kept = [];
  for (const decl of s.split(";")) {
    const colon = decl.indexOf(":");
    if (colon <= 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const val = decl.slice(colon + 1).trim();
    if (!SAFE_SVG_STYLE_PROPS.has(prop) || !val) continue;
    if (SVG_DANGEROUS_VAL_RE.test(val) || /url\s*\(|[{}<>]/i.test(val)) continue;
    kept.push(`${prop}:${val}`);
  }
  return kept.join(";");
}

function sanitizeSvgAttr(rawName, rawValue) {
  const lower = String(rawName || "").trim().toLowerCase();
  if (!lower || lower.startsWith("on") || lower === "href" || lower.endsWith(":href")) return null;
  if (!SAFE_SVG_ATTRS.has(lower)) return null;

  let val = String(rawValue ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
  if (!val) return null;

  if (lower === "xmlns") {
    return val === "http://www.w3.org/2000/svg" ? ["xmlns", "http://www.w3.org/2000/svg"] : null;
  }
  if (lower === "id") {
    return /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(val) ? ["id", val] : null;
  }
  if (lower === "class") {
    const safeCls = val
      .split(/\s+/)
      .filter((c) => /^[A-Za-z_-][A-Za-z0-9_-]{0,40}$/.test(c))
      .join(" ");
    return safeCls ? ["class", safeCls] : null;
  }
  if (lower === "style") {
    const cleanStyle = sanitizeSvgStyle(val);
    return cleanStyle ? ["style", cleanStyle] : null;
  }
  if (SVG_DANGEROUS_VAL_RE.test(val)) return null;
  if (/url\s*\(/i.test(val)) {
    if (!SVG_URL_REF_ATTRS.has(lower) || !SVG_LOCAL_URL_RE.test(val)) return null;
  }

  const canonName = SVG_ATTR_CANONICAL[lower] || lower;
  return [canonName, val];
}

function normalizeSvgRootAttrs(attrMap) {
  attrMap.set("xmlns", "http://www.w3.org/2000/svg");
  if (!attrMap.has("viewBox")) {
    const w = parseFloat(attrMap.get("width") || "");
    const h = parseFloat(attrMap.get("height") || "");
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      attrMap.set("viewBox", `0 0 ${w} ${h}`);
    }
  }
}

function serializeSanitizedDomSvg(el, isRoot = false) {
  if (!el || el.nodeType !== 1) return "";
  const lower = String(el.localName || el.tagName || "").toLowerCase();
  if (!SAFE_SVG_TAGS.has(lower)) return "";
  if (isRoot && lower !== "svg") return "";

  const canonTag = SVG_TAG_CANONICAL[lower] || lower;
  const attrMap = new Map();
  for (const attr of Array.from(el.attributes || [])) {
    const pair = sanitizeSvgAttr(attr.name, attr.value);
    if (pair) attrMap.set(pair[0], pair[1]);
  }
  if (isRoot) normalizeSvgRootAttrs(attrMap);

  const attrsStr = Array.from(attrMap.entries())
    .map(([k, v]) => ` ${k}="${esc(v)}"`)
    .join("");

  const allowText = SVG_TEXT_CONTAINER_TAGS.has(lower);
  const childParts = [];
  for (const child of Array.from(el.childNodes || [])) {
    if (child.nodeType === 1) {
      const sub = serializeSanitizedDomSvg(child, false);
      if (sub) childParts.push(sub);
    } else if (allowText && (child.nodeType === 3 || child.nodeType === 4)) {
      const txt = String(child.nodeValue || "");
      if (txt) childParts.push(esc(txt));
    }
  }

  if (!childParts.length && !isRoot) {
    return `<${canonTag}${attrsStr} />`;
  }
  return `<${canonTag}${attrsStr}>${childParts.join("")}</${canonTag}>`;
}

function sanitizeSvgFallbackNoDom(preparedSvg) {
  // Deterministic strict whitelist XML parser for Node/non-DOM environments
  const stripped = preparedSvg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");

  const tokenRe = /<(\/?)([A-Za-z_][A-Za-z0-9:_-]*)([^>]*?)(\/?)>|([^<]+)/g;
  const root = { tag: "__root__", attrs: new Map(), children: [] };
  const stack = [root];
  let dropDepth = 0;
  let m;

  while ((m = tokenRe.exec(stripped)) !== null) {
    const [, closingSlash, rawTag, rawAttrs, selfClosingSlash, textChunk] = m;
    if (textChunk !== undefined) {
      if (dropDepth === 0) {
        const cur = stack[stack.length - 1];
        if (cur && SVG_TEXT_CONTAINER_TAGS.has(cur.tag)) {
          cur.children.push({ text: unescapeHtmlEntities(textChunk) });
        }
      }
      continue;
    }

    const lowerTag = rawTag.replace(/^.*:/, "").toLowerCase();
    const isClosing = closingSlash === "/";
    const isSelfClosing = selfClosingSlash === "/";

    if (isClosing) {
      if (dropDepth > 0) {
        dropDepth -= 1;
      } else if (stack.length > 1 && stack[stack.length - 1].tag === lowerTag) {
        stack.pop();
      }
      continue;
    }

    if (dropDepth > 0 || !SAFE_SVG_TAGS.has(lowerTag)) {
      if (!isSelfClosing) dropDepth += 1;
      continue;
    }

    const attrMap = new Map();
    const attrRe = /([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let am;
    while ((am = attrRe.exec(rawAttrs || "")) !== null) {
      const aName = am[1];
      const aVal = unescapeHtmlEntities(am[2] !== undefined ? am[2] : am[3] || "");
      const pair = sanitizeSvgAttr(aName, aVal);
      if (pair) attrMap.set(pair[0], pair[1]);
    }

    const node = { tag: lowerTag, attrs: attrMap, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!isSelfClosing) stack.push(node);
  }

  const svgNode = root.children.find((c) => c.tag === "svg");
  if (!svgNode) return "";
  normalizeSvgRootAttrs(svgNode.attrs);

  const emitNode = (node, isRoot = false) => {
    if (node.text !== undefined) return esc(node.text);
    const canonTag = SVG_TAG_CANONICAL[node.tag] || node.tag;
    const attrsStr = Array.from(node.attrs.entries())
      .map(([k, v]) => ` ${k}="${esc(v)}"`)
      .join("");
    const inner = node.children.map((ch) => emitNode(ch, false)).join("");
    if (!inner && !isRoot) return `<${canonTag}${attrsStr} />`;
    return `<${canonTag}${attrsStr}>${inner}</${canonTag}>`;
  };
  return emitNode(svgNode, true);
}

/**
 * Strictly sanitize an AI-generated inline SVG snippet using an explicit tag
 * and attribute allowlist (DOMParser in browser + matching parser in Node).
 * Drops script/foreignObject/iframe/object/embed/use/image/a/style and all
 * on* / javascript: / external-url attributes. Returns "" if invalid.
 */
export function sanitizeAiSvg(rawSvg) {
  const input = String(rawSvg ?? "").trim();
  if (!input) return "";

  const startIdx = input.search(/<svg\b/i);
  if (startIdx < 0) return "";
  const endMatches = Array.from(input.matchAll(/<\/svg\s*>/gi));
  const lastEnd = endMatches[endMatches.length - 1];
  if (!lastEnd || typeof lastEnd.index !== "number" || lastEnd.index <= startIdx) return "";
  let snippet = input.slice(startIdx, lastEnd.index + lastEnd[0].length);

  // Strip XML PI / DOCTYPE / ENTITY declarations before parsing
  snippet = snippet
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!ENTITY[\s\S]*?>/gi, "");

  // Ensure root <svg> has the standard SVG XML namespace
  if (!/^<svg\b[^>]*\bxmlns\s*=/i.test(snippet)) {
    snippet = snippet.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  // Escape stray bare ampersands that would otherwise fail XML parsing (e.g. "A & B")
  const prepared = snippet.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, "&amp;");

  if (typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(prepared, "image/svg+xml");
      if (doc.querySelector("parsererror")) return "";
      const rootEl = doc.documentElement;
      if (!rootEl || String(rootEl.localName || rootEl.tagName || "").toLowerCase() !== "svg") {
        return "";
      }
      return serializeSanitizedDomSvg(rootEl, true);
    } catch {
      return "";
    }
  }

  return sanitizeSvgFallbackNoDom(prepared);
}

function splitMarkdownTableRow(line) {
  let s = String(line || "").trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "|";
      i += 1;
    } else if (s[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += s[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseMarkdownTableAlignRow(line) {
  const trimmed = String(line || "").trim();
  if (!trimmed || !trimmed.includes("|")) return null;
  const cells = splitMarkdownTableRow(trimmed);
  if (!cells.length) return null;
  if (cells.length === 1 && !(trimmed.startsWith("|") && trimmed.endsWith("|"))) return null;
  const aligns = [];
  for (const c of cells) {
    if (!/^:?-{1,}:?$/.test(c)) return null;
    const left = c.startsWith(":");
    const right = c.endsWith(":");
    if (left && right) aligns.push("center");
    else if (right) aligns.push("right");
    else if (left) aligns.push("left");
    else aligns.push("");
  }
  return aligns;
}

function isPlaceholderTokenLine(trimmed) {
  return /^\u0000(?:CODEBLOCK|MATHBLOCK|IMGBLOCK)_\d+\u0000$/.test(trimmed);
}

/**
 * Render AI assistant Markdown safely into rich HTML (100% XSS-safe).
 * Supports:
 * 1) Independent block-level LaTeX math ($$...$$ / \[...\]) preserving multiline matrices/aligned/cases
 * 2) GFM Markdown tables with column alignment + inline formatting & math
 * 3) Strict-allowlist Markdown images (https:// & base64 png/jpeg/webp/gif only)
 * 4) Mermaid diagram containers (on-demand strict rendering via enhanceAiMessageDom)
 * 5) Strict-whitelist sanitized inline SVG diagrams with source toggle
 * 6) Upgraded code blocks with language badge & one-click copy button
 */
export function renderAiReplyHtml(rawText, { streaming = false } = {}) {
  const normalized = String(rawText ?? "")
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!normalized) return "";

  const fence = "\x60\x60\x60";
  const fencedRe = new RegExp(`${fence}([a-zA-Z0-9_+-]*)[ \\t]*\\n([\\s\\S]*?)${fence}`, "g");
  const codeBlocks = [];

  const pushCodeWrap = (cleanLang, cleanCode) => {
    const displayLang = cleanLang || "code";
    const idx = codeBlocks.length;
    codeBlocks.push(
      `<div class="anno-ai-code-wrap"><div class="anno-ai-code-head"><span class="anno-ai-code-lang">${esc(
        displayLang
      )}</span><button type="button" class="anno-ai-code-copy" data-code-copy="1">复制</button></div><pre class="anno-ai-code"><code${
        cleanLang ? ` data-lang="${cleanLang}"` : ""
      }>${esc(cleanCode)}</code></pre></div>`
    );
    return `\n\u0000CODEBLOCK_${idx}\u0000\n`;
  };

  // 1. Extract completed fenced code blocks (mermaid / svg / code)
  let work = normalized.replace(fencedRe, (_, lang, code) => {
    const cleanLang = String(lang || "").replace(/[^a-zA-Z0-9_+-]/g, "");
    const lowerLang = cleanLang.toLowerCase();
    const cleanCode = String(code || "").replace(/\n$/, "");

    if (!streaming && lowerLang === "mermaid" && cleanCode.trim()) {
      const idx = codeBlocks.length;
      codeBlocks.push(
        `<div class="anno-ai-mermaid" data-mermaid-code="${esc(
          cleanCode
        )}"><div class="anno-ai-mermaid-head"><span>Mermaid 图表</span><button type="button" class="anno-ai-code-copy" data-mermaid-toggle="1">源码</button></div><div class="anno-ai-mermaid-stage"><span class="anno-ai-mermaid-status">正在渲染图表…</span></div><pre class="anno-ai-code" hidden><code data-lang="mermaid">${esc(
          cleanCode
        )}</code></pre></div>`
      );
      return `\n\u0000CODEBLOCK_${idx}\u0000\n`;
    }

    if (!streaming && lowerLang === "svg" && cleanCode.trim()) {
      const cleanSvg = sanitizeAiSvg(cleanCode);
      if (cleanSvg) {
        const idx = codeBlocks.length;
        codeBlocks.push(
          `<div class="anno-ai-svg-wrap"><div class="anno-ai-svg-head"><span>矢量简图 (SVG)</span><button type="button" class="anno-ai-code-copy" data-mermaid-toggle="1">源码</button></div><div class="anno-ai-svg-stage">${cleanSvg}</div><pre class="anno-ai-code" hidden><code data-lang="svg">${esc(
            cleanCode
          )}</code></pre></div>`
        );
        return `\n\u0000CODEBLOCK_${idx}\u0000\n`;
      }
    }

    return pushCodeWrap(cleanLang, cleanCode);
  });

  // Handle an in-progress trailing unclosed fenced block gracefully during streaming
  if (streaming) {
    const openFenceRe = new RegExp(`(?:^|\\n)${fence}([a-zA-Z0-9_+-]*)[ \\t]*\\n([\\s\\S]*)$`);
    work = work.replace(openFenceRe, (_, lang, code) => {
      const cleanLang = String(lang || "").replace(/[^a-zA-Z0-9_+-]/g, "");
      return pushCodeWrap(cleanLang, String(code || "").replace(/\n$/, ""));
    });
  }

  // 2. Escape ALL remaining non-code text FIRST — guarantees zero raw HTML / XSS injection
  let safe = esc(work);

  // 3. Extract inline code (`...`)
  const inlineTokens = [];
  const stashInline = (html) => {
    const idx = inlineTokens.length;
    inlineTokens.push(html);
    return `\u0000INL_${idx}\u0000`;
  };
  safe = safe.replace(/`([^`\n]+?)`/g, (_, code) => stashInline(`<code class="anno-ai-inline-code">${code}</code>`));

  // 4. Extract independent block-level LaTeX math ($$...$$ and \[...\]) BEFORE line splitting
  //    so multiline matrices / \begin{aligned} / \begin{cases} NEVER receive <br /> inside!
  const mathBlocks = [];
  const stashBlockMath = (match, offset, fullStr) => {
    const hasNewline = match.includes("\n");
    if (!hasNewline) {
      const lineStart = fullStr.lastIndexOf("\n", offset - 1) + 1;
      const lineEndRaw = fullStr.indexOf("\n", offset + match.length);
      const lineEnd = lineEndRaw === -1 ? fullStr.length : lineEndRaw;
      const beforeOnLine = fullStr.slice(lineStart, offset);
      const afterOnLine = fullStr.slice(offset + match.length, lineEnd);
      if (beforeOnLine.includes("|") && afterOnLine.includes("|")) {
        return stashInline(match);
      }
    }
    const idx = mathBlocks.length;
    mathBlocks.push(`<div class="anno-ai-math-block">${match}</div>`);
    return `\n\u0000MATHBLOCK_${idx}\u0000\n`;
  };

  safe = safe.replace(/\$\$(?:(?!\$\$)[\s\S])*?\S(?:(?!\$\$)[\s\S])*?\$\$/g, stashBlockMath);
  safe = safe.replace(/\\\[(?:(?!\\\])[\s\S])*?\S(?:(?!\\\])[\s\S])*?\\\]/g, stashBlockMath);

  // 5. Protect inline LaTeX math (\(...\) and $...$) BEFORE table splitting & emphasis
  //    so `|` inside $|x|$ or `_` inside $x_1$ stay 100% intact!
  safe = safe.replace(/\\\((?:(?!\\\))[\s\S])*?\S(?:(?!\\\))[\s\S])*?\\\)/g, (m) => stashInline(m));
  safe = safe.replace(/(^|[^\\$])(\$(?!\s)(?:[^$\n]*?[^\s\\$]|[^\s\\$])\$(?!\$))/g, (_, pre, math) => {
    return `${pre}${stashInline(math)}`;
  });

  // 6. Parse Markdown images ![alt](url) with strict protocol allowlist
  const imgBlocks = [];
  safe = safe.replace(/!\[([^\]]*)\]\(([^)\n]+)\)/g, (_, altEsc, rawTargetEsc) => {
    let rawUrl = unescapeHtmlEntities(rawTargetEsc).trim();
    rawUrl = rawUrl.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, "").trim();
    if (rawUrl.startsWith("<") && rawUrl.endsWith(">")) {
      rawUrl = rawUrl.slice(1, -1).trim();
    }
    if (!isSafeAiImageUrl(rawUrl)) {
      return stashInline(`<span class="anno-ai-img-blocked">[已拦截不安全图片链接${altEsc ? `：${altEsc}` : ""}]</span>`);
    }
    const normalizedUrl = /^data:/i.test(rawUrl) ? rawUrl.replace(/\s+/g, "") : rawUrl;
    const figHtml = `<figure class="anno-ai-figure"><img class="anno-ai-inline-img" src="${esc(
      normalizedUrl
    )}" alt="${altEsc}" loading="lazy" referrerpolicy="no-referrer" />${
      altEsc ? `<figcaption>${altEsc}</figcaption>` : ""
    }</figure>`;
    const idx = imgBlocks.length;
    imgBlocks.push(figHtml);
    return `\u0000IMGBLOCK_${idx}\u0000`;
  });

  const formatInline = (line) => {
    let out = String(line || "");
    out = out.replace(/\*\*\*([^*\n]+?)\*\*\*/g, "<strong><em>$1</em></strong>");
    out = out.replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>");
    out = out.replace(/\u0000IMGBLOCK_(\d+)\u0000/g, (_, idx) => imgBlocks[Number(idx)] ?? "");
    out = out.replace(/\u0000INL_(\d+)\u0000/g, (_, idx) => inlineTokens[Number(idx)] ?? "");
    return out;
  };

  // 7. Block-level Markdown parser (GFM tables, math blocks, code blocks, figures, headings, lists)
  const lines = safe.split("\n");
  const htmlParts = [];
  let paraBuf = [];
  let listType = ""; // "ul" | "ol" | ""
  let listItems = [];

  const flushPara = () => {
    if (!paraBuf.length) return;
    htmlParts.push(`<p>${paraBuf.map((l) => formatInline(l)).join("<br />")}</p>`);
    paraBuf = [];
  };
  const flushList = () => {
    if (!listItems.length) return;
    const tag = listType === "ol" ? "ol" : "ul";
    htmlParts.push(
      `<${tag} class="anno-ai-list">${listItems.map((it) => `<li>${formatInline(it)}</li>`).join("")}</${tag}>`
    );
    listItems = [];
    listType = "";
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushPara();
      flushList();
      continue;
    }

    const cbMatch = trimmed.match(/^\u0000CODEBLOCK_(\d+)\u0000$/);
    if (cbMatch) {
      flushPara();
      flushList();
      htmlParts.push(codeBlocks[Number(cbMatch[1])] || "");
      continue;
    }

    const mbMatch = trimmed.match(/^\u0000MATHBLOCK_(\d+)\u0000$/);
    if (mbMatch) {
      flushPara();
      flushList();
      htmlParts.push(mathBlocks[Number(mbMatch[1])] || "");
      continue;
    }

    const ibMatch = trimmed.match(/^\u0000IMGBLOCK_(\d+)\u0000$/);
    if (ibMatch) {
      flushPara();
      flushList();
      htmlParts.push(imgBlocks[Number(ibMatch[1])] || "");
      continue;
    }

    // GFM Markdown table: header row with `|` followed by valid alignment separator row
    if (trimmed.includes("|") && i + 1 < lines.length) {
      const aligns = parseMarkdownTableAlignRow(lines[i + 1]);
      if (aligns) {
        flushPara();
        flushList();
        const headerCells = splitMarkdownTableRow(rawLine);
        const colCount = Math.max(headerCells.length, aligns.length);
        const bodyRows = [];
        let j = i + 2;
        while (j < lines.length) {
          const rowTrim = lines[j].trim();
          if (
            !rowTrim ||
            !rowTrim.includes("|") ||
            isPlaceholderTokenLine(rowTrim) ||
            /^#{1,4}\s+/.test(rowTrim) ||
            /^(?:---+|\*\*\*+|___+)$/.test(rowTrim)
          ) {
            break;
          }
          bodyRows.push(splitMarkdownTableRow(lines[j]));
          j += 1;
        }
        const thHtml = Array.from({ length: colCount }, (_, colIdx) => {
          const align = aligns[colIdx] || "";
          const styleAttr = align ? ` style="text-align:${align}"` : "";
          return `<th${styleAttr}>${formatInline(headerCells[colIdx] ?? "")}</th>`;
        }).join("");
        const tbodyHtml = bodyRows
          .map((row) => {
            const tds = Array.from({ length: colCount }, (_, colIdx) => {
              const align = aligns[colIdx] || "";
              const styleAttr = align ? ` style="text-align:${align}"` : "";
              return `<td${styleAttr}>${formatInline(row[colIdx] ?? "")}</td>`;
            }).join("");
            return `<tr>${tds}</tr>`;
          })
          .join("");
        htmlParts.push(
          `<div class="anno-ai-table-wrap"><table class="anno-ai-table"><thead><tr>${thHtml}</tr></thead>${
            tbodyHtml ? `<tbody>${tbodyHtml}</tbody>` : ""
          }</table></div>`
        );
        i = j - 1;
        continue;
      }
    }

    if (/^(?:---+|\*\*\*+|___+)$/.test(trimmed)) {
      flushPara();
      flushList();
      htmlParts.push(`<hr class="anno-ai-hr" />`);
      continue;
    }

    const hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) {
      flushPara();
      flushList();
      htmlParts.push(`<h4 class="anno-ai-h">${formatInline(hMatch[1])}</h4>`);
      continue;
    }

    const qMatch = trimmed.match(/^&gt;\s?(.*)$/);
    if (qMatch) {
      flushPara();
      flushList();
      htmlParts.push(`<blockquote class="anno-ai-quote">${formatInline(qMatch[1])}</blockquote>`);
      continue;
    }

    const ulMatch = rawLine.match(/^\s*[-*•]\s+(.+)$/);
    if (ulMatch) {
      flushPara();
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      listItems.push(ulMatch[1]);
      continue;
    }

    const olMatch = rawLine.match(/^\s*\d+[.)、]\s+(.+)$/);
    if (olMatch) {
      flushPara();
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      listItems.push(olMatch[1]);
      continue;
    }

    flushList();
    paraBuf.push(rawLine);
  }

  flushPara();
  flushList();

  return htmlParts
    .join("")
    .replace(/\u0000CODEBLOCK_(\d+)\u0000/g, (_, idx) => codeBlocks[Number(idx)] ?? "")
    .replace(/\u0000MATHBLOCK_(\d+)\u0000/g, (_, idx) => mathBlocks[Number(idx)] ?? "")
    .replace(/\u0000IMGBLOCK_(\d+)\u0000/g, (_, idx) => imgBlocks[Number(idx)] ?? "")
    .replace(/\u0000INL_(\d+)\u0000/g, (_, idx) => inlineTokens[Number(idx)] ?? "");
}

let annoKatexPromise = null;
let annoMermaidPromise = null;
let annoMermaidRenderSeq = 0;
const annoScriptPromises = new Map();

function ensureAnnoMermaid() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.mermaid && typeof window.mermaid.render === "function") {
    return Promise.resolve(window.mermaid);
  }
  if (annoMermaidPromise) return annoMermaidPromise;
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Mermaid load timeout")), MERMAID_LOAD_TIMEOUT_MS);
    timer?.unref?.();
  });
  annoMermaidPromise = Promise.race([
    (async () => {
      await loadAnnoScriptOnce(MERMAID_JS_URL, () => Boolean(window.mermaid && typeof window.mermaid.render === "function"));
      return window.mermaid && typeof window.mermaid.render === "function" ? window.mermaid : null;
    })(),
    timeout,
  ])
    .catch(() => {
      annoMermaidPromise = null;
      return null;
    })
    .finally(() => {
      if (timer != null) clearTimeout(timer);
    });
  return annoMermaidPromise;
}

function ensureKatexStylesheet() {
  if (typeof document === "undefined" || !document.head) return;
  try {
    if (document.querySelector(`link[rel="stylesheet"][href="${KATEX_CSS_URL}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = KATEX_CSS_URL;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  } catch {
    // ignore in restricted environments
  }
}

function loadAnnoScriptOnce(src, readyCheck) {
  if (typeof readyCheck === "function" && readyCheck()) return Promise.resolve();
  if (annoScriptPromises.has(src)) return annoScriptPromises.get(src);
  if (typeof document === "undefined" || !document.head) return Promise.reject(new Error("DOM unavailable"));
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
        annoScriptPromises.delete(src);
        try {
          s.remove?.();
        } catch {}
        reject(new Error(`Failed to load ${src}`));
      },
      { once: true }
    );
    document.head.appendChild(s);
  });
  annoScriptPromises.set(src, p);
  return p;
}

function ensureAnnoKatex() {
  if (typeof window === "undefined") return Promise.resolve(null);
  ensureKatexStylesheet();
  if (typeof window.renderMathInElement === "function") {
    return Promise.resolve(window.renderMathInElement);
  }
  if (annoKatexPromise) return annoKatexPromise;
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("KaTeX load timeout")), KATEX_LOAD_TIMEOUT_MS);
    timer?.unref?.();
  });
  annoKatexPromise = Promise.race([
    (async () => {
      await loadAnnoScriptOnce(KATEX_JS_URL, () => Boolean(window.katex));
      await loadAnnoScriptOnce(KATEX_AUTORENDER_URL, () => typeof window.renderMathInElement === "function");
      return typeof window.renderMathInElement === "function" ? window.renderMathInElement : null;
    })(),
    timeout,
  ])
    .catch(() => {
      annoKatexPromise = null;
      return null;
    })
    .finally(() => {
      if (timer != null) clearTimeout(timer);
    });
  return annoKatexPromise;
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
:where(.anno-ai-error-hint) {
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--muted, #64748b);
}
:where(.anno-ai-error-actions) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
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

export function createAnnotationManager({
  siteConfig,
  auth,
  onRequestLogin,
  onOpenSettings,
  onToast,
  onCopy,
  onJumpToPage,
  getCurrentPage,
  getPdfBytes,
  getPageCanvas,
  onAddToWrongbook,
}) {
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
  let aiRenderSeq = 0;
  let aiAbortController = null;
  let aiStreamingIndex = -1;
  let aiDraftText = "";
  let pendingSnip = null; // { page, dataUrl, width, height, ts }
  let activeScope = auth?.getActiveScopeId?.() || "";

  function stopAiGeneration({ silent = false } = {}) {
    if (!aiAbortController) return false;
    const ctrl = aiAbortController;
    aiAbortController = null;
    try {
      ctrl.abort();
    } catch {
      // ignore
    }
    if (!silent) onToast?.("已停止生成");
    return true;
  }

  function openAiInlineImagePreview(src, caption = "") {
    if (!src || !isSafeAiImageUrl(src)) return;
    const lb = $("#wbLightbox");
    const lbImg = $("#wbLightboxImg");
    const lbCap = $("#wbLightboxCaption");
    if (lb && lbImg) {
      lbImg.src = src;
      if (lbCap) lbCap.textContent = caption || "AI 插图预览";
      lb.hidden = false;
      return;
    }
    if (typeof window !== "undefined") {
      window.open(src, "_blank", "noopener,noreferrer");
    }
  }

  /**
   * Enhance a finalized AI assistant message DOM element with:
   * - One-click code block copy buttons
   * - Mermaid / SVG source code toggles
   * - Inline image click-to-zoom lightbox + graceful error fallback
   * - On-demand KaTeX math rendering (trust: false)
   * - On-demand Mermaid diagram rendering (securityLevel: "strict", theme-aware)
   */
  function enhanceAiMessageDom(msgEl, { renderSeq = aiRenderSeq } = {}) {
    if (!msgEl || !msgEl.isConnected) return;

    // 1. Code block one-click copy buttons
    msgEl.querySelectorAll("[data-code-copy]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        const codeEl = btn.closest(".anno-ai-code-wrap")?.querySelector("pre code");
        const codeText = codeEl?.textContent || "";
        if (!codeText) return;
        const markCopied = () => {
          btn.classList.add("is-copied");
          btn.textContent = "已复制";
          window.setTimeout(() => {
            if (btn.isConnected) {
              btn.classList.remove("is-copied");
              btn.textContent = "复制";
            }
          }, 1500);
        };
        if (typeof onCopy === "function") {
          onCopy(codeText, "已复制代码");
          markCopied();
        } else if (navigator.clipboard?.writeText) {
          navigator.clipboard
            .writeText(codeText)
            .then(() => {
              onToast?.("已复制代码");
              markCopied();
            })
            .catch(() => onToast?.("复制失败，请手动选中复制"));
        }
      });
    });

    // 2. Mermaid & SVG source code toggle buttons
    msgEl.querySelectorAll("[data-mermaid-toggle]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        const card = btn.closest(".anno-ai-mermaid, .anno-ai-svg-wrap");
        const pre = card?.querySelector("pre.anno-ai-code");
        if (!pre) return;
        const showSource = pre.hidden;
        pre.hidden = !showSource;
        btn.classList.toggle("is-active", showSource);
        btn.textContent = showSource ? "收起" : "源码";
      });
    });

    // 3. Safe inline images: click-to-zoom & graceful error fallback
    msgEl.querySelectorAll(".anno-ai-inline-img").forEach((img) => {
      if (img.dataset.bound === "1") return;
      img.dataset.bound = "1";
      img.addEventListener("click", () => {
        openAiInlineImagePreview(img.currentSrc || img.src, img.alt || "");
      });
      img.addEventListener("error", () => {
        const fig = img.closest(".anno-ai-figure");
        if (!fig || fig.classList.contains("is-error")) return;
        fig.classList.add("is-error");
        img.hidden = true;
        const fb = document.createElement("div");
        fb.className = "anno-ai-img-fallback";
        fb.textContent = img.alt ? `图片加载失败（${img.alt}）` : "图片加载失败";
        fig.insertBefore(fb, fig.firstChild);
      });
    });

    // 4. On-demand KaTeX math rendering (trust: false)
    const mathTargets = Array.from(msgEl.querySelectorAll(".anno-ai-msg-body, .anno-ai-think-body")).filter((el) =>
      hasAiLatexMath(el.textContent || "")
    );
    if (mathTargets.length > 0) {
      ensureAnnoKatex().then((renderMathInElement) => {
        if (renderSeq !== aiRenderSeq || typeof renderMathInElement !== "function") return;
        for (const el of mathTargets) {
          if (!el.isConnected) continue;
          try {
            renderMathInElement(el, {
              delimiters: [
                { left: "$$", right: "$$", display: true },
                { left: "\\[", right: "\\]", display: true },
                { left: "$", right: "$", display: false },
                { left: "\\(", right: "\\)", display: false },
              ],
              throwOnError: false,
              strict: "ignore",
              trust: false,
              ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"],
            });
          } catch {
            // Keep readable raw LaTeX on malformed expressions
          }
        }
      });
    }

    // 5. On-demand Mermaid diagram rendering (strict securityLevel + theme-aware + offline fallback)
    const mermaidNodes = Array.from(msgEl.querySelectorAll(".anno-ai-mermaid[data-mermaid-code]")).filter(
      (el) => el.dataset.mermaidRendered !== "1"
    );
    if (mermaidNodes.length > 0) {
      ensureAnnoMermaid().then(async (mermaid) => {
        if (renderSeq !== aiRenderSeq) return;
        if (!mermaid) {
          for (const card of mermaidNodes) {
            if (!card.isConnected) continue;
            const stage = card.querySelector(".anno-ai-mermaid-stage");
            const pre = card.querySelector("pre.anno-ai-code");
            const toggleBtn = card.querySelector("[data-mermaid-toggle]");
            if (stage) {
              stage.innerHTML = `<span class="anno-ai-mermaid-error">离线或图库加载超时，已显示 Mermaid 源码</span>`;
            }
            if (pre) pre.hidden = false;
            if (toggleBtn) {
              toggleBtn.classList.add("is-active");
              toggleBtn.textContent = "收起";
            }
          }
          return;
        }

        const isDark = document.documentElement?.dataset?.theme === "dark";
        try {
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            theme: isDark ? "dark" : "default",
            fontFamily: "inherit",
          });
        } catch {
          // ignore re-init quirks
        }

        for (const card of mermaidNodes) {
          if (!card.isConnected || renderSeq !== aiRenderSeq) continue;
          const code = card.dataset.mermaidCode || card.querySelector("pre code")?.textContent || "";
          const stage = card.querySelector(".anno-ai-mermaid-stage");
          const pre = card.querySelector("pre.anno-ai-code");
          const toggleBtn = card.querySelector("[data-mermaid-toggle]");
          if (!code.trim() || !stage) continue;

          const renderId = `aiaadc-mmd-${Date.now().toString(36)}-${++annoMermaidRenderSeq}`;
          const cleanupTemp = (id) => {
            try {
              document.getElementById(`d${id}`)?.remove();
              document.getElementById(id)?.remove();
            } catch {
              // ignore
            }
          };
          const tryRenderMermaid = async (src, id) => {
            const out = await mermaid.render(id, src);
            const svgMarkup = typeof out === "string" ? out : out?.svg || "";
            if (!svgMarkup) throw new Error("Empty Mermaid SVG");
            return svgMarkup;
          };
          try {
            let svgMarkup;
            try {
              svgMarkup = await tryRenderMermaid(code, renderId);
            } catch {
              cleanupTemp(renderId);
              // 自动修复大模型常见未加引号的括号节点，如 A[时域输入 x(t)] -> A["时域输入 x(t)"]
              const repaired = code.replace(
                /(\b[A-Za-z0-9_-]+)\[([^\]"\n]*[()][^\]"\n]*)\]/g,
                (_, nid, label) => `${nid}["${label.replace(/"/g, "'")}"]`
              );
              if (repaired === code) throw new Error("Mermaid render failed");
              const retryId = `${renderId}r`;
              try {
                svgMarkup = await tryRenderMermaid(repaired, retryId);
              } catch (retryErr) {
                cleanupTemp(retryId);
                throw retryErr;
              }
            }
            if (!card.isConnected || renderSeq !== aiRenderSeq) continue;
            stage.innerHTML = svgMarkup;
            card.dataset.mermaidRendered = "1";
          } catch {
            cleanupTemp(renderId);
            if (!card.isConnected) continue;
            stage.innerHTML = `<span class="anno-ai-mermaid-error">图表语法未能渲染，已自动回退源码</span>`;
            if (pre) pre.hidden = false;
            if (toggleBtn) {
              toggleBtn.classList.add("is-active");
              toggleBtn.textContent = "收起";
            }
          }
        }
      });
    }
  }

  const SIDE_PANEL_WIDTH_KEY = "aiaadc-side-panel-w";
  const DEFAULT_SIDE_PANEL_W = 380;
  const EXPANDED_SIDE_PANEL_W = 540;
  const MIN_SIDE_PANEL_W = 320;
  const MAX_SIDE_PANEL_W = 720;

  function getMaxSidePanelWidth() {
    const vw = typeof window !== "undefined" && window.innerWidth ? window.innerWidth : 1280;
    return Math.max(MIN_SIDE_PANEL_W, Math.min(MAX_SIDE_PANEL_W, Math.floor(vw * 0.6)));
  }

  function clampSidePanelWidth(rawW) {
    const n = Number(rawW);
    const base = Number.isFinite(n) && n > 0 ? n : DEFAULT_SIDE_PANEL_W;
    return Math.round(Math.max(MIN_SIDE_PANEL_W, Math.min(getMaxSidePanelWidth(), base)));
  }

  function loadSavedSidePanelWidth() {
    try {
      const raw = localStorage.getItem(SIDE_PANEL_WIDTH_KEY);
      if (raw !== null && raw !== "") {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= MIN_SIDE_PANEL_W) {
          return clampSidePanelWidth(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    return clampSidePanelWidth(DEFAULT_SIDE_PANEL_W);
  }

  let sidePanelWidth = loadSavedSidePanelWidth();

  function updateExpandButtonState() {
    const btn = $("#readerSideExpandBtn");
    if (!btn) return;
    const isWide = sidePanelWidth >= 460;
    btn.classList.toggle("is-active", isWide);
    btn.setAttribute("aria-pressed", String(isWide));
    btn.title = isWide ? `恢复标准宽度 (${DEFAULT_SIDE_PANEL_W}px)` : `加宽面板 (${EXPANDED_SIDE_PANEL_W}px)`;
    btn.setAttribute("aria-label", btn.title);
    btn.innerHTML = isWide
      ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h6m0 0-2.5-2.5M10 12l-2.5 2.5M20 12h-6m0 0 2.5-2.5M14 12l2.5 2.5" /></svg>`
      : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 12H4m0 0 2.5-2.5M4 12l2.5 2.5M14 12h6m0 0-2.5-2.5M20 12l-2.5 2.5" /></svg>`;
  }

  function applySidePanelWidth(nextW, { persist = false } = {}) {
    sidePanelWidth = clampSidePanelWidth(nextW);
    const px = `${sidePanelWidth}px`;
    const layout = $("#readerLayout");
    const panel = $("#readerSidePanel");
    layout?.style?.setProperty("--side-panel-w", px);
    panel?.style?.setProperty("--side-panel-w", px);
    if (persist) {
      try {
        localStorage.setItem(SIDE_PANEL_WIDTH_KEY, String(sidePanelWidth));
      } catch {
        // ignore storage errors
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("aiaadc:reader-stage-resized"));
      }
    }
    updateExpandButtonState();
    return sidePanelWidth;
  }

  function toggleSidePanelExpand() {
    const isCurrentlyWide = sidePanelWidth >= 460;
    const targetW = isCurrentlyWide ? DEFAULT_SIDE_PANEL_W : EXPANDED_SIDE_PANEL_W;
    if (!isCurrentlyWide && typeof window !== "undefined" && window.innerWidth < 1320) {
      const layout = $("#readerLayout");
      if (layout && !layout.classList.contains("is-rail-collapsed")) {
        layout.classList.add("is-rail-collapsed");
        $("#readerRailToggle")?.setAttribute("aria-expanded", "false");
      }
    }
    applySidePanelWidth(targetW, { persist: true });
  }

  function mountSidePanelChrome() {
    const panel = $("#readerSidePanel");
    if (!panel) return;

    // 1. Left-edge drag resizer bar
    let resizer = $("#readerSideResizer");
    if (!resizer) {
      resizer = document.createElement("div");
      resizer.className = "reader-side-resizer";
      resizer.id = "readerSideResizer";
      resizer.title = "左右拖动调整面板宽度";
      resizer.setAttribute("aria-label", "拖动调整面板宽度");
      panel.insertBefore(resizer, panel.firstChild);

      let dragState = null;
      const stopDrag = (e) => {
        if (!dragState) return;
        const pid = dragState.pointerId;
        dragState = null;
        document.body.classList.remove("is-resizing-panel");
        resizer.classList.remove("is-dragging");
        if (e && pid != null && resizer.hasPointerCapture?.(pid)) {
          try {
            resizer.releasePointerCapture(pid);
          } catch {
            // ignore
          }
        }
        applySidePanelWidth(sidePanelWidth, { persist: true });
      };

      resizer.addEventListener("pointerdown", (e) => {
        if (typeof window !== "undefined" && window.innerWidth < 960) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const rectW = panel.getBoundingClientRect?.().width || sidePanelWidth;
        dragState = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startW: rectW,
        };
        document.body.classList.add("is-resizing-panel");
        resizer.classList.add("is-dragging");
        resizer.setPointerCapture?.(e.pointerId);
      });

      resizer.addEventListener("pointermove", (e) => {
        if (!dragState) return;
        e.preventDefault();
        const dx = dragState.startX - e.clientX;
        applySidePanelWidth(dragState.startW + dx, { persist: false });
      });

      resizer.addEventListener("pointerup", stopDrag);
      resizer.addEventListener("pointercancel", stopDrag);
      resizer.addEventListener("lostpointercapture", stopDrag);
      resizer.addEventListener("dblclick", () => {
        applySidePanelWidth(DEFAULT_SIDE_PANEL_W, { persist: true });
      });
    }

    // 2. Compact AI tools cluster inside .reader-side-head (left of close ×)
    const head = panel.querySelector(".reader-side-head");
    const closeBtn = $("#readerSidePanelClose");
    if (head && !$("#annoAiHeadTools")) {
      const tools = document.createElement("div");
      tools.className = "anno-ai-head-tools";
      tools.id = "annoAiHeadTools";
      tools.hidden = panelTab !== "ai";
      tools.innerHTML = `
        <select class="anno-ai-profile-select" id="aiHeaderProfileSelect" aria-label="切换 AI 模型配置" title="一键切换已保存的 AI 槽位" hidden></select>
        <button type="button" class="anno-head-icon-btn" id="aiClearChatBtn" title="清空当前对话" aria-label="清空当前对话" hidden>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 6h18M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6M19 6l-1 13.5A2 2 0 0 1 16 21.5H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6M14 11v6" />
          </svg>
        </button>
        <button type="button" class="anno-head-icon-btn" id="readerSideExpandBtn" title="加宽面板 (540px)" aria-label="切换面板宽窄" aria-pressed="false"></button>
        <button type="button" class="anno-head-icon-btn" id="aiQuickSettingsBtn" title="AI 模型与接口设置" aria-label="前往 AI 设置">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
        </button>`;
      if (closeBtn && closeBtn.parentNode === head) {
        head.insertBefore(tools, closeBtn);
      } else {
        head.appendChild(tools);
      }

      tools.querySelector("#aiHeaderProfileSelect")?.addEventListener("change", (e) => {
        const nextId = e.target.value;
        const switched = auth?.setActivePersonalAiProfile?.(nextId);
        if (switched) {
          onToast?.(`已切换 AI 槽位：${switched.name}${switched.model ? ` (${switched.model})` : ""}`);
        }
        renderPanel();
      });

      tools.querySelector("#aiClearChatBtn")?.addEventListener("click", () => {
        stopAiGeneration({ silent: true });
        aiBusy = false;
        aiStreamingIndex = -1;
        aiHistory = [];
        renderPanel();
        onToast?.("已清空当前对话");
      });

      tools.querySelector("#readerSideExpandBtn")?.addEventListener("click", () => {
        toggleSidePanelExpand();
      });

      tools.querySelector("#aiQuickSettingsBtn")?.addEventListener("click", () => {
        openAiSettings();
      });
    }

    applySidePanelWidth(sidePanelWidth, { persist: false });
    syncSidePanelHeaderTools();
  }

  function syncSidePanelHeaderTools() {
    const tools = $("#annoAiHeadTools");
    if (!tools) return;
    const isAiTab = panelTab === "ai";
    tools.hidden = !isAiTab;

    const sel = $("#aiHeaderProfileSelect");
    if (sel) {
      const rt = auth?.getAiRuntime?.() || {};
      const profiles = auth?.getPersonalAiProfiles?.() || [];
      const activeProfile = auth?.getPersonalAiConfig?.() || {};
      const activeId = activeProfile.id || rt.activeProfileId || "";
      if (profiles.length > 0) {
        sel.hidden = false;
        sel.innerHTML = profiles
          .map((p) => {
            const label = p.name && p.model ? `${p.name} · ${p.model}` : p.model || p.name || "未命名";
            const vis = p.visionOk === true ? " ✓" : "";
            const isSel = p.id === activeId ? " selected" : "";
            return `<option value="${esc(p.id)}"${isSel}>${esc(label + vis)}</option>`;
          })
          .join("");
        if (activeId) sel.value = activeId;
      } else {
        sel.hidden = true;
        sel.innerHTML = "";
      }
    }

    const clearBtn = $("#aiClearChatBtn");
    if (clearBtn) {
      clearBtn.hidden = aiHistory.length === 0;
    }

    updateExpandButtonState();
  }

  function openAiSettings() {
    if (typeof onOpenSettings === "function") {
      onOpenSettings("ai");
    } else if (typeof window !== "undefined") {
      window.location.hash = "#settings?tab=ai";
    }
  }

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
    const wasOpen = panelOpen;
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
    applySidePanelWidth(sidePanelWidth, { persist: false });
    syncSidePanelHeaderTools();
    renderPanel();
    // Auto-refit PDF canvas only when drawer opens from closed state so tab switches or zoomed snips preserve zoom
    if (!wasOpen && isPdf && window.innerWidth >= 960) {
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
      syncSidePanelHeaderTools();
      const rt = auth?.getAiRuntime?.() || {};
      const readyLive = Boolean(rt.canUseLive);
      const isLoggedIn = Boolean(auth?.getState?.().session);
      const showCloudLoginHint = Boolean(!rt.hasPersonalKey && rt.cloudReady && !isLoggedIn);
      const renderSeq = ++aiRenderSeq;
      const msgCount = aiHistory.length;

      const STARTER_CHIPS = [
        { label: "讲解思路", prompt: "请先讲解这道题考查的核心知识点与解题突破口，思路讲清楚。" },
        { label: "详细步骤", prompt: "请给出这道题规范、有条理的分步解答与关键公式推导。" },
        { label: "检查错因", prompt: "我在图中勾画了自己的做法或疑问，请帮我检查哪里可能出错或漏了条件。" },
        { label: "举一反三", prompt: "请根据这道题出 1 道同难度的变式巩固题，并给出简要提示。" },
      ];

      let chatContentHtml = "";
      if (msgCount > 0) {
        const renderedMsgs = aiHistory.map((m, idx) => {
          if (m.role === "user") {
            return `<div class="anno-ai-msg is-user" data-ai-msg-idx="${idx}">${
              m.imageDataUrl ? `<img class="anno-ai-msg-img" src="${m.imageDataUrl}" alt="提问截图" />` : ""
            }<div class="anno-ai-msg-body anno-ai-msg-body--plain">${esc(m.content).replace(/\n/g, "<br />")}</div></div>`;
          }
          if (m.isConfigHint) {
            return `<div class="anno-ai-msg is-assistant" data-ai-msg-idx="${idx}"><div class="anno-ai-msg-body">${renderAiReplyHtml(
              m.content
            )}</div><div class="anno-ai-error-actions"><button type="button" class="btn-primary btn-xs" data-ai-open-settings="1">⚙ 前往设置 AI 模型</button></div></div>`;
          }
          if (m.isError) {
            return `<div class="anno-ai-msg is-assistant is-error" data-ai-msg-idx="${idx}"><div class="anno-ai-msg-body">${renderAiReplyHtml(
              m.content
            )}</div><div class="anno-ai-error-actions"><button type="button" class="btn-soft btn-xs" data-ai-open-settings="1">⚙ 去设置页检测</button>${
              m.errorCode === "CORS_BLOCKED" && !isLoggedIn
                ? `<button type="button" class="btn-primary btn-xs" data-ai-login-proxy="1">登录开启无痕代理</button>`
                : ""
            }</div></div>`;
          }
          const parsed = extractThinkAndBody(m.content, m.reasoning);
          if (m.streaming) {
            const hasBody = Boolean(parsed.body);
            const thinkHtml = parsed.reasoning
              ? `<details class="anno-ai-think"${hasBody ? "" : " open"}><summary>${
                  hasBody ? "查看推理过程" : "正在思考…"
                }</summary><div class="anno-ai-think-body">${renderAiReplyHtml(parsed.reasoning, {
                  streaming: true,
                })}</div></details>`
              : "";
            const bodyInner = hasBody
              ? `${renderAiReplyHtml(parsed.body, { streaming: true })}<span class="anno-ai-streaming-cursor" aria-hidden="true"></span>`
              : `<span class="anno-ai-streaming-cursor" aria-hidden="true"></span>`;
            return `<div class="anno-ai-msg is-assistant is-streaming" data-ai-msg-idx="${idx}">${thinkHtml}<div class="anno-ai-msg-body">${bodyInner}</div></div>`;
          }
          const thinkHtml = parsed.reasoning
            ? `<details class="anno-ai-think"><summary>查看推理过程</summary><div class="anno-ai-think-body">${renderAiReplyHtml(
                parsed.reasoning
              )}</div></details>`
            : "";
          const bodyHtml = renderAiReplyHtml(parsed.body || m.content);
          return `<div class="anno-ai-msg is-assistant" data-ai-msg-idx="${idx}">${thinkHtml}<div class="anno-ai-msg-body">${bodyHtml}</div><div class="anno-ai-msg-actions"><button type="button" class="anno-ai-msg-btn" data-ai-copy-msg="${idx}">复制</button><button type="button" class="anno-ai-msg-btn" data-ai-save-wb="${idx}">收入错题本</button></div></div>`;
        });
        chatContentHtml = renderedMsgs.join("");
      } else if (!readyLive) {
        chatContentHtml = `
          <div class="anno-ai-welcome">
            <p class="anno-ai-welcome-title">配置个人 AI 模型即可直接框选讲题</p>
            <button type="button" class="btn-primary btn-sm" data-ai-open-settings="1">⚙ 前往设置 AI 模型</button>
          </div>`;
      } else {
        chatContentHtml = `
          <div class="anno-ai-welcome">
            <p class="anno-ai-welcome-title">${
              showCloudLoginHint
                ? "登录学号即用学院云端 AI，或自备个人 Key 直用"
                : pendingSnip
                  ? `已附第 ${pendingSnip.page} 页截图，选一个提问方式或直接输入`
                  : isPdf
                    ? "点下方「框选题目」圈题，或直接开始提问"
                    : "直接输入你的问题，开启多轮讲解"
            }</p>
            ${
              showCloudLoginHint
                ? `<div class="anno-ai-welcome-actions">
                    <button type="button" class="btn-primary btn-xs" id="aiPanelLoginBtn">学号登录</button>
                    <button type="button" class="btn-soft btn-xs" data-ai-open-settings="1">⚙ 配置个人 Key</button>
                  </div>`
                : ""
            }
            <div class="anno-ai-starter-chips" aria-label="起始快捷提问">
              ${STARTER_CHIPS.map(
                (c) => `<button type="button" class="anno-ai-starter-chip" data-ai-chip="${esc(c.prompt)}">${esc(c.label)}</button>`
              ).join("")}
            </div>
          </div>`;
      }

      const compactModelLabel = rt.hasPersonalKey
        ? rt.model || rt.activeProfileName || "个人模型"
        : rt.cloudReady
          ? rt.model || "学院云端"
          : readyLive
            ? rt.model || "已连接"
            : "";
      const fullModelTooltip = rt.hasPersonalKey
        ? `${rt.activeProfileName ? `${rt.activeProfileName} · ` : ""}${rt.model || ""} (${rt.protocolLabel || "OpenAI 兼容"})`
        : rt.cloudReady
          ? `学院云端 · ${rt.model || "AI 助教"}`
          : compactModelLabel;

      aiBody.innerHTML = `
        <div class="anno-ai-chat" id="aiChatLog">${chatContentHtml}</div>

        <div class="anno-ai-composer">
          ${
            pendingSnip
              ? `<div class="anno-snip-chip">
                  <img class="anno-snip-chip-thumb" src="${pendingSnip.dataUrl}" alt="第 ${pendingSnip.page} 页截屏" width="28" height="28" />
                  <span class="anno-snip-chip-text">第 ${pendingSnip.page} 页截屏</span>
                  <button type="button" class="anno-snip-chip-btn" id="aiSaveSnipWbBtn" title="将此截图收入错题本">收错题</button>
                  <button type="button" class="anno-snip-chip-close" id="aiClearSnipBtn" title="移除截图" aria-label="移除截图">×</button>
                </div>`
              : ""
          }
          <textarea
            id="aiQuestionInput"
            class="anno-ai-textarea"
            rows="3"
            placeholder="问这题的任何问题…（Enter 发送，Shift+Enter 换行）"
          >${esc(aiDraftText)}</textarea>
          <div class="anno-ai-composer-foot">
            <div class="anno-composer-left">
              ${
                isPdf
                  ? `<button type="button" class="anno-composer-pill" id="aiStartSnipBtn" title="拖动框选试卷题目截图">✂ 框选题目</button>`
                  : ""
              }
              ${
                compactModelLabel
                  ? `<span class="anno-composer-model" title="${esc(fullModelTooltip)}">${esc(compactModelLabel)}</span>`
                  : ""
              }
            </div>
            <button type="button" class="anno-composer-send${aiBusy ? " is-stop" : ""}" id="aiAskBtn" title="${
              aiBusy ? "停止生成" : "发送提问 (Enter)"
            }">${aiBusy ? "停止" : "发送"}</button>
          </div>
        </div>`;

      bindAiMessageActions(aiBody);
      aiBody.querySelector("#aiPanelLoginBtn")?.addEventListener("click", () => onRequestLogin?.("student"));
      aiBody.querySelector("#aiStartSnipBtn")?.addEventListener("click", () => startSnipTool());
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

      const qInput = aiBody.querySelector("#aiQuestionInput");
      const syncTextareaHeight = () => {
        if (!qInput) return;
        qInput.style.height = "auto";
        const nextH = Math.min(160, Math.max(58, qInput.scrollHeight));
        qInput.style.height = `${nextH}px`;
        qInput.style.overflowY = qInput.scrollHeight > 160 ? "auto" : "hidden";
      };

      if (qInput) {
        if (aiDraftText) syncTextareaHeight();
        qInput.addEventListener("input", () => {
          aiDraftText = qInput.value;
          syncTextareaHeight();
        });
        qInput.addEventListener("keydown", (e) => {
          if (e.isComposing || e.keyCode === 229) return;
          if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            if (!aiBusy) sendAiQuestion(qInput.value || "");
          } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            if (!aiBusy) sendAiQuestion(qInput.value || "");
          }
        });
      }

      aiBody.querySelectorAll("[data-ai-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const prompt = btn.dataset.aiChip || "";
          if (!prompt || aiBusy) return;
          if (pendingSnip) {
            sendAiQuestion(prompt);
            return;
          }
          if (qInput) {
            qInput.value = prompt;
            aiDraftText = prompt;
            syncTextareaHeight();
            qInput.focus();
            qInput.setSelectionRange?.(prompt.length, prompt.length);
          }
        });
      });

      aiBody.querySelector("#aiAskBtn")?.addEventListener("click", () => {
        if (aiBusy) {
          stopAiGeneration();
        } else {
          sendAiQuestion(qInput?.value || "");
        }
      });

      // Enhance all finalized assistant messages (KaTeX, Mermaid, code copy, image lightbox)
      const chatLogEl = aiBody.querySelector("#aiChatLog");
      if (chatLogEl && msgCount > 0) {
        chatLogEl.querySelectorAll(".anno-ai-msg.is-assistant:not(.is-streaming)").forEach((msgEl) => {
          enhanceAiMessageDom(msgEl, { renderSeq });
        });
        chatLogEl.scrollTop = chatLogEl.scrollHeight;
      }
    }
  }

  function bindAiMessageActions(scopeEl) {
    if (!scopeEl) return;
    scopeEl.querySelectorAll("[data-ai-open-settings]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => openAiSettings());
    });
    scopeEl.querySelectorAll("[data-ai-login-proxy]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => onRequestLogin?.("student"));
    });
    scopeEl.querySelectorAll("[data-ai-copy-msg]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.aiCopyMsg);
        const msg = aiHistory[idx];
        if (!msg || msg.role !== "assistant") return;
        const cleanBody = extractThinkAndBody(msg.content, msg.reasoning).body || msg.content || "";
        if (!cleanBody) return;
        if (typeof onCopy === "function") {
          onCopy(cleanBody, "已复制 AI 回复");
        } else {
          navigator.clipboard
            ?.writeText?.(cleanBody)
            .then(() => onToast?.("已复制 AI 回复"))
            .catch(() => onToast?.("复制失败，请手动选中复制"));
        }
      });
    });
    scopeEl.querySelectorAll("[data-ai-save-wb]").forEach((btn) => {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        if (!data) return;
        const idx = Number(btn.dataset.aiSaveWb);
        const msg = aiHistory[idx];
        if (!msg || msg.role !== "assistant") return;
        let prevUser = null;
        let latestSnipImg = "";
        for (let i = idx - 1; i >= 0; i--) {
          if (aiHistory[i]?.role === "user") {
            if (!prevUser) prevUser = aiHistory[i];
            if (!latestSnipImg && aiHistory[i]?.imageDataUrl) {
              latestSnipImg = aiHistory[i].imageDataUrl;
            }
          }
        }
        const pg = msg.page || prevUser?.page || pendingSnip?.page || getCurrentPage?.() || 1;
        const snipDataUrl = latestSnipImg || pendingSnip?.dataUrl || "";
        const sourceType = inferSourceType(currentFile, isPdf);
        const cleanBody = extractThinkAndBody(msg.content, msg.reasoning).body || msg.content || "";
        onAddToWrongbook?.({
          title: isPdf ? `${data.docName} · 第 ${pg} 页错题` : `${data.docName} · 重点/错题`,
          snipDataUrl,
          docName: data.docName,
          docPath: data.docPath || currentFile?.path || "",
          repo: data.repo || currentFile?.repo || "",
          courseTitle: data.course || currentFile?.repoTitle || "",
          page: isPdf ? pg : 1,
          aiExplanation: cleanBody,
          thinking: prevUser?.content || "",
          sourceType,
        });
      });
    });
  }

  function setAskButtonMode(isStreaming) {
    const askBtn = $("#aiAskBtn");
    if (!askBtn) return;
    askBtn.classList.toggle("is-stop", Boolean(isStreaming));
    askBtn.textContent = isStreaming ? "停止" : "发送";
    askBtn.title = isStreaming ? "停止生成" : "发送提问 (Enter)";
  }

  function updateStreamingBubbleDom(streamIdx, msg) {
    const chatLog = $("#aiChatLog");
    const msgEl = chatLog?.querySelector(`.anno-ai-msg[data-ai-msg-idx="${streamIdx}"]`);
    if (!chatLog || !msgEl) return;

    const nearBottom = chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight < 72;
    const parsed = extractThinkAndBody(msg.content, msg.reasoning);
    const hasReasoning = Boolean(parsed.reasoning);
    const hasBody = Boolean(parsed.body);

    let thinkDetails = msgEl.querySelector("details.anno-ai-think");
    if (hasReasoning) {
      if (!thinkDetails) {
        thinkDetails = document.createElement("details");
        thinkDetails.className = "anno-ai-think";
        thinkDetails.open = !hasBody;
        thinkDetails.innerHTML = `<summary>${hasBody ? "查看推理过程" : "正在思考…"}</summary><div class="anno-ai-think-body"></div>`;
        msgEl.insertBefore(thinkDetails, msgEl.firstChild);
      } else {
        const sum = thinkDetails.querySelector("summary");
        if (sum) sum.textContent = hasBody ? "查看推理过程" : "正在思考…";
        if (hasBody && thinkDetails.dataset.autoCollapsed !== "1") {
          thinkDetails.open = false;
          thinkDetails.dataset.autoCollapsed = "1";
        }
      }
      const thinkBody = thinkDetails.querySelector(".anno-ai-think-body");
      if (thinkBody) {
        thinkBody.innerHTML = renderAiReplyHtml(parsed.reasoning, { streaming: true });
      }
    }

    const bodyEl = msgEl.querySelector(".anno-ai-msg-body");
    if (bodyEl) {
      bodyEl.innerHTML = hasBody
        ? `${renderAiReplyHtml(parsed.body, { streaming: true })}<span class="anno-ai-streaming-cursor" aria-hidden="true"></span>`
        : `<span class="anno-ai-streaming-cursor" aria-hidden="true"></span>`;
    }

    if (nearBottom) {
      chatLog.scrollTop = chatLog.scrollHeight;
    }
  }

  function finalizeStreamingBubbleDom(streamIdx, msg) {
    const chatLog = $("#aiChatLog");
    const msgEl = chatLog?.querySelector(`.anno-ai-msg[data-ai-msg-idx="${streamIdx}"]`);
    setAskButtonMode(false);
    syncSidePanelHeaderTools();

    if (!chatLog || !msgEl) {
      if (panelOpen && panelTab === "ai") renderPanel();
      return;
    }

    const nearBottom = chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight < 96;
    const isLoggedIn = Boolean(auth?.getState?.().session);

    msgEl.classList.remove("is-streaming");
    if (msg.isError) {
      msgEl.classList.add("is-error");
      msgEl.innerHTML = `<div class="anno-ai-msg-body">${renderAiReplyHtml(
        msg.content
      )}</div><div class="anno-ai-error-actions"><button type="button" class="btn-soft btn-xs" data-ai-open-settings="1">⚙ 去设置页检测</button>${
        msg.errorCode === "CORS_BLOCKED" && !isLoggedIn
          ? `<button type="button" class="btn-primary btn-xs" data-ai-login-proxy="1">登录开启无痕代理</button>`
          : ""
      }</div>`;
      bindAiMessageActions(msgEl);
    } else {
      const parsed = extractThinkAndBody(msg.content, msg.reasoning);
      const thinkHtml = parsed.reasoning
        ? `<details class="anno-ai-think"><summary>查看推理过程</summary><div class="anno-ai-think-body">${renderAiReplyHtml(
            parsed.reasoning
          )}</div></details>`
        : "";
      const bodyHtml = renderAiReplyHtml(parsed.body || msg.content);
      msgEl.innerHTML = `${thinkHtml}<div class="anno-ai-msg-body">${bodyHtml}</div><div class="anno-ai-msg-actions"><button type="button" class="anno-ai-msg-btn" data-ai-copy-msg="${streamIdx}">复制</button><button type="button" class="anno-ai-msg-btn" data-ai-save-wb="${streamIdx}">收入错题本</button></div>`;
      bindAiMessageActions(msgEl);
      enhanceAiMessageDom(msgEl, { renderSeq: aiRenderSeq });
    }

    if (nearBottom) {
      chatLog.scrollTop = chatLog.scrollHeight;
    }
  }

  async function sendAiQuestion(rawQ) {
    if (aiBusy) return;
    const q = String(rawQ || "").trim();
    const snip = pendingSnip;
    const rt = auth?.getAiRuntime?.() || {};

    if (!q && !snip && countItems(data) === 0) {
      onToast?.("请先框选题目、输入问题或添加一些批注标记");
      return;
    }

    const fullPrompt = buildAiPrompt(
      q || (snip ? `请详细讲解我框选的这道题（来自第 ${snip.page} 页），先讲知识点和思路，再给出分步推导与易错点。` : "")
    );

    if (!rt.canUseLive) {
      onCopy?.(fullPrompt, "尚未配置 AI 模型，已自动复制提问词；点击前往设置页一键配置");
      aiHistory.push({
        role: "assistant",
        content:
          "当前尚未配置在线 AI 模型，已为你复制提问词。前往 **个性化与 AI 设置** 配置任意主流接口后，即可直接多轮讲题！",
        isConfigHint: true,
      });
      renderPanel();
      return;
    }

    if (!rt.hasPersonalKey && rt.cloudReady && !auth?.getState?.().session) {
      onToast?.("请先登录学号使用学院云端 AI，或前往设置页填入个人 AI Key 免登录直用");
      onRequestLogin?.("student");
      return;
    }

    if (auth?.chatWithAi) {
      const msgPage = snip?.page || getCurrentPage?.() || 1;
      const priorHistory = aiHistory
        .filter((m) => (m.role === "user" || m.role === "assistant") && !m.isError && !m.isConfigHint && !m.streaming)
        .slice(-8)
        .map((m) => ({
          ...m,
          imageDataUrl: m.aiImageDataUrl || m.imageDataUrl || "",
        }));
      const isFollowUp = priorHistory.length > 0;
      const apiPrompt = isFollowUp
        ? q ||
          (snip
            ? `这是我新框选的第 ${snip.page} 页题目截图，请结合之前的上下文继续详细讲解。`
            : "请结合上面的上下文继续详细讲解。")
        : fullPrompt;
      const displayUserText =
        q ||
        (snip
          ? `讲解第 ${snip.page} 页框选的这道题`
          : "请结合我的全部标记与疑问笔记，给我做一次复盘讲解。");

      const userMsg = {
        role: "user",
        content: displayUserText,
        promptText: apiPrompt,
        imageDataUrl: snip?.dataUrl || "",
        aiImageDataUrl: "",
        page: msgPage,
      };
      const streamMsg = {
        role: "assistant",
        content: "",
        reasoning: "",
        page: msgPage,
        streaming: true,
      };

      const historySessionRef = aiHistory;
      aiHistory.push(userMsg);
      aiHistory.push(streamMsg);
      const streamIdx = aiHistory.length - 1;
      aiStreamingIndex = streamIdx;
      pendingSnip = null;
      aiDraftText = "";
      aiBusy = true;

      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      aiAbortController = ctrl;
      renderPanel();

      // Throttled in-place streaming DOM update (~80ms) — zero full-panel rerender flicker
      let throttleTimer = null;
      let lastPaintAt = 0;
      const scheduleStreamPaint = () => {
        if (historySessionRef !== aiHistory || aiStreamingIndex !== streamIdx) return;
        const now = Date.now();
        const elapsed = now - lastPaintAt;
        if (elapsed >= 80) {
          if (throttleTimer != null) {
            clearTimeout(throttleTimer);
            throttleTimer = null;
          }
          lastPaintAt = now;
          updateStreamingBubbleDom(streamIdx, streamMsg);
        } else if (throttleTimer == null) {
          throttleTimer = setTimeout(() => {
            throttleTimer = null;
            if (historySessionRef !== aiHistory || aiStreamingIndex !== streamIdx) return;
            lastPaintAt = Date.now();
            updateStreamingBubbleDom(streamIdx, streamMsg);
          }, 80 - elapsed);
        }
      };

      const clearThrottle = () => {
        if (throttleTimer != null) {
          clearTimeout(throttleTimer);
          throttleTimer = null;
        }
      };

      try {
        // Compress exam screenshot 10x (~1.5MB PNG -> ~70-130KB JPEG) ONLY for AI upload;
        // original crisp PNG stays preserved on userMsg.imageDataUrl for Wrongbook archival!
        let aiImageDataUrl = "";
        if (snip?.dataUrl) {
          aiImageDataUrl = await compressSnipForAi(snip.dataUrl, { maxSide: 1280, quality: 0.88 });
          userMsg.aiImageDataUrl = aiImageDataUrl;
        }

        if (ctrl?.signal?.aborted) {
          streamMsg.streaming = false;
          streamMsg.content = streamMsg.content || "（已停止生成）";
          streamMsg.aborted = true;
          return;
        }

        const res = await auth.chatWithAi({
          prompt: apiPrompt,
          history: priorHistory,
          imageDataUrl: aiImageDataUrl,
          docName: data?.docName || "",
          page: msgPage,
          stream: true,
          signal: ctrl?.signal,
          onReasoningDelta: (_, fullReasoning) => {
            if (historySessionRef !== aiHistory) return;
            streamMsg.reasoning = fullReasoning;
            scheduleStreamPaint();
          },
          onDelta: (_, fullText) => {
            if (historySessionRef !== aiHistory) return;
            streamMsg.content = fullText;
            scheduleStreamPaint();
          },
        });

        clearThrottle();
        if (historySessionRef !== aiHistory) return;

        const isAborted = Boolean(typeof res === "object" && res?.aborted);
        const replyText =
          typeof res === "string"
            ? res
            : String(res?.reply || streamMsg.content || (isAborted ? "（已停止生成）" : "（未收到有效回复）"));
        const reasoningText =
          typeof res === "object" && res ? String(res.reasoning || streamMsg.reasoning || "") : streamMsg.reasoning || "";

        streamMsg.streaming = false;
        streamMsg.content = replyText;
        streamMsg.reasoning = reasoningText;
        streamMsg.aborted = isAborted;
      } catch (err) {
        clearThrottle();
        if (historySessionRef !== aiHistory) return;

        if (err.code === "LOGIN_REQUIRED") {
          aiHistory.splice(streamIdx - 1, 2);
          pendingSnip = snip;
          onToast?.(err.message);
          onRequestLogin?.("student");
          aiBusy = false;
          aiAbortController = null;
          aiStreamingIndex = -1;
          renderPanel();
          return;
        } else if (err.code === "NO_LIVE_AI") {
          aiHistory.splice(streamIdx - 1, 2);
          pendingSnip = snip;
          onCopy?.(fullPrompt, "尚未配置在线 AI，已自动复制提问词；可前往设置页一键配置");
          aiHistory.push({
            role: "assistant",
            content: "尚未配置在线 AI 模型，前往设置页配置个人 AI Key 并测通后即可直接对话。",
            isConfigHint: true,
          });
          aiBusy = false;
          aiAbortController = null;
          aiStreamingIndex = -1;
          renderPanel();
          return;
        } else if (streamMsg.content && streamMsg.content.trim()) {
          // Preserve partial streamed answer if network drops mid-stream
          streamMsg.streaming = false;
          streamMsg.content = `${streamMsg.content.trim()}\n\n> 输出中断：${err.message}`;
        } else {
          streamMsg.streaming = false;
          streamMsg.content = `调用失败：${err.message}`;
          streamMsg.isError = true;
          streamMsg.errorCode = err.code || "";
        }
      } finally {
        clearThrottle();
        if (aiAbortController === ctrl) aiAbortController = null;
        if (historySessionRef === aiHistory) {
          aiBusy = false;
          aiStreamingIndex = -1;
          if (aiHistory[streamIdx] === streamMsg) {
            finalizeStreamingBubbleDom(streamIdx, streamMsg);
          } else {
            setAskButtonMode(false);
            if (panelOpen && panelTab === "ai") renderPanel();
          }
        }
      }
      return;
    }
    onCopy?.(fullPrompt, "已复制 AI 复盘提问词！");
  }

  function startSnipTool() {
    snipIntent = "ai";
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
      if (window.innerWidth >= 960 && sidePanelWidth > getMaxSidePanelWidth()) {
        applySidePanelWidth(sidePanelWidth, { persist: false });
      }
    });

    mountSidePanelChrome();

    window.addEventListener("beforeunload", (e) => {
      if (document.body.classList.contains("is-reader-active") && isDirty()) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  bindStaticControls();

  function setDocument(file, pdfMode = false) {
    stopAiGeneration({ silent: true });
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
    aiBusy = false;
    aiStreamingIndex = -1;
    aiDraftText = "";
    pendingSnip = null;
    if (!isPdf && ribbonOpen) toggleRibbon(false);
    setTool("cursor");
    setColor(activeColor);
    updateBadges();
    syncSidePanelHeaderTools();
    if (panelOpen) renderPanel();
  }

  function refreshScope() {
    const nextScope = auth?.getActiveScopeId?.() || "";
    if (nextScope === activeScope) {
      if (panelOpen && panelTab === "ai" && !aiBusy) renderPanel();
      return;
    }
    stopAiGeneration({ silent: true });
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
    stopAiGeneration,
    getActiveTool: () => activeTool,
    rerenderAi: () => {
      if (panelOpen && panelTab === "ai" && !aiBusy) renderPanel();
    },
  };
}

export const createAnnotationEngine = createAnnotationManager;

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
const KATEX_CDN_BASE = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/";
const KATEX_CSS_URL = `${KATEX_CDN_BASE}katex.min.css`;
const KATEX_JS_URL = `${KATEX_CDN_BASE}katex.min.js`;
const KATEX_AUTORENDER_URL = `${KATEX_CDN_BASE}contrib/auto-render.min.js`;
const KATEX_LOAD_TIMEOUT_MS = 5000;

// Known GitHub repos exceeding jsDelivr's 50 MB package limit (prefer raw.githubusercontent.com first)
const JSDELIVR_OVERSIZE_REPOS = new Set([
  "office-previews",
  "Resources-for-freshman-in-AIA",
  "Resources-for-sophomore-in-AIA",
  "Note-Sharing",
  "Discrete-Mathematics",
]);
const FETCH_RETRY_DELAYS_MS = [350, 900, 1800];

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
  padding: 6px;
}
#readerCanvasHost.reader-canvas-host {
  align-items: flex-start;
}
#readerCanvasHost.reader-canvas-host > * {
  margin-inline: auto;
}
#readerCanvasHost .pdf-pages-stack,
#readerTwinPane .twin-pages-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  min-width: 100%;
  width: max-content;
  margin-inline: auto;
}
#readerCanvasHost .pdf-page-sheet,
#readerTwinPane .twin-page-sheet {
  margin: 0 auto;
  margin-inline: auto;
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
.reader-image-stage img {
  flex: none;
  max-width: none;
}
.reader-prose img {
  max-width: 100%;
  height: auto;
  border-radius: 6px;
  display: block;
  margin: 10px 0;
}
.reader-prose h1,
.reader-prose h2,
.reader-prose h3,
.reader-prose h4,
.reader-prose h5,
.reader-prose h6 {
  scroll-margin-top: 16px;
}
.reader-prose .katex-display {
  overflow-x: auto;
  overflow-y: hidden;
  padding: 4px 0;
}
.reader-md-local-img-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  margin: 6px 0;
  border-radius: 8px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--ink-soft, #5b5570);
  background: var(--bg-subtle, rgba(124, 58, 237, 0.06));
  border: 1px dashed var(--line-strong, rgba(120, 110, 150, 0.32));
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
:where(.reader-code-actions) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
:where(#readerCodeWrapBtn.is-active) {
  background: var(--purple, #5A2D9C);
  border-color: var(--purple, #5A2D9C);
  color: var(--on-purple, #FFFFFF);
}
table.reader-code-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: auto;
  margin: 0;
}
table.reader-code-table.is-wrap {
  table-layout: fixed;
}
table.reader-code-table td.code-line-num {
  display: table-cell;
  width: 54px;
  min-width: 44px;
  padding: 0 12px 0 10px;
  text-align: right;
  vertical-align: top;
  color: var(--faint, #8A81A3);
  user-select: none;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  border-right: 1px solid var(--line, rgba(120, 110, 150, 0.18));
}
table.reader-code-table td.code-line {
  display: table-cell;
  padding: 0 16px 0 14px;
  vertical-align: top;
  white-space: pre;
  color: var(--ink, inherit);
}
table.reader-code-table.is-wrap td.code-line {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}
table.reader-code-table tbody tr:hover td {
  background: var(--purple-soft, rgba(124, 58, 237, 0.08));
}
:where(.code-kw) { color: #6D28D9; font-weight: 600; }
:where(.code-str) { color: #047857; }
:where(.code-cmt) { color: #6B7280; font-style: italic; }
:where(.code-num) { color: #B45309; }
:where(.code-prep) { color: #9D174D; font-weight: 600; }
:where(.code-fn) { color: #1D4ED8; }
:where(.code-math) { color: #7C2D12; background: rgba(188, 147, 67, 0.12); border-radius: 3px; padding: 0 2px; }
:where(html[data-theme="dark"] .code-kw) { color: #C4B5FD; }
:where(html[data-theme="dark"] .code-str) { color: #6EE7B7; }
:where(html[data-theme="dark"] .code-cmt) { color: #9CA3AF; }
:where(html[data-theme="dark"] .code-num) { color: #FCD34D; }
:where(html[data-theme="dark"] .code-prep) { color: #F9A8D4; }
:where(html[data-theme="dark"] .code-fn) { color: #93C5FD; }
:where(html[data-theme="dark"] .code-math) { color: #FDE68A; background: rgba(236, 208, 152, 0.14); }
`;
  document.head.appendChild(style);
}

function getFileMemoryKey(file) {
  if (!file) return "";
  if (file.repo || file.path) return `${file.repo || ""}::${file.path || ""}`;
  if (file.rawUrl) return `url::${file.rawUrl}`;
  return `local::${file.name || "untitled"}::${file.size || 0}`;
}

function normalizePreviewUrls(info, file = null) {
  if (!info || typeof info !== "object") return [];
  let urls = [];
  if (Array.isArray(info.pdfUrls)) {
    urls = info.pdfUrls.map((u) => String(u || "").trim()).filter(Boolean);
  } else if (typeof info.pdfUrl === "string" && info.pdfUrl.trim()) {
    urls = [info.pdfUrl.trim()];
  }
  return prioritizeCandidateUrls(urls, file);
}

function setBtnLabel(btn, text) {
  if (!btn) return;
  const span = btn.querySelector("span");
  if (span) span.textContent = text;
  else btn.textContent = text;
}

const scriptPromises = new Map();
let katexLoadPromise = null;

function withTimeout(promise, ms, label = "Operation") {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = window.setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer != null) window.clearTimeout(timer);
  });
}

function loadScriptOnce(src, timeoutMs = 0) {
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
  const tracked = timeoutMs > 0
    ? withTimeout(p, timeoutMs, `Script ${src}`).catch((err) => {
        scriptPromises.delete(src);
        throw err;
      })
    : p;
  scriptPromises.set(src, tracked);
  return tracked;
}

function ensureStylesheetOnce(href) {
  if (typeof document === "undefined" || !document.head) return;
  if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.crossOrigin = "anonymous";
  document.head.appendChild(link);
}

async function ensureKatex() {
  ensureStylesheetOnce(KATEX_CSS_URL);
  if (window.katex && typeof window.renderMathInElement === "function") {
    return window.renderMathInElement;
  }
  if (katexLoadPromise) return katexLoadPromise;
  katexLoadPromise = withTimeout(
    (async () => {
      await loadScriptOnce(KATEX_JS_URL, KATEX_LOAD_TIMEOUT_MS);
      await loadScriptOnce(KATEX_AUTORENDER_URL, KATEX_LOAD_TIMEOUT_MS);
      if (typeof window.renderMathInElement !== "function") {
        throw new Error("KaTeX auto-render failed to initialize");
      }
      return window.renderMathInElement;
    })(),
    KATEX_LOAD_TIMEOUT_MS,
    "KaTeX load"
  ).catch((err) => {
    katexLoadPromise = null;
    throw err;
  });
  return katexLoadPromise;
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

/* ---------- Lightweight Zero-Dependency Code & TeX Syntax Highlighter ---------- */
const CODE_KW_C = new Set([
  "auto", "break", "case", "char", "const", "continue", "default", "do", "double", "else",
  "enum", "extern", "float", "for", "goto", "if", "inline", "int", "long", "register",
  "restrict", "return", "short", "signed", "sizeof", "static", "struct", "switch", "typedef",
  "union", "unsigned", "void", "volatile", "while", "_Bool", "_Complex", "bool", "catch",
  "class", "constexpr", "const_cast", "delete", "dynamic_cast", "explicit", "export", "false",
  "friend", "mutable", "namespace", "new", "noexcept", "nullptr", "operator", "private",
  "protected", "public", "reinterpret_cast", "static_assert", "static_cast", "template",
  "this", "throw", "true", "try", "typeid", "typename", "using", "virtual", "wchar_t",
  "override", "final", "NULL", "size_t", "int8_t", "int16_t", "int32_t", "int64_t",
  "uint8_t", "uint16_t", "uint32_t", "uint64_t", "std", "string", "vector", "map", "set", "pair",
]);

const CODE_KW_PY = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break", "class",
  "continue", "def", "del", "elif", "else", "except", "finally", "for", "from", "global",
  "if", "import", "in", "is", "lambda", "nonlocal", "not", "or", "pass", "raise", "return",
  "try", "while", "with", "yield", "match", "case", "self", "cls", "int", "float", "str",
  "bool", "list", "dict", "set", "tuple",
]);

const CODE_KW_JS = new Set([
  "abstract", "as", "async", "await", "boolean", "break", "case", "catch", "class", "const",
  "continue", "debugger", "declare", "default", "delete", "do", "else", "enum", "export",
  "extends", "false", "finally", "for", "from", "function", "get", "if", "implements",
  "import", "in", "instanceof", "interface", "keyof", "let", "module", "namespace", "never",
  "new", "null", "number", "of", "package", "private", "protected", "public", "readonly",
  "return", "set", "static", "string", "super", "switch", "symbol", "this", "throw", "true",
  "try", "type", "typeof", "undefined", "unknown", "var", "void", "while", "with", "yield",
]);

const CODE_KW_JAVA = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const",
  "continue", "default", "do", "double", "else", "enum", "extends", "false", "final",
  "finally", "float", "for", "goto", "if", "implements", "import", "instanceof", "int",
  "interface", "long", "native", "new", "null", "package", "private", "protected", "public",
  "record", "return", "sealed", "short", "static", "strictfp", "super", "switch",
  "synchronized", "this", "throw", "throws", "transient", "true", "try", "var", "void",
  "volatile", "while", "yield", "String", "System", "Object",
]);

const CODE_KW_SQL = new Set([
  "SELECT", "FROM", "WHERE", "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE",
  "ALTER", "DROP", "TABLE", "VIEW", "INDEX", "DATABASE", "SCHEMA", "TRIGGER", "PROCEDURE",
  "FUNCTION", "JOIN", "INNER", "LEFT", "RIGHT", "FULL", "OUTER", "CROSS", "ON", "AS", "AND",
  "OR", "NOT", "IN", "IS", "NULL", "LIKE", "BETWEEN", "EXISTS", "DISTINCT", "ALL", "ANY",
  "UNION", "INTERSECT", "EXCEPT", "ORDER", "BY", "GROUP", "HAVING", "LIMIT", "OFFSET", "ASC",
  "DESC", "CASE", "WHEN", "THEN", "ELSE", "END", "PRIMARY", "FOREIGN", "KEY", "REFERENCES",
  "UNIQUE", "CHECK", "DEFAULT", "CONSTRAINT", "AUTO_INCREMENT", "INT", "INTEGER", "BIGINT",
  "SMALLINT", "FLOAT", "DOUBLE", "DECIMAL", "NUMERIC", "VARCHAR", "CHAR", "TEXT", "DATE",
  "DATETIME", "TIMESTAMP", "BOOLEAN", "TRUE", "FALSE", "BEGIN", "COMMIT", "ROLLBACK",
  "TRANSACTION", "GRANT", "REVOKE", "WITH", "RECURSIVE", "OVER", "PARTITION", "EXPLAIN",
]);

const CODE_KW_MATLAB = new Set([
  "break", "case", "catch", "classdef", "continue", "else", "elseif", "end", "for",
  "function", "global", "if", "otherwise", "parfor", "persistent", "return", "spmd",
  "switch", "try", "while", "true", "false", "pi", "inf", "Inf", "NaN", "eps", "ans",
  "clear", "clc", "close", "figure", "hold", "grid",
]);

const CODE_KW_VERILOG = new Set([
  "module", "endmodule", "input", "output", "inout", "wire", "reg", "logic", "bit", "byte",
  "int", "integer", "real", "parameter", "localparam", "assign", "always", "always_ff",
  "always_comb", "always_latch", "initial", "begin", "end", "if", "else", "case", "casex",
  "casez", "endcase", "default", "for", "while", "repeat", "forever", "posedge", "negedge",
  "or", "and", "not", "nand", "nor", "xor", "xnor", "generate", "endgenerate", "genvar",
  "function", "endfunction", "task", "endtask", "typedef", "enum", "struct", "union",
  "package", "endpackage", "import", "interface", "endinterface", "modport", "clocking",
  "endclocking", "return", "break", "continue",
]);

const CODE_KW_SH = new Set([
  "if", "then", "else", "elif", "fi", "case", "esac", "for", "select", "while", "until",
  "do", "done", "in", "function", "time", "return", "exit", "break", "continue", "local",
  "export", "readonly", "declare", "typeset", "unset", "shift", "source", "set", "trap",
  "eval", "exec", "true", "false",
]);

const CODE_KW_EXTRA = {
  rs: new Set([
    "as", "async", "await", "break", "const", "continue", "crate", "dyn", "else", "enum",
    "extern", "false", "fn", "for", "if", "impl", "in", "let", "loop", "match", "mod",
    "move", "mut", "pub", "ref", "return", "self", "Self", "static", "struct", "super",
    "trait", "true", "type", "unsafe", "use", "where", "while", "i32", "i64", "u32", "u64",
    "usize", "f64", "bool", "str", "String", "Vec", "Option", "Result",
  ]),
  go: new Set([
    "break", "case", "chan", "const", "continue", "default", "defer", "else", "fallthrough",
    "for", "func", "go", "goto", "if", "import", "interface", "map", "package", "range",
    "return", "select", "struct", "switch", "type", "var", "true", "false", "nil", "int",
    "string", "bool", "error", "byte", "float64",
  ]),
  rb: new Set([
    "alias", "and", "begin", "break", "case", "class", "def", "defined?", "do", "else",
    "elsif", "end", "ensure", "false", "for", "if", "in", "module", "next", "nil", "not",
    "or", "redo", "rescue", "retry", "return", "self", "super", "then", "true", "undef",
    "unless", "until", "when", "while", "yield", "require",
  ]),
  php: new Set([
    "abstract", "and", "array", "as", "break", "case", "catch", "class", "clone", "const",
    "continue", "declare", "default", "do", "echo", "else", "elseif", "empty", "enddeclare",
    "endfor", "endforeach", "endif", "endswitch", "endwhile", "extends", "false", "final",
    "finally", "fn", "for", "foreach", "function", "global", "if", "implements", "include",
    "instanceof", "interface", "isset", "match", "namespace", "new", "null", "or", "private",
    "protected", "public", "require", "return", "static", "switch", "throw", "trait", "true",
    "try", "use", "var", "while", "yield",
  ]),
};

const TEX_KW_CMDS = new Set([
  "documentclass", "usepackage", "begin", "end", "newcommand", "renewcommand",
  "providecommand", "newenvironment", "renewenvironment", "DeclareMathOperator",
  "def", "edef", "gdef", "xdef", "let", "input", "include", "includeonly",
  "bibliography", "bibliographystyle", "if", "ifx", "ifnum", "ifdim", "iftrue",
  "iffalse", "else", "fi", "makeatletter", "makeatother", "setlength", "addtolength",
  "setcounter", "stepcounter", "newtheorem", "pagestyle", "thispagestyle",
  "geometry", "hypersetup",
]);

function normalizeCodeLang(ext) {
  const e = String(ext || "").toLowerCase().replace(/^\./, "");
  if (e === "c" || e === "cpp" || e === "cc" || e === "cxx" || e === "h" || e === "hpp" || e === "hh") return "c";
  if (e === "py" || e === "pyw") return "py";
  if (e === "js" || e === "mjs" || e === "cjs" || e === "ts" || e === "mts" || e === "jsx" || e === "tsx") return "js";
  if (e === "java") return "java";
  if (e === "sql") return "sql";
  if (e === "json") return "json";
  if (e === "css" || e === "scss" || e === "less") return "css";
  if (e === "html" || e === "htm" || e === "xml" || e === "svg") return "html";
  if (e === "tex" || e === "latex" || e === "sty" || e === "cls") return "tex";
  if (e === "m") return "matlab";
  if (e === "v" || e === "sv" || e === "vh" || e === "svh") return "verilog";
  if (e === "sh" || e === "bash" || e === "zsh") return "sh";
  if (e === "rs" || e === "go" || e === "rb" || e === "php") return e;
  if (e === "yml" || e === "yaml" || e === "toml" || e === "ini" || e === "cfg") return "config";
  return "plain";
}

function wrapCodeTok(cls, raw) {
  return `<span class="${cls}">${escHtml(raw)}</span>`;
}

function scanQuotedString(src, startIdx, quoteChar, { allowBackslash = true, doubleEscape = false } = {}) {
  const n = src.length;
  let i = startIdx + 1;
  while (i < n) {
    const ch = src[i];
    if (allowBackslash && ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === quoteChar) {
      if (doubleEscape && src[i + 1] === quoteChar) {
        i += 2;
        continue;
      }
      return i + 1;
    }
    i++;
  }
  return n;
}

function highlightTexMathInner(inner) {
  const n = inner.length;
  let out = "";
  let i = 0;
  while (i < n) {
    const ch = inner[i];
    if (ch === "%") {
      out += wrapCodeTok("code-cmt", inner.slice(i));
      break;
    }
    if (ch === "\\") {
      const mCmd = inner.slice(i).match(/^\\[a-zA-Z@]+/);
      if (mCmd) {
        out += wrapCodeTok("code-prep", mCmd[0]);
        i += mCmd[0].length;
        continue;
      }
      if (i + 1 < n) {
        out += wrapCodeTok("code-prep", inner.slice(i, i + 2));
        i += 2;
        continue;
      }
    }
    if (ch >= "0" && ch <= "9" && (i === 0 || !/[A-Za-z_\\]/.test(inner[i - 1]))) {
      const mNum = inner.slice(i).match(/^\d+(?:\.\d+)?/);
      if (mNum) {
        out += wrapCodeTok("code-num", mNum[0]);
        i += mNum[0].length;
        continue;
      }
    }
    out += escHtml(ch);
    i++;
  }
  return out;
}

function findUnescapedTexToken(src, fromIdx, token, stopAtComment = true) {
  const n = src.length;
  let i = fromIdx;
  while (i < n) {
    if (src[i] === "\\") {
      if (token.startsWith("\\") && src.startsWith(token, i)) return i;
      i += 2;
      continue;
    }
    if (stopAtComment && src[i] === "%") return -1;
    if (src.startsWith(token, i)) return i;
    i++;
  }
  return -1;
}

function highlightTexLine(src, state) {
  const n = src.length;
  let out = "";
  let i = 0;

  if (state?.texDisplayMath) {
    const endToken = state.texDisplayMath === "\\[" ? "\\]" : "$$";
    const closeIdx = findUnescapedTexToken(src, 0, endToken, false);
    if (closeIdx !== -1) {
      const endPos = closeIdx + endToken.length;
      out += `<span class="code-math">${highlightTexMathInner(src.slice(0, endPos))}</span>`;
      state.texDisplayMath = false;
      i = endPos;
    } else {
      return `<span class="code-math">${highlightTexMathInner(src)}</span>`;
    }
  }

  while (i < n) {
    const ch = src[i];
    // Comment % (unescaped)
    if (ch === "%") {
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    // Display math $$...$$
    if (ch === "$" && src[i + 1] === "$") {
      const closeIdx = findUnescapedTexToken(src, i + 2, "$$", false);
      if (closeIdx !== -1) {
        out += `<span class="code-math">${highlightTexMathInner(src.slice(i, closeIdx + 2))}</span>`;
        i = closeIdx + 2;
        continue;
      }
      if (state) {
        state.texDisplayMath = "$$";
        out += `<span class="code-math">${highlightTexMathInner(src.slice(i))}</span>`;
        break;
      }
      out += wrapCodeTok("code-math", "$$");
      i += 2;
      continue;
    }
    // Inline math $...$
    if (ch === "$") {
      const closeIdx = findUnescapedTexToken(src, i + 1, "$", true);
      if (closeIdx !== -1) {
        out += `<span class="code-math">${highlightTexMathInner(src.slice(i, closeIdx + 1))}</span>`;
        i = closeIdx + 1;
        continue;
      }
      out += escHtml(ch);
      i++;
      continue;
    }
    // Backslash commands & \(...\) / \[...\] math
    if (ch === "\\") {
      if (src[i + 1] === "(") {
        const closeIdx = findUnescapedTexToken(src, i + 2, "\\)", true);
        if (closeIdx !== -1) {
          out += `<span class="code-math">${highlightTexMathInner(src.slice(i, closeIdx + 2))}</span>`;
          i = closeIdx + 2;
          continue;
        }
      }
      if (src[i + 1] === "[") {
        const closeIdx = findUnescapedTexToken(src, i + 2, "\\]", false);
        if (closeIdx !== -1) {
          out += `<span class="code-math">${highlightTexMathInner(src.slice(i, closeIdx + 2))}</span>`;
          i = closeIdx + 2;
          continue;
        }
        if (state) {
          state.texDisplayMath = "\\[";
          out += `<span class="code-math">${highlightTexMathInner(src.slice(i))}</span>`;
          break;
        }
      }
      const mCmd = src.slice(i).match(/^\\([a-zA-Z@]+)(\*?)/);
      if (mCmd) {
        const fullCmd = mCmd[0];
        const baseName = mCmd[1];
        const isKw = TEX_KW_CMDS.has(baseName);
        out += wrapCodeTok(isKw ? "code-kw" : "code-prep", fullCmd);
        i += fullCmd.length;
        if ((baseName === "begin" || baseName === "end") && src[i] === "{") {
          const closeBrace = src.indexOf("}", i + 1);
          if (closeBrace !== -1) {
            out += escHtml("{") + wrapCodeTok("code-fn", src.slice(i + 1, closeBrace)) + escHtml("}");
            i = closeBrace + 1;
          }
        }
        continue;
      }
      if (i + 1 < n) {
        out += wrapCodeTok("code-prep", src.slice(i, i + 2));
        i += 2;
        continue;
      }
    }
    // Standalone numbers
    if (ch >= "0" && ch <= "9" && (i === 0 || !/[A-Za-z_]/.test(src[i - 1]))) {
      const mNum = src.slice(i).match(/^\d+(?:\.\d+)?/);
      if (mNum) {
        out += wrapCodeTok("code-num", mNum[0]);
        i += mNum[0].length;
        continue;
      }
    }
    out += escHtml(ch);
    i++;
  }
  return out;
}

function highlightHtmlLine(src, state) {
  const n = src.length;
  let out = "";
  let i = 0;

  if (state?.blockComment === "<!--") {
    const closeIdx = src.indexOf("-->");
    if (closeIdx !== -1) {
      out += wrapCodeTok("code-cmt", src.slice(0, closeIdx + 3));
      state.blockComment = null;
      i = closeIdx + 3;
    } else {
      return wrapCodeTok("code-cmt", src);
    }
  }

  while (i < n) {
    if (src.startsWith("<!--", i)) {
      const closeIdx = src.indexOf("-->", i + 4);
      if (closeIdx !== -1) {
        out += wrapCodeTok("code-cmt", src.slice(i, closeIdx + 3));
        i = closeIdx + 3;
        continue;
      }
      if (state) state.blockComment = "<!--";
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    if (src[i] === "<") {
      if (src.slice(i).match(/^<!DOCTYPE\b[^>]*>?/i)) {
        const mDoc = src.slice(i).match(/^<!DOCTYPE\b[^>]*>?/i);
        out += wrapCodeTok("code-prep", mDoc[0]);
        i += mDoc[0].length;
        continue;
      }
      const mTagOpen = src.slice(i).match(/^(<\/?)([A-Za-z][\w:-]*)/);
      if (mTagOpen) {
        out += escHtml(mTagOpen[1]) + wrapCodeTok("code-kw", mTagOpen[2]);
        i += mTagOpen[0].length;
        while (i < n) {
          if (src.startsWith("/>", i)) {
            out += escHtml("/>");
            i += 2;
            break;
          }
          if (src[i] === ">") {
            out += escHtml(">");
            i += 1;
            break;
          }
          if (src[i] === '"' || src[i] === "'") {
            const endIdx = scanQuotedString(src, i, src[i], { allowBackslash: false });
            out += wrapCodeTok("code-str", src.slice(i, endIdx));
            i = endIdx;
            continue;
          }
          const mAttr = src.slice(i).match(/^[A-Za-z_:][\w:.-]*/);
          if (mAttr) {
            out += wrapCodeTok("code-fn", mAttr[0]);
            i += mAttr[0].length;
            continue;
          }
          out += escHtml(src[i]);
          i++;
        }
        continue;
      }
    }
    out += escHtml(src[i]);
    i++;
  }
  return out;
}

function highlightJsonLine(src) {
  const n = src.length;
  let out = "";
  let i = 0;
  while (i < n) {
    const ch = src[i];
    if (ch === '"') {
      const endIdx = scanQuotedString(src, i, '"');
      const token = src.slice(i, endIdx);
      let j = endIdx;
      while (j < n && (src[j] === " " || src[j] === "\t")) j++;
      out += wrapCodeTok(src[j] === ":" ? "code-kw" : "code-str", token);
      i = endIdx;
      continue;
    }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      const mNum = src.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
      if (mNum && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
        out += wrapCodeTok("code-num", mNum[0]);
        i += mNum[0].length;
        continue;
      }
    }
    const mLit = src.slice(i).match(/^(?:true|false|null)\b/);
    if (mLit && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
      out += wrapCodeTok("code-kw", mLit[0]);
      i += mLit[0].length;
      continue;
    }
    out += escHtml(ch);
    i++;
  }
  return out;
}

function highlightCssLine(src, state) {
  const n = src.length;
  let out = "";
  let i = 0;

  if (state?.blockComment === "/*") {
    const closeIdx = src.indexOf("*/");
    if (closeIdx !== -1) {
      out += wrapCodeTok("code-cmt", src.slice(0, closeIdx + 2));
      state.blockComment = null;
      i = closeIdx + 2;
    } else {
      return wrapCodeTok("code-cmt", src);
    }
  }

  while (i < n) {
    const ch = src[i];
    if (src.startsWith("/*", i)) {
      const closeIdx = src.indexOf("*/", i + 2);
      if (closeIdx !== -1) {
        out += wrapCodeTok("code-cmt", src.slice(i, closeIdx + 2));
        i = closeIdx + 2;
        continue;
      }
      if (state) state.blockComment = "/*";
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    if (ch === '"' || ch === "'") {
      const endIdx = scanQuotedString(src, i, ch);
      out += wrapCodeTok("code-str", src.slice(i, endIdx));
      i = endIdx;
      continue;
    }
    if (ch === "@") {
      const mAt = src.slice(i).match(/^@[A-Za-z_-][\w-]*/);
      if (mAt) {
        out += wrapCodeTok("code-prep", mAt[0]);
        i += mAt[0].length;
        continue;
      }
    }
    if (ch === "!" && src.slice(i).match(/^!important\b/i)) {
      out += wrapCodeTok("code-kw", src.slice(i, i + 10));
      i += 10;
      continue;
    }
    if (ch === "#") {
      const mHex = src.slice(i).match(/^#[0-9a-fA-F]{3,8}\b/);
      if (mHex) {
        out += wrapCodeTok("code-num", mHex[0]);
        i += mHex[0].length;
        continue;
      }
    }
    if ((ch >= "0" && ch <= "9") || (ch === "." && src[i + 1] >= "0" && src[i + 1] <= "9")) {
      if (i === 0 || !/[A-Za-z0-9_-]/.test(src[i - 1])) {
        const mNum = src.slice(i).match(/^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|%|vh|vw|dvh|fr|deg|rad|ms|s)?/i);
        if (mNum) {
          out += wrapCodeTok("code-num", mNum[0]);
          i += mNum[0].length;
          continue;
        }
      }
    }
    if (/[A-Za-z_-]/.test(ch)) {
      const mIdent = src.slice(i).match(/^(?:--[A-Za-z0-9_-]+|[A-Za-z_-][A-Za-z0-9_-]*)/);
      if (mIdent) {
        const tok = mIdent[0];
        const after = i + tok.length;
        let j = after;
        while (j < n && (src[j] === " " || src[j] === "\t")) j++;
        if (src[after] === "(") {
          out += wrapCodeTok("code-fn", tok);
        } else if (src[j] === ":" && src[j + 1] !== ":" && (i === 0 || src[i - 1] !== ":")) {
          out += wrapCodeTok("code-kw", tok);
        } else {
          out += escHtml(tok);
        }
        i = after;
        continue;
      }
    }
    out += escHtml(ch);
    i++;
  }
  return out;
}

function highlightConfigLine(src) {
  const n = src.length;
  let out = "";
  let i = 0;

  const mSec = src.match(/^([ \t]*)(\[[^\]]+\])(.*)$/);
  if (mSec) {
    return escHtml(mSec[1]) + wrapCodeTok("code-prep", mSec[2]) + highlightConfigLine(mSec[3]);
  }

  while (i < n) {
    const ch = src[i];
    if ((ch === "#" || ch === ";") && (i === 0 || /\s/.test(src[i - 1]))) {
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    if (ch === '"' || ch === "'") {
      const endIdx = scanQuotedString(src, i, ch);
      out += wrapCodeTok("code-str", src.slice(i, endIdx));
      i = endIdx;
      continue;
    }
    if (i === 0 || /^[ \t-]+$/.test(src.slice(0, i))) {
      const mKey = src.slice(i).match(/^([A-Za-z0-9_.-]+)([ \t]*[:=])/);
      if (mKey) {
        out += wrapCodeTok("code-kw", mKey[1]) + escHtml(mKey[2]);
        i += mKey[0].length;
        continue;
      }
    }
    if (ch >= "0" && ch <= "9" && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
      const mNum = src.slice(i).match(/^\d+(?:\.\d+)?/);
      if (mNum) {
        out += wrapCodeTok("code-num", mNum[0]);
        i += mNum[0].length;
        continue;
      }
    }
    const mBool = src.slice(i).match(/^(?:true|false|null|yes|no)\b/i);
    if (mBool && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
      out += wrapCodeTok("code-kw", mBool[0]);
      i += mBool[0].length;
      continue;
    }
    out += escHtml(ch);
    i++;
  }
  return out;
}

export function highlightCodeLine(line, ext, state = null) {
  const src = String(line ?? "");
  if (!src) return "";
  if (src.length > 20000) return escHtml(src);

  const lang = normalizeCodeLang(ext);
  if (lang === "plain") return escHtml(src);
  if (lang === "tex") return highlightTexLine(src, state);
  if (lang === "html") return highlightHtmlLine(src, state);
  if (lang === "json") return highlightJsonLine(src);
  if (lang === "css") return highlightCssLine(src, state);
  if (lang === "config") return highlightConfigLine(src);

  const kwMap = {
    c: CODE_KW_C,
    py: CODE_KW_PY,
    js: CODE_KW_JS,
    java: CODE_KW_JAVA,
    sql: CODE_KW_SQL,
    matlab: CODE_KW_MATLAB,
    verilog: CODE_KW_VERILOG,
    sh: CODE_KW_SH,
    rs: CODE_KW_EXTRA.rs,
    go: CODE_KW_EXTRA.go,
    rb: CODE_KW_EXTRA.rb,
    php: CODE_KW_EXTRA.php,
  };
  const kwSet = kwMap[lang] || CODE_KW_C;
  const hasSlashSlash = lang === "c" || lang === "js" || lang === "java" || lang === "verilog" || lang === "rs" || lang === "go" || lang === "php";
  const hasBlockSlashStar = hasSlashSlash || lang === "sql";
  const hasHashComment = lang === "py" || lang === "rb" || lang === "sh" || lang === "sql" || lang === "php";
  const hasPercentComment = lang === "matlab";
  const hasDashDashComment = lang === "sql";

  const n = src.length;
  let out = "";
  let i = 0;

  // Continue multi-line block comment
  if (state?.blockComment === "/*" || state?.blockComment === "%{") {
    const endTok = state.blockComment === "%{" ? "%}" : "*/";
    const closeIdx = src.indexOf(endTok);
    if (closeIdx !== -1) {
      out += wrapCodeTok("code-cmt", src.slice(0, closeIdx + endTok.length));
      state.blockComment = null;
      i = closeIdx + endTok.length;
    } else {
      return wrapCodeTok("code-cmt", src);
    }
  }

  // Continue multi-line string (Python """/''' or JS backtick)
  if (state?.multiQuote) {
    const q = state.multiQuote;
    let j = 0;
    let found = -1;
    while (j < n) {
      if (src[j] === "\\") {
        j += 2;
        continue;
      }
      if (src.startsWith(q, j)) {
        found = j + q.length;
        break;
      }
      j++;
    }
    if (found !== -1) {
      out += wrapCodeTok("code-str", src.slice(0, found));
      state.multiQuote = null;
      i = found;
    } else {
      return wrapCodeTok("code-str", src);
    }
  }

  // Shell shebang at start of line
  if (lang === "sh" && i === 0 && src.startsWith("#!")) {
    return wrapCodeTok("code-prep", src);
  }

  // Leading C/C++ preprocessor directive (#include, #define, #ifdef, ...)
  if (lang === "c" && i === 0) {
    const mPrep = src.match(/^([ \t]*)(#\s*[A-Za-z_]\w*)/);
    if (mPrep) {
      out += escHtml(mPrep[1]) + wrapCodeTok("code-prep", mPrep[2]);
      i = mPrep[0].length;
      if (/^#\s*include\b/.test(mPrep[2])) {
        const mAngle = src.slice(i).match(/^([ \t]*)(<[^>\r\n]+>)/);
        if (mAngle) {
          out += escHtml(mAngle[1]) + wrapCodeTok("code-str", mAngle[2]);
          i += mAngle[0].length;
        }
      }
    }
  }

  while (i < n) {
    const ch = src[i];

    // Comments
    if (hasSlashSlash && ch === "/" && src[i + 1] === "/") {
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    if (hasBlockSlashStar && ch === "/" && src[i + 1] === "*") {
      const closeIdx = src.indexOf("*/", i + 2);
      if (closeIdx !== -1) {
        out += wrapCodeTok("code-cmt", src.slice(i, closeIdx + 2));
        i = closeIdx + 2;
        continue;
      }
      if (state) state.blockComment = "/*";
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    if (hasDashDashComment && ch === "-" && src[i + 1] === "-") {
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    if (hasPercentComment && ch === "%") {
      if (src.slice(i).trim() === "%{") {
        if (state) state.blockComment = "%{";
      }
      out += wrapCodeTok("code-cmt", src.slice(i));
      break;
    }
    if (hasHashComment && ch === "#") {
      if (lang !== "sh" || i === 0 || /[\s;|&(]/.test(src[i - 1])) {
        out += wrapCodeTok("code-cmt", src.slice(i));
        break;
      }
    }

    // Decorators / annotations (@decorator)
    if (ch === "@" && (lang === "py" || lang === "js" || lang === "java")) {
      const mDec = src.slice(i).match(/^@[A-Za-z_][\w.]*/);
      if (mDec) {
        out += wrapCodeTok("code-prep", mDec[0]);
        i += mDec[0].length;
        continue;
      }
    }

    // Verilog compiler directives (`define, `timescale, `include) & system tasks ($display)
    if (lang === "verilog") {
      if (ch === "`") {
        const mDir = src.slice(i).match(/^`[A-Za-z_]\w*/);
        if (mDir) {
          out += wrapCodeTok("code-prep", mDir[0]);
          i += mDir[0].length;
          continue;
        }
      }
      if (ch === "$") {
        const mSys = src.slice(i).match(/^\$[A-Za-z_]\w*/);
        if (mSys) {
          out += wrapCodeTok("code-fn", mSys[0]);
          i += mSys[0].length;
          continue;
        }
      }
    }

    // Shell / PHP variables ($VAR, ${VAR})
    if ((lang === "sh" || lang === "php") && ch === "$") {
      const mVar = src.slice(i).match(/^\$(?:\{[^}\r\n]*\}|[A-Za-z_]\w*|[0-9@*#?$!])/);
      if (mVar) {
        out += wrapCodeTok("code-prep", mVar[0]);
        i += mVar[0].length;
        continue;
      }
    }

    // Python triple-quoted or prefixed strings (r"...", f'...', """...""")
    if (lang === "py") {
      const mPyStr = src.slice(i).match(/^(?:[rRbBuUfF]{1,2})?("""|'''|"|')/);
      if (mPyStr && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
        const delim = mPyStr[1];
        const prefixLen = mPyStr[0].length - delim.length;
        if (delim.length === 3) {
          let j = i + mPyStr[0].length;
          let found = -1;
          while (j < n) {
            if (src[j] === "\\") {
              j += 2;
              continue;
            }
            if (src.startsWith(delim, j)) {
              found = j + 3;
              break;
            }
            j++;
          }
          if (found !== -1) {
            out += wrapCodeTok("code-str", src.slice(i, found));
            i = found;
            continue;
          }
          if (state) state.multiQuote = delim;
          out += wrapCodeTok("code-str", src.slice(i));
          break;
        } else {
          const endIdx = scanQuotedString(src, i + prefixLen, delim);
          out += wrapCodeTok("code-str", src.slice(i, endIdx));
          i = endIdx;
          continue;
        }
      }
    }

    // JS/TS template strings (`...`)
    if (lang === "js" && ch === "`") {
      let j = i + 1;
      let found = -1;
      while (j < n) {
        if (src[j] === "\\") {
          j += 2;
          continue;
        }
        if (src[j] === "`") {
          found = j + 1;
          break;
        }
        j++;
      }
      if (found !== -1) {
        out += wrapCodeTok("code-str", src.slice(i, found));
        i = found;
        continue;
      }
      if (state) state.multiQuote = "`";
      out += wrapCodeTok("code-str", src.slice(i));
      break;
    }

    // Double-quoted strings
    if (ch === '"') {
      const endIdx = scanQuotedString(src, i, '"', {
        allowBackslash: lang !== "sql",
        doubleEscape: lang === "sql",
      });
      out += wrapCodeTok("code-str", src.slice(i, endIdx));
      i = endIdx;
      continue;
    }

    // Single-quoted strings (skip Verilog sized literals like 8'hFF; guard MATLAB transpose A')
    if (ch === "'" && lang !== "verilog") {
      const isMatlabTranspose = lang === "matlab" && i > 0 && /[A-Za-z0-9_)\]}]/.test(src[i - 1]);
      if (!isMatlabTranspose) {
        const endIdx = scanQuotedString(src, i, "'", {
          allowBackslash: lang !== "sql" && lang !== "sh" && lang !== "matlab",
          doubleEscape: lang === "sql" || lang === "matlab",
        });
        out += wrapCodeTok("code-str", src.slice(i, endIdx));
        i = endIdx;
        continue;
      }
    }

    // Numbers (Verilog sized/based literals + standard hex/bin/oct/int/float)
    if (lang === "verilog" && (ch === "'" || (ch >= "0" && ch <= "9"))) {
      const mVNum = src.slice(i).match(/^\d*'[sS]?[bBoOdDhH][0-9a-fA-F_xXzZ?]+/);
      if (mVNum && (i === 0 || !/[A-Za-z_]/.test(src[i - 1]))) {
        out += wrapCodeTok("code-num", mVNum[0]);
        i += mVNum[0].length;
        continue;
      }
    }
    if ((ch >= "0" && ch <= "9") || (ch === "." && src[i + 1] >= "0" && src[i + 1] <= "9")) {
      if (i === 0 || !/[A-Za-z0-9_$]/.test(src[i - 1])) {
        const mNum = src
          .slice(i)
          .match(/^(?:0[xX][0-9a-fA-F_']+|0[bB][01_']+|0[oO][0-7_']+|\d[\d_']*(?:\.[\d_']+)?(?:[eE][+-]?\d[\d_']*)?(?:[uUlLfFdDnNjJiI]{0,3})|\.\d[\d_']*(?:[eE][+-]?\d[\d_']*)?[fFlLdDjJ]?)/);
        if (mNum) {
          out += wrapCodeTok("code-num", mNum[0]);
          i += mNum[0].length;
          continue;
        }
      }
    }

    // Identifiers -> Keywords (.code-kw) or Function Calls (.code-fn)
    if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z") || ch === "_" || (lang === "js" && ch === "$")) {
      const identRe = lang === "js" ? /^[A-Za-z_$][A-Za-z0-9_$]*/ : /^[A-Za-z_][A-Za-z0-9_]*/;
      const mIdent = src.slice(i).match(identRe);
      if (mIdent) {
        const word = mIdent[0];
        const after = i + word.length;
        const isKw = lang === "sql" ? kwSet.has(word.toUpperCase()) : kwSet.has(word);
        if (isKw) {
          out += wrapCodeTok("code-kw", word);
        } else {
          let j = after;
          while (j < n && (src[j] === " " || src[j] === "\t")) j++;
          if (src[j] === "(") {
            out += wrapCodeTok("code-fn", word);
          } else {
            out += escHtml(word);
          }
        }
        i = after;
        continue;
      }
    }

    out += escHtml(ch);
    i++;
  }
  return out;
}

function fmtSize(bytes) {
  const b = Number(bytes || 0);
  if (b <= 0) return "";
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${b} B`;
}

function hasAsciiControlChars(str) {
  return /[\u0000-\u001f\u007f]/.test(String(str ?? ""));
}

function compactUrlForSchemeCheck(str) {
  return String(str ?? "").replace(/[\u0000-\u0020\u007f-\u009f]+/g, "").toLowerCase();
}

function safeExternalUrl(raw, { allowBlob = false } = {}) {
  const s = String(raw || "").trim();
  if (!s || hasAsciiControlChars(s)) return "";
  const compact = compactUrlForSchemeCheck(s);
  if (allowBlob && compact.startsWith("blob:")) return s;
  if (!compact.startsWith("https://") && !compact.startsWith("http://")) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "";
  }
  return "";
}

function toJsDelivr(rawUrl) {
  const m = String(rawUrl || "").match(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/
  );
  if (!m) return null;
  return `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}`;
}

function toRawGitHub(url) {
  const m = String(url || "").match(
    /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^@]+)@([^/]+)\/(.+)$/
  );
  if (!m) return null;
  return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}/${m[4]}`;
}

function extractRepoFromUrl(url) {
  const s = String(url || "");
  const rawMatch = s.match(/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/([^/]+)\//);
  if (rawMatch) return rawMatch[1];
  const jdMatch = s.match(/^https:\/\/cdn\.jsdelivr\.net\/gh\/[^/]+\/([^@]+)@/);
  if (jdMatch) return jdMatch[1];
  return "";
}

function isOversizeRepoName(repoName) {
  const name = String(repoName || "").trim();
  if (!name) return false;
  if (JSDELIVR_OVERSIZE_REPOS.has(name)) return true;
  const lower = name.toLowerCase();
  for (const r of JSDELIVR_OVERSIZE_REPOS) {
    if (r.toLowerCase() === lower) return true;
  }
  return false;
}

function prioritizeCandidateUrls(urls, file = null) {
  const expanded = [];
  const seen = new Set();
  const pushUnique = (u) => {
    const clean = String(u || "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    expanded.push(clean);
  };

  for (const u of urls || []) {
    pushUnique(u);
    const jd = toJsDelivr(u);
    if (jd) pushUnique(jd);
    const raw = toRawGitHub(u);
    if (raw) pushUnique(raw);
  }
  if (expanded.length <= 1) return expanded;

  const size = Number(file?.size || 0);
  const preferRawFirst =
    isOversizeRepoName(file?.repo) ||
    expanded.some((u) => isOversizeRepoName(extractRepoFromUrl(u))) ||
    size > 18 * 1024 * 1024;

  const rank = (u) => {
    if (u.startsWith("blob:") || u.startsWith("data:")) return 0;
    const isRaw = u.startsWith("https://raw.githubusercontent.com/");
    const isJd = u.startsWith("https://cdn.jsdelivr.net/");
    if (preferRawFirst) {
      if (isRaw) return 1;
      if (isJd) return 2;
      return 3;
    }
    if (isJd) return 1;
    if (isRaw) return 2;
    return 3;
  };

  return expanded.slice().sort((a, b) => rank(a) - rank(b));
}

export function getCandidateUrls(file) {
  const raw = String(file?.rawUrl || "").trim();
  if (!raw) return [];
  if (raw.startsWith("blob:") || raw.startsWith("data:")) return [raw];
  return prioritizeCandidateUrls([raw], file);
}

function isRetryableStatus(status) {
  return status === 503 || status === 429 || status === 502 || status === 504;
}

function sleepWithAbort(ms, shouldAbort) {
  return new Promise((resolve) => {
    if (shouldAbort?.()) {
      resolve();
      return;
    }
    window.setTimeout(resolve, ms);
  });
}

function isPdfHeaderBytes(bytes) {
  if (!bytes || bytes.length < 5) return false;
  const limit = Math.min(bytes.length - 4, 1024);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

async function fetchOneUrlWithRetry(url, { as = "arrayBuffer", signal = null, shouldAbort = null, verifyPdfMagic = false } = {}) {
  const isLocalScheme = url.startsWith("blob:") || url.startsWith("data:");
  const maxAttempts = isLocalScheme ? 1 : 1 + FETCH_RETRY_DELAYS_MS.length;
  let lastErr = new Error(`Failed to fetch ${url}`);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (shouldAbort?.() || signal?.aborted) {
      const abortErr = new Error("Aborted");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    try {
      const fetchOpts = isLocalScheme ? { signal } : { cache: "no-store", signal };
      const res = await fetch(url, fetchOpts);
      if (res.ok) {
        if (as === "text") {
          return await res.text();
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        if (verifyPdfMagic && !isPdfHeaderBytes(bytes)) {
          throw new Error("Invalid PDF binary header");
        }
        return bytes;
      }
      lastErr = new Error(`HTTP ${res.status}`);
      if (!isRetryableStatus(res.status)) {
        // Non-retryable (e.g. 403 package limit or 404): fall back to next candidate immediately
        throw lastErr;
      }
    } catch (err) {
      if (shouldAbort?.() || signal?.aborted || err?.name === "AbortError") {
        throw err;
      }
      lastErr = err;
      if (err?.message && /^HTTP (400|401|403|404|410|451)$/.test(err.message)) {
        throw err;
      }
      if (err?.message === "Invalid PDF binary header") {
        throw err;
      }
    }
    if (attempt < FETCH_RETRY_DELAYS_MS.length && !isLocalScheme) {
      await sleepWithAbort(FETCH_RETRY_DELAYS_MS[attempt], () => shouldAbort?.() || signal?.aborted);
    }
  }
  throw lastErr;
}

export async function fetchBinaryWithFallback(urls, { file = null, signal = null, shouldAbort = null, verifyPdfMagic = false } = {}) {
  const candidates = prioritizeCandidateUrls(urls, file);
  let lastErr = new Error("No readable binary URL");
  for (const url of candidates) {
    if (shouldAbort?.() || signal?.aborted) {
      const abortErr = new Error("Aborted");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    try {
      return await fetchOneUrlWithRetry(url, { as: "arrayBuffer", signal, shouldAbort, verifyPdfMagic });
    } catch (err) {
      if (shouldAbort?.() || signal?.aborted || err?.name === "AbortError") {
        throw err;
      }
      lastErr = err;
    }
  }
  throw lastErr;
}

async function fetchTextWithFallback(file, { signal = null, shouldAbort = null } = {}) {
  const urls = getCandidateUrls(file);
  let lastErr = new Error("No readable URL");
  for (const url of urls) {
    if (shouldAbort?.() || signal?.aborted) {
      const abortErr = new Error("Aborted");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    try {
      return await fetchOneUrlWithRetry(url, { as: "text", signal, shouldAbort });
    } catch (err) {
      if (shouldAbort?.() || signal?.aborted || err?.name === "AbortError") {
        throw err;
      }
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

function isRenderCancelledError(err) {
  if (!err) return false;
  const name = String(err.name || "");
  const msg = String(err.message || "");
  return (
    name === "RenderingCancelledException" ||
    name === "AbortException" ||
    name === "AbortError" ||
    msg.includes("Rendering cancelled") ||
    msg.includes("Worker was destroyed")
  );
}

function cancelRenderTasks(taskSet) {
  if (!taskSet) return;
  for (const task of Array.from(taskSet)) {
    try {
      task.cancel();
    } catch {
      // ignore cancel errors
    }
  }
  taskSet.clear();
}

function insertSheetInOrder(stackEl, sheetEl, pageNum, datasetKey) {
  const existing = stackEl.children;
  for (let i = 0; i < existing.length; i++) {
    const otherPage = Number(existing[i]?.dataset?.[datasetKey] || 0);
    if (otherPage > pageNum) {
      stackEl.insertBefore(sheetEl, existing[i]);
      return;
    }
  }
  stackEl.appendChild(sheetEl);
}

const ALLOWED_HTML_TAGS = new Set([
  "p", "br", "hr",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li",
  "blockquote", "pre", "code",
  "strong", "b", "em", "i", "del", "s", "sub", "sup",
  "table", "thead", "tbody", "tr", "th", "td",
  "a", "img",
  "span", "div",
  "details", "summary",
  "input",
]);

const DROP_SUBTREE_TAGS = new Set([
  "script", "style", "iframe", "frame", "frameset",
  "object", "embed", "applet",
  "svg", "math", "base", "template",
  "form", "button", "textarea", "select", "option", "optgroup",
  "noscript", "noembed", "noframes", "xmp",
  "title", "head", "meta", "link",
  "audio", "video", "source", "track", "canvas", "portal", "dialog",
]);

function isLocalMachinePath(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return false;
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    decoded = trimmed;
  }
  const matchesLocal = (s) =>
    /^file:/i.test(s) ||
    /^[a-zA-Z]:[\\/]/.test(s) ||
    /^\\\\[^\\]/.test(s) ||
    /^\/(?:Users|home|var|tmp|mnt|Volumes)\//.test(s) ||
    /^~[\\/]/.test(s);
  return matchesLocal(trimmed) || matchesLocal(decoded);
}

function sanitizeAnchorHref(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed || hasAsciiControlChars(trimmed)) return null;
  const compact = compactUrlForSchemeCheck(trimmed);
  if (compact.startsWith("#") && trimmed.startsWith("#")) {
    return { href: trimmed, isHash: true };
  }
  if (compact.startsWith("https://") || compact.startsWith("http://")) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === "https:" || u.protocol === "http:") {
        return { href: u.href, isHash: false };
      }
    } catch {
      return null;
    }
    return null;
  }
  if (compact.startsWith("mailto:") && /^mailto:[^\s<>"]+$/i.test(trimmed)) {
    return { href: trimmed, isHash: false };
  }
  return null;
}

export function resolveMarkdownImgUrl(rawSrc, file = null) {
  const trimmed = String(rawSrc || "").trim();
  if (!trimmed || hasAsciiControlChars(trimmed)) {
    return { status: "blocked", src: "", fallbackSrc: "" };
  }
  if (isLocalMachinePath(trimmed)) {
    return { status: "local", src: "", fallbackSrc: "" };
  }
  const compact = compactUrlForSchemeCheck(trimmed);
  if (compact.startsWith("https://") || compact.startsWith("http://")) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === "https:" || u.protocol === "http:") {
        return { status: "ok", src: u.href, fallbackSrc: "" };
      }
    } catch {
      return { status: "blocked", src: "", fallbackSrc: "" };
    }
    return { status: "blocked", src: "", fallbackSrc: "" };
  }
  if (compact.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(compact)) {
    return { status: "blocked", src: "", fallbackSrc: "" };
  }

  // Resolve repository-relative image path against file.repo and file.path directory
  let owner = "AIAADC";
  let repo = String(file?.repo || "").trim();
  let branch = "main";
  const rawUrlMatch = String(file?.rawUrl || "").match(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\//
  );
  if (rawUrlMatch) {
    owner = rawUrlMatch[1];
    if (!repo) repo = rawUrlMatch[2];
    branch = rawUrlMatch[3];
  }
  if (!repo || !/^[A-Za-z0-9._-]+$/.test(repo) || !/^[A-Za-z0-9._-]+$/.test(owner)) {
    return { status: "blocked", src: "", fallbackSrc: "" };
  }

  const [pathOnly] = trimmed.split(/[?#]/);
  const normalizedRel = pathOnly.replace(/\\/g, "/");
  const isRootRelative = normalizedRel.startsWith("/");
  const baseParts = isRootRelative
    ? []
    : String(file?.path || "")
        .replace(/\\/g, "/")
        .split("/")
        .slice(0, -1)
        .filter(Boolean);

  const resolvedParts = baseParts.slice();
  for (const rawSeg of normalizedRel.split("/")) {
    if (!rawSeg || rawSeg === ".") continue;
    if (rawSeg === "..") {
      if (resolvedParts.length > 0) resolvedParts.pop();
      continue;
    }
    let decodedSeg = rawSeg;
    try {
      decodedSeg = decodeURIComponent(rawSeg);
    } catch {
      decodedSeg = rawSeg;
    }
    resolvedParts.push(decodedSeg);
  }
  if (!resolvedParts.length) {
    return { status: "blocked", src: "", fallbackSrc: "" };
  }

  const encodedPath = resolvedParts.map((seg) => encodeURIComponent(seg)).join("/");
  return {
    status: "ok",
    src: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${encodedPath}`,
    fallbackSrc: `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${encodedPath}`,
  };
}

export function sanitizeHtml(rawHtml, file = null) {
  const htmlStr = String(rawHtml ?? "");
  let parsedBody = null;
  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(htmlStr, "text/html");
    parsedBody = doc.body;
  } else {
    const tpl = document.createElement("template");
    tpl.innerHTML = htmlStr;
    parsedBody = tpl.content;
  }

  const outRoot = document.createElement("div");

  function sanitizeChildren(srcParent, dstParent) {
    for (const child of Array.from(srcParent.childNodes)) {
      if (child.nodeType === 3) {
        dstParent.appendChild(document.createTextNode(child.nodeValue || ""));
        continue;
      }
      if (child.nodeType !== 1) continue;

      if (child.namespaceURI && child.namespaceURI !== "http://www.w3.org/1999/xhtml") {
        continue;
      }
      const tag = String(child.tagName || "").toLowerCase();
      if (DROP_SUBTREE_TAGS.has(tag)) {
        continue;
      }
      if (!ALLOWED_HTML_TAGS.has(tag)) {
        sanitizeChildren(child, dstParent);
        continue;
      }

      if (tag === "input") {
        const inputType = String(child.getAttribute("type") || "").trim().toLowerCase();
        if (inputType !== "checkbox") continue;
        const cleanInput = document.createElement("input");
        cleanInput.setAttribute("type", "checkbox");
        cleanInput.setAttribute("disabled", "");
        if (child.hasAttribute("checked")) {
          cleanInput.setAttribute("checked", "");
        }
        dstParent.appendChild(cleanInput);
        continue;
      }

      if (tag === "img") {
        const resolved = resolveMarkdownImgUrl(child.getAttribute("src"), file);
        if (resolved.status === "local") {
          const alt = String(child.getAttribute("alt") || "").trim();
          const notice = document.createElement("span");
          notice.className = "reader-md-local-img-note";
          notice.textContent = alt
            ? `原笔记引用了作者本机图片（${alt.slice(0, 60)} · 无法在线显示）`
            : "原笔记引用了作者本机图片（无法在线显示）";
          dstParent.appendChild(notice);
          continue;
        }
        if (resolved.status !== "ok" || !resolved.src) continue;

        const cleanImg = document.createElement("img");
        cleanImg.setAttribute("src", resolved.src);
        cleanImg.setAttribute("loading", "lazy");
        if (resolved.fallbackSrc) {
          cleanImg.setAttribute("data-fallback-src", resolved.fallbackSrc);
        }
        const alt = child.getAttribute("alt");
        if (alt !== null) cleanImg.setAttribute("alt", alt);
        const title = child.getAttribute("title");
        if (title) cleanImg.setAttribute("title", title);
        for (const dim of ["width", "height"]) {
          const rawDim = String(child.getAttribute(dim) || "").trim();
          if (/^\d{1,4}$/.test(rawDim)) {
            const n = Number(rawDim);
            if (n >= 1 && n <= 4096) cleanImg.setAttribute(dim, String(n));
          }
        }
        dstParent.appendChild(cleanImg);
        continue;
      }

      const cleanEl = document.createElement(tag);

      if (tag === "a") {
        const hrefInfo = sanitizeAnchorHref(child.getAttribute("href"));
        if (hrefInfo) {
          cleanEl.setAttribute("href", hrefInfo.href);
          if (!hrefInfo.isHash) {
            cleanEl.setAttribute("target", "_blank");
            cleanEl.setAttribute("rel", "noopener noreferrer");
          }
        }
        const rawAnchor = child.getAttribute("id") || child.getAttribute("name");
        if (rawAnchor && rawAnchor.trim()) {
          cleanEl.setAttribute("data-md-anchor", rawAnchor.trim().slice(0, 160));
        }
      } else if (/^h[1-6]$/.test(tag)) {
        const rawId = child.getAttribute("id");
        if (rawId && rawId.trim()) {
          cleanEl.setAttribute("data-md-anchor", rawId.trim().slice(0, 160));
        }
      } else if (tag === "th" || tag === "td") {
        const align = String(child.getAttribute("align") || "").trim().toLowerCase();
        if (align === "left" || align === "center" || align === "right") {
          cleanEl.setAttribute("align", align);
        }
        for (const spanAttr of ["colspan", "rowspan"]) {
          const v = Number(child.getAttribute(spanAttr));
          if (Number.isInteger(v) && v >= 1 && v <= 50) {
            cleanEl.setAttribute(spanAttr, String(v));
          }
        }
      } else if (tag === "ol") {
        const start = Number(child.getAttribute("start"));
        if (Number.isInteger(start) && start >= 0 && start <= 100000) {
          cleanEl.setAttribute("start", String(start));
        }
      } else if (tag === "details") {
        if (child.hasAttribute("open")) cleanEl.setAttribute("open", "");
      } else if (tag === "code" || tag === "pre") {
        const cls = String(child.getAttribute("class") || "");
        const safeClasses = cls
          .split(/\s+/)
          .filter((tok) => /^language-[a-z0-9_+-]+$/i.test(tok));
        if (safeClasses.length) cleanEl.setAttribute("class", safeClasses.join(" "));
      } else if (tag === "li" || tag === "ul") {
        const cls = String(child.getAttribute("class") || "");
        const safeClasses = cls
          .split(/\s+/)
          .filter((tok) => tok === "task-list-item" || tok === "contains-task-list");
        if (safeClasses.length) cleanEl.setAttribute("class", safeClasses.join(" "));
      }

      const title = child.getAttribute("title");
      if (title) cleanEl.setAttribute("title", title);
      const dir = String(child.getAttribute("dir") || "").trim().toLowerCase();
      if (dir === "ltr" || dir === "rtl" || dir === "auto") {
        cleanEl.setAttribute("dir", dir);
      }

      sanitizeChildren(child, cleanEl);
      dstParent.appendChild(cleanEl);
    }
  }

  if (parsedBody) {
    sanitizeChildren(parsedBody, outRoot);
  }
  return outRoot.innerHTML;
}

function slugifyHeading(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]+/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function protectMarkdownMath(rawText) {
  const src = String(rawText ?? "");
  if (!src.includes("$")) {
    return { text: src, blocks: [], hasMath: /\\[\(\[]/.test(src), nonce: "" };
  }
  const nonce = "MX" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const blocks = [];
  let out = "";
  let i = 0;
  const n = src.length;
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  while (i < n) {
    const atLineStart = i === 0 || src[i - 1] === "\n";
    if (atLineStart) {
      let j = i;
      while (j < n && src[j] === " " && j - i < 3) j++;
      if (!inFence && (src[j] === "`" || src[j] === "~")) {
        const ch = src[j];
        let k = j;
        while (k < n && src[k] === ch) k++;
        if (k - j >= 3) {
          inFence = true;
          fenceChar = ch;
          fenceLen = k - j;
          const lineEnd = src.indexOf("\n", k);
          const endIdx = lineEnd === -1 ? n : lineEnd + 1;
          out += src.slice(i, endIdx);
          i = endIdx;
          continue;
        }
      } else if (inFence && src[j] === fenceChar) {
        let k = j;
        while (k < n && src[k] === fenceChar) k++;
        if (k - j >= fenceLen) {
          let rest = k;
          while (rest < n && (src[rest] === " " || src[rest] === "\t" || src[rest] === "\r")) rest++;
          if (rest === n || src[rest] === "\n") {
            inFence = false;
            const endIdx = rest === n ? n : rest + 1;
            out += src.slice(i, endIdx);
            i = endIdx;
            continue;
          }
        }
      }
    }

    if (inFence) {
      const lineEnd = src.indexOf("\n", i);
      const endIdx = lineEnd === -1 ? n : lineEnd + 1;
      out += src.slice(i, endIdx);
      i = endIdx;
      continue;
    }

    // Inline code span (`...`)
    if (src[i] === "`") {
      let ticks = 0;
      while (i + ticks < n && src[i + ticks] === "`") ticks++;
      const delim = "`".repeat(ticks);
      const closeIdx = src.indexOf(delim, i + ticks);
      if (closeIdx !== -1) {
        out += src.slice(i, closeIdx + ticks);
        i = closeIdx + ticks;
        continue;
      }
    }

    // Escaped dollar \$
    if (src[i] === "\\" && src[i + 1] === "$") {
      out += "\\$";
      i += 2;
      continue;
    }

    // Display math $$...$$
    if (src[i] === "$" && src[i + 1] === "$") {
      let close = i + 2;
      while (close < n) {
        if (src[close] === "\\" && close + 1 < n) {
          close += 2;
          continue;
        }
        if (src[close] === "$" && src[close + 1] === "$") {
          break;
        }
        close++;
      }
      if (close < n && src[close] === "$" && src[close + 1] === "$") {
        const mathRaw = src.slice(i, close + 2);
        const idx = blocks.length;
        blocks.push(mathRaw);
        out += `${nonce}B${idx}Z`;
        i = close + 2;
        continue;
      }
    }

    // Inline math $...$ (single line, no leading/trailing space inside $)
    if (src[i] === "$" && src[i + 1] !== "$" && i + 1 < n && !/\s/.test(src[i + 1])) {
      let close = i + 1;
      let found = -1;
      while (close < n && src[close] !== "\n") {
        if (src[close] === "\\" && close + 1 < n) {
          close += 2;
          continue;
        }
        if (src[close] === "$") {
          if (close > i + 1 && !/\s/.test(src[close - 1])) {
            found = close;
          }
          break;
        }
        close++;
      }
      if (found !== -1) {
        const mathRaw = src.slice(i, found + 1);
        const idx = blocks.length;
        blocks.push(mathRaw);
        out += `${nonce}I${idx}Z`;
        i = found + 1;
        continue;
      }
    }

    out += src[i];
    i++;
  }

  return { text: out, blocks, hasMath: blocks.length > 0 || /\\[\(\[]/.test(src), nonce };
}

function restoreMarkdownMathHtml(sanitizedHtml, mathInfo) {
  if (!mathInfo || !mathInfo.blocks.length || !mathInfo.nonce) return sanitizedHtml;
  const re = new RegExp(`${mathInfo.nonce}[BI](\\d+)Z`, "g");
  return sanitizedHtml.replace(re, (_, idxStr) => {
    const idx = Number(idxStr);
    return Number.isInteger(idx) && idx >= 0 && idx < mathInfo.blocks.length
      ? escHtml(mathInfo.blocks[idx])
      : "";
  });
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
  const renderedPages = new Set();
  const renderingPages = new Set();
  let renderQueue = Promise.resolve();
  const activeRenderTasks = new Set();
  let activeFetchController = null;
  let pendingJumpPage = 0;
  let suppressObserverUntil = 0;
  let isRestoringInitialPage = false;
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
  const twinRenderedPageSet = new Set();
  const twinRenderingPageSet = new Set();
  let twinRenderQueue = Promise.resolve();
  const activeTwinRenderTasks = new Set();
  let twinFetchController = null;
  let twinPendingJumpPage = 0;
  let twinSuppressObserverUntil = 0;
  let twinIsRestoringInitialPage = false;
  let twinResizeObserver = null;
  let twinResizeTimer = null;
  let twinLastObservedWidth = 0;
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
    const primaryPage = pendingJumpPage || pdfCurrentPage;
    if (currentFile && (pdfDoc || pendingJumpPage > 0) && primaryPage >= 1) {
      rememberPage(currentFile, primaryPage);
    }
    const secondaryPage = twinPendingJumpPage || twinCurrentPage;
    if (twinFile && (twinPdfDoc || twinPendingJumpPage > 0) && secondaryPage >= 1) {
      rememberPage(twinFile, secondaryPage);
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
    const mobileTwinBtn = $("#mSheetTwinBtn");
    if (mobileTwinBtn) {
      mobileTwinBtn.hidden = !hasPair;
      if (hasPair) {
        mobileTwinBtn.textContent = switchText;
        mobileTwinBtn.title = `一键切换到${label}（自动记忆各自页码）`;
      }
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
    const secondaryPage = twinPendingJumpPage || twinCurrentPage;
    if (twinFile && (twinPdfDoc || twinPendingJumpPage > 0) && secondaryPage >= 1) {
      rememberPage(twinFile, secondaryPage);
    }
    twinRenderSeq += 1;
    cancelRenderTasks(activeTwinRenderTasks);
    if (twinFetchController) {
      try {
        twinFetchController.abort();
      } catch {
        // ignore
      }
      twinFetchController = null;
    }
    if (twinResizeTimer != null) {
      window.clearTimeout(twinResizeTimer);
      twinResizeTimer = null;
    }
    if (twinResizeObserver) {
      twinResizeObserver.disconnect();
      twinResizeObserver = null;
    }
    twinLastObservedWidth = 0;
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
    twinRenderedPageSet.clear();
    twinRenderingPageSet.clear();
    twinRenderQueue = Promise.resolve();
    twinFile = null;
    twinCurrentPage = 1;
    twinTotalPages = 1;
    twinRenderedPages = 0;
    twinPendingJumpPage = 0;
    twinSuppressObserverUntil = 0;
    twinIsRestoringInitialPage = false;
    twinIsEditingPageJump = false;
    splitCompareActive = false;

    $("#readerTwinPane")?.remove();
    readerLayout?.classList.remove("is-split-compare");
    $("#readerStage")?.classList.remove("is-split-swapped");
    updateTwinButtons();
  }

  function cleanupPdfState() {
    rememberCurrentPage();
    cancelRenderTasks(activeRenderTasks);
    if (activeFetchController) {
      try {
        activeFetchController.abort();
      } catch {
        // ignore
      }
      activeFetchController = null;
    }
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
    renderedPages.clear();
    renderingPages.clear();
    renderQueue = Promise.resolve();
    activeOfficePreview = null;
    pdfCurrentPage = 1;
    pdfTotalPages = 1;
    pdfRenderedPages = 0;
    pendingJumpPage = 0;
    suppressObserverUntil = 0;
    isRestoringInitialPage = false;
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

    // Scroll active sibling smoothly to the center of the rail list
    railList
      .querySelector(".reader-rail-item.is-active")
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function renderFallbackCard(host, file, headline, desc) {
    const safeDownloadUrl = inferExt(file) !== "project" ? safeExternalUrl(file.rawUrl, { allowBlob: true }) : "";
    const safeViewUrl = safeExternalUrl(file.viewUrl);
    host.innerHTML = `
      <div class="reader-fallback-card">
        <h3>${escHtml(headline)}</h3>
        <p>${escHtml(desc)}</p>
        <div class="reader-fallback-actions">
          ${
            safeDownloadUrl
              ? `<a class="btn-primary" href="${escHtml(safeDownloadUrl)}" target="_blank" rel="noopener noreferrer" download="${escHtml(file.name)}">下载原文件</a>`
              : ""
          }
          ${
            safeViewUrl
              ? `<a class="btn-soft" href="${escHtml(safeViewUrl)}" target="_blank" rel="noopener noreferrer">在 GitHub 打开</a>`
              : ""
          }
        </div>
      </div>`;
  }

  function syncPdfMoreWrap(host = $("#readerCanvasHost")) {
    if (!host) return;
    const moreWrap = host.querySelector(".pdf-more-wrap");
    if (!moreWrap) return;
    const remaining = Math.max(0, pdfTotalPages - renderedPages.size);
    if (renderedPages.size >= pdfTotalPages || pdfRenderedPages >= pdfTotalPages || remaining <= 0) {
      moreWrap.remove();
      return;
    }
    const moreBtn = moreWrap.querySelector("button");
    if (moreBtn && !moreBtn.disabled) {
      moreBtn.textContent = `继续渲染剩余 ${remaining} 页`;
    }
  }

  function renderPdfPages(token, startPage, endPage, stackEl) {
    const job = async () => {
      if (!pdfDoc || token !== renderSeq || !stackEl || !stackEl.isConnected) return;
      const host = $("#readerCanvasHost");
      const from = Math.max(1, Math.floor(Number(startPage) || 1));
      const to = Math.min(pdfTotalPages, Math.floor(Number(endPage) || from));
      if (to < from) {
        syncPdfMoreWrap(host);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      for (let p = from; p <= to; p++) {
        if (token !== renderSeq || !pdfDoc || !stackEl.isConnected) return;
        if (renderedPages.has(p) || renderingPages.has(p)) continue;
        if (stackEl.querySelector(`.pdf-page-sheet[data-page="${p}"]`)) {
          renderedPages.add(p);
          pdfRenderedPages = Math.max(pdfRenderedPages, p);
          continue;
        }
        renderingPages.add(p);
        let sheet = null;
        let renderTask = null;
        try {
          let page;
          try {
            page = await pdfDoc.getPage(p);
          } catch (err) {
            if (token !== renderSeq || isRenderCancelledError(err)) return;
            throw err;
          }
          if (token !== renderSeq || !pdfDoc || !stackEl.isConnected) return;

          const viewport = page.getViewport({ scale: pdfScale });
          sheet = document.createElement("figure");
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
          insertSheetInOrder(stackEl, sheet, p, "page");

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            renderTask = page.render({ canvasContext: ctx, viewport });
            activeRenderTasks.add(renderTask);
            try {
              await renderTask.promise;
            } catch (err) {
              if (token !== renderSeq || isRenderCancelledError(err)) {
                sheet.remove();
                return;
              }
              throw err;
            } finally {
              activeRenderTasks.delete(renderTask);
            }
          }
          if (token !== renderSeq || !pdfDoc || !stackEl.isConnected) {
            sheet.remove();
            return;
          }
          renderedPages.add(p);
          pdfRenderedPages = Math.max(pdfRenderedPages, p);
          onAttachPdfPage?.(sheet, p);
          pageObserver?.observe(sheet);
        } finally {
          renderingPages.delete(p);
        }
      }
      if (token === renderSeq) {
        syncPdfMoreWrap(host);
      }
    };

    const next = renderQueue.then(job, job);
    renderQueue = next.catch(() => {});
    return next;
  }

  function renderOfficePdfBar(host, token) {
    if (!activeOfficePreview || !host) return;
    const { file, ext } = activeOfficePreview;
    const safeRawDownload = safeExternalUrl(file.rawUrl, { allowBlob: true });
    const bar = document.createElement("div");
    bar.className = "reader-office-pdf-bar";
    bar.innerHTML = `
      <span class="reader-office-pdf-msg">已启用高清 PDF 极速预览（支持批注 / 跳页 / 框选问 AI 与错题本）</span>
      <div class="reader-office-pdf-actions">
        ${
          safeRawDownload
            ? `<a class="btn-soft btn-xs" href="${escHtml(safeRawDownload)}" target="_blank" rel="noopener noreferrer" download="${escHtml(file.name)}">下载原文件</a>`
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
    const savedPage = Math.max(1, Math.min(pdfTotalPages, pendingJumpPage || pdfCurrentPage || 1));

    cancelRenderTasks(activeRenderTasks);
    renderedPages.clear();
    renderingPages.clear();
    renderQueue = Promise.resolve();

    pendingJumpPage = savedPage;
    isRestoringInitialPage = true;
    suppressObserverUntil = performance.now() + 900;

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
        if (token !== renderSeq || isRestoringInitialPage || performance.now() < suppressObserverUntil) {
          return;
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
    try {
      await renderPdfPages(token, 1, initialBatch, stack);
    } catch (err) {
      if (token !== renderSeq || isRenderCancelledError(err)) return;
      throw err;
    }
    if (token !== renderSeq) return;

    const targetPage = Math.max(1, Math.min(pdfTotalPages, pendingJumpPage || savedPage));
    pdfCurrentPage = targetPage;
    rememberPage(currentFile, pdfCurrentPage);
    if (targetPage > 1) {
      const targetSheet = host.querySelector(`.pdf-page-sheet[data-page="${targetPage}"]`);
      if (targetSheet) {
        targetSheet.scrollIntoView({ behavior: "instant", block: "start" });
      }
    }
    suppressObserverUntil = performance.now() + 900;
    isRestoringInitialPage = false;
    const restoredTarget = targetPage;
    window.setTimeout(() => {
      if (token === renderSeq && pendingJumpPage === restoredTarget) {
        pendingJumpPage = 0;
      }
    }, 920);

    if (renderedPages.size < pdfTotalPages) {
      const moreWrap = document.createElement("div");
      moreWrap.className = "pdf-more-wrap";
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "btn-soft";
      const updateMoreText = () => {
        const left = Math.max(0, pdfTotalPages - renderedPages.size);
        moreBtn.textContent = `继续渲染剩余 ${left} 页`;
      };
      updateMoreText();
      moreBtn.addEventListener("click", async () => {
        if (token !== renderSeq) return;
        moreBtn.disabled = true;
        moreBtn.textContent = "正在渲染页面…";
        const nextEnd = Math.min(pdfTotalPages, Math.max(pdfRenderedPages, renderedPages.size) + 12);
        try {
          await renderPdfPages(token, 1, nextEnd, stack);
        } catch (err) {
          if (token !== renderSeq || isRenderCancelledError(err)) return;
        }
        if (token !== renderSeq) return;
        if (renderedPages.size >= pdfTotalPages) {
          moreWrap.remove();
        } else {
          moreBtn.disabled = false;
          updateMoreText();
        }
      });
      moreWrap.appendChild(moreBtn);
      host.appendChild(moreWrap);
    }

    syncPdfMoreWrap(host);
    updatePdfToolbar();
  }

  async function computeFitScale() {
    if (!pdfDoc) return 1;
    const host = $("#readerCanvasHost");
    const stage = $("#readerStage");
    let page1;
    try {
      page1 = await pdfDoc.getPage(1);
    } catch (err) {
      if (isRenderCancelledError(err)) return pdfScale || 1;
      throw err;
    }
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
    const targetInitialPage = Math.max(1, Math.floor(Number(initialPage) || 1));
    pendingJumpPage = targetInitialPage;
    suppressObserverUntil = performance.now() + 900;
    setLoading(true, activeOfficePreview ? "正在加载高清 PDF 极速预览…" : "正在加载 PDF 引擎与文档页面…");

    try {
      const pdfjsLib = await ensurePdfJs();
      if (token !== renderSeq) return false;

      const urls = Array.isArray(overrideUrls) && overrideUrls.length
        ? prioritizeCandidateUrls(overrideUrls, file)
        : getCandidateUrls(file);
      if (!urls.length) throw new Error("PDF URL unavailable");

      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      activeFetchController = ctrl;
      const pdfBytes = await fetchBinaryWithFallback(urls, {
        file,
        signal: ctrl?.signal || null,
        shouldAbort: () => token !== renderSeq,
        verifyPdfMagic: true,
      });
      if (activeFetchController === ctrl) activeFetchController = null;
      if (token !== renderSeq) return false;

      const loadingTask = pdfjsLib.getDocument({
        data: pdfBytes,
        withCredentials: false,
        isEvalSupported: false,
        cMapUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/",
      });
      const doc = await loadingTask.promise;
      if (token !== renderSeq) {
        try {
          doc.destroy();
        } catch {
          // ignore
        }
        return false;
      }

      pdfDoc = doc;
      pdfTotalPages = doc.numPages || 1;
      pdfCurrentPage = Math.max(1, Math.min(pdfTotalPages, targetInitialPage));
      pendingJumpPage = pdfCurrentPage;
      suppressObserverUntil = performance.now() + 900;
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
      if (token !== renderSeq || isRenderCancelledError(err)) return false;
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
    let page1;
    try {
      page1 = await twinPdfDoc.getPage(1);
    } catch (err) {
      if (isRenderCancelledError(err)) return twinScale || 1;
      throw err;
    }
    const vp = page1.getViewport({ scale: 1 });
    const availW = Math.max(200, (body?.clientWidth || Math.floor((stage?.clientWidth || 960) / 2)) - 28);
    return Math.max(0.42, Math.min(1.85, availW / vp.width));
  }

  function syncTwinMoreWrap(body = $("#readerTwinBody")) {
    if (!body) return;
    const moreWrap = body.querySelector(".twin-lazy-sentinel");
    if (!moreWrap) return;
    const remaining = Math.max(0, twinTotalPages - twinRenderedPageSet.size);
    if (twinRenderedPageSet.size >= twinTotalPages || twinRenderedPages >= twinTotalPages || remaining <= 0) {
      twinLazyObserver?.disconnect();
      twinLazyObserver = null;
      moreWrap.remove();
      return;
    }
    const moreBtn = moreWrap.querySelector("button");
    if (moreBtn && !moreBtn.disabled) {
      moreBtn.textContent = `继续渲染剩余 ${remaining} 页`;
    }
  }

  function renderTwinPages(token, startPage, endPage, stackEl) {
    const job = async () => {
      if (!twinPdfDoc || token !== twinRenderSeq || !stackEl || !stackEl.isConnected) return;
      const body = $("#readerTwinBody");
      const from = Math.max(1, Math.floor(Number(startPage) || 1));
      const to = Math.min(twinTotalPages, Math.floor(Number(endPage) || from));
      if (to < from) {
        syncTwinMoreWrap(body);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      for (let p = from; p <= to; p++) {
        if (token !== twinRenderSeq || !twinPdfDoc || !stackEl.isConnected) return;
        if (twinRenderedPageSet.has(p) || twinRenderingPageSet.has(p)) continue;
        if (stackEl.querySelector(`.twin-page-sheet[data-twin-page="${p}"]`)) {
          twinRenderedPageSet.add(p);
          twinRenderedPages = Math.max(twinRenderedPages, p);
          continue;
        }
        twinRenderingPageSet.add(p);
        let sheet = null;
        let renderTask = null;
        try {
          let page;
          try {
            page = await twinPdfDoc.getPage(p);
          } catch (err) {
            if (token !== twinRenderSeq || isRenderCancelledError(err)) return;
            throw err;
          }
          if (token !== twinRenderSeq || !twinPdfDoc || !stackEl.isConnected) return;

          const viewport = page.getViewport({ scale: twinScale });
          sheet = document.createElement("figure");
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
          insertSheetInOrder(stackEl, sheet, p, "twinPage");

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            renderTask = page.render({ canvasContext: ctx, viewport });
            activeTwinRenderTasks.add(renderTask);
            try {
              await renderTask.promise;
            } catch (err) {
              if (token !== twinRenderSeq || isRenderCancelledError(err)) {
                sheet.remove();
                return;
              }
              throw err;
            } finally {
              activeTwinRenderTasks.delete(renderTask);
            }
          }
          if (token !== twinRenderSeq || !twinPdfDoc || !stackEl.isConnected) {
            sheet.remove();
            return;
          }
          twinRenderedPageSet.add(p);
          twinRenderedPages = Math.max(twinRenderedPages, p);
          twinPageObserver?.observe(sheet);
        } finally {
          twinRenderingPageSet.delete(p);
        }
      }
      if (token === twinRenderSeq) {
        syncTwinMoreWrap(body);
      }
    };

    const next = twinRenderQueue.then(job, job);
    twinRenderQueue = next.catch(() => {});
    return next;
  }

  async function rebuildTwinCanvas(token) {
    const body = $("#readerTwinBody");
    if (!body || !twinPdfDoc || token !== twinRenderSeq) return;
    const savedPage = Math.max(1, Math.min(twinTotalPages, twinPendingJumpPage || twinCurrentPage || 1));

    cancelRenderTasks(activeTwinRenderTasks);
    twinRenderedPageSet.clear();
    twinRenderingPageSet.clear();
    twinRenderQueue = Promise.resolve();

    twinPendingJumpPage = savedPage;
    twinIsRestoringInitialPage = true;
    twinSuppressObserverUntil = performance.now() + 900;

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
        if (token !== twinRenderSeq || twinIsRestoringInitialPage || performance.now() < twinSuppressObserverUntil) {
          return;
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
    try {
      await renderTwinPages(token, 1, initialBatch, stack);
    } catch (err) {
      if (token !== twinRenderSeq || isRenderCancelledError(err)) return;
      throw err;
    }
    if (token !== twinRenderSeq) return;

    const targetPage = Math.max(1, Math.min(twinTotalPages, twinPendingJumpPage || savedPage));
    twinCurrentPage = targetPage;
    rememberPage(twinFile, twinCurrentPage);
    if (targetPage > 1) {
      body.querySelector(`.twin-page-sheet[data-twin-page="${targetPage}"]`)?.scrollIntoView({ behavior: "instant", block: "start" });
    }
    twinSuppressObserverUntil = performance.now() + 900;
    twinIsRestoringInitialPage = false;
    const restoredTwinTarget = targetPage;
    window.setTimeout(() => {
      if (token === twinRenderSeq && twinPendingJumpPage === restoredTwinTarget) {
        twinPendingJumpPage = 0;
      }
    }, 920);

    if (twinRenderedPageSet.size < twinTotalPages) {
      const moreWrap = document.createElement("div");
      moreWrap.className = "pdf-more-wrap twin-lazy-sentinel";
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "btn-soft btn-xs";
      let loadingMore = false;

      const updateMoreText = () => {
        const left = Math.max(0, twinTotalPages - twinRenderedPageSet.size);
        moreBtn.textContent = `继续渲染剩余 ${left} 页`;
      };
      const loadNextBatch = async () => {
        if (loadingMore || token !== twinRenderSeq || twinRenderedPageSet.size >= twinTotalPages) return;
        loadingMore = true;
        moreBtn.disabled = true;
        moreBtn.textContent = "正在渲染页面…";
        try {
          const nextEnd = Math.min(twinTotalPages, Math.max(twinRenderedPages, twinRenderedPageSet.size) + 6);
          await renderTwinPages(token, 1, nextEnd, stack);
          if (token !== twinRenderSeq) return;
          if (twinRenderedPageSet.size >= twinTotalPages) {
            twinLazyObserver?.disconnect();
            twinLazyObserver = null;
            moreWrap.remove();
          } else {
            moreBtn.disabled = false;
            updateMoreText();
          }
        } catch (err) {
          if (token !== twinRenderSeq || isRenderCancelledError(err)) return;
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

    syncTwinMoreWrap(body);
    updateTwinToolbar();
  }

  async function scrollTwinToPage(targetPage) {
    if (!twinPdfDoc) return;
    const p = Math.max(1, Math.min(twinTotalPages, Number(targetPage) || 1));
    const token = twinRenderSeq;
    twinPendingJumpPage = p;
    twinSuppressObserverUntil = performance.now() + 900;
    twinCurrentPage = p;
    rememberPage(twinFile, twinCurrentPage);
    updateTwinToolbar();

    const body = $("#readerTwinBody");
    const stack = body?.querySelector(".twin-pages-stack");
    if (!twinRenderedPageSet.has(p) && stack) {
      try {
        await renderTwinPages(token, 1, p, stack);
      } catch (err) {
        if (token !== twinRenderSeq || isRenderCancelledError(err)) return;
        throw err;
      }
      if (token !== twinRenderSeq) return;
      syncTwinMoreWrap(body);
    }
    twinSuppressObserverUntil = performance.now() + 900;
    body?.querySelector(`.twin-page-sheet[data-twin-page="${p}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      if (token === twinRenderSeq && twinPendingJumpPage === p) {
        twinPendingJumpPage = 0;
      }
    }, 920);
  }

  async function refitPrimaryPdfAfterLayout() {
    if (!pdfDoc) return;
    const token = renderSeq;
    await new Promise((r) => {
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => r());
      else window.setTimeout(r, 16);
    });
    if (token !== renderSeq || !pdfDoc) return;
    try {
      const nextScale = await computeFitScale();
      if (token !== renderSeq || !pdfDoc) return;
      pdfScale = nextScale;
      const rebuildToken = ++renderSeq;
      await rebuildPdfCanvas(rebuildToken);
    } catch (err) {
      if (!isRenderCancelledError(err)) {
        console.warn("[AIAADC Reader] Refit primary PDF error:", err);
      }
    }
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
      try {
        await rebuildTwinCanvas(zoomToken);
      } catch (err) {
        if (!isRenderCancelledError(err)) console.warn("[AIAADC Reader] Twin zoom out failed:", err);
      }
    });
    pane.querySelector("#twinZoomInBtn")?.addEventListener("click", async () => {
      if (!twinPdfDoc) return;
      twinScale = Math.min(2.2, Number((twinScale + 0.15).toFixed(2)));
      updateTwinToolbar();
      const zoomToken = ++twinRenderSeq;
      try {
        await rebuildTwinCanvas(zoomToken);
      } catch (err) {
        if (!isRenderCancelledError(err)) console.warn("[AIAADC Reader] Twin zoom in failed:", err);
      }
    });
    pane.querySelector("#twinSwapBtn")?.addEventListener("click", () => {
      stage.classList.toggle("is-split-swapped");
    });
    pane.querySelector("#twinCloseBtn")?.addEventListener("click", () => {
      exitSplitCompare({ refit: true });
    });

    // Observe #readerTwinPane width changes (e.g., side drawer toggle / rail toggle / window resize) and auto-refit
    if (typeof ResizeObserver !== "undefined") {
      twinLastObservedWidth = Math.round(pane.clientWidth || 0);
      twinResizeObserver = new ResizeObserver(() => {
        if (!splitCompareActive || !twinPdfDoc || !pane.isConnected) return;
        const curW = Math.round(pane.clientWidth || 0);
        if (curW < 120) return;
        if (twinLastObservedWidth === 0) {
          twinLastObservedWidth = curW;
          return;
        }
        if (Math.abs(curW - twinLastObservedWidth) < 12) return;
        if (twinResizeTimer != null) window.clearTimeout(twinResizeTimer);
        twinResizeTimer = window.setTimeout(async () => {
          twinResizeTimer = null;
          if (!splitCompareActive || !twinPdfDoc || !pane.isConnected) return;
          const latestW = Math.round(pane.clientWidth || 0);
          if (latestW < 120 || Math.abs(latestW - twinLastObservedWidth) < 12) return;
          twinLastObservedWidth = latestW;
          try {
            const nextScale = await computeTwinFitScale();
            if (!splitCompareActive || !twinPdfDoc || !pane.isConnected) return;
            if (Math.abs(nextScale - twinScale) < 0.02) return;
            twinScale = nextScale;
            updateTwinToolbar();
            const resizeToken = ++twinRenderSeq;
            await rebuildTwinCanvas(resizeToken);
          } catch (err) {
            if (!isRenderCancelledError(err)) {
              console.warn("[AIAADC Reader] Twin auto-refit failed:", err);
            }
          }
        }, 160);
      });
      twinResizeObserver.observe(pane);
    }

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
        const previewUrls = normalizePreviewUrls(previewInfo, pair.counterpart);
        if (previewUrls.length) urls = previewUrls;
      }
      if (!urls.length) throw new Error("Twin PDF URL unavailable");

      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      twinFetchController = ctrl;
      const pdfBytes = await fetchBinaryWithFallback(urls, {
        file: pair.counterpart,
        signal: ctrl?.signal || null,
        shouldAbort: () => token !== twinRenderSeq,
        verifyPdfMagic: true,
      });
      if (twinFetchController === ctrl) twinFetchController = null;
      if (token !== twinRenderSeq) return;

      const loadingTask = pdfjsLib.getDocument({
        data: pdfBytes,
        withCredentials: false,
        isEvalSupported: false,
        cMapUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/",
      });
      const doc = await loadingTask.promise;
      if (token !== twinRenderSeq) {
        try {
          doc.destroy();
        } catch {
          // ignore
        }
        return;
      }

      twinPdfDoc = doc;
      twinTotalPages = doc.numPages || 1;
      const remembered = pageMemory.get(getFileMemoryKey(pair.counterpart));
      twinCurrentPage = Math.max(1, Math.min(twinTotalPages, Number(remembered) || 1));
      twinPendingJumpPage = twinCurrentPage;
      twinSuppressObserverUntil = performance.now() + 900;
      twinScale = await computeTwinFitScale();
      if (token !== twinRenderSeq) return;

      twinLastObservedWidth = Math.round(pane.clientWidth || 0);
      updateTwinToolbar();
      await rebuildTwinCanvas(token);
    } catch (err) {
      if (token !== twinRenderSeq || isRenderCancelledError(err)) return;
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
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      activeFetchController = ctrl;
      const [marked, rawText] = await Promise.all([
        ensureMarked(),
        fetchTextWithFallback(file, { signal: ctrl?.signal || null, shouldAbort: () => token !== renderSeq }),
      ]);
      if (activeFetchController === ctrl) activeFetchController = null;
      if (token !== renderSeq) return;

      const mathInfo = protectMarkdownMath(rawText);
      const parsedHtml = marked.parse(mathInfo.text, { gfm: true, breaks: true });
      const cleanHtml = restoreMarkdownMathHtml(sanitizeHtml(parsedHtml, file), mathInfo);

      setLoading(false);
      host.innerHTML = `
        <div class="reader-doc-bar">
          <span class="chip chip-neutral">Markdown 文档</span>
          <button type="button" class="btn-soft btn-xs" id="readerCopySourceBtn">复制 Markdown 源码</button>
        </div>
        <article class="reader-prose">${cleanHtml}</article>`;

      const proseEl = host.querySelector(".reader-prose");
      if (proseEl) {
        // Attach programmatic jsDelivr fallback for rewritten repo-relative images (zero inline onerror)
        proseEl.querySelectorAll("img[data-fallback-src]").forEach((img) => {
          img.addEventListener("error", () => {
            if (img.dataset.fallbackTried === "1") return;
            const fb = safeExternalUrl(img.dataset.fallbackSrc);
            if (!fb) return;
            img.dataset.fallbackTried = "1";
            img.src = fb;
          });
        });

        // Index headings for reliable in-document #anchor smooth scrolling
        const slugCounts = new Map();
        const headingEntries = [];
        proseEl.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((h) => {
          const rawTxt = (h.textContent || "").trim();
          const baseSlug = slugifyHeading(rawTxt);
          if (baseSlug) {
            const count = slugCounts.get(baseSlug) || 0;
            slugCounts.set(baseSlug, count + 1);
            const uniqueSlug = count === 0 ? baseSlug : `${baseSlug}-${count}`;
            h.dataset.mdSlug = uniqueSlug;
          }
          headingEntries.push({
            el: h,
            slug: h.dataset.mdSlug || "",
            baseSlug,
            anchor: (h.dataset.mdAnchor || "").trim().toLowerCase(),
            textLower: rawTxt.toLowerCase(),
          });
        });

        proseEl.addEventListener("click", (e) => {
          const link = e.target?.closest?.('a[href^="#"]');
          if (!link || !proseEl.contains(link)) return;
          const rawHref = link.getAttribute("href") || "";
          if (!rawHref.startsWith("#")) return;
          e.preventDefault();
          const rawHash = rawHref.slice(1);
          if (!rawHash) {
            host.scrollTo?.({ top: 0, behavior: "smooth" });
            $("#readerStage")?.scrollTo?.({ top: 0, behavior: "smooth" });
            return;
          }
          let decoded = rawHash;
          try {
            decoded = decodeURIComponent(rawHash);
          } catch {
            decoded = rawHash;
          }
          const decodedTrim = decoded.trim();
          const decodedLower = decodedTrim.toLowerCase();
          const targetSlug = slugifyHeading(decodedTrim);

          let targetEl = null;
          for (const item of headingEntries) {
            if (
              (item.anchor && item.anchor === decodedLower) ||
              (item.slug && (item.slug === decodedLower || item.slug === targetSlug)) ||
              (item.baseSlug && item.baseSlug === targetSlug) ||
              (item.textLower && item.textLower === decodedLower)
            ) {
              targetEl = item.el;
              break;
            }
          }
          if (!targetEl) {
            proseEl.querySelectorAll("[data-md-anchor]").forEach((cand) => {
              if (!targetEl && (cand.dataset.mdAnchor || "").trim().toLowerCase() === decodedLower) {
                targetEl = cand;
              }
            });
          }
          if (!targetEl && targetSlug) {
            for (const item of headingEntries) {
              if (item.baseSlug && item.baseSlug.includes(targetSlug)) {
                targetEl = item.el;
                break;
              }
            }
          }
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        });

        // On-demand KaTeX math rendering (non-blocking, 5s timeout, safe offline degradation)
        if (mathInfo.hasMath) {
          ensureKatex()
            .then((renderMathInElement) => {
              if (token !== renderSeq || !proseEl.isConnected) return;
              try {
                renderMathInElement(proseEl, {
                  delimiters: [
                    { left: "$$", right: "$$", display: true },
                    { left: "$", right: "$", display: false },
                    { left: "\\(", right: "\\)", display: false },
                    { left: "\\[", right: "\\]", display: true },
                  ],
                  throwOnError: false,
                  strict: false,
                  trust: false,
                  ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code"],
                });
              } catch (renderErr) {
                console.warn("[AIAADC Reader] KaTeX render skipped:", renderErr);
              }
            })
            .catch(() => {
              // Offline or CDN timeout: keep raw LaTeX text cleanly visible
            });
        }
      }

      $("#readerCopySourceBtn")?.addEventListener("click", () => {
        copyText?.(rawText, "已复制 Markdown 源码");
      });
    } catch (err) {
      if (token !== renderSeq || isRenderCancelledError(err)) return;
      console.warn("[AIAADC Reader] Markdown load error:", err);
      setLoading(false);
      renderFallbackCard(host, file, "Markdown 文档加载失败", "请检查网络连接，或直接前往 GitHub 查看原始内容。");
    }
  }

  async function openCode(file, ext, token) {
    const host = $("#readerCanvasHost");
    if (!host) return;
    setLoading(true, "正在加载文本 / 代码内容…");

    try {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      activeFetchController = ctrl;
      const rawText = await fetchTextWithFallback(file, { signal: ctrl?.signal || null, shouldAbort: () => token !== renderSeq });
      if (activeFetchController === ctrl) activeFetchController = null;
      if (token !== renderSeq) return;

      const lines = rawText.replace(/\r\n/g, "\n").split("\n");
      const lexState = { blockComment: null, multiQuote: null, texDisplayMath: false };
      const lineRows = lines
        .map((line, idx) => {
          const highlighted = highlightCodeLine(line, ext, lexState);
          return `<tr><td class="code-line-num">${idx + 1}</td><td class="code-line">${highlighted || " "}</td></tr>`;
        })
        .join("");

      setLoading(false);
      host.innerHTML = `
        <div class="reader-doc-bar">
          <span class="chip chip-neutral">${escHtml((ext || "TEXT").toUpperCase())} · ${lines.length} 行</span>
          <div class="reader-code-actions">
            <button type="button" class="btn-soft btn-xs" id="readerCodeWrapBtn" aria-pressed="false" title="切换代码自动换行">自动换行</button>
            <button type="button" class="btn-soft btn-xs" id="readerCopyCodeBtn" title="复制全部代码源码">复制代码</button>
          </div>
        </div>
        <div class="reader-code-view">
          <table class="reader-code-table" aria-label="${escHtml(file.name || "代码预览")}">
            <tbody>${lineRows}</tbody>
          </table>
        </div>`;

      const wrapBtn = $("#readerCodeWrapBtn");
      const codeTable = host.querySelector(".reader-code-table");
      wrapBtn?.addEventListener("click", () => {
        if (!codeTable) return;
        const wrapped = codeTable.classList.toggle("is-wrap");
        wrapBtn.classList.toggle("is-active", wrapped);
        wrapBtn.setAttribute("aria-pressed", String(wrapped));
        wrapBtn.textContent = wrapped ? "取消换行" : "自动换行";
      });

      $("#readerCopyCodeBtn")?.addEventListener("click", () => {
        copyText?.(rawText, "已复制代码内容");
      });
    } catch (err) {
      if (token !== renderSeq || isRenderCancelledError(err)) return;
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
    const candidates = getCandidateUrls(file);
    const imgSrc = candidates[0] || safeExternalUrl(file.rawUrl, { allowBlob: true }) || file.rawUrl || "";
    const fallbackSrc = candidates[1] || "";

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

    const imgEl = $("#readerImageEl");
    if (imgEl) {
      imgEl.style.flex = "none";
      imgEl.style.maxWidth = "none";
      if (fallbackSrc) {
        imgEl.addEventListener("error", () => {
          if (imgEl.dataset.fallbackTried === "1") return;
          imgEl.dataset.fallbackTried = "1";
          imgEl.src = fallbackSrc;
        });
      }
    }

    const computeBaseImgWidth = (img) => {
      const imgStage = host.querySelector(".reader-image-stage");
      const hostW = host.clientWidth || $("#readerStage")?.clientWidth || 800;
      const hostMax = Math.max(200, Math.floor(hostW - 36));
      let stageInnerMax = hostMax;
      if (imgStage && imgStage.clientWidth > 0) {
        const cs = typeof window !== "undefined" && typeof window.getComputedStyle === "function"
          ? window.getComputedStyle(imgStage)
          : null;
        const padX = cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 40;
        stageInnerMax = Math.max(200, Math.floor(imgStage.clientWidth - padX - 4));
      }
      const fitCap = Math.max(200, Math.min(hostMax, stageInnerMax));
      return Math.min(img.naturalWidth || fitCap, fitCap);
    };

    const applyImgZoom = () => {
      const img = $("#readerImageEl");
      const lbl = $("#imgZoomLabel");
      if (img) {
        const baseW = img.dataset.baseW ? Number(img.dataset.baseW) : computeBaseImgWidth(img);
        img.dataset.baseW = String(baseW);
        img.style.flex = "none";
        img.style.maxWidth = "none";
        img.style.width = `${Math.max(120, Math.round(baseW * imageZoom))}px`;
        img.style.height = "auto";
        img.style.transform = "none";
      }
      if (lbl) lbl.textContent = `${Math.round(imageZoom * 100)}%`;
    };
    const initImgSize = () => {
      const img = $("#readerImageEl");
      if (!img) return;
      img.dataset.baseW = String(computeBaseImgWidth(img));
      applyImgZoom();
    };
    if (imgEl) {
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        initImgSize();
      } else {
        imgEl.addEventListener("load", initImgSize, { once: true });
      }
    }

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
          <a class="btn-soft btn-xs" id="officeOpenNewTab" href="${escHtml(msUrl)}" target="_blank" rel="noopener noreferrer">新标签打开</a>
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
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      ></iframe>`;
    const officeHint = $("#officeHintText");
    let activeEngine = "ms";
    window.setTimeout(() => {
      if (currentFile === file && officeHint) {
        officeHint.textContent =
          activeEngine === "google"
            ? "若 Google 文档预览空白或加载较慢，可切回「高清 PDF 预览」或点右上角「下载」本地打开"
            : "若画面仍空白或加载较慢，请点右上角「下载」本地打开或切换「Google 文档预览」";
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
      activeEngine = "ms";
      if (frame) frame.src = msUrl;
      if (newTabLink) newTabLink.href = msUrl;
      msBtn.classList.add("is-active");
      ggBtn?.classList.remove("is-active");
      if (officeHint) {
        officeHint.textContent = "正在连接微软在线预览服务，若 10 秒内空白可点「下载」或切换「Google 文档预览」";
      }
    });
    ggBtn?.addEventListener("click", () => {
      activeEngine = "google";
      if (frame) frame.src = ggUrl;
      if (newTabLink) newTabLink.href = ggUrl;
      ggBtn.classList.add("is-active");
      msBtn?.classList.remove("is-active");
      if (officeHint) {
        officeHint.textContent = hasSavedPreview
          ? "正在加载 Google 文档预览，若空白或较慢可点「切回高清 PDF 预览」或「下载」本地查看"
          : "正在加载 Google 文档预览，若空白或较慢可切回「微软 Office 预览」或「下载」本地查看";
      }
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
    if (ext === "pdf" || OFFICE_PREVIEW_EXTS.has(ext)) {
      pendingJumpPage = resolvedInitialPage;
      suppressObserverUntil = performance.now() + 900;
    }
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

    const safeRawHref = ext !== "project" ? safeExternalUrl(file.rawUrl, { allowBlob: true }) : "";
    const safeGhHref = safeExternalUrl(file.viewUrl);

    if (dlBtn) {
      const hasDownload = Boolean(safeRawHref);
      dlBtn.hidden = !hasDownload;
      if (hasDownload) {
        dlBtn.href = safeRawHref;
        dlBtn.setAttribute("download", file.name || "download");
      }
    }

    if (ghBtn) {
      const hasGh = Boolean(safeGhHref);
      ghBtn.hidden = !hasGh;
      if (hasGh) {
        ghBtn.href = safeGhHref;
        ghBtn.setAttribute("rel", "noopener noreferrer");
      }
    }

    const mDlBtn = $("#mSheetDownloadBtn");
    if (mDlBtn) {
      const hasDownload = Boolean(safeRawHref);
      mDlBtn.hidden = !hasDownload;
      if (hasDownload) {
        mDlBtn.href = safeRawHref;
        mDlBtn.setAttribute("download", file.name || "download");
      }
    }
    const mGhBtn = $("#mSheetGithubBtn");
    if (mGhBtn) {
      const hasGh = Boolean(safeGhHref);
      mGhBtn.hidden = !hasGh;
      if (hasGh) {
        mGhBtn.href = safeGhHref;
        mGhBtn.setAttribute("rel", "noopener noreferrer");
      }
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
      const previewUrls = normalizePreviewUrls(previewInfo, file);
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
      await openCode(file, ext, token);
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
    if (pdfDoc && typeof window !== "undefined" && window.innerWidth >= 960) {
      window.setTimeout(() => {
        if (pdfDoc) refitPrimaryPdfAfterLayout();
      }, 80);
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
  function goPrevPdfPage() {
    if (!pdfDoc || pdfCurrentPage <= 1 || isJumping) return;
    const prevPg = pdfCurrentPage - 1;
    const token = renderSeq;
    pendingJumpPage = prevPg;
    suppressObserverUntil = performance.now() + 900;
    pdfCurrentPage = prevPg;
    rememberPage(currentFile, pdfCurrentPage);
    updatePdfToolbar();
    onPageChange?.(pdfCurrentPage);
    $("#readerCanvasHost")
      ?.querySelector(`.pdf-page-sheet[data-page="${pdfCurrentPage}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      if (token === renderSeq && pendingJumpPage === prevPg) pendingJumpPage = 0;
    }, 920);
  }

  async function goNextPdfPage() {
    if (!pdfDoc || pdfCurrentPage >= pdfTotalPages || isJumping) return;
    const nextPg = pdfCurrentPage + 1;
    const token = renderSeq;
    isJumping = true;
    try {
      pendingJumpPage = nextPg;
      suppressObserverUntil = performance.now() + 900;
      const host = $("#readerCanvasHost");
      let sheet = host?.querySelector(`.pdf-page-sheet[data-page="${nextPg}"]`);
      if (!sheet && !renderedPages.has(nextPg)) {
        const stack = host?.querySelector(".pdf-pages-stack");
        if (stack) {
          try {
            await renderPdfPages(token, 1, Math.min(pdfTotalPages, nextPg + 5), stack);
          } catch (err) {
            if (token !== renderSeq || isRenderCancelledError(err)) return;
            throw err;
          }
          if (token !== renderSeq) return;
          syncPdfMoreWrap(host);
          sheet = host?.querySelector(`.pdf-page-sheet[data-page="${nextPg}"]`);
        }
      }
      if (token !== renderSeq) return;
      pdfCurrentPage = nextPg;
      rememberPage(currentFile, pdfCurrentPage);
      updatePdfToolbar();
      onPageChange?.(pdfCurrentPage);
      suppressObserverUntil = performance.now() + 900;
      sheet?.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => {
        if (token === renderSeq && pendingJumpPage === nextPg) pendingJumpPage = 0;
      }, 920);
    } finally {
      isJumping = false;
    }
  }

  async function zoomOutPdf() {
    if (!pdfDoc) return;
    pdfScale = Math.max(0.42, Number((pdfScale - 0.15).toFixed(2)));
    updatePdfToolbar();
    const zoomToken = ++renderSeq;
    try {
      await rebuildPdfCanvas(zoomToken);
    } catch (err) {
      if (!isRenderCancelledError(err)) console.warn("[AIAADC Reader] Zoom out failed:", err);
    }
  }

  async function zoomInPdf() {
    if (!pdfDoc) return;
    pdfScale = Math.min(2.2, Number((pdfScale + 0.15).toFixed(2)));
    updatePdfToolbar();
    const zoomToken = ++renderSeq;
    try {
      await rebuildPdfCanvas(zoomToken);
    } catch (err) {
      if (!isRenderCancelledError(err)) console.warn("[AIAADC Reader] Zoom in failed:", err);
    }
  }

  async function fitWidthPdf() {
    if (!pdfDoc) return;
    const startSeq = renderSeq;
    try {
      const nextScale = await computeFitScale();
      if (startSeq !== renderSeq || !pdfDoc) return;
      pdfScale = nextScale;
      updatePdfToolbar();
      const zoomToken = ++renderSeq;
      await rebuildPdfCanvas(zoomToken);
    } catch (err) {
      if (!isRenderCancelledError(err)) console.warn("[AIAADC Reader] Fit width failed:", err);
    }
  }

  $("#pdfPrevBtn")?.addEventListener("click", goPrevPdfPage);
  $("#pdfNextBtn")?.addEventListener("click", goNextPdfPage);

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

  $("#pdfZoomOutBtn")?.addEventListener("click", zoomOutPdf);
  $("#pdfZoomInBtn")?.addEventListener("click", zoomInPdf);
  $("#pdfFitBtn")?.addEventListener("click", fitWidthPdf);

  function isEditableReaderTarget(el) {
    if (!el || typeof el !== "object") return false;
    const tag = String(el.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
    if (typeof el.closest === "function" && el.closest("[contenteditable='true']")) return true;
    return false;
  }

  function isReaderModalBlocking() {
    const selectors = [
      "#authModal",
      "#noteModal",
      "#wbEditorModal",
      "#wbShareModal",
      "#wbLightbox",
      "#wbReviewModal",
      "#shortcutsModal",
      "#annoExitModal",
      "#annoPinDialog",
      "#mobileReaderSheet",
      "#searchPopover",
    ];
    for (const sel of selectors) {
      const el = $(sel);
      if (el && !el.hidden) return true;
    }
    if ($("#appSidebar")?.classList.contains("is-open")) return true;
    return false;
  }

  function hasReaderTextSelection() {
    if (typeof window === "undefined" || typeof window.getSelection !== "function") return false;
    const sel = window.getSelection();
    return Boolean(sel && !sel.isCollapsed && String(sel.toString() || "").trim().length > 0);
  }

  document.addEventListener("keydown", (e) => {
    if (!document.body?.classList?.contains("is-reader-active")) return;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditingPageJump || twinIsEditingPageJump) return;
    if (isEditableReaderTarget(e.target) || isEditableReaderTarget(document.activeElement)) return;
    if (isReaderModalBlocking()) return;
    if (hasReaderTextSelection()) return;

    const targetEl = e.target && typeof e.target.closest === "function" ? e.target : null;
    if (targetEl && targetEl.closest("#readerTwinPane input, #readerTwinPane textarea, #readerTwinPane select")) {
      return;
    }

    const key = e.key;
    const code = e.code;

    if (pdfDoc) {
      if ((key === "ArrowLeft" || key === "PageUp") && !e.shiftKey) {
        e.preventDefault();
        goPrevPdfPage();
        return;
      }
      if ((key === "ArrowRight" || key === "PageDown") && !e.shiftKey) {
        e.preventDefault();
        goNextPdfPage();
        return;
      }
      if (key === "+" || key === "=" || code === "NumpadAdd") {
        e.preventDefault();
        zoomInPdf();
        return;
      }
      if ((key === "-" || code === "NumpadSubtract") && !e.shiftKey) {
        e.preventDefault();
        zoomOutPdf();
        return;
      }
      if ((key === "0" || code === "Numpad0") && !e.shiftKey) {
        e.preventDefault();
        fitWidthPdf();
        return;
      }
    } else if ($("#readerImageEl")) {
      if (key === "+" || key === "=" || code === "NumpadAdd") {
        e.preventDefault();
        $("#imgZoomInBtn")?.click();
        return;
      }
      if ((key === "-" || code === "NumpadSubtract") && !e.shiftKey) {
        e.preventDefault();
        $("#imgZoomOutBtn")?.click();
        return;
      }
      if ((key === "0" || code === "Numpad0") && !e.shiftKey) {
        e.preventDefault();
        $("#imgZoomResetBtn")?.click();
        return;
      }
    }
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
    let lastWinW = window.innerWidth;
    let winRefitTimer = null;
    window.addEventListener("resize", () => {
      if (!document.body.classList.contains("is-reader-active")) {
        lastWinW = window.innerWidth;
        return;
      }
      if (splitCompareActive && window.innerWidth < 1024) {
        exitSplitCompare({ refit: true });
      } else {
        updateTwinButtons();
      }
      if (pdfDoc && Math.abs(window.innerWidth - lastWinW) >= 80) {
        lastWinW = window.innerWidth;
        if (winRefitTimer) clearTimeout(winRefitTimer);
        winRefitTimer = setTimeout(() => {
          winRefitTimer = null;
          if (pdfDoc && document.body.classList.contains("is-reader-active")) fitWidthPdf();
        }, 260);
      }
    });
    let stageRefitTimer = null;
    window.addEventListener("aiaadc:reader-stage-resized", () => {
      if (!pdfDoc || !document.body.classList.contains("is-reader-active")) return;
      if (stageRefitTimer) clearTimeout(stageRefitTimer);
      stageRefitTimer = setTimeout(() => {
        stageRefitTimer = null;
        if (pdfDoc && document.body.classList.contains("is-reader-active")) fitWidthPdf();
      }, 220);
    });
  }

  async function scrollToPage(pageNum) {
    if (!pdfDoc) return;
    const p = Math.max(1, Math.min(pdfTotalPages, Number(pageNum) || 1));
    const token = renderSeq;
    pendingJumpPage = p;
    suppressObserverUntil = performance.now() + 900;
    pdfCurrentPage = p;
    rememberPage(currentFile, pdfCurrentPage);
    updatePdfToolbar();
    onPageChange?.(p);

    const host = $("#readerCanvasHost");
    let sheet = host?.querySelector(`.pdf-page-sheet[data-page="${p}"]`);
    if (!sheet && !renderedPages.has(p)) {
      const stack = host?.querySelector(".pdf-pages-stack");
      if (stack) {
        try {
          await renderPdfPages(token, 1, p, stack);
        } catch (err) {
          if (token !== renderSeq || isRenderCancelledError(err)) return;
          throw err;
        }
        if (token !== renderSeq) return;
        syncPdfMoreWrap(host);
        sheet = host?.querySelector(`.pdf-page-sheet[data-page="${p}"]`);
      }
    } else {
      syncPdfMoreWrap(host);
    }
    if (token !== renderSeq) return;
    suppressObserverUntil = performance.now() + 900;
    sheet?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => {
      if (token === renderSeq && pendingJumpPage === p) {
        pendingJumpPage = 0;
      }
    }, 920);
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

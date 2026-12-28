/* ==========================================================================
   AIAADC Study Portal — Wrongbook Engine, Smart Image Compressor,
   Cloud D1 Sync, Read-Only Sharing & Academic Exporters (MD / A4 PDF / JSON)
   Zero external dependencies · Pure browser & Node-testable ES Module
   ========================================================================== */

export const WB_ERROR_TAGS = Object.freeze([
  "概念不清",
  "计算粗心",
  "思路卡壳",
  "公式遗忘",
  "审题失误",
  "高频考点",
  "重点结论",
  "待二刷",
]);

export const WB_MASTERY_LABELS = Object.freeze({
  1: "完全不会",
  2: "一知半解",
  3: "基本掌握",
  4: "比较熟练",
  5: "彻底吃透",
});

export const WB_DIFFICULTY_LABELS = Object.freeze({
  1: "基础巩固",
  2: "常规中等",
  3: "综合进阶",
  4: "高频难点",
  5: "压轴难题",
});

const STORAGE_PREFIX = "aiaadc-wrongbook-v1::";
const PENDING_DEL_PREFIX = "aiaadc-wrongbook-del-v1::";
const IDB_NAME = "aiaadc-wb-media-v1";
const IDB_VERSION = 1;
const IDB_STORE = "snips";
const IDB_PTR_PREFIX = "idb://";
const STORAGE_QUOTA_ERROR_MSG = "浏览器本地存储空间不足，请先导出备份或清理部分旧图后再保存";
const PACK_FORMAT = "aiaadc-wrongbook-pack";
const PACK_VERSION = 1;

const MAX_LOCAL_ENTRIES = 300;
const MAX_SHARE_ENTRIES = 80;
const MAX_SHARE_SNAPSHOT_BYTES = Math.floor(2.45 * 1024 * 1024);
const MAX_SYNC_BATCH_COUNT = 80;
const MAX_SYNC_BATCH_BYTES = Math.floor(3.4 * 1024 * 1024);
const MAX_IMAGE_DECODED_BYTES = 450 * 1024;
const MAX_RAW_UPLOAD_BYTES = 25 * 1024 * 1024;

const DEFAULT_COMPRESS_MAX_WIDTH = 1280;
const DEFAULT_COMPRESS_MAX_HEIGHT = 1800;
const DEFAULT_COMPRESS_MAX_BYTES = 280 * 1024;
const DEFAULT_COMPRESS_QUALITY = 0.82;

const ALLOWED_SOURCE_TYPES = new Set(["pdf", "office", "image", "manual"]);
const LEGACY_KIND_MAP = {
  hard: {
    mastery: 1,
    difficulty: 4,
    tags: ["思路卡壳", "待二刷"],
    field: "thinking",
    label: "不会 / 疑问",
  },
  key: {
    mastery: 3,
    difficulty: 3,
    tags: ["重点结论", "高频考点"],
    field: "summary",
    label: "重点必背",
  },
  err: {
    mastery: 2,
    difficulty: 3,
    tags: ["审题失误"],
    field: "reflection",
    label: "勘误 / 备注",
  },
};

/* ---------- Low-Level Utilities ---------- */

const memoryStorageFallback = new Map();

function getStorage() {
  try {
    if (typeof localStorage !== "undefined" && localStorage) {
      return localStorage;
    }
  } catch (err) {
    // Browser actively blocked localStorage (e.g., strict privacy mode)
    return {
      getItem() {
        return null;
      },
      setItem() {
        throw err;
      },
      removeItem() {
        // ignore
      },
    };
  }
  return {
    getItem(k) {
      return memoryStorageFallback.has(k) ? memoryStorageFallback.get(k) : null;
    },
    setItem(k, v) {
      memoryStorageFallback.set(k, String(v));
    },
    removeItem(k) {
      memoryStorageFallback.delete(k);
    },
  };
}

function readStorageJson(key, fallback) {
  try {
    const raw = getStorage().getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, val) {
  try {
    getStorage().setItem(key, JSON.stringify(val));
    return { ok: true };
  } catch (err) {
    console.warn("[AIAADC Wrongbook] localStorage write failed:", err);
    return { ok: false, error: err };
  }
}

/* ---------- Zero-Dependency IndexedDB Media Store (aiaadc-wb-media-v1 / snips) ---------- */

let cachedIdbFactory = null;
let cachedIdbPromise = null;

function makeQuotaError(cause) {
  const err = new Error(STORAGE_QUOTA_ERROR_MSG);
  err.code = "STORAGE_QUOTA_EXCEEDED";
  if (cause) err.cause = cause;
  return err;
}

function mediaKey(scope, entryId) {
  return `${scope || "guest"}::${entryId}`;
}

function getIndexedDB() {
  try {
    if (typeof indexedDB !== "undefined" && indexedDB && typeof indexedDB.open === "function") {
      return indexedDB;
    }
  } catch {
    // Ignore restricted IndexedDB access
  }
  return null;
}

function openMediaDb() {
  const idb = getIndexedDB();
  if (!idb) {
    cachedIdbFactory = null;
    cachedIdbPromise = null;
    return Promise.resolve(null);
  }
  if (cachedIdbPromise && cachedIdbFactory === idb) {
    return cachedIdbPromise;
  }
  cachedIdbFactory = idb;
  cachedIdbPromise = new Promise((resolve) => {
    try {
      const req = idb.open(IDB_NAME, IDB_VERSION);
      if (!req) {
        cachedIdbPromise = null;
        resolve(null);
        return;
      }
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (db && (!db.objectStoreNames || !db.objectStoreNames.contains(IDB_STORE))) {
            db.createObjectStore(IDB_STORE);
          }
        } catch {
          // ignore upgrade error; handled by req.onerror if fatal
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        if (!db) {
          if (cachedIdbFactory === idb) cachedIdbPromise = null;
          resolve(null);
          return;
        }
        try {
          db.onclose = () => {
            if (cachedIdbFactory === idb) cachedIdbPromise = null;
          };
          db.onversionchange = () => {
            try {
              db.close?.();
            } catch {
              // ignore
            }
            if (cachedIdbFactory === idb) cachedIdbPromise = null;
          };
        } catch {
          // ignore on minimal mocks
        }
        resolve(db);
      };
      req.onerror = () => {
        if (cachedIdbFactory === idb) cachedIdbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        if (cachedIdbFactory === idb) cachedIdbPromise = null;
        resolve(null);
      };
    } catch {
      if (cachedIdbFactory === idb) cachedIdbPromise = null;
      resolve(null);
    }
  });
  return cachedIdbPromise;
}

async function idbPutSnips(items) {
  if (!Array.isArray(items) || !items.length) return { ok: true };
  const db = await openMediaDb();
  if (!db) return { ok: false, error: new Error("IndexedDB unavailable") };
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };
    try {
      const tx = db.transaction([IDB_STORE], "readwrite");
      const store = tx.objectStore(IDB_STORE);
      tx.oncomplete = () => finish({ ok: true });
      tx.onerror = () => finish({ ok: false, error: tx.error || new Error("IndexedDB write failed") });
      tx.onabort = () => finish({ ok: false, error: tx.error || new Error("IndexedDB write aborted") });
      for (const item of items) {
        const req = store.put(item.value, item.key);
        if (req) {
          req.onerror = () => finish({ ok: false, error: req.error || tx.error || new Error("IndexedDB put failed") });
        }
      }
    } catch (err) {
      cachedIdbPromise = null;
      finish({ ok: false, error: err });
    }
  });
}

async function idbGetSnips(keys) {
  const result = new Map();
  if (!Array.isArray(keys) || !keys.length) return { ok: true, map: result };
  const db = await openMediaDb();
  if (!db) return { ok: false, map: result };
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve({ ok, map: result });
    };
    try {
      const tx = db.transaction([IDB_STORE], "readonly");
      const store = tx.objectStore(IDB_STORE);
      tx.oncomplete = () => finish(true);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
      for (const key of keys) {
        const req = store.get(key);
        if (req) {
          req.onsuccess = () => {
            if (typeof req.result === "string" && req.result) {
              result.set(key, req.result);
            }
          };
        }
      }
    } catch {
      cachedIdbPromise = null;
      finish(false);
    }
  });
}

async function idbDeleteSnips(keys) {
  if (!Array.isArray(keys) || !keys.length) return true;
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    try {
      const tx = db.transaction([IDB_STORE], "readwrite");
      const store = tx.objectStore(IDB_STORE);
      tx.oncomplete = () => finish(true);
      tx.onerror = () => finish(false);
      tx.onabort = () => finish(false);
      for (const key of keys) {
        store.delete(key);
      }
    } catch {
      cachedIdbPromise = null;
      finish(false);
    }
  });
}

function utf8ByteLength(str) {
  const text = String(str || "");
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  return unescape(encodeURIComponent(text)).length;
}

function clampInt(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function clampFloat(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeText(raw, maxLen, multiline = false) {
  let s = String(raw ?? "");
  // Strip NUL & unsafe C0 control chars (preserve \n and \t for multiline text)
  s = multiline
    ? s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    : s.replace(/[\u0000-\u001F\u007F]+/g, " ");
  s = s.trim();
  if (s.length > maxLen) s = s.slice(0, maxLen).trimEnd();
  return s;
}

function sanitizeTags(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) list = parsed;
      } catch {
        list = [];
      }
    } else if (trimmed) {
      list = trimmed.split(/[,，、;；]+/);
    }
  }
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const clean = sanitizeText(item, 24, false);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 8) break;
  }
  return out;
}

function normalizeIsoDate(raw, fallbackIso) {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return raw.toISOString();
  }
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    const d = new Date(raw);
    if (Number.isFinite(d.getTime())) return d.toISOString();
  }
  if (typeof raw === "string" && raw.trim()) {
    const t = Date.parse(raw.trim());
    if (Number.isFinite(t)) return new Date(t).toISOString();
  }
  return fallbackIso || new Date().toISOString();
}

function isValidSafeId(id) {
  return typeof id === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(id);
}

function randomHex(bytes = 4) {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let out = "";
  for (let i = 0; i < bytes; i++) {
    out += Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, "0");
  }
  return out;
}

function generateEntryId() {
  return `wb_${Date.now().toString(36)}_${randomHex(4)}`;
}

// Fast deterministic 64-bit-ish hex hash (dual FNV-1a) for deduplication fingerprints
function fingerprintHash(input) {
  const s = String(input || "");
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (c + i) & 0xffff;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

function inferSourceType(docName, snipDataUrl) {
  const name = String(docName || "").toLowerCase();
  if (/\.pdf$/i.test(name)) return "pdf";
  if (/\.(pptx?|docx?|xlsx?|odt|odp|rtf)$/i.test(name)) return "office";
  if (/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(name)) return "image";
  if (snipDataUrl && !name) return "image";
  return name ? "pdf" : "manual";
}

function getCourseKey(entry) {
  return entry.courseRepo || entry.courseTitle || "uncategorized";
}

function getCourseLabel(entry) {
  return entry.courseTitle || entry.courseRepo || "未分类课程";
}

function safeFilename(raw, fallback = "AIAADC-错题本") {
  const cleaned = String(raw || "")
    .replace(/[\\/:*?"<>|\u0000-\u001F]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 72);
  return cleaned || fallback;
}

function formatDateTimeCN(iso) {
  const d = new Date(iso || Date.now());
  if (!Number.isFinite(d.getTime())) return "";
  try {
    return d.toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return d.toISOString().slice(0, 16).replace("T", " ");
  }
}

function formatDateStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function renderStarsText(val, max = 5) {
  const n = clampInt(val, 1, max, 1);
  return "★".repeat(n) + "☆".repeat(max - n);
}

/* ---------- HTML Escaping & Image Data URL Security ---------- */

export function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/`/g, "&#96;");
}

export function estimateDataUrlDecodedBytes(dataUrl) {
  if (typeof dataUrl !== "string") return 0;
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return 0;
  const b64 = dataUrl.slice(comma + 1).replace(/\s+/g, "");
  if (!b64) return 0;
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
}

export function sanitizeImageDataUrl(raw, maxDecodedBytes = MAX_IMAGE_DECODED_BYTES) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Strictly permit ONLY safe raster image base64 data URLs (reject svg, javascript:, http:, html, etc.)
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (!match) return "";
  const mime = match[1].toLowerCase() === "jpg" ? "jpeg" : match[1].toLowerCase();
  const b64 = match[2].replace(/\s+/g, "");
  if (!b64 || b64.length % 4 === 1) return "";
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return "";
  const decodedBytes = Math.max(0, Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0));
  if (decodedBytes <= 0 || decodedBytes > maxDecodedBytes) return "";
  return `data:image/${mime};base64,${b64}`;
}

function isCompressibleInputDataUrl(raw) {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  return /^data:image\/(png|jpeg|jpg|webp|gif|bmp|avif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed);
}

/* ---------- Data Normalization & Bidirectional Schema Mapping ---------- */

export function normalizeEntry(raw, defaults = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const nowIso = new Date().toISOString();

  const rawId = src.id ?? defaults.id;
  const id = isValidSafeId(rawId) ? rawId : generateEntryId();

  const courseRepo = sanitizeText(src.courseRepo ?? src.course_repo ?? src.repo ?? defaults.courseRepo ?? "", 120, false);
  const courseTitle = sanitizeText(
    src.courseTitle ?? src.course_title ?? src.course ?? defaults.courseTitle ?? "",
    120,
    false
  );
  const docName = sanitizeText(src.docName ?? src.doc_name ?? defaults.docName ?? "", 240, false);
  const docPath = sanitizeText(src.docPath ?? src.doc_path ?? defaults.docPath ?? "", 500, false);
  const docPage = clampInt(src.docPage ?? src.doc_page ?? src.page ?? defaults.docPage ?? 1, 1, 9999, 1);

  const snipDataUrl = sanitizeImageDataUrl(src.snipDataUrl ?? src.snip_data_url ?? defaults.snipDataUrl ?? "");

  const rawSourceType = String(src.sourceType ?? src.source_type ?? defaults.sourceType ?? "").trim().toLowerCase();
  const sourceType = ALLOWED_SOURCE_TYPES.has(rawSourceType) ? rawSourceType : inferSourceType(docName, snipDataUrl);

  const fallbackTitle = docName
    ? `${docName}${docPage > 0 ? ` · 第 ${docPage} 页` : ""}`
    : courseTitle
      ? `${courseTitle} · 错题记录`
      : "未命名错题";
  const title = sanitizeText(src.title ?? defaults.title ?? "", 160, false) || sanitizeText(fallbackTitle, 160, false);

  const mastery = clampInt(src.mastery ?? defaults.mastery ?? 2, 1, 5, 2);
  const difficulty = clampInt(src.difficulty ?? defaults.difficulty ?? 3, 1, 5, 3);
  const errorTags = sanitizeTags(src.errorTags ?? src.error_tags ?? defaults.errorTags ?? []);

  const thinking = sanitizeText(src.thinking ?? defaults.thinking ?? "", 6000, true);
  const summary = sanitizeText(src.summary ?? defaults.summary ?? "", 4000, true);
  const reflection = sanitizeText(src.reflection ?? defaults.reflection ?? "", 4000, true);
  const aiExplanation = sanitizeText(src.aiExplanation ?? src.ai_explanation ?? defaults.aiExplanation ?? "", 8000, true);

  const createdAt = normalizeIsoDate(src.createdAt ?? src.created_at ?? defaults.createdAt, nowIso);
  const updatedAt = normalizeIsoDate(src.updatedAt ?? src.updated_at ?? defaults.updatedAt, createdAt);

  return {
    id,
    courseRepo,
    courseTitle,
    docName,
    docPath,
    docPage,
    title,
    snipDataUrl,
    mastery,
    difficulty,
    errorTags,
    thinking,
    summary,
    reflection,
    aiExplanation,
    sourceType,
    createdAt,
    updatedAt,
  };
}

function cloneEntry(entry) {
  return {
    ...entry,
    errorTags: [...entry.errorTags],
  };
}

function entryToApiSnake(entry) {
  const e = normalizeEntry(entry);
  return {
    id: e.id,
    course_repo: e.courseRepo,
    course_title: e.courseTitle,
    doc_name: e.docName,
    doc_path: e.docPath,
    doc_page: e.docPage,
    title: e.title,
    snip_data_url: e.snipDataUrl,
    mastery: e.mastery,
    difficulty: e.difficulty,
    error_tags: [...e.errorTags],
    thinking: e.thinking,
    summary: e.summary,
    reflection: e.reflection,
    ai_explanation: e.aiExplanation,
    source_type: e.sourceType,
    created_at: e.createdAt,
    updated_at: e.updatedAt,
  };
}

function entryToPublicSnapshot(entry) {
  const e = normalizeEntry(entry);
  // Strictly whitelisted de-identified fields for D1 wrongbook_shares.snapshot_json
  return {
    title: e.title,
    course_repo: e.courseRepo,
    course_title: e.courseTitle,
    doc_name: e.docName,
    doc_path: e.docPath,
    doc_page: e.docPage,
    snip_data_url: e.snipDataUrl,
    mastery: e.mastery,
    difficulty: e.difficulty,
    error_tags: [...e.errorTags],
    thinking: e.thinking,
    summary: e.summary,
    reflection: e.reflection,
    ai_explanation: e.aiExplanation,
    source_type: e.sourceType,
    created_at: e.createdAt,
  };
}

function entryToPackItem(entry) {
  const e = normalizeEntry(entry);
  return {
    courseRepo: e.courseRepo,
    courseTitle: e.courseTitle,
    docName: e.docName,
    docPath: e.docPath,
    docPage: e.docPage,
    title: e.title,
    snipDataUrl: e.snipDataUrl,
    mastery: e.mastery,
    difficulty: e.difficulty,
    errorTags: [...e.errorTags],
    thinking: e.thinking,
    summary: e.summary,
    reflection: e.reflection,
    aiExplanation: e.aiExplanation,
    sourceType: e.sourceType,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

function entryContentFingerprint(entry) {
  const e = normalizeEntry(entry);
  const snipHash = e.snipDataUrl ? fingerprintHash(e.snipDataUrl.slice(0, 4096) + "::" + e.snipDataUrl.length) : "";
  return fingerprintHash(
    [
      e.courseRepo.toLowerCase(),
      e.docName.toLowerCase(),
      String(e.docPage),
      e.title.toLowerCase(),
      e.thinking.toLowerCase(),
      e.summary.toLowerCase(),
      e.reflection.toLowerCase(),
      snipHash,
    ].join("\u001F")
  );
}

function sortEntriesDefault(list) {
  return [...list].sort((a, b) => {
    const cmp = String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    if (cmp !== 0) return cmp;
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
}

/* ---------- Smart Image Compression (OffscreenCanvas / HTMLCanvasElement) ---------- */

function blobToRawDataUrl(blob) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== "undefined") {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("图片读取失败，请重试"));
      reader.readAsDataURL(blob);
      return;
    }
    if (typeof blob.arrayBuffer === "function" && typeof Buffer !== "undefined") {
      blob
        .arrayBuffer()
        .then((ab) => {
          const mime = blob.type || "image/png";
          resolve(`data:${mime};base64,${Buffer.from(ab).toString("base64")}`);
        })
        .catch(() => reject(new Error("图片读取失败，请重试")));
      return;
    }
    reject(new Error("当前环境不支持读取图片数据"));
  });
}

function dataUrlToBlob(dataUrl) {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error("无效的图片 Data URL");
  const header = dataUrl.slice(0, comma);
  const mimeMatch = /^data:([^;]+);base64$/i.exec(header);
  const mime = mimeMatch ? mimeMatch[1] : "image/png";
  const b64 = dataUrl.slice(comma + 1).replace(/\s+/g, "");
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function decodeImageForCanvas(source, isBlob) {
  if (typeof createImageBitmap === "function" && typeof OffscreenCanvas === "function") {
    try {
      const blob = isBlob ? source : dataUrlToBlob(source);
      const bitmap = await createImageBitmap(blob);
      return {
        drawable: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try {
            bitmap.close?.();
          } catch {
            // ignore
          }
        },
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  if (typeof Image === "undefined") {
    return null;
  }

  const url = isBlob ? URL.createObjectURL(source) : source;
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      resolve({
        drawable: img,
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
        cleanup: () => {
          if (isBlob && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
            try {
              URL.revokeObjectURL(url);
            } catch {
              // ignore
            }
          }
        },
      });
    };
    img.onerror = () => {
      if (isBlob && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      }
      reject(new Error("图片解码失败，请确认粘贴或选择的是有效图片"));
    };
    img.src = url;
  });
}

async function renderCanvasToDataUrl(drawable, width, height, mime, quality) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));

  if (typeof OffscreenCanvas === "function" && typeof OffscreenCanvas.prototype.convertToBlob === "function") {
    try {
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(drawable, 0, 0, w, h);
        const blob = await canvas.convertToBlob({ type: mime, quality });
        if (!blob || blob.type !== mime) return null;
        return await blobToRawDataUrl(blob);
      }
    } catch {
      // Fall back to HTMLCanvasElement
    }
  }

  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(drawable, 0, 0, w, h);
    const out = canvas.toDataURL(mime, quality);
    if (!out || !out.toLowerCase().startsWith(`data:${mime};`)) return null;
    return out;
  }

  return null;
}

async function compressDecodedImage(decoded, originalValidDataUrl, opts = {}) {
  const maxWidth = clampInt(opts.maxWidth ?? DEFAULT_COMPRESS_MAX_WIDTH, 160, 4096, DEFAULT_COMPRESS_MAX_WIDTH);
  const maxHeight = clampInt(opts.maxHeight ?? DEFAULT_COMPRESS_MAX_HEIGHT, 160, 4096, DEFAULT_COMPRESS_MAX_HEIGHT);
  const maxBytes = clampInt(opts.maxBytes ?? DEFAULT_COMPRESS_MAX_BYTES, 16 * 1024, MAX_IMAGE_DECODED_BYTES, DEFAULT_COMPRESS_MAX_BYTES);
  const startQuality = clampFloat(opts.quality ?? DEFAULT_COMPRESS_QUALITY, 0.25, 0.95, DEFAULT_COMPRESS_QUALITY);

  const withinBudget = (url) =>
    Boolean(url) &&
    url.length <= maxBytes &&
    estimateDataUrlDecodedBytes(url) <= Math.min(maxBytes, MAX_IMAGE_DECODED_BYTES);

  const srcW = Math.max(1, decoded.width);
  const srcH = Math.max(1, decoded.height);
  const initScale = Math.min(1, maxWidth / srcW, maxHeight / srcH);
  let width = Math.max(1, Math.round(srcW * initScale));
  let height = Math.max(1, Math.round(srcH * initScale));

  // Detect WebP support; fall back seamlessly to JPEG if browser lacks WebP encode
  let targetMime = "image/webp";
  let candidate = await renderCanvasToDataUrl(decoded.drawable, width, height, targetMime, startQuality);
  if (!candidate) {
    targetMime = "image/jpeg";
    candidate = await renderCanvasToDataUrl(decoded.drawable, width, height, targetMime, startQuality);
  }
  if (!candidate) {
    return originalValidDataUrl ? sanitizeImageDataUrl(originalValidDataUrl, MAX_IMAGE_DECODED_BYTES) : "";
  }

  // Keep compact original without generational loss when dimensions didn't shrink and original is smaller
  if (initScale === 1 && originalValidDataUrl && withinBudget(originalValidDataUrl) && originalValidDataUrl.length <= candidate.length) {
    return originalValidDataUrl;
  }

  let best = candidate;
  if (withinBudget(best)) {
    return sanitizeImageDataUrl(best, MAX_IMAGE_DECODED_BYTES);
  }

  // Phase 1: Lower quality while keeping sharp initial resolution
  const firstPassQualities = [0.74, 0.66, 0.58, 0.50].filter((q) => q < startQuality);
  for (const q of firstPassQualities) {
    const next = await renderCanvasToDataUrl(decoded.drawable, width, height, targetMime, q);
    if (next && next.length < best.length) best = next;
    if (withinBudget(best)) {
      return sanitizeImageDataUrl(best, MAX_IMAGE_DECODED_BYTES);
    }
  }

  // Phase 2: Iteratively downscale dimensions + quality until <= maxBytes
  const downscaleQualities = [0.76, 0.66, 0.56, 0.46, 0.38];
  for (let round = 0; round < 5; round++) {
    const nextW = Math.max(1, Math.round(width * 0.82));
    const nextH = Math.max(1, Math.round(height * 0.82));
    if (Math.max(nextW, nextH) < 320 && Math.max(width, height) <= 360) break;
    width = nextW;
    height = nextH;
    for (const q of downscaleQualities) {
      const next = await renderCanvasToDataUrl(decoded.drawable, width, height, targetMime, q);
      if (next && next.length < best.length) best = next;
      if (withinBudget(best)) {
        return sanitizeImageDataUrl(best, MAX_IMAGE_DECODED_BYTES);
      }
    }
  }

  // Final safety fallback: try JPEG at compact size if WebP somehow remained larger
  if (targetMime === "image/webp" && !withinBudget(best)) {
    const jpegFallback = await renderCanvasToDataUrl(decoded.drawable, width, height, "image/jpeg", 0.52);
    if (jpegFallback && jpegFallback.length < best.length) best = jpegFallback;
  }

  return sanitizeImageDataUrl(best, MAX_IMAGE_DECODED_BYTES);
}

export async function compressImageDataUrl(dataUrl, opts = {}) {
  if (!dataUrl) return "";
  if (typeof Blob !== "undefined" && dataUrl instanceof Blob) {
    return blobToCompressedDataUrl(dataUrl, opts);
  }
  if (typeof dataUrl !== "string") return "";
  const trimmed = dataUrl.trim();
  if (!isCompressibleInputDataUrl(trimmed)) return "";

  const sanitizedOriginal = sanitizeImageDataUrl(trimmed, MAX_IMAGE_DECODED_BYTES);
  const hasCanvasRuntime =
    typeof OffscreenCanvas === "function" ||
    (typeof document !== "undefined" && typeof document.createElement === "function" && typeof Image !== "undefined");

  if (!hasCanvasRuntime) {
    return sanitizedOriginal;
  }

  const decoded = await decodeImageForCanvas(trimmed, false);
  if (!decoded) return sanitizedOriginal;
  try {
    return await compressDecodedImage(decoded, sanitizedOriginal, opts);
  } finally {
    decoded.cleanup();
  }
}

export async function blobToCompressedDataUrl(fileOrBlob, opts = {}) {
  if (!fileOrBlob || typeof fileOrBlob !== "object" || typeof fileOrBlob.size !== "number") {
    throw new Error("请粘贴或选择有效的图片文件（PNG / JPG / WebP）");
  }
  const mime = String(fileOrBlob.type || "").toLowerCase();
  if (mime && (!mime.startsWith("image/") || mime === "image/svg+xml")) {
    throw new Error("仅支持 PNG、JPG、WebP 等位图图片（不支持 SVG 或非图片文件）");
  }
  if (fileOrBlob.size <= 0) {
    throw new Error("图片内容为空，请重新截图或选图");
  }
  if (fileOrBlob.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error("单张图片不能超过 25 MB，请裁剪后再试");
  }

  const hasCanvasRuntime =
    typeof OffscreenCanvas === "function" ||
    (typeof document !== "undefined" && typeof document.createElement === "function" && typeof Image !== "undefined");

  if (!hasCanvasRuntime) {
    const raw = await blobToRawDataUrl(fileOrBlob);
    const clean = sanitizeImageDataUrl(raw, MAX_IMAGE_DECODED_BYTES);
    if (!clean) throw new Error("图片格式不支持或体积超出限制");
    return clean;
  }

  const decoded = await decodeImageForCanvas(fileOrBlob, true);
  if (!decoded) {
    const raw = await blobToRawDataUrl(fileOrBlob);
    return compressImageDataUrl(raw, opts);
  }
  try {
    return await compressDecodedImage(decoded, "", opts);
  } finally {
    decoded.cleanup();
  }
}

/* ---------- Pure Filtering, Statistics & Multi-Format Export Builders ---------- */

export function filterWrongbookEntries(entries, filters = {}) {
  const list = Array.isArray(entries) ? entries.map((e) => normalizeEntry(e)) : [];
  const course = String(filters.course || "").trim();
  const masteryMode = String(filters.masteryMode || "all").trim();
  const tag = String(filters.tag || "").trim();
  const query = String(filters.query || "").trim().toLowerCase();
  const sort = String(filters.sort || "newest").trim();

  const queryTokens = query ? query.split(/\s+/).filter(Boolean) : [];

  const filtered = list.filter((e) => {
    if (course && course !== "all") {
      const matchCourse =
        e.courseRepo === course ||
        e.courseTitle === course ||
        getCourseKey(e) === course ||
        getCourseLabel(e) === course;
      if (!matchCourse) return false;
    }

    if (masteryMode === "weak" && e.mastery > 2) return false;
    if (masteryMode === "mid" && e.mastery !== 3) return false;
    if (masteryMode === "strong" && e.mastery < 4) return false;

    if (tag && tag !== "all" && !e.errorTags.includes(tag)) return false;

    if (queryTokens.length) {
      const haystack = [
        e.title,
        e.courseTitle,
        e.courseRepo,
        e.docName,
        e.thinking,
        e.summary,
        e.reflection,
        e.aiExplanation,
        e.errorTags.join(" "),
      ]
        .join("\n")
        .toLowerCase();
      for (const tok of queryTokens) {
        if (!haystack.includes(tok)) return false;
      }
    }

    return true;
  });

  if (sort === "mastery-asc") {
    filtered.sort((a, b) => {
      if (a.mastery !== b.mastery) return a.mastery - b.mastery;
      if (b.difficulty !== a.difficulty) return b.difficulty - a.difficulty;
      return String(b.updatedAt).localeCompare(String(a.updatedAt));
    });
  } else if (sort === "difficulty-desc") {
    filtered.sort((a, b) => {
      if (b.difficulty !== a.difficulty) return b.difficulty - a.difficulty;
      if (a.mastery !== b.mastery) return a.mastery - b.mastery;
      return String(b.updatedAt).localeCompare(String(a.updatedAt));
    });
  } else if (sort === "course") {
    filtered.sort((a, b) => {
      const ca = getCourseLabel(a).localeCompare(getCourseLabel(b), "zh-CN");
      if (ca !== 0) return ca;
      const dn = a.docName.localeCompare(b.docName, "zh-CN");
      if (dn !== 0) return dn;
      if (a.docPage !== b.docPage) return a.docPage - b.docPage;
      return String(b.updatedAt).localeCompare(String(a.updatedAt));
    });
  } else {
    filtered.sort((a, b) => {
      const cmp = String(b.updatedAt).localeCompare(String(a.updatedAt));
      if (cmp !== 0) return cmp;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
  }

  return filtered;
}

export function sortWeakPriorityEntries(entries) {
  const list = Array.isArray(entries) ? entries.map((e) => normalizeEntry(e)) : [];
  list.sort((a, b) => {
    if (a.mastery !== b.mastery) return a.mastery - b.mastery;
    const updCmp = String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    if (updCmp !== 0) return updCmp;
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
  return list;
}

export function getWeakPriorityEntries(entries, limit = 6) {
  if (!Array.isArray(entries) || !entries.length) return [];
  const sorted = sortWeakPriorityEntries(entries);
  if (limit === Infinity) return sorted;
  const maxCount = clampInt(limit, 0, MAX_LOCAL_ENTRIES, 6);
  if (maxCount <= 0) return [];
  return sorted.slice(0, maxCount);
}

export function computeWrongbookStats(entries, syncState = "local") {
  const list = Array.isArray(entries) ? entries.map((e) => normalizeEntry(e)) : [];
  let weakCount = 0;
  let midCount = 0;
  let strongCount = 0;
  let masterySum = 0;

  const courseMap = new Map();
  const tagCounts = {};

  for (const e of list) {
    masterySum += e.mastery;
    if (e.mastery <= 2) weakCount += 1;
    else if (e.mastery === 3) midCount += 1;
    else strongCount += 1;

    const cKey = getCourseKey(e);
    const cLabel = getCourseLabel(e);
    const prev = courseMap.get(cKey);
    if (prev) {
      prev.count += 1;
      if (prev.label === prev.key && e.courseTitle) prev.label = e.courseTitle;
    } else {
      courseMap.set(cKey, { key: cKey, label: cLabel, count: 1 });
    }

    for (const tag of e.errorTags) {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }

  const courses = Array.from(courseMap.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.label.localeCompare(b.label, "zh-CN");
  });

  const total = list.length;
  const avgMastery = total ? Number((masterySum / total).toFixed(1)) : 0;

  return {
    total,
    weakCount,
    midCount,
    strongCount,
    courseCount: courses.length,
    courses,
    tagCounts,
    avgMastery,
    syncState,
  };
}

export function buildWrongbookMarkdown(entries, opts = {}) {
  const list = Array.isArray(entries) ? entries.map((e) => normalizeEntry(e)) : [];
  const includeAnswers = opts.includeAnswers !== false;
  const baseTitle = sanitizeText(opts.title || "AIAADC 个人错题本复盘集", 120, false);
  const docTitle = includeAnswers ? baseTitle : `${baseTitle}（自测空白版）`;
  const authorLabel = sanitizeText(opts.authorLabel || "A院同学", 32, false);
  const stats = computeWrongbookStats(list);

  const lines = [
    `# ${docTitle}`,
    "",
    `> 华中科技大学人工智能与自动化学院 · AIAADC 学习资源库错题本导出`,
    "",
    `- **整理者**：${authorLabel}`,
    `- **导出模式**：${includeAnswers ? "完整复盘版（含解题思路、方法总结与避坑感悟）" : "考前自测版（已隐藏思路与解析）"}`,
    `- **导出时间**：${formatDateTimeCN(new Date().toISOString())}`,
    `- **题目总览**：共 **${stats.total}** 题 ｜ 待攻克（≤2★）：**${stats.weakCount}** 题 ｜ 巩固中（3★）：**${stats.midCount}** 题 ｜ 已掌握（≥4★）：**${stats.strongCount}** 题 ｜ 平均掌握度：**${stats.avgMastery} / 5**`,
  ];

  if (stats.courses.length) {
    const courseSummary = stats.courses.map((c) => `${c.label}（${c.count}）`).join(" · ");
    lines.push(`- **涉及课程（${stats.courseCount}）**：${courseSummary}`);
  }

  lines.push("");

  if (!list.length) {
    lines.push("_当前筛选范围内暂无错题记录。_");
    return lines.join("\n");
  }

  lines.push("## 目录索引", "");
  list.forEach((e, idx) => {
    const course = getCourseLabel(e);
    const stars = renderStarsText(e.mastery);
    const tagsTxt = e.errorTags.length ? ` · ${e.errorTags.map((t) => `\`${t}\``).join(" ")}` : "";
    lines.push(`${idx + 1}. **[${course}] ${e.title}** — 掌握度 ${stars}${tagsTxt}`);
  });

  lines.push("", "---", "");

  list.forEach((e, idx) => {
    const course = getCourseLabel(e);
    const masteryText = `${renderStarsText(e.mastery)}（${e.mastery}/5 · ${WB_MASTERY_LABELS[e.mastery] || ""}）`;
    const diffText = `${renderStarsText(e.difficulty)}（${e.difficulty}/5 · ${WB_DIFFICULTY_LABELS[e.difficulty] || ""}）`;
    const sourceText = e.docName
      ? `${e.docName}${e.docPage > 0 ? ` · 第 ${e.docPage} 页` : ""}`
      : "手动录入";

    lines.push(`## ${idx + 1}. ${e.title}`, "");
    lines.push(`- **所属课程**：${course}`);
    lines.push(`- **原题来源**：${sourceText}`);
    lines.push(`- **掌握程度**：${masteryText}`);
    lines.push(`- **题目难度**：${diffText}`);
    if (e.errorTags.length) {
      lines.push(`- **错因标签**：${e.errorTags.map((t) => `\`${t}\``).join(" ")}`);
    }
    lines.push(`- **最近更新**：${formatDateTimeCN(e.updatedAt)}`);
    lines.push("");

    if (e.snipDataUrl) {
      lines.push(
        `> 📷 **原题高清截图已收录**：Markdown 文本版已省略内联 Base64 图片以保持轻量可读；如需带原题截图打印或发给同学，请在站内选择「导出 A4 印刷版 PDF」或「.aiaadc-wb.json 分享包」。`,
        ""
      );
    }

    if (includeAnswers) {
      if (e.thinking) {
        lines.push("### 解题思路", "", e.thinking, "");
      }
      if (e.summary) {
        lines.push("### 方法总结与核心考点", "", e.summary, "");
      }
      if (e.reflection) {
        lines.push("### 避坑感悟与考前提醒", "", e.reflection, "");
      }
      if (e.aiExplanation) {
        lines.push("### AI 助教精讲留存", "", e.aiExplanation, "");
      }
      if (!e.thinking && !e.summary && !e.reflection && !e.aiExplanation) {
        lines.push("_（暂未填写解题思路或总结）_", "");
      }
    } else {
      lines.push(
        "### 自测作答区",
        "",
        "> 请先独立复现本题的核心思路、关键公式与易错步骤，完成后再回到错题本核对。",
        "",
        "- **我的思路**：________________________________________________",
        "- **关键公式**：________________________________________________",
        "- **自评掌握**：[ ] 1★ 完全不会  [ ] 2★ 一知半解  [ ] 3★ 基本掌握  [ ] 4★ 比较熟练  [ ] 5★ 彻底吃透",
        ""
      );
    }

    lines.push("---", "");
  });

  return lines.join("\n");
}

function getTagPrintStyleClass(tag) {
  if (tag === "计算粗心" || tag === "审题失误") return "tag-amber";
  if (tag === "概念不清" || tag === "公式遗忘" || tag === "思路卡壳") return "tag-rose";
  if (tag === "高频考点" || tag === "重点结论") return "tag-gold";
  return "tag-violet";
}

export function buildPrintableHtml(entries, opts = {}) {
  const list = Array.isArray(entries) ? entries.map((e) => normalizeEntry(e)) : [];
  const includeAnswers = opts.includeAnswers !== false;
  const title = sanitizeText(opts.title || "AIAADC 个人错题本精装复盘册", 120, false);
  const subtitle = sanitizeText(
    opts.subtitle || (includeAnswers ? "完整复盘精装版 · 含解题思路、核心考点与避坑感悟" : "考前自测刷题版 · 已隐藏思路解析，附标准手写作答区"),
    200,
    false
  );
  const authorLabel = sanitizeText(opts.authorLabel || "A院同学", 32, false);
  const exportedAt = formatDateTimeCN(new Date().toISOString());
  const stats = computeWrongbookStats(list);

  const safeTitle = escapeHtml(title);
  const safeSubtitle = escapeHtml(subtitle);
  const safeAuthor = escapeHtml(authorLabel);
  const safeExportedAt = escapeHtml(exportedAt);

  const cardsHtml = list.length
    ? list
        .map((e, idx) => {
          const numStr = String(idx + 1).padStart(2, "0");
          const masteryTone = e.mastery <= 2 ? "is-weak" : e.mastery === 3 ? "is-mid" : "is-strong";
          const safeCourse = escapeHtml(getCourseLabel(e));
          const safeSource = escapeHtml(
            e.docName ? `${e.docName}${e.docPage > 0 ? ` · 第 ${e.docPage} 页` : ""}` : "手动整理"
          );
          const safeEntryTitle = escapeHtml(e.title);
          const safeMasteryLabel = escapeHtml(WB_MASTERY_LABELS[e.mastery] || "");
          const safeDiffLabel = escapeHtml(WB_DIFFICULTY_LABELS[e.difficulty] || "");
          const safeUpdated = escapeHtml(formatDateTimeCN(e.updatedAt));
          const safeImg = sanitizeImageDataUrl(e.snipDataUrl);

          const tagsHtml = e.errorTags.length
            ? `<div class="wb-tags">${e.errorTags
                .map((t) => `<span class="wb-tag ${getTagPrintStyleClass(t)}">${escapeHtml(t)}</span>`)
                .join("")}</div>`
            : "";

          const snipHtml = safeImg
            ? `<figure class="wb-snip-box"><img src="${safeImg}" alt="原题截图 #${numStr}" /></figure>`
            : "";

          let bodyHtml = "";
          if (includeAnswers) {
            const blocks = [];
            if (e.thinking) {
              blocks.push(
                `<div class="wb-note wb-note--thinking"><div class="wb-note-label">解题思路</div><div class="wb-note-text wb-note-body">${escapeHtml(e.thinking)}</div></div>`
              );
            }
            if (e.summary) {
              blocks.push(
                `<div class="wb-note wb-note--summary"><div class="wb-note-label">方法总结 / 核心考点</div><div class="wb-note-text wb-note-body">${escapeHtml(e.summary)}</div></div>`
              );
            }
            if (e.reflection) {
              blocks.push(
                `<div class="wb-note wb-note--reflection"><div class="wb-note-label">避坑感悟 / 考前提醒</div><div class="wb-note-text wb-note-body">${escapeHtml(e.reflection)}</div></div>`
              );
            }
            const aiBlock = e.aiExplanation
              ? `<div class="wb-note wb-note--ai"><div class="wb-note-label">AI 助教精讲留存</div><div class="wb-note-text wb-note-body">${escapeHtml(e.aiExplanation)}</div></div>`
              : "";

            bodyHtml =
              blocks.length || aiBlock
                ? `<div class="wb-notes-grid">${blocks.join("")}</div>${aiBlock}`
                : `<div class="wb-note-empty">暂未填写思路与总结，建议复盘时补充关键步骤与易错提醒。</div>`;
          } else {
            bodyHtml = `
              <div class="wb-selftest-sheet">
                <div class="wb-selftest-head">
                  <span>自测手写作答区（独立写出关键公式、推导步骤与易错点）</span>
                  <span class="wb-selftest-hint">答案已隐藏</span>
                </div>
                <div class="wb-ruled-line"></div>
                <div class="wb-ruled-line"></div>
                <div class="wb-ruled-line"></div>
                <div class="wb-ruled-line"></div>
                <div class="wb-ruled-line"></div>
                <div class="wb-self-check">
                  <span>自评掌握：</span>
                  <span>☐ 1★ 完全不会</span>
                  <span>☐ 2★ 一知半解</span>
                  <span>☐ 3★ 基本掌握</span>
                  <span>☐ 4★ 比较熟练</span>
                  <span>☐ 5★ 彻底吃透</span>
                </div>
              </div>
            `;
          }

          return `
            <article class="wb-print-card ${masteryTone}">
              <header class="wb-card-head wb-entry-meta">
                <div class="wb-card-head-left">
                  <span class="wb-index-badge">#${numStr}</span>
                  <span class="wb-course-pill">${safeCourse}</span>
                  <span class="wb-source-text">${safeSource}</span>
                </div>
                <div class="wb-card-head-right">
                  <span class="wb-mastery-badge ${masteryTone}" title="掌握度">
                    <span class="wb-stars">${renderStarsText(e.mastery)}</span>
                    <span>${safeMasteryLabel}</span>
                  </span>
                  <span class="wb-diff-badge">难度 ${e.difficulty}/5 · ${safeDiffLabel}</span>
                </div>
              </header>
              <h2 class="wb-entry-title">${safeEntryTitle}</h2>
              ${tagsHtml}
              ${snipHtml}
              <div class="wb-entry-body">${bodyHtml}</div>
              <footer class="wb-card-foot">
                <span>记录更新：${safeUpdated}</span>
                <span>来源类型：${escapeHtml(e.sourceType.toUpperCase())}</span>
              </footer>
            </article>
          `;
        })
        .join("\n")
    : `<div class="wb-empty-sheet">当前筛选范围内暂无错题记录。</div>`;

  const courseStripHtml = stats.courses.length
    ? `<div class="wb-course-strip"><strong>课程分布：</strong>${stats.courses
        .map((c) => `<span class="wb-course-chip">${escapeHtml(c.label)} <em>${c.count}</em></span>`)
        .join("")}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} · AIAADC 错题本</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 13mm 13mm 15mm 13mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      background: #f5f2fa;
      color: #1f1930;
      font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif;
      font-size: 10.5pt;
      line-height: 1.58;
    }
    .no-print-bar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 20px;
      background: #231442;
      color: #f6efe2;
      border-bottom: 2px solid #d4af68;
      font-size: 13px;
    }
    .no-print-btn {
      appearance: none;
      border: 1px solid #e0be7c;
      background: linear-gradient(135deg, #d8b26a, #b88b3d);
      color: #1f1333;
      font-weight: 700;
      padding: 7px 16px;
      border-radius: 999px;
      cursor: pointer;
      font-size: 13px;
    }
    .sheet-wrap {
      max-width: 210mm;
      margin: 16px auto 32px;
      padding: 0 12px;
    }
    .masthead {
      position: relative;
      background: linear-gradient(135deg, #271547 0%, #3d2170 58%, #4d2984 100%);
      color: #fcf9f2;
      border-radius: 14px;
      padding: 20px 24px 18px;
      border: 1.5px solid #d4b06a;
      box-shadow: 0 10px 28px rgba(39, 21, 71, 0.14);
      margin-bottom: 14px;
      overflow: hidden;
    }
    .masthead::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 4px;
      background: linear-gradient(90deg, #b88b3d, #f1d392, #b88b3d);
    }
    .masthead-kicker {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 8.5pt;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #f0d49a;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .masthead h1 {
      margin: 0 0 6px;
      font-size: 19pt;
      line-height: 1.25;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: 0.01em;
      overflow-wrap: anywhere;
      word-break: break-word;
      max-width: 100%;
    }
    .masthead-sub {
      margin: 0 0 12px;
      font-size: 10pt;
      color: #e6dcf7;
      overflow-wrap: anywhere;
      word-break: break-word;
      max-width: 100%;
    }
    .masthead-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 9pt;
      color: #f3e6c8;
      border-top: 1px solid rgba(240, 212, 154, 0.28);
      padding-top: 10px;
    }
    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 12px;
    }
    .kpi-box {
      background: #ffffff;
      border: 1px solid #e4dcf0;
      border-top: 3px solid #4d2984;
      border-radius: 10px;
      padding: 10px 12px;
    }
    .kpi-box.kpi-weak { border-top-color: #c4374f; }
    .kpi-box.kpi-strong { border-top-color: #168761; }
    .kpi-box.kpi-gold { border-top-color: #c39543; }
    .kpi-label {
      font-size: 8.5pt;
      color: #655a7c;
      margin-bottom: 2px;
    }
    .kpi-value {
      font-size: 15pt;
      font-weight: 800;
      color: #241642;
      line-height: 1.2;
    }
    .kpi-sub {
      font-size: 8pt;
      color: #7c7194;
      margin-top: 2px;
    }
    .wb-course-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      background: #ffffff;
      border: 1px solid #e6dff2;
      border-radius: 10px;
      padding: 8px 12px;
      margin-bottom: 14px;
      font-size: 9pt;
      color: #463b5e;
    }
    .wb-course-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: #f5f0fc;
      border: 1px solid #dfd3f2;
      color: #3a2068;
      border-radius: 999px;
      padding: 2px 9px;
      font-size: 8.5pt;
      font-weight: 600;
    }
    .wb-course-chip em {
      font-style: normal;
      color: #9e7325;
      font-weight: 700;
    }
    .wb-print-card {
      break-inside: avoid;
      page-break-inside: avoid;
      background: #ffffff;
      border: 1px solid #e1d9ee;
      border-left: 4.5px solid #6b42c2;
      border-radius: 12px;
      padding: 13px 15px 11px;
      margin-bottom: 13px;
      box-shadow: 0 2px 8px rgba(38, 22, 70, 0.04);
      max-width: 100%;
      min-width: 0;
    }
    .wb-print-card.is-weak { border-left-color: #c83750; }
    .wb-print-card.is-mid { border-left-color: #6b42c2; }
    .wb-print-card.is-strong { border-left-color: #168761; }
    .wb-card-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 7px;
      font-size: 8.5pt;
    }
    .wb-card-head-left,
    .wb-card-head-right {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .wb-index-badge {
      display: inline-block;
      background: #2c174f;
      color: #f3d598;
      font-weight: 800;
      font-size: 8.5pt;
      padding: 2px 7px;
      border-radius: 6px;
      letter-spacing: 0.04em;
    }
    .wb-course-pill {
      display: inline-block;
      background: #f2ebfc;
      color: #3c216e;
      border: 1px solid #d9c8f2;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .wb-source-text {
      color: #675d7d;
      max-width: 280px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .wb-mastery-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 700;
      border: 1px solid transparent;
    }
    .wb-mastery-badge.is-weak {
      background: #fff1f3;
      color: #b4233d;
      border-color: #f6c7d0;
    }
    .wb-mastery-badge.is-mid {
      background: #f4effe;
      color: #552ea8;
      border-color: #d8c8f8;
    }
    .wb-mastery-badge.is-strong {
      background: #ecfbf4;
      color: #0f7653;
      border-color: #b9ebd4;
    }
    .wb-stars {
      letter-spacing: 0.03em;
      color: #c28e2c;
    }
    .wb-diff-badge {
      background: #faf6ec;
      color: #7d5918;
      border: 1px solid #e8d5a8;
      border-radius: 999px;
      padding: 2px 8px;
      font-weight: 600;
    }
    .wb-entry-title {
      margin: 0 0 8px;
      font-size: 12pt;
      line-height: 1.38;
      color: #1c1330;
      font-weight: 800;
      overflow-wrap: anywhere;
      word-break: break-word;
      max-width: 100%;
    }
    .wb-entry-meta,
    .wb-note-body,
    .wb-entry-body {
      overflow-wrap: anywhere;
      word-break: break-word;
      max-width: 100%;
    }
    .wb-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-bottom: 9px;
    }
    .wb-tag {
      display: inline-block;
      font-size: 8pt;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid transparent;
    }
    .wb-tag.tag-rose { background: #fff1f4; color: #ad2440; border-color: #f5c6d1; }
    .wb-tag.tag-amber { background: #fff8eb; color: #9a5d0d; border-color: #f4d8a3; }
    .wb-tag.tag-gold { background: #fdf8eb; color: #7c5812; border-color: #e6cf95; }
    .wb-tag.tag-violet { background: #f3eefe; color: #512ca3; border-color: #d8c7f7; }
    .wb-snip-box {
      margin: 0 0 10px;
      padding: 8px;
      background: #faf9fd;
      border: 1px solid #e3dcf0;
      border-radius: 9px;
      text-align: center;
    }
    .wb-snip-box img {
      display: block;
      margin: 0 auto;
      max-width: 100%;
      max-height: 108mm;
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 4px;
    }
    .wb-notes-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
    }
    .wb-note {
      border-radius: 8px;
      padding: 8px 11px;
      border: 1px solid #e6e0f2;
      background: #fbfafe;
      min-width: 0;
      max-width: 100%;
    }
    .wb-note--thinking {
      border-left: 3px solid #4e3196;
      background: #faf8ff;
    }
    .wb-note--summary {
      border-left: 3px solid #c5953c;
      background: #fdfaf2;
      border-color: #efe2c4;
    }
    .wb-note--reflection {
      border-left: 3px solid #c8465d;
      background: #fff8f9;
      border-color: #f3d2d9;
    }
    .wb-note--ai {
      margin-top: 8px;
      border-left: 3px solid #6b4ac9;
      background: #f6f3fd;
      border-color: #dfd5f6;
    }
    .wb-note-label {
      font-size: 8.5pt;
      font-weight: 800;
      letter-spacing: 0.03em;
      color: #362064;
      margin-bottom: 3px;
    }
    .wb-note--summary .wb-note-label { color: #7e5914; }
    .wb-note--reflection .wb-note-label { color: #a8263f; }
    .wb-note-text {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      word-break: break-word;
      max-width: 100%;
      font-size: 9.8pt;
      color: #241d34;
      line-height: 1.6;
    }
    .wb-note-empty {
      font-size: 9pt;
      color: #7c7291;
      font-style: italic;
      padding: 6px 2px;
    }
    .wb-selftest-sheet {
      border: 1px dashed #bfb1d9;
      border-radius: 9px;
      padding: 10px 12px 9px;
      background: #fcfbfe;
    }
    .wb-selftest-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8.5pt;
      font-weight: 700;
      color: #4f3a7b;
      margin-bottom: 8px;
    }
    .wb-selftest-hint {
      font-size: 8pt;
      color: #8f6a24;
      background: #fbf4e3;
      border: 1px solid #e7d19f;
      border-radius: 999px;
      padding: 1px 8px;
    }
    .wb-ruled-line {
      height: 24px;
      border-bottom: 1px dotted #c6bcda;
    }
    .wb-self-check {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 9px;
      font-size: 8.5pt;
      color: #4b3e68;
    }
    .wb-card-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 9px;
      padding-top: 6px;
      border-top: 1px solid #f0ebf8;
      font-size: 8pt;
      color: #82789a;
    }
    .wb-empty-sheet {
      background: #ffffff;
      border: 1px dashed #ccc0e4;
      border-radius: 12px;
      padding: 36px 20px;
      text-align: center;
      color: #6b6182;
    }
    .sheet-footer {
      margin-top: 16px;
      text-align: center;
      font-size: 8.5pt;
      color: #766c8d;
      border-top: 1px solid #dfd7ee;
      padding-top: 10px;
    }
    @media print {
      body { background: #ffffff; }
      .no-print-bar { display: none !important; }
      .sheet-wrap { margin: 0; padding: 0; max-width: none; }
      .masthead { box-shadow: none; }
      .wb-print-card { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <span>AIAADC 学术印刷预览 · 建议在打印对话框中选择「另存为 PDF」并勾选「背景图形」</span>
    <button type="button" class="no-print-btn" onclick="window.print()">打印 / 另存为 PDF</button>
  </div>
  <main class="sheet-wrap">
    <header class="masthead">
      <div class="masthead-kicker">HUST · AIAADC STUDY PORTAL · WRONGBOOK EDITION</div>
      <h1>${safeTitle}</h1>
      <p class="masthead-sub">${safeSubtitle}</p>
      <div class="masthead-meta">
        <span>整理者：<strong>${safeAuthor}</strong></span>
        <span>打印时间：${safeExportedAt}</span>
        <span>模式：${includeAnswers ? "完整复盘" : "自测留白"}</span>
        <span>共 ${stats.total} 题</span>
      </div>
    </header>

    <section class="kpi-strip">
      <div class="kpi-box">
        <div class="kpi-label">收录错题总数</div>
        <div class="kpi-value">${stats.total}</div>
        <div class="kpi-sub">平均掌握度 ${stats.avgMastery} / 5</div>
      </div>
      <div class="kpi-box kpi-weak">
        <div class="kpi-label">待重点攻克（≤2★）</div>
        <div class="kpi-value">${stats.weakCount}</div>
        <div class="kpi-sub">考前优先二刷</div>
      </div>
      <div class="kpi-box kpi-strong">
        <div class="kpi-label">已熟练掌握（≥4★）</div>
        <div class="kpi-value">${stats.strongCount}</div>
        <div class="kpi-sub">巩固中（3★）${stats.midCount} 题</div>
      </div>
      <div class="kpi-box kpi-gold">
        <div class="kpi-label">覆盖课程数</div>
        <div class="kpi-value">${stats.courseCount}</div>
        <div class="kpi-sub">A4 学术精装排版</div>
      </div>
    </section>

    ${courseStripHtml}

    <section class="wb-cards-list">
      ${cardsHtml}
    </section>

    <footer class="sheet-footer">
      华中科技大学人工智能与自动化学院 · 学业发展与支持中心（AIAADC）错题本工坊生成
    </footer>
  </main>
</body>
</html>`;
}

/* ---------- Browser Download & Print Helpers ---------- */

function triggerTextDownload(content, filename, mimeType) {
  if (typeof document === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  const cleanupTimer = setTimeout(() => {
    try {
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }, 1500);
  cleanupTimer?.unref?.();
  return true;
}

function waitImagesReady(doc, timeoutMs = 1800) {
  return new Promise((resolve) => {
    try {
      const imgs = Array.from(doc?.images || []);
      const pending = imgs.filter((img) => !img.complete);
      if (!pending.length) {
        setTimeout(resolve, 60);
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      let left = pending.length;
      const onOne = () => {
        left -= 1;
        if (left <= 0) done();
      };
      for (const img of pending) {
        img.addEventListener("load", onOne, { once: true });
        img.addEventListener("error", onOne, { once: true });
      }
      setTimeout(done, timeoutMs);
    } catch {
      resolve();
    }
  });
}

function invokePrintViaIframe(html) {
  if (typeof document === "undefined" || !document.body) {
    return false;
  }
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const frameWin = iframe.contentWindow;
  const frameDoc = iframe.contentDocument || frameWin?.document;
  if (!frameWin || !frameDoc) {
    iframe.remove();
    return false;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  let cleaned = false;
  let fallbackTimer = null;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (fallbackTimer) clearTimeout(fallbackTimer);
    const t = setTimeout(() => {
      try {
        iframe.remove();
      } catch {
        // ignore
      }
    }, 1000);
    t?.unref?.();
  };

  try {
    frameWin.addEventListener("afterprint", cleanup, { once: true });
  } catch {
    // ignore
  }
  fallbackTimer = setTimeout(cleanup, 60000);
  fallbackTimer?.unref?.();

  waitImagesReady(frameDoc).then(() => {
    try {
      frameWin.focus();
      frameWin.print();
    } catch (err) {
      console.warn("[AIAADC Wrongbook] iframe print failed:", err);
      cleanup();
    }
  });
  return true;
}

function openPrintDocument(html) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "html-only";
  }

  let popup = null;
  try {
    popup = window.open("", "_blank", "width=980,height=780");
  } catch {
    popup = null;
  }

  if (popup && popup.document) {
    try {
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      waitImagesReady(popup.document).then(() => {
        try {
          popup.focus();
          popup.print();
        } catch (err) {
          console.warn("[AIAADC Wrongbook] popup print failed:", err);
        }
      });
      return "popup";
    } catch {
      try {
        popup.close();
      } catch {
        // ignore
      }
    }
  }

  // Fallback when popup window is blocked by browser
  if (invokePrintViaIframe(html)) {
    return "iframe";
  }
  return "html-only";
}

/* ---------- Share Normalization & URL Builder ---------- */

function buildShareUrl(shareId) {
  const encoded = encodeURIComponent(String(shareId || "").trim());
  if (!encoded) return "";
  if (typeof window !== "undefined" && window.location && window.location.origin && window.location.origin !== "null") {
    return `${window.location.origin}${window.location.pathname}#wrongbook?share=${encoded}`;
  }
  return `#wrongbook?share=${encoded}`;
}

function normalizeShareRecord(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const shareId = sanitizeText(s.shareId ?? s.share_id ?? "", 64, false);
  return {
    shareId,
    shareUrl: buildShareUrl(shareId),
    title: sanitizeText(s.title ?? "同学分享的错题本", 120, false),
    description: sanitizeText(s.description ?? "", 500, true),
    authorLabel: sanitizeText(s.authorLabel ?? s.author_label ?? "A院同学", 32, false),
    entryCount: clampInt(s.entryCount ?? s.entry_count ?? (Array.isArray(s.entries) ? s.entries.length : 0), 0, 1000, 0),
    viewCount: clampInt(s.viewCount ?? s.view_count ?? 0, 0, 99999999, 0),
    cloneCount: clampInt(s.cloneCount ?? s.clone_count ?? 0, 0, 99999999, 0),
    allowClone: s.allowClone !== undefined ? Boolean(s.allowClone) : s.allow_clone !== undefined ? Boolean(Number(s.allow_clone)) : true,
    createdAt: normalizeIsoDate(s.createdAt ?? s.created_at),
    updatedAt: normalizeIsoDate(s.updatedAt ?? s.updated_at ?? s.createdAt ?? s.created_at),
  };
}

/* ---------- Wrongbook Manager Factory ---------- */

export function createWrongbookManager({ auth, siteConfig, onChange } = {}) {
  let currentScope = "";
  let entries = [];
  let pendingDeletes = new Set();
  let pendingMediaIds = new Set();
  let persistedIdbSnipMap = new Map();
  let lastPersistedIdbFactory = null;
  let hydrationPromise = Promise.resolve({ hydrated: 0, migrated: 0 });
  let syncState = "local"; // "synced" | "local" | "syncing" | "error"
  let lastSyncedAt = "";
  let lastSyncError = "";
  let scopeGeneration = 0;
  let activeSyncPromise = null;

  function deriveScope() {
    const fromHelper = auth?.getActiveScopeId?.();
    if (fromHelper && typeof fromHelper === "string") return fromHelper;
    const session = auth?.getState?.()?.session;
    if (session?.role === "student" && session.studentId) {
      return `stu_${String(session.studentId).trim().toUpperCase()}`;
    }
    if (session?.role === "admin") {
      return `adm_${String(session.username || "admin").trim()}`;
    }
    return "guest";
  }

  function getApiContext() {
    const st = auth?.getState?.() || {};
    const apiBase = String(st.apiBase || siteConfig?.auth?.apiBase || siteConfig?.admin?.apiBase || "").replace(/\/$/, "");
    const token = String(st.session?.token || "");
    const isRemoteMode = Boolean(st.isRemoteMode ?? Boolean(apiBase));
    const isAuthedRemote = Boolean(isRemoteMode && apiBase && token);
    return {
      apiBase,
      token,
      isRemoteMode,
      isAuthedRemote,
      session: st.session || null,
    };
  }

  function storageKey(scope = currentScope) {
    return `${STORAGE_PREFIX}${scope || "guest"}`;
  }

  function pendingDeleteKey(scope = currentScope) {
    return `${PENDING_DEL_PREFIX}${scope || "guest"}`;
  }

  async function persistLocal(
    targetEntries = entries,
    { scope = currentScope, deletedIds = [], throwOnFailure = true } = {}
  ) {
    const activeScope = scope || "guest";
    const idb = getIndexedDB();
    if (idb !== lastPersistedIdbFactory) {
      persistedIdbSnipMap.clear();
      lastPersistedIdbFactory = idb;
    }

    const toPut = [];
    const rollbackOps = [];
    const idbConfirmedEntryIds = new Set();

    for (const e of targetEntries) {
      const key = mediaKey(activeScope, e.id);
      if (e.snipDataUrl && e.snipDataUrl.startsWith("data:image/")) {
        if (persistedIdbSnipMap.get(key) === e.snipDataUrl) {
          idbConfirmedEntryIds.add(e.id);
        } else {
          toPut.push({ key, value: e.snipDataUrl, entryId: e.id });
          rollbackOps.push({
            key,
            prevValue: persistedIdbSnipMap.has(key) ? persistedIdbSnipMap.get(key) : undefined,
          });
        }
      } else if (!e.snipDataUrl && pendingMediaIds.has(e.id)) {
        idbConfirmedEntryIds.add(e.id);
      }
    }

    let idbWriteFailed = false;
    let idbError = null;
    if (toPut.length) {
      const putRes = await idbPutSnips(toPut);
      if (putRes.ok) {
        for (const item of toPut) {
          persistedIdbSnipMap.set(item.key, item.value);
          idbConfirmedEntryIds.add(item.entryId);
        }
      } else {
        idbWriteFailed = true;
        idbError = putRes.error;
      }
    }

    // Store ultra-lightweight "idb://${entryId}" pointers in localStorage; keep full data URLs in memory
    const serializedEntries = targetEntries.map((e) => {
      if (idbConfirmedEntryIds.has(e.id)) {
        return {
          ...e,
          snipDataUrl: `${IDB_PTR_PREFIX}${e.id}`,
        };
      }
      return { ...e };
    });

    const lsRes = writeStorageJson(storageKey(activeScope), serializedEntries);
    if (!lsRes.ok) {
      // Roll back any IDB mutations made during this failed persist call
      if (rollbackOps.length && !idbWriteFailed) {
        const delRollbackKeys = [];
        const putRollbackItems = [];
        for (const op of rollbackOps) {
          if (op.prevValue === undefined) {
            persistedIdbSnipMap.delete(op.key);
            delRollbackKeys.push(op.key);
          } else {
            persistedIdbSnipMap.set(op.key, op.prevValue);
            putRollbackItems.push({ key: op.key, value: op.prevValue });
          }
        }
        if (delRollbackKeys.length) void idbDeleteSnips(delRollbackKeys);
        if (putRollbackItems.length) void idbPutSnips(putRollbackItems);
      }
      if (throwOnFailure) {
        throw makeQuotaError(lsRes.error || idbError);
      }
      return { ok: false, error: lsRes.error || idbError };
    }

    const delArr = Array.from(pendingDeletes);
    if (delArr.length) {
      writeStorageJson(pendingDeleteKey(activeScope), delArr);
    } else {
      try {
        getStorage().removeItem(pendingDeleteKey(activeScope));
      } catch {
        // ignore
      }
    }

    if (deletedIds.length) {
      const delKeys = deletedIds.map((id) => mediaKey(activeScope, id));
      for (const k of delKeys) persistedIdbSnipMap.delete(k);
      await idbDeleteSnips(delKeys);
    }

    return { ok: true, idbUsed: !idbWriteFailed && toPut.length > 0 };
  }

  function loadLocalForScope(scope) {
    const rawList = readStorageJson(storageKey(scope), []);
    pendingMediaIds = new Set();
    persistedIdbSnipMap = new Map();
    const pendingPtrMap = new Map();
    const legacyInlineIds = [];

    if (Array.isArray(rawList)) {
      const normalizedList = [];
      for (const item of rawList.slice(0, MAX_LOCAL_ENTRIES)) {
        const rawSnip =
          typeof item?.snipDataUrl === "string"
            ? item.snipDataUrl.trim()
            : typeof item?.snip_data_url === "string"
              ? item.snip_data_url.trim()
              : "";
        const normalized = normalizeEntry(item);
        if (rawSnip.startsWith(IDB_PTR_PREFIX)) {
          const refId = rawSnip.slice(IDB_PTR_PREFIX.length).trim();
          pendingPtrMap.set(normalized.id, isValidSafeId(refId) ? refId : normalized.id);
          pendingMediaIds.add(normalized.id);
        } else if (normalized.snipDataUrl && normalized.snipDataUrl.startsWith("data:image/")) {
          legacyInlineIds.push(normalized.id);
        }
        normalizedList.push(normalized);
      }
      entries = sortEntriesDefault(normalizedList);
    } else {
      entries = [];
    }

    const rawDel = readStorageJson(pendingDeleteKey(scope), []);
    pendingDeletes = new Set(Array.isArray(rawDel) ? rawDel.filter((id) => isValidSafeId(id)) : []);
    return { pendingPtrMap, legacyInlineIds };
  }

  async function hydrateScopeMedia(scope, gen, pendingPtrMap, legacyInlineIds) {
    let hydratedCount = 0;
    let migratedCount = 0;
    const idb = getIndexedDB();
    if (idb !== lastPersistedIdbFactory) {
      persistedIdbSnipMap.clear();
      lastPersistedIdbFactory = idb;
    }

    // 1. Batch hydrate all "idb://..." images from IndexedDB
    if (pendingPtrMap.size > 0) {
      const lookupList = [];
      for (const [entryId, refId] of pendingPtrMap.entries()) {
        lookupList.push({
          entryId,
          key: mediaKey(scope, refId),
          canonicalKey: mediaKey(scope, entryId),
        });
      }
      const fetched = await idbGetSnips(lookupList.map((x) => x.key));
      if (gen !== scopeGeneration) return { hydrated: 0, migrated: 0 };

      if (fetched.ok) {
        for (const item of lookupList) {
          if (!pendingMediaIds.has(item.entryId)) continue;
          const cleanVal = sanitizeImageDataUrl(fetched.map.get(item.key), MAX_IMAGE_DECODED_BYTES);
          pendingMediaIds.delete(item.entryId);
          if (cleanVal) {
            const target = entries.find((e) => e.id === item.entryId);
            if (target && !target.snipDataUrl) {
              target.snipDataUrl = cleanVal;
              persistedIdbSnipMap.set(item.canonicalKey, cleanVal);
              hydratedCount += 1;
            }
          }
        }
        if (hydratedCount > 0 && gen === scopeGeneration) {
          notify();
        }
      }
    }

    // 2. Smoothly migrate legacy inline base64 images from localStorage into IndexedDB
    if (legacyInlineIds.length > 0 && gen === scopeGeneration) {
      const toMigrate = [];
      for (const entryId of legacyInlineIds) {
        const target = entries.find((e) => e.id === entryId);
        if (target && target.snipDataUrl && target.snipDataUrl.startsWith("data:image/")) {
          toMigrate.push({
            key: mediaKey(scope, target.id),
            value: target.snipDataUrl,
            entryId: target.id,
          });
        }
      }
      if (toMigrate.length > 0) {
        const putRes = await idbPutSnips(toMigrate);
        if (putRes.ok && gen === scopeGeneration) {
          for (const item of toMigrate) {
            persistedIdbSnipMap.set(item.key, item.value);
          }
          migratedCount = toMigrate.length;
          await persistLocal(entries, { scope, throwOnFailure: false });
          if (hydratedCount === 0 && gen === scopeGeneration) {
            notify();
          }
        }
      }
    }

    return { hydrated: hydratedCount, migrated: migratedCount };
  }

  function startScopeLoad() {
    const scope = currentScope;
    const gen = scopeGeneration;
    const { pendingPtrMap, legacyInlineIds } = loadLocalForScope(scope);
    hydrationPromise = hydrateScopeMedia(scope, gen, pendingPtrMap, legacyInlineIds).catch((err) => {
      console.warn("[AIAADC Wrongbook] IndexedDB media hydration failed:", err);
      return { hydrated: 0, migrated: 0 };
    });
    return hydrationPromise;
  }

  function notify() {
    try {
      onChange?.({
        scope: currentScope,
        syncState,
        lastSyncedAt,
        lastSyncError,
        entries: entries.map(cloneEntry),
        stats: getStats(),
      });
    } catch (err) {
      console.warn("[AIAADC Wrongbook] onChange callback error:", err);
    }
  }

  async function apiFetch(path, options = {}, { requireAuth = true } = {}) {
    const ctx = getApiContext();
    if (!ctx.apiBase) {
      throw new Error("未配置云端服务地址");
    }
    if (requireAuth && !ctx.token) {
      throw new Error("请先登录账号后再执行云端操作");
    }
    const headers = { ...(options.headers || {}) };
    if (options.body !== undefined && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    if (requireAuth && ctx.token) {
      headers.Authorization = `Bearer ${ctx.token}`;
    }

    const res = await fetch(`${ctx.apiBase}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errObj = data && typeof data.error === "object" && data.error ? data.error : null;
      const errMsg =
        errObj?.message ||
        (typeof data?.error === "string" ? data.error : "") ||
        data?.message ||
        `HTTP ${res.status}`;
      const err = new Error(errMsg);
      err.status = res.status;
      err.code = errObj?.code || data?.code || "";
      throw err;
    }
    return data;
  }

  async function mergeCloudEntriesIntoLocal(
    cloudList,
    syncStartedAt = "",
    gen = scopeGeneration,
    { preserveUnsyncedLocal = false } = {}
  ) {
    if (!Array.isArray(cloudList)) return;
    const normalized = cloudList
      .map((item) => normalizeEntry(item))
      .filter((item) => !pendingDeletes.has(item.id));
    // LWW safety check against any local add/edit made during in-flight network roundtrip
    const mergedMap = new Map();
    for (const item of normalized) {
      mergedMap.set(item.id, item);
    }
    for (const localItem of entries) {
      if (pendingDeletes.has(localItem.id)) continue;
      const remoteItem = mergedMap.get(localItem.id);
      if (
        !remoteItem &&
        (preserveUnsyncedLocal || (syncStartedAt && String(localItem.updatedAt) >= syncStartedAt))
      ) {
        mergedMap.set(localItem.id, localItem);
      } else if (remoteItem && String(localItem.updatedAt) > String(remoteItem.updatedAt)) {
        mergedMap.set(localItem.id, localItem);
      }
    }
    const sorted = sortEntriesDefault(Array.from(mergedMap.values()));
    const nextEntries = sorted.slice(0, MAX_LOCAL_ENTRIES);
    const nextIds = new Set(nextEntries.map((e) => e.id));
    const removedIds = entries.filter((e) => !nextIds.has(e.id)).map((e) => e.id);
    if (gen !== scopeGeneration) return;
    entries = nextEntries;
    for (const id of removedIds) pendingMediaIds.delete(id);
    await persistLocal(entries, { scope: currentScope, deletedIds: removedIds, throwOnFailure: false });
  }

  function chunkEntriesForSync(list) {
    if (!list.length) return [[]];
    const batches = [];
    let current = [];
    let currentBytes = 32;

    for (const item of list) {
      const snake = entryToApiSnake(item);
      const itemBytes = utf8ByteLength(JSON.stringify(snake)) + 2;
      if (
        current.length > 0 &&
        (current.length >= MAX_SYNC_BATCH_COUNT || currentBytes + itemBytes > MAX_SYNC_BATCH_BYTES)
      ) {
        batches.push(current);
        current = [];
        currentBytes = 32;
      }
      current.push(snake);
      currentBytes += itemBytes;
    }
    if (current.length) batches.push(current);
    return batches;
  }

  async function flushPendingDeletes(gen) {
    if (!pendingDeletes.size) return;
    const ids = Array.from(pendingDeletes);
    for (const id of ids) {
      if (gen !== scopeGeneration) return;
      try {
        await apiFetch(`/api/wrongbook/entries/${encodeURIComponent(id)}`, { method: "DELETE" });
        pendingDeletes.delete(id);
      } catch (err) {
        if (err?.status === 404) {
          pendingDeletes.delete(id);
        }
      }
    }
    if (gen === scopeGeneration) await persistLocal(entries, { scope: currentScope, throwOnFailure: false });
  }

  async function syncWithCloud() {
    const ctx = getApiContext();
    if (!ctx.isAuthedRemote) {
      syncState = "local";
      lastSyncError = "";
      notify();
      return { ok: false, syncState, entries: getEntries() };
    }

    if (activeSyncPromise) {
      return activeSyncPromise;
    }

    const gen = scopeGeneration;
    const syncStartedAt = new Date().toISOString();
    syncState = "syncing";
    lastSyncError = "";
    notify();

    activeSyncPromise = (async () => {
      try {
        await hydrationPromise;
        if (gen !== scopeGeneration) {
          return { ok: false, syncState, entries: getEntries() };
        }

        await flushPendingDeletes(gen);
        if (gen !== scopeGeneration) {
          return { ok: false, syncState, entries: getEntries() };
        }

        const batches = chunkEntriesForSync(entries);
        let latestServerEntries = null;
        let totalMerged = 0;
        let totalSkipped = 0;

        for (const batch of batches) {
          if (gen !== scopeGeneration) {
            return { ok: false, syncState, entries: getEntries() };
          }
          const res = await apiFetch("/api/wrongbook/entries/sync", {
            method: "POST",
            body: JSON.stringify({
              entries: batch,
              deleted_ids: Array.from(pendingDeletes),
            }),
          });
          totalMerged += Number(res.merged || 0);
          totalSkipped += Number(res.skipped || 0);
          if (Array.isArray(res.entries)) {
            latestServerEntries = res.entries;
          }
        }

        if (gen !== scopeGeneration) {
          return { ok: false, syncState, entries: getEntries() };
        }

        if (latestServerEntries) {
          await mergeCloudEntriesIntoLocal(latestServerEntries, syncStartedAt, gen, {
            preserveUnsyncedLocal: totalSkipped > 0,
          });
        }

        syncState = "synced";
        lastSyncedAt = new Date().toISOString();
        lastSyncError =
          totalSkipped > 0
            ? `云端已达 ${MAX_LOCAL_ENTRIES} 条上限，有 ${totalSkipped} 道本地错题暂未上传（已保留在本地）`
            : "";
        notify();
        return { ok: true, syncState, merged: totalMerged, skipped: totalSkipped, entries: getEntries() };
      } catch (err) {
        if (gen !== scopeGeneration) {
          return { ok: false, syncState, entries: getEntries() };
        }
        syncState = err?.status === 401 ? "local" : "error";
        lastSyncError = err?.message || "云同步失败，已自动降级为本机模式";
        console.warn("[AIAADC Wrongbook] syncWithCloud degraded to local:", lastSyncError);
        notify();
        return { ok: false, syncState, error: lastSyncError, entries: getEntries() };
      } finally {
        activeSyncPromise = null;
      }
    })();

    return activeSyncPromise;
  }

  function refreshScope() {
    scopeGeneration += 1;
    activeSyncPromise = null;
    currentScope = deriveScope();
    const gen = scopeGeneration;
    const hydrateP = startScopeLoad();
    const ctx = getApiContext();
    syncState = ctx.isAuthedRemote ? "syncing" : "local";
    lastSyncError = "";
    notify();

    return hydrateP.then(() => {
      if (gen !== scopeGeneration) {
        return { ok: false, syncState, entries: getEntries() };
      }
      if (getApiContext().isAuthedRemote) {
        return syncWithCloud();
      }
      return { ok: true, syncState, entries: getEntries() };
    });
  }

  /* ---------- Read / Filter / Stats ---------- */

  function getScope() {
    return currentScope || deriveScope();
  }

  function getSyncState() {
    const ctx = getApiContext();
    return {
      syncState,
      isRemoteMode: ctx.isRemoteMode,
      isAuthedRemote: ctx.isAuthedRemote,
      lastSyncedAt,
      lastSyncError,
      scope: currentScope,
    };
  }

  function getEntries() {
    return entries.map(cloneEntry);
  }

  function getEntry(id) {
    const found = entries.find((e) => e.id === id);
    return found ? cloneEntry(found) : null;
  }

  function filterEntries(filters = {}, sourceList = null) {
    const base = Array.isArray(sourceList) ? sourceList : entries;
    return filterWrongbookEntries(base, filters);
  }

  function getStats(sourceList = null) {
    const base = Array.isArray(sourceList) ? sourceList : entries;
    return computeWrongbookStats(base, syncState);
  }

  function getWeakPriorityEntriesForScope(limit = 6, sourceList = null) {
    if (Array.isArray(limit)) {
      return getWeakPriorityEntries(limit, sourceList ?? 6);
    }
    const base = Array.isArray(sourceList) ? sourceList : entries;
    return getWeakPriorityEntries(base, limit);
  }

  /* ---------- CRUD (Local-First + Async Cloud D1 Sync) ---------- */

  function syncSingleEntryRemote(method, path, bodyObj, entryId, localUpdatedAt) {
    const ctx = getApiContext();
    if (!ctx.isAuthedRemote) return;
    const gen = scopeGeneration;

    apiFetch(path, {
      method,
      body: JSON.stringify(bodyObj),
    })
      .then(async (res) => {
        if (gen !== scopeGeneration) return;
        if (res?.entry) {
          const remote = normalizeEntry(res.entry);
          const idx = entries.findIndex((x) => x.id === entryId);
          if (idx >= 0 && String(entries[idx].updatedAt) <= String(localUpdatedAt)) {
            entries[idx] = remote;
            entries = sortEntriesDefault(entries);
            await persistLocal(entries, { scope: currentScope, throwOnFailure: false });
          }
        }
        if (gen !== scopeGeneration) return;
        syncState = "synced";
        lastSyncedAt = new Date().toISOString();
        lastSyncError = "";
        notify();
      })
      .catch((err) => {
        if (gen !== scopeGeneration) return;
        // If PATCH returned 404 (entry created offline before sync), transparently upsert via POST
        if (method === "PATCH" && err?.status === 404) {
          const current = entries.find((x) => x.id === entryId);
          if (current) {
            syncSingleEntryRemote("POST", "/api/wrongbook/entries", entryToApiSnake(current), entryId, current.updatedAt);
            return;
          }
        }
        syncState = err?.status === 401 ? "local" : "error";
        lastSyncError = err?.message || "云端保存失败，数据已安全留在本地";
        console.warn(`[AIAADC Wrongbook] remote ${method} ${path} failed:`, lastSyncError);
        notify();
      });
  }

  async function addEntry(payload = {}) {
    const rawSnip = payload.snipDataUrl ?? payload.snip_data_url ?? "";
    let compressedSnip = "";
    if (rawSnip) {
      compressedSnip = await compressImageDataUrl(rawSnip);
    }

    const writeScope = currentScope;
    const writeGen = scopeGeneration;
    const nowIso = new Date().toISOString();
    const existingIds = new Set(entries.map((e) => e.id));
    const candidateId = isValidSafeId(payload.id) && !existingIds.has(payload.id) ? payload.id : generateEntryId();

    const entry = normalizeEntry(
      {
        ...payload,
        id: candidateId,
        snipDataUrl: compressedSnip,
        createdAt: payload.createdAt ?? payload.created_at ?? nowIso,
        updatedAt: nowIso,
      },
      { id: candidateId, createdAt: nowIso, updatedAt: nowIso }
    );

    const sortedNext = sortEntriesDefault([entry, ...entries]);
    const trimmedNext = sortedNext.slice(0, MAX_LOCAL_ENTRIES);
    const evictedIds = sortedNext.slice(MAX_LOCAL_ENTRIES).map((e) => e.id);

    await persistLocal(trimmedNext, {
      scope: writeScope,
      deletedIds: evictedIds,
      throwOnFailure: true,
    });

    if (writeGen !== scopeGeneration) {
      return cloneEntry(entry);
    }

    pendingDeletes.delete(entry.id);
    for (const id of evictedIds) pendingMediaIds.delete(id);
    entries = trimmedNext;
    notify();

    syncSingleEntryRemote("POST", "/api/wrongbook/entries", entryToApiSnake(entry), entry.id, entry.updatedAt);
    return cloneEntry(entry);
  }

  async function updateEntry(id, patch = {}) {
    const idx = entries.findIndex((e) => e.id === id);
    if (idx < 0) return null;

    const nextPatch = { ...patch };
    const snipExplicitlyTouched = "snipDataUrl" in nextPatch || "snip_data_url" in nextPatch;

    if (!snipExplicitlyTouched && pendingMediaIds.has(id) && hydrationPromise) {
      await hydrationPromise;
    }

    if (snipExplicitlyTouched) {
      const rawSnip = nextPatch.snipDataUrl ?? nextPatch.snip_data_url ?? "";
      nextPatch.snipDataUrl = rawSnip ? await compressImageDataUrl(rawSnip) : "";
      delete nextPatch.snip_data_url;
    }

    const freshIdx = entries.findIndex((e) => e.id === id);
    if (freshIdx < 0) return null;
    const freshCurrent = entries[freshIdx];
    const writeScope = currentScope;
    const writeGen = scopeGeneration;

    const nowIso = new Date().toISOString();
    const updated = normalizeEntry({
      ...freshCurrent,
      ...nextPatch,
      id: freshCurrent.id,
      createdAt: freshCurrent.createdAt,
      updatedAt: nowIso,
    });

    const nextEntries = [...entries];
    nextEntries[freshIdx] = updated;
    const sortedNext = sortEntriesDefault(nextEntries);

    const wasPendingMedia = pendingMediaIds.has(id);
    const clearedMedia = snipExplicitlyTouched && !updated.snipDataUrl;
    if (snipExplicitlyTouched) {
      pendingMediaIds.delete(id);
    }

    try {
      await persistLocal(sortedNext, {
        scope: writeScope,
        deletedIds: clearedMedia ? [id] : [],
        throwOnFailure: true,
      });
    } catch (err) {
      if (wasPendingMedia) pendingMediaIds.add(id);
      throw err;
    }

    if (writeGen !== scopeGeneration) {
      return cloneEntry(updated);
    }

    entries = sortedNext;
    notify();

    const patchBody = entryToApiSnake(updated);
    // Guard: never send blank snip_data_url in PATCH unless user explicitly edited/cleared the image
    if (!snipExplicitlyTouched && (!updated.snipDataUrl || pendingMediaIds.has(id))) {
      delete patchBody.snip_data_url;
    }

    syncSingleEntryRemote(
      "PATCH",
      `/api/wrongbook/entries/${encodeURIComponent(id)}`,
      patchBody,
      id,
      updated.updatedAt
    );
    return cloneEntry(updated);
  }

  async function deleteEntry(id) {
    const idx = entries.findIndex((e) => e.id === id);
    if (idx < 0) return false;

    const writeScope = currentScope;
    entries.splice(idx, 1);
    pendingMediaIds.delete(id);
    // Always record pendingDeletes so offline / expired-token deletes cannot be resurrected after re-login
    pendingDeletes.add(id);
    const ctx = getApiContext();
    await persistLocal(entries, {
      scope: writeScope,
      deletedIds: [id],
      throwOnFailure: false,
    });
    notify();

    if (ctx.isAuthedRemote) {
      const gen = scopeGeneration;
      const inflightSync = activeSyncPromise;
      Promise.resolve(inflightSync)
        .catch(() => {})
        .then(() => {
          if (gen !== scopeGeneration) return null;
          return apiFetch(`/api/wrongbook/entries/${encodeURIComponent(id)}`, { method: "DELETE" });
        })
        .then(async (res) => {
          if (res === null || gen !== scopeGeneration) return;
          pendingDeletes.delete(id);
          await persistLocal(entries, { scope: currentScope, throwOnFailure: false });
          if (gen !== scopeGeneration) return;
          syncState = "synced";
          lastSyncedAt = new Date().toISOString();
          lastSyncError = "";
          notify();
        })
        .catch(async (err) => {
          if (gen !== scopeGeneration) return;
          if (err?.status === 404) {
            pendingDeletes.delete(id);
            await persistLocal(entries, { scope: currentScope, throwOnFailure: false });
            return;
          }
          syncState = err?.status === 401 ? "local" : "error";
          lastSyncError = err?.message || "云端删除待重试";
          notify();
        });
    }

    return true;
  }

  async function importFromLegacyNotes(studyHub) {
    if (!studyHub || typeof studyHub.collectErrorNotebook !== "function") return 0;
    const docs = studyHub.collectErrorNotebook();
    if (!Array.isArray(docs) || !docs.length) return 0;

    const activeScope = currentScope || deriveScope();
    const scopeHash = fingerprintHash(activeScope).slice(0, 8);
    const existingIds = new Set(entries.map((e) => e.id));
    const existingKeys = new Set();
    for (const e of entries) {
      const docKey = e.courseRepo && e.docPath ? `${e.courseRepo}::${e.docPath}` : e.docName;
      for (const txt of [e.thinking, e.summary, e.reflection, e.title]) {
        if (txt) {
          existingKeys.add(`${docKey}|${e.docPage}|${txt.trim()}`);
        }
      }
    }

    const newlyAdded = [];
    const nowIso = new Date().toISOString();

    for (const doc of docs) {
      if (!doc || !Array.isArray(doc.items)) continue;
      const docKey = String(doc.docKey || (doc.repo && doc.path ? `${doc.repo}::${doc.path}` : doc.docName || ""));
      const docName = sanitizeText(doc.docName || doc.path || "未命名文档", 240, false);
      const courseRepo = sanitizeText(doc.repo || "", 120, false);
      const courseTitle = sanitizeText(doc.course || doc.repo || "学习资料", 120, false);
      const docPath = sanitizeText(doc.path || "", 500, false);
      const baseTime = normalizeIsoDate(doc.updatedAt, nowIso);

      for (const item of doc.items) {
        const text = sanitizeText(item?.text || "", 4000, true);
        if (!text) continue;
        const page = clampInt(item?.page ?? 1, 1, 9999, 1);
        const dedupSig = `${docKey}|${page}|${text}`;
        const itemHash = fingerprintHash(dedupSig);
        const legacyId = `wb_leg_${scopeHash}_${itemHash}`;
        const oldLegacyId = `wb_leg_${itemHash}`;

        if (existingIds.has(legacyId) || existingIds.has(oldLegacyId) || existingKeys.has(dedupSig)) {
          continue;
        }

        const rawKinds = Array.isArray(item?.kind) ? item.kind : [item?.kind];
        const matchedMetas = rawKinds.map((k) => LEGACY_KIND_MAP[k]).filter(Boolean);
        const kindMeta = matchedMetas[0] || LEGACY_KIND_MAP.hard;
        const mergedTags = sanitizeTags(
          matchedMetas.length ? matchedMetas.flatMap((m) => m.tags) : kindMeta.tags
        );
        const mergedMastery = matchedMetas.length
          ? Math.min(...matchedMetas.map((m) => m.mastery))
          : kindMeta.mastery;
        const shortSnippet = text.replace(/\s+/g, " ").slice(0, 44);
        const title = sanitizeText(
          `${docName}${page > 0 ? ` · 第 ${page} 页` : ""} · ${shortSnippet}`,
          160,
          false
        );

        const entry = normalizeEntry({
          id: legacyId,
          courseRepo,
          courseTitle,
          docName,
          docPath,
          docPage: page,
          title,
          snipDataUrl: "",
          mastery: mergedMastery,
          difficulty: kindMeta.difficulty,
          errorTags: mergedTags,
          thinking: kindMeta.field === "thinking" ? text : "",
          summary: kindMeta.field === "summary" ? text : "",
          reflection: kindMeta.field === "reflection" ? text : "",
          aiExplanation: "",
          sourceType: inferSourceType(docName, ""),
          createdAt: baseTime,
          updatedAt: nowIso,
        });

        existingIds.add(legacyId);
        existingKeys.add(dedupSig);
        newlyAdded.push(entry);
      }
    }

    if (!newlyAdded.length) return 0;

    const writeScope = currentScope;
    const writeGen = scopeGeneration;
    const sortedNext = sortEntriesDefault([...newlyAdded, ...entries]);
    const trimmedNext = sortedNext.slice(0, MAX_LOCAL_ENTRIES);
    const evictedIds = sortedNext.slice(MAX_LOCAL_ENTRIES).map((e) => e.id);

    await persistLocal(trimmedNext, {
      scope: writeScope,
      deletedIds: evictedIds,
      throwOnFailure: true,
    });

    if (writeGen !== scopeGeneration) return newlyAdded.length;

    for (const id of evictedIds) pendingMediaIds.delete(id);
    entries = trimmedNext;
    notify();

    if (getApiContext().isAuthedRemote) {
      syncWithCloud();
    }
    return newlyAdded.length;
  }

  /* ---------- Cloud Read-Only Share Links ---------- */

  async function createCloudShare({
    title,
    description = "",
    authorLabel = "",
    entryIds,
    entries: customEntries,
    allowClone = true,
  } = {}) {
    const ctx = getApiContext();
    if (!ctx.isRemoteMode || !ctx.apiBase) {
      throw new Error("当前为本地离线模式，暂不支持生成云端分享链接；你可以导出 .aiaadc-wb.json 分享包发给同学。");
    }
    if (!ctx.token) {
      throw new Error("请先使用学号和密码登录后，再生成云端只读分享链接。");
    }

    if (hydrationPromise) {
      await hydrationPromise;
    }

    const usingCustomEntries = Array.isArray(customEntries);
    let selected = [];
    if (usingCustomEntries) {
      selected = customEntries.map((item) => normalizeEntry(item));
    } else if (Array.isArray(entryIds)) {
      const idSet = new Set(entryIds);
      selected = entries.filter((e) => idSet.has(e.id));
    } else {
      selected = [...entries];
    }

    if (!selected.length) {
      throw new Error("请至少选择 1 道错题后再创建云端分享。");
    }
    if (selected.length > MAX_SHARE_ENTRIES) {
      throw new Error(`单次云端分享最多支持 ${MAX_SHARE_ENTRIES} 道错题，请先按课程或掌握度筛选。`);
    }

    const cleanTitle = sanitizeText(title || "AIAADC 精选错题本分享", 120, false);
    const cleanDesc = sanitizeText(description || "", 500, true);
    // Privacy guard: NEVER auto-populate studentId or real name; default to safe nickname
    const cleanAuthor = sanitizeText(authorLabel || "A院同学", 32, false) || "A院同学";
    const snapshotEntries = selected.map((item) => ({
      id: item.id,
      ...entryToPublicSnapshot(item),
    }));

    const snapshotBytes = utf8ByteLength(JSON.stringify(snapshotEntries));
    if (snapshotBytes > MAX_SHARE_SNAPSHOT_BYTES) {
      throw new Error("选中错题的截图总大小超过 2.5 MB 限制，请减少分享题数后重试。");
    }

    const payload = {
      title: cleanTitle,
      description: cleanDesc,
      author_label: cleanAuthor,
      allow_clone: Boolean(allowClone),
      entries: snapshotEntries,
    };
    if (!usingCustomEntries) {
      payload.entry_ids =
        Array.isArray(entryIds) && entryIds.length
          ? entryIds.filter(isValidSafeId)
          : selected.map((e) => e.id).filter(isValidSafeId);
    }

    const res = await apiFetch("/api/wrongbook/shares", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    const share = normalizeShareRecord(res.share || res);
    return {
      shareId: share.shareId,
      shareUrl: share.shareUrl,
      share,
    };
  }

  async function listMyShares() {
    const ctx = getApiContext();
    if (!ctx.isAuthedRemote) return [];
    const res = await apiFetch("/api/wrongbook/shares", { method: "GET" });
    const list = Array.isArray(res.shares) ? res.shares : [];
    return list.map(normalizeShareRecord);
  }

  async function deleteCloudShare(shareId) {
    const cleanId = sanitizeText(shareId, 64, false);
    if (!cleanId) throw new Error("分享 ID 不能为空");
    const ctx = getApiContext();
    if (!ctx.isAuthedRemote) {
      throw new Error("请先登录账号后再删除云端分享");
    }
    await apiFetch(`/api/wrongbook/shares/${encodeURIComponent(cleanId)}`, { method: "DELETE" });
    return true;
  }

  async function fetchPublicShare(shareId) {
    const cleanId = sanitizeText(shareId, 64, false);
    if (!cleanId) throw new Error("分享链接缺少有效的分享码");
    const ctx = getApiContext();
    if (!ctx.apiBase) {
      throw new Error("未配置云端服务地址，无法读取在线分享错题本");
    }
    const res = await apiFetch(`/api/public/shares/${encodeURIComponent(cleanId)}`, { method: "GET" }, { requireAuth: false });
    const rawShare = res.share || res;
    const rawEntries = Array.isArray(rawShare.entries)
      ? rawShare.entries
      : Array.isArray(res.entries)
        ? res.entries
        : [];
    const normalizedEntries = rawEntries.map((item, idx) =>
      normalizeEntry(item, { id: `pub_${cleanId}_${idx + 1}` })
    );
    const meta = normalizeShareRecord({ ...rawShare, share_id: rawShare.share_id || cleanId, entry_count: rawShare.entry_count ?? normalizedEntries.length });
    return {
      ...meta,
      entries: normalizedEntries,
    };
  }

  async function clonePublicShare(shareId, publicEntries = []) {
    const cleanId = sanitizeText(shareId, 64, false);
    const ctx = getApiContext();

    if (ctx.isAuthedRemote && cleanId) {
      const res = await apiFetch(`/api/wrongbook/shares/${encodeURIComponent(cleanId)}/clone`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      const returnedEntries = Array.isArray(res.entries) ? res.entries.map((item) => normalizeEntry(item)) : [];
      if (returnedEntries.length) {
        const map = new Map(entries.map((e) => [e.id, e]));
        for (const item of returnedEntries) map.set(item.id, item);
        const sortedNext = sortEntriesDefault(Array.from(map.values()));
        const trimmedNext = sortedNext.slice(0, MAX_LOCAL_ENTRIES);
        const evictedIds = sortedNext.slice(MAX_LOCAL_ENTRIES).map((e) => e.id);
        await persistLocal(trimmedNext, {
          scope: currentScope,
          deletedIds: evictedIds,
          throwOnFailure: false,
        });
        for (const id of evictedIds) pendingMediaIds.delete(id);
        entries = trimmedNext;
        notify();
      } else {
        await syncWithCloud();
      }
      return {
        cloned: clampInt(res.cloned ?? returnedEntries.length, 0, MAX_LOCAL_ENTRIES, returnedEntries.length),
        skipped: clampInt(res.skipped ?? 0, 0, MAX_LOCAL_ENTRIES, 0),
        mode: "cloud",
        entries: getEntries(),
      };
    }

    let sourceList = Array.isArray(publicEntries) ? publicEntries : [];
    if (!sourceList.length && cleanId && ctx.apiBase) {
      const loaded = await fetchPublicShare(cleanId);
      if (loaded.allowClone === false) {
        throw new Error("分享者已关闭此错题本的克隆权限");
      }
      sourceList = loaded.entries || [];
    }

    if (!sourceList.length) {
      throw new Error("没有可克隆的错题内容");
    }

    const existingFps = new Set(entries.map(entryContentFingerprint));
    const nowIso = new Date().toISOString();
    const added = [];
    let skipped = 0;

    for (const rawItem of sourceList) {
      const normalized = normalizeEntry({
        ...rawItem,
        id: generateEntryId(),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      const fp = entryContentFingerprint(normalized);
      if (existingFps.has(fp)) {
        skipped += 1;
        continue;
      }
      existingFps.add(fp);
      added.push(normalized);
    }

    if (added.length) {
      const writeScope = currentScope;
      const writeGen = scopeGeneration;
      const sortedNext = sortEntriesDefault([...added, ...entries]);
      const trimmedNext = sortedNext.slice(0, MAX_LOCAL_ENTRIES);
      const evictedIds = sortedNext.slice(MAX_LOCAL_ENTRIES).map((e) => e.id);
      await persistLocal(trimmedNext, {
        scope: writeScope,
        deletedIds: evictedIds,
        throwOnFailure: true,
      });
      if (writeGen === scopeGeneration) {
        for (const id of evictedIds) pendingMediaIds.delete(id);
        entries = trimmedNext;
        notify();
      }
    }

    return {
      cloned: added.length,
      skipped,
      mode: "local",
      entries: getEntries(),
    };
  }

  /* ---------- Offline JSON Share Pack Export & Strict Import ---------- */

  function exportJsonPack(targetEntries, meta = {}) {
    const list = Array.isArray(targetEntries) ? targetEntries : entries;
    const cleanEntries = list.map(entryToPackItem);
    const title = sanitizeText(meta.title || "AIAADC 错题本分享包", 120, false);
    const pack = {
      format: PACK_FORMAT,
      version: PACK_VERSION,
      exportedAt: new Date().toISOString(),
      title,
      description: sanitizeText(meta.description || "", 500, true),
      authorLabel: sanitizeText(meta.authorLabel || "A院同学", 32, false) || "A院同学",
      entryCount: cleanEntries.length,
      entries: cleanEntries,
    };
    const json = JSON.stringify(pack, null, 2);
    const filename = `${safeFilename(title)}_${formatDateStamp()}.aiaadc-wb.json`;
    triggerTextDownload(json, filename, "application/json;charset=utf-8");
    return json;
  }

  async function importJsonPack(rawText) {
    let parsed = rawText;
    if (typeof rawText === "string") {
      const cleanStr = rawText.replace(/^\uFEFF/, "").trim();
      if (!cleanStr) {
        throw new Error("导入内容为空，请选择有效的 .aiaadc-wb.json 文件");
      }
      try {
        parsed = JSON.parse(cleanStr);
      } catch {
        throw new Error("JSON 解析失败，请确认导入的是未损坏的 .aiaadc-wb.json 错题本分享包");
      }
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("文件结构无效，请选择标准的 .aiaadc-wb.json 错题本分享包");
    }
    if (parsed.format && parsed.format !== PACK_FORMAT) {
      throw new Error("不支持的文件格式标识，请选择 AIAADC 错题本导出的 .aiaadc-wb.json 文件");
    }
    if (!Array.isArray(parsed.entries)) {
      throw new Error("分享包中缺少 entries 错题数组");
    }

    const existingFps = new Set(entries.map(entryContentFingerprint));
    const nowIso = new Date().toISOString();
    const added = [];
    let skipped = 0;

    for (const rawItem of parsed.entries.slice(0, MAX_LOCAL_ENTRIES)) {
      if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
        skipped += 1;
        continue;
      }

      // Explicitly validate image Data URL (blocks javascript:, svg, http:, non-image URLs)
      const rawSnip = rawItem.snipDataUrl ?? rawItem.snip_data_url ?? "";
      const safeSnip = sanitizeImageDataUrl(rawSnip, MAX_IMAGE_DECODED_BYTES);

      // Must contain meaningful user content
      const hasMeaningfulContent = Boolean(
        sanitizeText(rawItem.title ?? "", 160, false) ||
          sanitizeText(rawItem.thinking ?? "", 6000, true) ||
          sanitizeText(rawItem.summary ?? "", 4000, true) ||
          sanitizeText(rawItem.reflection ?? "", 4000, true) ||
          sanitizeText(rawItem.aiExplanation ?? rawItem.ai_explanation ?? "", 8000, true) ||
          safeSnip
      );
      if (!hasMeaningfulContent) {
        skipped += 1;
        continue;
      }

      // Construct strictly whitelisted entry with a brand-new safe ID (never trusts external id or sensitive fields)
      const cleanEntry = normalizeEntry({
        id: generateEntryId(),
        courseRepo: rawItem.courseRepo ?? rawItem.course_repo ?? rawItem.repo ?? "",
        courseTitle: rawItem.courseTitle ?? rawItem.course_title ?? rawItem.course ?? "",
        docName: rawItem.docName ?? rawItem.doc_name ?? "",
        docPath: rawItem.docPath ?? rawItem.doc_path ?? "",
        docPage: rawItem.docPage ?? rawItem.doc_page ?? rawItem.page ?? 1,
        title: rawItem.title ?? "",
        snipDataUrl: safeSnip,
        mastery: rawItem.mastery ?? 2,
        difficulty: rawItem.difficulty ?? 3,
        errorTags: rawItem.errorTags ?? rawItem.error_tags ?? [],
        thinking: rawItem.thinking ?? "",
        summary: rawItem.summary ?? "",
        reflection: rawItem.reflection ?? "",
        aiExplanation: rawItem.aiExplanation ?? rawItem.ai_explanation ?? "",
        sourceType: rawItem.sourceType ?? rawItem.source_type ?? "",
        createdAt: rawItem.createdAt ?? rawItem.created_at ?? nowIso,
        updatedAt: nowIso,
      });

      const fp = entryContentFingerprint(cleanEntry);
      if (existingFps.has(fp)) {
        skipped += 1;
        continue;
      }

      existingFps.add(fp);
      added.push(cleanEntry);
    }

    if (added.length) {
      const writeScope = currentScope;
      const writeGen = scopeGeneration;
      const sortedNext = sortEntriesDefault([...added, ...entries]);
      const trimmedNext = sortedNext.slice(0, MAX_LOCAL_ENTRIES);
      const evictedIds = sortedNext.slice(MAX_LOCAL_ENTRIES).map((e) => e.id);

      await persistLocal(trimmedNext, {
        scope: writeScope,
        deletedIds: evictedIds,
        throwOnFailure: true,
      });

      if (writeGen === scopeGeneration) {
        for (const id of evictedIds) pendingMediaIds.delete(id);
        entries = trimmedNext;
        notify();
        if (getApiContext().isAuthedRemote) {
          syncWithCloud();
        }
      }
    }

    return {
      imported: added.length,
      skipped,
    };
  }

  /* ---------- Exporters: Markdown & Printable Academic A4 PDF ---------- */

  function exportMarkdown(targetEntries, opts = {}) {
    const list = Array.isArray(targetEntries) ? targetEntries : entries;
    const md = buildWrongbookMarkdown(list, opts);
    const suffix = opts.includeAnswers === false ? "_自测版" : "";
    const filename = `${safeFilename(opts.title || "AIAADC-错题本")}${suffix}_${formatDateStamp()}.md`;
    triggerTextDownload(md, filename, "text/markdown;charset=utf-8");
    return md;
  }

  function exportPrintablePdf(targetEntries, opts = {}) {
    const list = Array.isArray(targetEntries) ? targetEntries : entries;
    const html = buildPrintableHtml(list, opts);
    const method = openPrintDocument(html);
    return {
      ok: true,
      method,
      html,
    };
  }

  /* ---------- Initial Hydration ---------- */
  currentScope = deriveScope();
  const initGen = scopeGeneration;
  const initHydration = startScopeLoad();
  if (getApiContext().isAuthedRemote) {
    Promise.resolve()
      .then(() => initHydration)
      .then(() => {
        if (initGen === scopeGeneration) return syncWithCloud();
      });
  }

  return {
    getScope,
    getSyncState,
    syncWithCloud,
    refreshScope,
    whenHydrated: () => hydrationPromise,
    getEntries,
    getEntry,
    filterEntries,
    getStats,
    getWeakPriorityEntries: getWeakPriorityEntriesForScope,
    addEntry,
    updateEntry,
    deleteEntry,
    importFromLegacyNotes,
    createCloudShare,
    listMyShares,
    deleteCloudShare,
    fetchPublicShare,
    clonePublicShare,
    exportJsonPack,
    importJsonPack,
    exportMarkdown,
    exportPrintablePdf,
    buildShareUrl,
  };
}

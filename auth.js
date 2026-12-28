/* ==========================================================================
   AIAADC Study Portal v31 — Unified Auth, Student Roster & Multi-Protocol AI Engine
   - Zero plaintext passwords in repo or localStorage (salted PBKDF2-SHA256!)
   - Multi-Protocol AI Client Engine (Real-Time SSE Streaming + JSON Fallback):
     1) OpenAI Chat Completions (/v1/chat/completions)
     2) OpenAI Responses API (/v1/responses)
     3) Anthropic Messages API (/v1/messages)
     4) Google Gemini Native API (/v1beta/models/{model}:streamGenerateContent?alt=sse)
   - Pure BYOK multi-profile store (aiaadc-personal-ai-v2) with seamless legacy
     migration, automatic model discovery, text + vision connectivity testing,
     multi-turn conversation history, reasoning extraction, AbortSignal stop
     control, and zero-trace Cloudflare Worker CORS-free streaming proxy.
   ========================================================================== */

const ADMIN_CRED_KEY = "aiaadc-admin-cred-v1";
const ADMIN_LOCK_KEY = "aiaadc-admin-lock-v1";
const SESSION_KEY = "aiaadc-auth-session-v1";
const ROSTER_KEY = "aiaadc-student-roster-v1";
const POLICY_KEY = "aiaadc-site-policy-v1";
const AI_USAGE_KEY = "aiaadc-ai-usage-v1";
const PERSONAL_AI_KEY = "aiaadc-personal-ai-v2";
const LEGACY_PERSONAL_AI_KEYS = ["aiaadc-ai-cfg-v1", "aiaadc-local-ai-v1"];

const MODELS_TIMEOUT_MS = 20000;
const TEST_TIMEOUT_MS = 30000;
const CHAT_TIMEOUT_MS = 180000;
const MAX_HISTORY_MESSAGES = 8;

// Valid 32x32 solid red PNG (99 bytes) accepted by all mainstream vision models
const TINY_VISION_TEST_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKklEQVR42mO4o6ZGU8QwasGoBaMWjFowasGoBaMWjFowasGoBaMWDBULAIjyoD2JhwFtAAAAAElFTkSuQmCC";

export const AI_PROTOCOLS = Object.freeze([
  Object.freeze({
    id: "openai-chat",
    name: "OpenAI Chat Completions",
    short: "OpenAI 兼容",
    pathHint: "/v1/chat/completions",
    desc: "最通用协议，兼容 OpenAI / DeepSeek / 通义 / 智谱 / 硅基流动 / One-API / New-API 等中转站",
  }),
  Object.freeze({
    id: "openai-responses",
    name: "OpenAI Responses API",
    short: "OpenAI Responses",
    pathHint: "/v1/responses",
    desc: "OpenAI 新一代 Responses 协议，适合 GPT-5 / o3 / o4 等新接口中转",
  }),
  Object.freeze({
    id: "anthropic-messages",
    name: "Anthropic Messages",
    short: "Claude Messages",
    pathHint: "/v1/messages",
    desc: "Claude 官方及各类 Anthropic Messages 协议中转站（x-api-key）",
  }),
  Object.freeze({
    id: "gemini-native",
    name: "Google Gemini 原生",
    short: "Gemini Native",
    pathHint: "/v1beta/models/...:generateContent",
    desc: "Google AI Studio 官方及 Gemini 原生中转（x-goog-api-key）",
  }),
]);

export const AI_PROVIDER_PRESETS = Object.freeze([
  Object.freeze({
    id: "openai",
    name: "OpenAI 官方",
    protocol: "openai-chat",
    baseUrl: "https://api.openai.com/v1",
    sampleModel: "gpt-4o-mini",
  }),
  Object.freeze({
    id: "deepseek",
    name: "DeepSeek",
    protocol: "openai-chat",
    baseUrl: "https://api.deepseek.com/v1",
    sampleModel: "deepseek-chat",
  }),
  Object.freeze({
    id: "zhipu",
    name: "智谱 GLM",
    protocol: "openai-chat",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    sampleModel: "glm-4-flash",
  }),
  Object.freeze({
    id: "qwen",
    name: "通义千问",
    protocol: "openai-chat",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    sampleModel: "qwen-vl-max",
  }),
  Object.freeze({
    id: "siliconflow",
    name: "硅基流动",
    protocol: "openai-chat",
    baseUrl: "https://api.siliconflow.cn/v1",
    sampleModel: "Qwen/Qwen2.5-VL-72B-Instruct",
  }),
  Object.freeze({
    id: "anthropic",
    name: "Anthropic Claude",
    protocol: "anthropic-messages",
    baseUrl: "https://api.anthropic.com/v1",
    sampleModel: "claude-sonnet-4-20250514",
  }),
  Object.freeze({
    id: "gemini",
    name: "Google Gemini",
    protocol: "gemini-native",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    sampleModel: "gemini-2.5-flash",
  }),
  Object.freeze({
    id: "custom",
    name: "自定义中转站 (One-API / New-API)",
    protocol: "openai-chat",
    baseUrl: "",
    sampleModel: "",
  }),
]);

export const DEFAULT_SYSTEM_PROMPT = [
  "你是华中科技大学人工智能与自动化学院（AIAADC）的官方课程学习助教。",
  "请根据学生圈选的试卷截图、页码与批注疑问，用清晰、严谨、有条理的中文进行讲解：",
  "1. 先点明本题核心考点与解题突破口；",
  "2. 给出规范的分步推导过程，数学公式请使用标准 LaTeX（行内用 $...$，独立多行公式、方程组或矩阵用 $$...$$）；",
  "3. 对比要点、参数或真值表时可使用标准 Markdown 表格；必要时可用 \x60\x60\x60mermaid 代码块绘制清晰的结构图、流程图或状态转移图；",
  "4. 提醒常见易错点与踩坑处；若学生提供了自己的思路或圈画，先肯定正确部分，再指出需要修正的地方。",
].join("\n");

const DEFAULT_POLICY = {
  studentLoginMode: "format", // "roster" | "format" (open HUST student ID format before roster import)
  aiEnabled: true,
  requireLoginForAi: true, // Protects college shared AI quota; personal BYOK is never blocked
  requireLoginForUpload: true, // Mandatory login gate ensures traceable submissions!
  aiMode: "prompt-only", // "proxy" | "direct" | "prompt-only"
  aiProtocol: "openai-chat",
  aiEndpoint: "",
  aiModel: "",
  aiApiKey: "", // Stored locally only in admin browser; NEVER committed to GitHub!
  defaultDailyQuota: 20,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
};

const VALID_PROTOCOL_IDS = new Set(AI_PROTOCOLS.map((p) => p.id));
const VERSION_SEGMENT_RE = /(?:\/v\d+(?:(?:alpha|beta|preview)\d*)?|\/openai)$/i;
const VISION_MODEL_RE =
  /(gpt-4o|gpt-4\.1|gpt-4-vision|gpt-5|chatgpt-4o|(?:^|[-_/])o[134](?:$|[-_.])|claude-3|claude-4|claude-sonnet|claude-opus|claude-haiku|gemini-|qwen.*vl|qvq|glm-4v|glm-4\.5v|glm-4\.6v|internvl|pixtral|llava|minicpm-v|step-1v|doubao.*vision|vision|\bvl\b|-vl)/i;
const NON_VISION_MODEL_RE = /(embedding|embed-|tts-|whisper|dall-e|moderation|rerank|bge-)/i;

/* ==========================================================================
   Multi-Protocol Normalization, URL Builder & Response Parsers
   ========================================================================== */

export function normalizeAiProtocol(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (VALID_PROTOCOL_IDS.has(s)) return s;
  if (s === "openai" || s === "chat" || s === "chat-completions") return "openai-chat";
  if (s === "responses" || s === "response") return "openai-responses";
  if (s === "anthropic" || s === "claude" || s === "messages") return "anthropic-messages";
  if (s === "gemini" || s === "google" || s === "google-gemini") return "gemini-native";
  return "openai-chat";
}

export function getAiProtocolMeta(protocol) {
  const id = normalizeAiProtocol(protocol);
  return AI_PROTOCOLS.find((p) => p.id === id) || AI_PROTOCOLS[0];
}

function detectProtocolFromUrl(rawUrl) {
  const s = String(rawUrl || "").trim().toLowerCase();
  if (!s) return "openai-chat";
  if (/:(?:stream)?generatecontent\b|generativelanguage\.googleapis\.com/.test(s)) return "gemini-native";
  if (/\/messages(?:$|[/?#])|api\.anthropic\.com/.test(s)) return "anthropic-messages";
  if (/\/responses(?:$|[/?#])/.test(s)) return "openai-responses";
  return "openai-chat";
}

function parseUrlParts(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;

  // Handle full http(s) URLs cleanly
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      return {
        prefix: u.origin,
        pathname: u.pathname.replace(/\/+$/, ""),
        search: u.search || "",
      };
    } catch {
      // Fall through to string parser
    }
  }

  // Handle schemeless host URLs like "api.deepseek.com/v1"
  if (!trimmed.startsWith("/") && !/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    try {
      const u = new URL(`https://${trimmed}`);
      if (u.hostname) {
        return {
          prefix: u.origin,
          pathname: u.pathname.replace(/\/+$/, ""),
          search: u.search || "",
        };
      }
    } catch {
      // Fall through
    }
  }

  // Fallback for relative paths or partially typed inputs
  const qIdx = trimmed.indexOf("?");
  const main = (qIdx >= 0 ? trimmed.slice(0, qIdx) : trimmed).replace(/\/+$/, "");
  const search = qIdx >= 0 ? trimmed.slice(qIdx) : "";
  return { prefix: "", pathname: main, search };
}

function stripKnownEndpointSuffix(pathname) {
  let p = String(pathname || "").replace(/\/+$/, "");
  p = p.replace(/\/chat\/completions$/i, "");
  p = p.replace(/\/responses$/i, "");
  p = p.replace(/\/messages$/i, "");
  p = p.replace(/\/models\/[^/]+:(?:stream)?generateContent$/i, "");
  p = p.replace(/\/models$/i, "");
  return p.replace(/\/+$/, "");
}

/**
 * Normalize a user-supplied base URL into the exact request URL for each of the
 * 4 supported AI protocols (100% aligned with backend buildUpstreamChatUrl).
 * Eliminates the classic "POST /v1 -> 404" pitfall!
 */
export function normalizeAiEndpoint(baseUrl, protocol = "openai-chat", model = "") {
  const parts = parseUrlParts(baseUrl);
  if (!parts) return "";
  const proto = normalizeAiProtocol(protocol);
  const { prefix, search } = parts;
  let pathname = parts.pathname;

  if (proto === "openai-chat") {
    if (/\/chat\/completions$/i.test(pathname)) {
      return `${prefix}${pathname}${search}`;
    }
    pathname = stripKnownEndpointSuffix(pathname);
    const suffix = VERSION_SEGMENT_RE.test(pathname) ? "/chat/completions" : "/v1/chat/completions";
    return `${prefix}${pathname}${suffix}${search}`;
  }

  if (proto === "openai-responses") {
    if (/\/responses$/i.test(pathname)) {
      return `${prefix}${pathname}${search}`;
    }
    pathname = stripKnownEndpointSuffix(pathname);
    const suffix = VERSION_SEGMENT_RE.test(pathname) ? "/responses" : "/v1/responses";
    return `${prefix}${pathname}${suffix}${search}`;
  }

  if (proto === "anthropic-messages") {
    if (/\/messages$/i.test(pathname)) {
      return `${prefix}${pathname}${search}`;
    }
    pathname = stripKnownEndpointSuffix(pathname);
    const suffix = VERSION_SEGMENT_RE.test(pathname) ? "/messages" : "/v1/messages";
    return `${prefix}${pathname}${suffix}${search}`;
  }

  // gemini-native (strip ?alt=sse on non-streaming :generateContent so pasted stream URLs don't 400)
  const cleanGeminiSearch = (() => {
    if (!search) return "";
    try {
      const sp = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
      if (String(sp.get("alt") || "").toLowerCase() === "sse") sp.delete("alt");
      const out = sp.toString();
      return out ? `?${out}` : "";
    } catch {
      return search;
    }
  })();
  const cleanModel = String(model || "").trim().replace(/^models\//i, "");
  const modelSeg = cleanModel ? encodeURIComponent(cleanModel) : "{model}";

  const existingGeminiMatch = pathname.match(/^(.*)\/models\/([^/:]+):(?:stream)?generateContent$/i);
  if (existingGeminiMatch) {
    const basePart = existingGeminiMatch[1];
    const targetSeg = cleanModel ? encodeURIComponent(cleanModel) : existingGeminiMatch[2];
    return `${prefix}${basePart}/models/${targetSeg}:generateContent${cleanGeminiSearch}`;
  }

  pathname = stripKnownEndpointSuffix(pathname);
  const suffix = VERSION_SEGMENT_RE.test(pathname)
    ? `/models/${modelSeg}:generateContent`
    : `/v1beta/models/${modelSeg}:generateContent`;
  return `${prefix}${pathname}${suffix}${cleanGeminiSearch}`;
}

/**
 * Build the GET /models discovery URL for all 4 AI protocols.
 */
export function buildAiModelsUrl(baseUrl, protocol = "openai-chat") {
  const parts = parseUrlParts(baseUrl);
  if (!parts) return "";
  const proto = normalizeAiProtocol(protocol);
  const { prefix, search } = parts;
  const pathname = stripKnownEndpointSuffix(parts.pathname);

  if (proto === "gemini-native") {
    const suffix = VERSION_SEGMENT_RE.test(pathname) ? "/models" : "/v1beta/models";
    return `${prefix}${pathname}${suffix}${search}`;
  }

  const suffix = VERSION_SEGMENT_RE.test(pathname) ? "/models" : "/v1/models";
  return `${prefix}${pathname}${suffix}${search}`;
}

export function inferVisionSupport(modelId) {
  const id = String(modelId || "").trim();
  if (!id || NON_VISION_MODEL_RE.test(id)) return false;
  return VISION_MODEL_RE.test(id);
}

export function splitThinkTags(rawText) {
  const text = String(rawText ?? "");
  const thoughts = [];
  const cleaned = text.replace(/<think>([\s\S]*?)<\/think>/gi, (_, inner) => {
    const t = String(inner || "").trim();
    if (t) thoughts.push(t);
    return "";
  });
  return {
    reply: cleaned.trim(),
    reasoning: thoughts.join("\n\n").trim(),
  };
}

export function extractAiResponseParts(json, protocol = "openai-chat") {
  const proto = normalizeAiProtocol(protocol);
  let reply = "";
  const thinkChunks = [];

  if (proto === "openai-chat") {
    const choice = json?.choices?.[0];
    const msg = choice?.message || {};
    if (typeof msg.content === "string") {
      reply = msg.content;
    } else if (Array.isArray(msg.content)) {
      const rParts = [];
      for (const part of msg.content) {
        if (!part) continue;
        if (typeof part === "string") {
          rParts.push(part);
        } else if (part.type === "thinking" || part.type === "reasoning") {
          if (part.thinking || part.text) thinkChunks.push(String(part.thinking || part.text));
        } else if (typeof part.text === "string") {
          rParts.push(part.text);
        } else if (typeof part.content === "string") {
          rParts.push(part.content);
        }
      }
      reply = rParts.join("");
    } else if (typeof choice?.text === "string") {
      reply = choice.text;
    }

    for (const key of ["reasoning_content", "reasoning", "thinking"]) {
      const val = msg[key] ?? choice?.[key];
      if (typeof val === "string" && val.trim()) {
        thinkChunks.push(val.trim());
      } else if (Array.isArray(val)) {
        const joined = val.map((x) => (typeof x === "string" ? x : x?.text || x?.thinking || "")).filter(Boolean).join("\n");
        if (joined.trim()) thinkChunks.push(joined.trim());
      }
    }
  } else if (proto === "openai-responses") {
    if (typeof json?.output_text === "string" && json.output_text.trim()) {
      reply = json.output_text;
    }
    const rParts = [];
    for (const item of Array.isArray(json?.output) ? json.output : []) {
      if (!item) continue;
      if (item.type === "reasoning") {
        for (const s of Array.isArray(item.summary) ? item.summary : []) {
          if (typeof s?.text === "string" && s.text.trim()) thinkChunks.push(s.text.trim());
        }
        for (const c of Array.isArray(item.content) ? item.content : []) {
          if (typeof c?.text === "string" && c.text.trim()) thinkChunks.push(c.text.trim());
        }
        continue;
      }
      for (const c of Array.isArray(item.content) ? item.content : []) {
        if (!c) continue;
        if (c.type === "reasoning" || c.type === "thinking" || c.type === "summary_text") {
          if (typeof c.text === "string" && c.text.trim()) thinkChunks.push(c.text.trim());
        } else if (c.type === "output_text" || c.type === "text" || typeof c.text === "string") {
          rParts.push(String(c.text || ""));
        }
      }
    }
    if (!reply && rParts.length) reply = rParts.join("");
    if (!reply && typeof json?.choices?.[0]?.message?.content === "string") {
      reply = json.choices[0].message.content;
    }
  } else if (proto === "anthropic-messages") {
    if (Array.isArray(json?.content)) {
      const rParts = [];
      for (const block of json.content) {
        if (!block) continue;
        if (block.type === "thinking") {
          const t = String(block.thinking || block.text || "").trim();
          if (t) thinkChunks.push(t);
        } else if (block.type === "text" && typeof block.text === "string") {
          rParts.push(block.text);
        }
      }
      reply = rParts.join("");
    } else if (typeof json?.content === "string") {
      reply = json.content;
    }
  } else if (proto === "gemini-native") {
    const parts = json?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      const rParts = [];
      for (const part of parts) {
        if (!part || typeof part.text !== "string") continue;
        if (part.thought === true) {
          if (part.text.trim()) thinkChunks.push(part.text.trim());
        } else {
          rParts.push(part.text);
        }
      }
      reply = rParts.join("");
    }
  }

  // Also extract inline <think>...</think> blocks if present in reply
  const split = splitThinkTags(reply);
  if (split.reasoning) {
    thinkChunks.push(split.reasoning);
    reply = split.reply;
  }

  // Deduplicate identical reasoning blocks
  const uniqueThoughts = [];
  for (const t of thinkChunks) {
    const clean = String(t || "").trim();
    if (clean && !uniqueThoughts.includes(clean)) uniqueThoughts.push(clean);
  }

  return {
    reply: String(reply || "").trim(),
    reasoning: uniqueThoughts.join("\n\n").trim(),
  };
}

export function parseModelsResponse(json, protocol = "openai-chat") {
  const proto = normalizeAiProtocol(protocol);
  const seen = new Set();
  const out = [];

  if (proto === "gemini-native" || (Array.isArray(json?.models) && !Array.isArray(json?.data))) {
    const rawList = Array.isArray(json?.models)
      ? json.models
      : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
    for (const item of rawList) {
      if (!item) continue;
      if (
        typeof item === "object" &&
        Array.isArray(item.supportedGenerationMethods) &&
        !item.supportedGenerationMethods.includes("generateContent")
      ) {
        continue;
      }
      const rawId = typeof item === "string" ? item : item.name || item.id || "";
      const id = String(rawId).trim().replace(/^models\//i, "");
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const displayName = typeof item === "object" ? String(item.displayName || "").trim() : "";
      out.push({
        id,
        label: displayName && displayName !== id ? `${displayName} (${id})` : id,
        ownedBy: "google",
        vision: inferVisionSupport(id),
      });
    }
  } else {
    const rawList = Array.isArray(json)
      ? json
      : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.models)
          ? json.models
          : [];
    for (const item of rawList) {
      if (!item) continue;
      const rawId = typeof item === "string" ? item : item.id || item.name || "";
      const id = String(rawId).trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const displayName = typeof item === "object" ? String(item.display_name || item.displayName || "").trim() : "";
      const ownedBy =
        typeof item === "object"
          ? String(item.owned_by || item.ownedBy || (proto === "anthropic-messages" ? "anthropic" : "")).trim()
          : "";
      out.push({
        id,
        label: displayName && displayName !== id ? `${displayName} (${id})` : id,
        ownedBy,
        vision: inferVisionSupport(id),
      });
    }
  }

  out.sort((a, b) => a.id.localeCompare(b.id));
  return out;
}

function parseDataUrl(dataUrl) {
  const m = String(dataUrl || "").match(/^data:([^;,]+);base64,(.+)$/i);
  if (!m) return null;
  return { mimeType: m[1].trim(), data: m[2].trim() };
}

function isCorsOrNetworkError(err) {
  if (!err) return false;
  if (err.name === "AbortError") return false;
  if (err instanceof TypeError) return true;
  return /failed to fetch|networkerror|load failed|cors|net::err/i.test(String(err.message || ""));
}

function scrubDirectSecret(text, apiKey = "") {
  let out = String(text || "");
  const k = String(apiKey || "").trim();
  if (k && k.length >= 6) {
    out = out.split(k).join("[REDACTED]");
  }
  out = out
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, "sk-***")
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "AIza***")
    .replace(/([?&]key=)[^&\s]+/gi, "$1***");
  return out;
}

function formatUpstreamHttpError(status, rawText, resolvedUrl = "", apiKey = "") {
  let detail = "";
  try {
    const parsed = JSON.parse(rawText);
    const errObj = parsed && typeof parsed.error === "object" && parsed.error ? parsed.error : null;
    detail =
      errObj?.message ||
      (typeof parsed?.error === "string" ? parsed.error : "") ||
      parsed?.message ||
      "";
  } catch {
    detail = String(rawText || "").replace(/\s+/g, " ").trim().slice(0, 160);
  }
  const safeDetail = scrubDirectSecret(detail, apiKey);
  const safeUrl = scrubDirectSecret(resolvedUrl, apiKey);
  const suffix = safeDetail ? `：${String(safeDetail).slice(0, 180)}` : "";
  if (status === 401 || status === 403) {
    return `鉴权失败 (HTTP ${status})，请检查 API Key 是否正确或权限是否足够${suffix}`;
  }
  if (status === 404) {
    return `接口路径不存在 (HTTP 404)${safeUrl ? ` [${safeUrl}]` : ""}，请检查协议类型、Base URL 或模型名是否正确${suffix}`;
  }
  if (status === 429) {
    return `请求频次超限或额度不足 (HTTP 429)${suffix}`;
  }
  return `AI 接口返回 HTTP ${status}${suffix}`;
}

export function toGeminiStreamUrl(resolvedUrl) {
  const swapped = String(resolvedUrl || "").replace(/:(?:stream)?generateContent\b/i, ":streamGenerateContent");
  try {
    const u = new URL(swapped);
    if (!u.searchParams.has("alt")) u.searchParams.set("alt", "sse");
    return u.toString();
  } catch {
    if (!swapped) return "";
    return swapped.includes("?") ? `${swapped}&alt=sse` : `${swapped}?alt=sse`;
  }
}

function makeUserAbortError() {
  const e = new Error("已停止生成");
  e.name = "AbortError";
  e.code = "ABORTED";
  return e;
}

function isUserAbortError(err, externalSignal = null) {
  if (externalSignal?.aborted) return true;
  if (!err) return false;
  return err.code === "ABORTED" || (err.name === "AbortError" && err.code !== "TIMEOUT");
}

async function fetchStreamable(url, options = {}, timeoutMs = CHAT_TIMEOUT_MS) {
  const externalSignal = options.signal || null;
  if (externalSignal?.aborted) {
    throw makeUserAbortError();
  }
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timedOut = false;
  let timer = null;
  const onExternalAbort = () => {
    try {
      ctrl?.abort(externalSignal?.reason);
    } catch {
      ctrl?.abort();
    }
  };
  if (ctrl && externalSignal) {
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  if (ctrl && timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, timeoutMs);
    timer?.unref?.();
  }
  const cleanup = () => {
    if (timer != null) {
      clearTimeout(timer);
      timer = null;
    }
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  };
  const fetchOpts = { ...options };
  if (ctrl) fetchOpts.signal = ctrl.signal;
  try {
    const resp = await fetch(url, fetchOpts);
    // Clear first-byte timer immediately once response headers arrive so streaming never trips timeout!
    if (timer != null) {
      clearTimeout(timer);
      timer = null;
    }
    return { resp, cleanup };
  } catch (err) {
    cleanup();
    if (timedOut) {
      const e = new Error(`请求超时（超过 ${Math.round(timeoutMs / 1000)} 秒未响应），请检查网络或模型响应速度`);
      e.code = "TIMEOUT";
      throw e;
    }
    if (externalSignal?.aborted || err?.name === "AbortError") {
      throw makeUserAbortError();
    }
    throw err;
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = CHAT_TIMEOUT_MS) {
  const { resp, cleanup } = await fetchStreamable(url, options, timeoutMs);
  cleanup();
  return resp;
}

function createThinkStreamSplitter() {
  const OPEN_TAG = "<think>";
  const CLOSE_TAG = "</think>";
  let inThink = false;
  let buf = "";

  const computeHold = (str, tag) => {
    const maxCheck = Math.min(str.length, tag.length - 1);
    if (maxCheck <= 0) return 0;
    const lowerTail = str.slice(-maxCheck).toLowerCase();
    for (let k = maxCheck; k >= 1; k--) {
      if (tag.startsWith(lowerTail.slice(lowerTail.length - k))) return k;
    }
    return 0;
  };

  return {
    push(chunk) {
      if (!chunk) return { text: "", reasoning: "" };
      buf += String(chunk);
      let text = "";
      let reasoning = "";
      while (buf.length > 0) {
        if (!inThink) {
          const m = buf.match(/<think>/i);
          if (m && typeof m.index === "number") {
            if (m.index > 0) text += buf.slice(0, m.index);
            buf = buf.slice(m.index + OPEN_TAG.length);
            inThink = true;
            continue;
          }
          const hold = computeHold(buf, OPEN_TAG);
          if (buf.length > hold) {
            text += buf.slice(0, buf.length - hold);
            buf = buf.slice(buf.length - hold);
          }
          break;
        } else {
          const m = buf.match(/<\/think>/i);
          if (m && typeof m.index === "number") {
            if (m.index > 0) reasoning += buf.slice(0, m.index);
            buf = buf.slice(m.index + CLOSE_TAG.length);
            inThink = false;
            continue;
          }
          const hold = computeHold(buf, CLOSE_TAG);
          if (buf.length > hold) {
            reasoning += buf.slice(0, buf.length - hold);
            buf = buf.slice(buf.length - hold);
          }
          break;
        }
      }
      return { text, reasoning };
    },
    flush() {
      const rem = buf;
      buf = "";
      if (!rem) return { text: "", reasoning: "" };
      return inThink ? { text: "", reasoning: rem } : { text: rem, reasoning: "" };
    },
  };
}

/**
 * Parse a single SSE `data:` payload for either the Worker's normalized SSE
 * schema or any of the 4 direct upstream protocols.
 * Returns `null` if `payload` is incomplete/non-JSON (for multi-line framing).
 */
export function parseSseDataPayload(payload, protocol = "normalized", eventName = "") {
  const raw = String(payload ?? "").trim();
  if (!raw) return { delta: "", reasoningDelta: "", done: false, error: "", quota: null };
  if (raw === "[DONE]") return { delta: "", reasoningDelta: "", done: true, error: "", quota: null };

  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!json || typeof json !== "object") {
    return { delta: "", reasoningDelta: "", done: false, error: "", quota: null };
  }

  const quota = json.quota && typeof json.quota === "object" ? json.quota : null;
  const extractErr = (obj) => {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    if (typeof obj.message === "string") return obj.message;
    return "";
  };

  if (protocol === "normalized") {
    const err = extractErr(json.error) || (eventName === "error" ? extractErr(json) || "上游流式响应出错" : "");
    const delta = typeof json.delta === "string" ? json.delta : "";
    const reasoningDelta = typeof json.reasoningDelta === "string" ? json.reasoningDelta : "";
    return { delta, reasoningDelta, done: Boolean(json.done), error: err, quota };
  }

  const proto = normalizeAiProtocol(protocol);
  let delta = "";
  let reasoningDelta = "";
  let done = false;
  let error = "";

  if (proto === "openai-chat") {
    if (json.error) error = extractErr(json.error);
    const choice = json.choices?.[0];
    if (choice) {
      const d = choice.delta || {};
      if (typeof d.content === "string") {
        delta += d.content;
      } else if (Array.isArray(d.content)) {
        for (const part of d.content) {
          if (!part) continue;
          if (typeof part === "string") delta += part;
          else if (part.type === "thinking" || part.type === "reasoning") {
            reasoningDelta += String(part.thinking || part.text || "");
          } else if (typeof part.text === "string") {
            delta += part.text;
          }
        }
      } else if (typeof choice.text === "string") {
        delta += choice.text;
      }
      for (const key of ["reasoning_content", "reasoning", "thinking"]) {
        const val =
          typeof d[key] === "string" && d[key]
            ? d[key]
            : typeof choice[key] === "string" && choice[key]
              ? choice[key]
              : "";
        if (val) {
          reasoningDelta += val;
          break;
        }
      }
    } else if (typeof json.delta === "string" || typeof json.reasoningDelta === "string") {
      if (typeof json.delta === "string") delta += json.delta;
      if (typeof json.reasoningDelta === "string") reasoningDelta += json.reasoningDelta;
    }
  } else if (proto === "openai-responses") {
    const evType = String(json.type || eventName || "");
    if (evType === "response.output_text.delta") {
      if (typeof json.delta === "string") delta += json.delta;
    } else if (
      evType === "response.reasoning_summary_text.delta" ||
      evType === "response.reasoning_text.delta" ||
      evType === "response.thinking.delta"
    ) {
      if (typeof json.delta === "string") reasoningDelta += json.delta;
    } else if (evType === "response.content_part.delta") {
      if (typeof json.delta === "string") delta += json.delta;
      else if (typeof json.delta?.text === "string") delta += json.delta.text;
    } else if (evType === "response.completed" || evType === "response.done") {
      done = true;
    } else if (evType === "error" || evType === "response.failed") {
      error =
        extractErr(json.error) ||
        extractErr(json.response?.error) ||
        (typeof json.message === "string" ? json.message : "上游流式响应出错");
    } else if (json.error) {
      error = extractErr(json.error);
    }
  } else if (proto === "anthropic-messages") {
    const evType = String(json.type || eventName || "");
    if (evType === "content_block_start") {
      const blk = json.content_block;
      if (blk?.type === "text" && typeof blk.text === "string" && blk.text) {
        delta += blk.text;
      } else if (blk?.type === "thinking") {
        const t = typeof blk.thinking === "string" ? blk.thinking : typeof blk.text === "string" ? blk.text : "";
        if (t) reasoningDelta += t;
      }
    } else if (evType === "content_block_delta") {
      if (json.delta?.type === "text_delta" && typeof json.delta.text === "string") {
        delta += json.delta.text;
      } else if (json.delta?.type === "thinking_delta") {
        const t =
          typeof json.delta.thinking === "string"
            ? json.delta.thinking
            : typeof json.delta.text === "string"
              ? json.delta.text
              : "";
        if (t) reasoningDelta += t;
      }
    } else if (evType === "message_stop") {
      done = true;
    } else if (evType === "error" || json.error) {
      error = extractErr(json.error) || (typeof json.message === "string" ? json.message : "Anthropic 流式响应出错");
    }
  } else if (proto === "gemini-native") {
    if (json.error) error = extractErr(json.error);
    const parts = json.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        if (!part || typeof part.text !== "string") continue;
        if (part.thought === true) {
          reasoningDelta += part.text;
        } else {
          delta += part.text;
        }
      }
    }
  }

  return { delta, reasoningDelta, done, error, quota };
}

/**
 * Consume an SSE ReadableStream in real time across Worker normalized SSE
 * and all 4 upstream AI protocols, firing onDelta/onReasoningDelta per chunk.
 */
export async function consumeSseStream(
  body,
  { protocol = "normalized", onDelta, onReasoningDelta, signal } = {}
) {
  if (!body || typeof body.getReader !== "function") {
    return { reply: "", reasoning: "", aborted: Boolean(signal?.aborted), quota: null };
  }

  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  const thinkSplitter = createThinkStreamSplitter();
  let fullReply = "";
  let fullReasoning = "";
  let latestQuota = null;
  let aborted = false;
  let lineBuf = "";
  let pendingData = "";
  let currentEventName = "";
  let streamDone = false;

  const emitReasoning = (chunk) => {
    if (!chunk) return;
    fullReasoning += chunk;
    try {
      onReasoningDelta?.(chunk, fullReasoning);
    } catch {
      // ignore consumer callback errors
    }
  };

  const emitText = (chunk) => {
    if (!chunk) return;
    fullReply += chunk;
    try {
      onDelta?.(chunk, fullReply);
    } catch {
      // ignore consumer callback errors
    }
  };

  const handleParsedEvent = (ev) => {
    if (!ev) return;
    if (ev.quota) latestQuota = ev.quota;
    if (ev.error) {
      throw new Error(ev.error);
    }
    if (ev.reasoningDelta) {
      emitReasoning(ev.reasoningDelta);
    }
    if (ev.delta) {
      const split = thinkSplitter.push(ev.delta);
      if (split.reasoning) emitReasoning(split.reasoning);
      if (split.text) emitText(split.text);
    }
    if (ev.done) {
      streamDone = true;
    }
  };

  const processDataPayload = (payload) => {
    const candidate = pendingData ? `${pendingData}\n${payload}` : payload;
    const parsed = parseSseDataPayload(candidate, protocol, currentEventName);
    if (parsed === null) {
      pendingData = candidate;
      return;
    }
    pendingData = "";
    handleParsedEvent(parsed);
  };

  const processLine = (rawLine) => {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (!line) {
      if (pendingData) {
        const parsed = parseSseDataPayload(pendingData, protocol, currentEventName);
        pendingData = "";
        if (parsed) handleParsedEvent(parsed);
      }
      currentEventName = "";
      return;
    }
    if (line.startsWith(":")) return;
    if (line.startsWith("event:")) {
      currentEventName = line.slice(6).trim();
      return;
    }
    if (line.startsWith("data:")) {
      const payload = line.slice(5).trimStart();
      processDataPayload(payload);
    }
  };

  const onAbort = () => {
    aborted = true;
    try {
      reader.cancel().catch(() => {});
    } catch {
      // ignore
    }
  };
  if (signal) {
    if (signal.aborted) {
      onAbort();
    } else {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  }

  try {
    while (!aborted && !streamDone) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        lineBuf += decoder.decode(value, { stream: true });
        let nlIdx = lineBuf.indexOf("\n");
        while (nlIdx !== -1) {
          const line = lineBuf.slice(0, nlIdx);
          lineBuf = lineBuf.slice(nlIdx + 1);
          processLine(line);
          if (streamDone) break;
          nlIdx = lineBuf.indexOf("\n");
        }
      }
    }
    if (!aborted && !streamDone) {
      lineBuf += decoder.decode();
      if (lineBuf) processLine(lineBuf);
      if (pendingData) {
        const parsed = parseSseDataPayload(pendingData, protocol);
        pendingData = "";
        if (parsed) handleParsedEvent(parsed);
      }
    }
  } catch (err) {
    if (aborted || signal?.aborted || err?.name === "AbortError") {
      aborted = true;
    } else {
      throw err;
    }
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
    const tail = thinkSplitter.flush();
    if (tail.reasoning) emitReasoning(tail.reasoning);
    if (tail.text) emitText(tail.text);
    try {
      reader.releaseLock?.();
    } catch {
      // ignore
    }
  }

  return {
    reply: fullReply,
    reasoning: fullReasoning,
    aborted: aborted || Boolean(signal?.aborted),
    quota: latestQuota,
  };
}

/**
 * Normalize a multi-turn conversation list + current user turn into clean turns.
 */
function buildConversationTurns({ prompt, history = [], imageDataUrl = "" }) {
  const validHistory = (Array.isArray(history) ? history : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && !m.isError && !m.isConfigHint)
    .map((m) => ({
      role: m.role,
      text: String(m.promptText || m.content || "").trim(),
      imageDataUrl: m.role === "user" && typeof m.imageDataUrl === "string" ? m.imageDataUrl : "",
    }))
    .filter((m) => m.text || m.imageDataUrl)
    .slice(-MAX_HISTORY_MESSAGES);

  // Preserve the latest historical problem screenshot ONLY if the current turn doesn't send a new screenshot
  let keepHistoryImgIdx = -1;
  if (!imageDataUrl) {
    for (let i = validHistory.length - 1; i >= 0; i--) {
      if (validHistory[i].imageDataUrl) {
        keepHistoryImgIdx = i;
        break;
      }
    }
  }

  const turns = validHistory.map((m, idx) => ({
    role: m.role,
    text: m.text || (idx === keepHistoryImgIdx ? "请查看这张题目截图。" : ""),
    imageDataUrl: idx === keepHistoryImgIdx ? m.imageDataUrl : "",
  }));

  turns.push({
    role: "user",
    text: String(prompt || "").trim() || (imageDataUrl ? "请讲解这张题目截图。" : ""),
    imageDataUrl: String(imageDataUrl || ""),
  });

  return turns;
}

function turnsToOpenAiMessages(turns) {
  return turns.map((t) => {
    if (t.role === "user" && t.imageDataUrl) {
      return {
        role: "user",
        content: [
          { type: "text", text: t.text },
          { type: "image_url", image_url: { url: t.imageDataUrl, detail: "auto" } },
        ],
      };
    }
    return { role: t.role, content: t.text };
  });
}

function mergeAlternatingTurns(turns) {
  const merged = [];
  for (const t of turns) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === t.role) {
      prev.text = [prev.text, t.text].filter(Boolean).join("\n\n");
      if (t.imageDataUrl) prev.imageDataUrl = t.imageDataUrl;
    } else {
      merged.push({ ...t });
    }
  }
  while (merged.length > 1 && merged[0].role !== "user") {
    merged.shift();
  }
  return merged;
}

export function buildDirectChatPayload({
  protocol,
  baseUrl,
  apiKey,
  model,
  systemPrompt = "",
  turns,
  maxTokens,
  temperature,
  stream = false,
}) {
  const proto = normalizeAiProtocol(protocol);
  const wantStream = Boolean(stream);
  let resolvedUrl = normalizeAiEndpoint(baseUrl, proto, model);
  if (!resolvedUrl) throw new Error("请先填写有效的 API 接口地址 (Base URL)");
  if (!String(model || "").trim()) throw new Error("请先选择或填写模型名称");
  if (!String(apiKey || "").trim()) throw new Error("请先填写 API Key");

  const acceptHeader = wantStream ? { Accept: "text/event-stream, application/json" } : {};

  if (proto === "openai-chat") {
    const messages = [];
    if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
    messages.push(...turnsToOpenAiMessages(turns));
    return {
      proto,
      resolvedUrl,
      headers: {
        "Content-Type": "application/json",
        ...acceptHeader,
        Authorization: `Bearer ${apiKey}`,
      },
      body: {
        model,
        messages,
        ...(wantStream ? { stream: true } : {}),
        ...(typeof temperature === "number" ? { temperature } : {}),
        ...(typeof maxTokens === "number" ? { max_tokens: maxTokens } : {}),
      },
    };
  }

  if (proto === "openai-responses") {
    const input = turns.map((t) => {
      if (t.role === "assistant") {
        return { role: "assistant", content: t.text };
      }
      const content = [{ type: "input_text", text: t.text }];
      if (t.imageDataUrl) {
        content.push({ type: "input_image", image_url: t.imageDataUrl });
      }
      return { role: "user", content };
    });
    return {
      proto,
      resolvedUrl,
      headers: {
        "Content-Type": "application/json",
        ...acceptHeader,
        Authorization: `Bearer ${apiKey}`,
      },
      body: {
        model,
        ...(systemPrompt ? { instructions: systemPrompt } : {}),
        input,
        ...(wantStream ? { stream: true } : {}),
        ...(typeof maxTokens === "number" ? { max_output_tokens: maxTokens } : {}),
      },
    };
  }

  if (proto === "anthropic-messages") {
    const altTurns = mergeAlternatingTurns(turns);
    const messages = altTurns.map((t) => {
      if (t.role === "user" && t.imageDataUrl) {
        const parsed = parseDataUrl(t.imageDataUrl);
        const blocks = [];
        if (parsed) {
          blocks.push({
            type: "image",
            source: { type: "base64", media_type: parsed.mimeType, data: parsed.data },
          });
        }
        blocks.push({ type: "text", text: t.text });
        return { role: "user", content: blocks };
      }
      return { role: t.role, content: t.text };
    });
    return {
      proto,
      resolvedUrl,
      headers: {
        "Content-Type": "application/json",
        ...acceptHeader,
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: {
        model,
        max_tokens: typeof maxTokens === "number" ? maxTokens : 2048,
        ...(systemPrompt ? { system: systemPrompt } : {}),
        messages,
        ...(wantStream ? { stream: true } : {}),
        ...(typeof temperature === "number" ? { temperature } : {}),
      },
    };
  }

  // gemini-native (uses :streamGenerateContent?alt=sse instead of body.stream)
  if (wantStream) {
    resolvedUrl = toGeminiStreamUrl(resolvedUrl);
  }
  const altTurns = mergeAlternatingTurns(turns);
  const contents = altTurns.map((t) => {
    const parts = [{ text: t.text }];
    if (t.role === "user" && t.imageDataUrl) {
      const parsed = parseDataUrl(t.imageDataUrl);
      if (parsed) {
        parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.data } });
      }
    }
    return { role: t.role === "assistant" ? "model" : "user", parts };
  });
  const generationConfig = {};
  if (typeof temperature === "number") generationConfig.temperature = temperature;
  if (typeof maxTokens === "number") generationConfig.maxOutputTokens = maxTokens;

  return {
    proto,
    resolvedUrl,
    headers: {
      "Content-Type": "application/json",
      ...acceptHeader,
      "x-goog-api-key": apiKey,
    },
    body: {
      ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
      contents,
      ...(Object.keys(generationConfig).length ? { generationConfig } : {}),
    },
  };
}

function makeChatResult(reply, reasoning = "", { aborted = false } = {}) {
  const isAborted = Boolean(aborted);
  const trimmedReply = String(reply || "").trim();
  const cleanReply = isAborted ? trimmedReply : trimmedReply || "（未收到有效回复）";
  const cleanReasoning = String(reasoning || "").trim();
  const obj = { reply: cleanReply, reasoning: cleanReasoning, aborted: isAborted };
  // Non-enumerable string-compatibility helpers so legacy callers using res.slice() never break
  Object.defineProperties(obj, {
    toString: { value: () => cleanReply, enumerable: false },
    valueOf: { value: () => cleanReply, enumerable: false },
    slice: { value: (...args) => cleanReply.slice(...args), enumerable: false },
  });
  return obj;
}

/* ==========================================================================
   Storage & Crypto Utilities
   ========================================================================== */

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function readJson(storage, key, fallback) {
  try {
    if (!storage) return fallback;
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, val) {
  try {
    if (!storage) return;
    storage.setItem(key, JSON.stringify(val));
  } catch (err) {
    console.warn("[AIAADC Auth] storage write failed:", err);
  }
}

function bufToHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBuf(hex) {
  const bytes = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function randomSaltHex(len = 16) {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return bufToHex(arr);
}

async function hashPassword(password, saltHex, iterations = 120000, forcedScheme = "") {
  const wantSha256 = forcedScheme === "sha256" || !crypto?.subtle?.importKey;
  if (!wantSha256 && crypto?.subtle?.importKey) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: hexToBuf(saltHex), iterations, hash: "SHA-256" },
      keyMat,
      256
    );
    return `pbkdf2$${iterations}$${saltHex}$${bufToHex(bits)}`;
  }
  if (crypto?.subtle?.digest) {
    const enc = new TextEncoder();
    const data = enc.encode(`${saltHex}:${password}`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return `sha256$1$${saltHex}$${bufToHex(digest)}`;
  }
  // Pure-JS FNV-1a salted fallback for rare insecure LAN HTTP contexts where crypto.subtle is absent
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const input = `${saltHex}:${password}`;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `fnv1a$1$${saltHex}$${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

async function verifyPassword(password, storedHash) {
  const parts = String(storedHash || "").split("$");
  if (parts.length !== 4) return false;
  const [scheme, iterStr, saltHex] = parts;
  const computed = await hashPassword(
    password,
    saltHex,
    Number(iterStr) || 120000,
    scheme === "sha256" || scheme === "fnv1a" ? scheme : ""
  );
  if (computed.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) diff |= computed.charCodeAt(i) ^ storedHash.charCodeAt(i);
  return diff === 0;
}

export function normalizeStudentId(raw) {
  return String(raw || "").trim().toUpperCase();
}

export function isValidHustStudentId(id) {
  return /^[UMDI]\d{9}$/.test(normalizeStudentId(id));
}

function makeEmptyPersonalConfig() {
  return {
    id: "",
    name: "",
    enabled: false,
    protocol: "openai-chat",
    baseUrl: "",
    apiKey: "",
    model: "",
    systemPrompt: "",
    preferProxy: true,
    visionOk: null,
    lastTestedAt: 0,
  };
}

function normalizePersonalProfile(raw, idx = 0) {
  const baseUrl = String(raw?.baseUrl ?? raw?.endpoint ?? "").trim();
  const apiKey = String(raw?.apiKey ?? "").trim();
  const model = String(raw?.model ?? "").trim();
  const protocol = raw?.protocol
    ? normalizeAiProtocol(raw.protocol)
    : detectProtocolFromUrl(baseUrl);
  const enabled =
    raw?.enabled !== undefined ? Boolean(raw.enabled) : Boolean(baseUrl && model && apiKey);
  const visionOk = raw?.visionOk === true ? true : raw?.visionOk === false ? false : null;
  return {
    id: String(raw?.id || `prof-${idx + 1}`).trim(),
    name: String(raw?.name || (idx === 0 ? "主力配置" : `配置 ${idx + 1}`)).trim(),
    enabled,
    protocol,
    baseUrl,
    apiKey,
    model,
    systemPrompt: String(raw?.systemPrompt ?? "").trim(),
    preferProxy: raw?.preferProxy !== false,
    visionOk,
    lastTestedAt: Number(raw?.lastTestedAt || 0) || 0,
  };
}

function packProfilesResult(profiles, activeId) {
  const list = profiles.map((p) => ({ ...p, isActive: p.id === activeId }));
  Object.defineProperties(list, {
    activeId: { value: activeId, enumerable: false },
    profiles: { value: list, enumerable: false },
  });
  return list;
}

/* ==========================================================================
   Auth & Multi-Protocol AI Manager
   ========================================================================== */

export function createAuthManager({ siteConfig, onChange } = {}) {
  const ls = typeof localStorage !== "undefined" ? localStorage : null;
  const ss = typeof sessionStorage !== "undefined" ? sessionStorage : null;
  const apiBase = String(siteConfig?.auth?.apiBase || siteConfig?.admin?.apiBase || "").replace(/\/$/, "");
  const isRemoteMode = Boolean(apiBase);

  let session = readJson(ss, SESSION_KEY, null);
  let policy = { ...DEFAULT_POLICY, ...readJson(ls, POLICY_KEY, {}) };
  policy.aiProtocol = normalizeAiProtocol(policy.aiProtocol);
  let remoteStatus = {
    loaded: false,
    ok: false,
    hasAdmin: null,
    setupAllowed: false,
    aiEnabled: false,
    aiRequireLogin: true,
    aiModel: "",
    aiProtocol: "openai-chat",
  };

  function notify() {
    onChange?.(getState());
  }

  function saveSession(next) {
    session = next;
    if (next) writeJson(ss, SESSION_KEY, next);
    else ss?.removeItem?.(SESSION_KEY);
    notify();
  }

  function savePolicy(patch) {
    const nextPatch = { ...patch };
    if (nextPatch.aiProtocol !== undefined) {
      nextPatch.aiProtocol = normalizeAiProtocol(nextPatch.aiProtocol);
    }
    policy = { ...policy, ...nextPatch };
    writeJson(ls, POLICY_KEY, policy);
    notify();
    return { ...policy };
  }

  function getAdminCred() {
    return readJson(ls, ADMIN_CRED_KEY, null);
  }

  function getLockState() {
    return readJson(ls, ADMIN_LOCK_KEY, { fails: 0, lockedUntil: 0 });
  }

  function getRoster() {
    const list = readJson(ls, ROSTER_KEY, null);
    if (Array.isArray(list)) return list;
    return [];
  }

  function saveRoster(list) {
    writeJson(ls, ROSTER_KEY, list);
    notify();
  }

  function getUsageMap() {
    return readJson(ls, AI_USAGE_KEY, {});
  }

  function getTodayUsed(actorId) {
    const usage = getUsageMap();
    return Number(usage?.[todayKey()]?.[actorId] || 0);
  }

  function bumpTodayUsed(actorId) {
    const usage = getUsageMap();
    const day = todayKey();
    if (!usage[day]) usage[day] = {};
    usage[day][actorId] = Number(usage[day][actorId] || 0) + 1;
    const keys = Object.keys(usage).sort();
    while (keys.length > 14) delete usage[keys.shift()];
    writeJson(ls, AI_USAGE_KEY, usage);
  }

  /* ---------- Personal Multi-Profile AI Config (aiaadc-personal-ai-v2) ---------- */

  function clearLegacyPersonalKeys() {
    if (!ls) return;
    for (const k of LEGACY_PERSONAL_AI_KEYS) {
      try {
        ls.removeItem(k);
      } catch {
        // ignore
      }
    }
  }

  function readPersonalAiStore() {
    const raw = readJson(ls, PERSONAL_AI_KEY, null);
    if (raw && typeof raw === "object") {
      if (Array.isArray(raw.profiles)) {
        const seen = new Set();
        const profiles = [];
        raw.profiles.forEach((p, idx) => {
          if (!p || typeof p !== "object") return;
          const norm = normalizePersonalProfile(p, idx);
          if (seen.has(norm.id)) norm.id = `${norm.id}-${idx + 1}`;
          seen.add(norm.id);
          profiles.push(norm);
        });
        let activeId = String(raw.activeId || "").trim();
        if (activeId && !profiles.some((p) => p.id === activeId)) {
          activeId = profiles[0]?.id || "";
        } else if (!activeId && profiles.length > 0) {
          activeId = profiles[0].id;
        }
        return { activeId, profiles };
      }
      // Migrate flat v2 object if present
      if (raw.baseUrl || raw.endpoint || raw.model || raw.apiKey) {
        const migrated = normalizePersonalProfile({ id: "default", name: "主力配置", ...raw }, 0);
        return { activeId: migrated.id, profiles: [migrated] };
      }
      return { activeId: "", profiles: [] };
    }

    // Seamless migration from legacy keys (aiaadc-ai-cfg-v1 / aiaadc-local-ai-v1)
    for (const legacyKey of LEGACY_PERSONAL_AI_KEYS) {
      const legacy = readJson(ls, legacyKey, null);
      if (legacy && typeof legacy === "object" && (legacy.endpoint || legacy.baseUrl || legacy.model || legacy.apiKey)) {
        const migrated = normalizePersonalProfile(
          {
            id: "default",
            name: "主力配置",
            ...legacy,
            baseUrl: legacy.baseUrl ?? legacy.endpoint ?? "",
          },
          0
        );
        return { activeId: migrated.id, profiles: [migrated] };
      }
    }

    return { activeId: "", profiles: [] };
  }

  function writePersonalAiStore(store) {
    writeJson(ls, PERSONAL_AI_KEY, {
      activeId: store.activeId || "",
      profiles: store.profiles || [],
    });
    clearLegacyPersonalKeys();
  }

  function getPersonalAiProfiles() {
    const store = readPersonalAiStore();
    return packProfilesResult(store.profiles, store.activeId);
  }

  function getPersonalAiConfig(profileId = "") {
    const store = readPersonalAiStore();
    if (!store.profiles.length) return makeEmptyPersonalConfig();
    const targetId = String(profileId || store.activeId || "").trim();
    const found =
      store.profiles.find((p) => p.id === targetId) ||
      store.profiles.find((p) => p.id === store.activeId) ||
      store.profiles[0];
    return found ? { ...found } : makeEmptyPersonalConfig();
  }

  function savePersonalAiProfile(profile, { activate = true } = {}) {
    const store = readPersonalAiStore();
    const incoming = profile && typeof profile === "object" ? profile : {};
    const wantedId = String(incoming.id || "").trim();
    const idx = wantedId ? store.profiles.findIndex((p) => p.id === wantedId) : -1;

    let nextProfile;
    if (idx >= 0) {
      const prev = store.profiles[idx];
      const merged = {
        ...prev,
        ...incoming,
        baseUrl:
          incoming.baseUrl !== undefined
            ? incoming.baseUrl
            : incoming.endpoint !== undefined
              ? incoming.endpoint
              : prev.baseUrl,
      };
      // Re-evaluate enabled automatically when credentials change or profile was not explicitly disabled
      if (incoming.enabled === undefined) {
        const credsChanged =
          incoming.baseUrl !== undefined ||
          incoming.endpoint !== undefined ||
          incoming.model !== undefined ||
          incoming.apiKey !== undefined;
        if (credsChanged || prev.enabled !== false) {
          delete merged.enabled;
        }
      }
      nextProfile = normalizePersonalProfile(merged, idx);
      store.profiles[idx] = nextProfile;
    } else {
      const id =
        wantedId ||
        (store.profiles.length === 0
          ? "default"
          : `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
      const defaultName =
        store.profiles.length === 0 ? "主力配置" : `配置 ${store.profiles.length + 1}`;
      nextProfile = normalizePersonalProfile(
        {
          id,
          name: incoming.name || defaultName,
          ...incoming,
        },
        store.profiles.length
      );
      store.profiles.push(nextProfile);
    }

    if (activate !== false || !store.activeId) {
      store.activeId = nextProfile.id;
    }
    writePersonalAiStore(store);
    notify();
    return { ...nextProfile };
  }

  function setActivePersonalAiProfile(id) {
    const store = readPersonalAiStore();
    const targetId = String(id || "").trim();
    const hit = store.profiles.find((p) => p.id === targetId);
    if (!hit) return null;
    store.activeId = hit.id;
    writePersonalAiStore(store);
    notify();
    return { ...hit };
  }

  function deletePersonalAiProfile(id) {
    const store = readPersonalAiStore();
    const targetId = String(id || "").trim();
    const nextProfiles = store.profiles.filter((p) => p.id !== targetId);
    const nextActiveId =
      store.activeId === targetId
        ? nextProfiles[0]?.id || ""
        : nextProfiles.some((p) => p.id === store.activeId)
          ? store.activeId
          : nextProfiles[0]?.id || "";
    const nextStore = { activeId: nextActiveId, profiles: nextProfiles };
    writePersonalAiStore(nextStore);
    notify();
    return packProfilesResult(nextProfiles, nextActiveId);
  }

  function savePersonalAiConfig(cfg) {
    const current = getPersonalAiConfig();
    const incoming = cfg && typeof cfg === "object" ? cfg : {};
    return savePersonalAiProfile(
      {
        ...current,
        ...incoming,
        id: incoming.id || current.id || "default",
        name: incoming.name || current.name || "主力配置",
      },
      { activate: true }
    );
  }

  function clearPersonalAiConfig() {
    try {
      ls?.removeItem?.(PERSONAL_AI_KEY);
    } catch {
      // ignore
    }
    clearLegacyPersonalKeys();
    notify();
    return makeEmptyPersonalConfig();
  }

  /* ---------- Backend HTTP Client ---------- */

  async function apiFetch(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;
    const timeoutMs = Number(options.timeoutMs || CHAT_TIMEOUT_MS);
    const fetchOpts = { ...options, headers };
    delete fetchOpts.timeoutMs;
    const res = await fetchWithTimeout(`${apiBase}${path}`, fetchOpts, timeoutMs);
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
      err.data = data;
      throw err;
    }
    return data;
  }

  async function syncRemoteStatus() {
    if (!isRemoteMode) return remoteStatus;
    try {
      const health = await apiFetch("/api/health", { method: "GET", timeoutMs: 12000 });
      remoteStatus = {
        ...remoteStatus,
        loaded: true,
        ok: Boolean(health.ok && health.dbOk),
        hasAdmin: typeof health.hasAdmin === "boolean" ? health.hasAdmin : null,
        setupAllowed: Boolean(health.setupAllowed),
        aiEnabled: Boolean(health.aiEnabled),
        aiRequireLogin: health.aiRequireLogin !== false,
        aiModel: health.aiModel || remoteStatus.aiModel,
        aiProtocol: normalizeAiProtocol(health.aiProtocol || remoteStatus.aiProtocol),
      };
      if (session?.role === "student" && session?.token) {
        try {
          const me = await apiFetch("/api/student/me", { method: "GET", timeoutMs: 12000 });
          remoteStatus.aiEnabled = Boolean(me.ai_enabled);
          remoteStatus.aiModel = me.ai_model || remoteStatus.aiModel;
          if (me.ai_protocol) remoteStatus.aiProtocol = normalizeAiProtocol(me.ai_protocol);
          session = {
            ...session,
            name: me.name || session.name,
            className: me.class_name || session.className,
            usedToday: Number(me.used_today || 0),
            dailyQuota: Number(me.daily_quota ?? session.dailyQuota ?? policy.defaultDailyQuota),
          };
          writeJson(ss, SESSION_KEY, session);
        } catch (err) {
          if (err.status === 401 || err.status === 403) {
            session = null;
            ss?.removeItem?.(SESSION_KEY);
          }
        }
      } else if (session?.role === "admin" && session?.token) {
        try {
          await apiFetch("/api/admin/ai-config", { method: "GET", timeoutMs: 12000 });
        } catch (err) {
          if (err.status === 401 || err.status === 403) {
            session = null;
            ss?.removeItem?.(SESSION_KEY);
          }
        }
      }
      notify();
    } catch {
      remoteStatus = { ...remoteStatus, loaded: true, ok: false };
      notify();
    }
    return remoteStatus;
  }

  if (isRemoteMode && typeof fetch === "function") {
    // Non-blocking background sync with Cloudflare Worker + D1
    Promise.resolve().then(() => syncRemoteStatus());
  }

  function getState() {
    const adminCred = getAdminCred();
    return {
      isRemoteMode,
      apiBase,
      remoteStatus: { ...remoteStatus },
      hasLocalAdmin: Boolean(adminCred?.username && adminCred?.hash),
      localAdminUsername: adminCred?.username || "",
      session,
      isAdmin: session?.role === "admin",
      isStudent: session?.role === "student",
      policy: {
        ...policy,
        ...(isRemoteMode ? { requireLoginForAi: true } : {}),
      },
      rosterCount: getRoster().length,
    };
  }

  function getActiveScopeId() {
    if (session?.role === "student" && session.studentId) return `stu_${session.studentId}`;
    if (session?.role === "admin") return `adm_${session.username || "admin"}`;
    return "";
  }

  /* ---------- Admin Auth ---------- */
  async function setupLocalAdmin(username, password) {
    const u = String(username || "").trim();
    const p = String(password || "");
    if (u.length < 2) throw new Error("管理员账号至少需要 2 个字符");
    if (p.length < 6) throw new Error("管理员密码至少需要 6 位，建议字母+数字组合");
    const existing = getAdminCred();
    if (existing?.hash) throw new Error("已设置过管理员账号，请使用原密码登录或修改密码");
    const salt = randomSaltHex(16);
    const hash = await hashPassword(p, salt);
    writeJson(ls, ADMIN_CRED_KEY, {
      username: u,
      hash,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    saveSession({
      role: "admin",
      mode: "local-hash",
      username: u,
      identity: `管理员 · ${u}`,
      loginAt: Date.now(),
    });
    return { username: u };
  }

  async function loginAdmin(username, password) {
    const u = String(username || "").trim();
    const p = String(password || "");
    if (!u || !p) throw new Error("请输入管理员账号和密码");

    if (isRemoteMode) {
      const data = await apiFetch("/api/auth/admin/login", {
        method: "POST",
        body: JSON.stringify({ username: u, password: p }),
      });
      const adminUser = data.admin?.username || data.username || u;
      saveSession({
        role: "admin",
        mode: "remote",
        username: adminUser,
        identity: `管理员 · ${adminUser}`,
        token: data.token,
        loginAt: Date.now(),
      });
      return session;
    }

    const lock = getLockState();
    if (lock.lockedUntil && Date.now() < lock.lockedUntil) {
      const sec = Math.ceil((lock.lockedUntil - Date.now()) / 1000);
      throw new Error(`错误次数过多，请 ${sec} 秒后再试`);
    }

    const cred = getAdminCred();
    if (!cred?.hash) throw new Error("尚未初始化管理员账号，请先完成首次设置");

    const okUser = u === cred.username;
    const okPwd = okUser && (await verifyPassword(p, cred.hash));
    if (!okPwd) {
      const fails = Number(lock.fails || 0) + 1;
      const lockedUntil = fails >= 5 ? Date.now() + 30000 : 0;
      writeJson(ls, ADMIN_LOCK_KEY, { fails: lockedUntil ? 0 : fails, lockedUntil });
      throw new Error(lockedUntil ? "连续 5 次错误，已临时锁定 30 秒" : `账号或密码错误（还剩 ${5 - fails} 次机会）`);
    }

    writeJson(ls, ADMIN_LOCK_KEY, { fails: 0, lockedUntil: 0 });
    saveSession({
      role: "admin",
      mode: "local-hash",
      username: cred.username,
      identity: `管理员 · ${cred.username}`,
      loginAt: Date.now(),
    });
    return session;
  }

  async function changeAdminCredentials(oldPassword, newUsername, newPassword) {
    if (!session || session.role !== "admin") throw new Error("请先登录管理员账号");
    const nextUser = String(newUsername || session.username || "").trim();
    const nextPwd = String(newPassword || "");
    if (nextUser.length < 2) throw new Error("新账号至少需要 2 个字符");
    if (nextPwd && nextPwd.length < 6) throw new Error("新密码至少需要 6 位");

    if (isRemoteMode) {
      if (!nextPwd) throw new Error("云端后端仅支持修改管理员密码（请填写 10 位以上新密码）");
      if (nextPwd.length < 10) throw new Error("云端管理员新密码须为 10~128 位");
      const data = await apiFetch("/api/auth/admin/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: oldPassword, newPassword: nextPwd }),
      });
      saveSession({
        ...session,
        token: data.token || session.token,
      });
      return true;
    }

    const cred = getAdminCred();
    if (!cred?.hash) throw new Error("未找到管理员凭据");
    const ok = await verifyPassword(oldPassword, cred.hash);
    if (!ok) throw new Error("当前密码不正确");
    const hash = nextPwd ? await hashPassword(nextPwd, randomSaltHex(16)) : cred.hash;
    writeJson(ls, ADMIN_CRED_KEY, {
      ...cred,
      username: nextUser,
      hash,
      updatedAt: new Date().toISOString(),
    });
    saveSession({ ...session, username: nextUser, identity: `管理员 · ${nextUser}` });
    return true;
  }

  function exportAdminCredentialHash() {
    const cred = getAdminCred();
    if (!cred) return null;
    return { username: cred.username, password_hash: cred.hash, updated_at: cred.updatedAt };
  }

  /* ---------- Student Auth: Register (学号+姓名核验 → 自设密码) & Login (学号+密码) ---------- */
  async function registerStudent(rawId, rawName, rawPassword) {
    const studentId = normalizeStudentId(rawId);
    const name = String(rawName || "").trim();
    const password = String(rawPassword || "");
    if (!studentId || !name) throw new Error("请完整填写学号和姓名");
    if (password.length < 6) throw new Error("请设置至少 6 位登录密码");

    if (isRemoteMode) {
      const data = await apiFetch("/api/auth/student/register", {
        method: "POST",
        body: JSON.stringify({ student_id: studentId, name, password }),
      });
      remoteStatus.aiEnabled = Boolean(data.student?.ai_enabled);
      remoteStatus.aiModel = data.student?.ai_model || remoteStatus.aiModel;
      if (data.student?.ai_protocol) remoteStatus.aiProtocol = normalizeAiProtocol(data.student.ai_protocol);
      saveSession({
        role: "student",
        mode: "remote",
        studentId: data.student?.student_id || studentId,
        name: data.student?.name || name,
        className: data.student?.class_name || "",
        usedToday: Number(data.student?.used_today || 0),
        dailyQuota: Number(data.student?.daily_quota ?? policy.defaultDailyQuota),
        identity: `${data.student?.name || name} · ${data.student?.student_id || studentId}`,
        token: data.token,
        loginAt: Date.now(),
      });
      return session;
    }

    const list = getRoster();
    const idx = list.findIndex((s) => normalizeStudentId(s.studentId) === studentId);
    const hit = idx >= 0 ? list[idx] : null;
    if (policy.studentLoginMode === "roster") {
      if (!hit) throw new Error("名册中未找到该学号，请联系学院管理员导入名册");
      if (!hit.enabled) throw new Error("该账号已被管理员暂停，请联系管理员");
      if (hit.name.trim() !== name) throw new Error("学号与姓名不匹配，请核对后重试");
      if (hit.passwordHash) throw new Error("该学号已完成注册，请直接切换到「同学登录」用学号和密码登录");
    } else {
      if (hit && !hit.enabled) throw new Error("该账号已被管理员暂停");
      if (hit && hit.name.trim() !== name) throw new Error("学号与名册中的姓名不匹配");
      if (hit && hit.passwordHash) throw new Error("该学号已完成注册，请直接切换到「同学登录」用学号和密码登录");
      if (!isValidHustStudentId(studentId)) {
        throw new Error("学号格式应为 10 位校内学号（如 U202412345 / M202512345）");
      }
      if (name.length < 2) throw new Error("请输入真实姓名（至少 2 个字）");
    }

    const passwordHash = await hashPassword(password, randomSaltHex(16));
    const entry = {
      studentId,
      name: hit?.name || name,
      className: hit?.className || "人工智能与自动化学院",
      dailyQuota: Number(hit?.dailyQuota ?? policy.defaultDailyQuota),
      enabled: true,
      passwordHash,
      registeredAt: new Date().toISOString(),
    };
    if (idx >= 0) list[idx] = { ...list[idx], ...entry };
    else list.unshift(entry);
    saveRoster(list);

    saveSession({
      role: "student",
      mode: "local",
      studentId,
      name: entry.name,
      className: entry.className,
      dailyQuota: entry.dailyQuota,
      identity: `${entry.name} · ${studentId}`,
      loginAt: Date.now(),
    });
    return session;
  }

  async function loginStudent(rawId, rawPassword) {
    const studentId = normalizeStudentId(rawId);
    const password = String(rawPassword || "");
    if (!studentId || !password) throw new Error("请输入学号和密码");

    if (isRemoteMode) {
      const data = await apiFetch("/api/auth/student/login", {
        method: "POST",
        body: JSON.stringify({ student_id: studentId, password }),
      });
      remoteStatus.aiEnabled = Boolean(data.student?.ai_enabled);
      remoteStatus.aiModel = data.student?.ai_model || remoteStatus.aiModel;
      if (data.student?.ai_protocol) remoteStatus.aiProtocol = normalizeAiProtocol(data.student.ai_protocol);
      saveSession({
        role: "student",
        mode: "remote",
        studentId: data.student?.student_id || studentId,
        name: data.student?.name || "",
        className: data.student?.class_name || "",
        usedToday: Number(data.student?.used_today || 0),
        dailyQuota: Number(data.student?.daily_quota ?? policy.defaultDailyQuota),
        identity: `${data.student?.name || studentId} · ${data.student?.student_id || studentId}`,
        token: data.token,
        loginAt: Date.now(),
      });
      return session;
    }

    const hit = getRoster().find((s) => normalizeStudentId(s.studentId) === studentId);
    if (!hit) throw new Error("学号或密码错误（首次使用请切换到「首次注册」）");
    if (!hit.enabled) throw new Error("该账号已被管理员暂停，请联系管理员");
    if (!hit.passwordHash) throw new Error("该学号尚未注册，请先切换到「首次注册」设置密码");
    const ok = await verifyPassword(password, hit.passwordHash);
    if (!ok) throw new Error("学号或密码错误");

    saveSession({
      role: "student",
      mode: "local",
      studentId,
      name: hit.name,
      className: hit.className || "人工智能与自动化学院",
      dailyQuota: Number(hit.dailyQuota ?? policy.defaultDailyQuota),
      identity: `${hit.name} · ${studentId}`,
      loginAt: Date.now(),
    });
    return session;
  }

  async function changeStudentPassword(oldPassword, newPassword) {
    if (!session || session.role !== "student") throw new Error("请先登录同学账号");
    if (String(newPassword || "").length < 6) throw new Error("新密码至少需要 6 位");

    if (isRemoteMode) {
      const data = await apiFetch("/api/auth/student/change-password", {
        method: "POST",
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      if (data.token) saveSession({ ...session, token: data.token });
      return true;
    }

    const list = getRoster();
    const idx = list.findIndex((s) => normalizeStudentId(s.studentId) === normalizeStudentId(session.studentId));
    if (idx < 0 || !list[idx].passwordHash) throw new Error("未找到同学注册记录");
    const ok = await verifyPassword(oldPassword, list[idx].passwordHash);
    if (!ok) throw new Error("原密码不正确");
    list[idx].passwordHash = await hashPassword(newPassword, randomSaltHex(16));
    saveRoster(list);
    return true;
  }

  async function resetStudentPassword(studentId) {
    const id = normalizeStudentId(studentId);
    if (isRemoteMode) {
      await apiFetch(`/api/admin/students/${encodeURIComponent(id)}/reset-password`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      return true;
    }
    const list = getRoster();
    const idx = list.findIndex((s) => normalizeStudentId(s.studentId) === id);
    if (idx < 0) return false;
    delete list[idx].passwordHash;
    delete list[idx].registeredAt;
    saveRoster(list);
    return true;
  }

  function logout() {
    saveSession(null);
  }

  /* ---------- Student Roster Management (Admin) ---------- */
  async function fetchStudents() {
    if (isRemoteMode) {
      const all = [];
      let page = 1;
      const pageSize = 200;
      const maxPages = 50;
      while (page <= maxPages) {
        const data = await apiFetch(`/api/admin/students?page=${page}&pageSize=${pageSize}`);
        const batch = Array.isArray(data.students) ? data.students : [];
        for (const s of batch) {
          all.push({
            studentId: s.student_id,
            name: s.name,
            className: s.class_name || "",
            dailyQuota: Number(s.daily_quota ?? policy.defaultDailyQuota),
            enabled: Boolean(s.enabled),
            registered: Boolean(s.registered),
            usedToday: Number(s.used_today || 0),
          });
        }
        const total = Number(data.total ?? all.length);
        if (batch.length < pageSize || all.length >= total) break;
        page += 1;
      }
      return all;
    }
    return getRoster().map((s) => ({
      ...s,
      registered: Boolean(s.passwordHash),
      usedToday: getTodayUsed(`stu_${normalizeStudentId(s.studentId)}`),
    }));
  }

  async function upsertStudent(entry) {
    const studentId = normalizeStudentId(entry.studentId);
    const name = String(entry.name || "").trim();
    if (!studentId || !name) throw new Error("学号和姓名不能为空");
    const rawQ = entry.dailyQuota === undefined || entry.dailyQuota === null ? "" : String(entry.dailyQuota).trim();
    const parsedQ = rawQ === "" ? Number(policy.defaultDailyQuota ?? 20) : Number(rawQ);
    const row = {
      studentId,
      name,
      className: String(entry.className || "").trim(),
      dailyQuota: Number.isFinite(parsedQ) ? Math.max(0, Math.round(parsedQ)) : Number(policy.defaultDailyQuota ?? 20),
      enabled: entry.enabled !== false,
    };
    if (isRemoteMode) {
      await apiFetch("/api/admin/students/import", {
        method: "POST",
        body: JSON.stringify({
          students: [
            {
              student_id: row.studentId,
              name: row.name,
              class_name: row.className,
              daily_quota: row.dailyQuota,
              enabled: row.enabled ? 1 : 0,
            },
          ],
        }),
      });
      return row;
    }
    const list = getRoster();
    const idx = list.findIndex((s) => normalizeStudentId(s.studentId) === studentId);
    if (idx >= 0) list[idx] = { ...list[idx], ...row };
    else list.unshift(row);
    saveRoster(list);
    return row;
  }

  function splitCsvLineSafe(line) {
    const raw = String(line || "");
    // Determine delimiter: tab, semicolon, Chinese comma, or standard comma (preserving empty columns!)
    const delimiter = raw.includes("\t") && !raw.includes(",") ? "\t" : raw.includes(";") && !raw.includes(",") ? ";" : ",";
    const normalized = delimiter === "," ? raw.replace(/，/g, ",") : raw;
    const cells = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < normalized.length; i++) {
      const ch = normalized[i];
      if (inQuotes) {
        if (ch === '"' && normalized[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  }

  async function importStudentsCsv(csvText) {
    const cleanText = String(csvText || "").replace(/^\uFEFF/, "").trim();
    if (!cleanText) throw new Error("未解析出有效行，请按格式：学号,姓名,班级,每日AI额度");

    if (isRemoteMode) {
      const res = await apiFetch("/api/admin/students/import", {
        method: "POST",
        body: JSON.stringify({ csv: cleanText }),
      });
      const imported = Number(res.imported || 0);
      const updated = Number(res.updated || 0);
      const skipped = Number(res.skipped || 0);
      const total = imported + updated;
      if (total === 0 && skipped > 0) {
        const firstErr = Array.isArray(res.errors) && res.errors[0]?.reason ? `（${res.errors[0].reason}）` : "";
        throw new Error(`未成功导入任何学生，已跳过 ${skipped} 行${firstErr}`);
      }
      return { total, imported, updated, skipped, errors: Array.isArray(res.errors) ? res.errors : [] };
    }

    const lines = cleanText
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = [];
    let skipped = 0;
    for (const line of lines) {
      const cols = splitCsvLineSafe(line);
      if (cols.length < 2) {
        skipped += 1;
        continue;
      }
      if (/学号|student/i.test(cols[0])) continue;
      const sid = normalizeStudentId(cols[0]);
      const name = String(cols[1] || "").trim();
      if (!sid || !name) {
        skipped += 1;
        continue;
      }
      const qStr = cols[3] === undefined ? "" : String(cols[3]).trim();
      const parsedQ = qStr === "" ? Number(policy.defaultDailyQuota ?? 20) : Number(qStr);
      rows.push({
        studentId: sid,
        name,
        className: cols[2] || "",
        dailyQuota: Number.isFinite(parsedQ) ? Math.max(0, Math.round(parsedQ)) : Number(policy.defaultDailyQuota ?? 20),
        enabled: true,
      });
    }
    if (!rows.length) throw new Error("未解析出有效行，请按格式：学号,姓名,班级,每日AI额度");

    const map = new Map(getRoster().map((s) => [normalizeStudentId(s.studentId), s]));
    let imported = 0;
    let updated = 0;
    for (const r of rows) {
      if (map.has(r.studentId)) updated += 1;
      else imported += 1;
      map.set(r.studentId, r);
    }
    saveRoster(Array.from(map.values()));
    return { total: rows.length, imported, updated, skipped, errors: [] };
  }

  async function updateStudent(studentId, patch) {
    const id = normalizeStudentId(studentId);
    if (isRemoteMode) {
      await apiFetch(`/api/admin/students/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          enabled: patch.enabled === undefined ? undefined : patch.enabled ? 1 : 0,
          daily_quota: patch.dailyQuota,
          class_name: patch.className,
        }),
      });
      return true;
    }
    const list = getRoster();
    const idx = list.findIndex((s) => normalizeStudentId(s.studentId) === id);
    if (idx < 0) return false;
    list[idx] = { ...list[idx], ...patch };
    saveRoster(list);
    return true;
  }

  async function deleteStudent(studentId) {
    const id = normalizeStudentId(studentId);
    if (isRemoteMode) {
      await apiFetch(`/api/admin/students/${encodeURIComponent(id)}`, { method: "DELETE" });
      return true;
    }
    saveRoster(getRoster().filter((s) => normalizeStudentId(s.studentId) !== id));
    return true;
  }

  /* ---------- Admin AI Config (4 Protocols) ---------- */
  function mapRemoteAiConfig(data) {
    const enabled = Boolean(data.enabled);
    const hasKey = Boolean(data.hasKey);
    const protocol = normalizeAiProtocol(data.protocol || data.ai_protocol || policy.aiProtocol || "openai-chat");
    const endpoint = data.base_url || data.chat_endpoint || data.baseUrl || "";
    const model = data.model || "";
    const effective = enabled && hasKey && Boolean(endpoint && model);
    remoteStatus.aiEnabled = effective;
    remoteStatus.aiModel = model;
    remoteStatus.aiProtocol = protocol;
    remoteStatus.aiRequireLogin = true;
    const sysPrompt = data.system_prompt || data.systemPrompt || DEFAULT_SYSTEM_PROMPT;
    const quota = Number(data.default_daily_quota ?? data.defaultDailyQuota ?? policy.defaultDailyQuota);
    return {
      ...policy,
      protocol,
      aiProtocol: protocol,
      enabled,
      aiEnabled: enabled,
      requireLoginForAi: true,
      baseUrl: endpoint,
      base_url: endpoint,
      aiEndpoint: endpoint,
      model,
      aiModel: model,
      systemPrompt: sysPrompt,
      system_prompt: sysPrompt,
      defaultDailyQuota: quota,
      default_daily_quota: quota,
      hasKey,
      keyPreview: data.keyPreview || "",
      encryptedAtRest: Boolean(data.encryptedAtRest),
      aiApiKey: "",
    };
  }

  async function fetchAdminAiConfig() {
    if (isRemoteMode && session?.role === "admin") {
      const data = await apiFetch("/api/admin/ai-config");
      const mapped = mapRemoteAiConfig(data);
      policy = {
        ...policy,
        aiEnabled: mapped.aiEnabled,
        requireLoginForAi: true,
        aiProtocol: mapped.protocol,
        aiEndpoint: mapped.aiEndpoint,
        aiModel: mapped.aiModel,
        defaultDailyQuota: mapped.defaultDailyQuota,
        systemPrompt: mapped.systemPrompt,
        aiApiKey: "",
      };
      notify();
      return mapped;
    }
    const protocol = normalizeAiProtocol(policy.aiProtocol);
    return {
      ...policy,
      protocol,
      aiProtocol: protocol,
      enabled: Boolean(policy.aiEnabled),
      baseUrl: policy.aiEndpoint || "",
      base_url: policy.aiEndpoint || "",
      model: policy.aiModel || "",
      system_prompt: policy.systemPrompt || DEFAULT_SYSTEM_PROMPT,
      default_daily_quota: Number(policy.defaultDailyQuota ?? 20),
      hasKey: Boolean(policy.aiApiKey),
      keyPreview: "",
      encryptedAtRest: false,
    };
  }

  async function saveAdminAiConfig(patch = {}) {
    const enabled = patch.aiEnabled ?? patch.enabled ?? policy.aiEnabled;
    const protocol = normalizeAiProtocol(patch.protocol ?? patch.aiProtocol ?? policy.aiProtocol);
    const endpoint = String(patch.aiEndpoint ?? patch.baseUrl ?? patch.base_url ?? policy.aiEndpoint ?? "").trim();
    const model = String(patch.aiModel ?? patch.model ?? policy.aiModel ?? "").trim();
    const systemPrompt = patch.systemPrompt ?? patch.system_prompt ?? policy.systemPrompt ?? DEFAULT_SYSTEM_PROMPT;
    const defaultDailyQuota = Number(
      patch.defaultDailyQuota ?? patch.default_daily_quota ?? policy.defaultDailyQuota ?? 20
    );
    const apiKey = String(patch.aiApiKey ?? patch.apiKey ?? patch.api_key ?? "").trim();

    if (isRemoteMode && session?.role === "admin") {
      const payload = {
        enabled: enabled ? 1 : 0,
        require_login: 1,
        protocol,
        base_url: endpoint,
        model,
        system_prompt: systemPrompt,
        default_daily_quota: defaultDailyQuota,
      };
      if (apiKey) {
        payload.api_key = apiKey;
      }
      const res = await apiFetch("/api/admin/ai-config", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      const mapped = mapRemoteAiConfig(res);
      savePolicy({
        requireLoginForUpload: Boolean(patch.requireLoginForUpload ?? policy.requireLoginForUpload),
        aiEnabled: mapped.aiEnabled,
        requireLoginForAi: true,
        aiProtocol: mapped.protocol,
        aiEndpoint: mapped.aiEndpoint,
        aiModel: mapped.aiModel,
        defaultDailyQuota: mapped.defaultDailyQuota,
        systemPrompt: mapped.systemPrompt,
        aiApiKey: "", // Never persist admin API key in browser storage in remote mode
      });
      return mapped;
    }

    const next = {
      ...patch,
      aiEnabled: Boolean(enabled),
      aiProtocol: protocol,
      aiEndpoint: endpoint,
      aiModel: model,
      systemPrompt,
      defaultDailyQuota,
    };
    if (apiKey) next.aiApiKey = apiKey;
    return savePolicy(next);
  }

  /* ---------- AI Runtime & Quota ---------- */

  function getAiQuotaInfo() {
    if (session?.role === "admin") return { used: getTodayUsed(getActiveScopeId()), quota: 9999, unlimited: true };
    if (isRemoteMode && session?.role === "student") {
      return {
        used: Number(session.usedToday || 0),
        quota: Number(session.dailyQuota ?? policy.defaultDailyQuota),
        unlimited: false,
      };
    }
    const id = getActiveScopeId() || "guest";
    const quota =
      session?.role === "student" ? Number(session.dailyQuota ?? policy.defaultDailyQuota) : policy.defaultDailyQuota;
    return { used: getTodayUsed(id), quota, unlimited: false };
  }

  function getAiRuntime(profileId = "") {
    const store = readPersonalAiStore();
    const personal = getPersonalAiConfig(profileId);
    const hasPersonalKey = Boolean(personal.enabled && personal.baseUrl && personal.model && personal.apiKey);
    const hasAdminDirectKey = !isRemoteMode && Boolean(policy.aiEndpoint && policy.aiModel && policy.aiApiKey);
    const cloudReady = Boolean(isRemoteMode && remoteStatus.aiEnabled);
    const isLive = hasPersonalKey || cloudReady || (policy.aiEnabled && hasAdminDirectKey);
    const canUseProxy = Boolean(isRemoteMode && session?.token);

    const protocol = hasPersonalKey
      ? normalizeAiProtocol(personal.protocol)
      : cloudReady
        ? normalizeAiProtocol(remoteStatus.aiProtocol || policy.aiProtocol)
        : hasAdminDirectKey
          ? normalizeAiProtocol(policy.aiProtocol)
          : normalizeAiProtocol(personal.protocol || remoteStatus.aiProtocol || policy.aiProtocol);
    const protoMeta = getAiProtocolMeta(protocol);

    const activeModel = hasPersonalKey
      ? personal.model
      : cloudReady
        ? remoteStatus.aiModel || policy.aiModel || "AI 助教"
        : hasAdminDirectKey
          ? policy.aiModel
          : siteConfig?.ai?.model || "";
    const activeBaseUrl = hasPersonalKey
      ? personal.baseUrl
      : policy.aiEndpoint || siteConfig?.ai?.endpoint || "";

    const sourceLabel = hasPersonalKey
      ? "个人配置"
      : cloudReady
        ? "学院云端"
        : hasAdminDirectKey
          ? "管理员配置"
          : "未配置";

    const modelLabel = hasPersonalKey
      ? `个人配置 · ${personal.model}`
      : cloudReady
        ? `学院云端 · ${remoteStatus.aiModel || policy.aiModel || "AI 助教"}`
        : hasAdminDirectKey
          ? `管理员配置 · ${policy.aiModel}`
          : "";

    const channelMode = canUseProxy && personal.preferProxy !== false ? "proxy" : "direct";
    const channelLabel =
      channelMode === "proxy"
        ? "本机存 Key · 已开启无痕防跨域代理"
        : "本机存 Key · 浏览器直连";

    return {
      aiEnabled: isRemoteMode ? (remoteStatus.loaded ? remoteStatus.aiEnabled : true) : policy.aiEnabled,
      cloudReady,
      canUseProxy,
      channelMode,
      channelLabel,
      requireLoginForAi: hasPersonalKey ? false : cloudReady ? true : Boolean(policy.requireLoginForAi && !isRemoteMode),
      requireLoginForUpload: Boolean(policy.requireLoginForUpload),
      canUseLive: isLive,
      mode: hasPersonalKey ? "personal" : cloudReady ? "proxy" : hasAdminDirectKey ? "admin-direct" : "prompt-only",
      protocol,
      protocolLabel: protoMeta.short,
      protocolName: protoMeta.name,
      sourceLabel,
      modelLabel,
      baseUrl: activeBaseUrl,
      endpoint: normalizeAiEndpoint(activeBaseUrl, protocol, activeModel),
      model: activeModel,
      apiKey: hasPersonalKey ? personal.apiKey : isRemoteMode ? "" : policy.aiApiKey || "",
      systemPrompt: hasPersonalKey && personal.systemPrompt ? personal.systemPrompt : policy.systemPrompt || DEFAULT_SYSTEM_PROMPT,
      preferProxy: personal.preferProxy !== false,
      hasPersonalKey,
      activeProfileId: personal.id || store.activeId || "",
      activeProfileName: personal.name || "",
      profilesCount: store.profiles.length,
      visionOk: personal.visionOk ?? null,
      lastTestedAt: personal.lastTestedAt || 0,
    };
  }

  /* ---------- Direct 4-Protocol HTTP Execution ---------- */

  async function callDirectAiModels({ protocol, baseUrl, apiKey }) {
    const proto = normalizeAiProtocol(protocol);
    const cleanBase = String(baseUrl || "").trim();
    const cleanKey = String(apiKey || "").trim();
    if (!cleanBase) throw new Error("请先填写 API 接口地址 (Base URL)");
    if (!cleanKey) throw new Error("请先填写 API Key 后再读取模型列表");

    const resolvedUrl = buildAiModelsUrl(cleanBase, proto);
    const headers = { Accept: "application/json" };
    if (proto === "anthropic-messages") {
      headers["x-api-key"] = cleanKey;
      headers["anthropic-version"] = "2023-06-01";
      headers["anthropic-dangerous-direct-browser-access"] = "true";
    } else if (proto === "gemini-native") {
      headers["x-goog-api-key"] = cleanKey;
    } else {
      headers.Authorization = `Bearer ${cleanKey}`;
    }

    let resp;
    try {
      resp = await fetchWithTimeout(resolvedUrl, { method: "GET", headers }, MODELS_TIMEOUT_MS);
      // 兼容 New-API / One-API 等第三方中转站：anthropic-messages 的 /v1/models 往往要求 Bearer 鉴权（与后端 v2.2.1 一致）
      if (resp.status === 401 && proto === "anthropic-messages") {
        resp = await fetchWithTimeout(
          resolvedUrl,
          {
            method: "GET",
            headers: {
              ...headers,
              Authorization: `Bearer ${cleanKey}`,
            },
          },
          MODELS_TIMEOUT_MS
        );
      }
    } catch (err) {
      if (isCorsOrNetworkError(err)) {
        const corsErr = new Error(
          "该接口未开启浏览器 CORS 跨域，请先登录账号即可自动经由学院安全代理读取"
        );
        corsErr.code = "CORS_BLOCKED";
        throw corsErr;
      }
      throw err;
    }

    if (!resp.ok) {
      const rawText = await resp.text().catch(() => "");
      throw new Error(formatUpstreamHttpError(resp.status, rawText, resolvedUrl, apiKey));
    }

    const json = await resp.json().catch(() => ({}));
    const models = parseModelsResponse(json, proto);
    return {
      ok: true,
      protocol: proto,
      resolvedUrl,
      count: models.length,
      models,
      via: "direct",
    };
  }

  async function callProxyAiChat({
    payload,
    stream = true,
    onDelta,
    onReasoningDelta,
    signal,
    timeoutMs = CHAT_TIMEOUT_MS,
  }) {
    const headers = {
      "Content-Type": "application/json",
      Accept: stream ? "text/event-stream, application/json" : "application/json",
    };
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;

    const { resp, cleanup } = await fetchStreamable(
      `${apiBase}/api/ai/chat`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal,
      },
      timeoutMs
    );

    try {
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        const errObj = data && typeof data.error === "object" && data.error ? data.error : null;
        const errMsg =
          errObj?.message ||
          (typeof data?.error === "string" ? data.error : "") ||
          data?.message ||
          `HTTP ${resp.status}`;
        const err = new Error(errMsg);
        err.status = resp.status;
        err.code = errObj?.code || data?.code || "";
        err.data = data;
        throw err;
      }

      const contentType = String(resp.headers?.get?.("content-type") || "").toLowerCase();
      if (contentType.includes("text/event-stream") && resp.body && typeof resp.body.getReader === "function") {
        const hdrUsed = resp.headers?.get?.("x-quota-used");
        const hdrLimit = resp.headers?.get?.("x-quota-limit");
        const hdrRem = resp.headers?.get?.("x-quota-remaining");
        const headerQuota =
          hdrUsed !== null && hdrUsed !== undefined && hdrLimit !== null && hdrLimit !== undefined
            ? {
                used: Number(hdrUsed),
                limit: Number(hdrLimit),
                remaining: hdrRem !== null && hdrRem !== undefined ? Number(hdrRem) : Math.max(0, Number(hdrLimit) - Number(hdrUsed)),
                unlimited: false,
              }
            : null;
        const streamed = await consumeSseStream(resp.body, {
          protocol: "normalized",
          onDelta,
          onReasoningDelta,
          signal,
        });
        if (!streamed.quota && headerQuota) {
          streamed.quota = headerQuota;
        }
        return streamed;
      }

      // Seamless JSON fallback if backend or relay returns non-streaming JSON
      const res = await resp.json().catch(() => ({}));
      const rawReply = String(res.reply || res.content || "");
      const split = splitThinkTags(rawReply);
      const mergedReasoning = [res.reasoning, split.reasoning].filter(Boolean).join("\n\n").trim();
      const finalReply = split.reply || rawReply;
      if (mergedReasoning) {
        try {
          onReasoningDelta?.(mergedReasoning, mergedReasoning);
        } catch {
          // ignore
        }
      }
      if (finalReply) {
        try {
          onDelta?.(finalReply, finalReply);
        } catch {
          // ignore
        }
      }
      return {
        reply: finalReply,
        reasoning: mergedReasoning,
        aborted: Boolean(signal?.aborted),
        quota: res.quota || null,
      };
    } finally {
      cleanup();
    }
  }

  async function callDirectAiChat({
    protocol,
    baseUrl,
    apiKey,
    model,
    systemPrompt = "",
    turns,
    maxTokens,
    temperature = 0.35,
    timeoutMs = CHAT_TIMEOUT_MS,
    stream = false,
    onDelta,
    onReasoningDelta,
    signal,
  }) {
    const wantStream = Boolean(stream);
    const req = buildDirectChatPayload({
      protocol,
      baseUrl,
      apiKey,
      model,
      systemPrompt,
      turns,
      maxTokens,
      temperature,
      stream: wantStream,
    });

    let resp;
    let cleanup = () => {};
    try {
      const fetched = await fetchStreamable(
        req.resolvedUrl,
        {
          method: "POST",
          headers: req.headers,
          body: JSON.stringify(req.body),
          signal,
        },
        timeoutMs
      );
      resp = fetched.resp;
      cleanup = fetched.cleanup;
    } catch (err) {
      if (isUserAbortError(err, signal)) {
        return {
          reply: "",
          reasoning: "",
          aborted: true,
          protocol: req.proto,
          resolvedUrl: req.resolvedUrl,
        };
      }
      if (isCorsOrNetworkError(err)) {
        const corsErr = new Error(
          "该接口未开启浏览器 CORS 跨域，请先登录账号即可自动经由学院安全无痕代理转发"
        );
        corsErr.code = "CORS_BLOCKED";
        throw corsErr;
      }
      throw err;
    }

    try {
      if (!resp.ok) {
        const rawText = await resp.text().catch(() => "");
        const httpErr = new Error(formatUpstreamHttpError(resp.status, rawText, req.resolvedUrl, apiKey));
        httpErr.status = resp.status;
        throw httpErr;
      }

      const contentType = String(resp.headers?.get?.("content-type") || "").toLowerCase();
      if (
        wantStream &&
        contentType.includes("text/event-stream") &&
        resp.body &&
        typeof resp.body.getReader === "function"
      ) {
        const streamed = await consumeSseStream(resp.body, {
          protocol: req.proto,
          onDelta,
          onReasoningDelta,
          signal,
        });
        return {
          reply: streamed.reply,
          reasoning: streamed.reasoning,
          aborted: streamed.aborted,
          protocol: req.proto,
          resolvedUrl: req.resolvedUrl,
        };
      }

      // Seamless JSON fallback when stream=false or upstream ignores stream:true
      const json = await resp.json().catch(() => ({}));
      const parts = extractAiResponseParts(json, req.proto);
      if (parts.reasoning) {
        try {
          onReasoningDelta?.(parts.reasoning, parts.reasoning);
        } catch {
          // ignore
        }
      }
      if (parts.reply) {
        try {
          onDelta?.(parts.reply, parts.reply);
        } catch {
          // ignore
        }
      }
      return {
        ...parts,
        aborted: Boolean(signal?.aborted),
        protocol: req.proto,
        resolvedUrl: req.resolvedUrl,
      };
    } finally {
      cleanup();
    }
  }

  /* ---------- Automatic Model Discovery ---------- */

  async function discoverAiModels({ protocol = "openai-chat", baseUrl = "", apiKey = "", useSavedKey = false } = {}) {
    let proto = normalizeAiProtocol(protocol);
    let cleanBase = String(baseUrl || "").trim();
    let cleanKey = String(apiKey || "").trim();

    if (useSavedKey && !isRemoteMode) {
      proto = normalizeAiProtocol(protocol || policy.aiProtocol);
      if (!cleanBase) cleanBase = String(policy.aiEndpoint || "").trim();
      if (!cleanKey) cleanKey = String(policy.aiApiKey || "").trim();
    }

    const canUseRemoteProxy = isRemoteMode && Boolean(session?.token);
    if (canUseRemoteProxy) {
      try {
        const res = await apiFetch("/api/ai/models", {
          method: "POST",
          timeoutMs: MODELS_TIMEOUT_MS + 5000,
          body: JSON.stringify({
            protocol: proto,
            baseUrl: cleanBase,
            apiKey: cleanKey,
            useSavedKey: Boolean(useSavedKey),
          }),
        });
        const models = Array.isArray(res.models)
          ? res.models.map((m) => ({
              id: String(m.id || "").trim(),
              label: String(m.label || m.id || "").trim(),
              ownedBy: String(m.ownedBy || m.owned_by || "").trim(),
              vision: typeof m.vision === "boolean" ? m.vision : inferVisionSupport(m.id),
            }))
          : [];
        return {
          ok: true,
          protocol: normalizeAiProtocol(res.protocol || proto),
          resolvedUrl: res.resolvedUrl || buildAiModelsUrl(cleanBase, proto),
          count: models.length,
          models,
          via: "proxy",
        };
      } catch (err) {
        // Fallback to browser direct only if worker hasn't deployed /api/ai/models yet or network unreachable
        const shouldFallback =
          !useSavedKey &&
          Boolean(cleanBase && cleanKey) &&
          (err.status === 404 || err.code === "NOT_FOUND" || isCorsOrNetworkError(err));
        if (!shouldFallback) throw err;
      }
    }

    return callDirectAiModels({ protocol: proto, baseUrl: cleanBase, apiKey: cleanKey });
  }

  /* ---------- Live Text & Vision Connectivity Test ---------- */

  async function testAiConnection({
    protocol = "openai-chat",
    baseUrl = "",
    apiKey = "",
    model = "",
    useSavedKey = false,
    testVision = false,
  } = {}) {
    let proto = normalizeAiProtocol(protocol);
    let cleanBase = String(baseUrl || "").trim();
    let cleanKey = String(apiKey || "").trim();
    let cleanModel = String(model || "").trim();
    const isVision = Boolean(testVision);

    if (useSavedKey && !isRemoteMode) {
      proto = normalizeAiProtocol(protocol || policy.aiProtocol);
      if (!cleanBase) cleanBase = String(policy.aiEndpoint || "").trim();
      if (!cleanKey) cleanKey = String(policy.aiApiKey || "").trim();
      if (!cleanModel) cleanModel = String(policy.aiModel || "").trim();
    }

    const previewUrl = normalizeAiEndpoint(cleanBase, proto, cleanModel);
    const t0 = Date.now();
    const canUseRemoteProxy = isRemoteMode && Boolean(session?.token);

    if (canUseRemoteProxy) {
      try {
        const res = await apiFetch("/api/ai/test", {
          method: "POST",
          timeoutMs: TEST_TIMEOUT_MS + 5000,
          body: JSON.stringify({
            protocol: proto,
            baseUrl: cleanBase,
            apiKey: cleanKey,
            model: cleanModel,
            useSavedKey: Boolean(useSavedKey),
            testVision: isVision,
          }),
        });
        const latencyMs = Number(res.latencyMs || Math.max(1, Date.now() - t0));
        if (res.ok === false) {
          const errMsg =
            (typeof res.error === "object" ? res.error?.message : res.error) ||
            "连接测试失败，请检查协议、地址、模型名与 API Key";
          return {
            ok: false,
            protocol: normalizeAiProtocol(res.protocol || proto),
            model: res.model || cleanModel,
            resolvedUrl: res.resolvedUrl || previewUrl,
            latencyMs,
            reply: "",
            reasoning: "",
            testVision: isVision,
            via: "proxy",
            error: errMsg,
          };
        }
        return {
          ok: true,
          protocol: normalizeAiProtocol(res.protocol || proto),
          model: res.model || cleanModel,
          resolvedUrl: res.resolvedUrl || previewUrl,
          latencyMs,
          reply: String(res.reply || "").trim(),
          reasoning: String(res.reasoning || "").trim(),
          testVision: isVision,
          via: "proxy",
          error: "",
        };
      } catch (err) {
        const shouldFallback =
          !useSavedKey &&
          Boolean(cleanBase && cleanKey && cleanModel) &&
          (err.status === 404 || err.code === "NOT_FOUND" || isCorsOrNetworkError(err));
        if (!shouldFallback) {
          return {
            ok: false,
            protocol: normalizeAiProtocol(err?.data?.protocol || proto),
            model: err?.data?.model || cleanModel,
            resolvedUrl: err?.data?.resolvedUrl || previewUrl,
            latencyMs: Number(err?.data?.latencyMs || Math.max(1, Date.now() - t0)),
            reply: "",
            reasoning: "",
            testVision: isVision,
            via: "proxy",
            error: err?.message || "测试请求失败",
          };
        }
      }
    }

    // Browser-direct 4-protocol connectivity test
    try {
      const prompt = isVision
        ? "请用中文简短说明这张纯色测试图片是什么颜色，仅回复颜色名（如：红色）。"
        : "请仅回复：连接成功";
      const turns = buildConversationTurns({
        prompt,
        history: [],
        imageDataUrl: isVision ? TINY_VISION_TEST_PNG : "",
      });
      const out = await callDirectAiChat({
        protocol: proto,
        baseUrl: cleanBase,
        apiKey: cleanKey,
        model: cleanModel,
        systemPrompt: "",
        turns,
        maxTokens: 96,
        temperature: 0.1,
        timeoutMs: TEST_TIMEOUT_MS,
      });
      return {
        ok: true,
        protocol: out.protocol,
        model: cleanModel,
        resolvedUrl: out.resolvedUrl,
        latencyMs: Math.max(1, Date.now() - t0),
        reply: out.reply || "（已连通，未返回文本）",
        reasoning: out.reasoning || "",
        testVision: isVision,
        via: "direct",
        error: "",
      };
    } catch (err) {
      return {
        ok: false,
        protocol: proto,
        model: cleanModel,
        resolvedUrl: previewUrl,
        latencyMs: Math.max(1, Date.now() - t0),
        reply: "",
        reasoning: "",
        testVision: isVision,
        via: "direct",
        error: err?.message || "测试连接失败",
      };
    }
  }

  /* ---------- Multi-Turn, Multi-Protocol Dual-Channel Chat ---------- */

  async function chatWithAi({
    prompt,
    history = [],
    imageDataUrl = "",
    docName = "",
    page = 0,
    profileId = "",
    stream = true,
    onDelta,
    onReasoningDelta,
    signal,
  } = {}) {
    const rt = getAiRuntime(profileId);
    const turns = buildConversationTurns({ prompt, history, imageDataUrl });
    const wantStream = Boolean(stream);

    let accReply = "";
    let accReasoning = "";
    const wrappedOnDelta = (chunk, fullText) => {
      accReply = typeof fullText === "string" ? fullText : accReply + String(chunk || "");
      onDelta?.(chunk, accReply);
    };
    const wrappedOnReasoningDelta = (chunk, fullReasoning) => {
      accReasoning = typeof fullReasoning === "string" ? fullReasoning : accReasoning + String(chunk || "");
      onReasoningDelta?.(chunk, accReasoning);
    };

    if (signal?.aborted) {
      return makeChatResult("", "", { aborted: true });
    }

    // Branch 1: Personal BYOK profile (works for BOTH guests directly AND logged-in via zero-trace CORS proxy!)
    if (rt.hasPersonalKey) {
      const canProxyPersonal = isRemoteMode && Boolean(session?.token) && rt.preferProxy !== false;
      if (canProxyPersonal) {
        try {
          const out = await callProxyAiChat({
            payload: {
              messages: turnsToOpenAiMessages(turns),
              stream: wantStream,
              meta: { docName, page },
              customConfig: {
                protocol: rt.protocol,
                baseUrl: rt.baseUrl,
                apiKey: rt.apiKey,
                model: rt.model,
                systemPrompt: rt.systemPrompt,
              },
            },
            stream: wantStream,
            onDelta: wrappedOnDelta,
            onReasoningDelta: wrappedOnReasoningDelta,
            signal,
            timeoutMs: CHAT_TIMEOUT_MS,
          });
          return makeChatResult(out.reply, out.reasoning, { aborted: out.aborted });
        } catch (err) {
          if (isUserAbortError(err, signal)) {
            return makeChatResult(accReply, accReasoning, { aborted: true });
          }
          // Graceful fallback to direct browser call ONLY before any streamed tokens arrived
          const shouldFallback =
            !accReply &&
            !accReasoning &&
            (err.status === 404 ||
              err.code === "NOT_FOUND" ||
              (err.status === 503 && (err.code === "AI_NOT_CONFIGURED" || err.code === "AI_DISABLED")) ||
              isCorsOrNetworkError(err));
          if (!shouldFallback) throw err;
        }
      }

      try {
        const out = await callDirectAiChat({
          protocol: rt.protocol,
          baseUrl: rt.baseUrl,
          apiKey: rt.apiKey,
          model: rt.model,
          systemPrompt: rt.systemPrompt,
          turns,
          temperature: 0.35,
          timeoutMs: CHAT_TIMEOUT_MS,
          stream: wantStream,
          onDelta: wrappedOnDelta,
          onReasoningDelta: wrappedOnReasoningDelta,
          signal,
        });
        return makeChatResult(out.reply, out.reasoning, { aborted: out.aborted });
      } catch (err) {
        if (isUserAbortError(err, signal)) {
          return makeChatResult(accReply, accReasoning, { aborted: true });
        }
        throw err;
      }
    }

    // Branch 2: College Cloud Proxy (requires student/admin login)
    if (rt.cloudReady) {
      if (!session?.token) {
        const err = new Error("请先使用学号和密码登录以使用学院云端 AI，或前往「个性化与 AI 设置」填入个人 AI Key 免登录直用");
        err.code = "LOGIN_REQUIRED";
        throw err;
      }
      const qInfo = getAiQuotaInfo();
      if (!qInfo.unlimited && qInfo.used >= qInfo.quota) {
        throw new Error(`今日 AI 提问额度已用完（${qInfo.used}/${qInfo.quota}），明天会自动恢复或可在设置页切换个人 AI Key。`);
      }
      try {
        const out = await callProxyAiChat({
          payload: {
            messages: turnsToOpenAiMessages(turns),
            stream: wantStream,
            meta: { docName, page },
          },
          stream: wantStream,
          onDelta: wrappedOnDelta,
          onReasoningDelta: wrappedOnReasoningDelta,
          signal,
          timeoutMs: CHAT_TIMEOUT_MS,
        });
        if (out.quota && session?.role === "student" && !out.quota.unlimited) {
          saveSession({
            ...session,
            usedToday: Number(out.quota.used ?? session.usedToday ?? 0),
            dailyQuota: Number(out.quota.limit ?? session.dailyQuota ?? policy.defaultDailyQuota),
          });
        } else if (!out.aborted && session?.role === "student" && (out.reply || accReply)) {
          saveSession({
            ...session,
            usedToday: Number(session.usedToday || 0) + 1,
          });
        }
        return makeChatResult(out.reply, out.reasoning, { aborted: out.aborted });
      } catch (err) {
        if (isUserAbortError(err, signal)) {
          return makeChatResult(accReply, accReasoning, { aborted: true });
        }
        throw err;
      }
    }

    // Branch 3: Local Admin Direct Mode (pure static fallback without Cloudflare Worker)
    if (rt.mode === "admin-direct" && rt.aiEnabled) {
      if (rt.requireLoginForAi && !session) {
        const err = new Error("请先使用学号和密码登录后再使用管理员共享 AI，或在设置页配置个人 AI Key");
        err.code = "LOGIN_REQUIRED";
        throw err;
      }
      const qInfo = getAiQuotaInfo();
      if (!qInfo.unlimited && qInfo.used >= qInfo.quota) {
        throw new Error(`今日 AI 提问额度已用完（${qInfo.used}/${qInfo.quota}），明天会自动恢复或可在设置页切换个人 AI Key。`);
      }
      try {
        const out = await callDirectAiChat({
          protocol: rt.protocol,
          baseUrl: rt.baseUrl,
          apiKey: rt.apiKey,
          model: rt.model,
          systemPrompt: rt.systemPrompt,
          turns,
          temperature: 0.35,
          timeoutMs: CHAT_TIMEOUT_MS,
          stream: wantStream,
          onDelta: wrappedOnDelta,
          onReasoningDelta: wrappedOnReasoningDelta,
          signal,
        });
        if (!out.aborted) bumpTodayUsed(getActiveScopeId() || "guest");
        return makeChatResult(out.reply, out.reasoning, { aborted: out.aborted });
      } catch (err) {
        if (isUserAbortError(err, signal)) {
          return makeChatResult(accReply, accReasoning, { aborted: true });
        }
        throw err;
      }
    }

    // Branch 4: Not configured yet — do NOT force login on guests, guide cleanly to BYOK Settings!
    const err = new Error("NO_LIVE_AI");
    err.code = "NO_LIVE_AI";
    throw err;
  }

  return {
    // Constants & URL protocol utilities
    AI_PROTOCOLS,
    AI_PROVIDER_PRESETS,
    DEFAULT_SYSTEM_PROMPT,
    normalizeAiProtocol,
    getAiProtocolMeta,
    normalizeAiEndpoint,
    buildAiModelsUrl,
    toGeminiStreamUrl,
    parseSseDataPayload,
    consumeSseStream,
    inferVisionSupport,
    splitThinkTags,

    // Auth & Roster
    getState,
    getActiveScopeId,
    syncRemoteStatus,
    setupLocalAdmin,
    loginAdmin,
    changeAdminCredentials,
    exportAdminCredentialHash,
    registerStudent,
    loginStudent,
    changeStudentPassword,
    resetStudentPassword,
    logout,
    fetchStudents,
    upsertStudent,
    importStudentsCsv,
    updateStudent,
    deleteStudent,

    // Personal Multi-Profile AI Config (BYOK)
    getPersonalAiConfig,
    getPersonalAiProfiles,
    savePersonalAiProfile,
    setActivePersonalAiProfile,
    deletePersonalAiProfile,
    savePersonalAiConfig,
    clearPersonalAiConfig,

    // Admin Remote AI Config (dual aliases for full compatibility)
    fetchAdminAiConfig,
    saveAdminAiConfig,
    fetchRemoteAiConfig: fetchAdminAiConfig,
    updateRemoteAiConfig: saveAdminAiConfig,
    savePolicy,

    // Discovery, Connectivity Test & Multi-Turn Chat
    discoverAiModels,
    testAiConnection,
    getAiQuotaInfo,
    getAiRuntime,
    chatWithAi,
  };
}

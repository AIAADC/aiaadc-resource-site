/* ==========================================================================
   AIAADC Study Portal v29 — Personalization & Multi-Protocol AI Studio
   - 6 Curated Dual-Mode Themes (Amethyst / Cerulean / Celadon / Sakura / Amber / Obsidian)
   - Light / Dark / System Mode + Font Family / Size / Line Height + PDF Eye-Care Paper Filter + FX
   - Pure BYOK Multi-Profile AI Studio (Local Key + Zero-Trace Anti-CORS Proxy when Logged In)
   - 4 Mainstream Protocols + 8 Provider Presets + Real-Time Normalized URL Preview
   - Auto Model Discovery + Text & Vision Dual Live Testing + Reasoning Chain Preview
   - Admin Cloud AI Scope Switcher (D1 Encrypted Storage)
   ========================================================================== */

export const UI_PREFS_KEY = "aiaadc-ui-prefs-v1";
const LEGACY_THEME_KEY = "aiaadc-theme";
const LEGACY_FX_KEY = "aiaadc-fx";

export const THEME_PALETTES = [
  {
    id: "amethyst",
    name: "星岚御紫",
    en: "Royal Amethyst",
    desc: "华科人工智能与自动化学院经典紫金意境",
    isDefault: true,
    metaLight: "#1B0E35",
    metaDark: "#0B0814",
    preview: {
      sb: "linear-gradient(180deg, #1E0F3B 0%, #100722 100%)",
      stage: "#EFE9F8",
      accent: "#5A2D9C",
      secondary: "#BC9343",
    },
  },
  {
    id: "cerulean",
    name: "青云霁蓝",
    en: "Cerulean Mist",
    desc: "晴空冰川蓝调，清澈通透、久读不倦",
    isDefault: false,
    metaLight: "#0D1E3D",
    metaDark: "#081222",
    preview: {
      sb: "linear-gradient(180deg, #0D1E3D 0%, #081329 100%)",
      stage: "#EAF2FB",
      accent: "#1A52B0",
      secondary: "#7DB2FF",
    },
  },
  {
    id: "celadon",
    name: "竹韵松青",
    en: "Celadon Jade",
    desc: "宋瓷松青玉露，柔和护眼、静心刷题",
    isDefault: false,
    metaLight: "#0B2620",
    metaDark: "#071512",
    preview: {
      sb: "linear-gradient(180deg, #0B2620 0%, #071915 100%)",
      stage: "#E9F5F0",
      accent: "#146B54",
      secondary: "#5ED6B3",
    },
  },
  {
    id: "sakura",
    name: "绯樱烟粉",
    en: "Sakura Velvet",
    desc: "烟绯轻樱微光，柔雅含蓄、温柔治愈",
    isDefault: false,
    metaLight: "#311022",
    metaDark: "#160912",
    preview: {
      sb: "linear-gradient(180deg, #311022 0%, #1F0A16 100%)",
      stage: "#FAEEF4",
      accent: "#A83264",
      secondary: "#F59BC0",
    },
  },
  {
    id: "amber",
    name: "琥珀鎏金",
    en: "Amber Pavilion",
    desc: "宣纸暖玉鎏金，经典书卷氛围、深夜护眼",
    isDefault: false,
    metaLight: "#2B1B0C",
    metaDark: "#140D07",
    preview: {
      sb: "linear-gradient(180deg, #2B1B0C 0%, #1C1107 100%)",
      stage: "#F8F2E7",
      accent: "#8E5210",
      secondary: "#EBC074",
    },
  },
  {
    id: "obsidian",
    name: "墨韵寒烟",
    en: "Obsidian Ink",
    desc: "极简石墨霜银，纯粹专注、零干扰学术风",
    isDefault: false,
    metaLight: "#12161E",
    metaDark: "#090B0F",
    preview: {
      sb: "linear-gradient(180deg, #12161E 0%, #0B0E14 100%)",
      stage: "#EEF1F5",
      accent: "#2F3E52",
      secondary: "#94A3B8",
    },
  },
];

export const PDF_PAPER_MODES = [
  { id: "white", label: "原纸纯白", swatch: "#FFFFFF", desc: "还原试卷原本纸色，打印校对最精准" },
  { id: "warm", label: "暖玉宣纸", swatch: "#FBF3E4", desc: "柔和微暖米黄，减轻长时间刷题蓝光刺眼" },
  { id: "sage", label: "豆沙护眼绿", swatch: "#EAF3EA", desc: "经典浅松护眼纸色，久读课件舒缓疲劳" },
  { id: "night", label: "深夜柔暗", swatch: "#1E1D24", desc: "柔暗反色护眼模式，寝室关灯刷题不刺眼" },
];

const FALLBACK_AI_PROTOCOLS = [
  {
    id: "openai-chat",
    name: "OpenAI Chat Completions",
    short: "OpenAI 兼容",
    pathHint: "/v1/chat/completions",
    desc: "最通用协议，兼容 OpenAI / DeepSeek / 通义 / 智谱 / 硅基流动 / One-API / New-API 等中转站",
  },
  {
    id: "openai-responses",
    name: "OpenAI Responses API",
    short: "OpenAI Responses",
    pathHint: "/v1/responses",
    desc: "OpenAI 新一代 Responses 协议，适合 GPT-5 / o3 / o4 等新接口中转",
  },
  {
    id: "anthropic-messages",
    name: "Anthropic Messages",
    short: "Claude Messages",
    pathHint: "/v1/messages",
    desc: "Claude 官方及各类 Anthropic Messages 协议中转站（x-api-key）",
  },
  {
    id: "gemini-native",
    name: "Google Gemini 原生",
    short: "Gemini Native",
    pathHint: "/v1beta/models/...:generateContent",
    desc: "Google AI Studio 官方及 Gemini 原生中转（x-goog-api-key）",
  },
];

const FALLBACK_PROVIDER_PRESETS = [
  { id: "openai", name: "OpenAI 官方", protocol: "openai-chat", baseUrl: "https://api.openai.com/v1" },
  { id: "deepseek", name: "DeepSeek", protocol: "openai-chat", baseUrl: "https://api.deepseek.com/v1" },
  { id: "zhipu", name: "智谱 GLM", protocol: "openai-chat", baseUrl: "https://open.bigmodel.cn/api/paas/v4" },
  { id: "qwen", name: "通义千问", protocol: "openai-chat", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1" },
  { id: "siliconflow", name: "硅基流动", protocol: "openai-chat", baseUrl: "https://api.siliconflow.cn/v1" },
  { id: "anthropic", name: "Anthropic Claude", protocol: "anthropic-messages", baseUrl: "https://api.anthropic.com/v1" },
  { id: "gemini", name: "Google Gemini", protocol: "gemini-native", baseUrl: "https://generativelanguage.googleapis.com/v1beta" },
  { id: "custom", name: "自定义中转站 (One-API / New-API)", protocol: "openai-chat", baseUrl: "" },
];

const PROFILE_NAME_SUGGESTIONS = ["识图主力", "轻快文本", "深度推理", "日常备用"];

const PROMPT_PRESETS = [
  {
    id: "rigorous",
    label: "严谨考研推导",
    prompt: `你是华中科技大学人工智能与自动化学院（AIAADC）的官方课程学习助教。
请根据学生圈选的试卷截图、页码与批注疑问，用清晰、严谨、有条理的中文进行讲解：
1. 先点明本题核心考点与解题突破口；
2. 给出规范的分步推导过程（公式使用清晰易读的 LaTeX 写法）；
3. 提醒常见易错点与踩坑处；
4. 若学生提供了自己的思路或圈画，先肯定正确部分，再指出需要修正的地方。`,
  },
  {
    id: "intuitive",
    label: "通俗直觉引导",
    prompt: `你是华中科技大学人工智能与自动化学院的学长型学习助教，擅长把抽象的数学、电路、信号与控制概念讲透。
请采用启发式讲解：
1. 先用几何直觉、物理图像或生活类比说明“为什么这么想”；
2. 拆解成 2~4 个小步，每步解释“为什么要做这一步变形”；
3. 用清晰 LaTeX 写出关键公式，并给出一个自查验证小技巧；
4. 语气友好耐心，帮同学建立独立解题信心。`,
  },
  {
    id: "cram",
    label: "考前速记提炼",
    prompt: `你是华中科技大学人工智能与自动化学院的考前冲刺助教，请用高密度、结构化清单帮助同学快速拿分：
1. 【一分钟考点定性】本题属于哪类高频母题；
2. 【必背核心公式】用 LaTeX 精准列出，标注适用条件；
3. 【标准得分步骤】按阅卷采分点精炼写出关键步骤；
4. 【避坑红线】列出 2~3 个最容易丢分的符号/边界/假设陷阱。`,
  },
  {
    id: "custom",
    label: "自定义",
    prompt: "",
  },
];

const VALID_PALETTES = new Set(THEME_PALETTES.map((p) => p.id));
const VALID_THEME_MODES = new Set(["light", "dark", "system"]);
const VALID_FONTS = new Set(["sans", "serif", "kai"]);
const VALID_FONT_SIZES = new Set(["sm", "md", "lg", "xl"]);
const VALID_LINE_HEIGHTS = new Set(["compact", "normal", "relaxed"]);
const VALID_PAPERS = new Set(PDF_PAPER_MODES.map((p) => p.id));
const VALID_FX = new Set(["on", "off"]);

export const DEFAULT_UI_PREFS = Object.freeze({
  palette: "amethyst",
  themeMode: "system",
  font: "sans",
  fontSize: "md",
  lineHeight: "normal",
  paper: "white",
  fx: "on",
});

function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getPaletteMeta(id) {
  return THEME_PALETTES.find((p) => p.id === id) || THEME_PALETTES[0];
}

function getPaperMeta(id) {
  return PDF_PAPER_MODES.find((p) => p.id === id) || PDF_PAPER_MODES[0];
}

function getSystemTheme() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getDefaultFx() {
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return "off";
  }
  return "on";
}

export function loadUiPrefs() {
  let stored = {};
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") stored = parsed;
    }
  } catch {
    stored = {};
  }

  let legacyTheme = "";
  let legacyFx = "";
  try {
    legacyTheme = localStorage.getItem(LEGACY_THEME_KEY) || "";
    legacyFx = localStorage.getItem(LEGACY_FX_KEY) || "";
  } catch {
    legacyTheme = "";
    legacyFx = "";
  }

  const palette = VALID_PALETTES.has(stored.palette) ? stored.palette : DEFAULT_UI_PREFS.palette;
  const themeMode = VALID_THEME_MODES.has(stored.themeMode)
    ? stored.themeMode
    : legacyTheme === "light" || legacyTheme === "dark"
      ? legacyTheme
      : DEFAULT_UI_PREFS.themeMode;
  const font = VALID_FONTS.has(stored.font) ? stored.font : DEFAULT_UI_PREFS.font;
  const fontSize = VALID_FONT_SIZES.has(stored.fontSize) ? stored.fontSize : DEFAULT_UI_PREFS.fontSize;
  const lineHeight = VALID_LINE_HEIGHTS.has(stored.lineHeight)
    ? stored.lineHeight
    : DEFAULT_UI_PREFS.lineHeight;
  const paper = VALID_PAPERS.has(stored.paper) ? stored.paper : DEFAULT_UI_PREFS.paper;
  const fx = VALID_FX.has(stored.fx)
    ? stored.fx
    : VALID_FX.has(legacyFx)
      ? legacyFx
      : getDefaultFx();

  return { palette, themeMode, font, fontSize, lineHeight, paper, fx };
}

export function resolveEffectiveTheme(themeMode) {
  if (themeMode === "light" || themeMode === "dark") return themeMode;
  return getSystemTheme();
}

export function applyUiPrefsToDocument(prefs) {
  const normalized = {
    palette: VALID_PALETTES.has(prefs?.palette) ? prefs.palette : DEFAULT_UI_PREFS.palette,
    themeMode: VALID_THEME_MODES.has(prefs?.themeMode) ? prefs.themeMode : DEFAULT_UI_PREFS.themeMode,
    font: VALID_FONTS.has(prefs?.font) ? prefs.font : DEFAULT_UI_PREFS.font,
    fontSize: VALID_FONT_SIZES.has(prefs?.fontSize) ? prefs.fontSize : DEFAULT_UI_PREFS.fontSize,
    lineHeight: VALID_LINE_HEIGHTS.has(prefs?.lineHeight) ? prefs.lineHeight : DEFAULT_UI_PREFS.lineHeight,
    paper: VALID_PAPERS.has(prefs?.paper) ? prefs.paper : DEFAULT_UI_PREFS.paper,
    fx: VALID_FX.has(prefs?.fx) ? prefs.fx : getDefaultFx(),
  };

  const resolvedTheme = resolveEffectiveTheme(normalized.themeMode);
  if (typeof document !== "undefined" && document.documentElement) {
    const root = document.documentElement;
    root.dataset.palette = normalized.palette;
    root.dataset.theme = resolvedTheme;
    root.dataset.font = normalized.font;
    root.dataset.fontSize = normalized.fontSize;
    root.dataset.lineHeight = normalized.lineHeight;
    root.dataset.paper = normalized.paper;
    root.dataset.fx = normalized.fx;

    const pMeta = getPaletteMeta(normalized.palette);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && pMeta) {
      metaTheme.setAttribute("content", resolvedTheme === "dark" ? pMeta.metaDark : pMeta.metaLight);
    }
  }

  return { prefs: normalized, resolvedTheme };
}

export function applySavedUiPrefs() {
  const prefs = loadUiPrefs();
  return applyUiPrefsToDocument(prefs);
}

function persistUiPrefs(prefs) {
  try {
    localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
    if (prefs.themeMode === "light" || prefs.themeMode === "dark") {
      localStorage.setItem(LEGACY_THEME_KEY, prefs.themeMode);
    } else {
      localStorage.removeItem(LEGACY_THEME_KEY);
    }
    localStorage.setItem(LEGACY_FX_KEY, prefs.fx);
  } catch {
    // ignore private-mode storage errors
  }
}

/* ---------- Fallback Protocol URL Normalizers (100% aligned with auth.js & backend) ---------- */
function sanitizeFallbackBaseUrl(baseUrl) {
  let raw = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (!raw) return "";
  if (!raw.startsWith("/") && !/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    raw = `https://${raw}`;
  }
  return raw;
}

function fallbackNormalizeAiEndpoint(baseUrl, protocol = "openai-chat", model = "") {
  const raw = sanitizeFallbackBaseUrl(baseUrl);
  if (!raw) return "";
  const proto = String(protocol || "openai-chat").trim().toLowerCase();

  if (proto === "openai-responses") {
    if (/\/responses$/i.test(raw)) return raw;
    if (/\/chat\/completions$/i.test(raw)) return raw.replace(/\/chat\/completions$/i, "/responses");
    if (/\/v\d+(?:alpha|beta)?$/i.test(raw) || /\/compatible-mode\/v\d+$/i.test(raw) || /\/api\/paas\/v\d+$/i.test(raw)) {
      return `${raw}/responses`;
    }
    return `${raw}/v1/responses`;
  }

  if (proto === "anthropic-messages") {
    if (/\/messages$/i.test(raw)) return raw;
    if (/\/v\d+$/i.test(raw)) return `${raw}/messages`;
    return `${raw}/v1/messages`;
  }

  if (proto === "gemini-native") {
    if (/:generateContent$/i.test(raw)) return raw;
    const cleanModel = String(model || "").trim().replace(/^models\//i, "") || "{model}";
    const encodedModel = cleanModel === "{model}" ? "{model}" : encodeURIComponent(cleanModel);
    if (/\/models$/i.test(raw)) return `${raw}/${encodedModel}:generateContent`;
    if (/\/v\d+(?:alpha|beta)?$/i.test(raw)) return `${raw}/models/${encodedModel}:generateContent`;
    return `${raw}/v1beta/models/${encodedModel}:generateContent`;
  }

  if (/\/chat\/completions$/i.test(raw)) return raw;
  if (/\/responses$/i.test(raw)) return raw.replace(/\/responses$/i, "/chat/completions");
  if (/\/v\d+(?:alpha|beta)?$/i.test(raw) || /\/compatible-mode\/v\d+$/i.test(raw) || /\/api\/paas\/v\d+$/i.test(raw)) {
    return `${raw}/chat/completions`;
  }
  return `${raw}/v1/chat/completions`;
}

function fallbackBuildAiModelsUrl(baseUrl, protocol = "openai-chat") {
  const raw = sanitizeFallbackBaseUrl(baseUrl);
  if (!raw) return "";
  const proto = String(protocol || "openai-chat").trim().toLowerCase();

  if (proto === "gemini-native") {
    const stripped = raw.replace(/\/models\/[^/]+:generateContent$/i, "").replace(/\/models$/i, "");
    if (/\/v\d+(?:alpha|beta)?$/i.test(stripped)) return `${stripped}/models`;
    return `${stripped}/v1beta/models`;
  }

  if (proto === "anthropic-messages") {
    const stripped = raw.replace(/\/messages$/i, "").replace(/\/models$/i, "");
    if (/\/v\d+$/i.test(stripped)) return `${stripped}/models`;
    return `${stripped}/v1/models`;
  }

  const stripped = raw
    .replace(/\/chat\/completions$/i, "")
    .replace(/\/responses$/i, "")
    .replace(/\/models$/i, "");
  if (/\/v\d+(?:alpha|beta)?$/i.test(stripped) || /\/compatible-mode\/v\d+$/i.test(stripped) || /\/api\/paas\/v\d+$/i.test(stripped)) {
    return `${stripped}/models`;
  }
  return `${stripped}/v1/models`;
}

function formatResolvedUrlHtml(url) {
  if (!url) return "";
  const escaped = esc(url);
  return escaped.replace(
    /(\/chat\/completions|\/responses|\/messages|:generateContent|\/models)$/i,
    `<mark class="ai-url-suffix">$1</mark>`
  );
}

function detectPromptPreset(promptText, defaultPrompt) {
  const norm = String(promptText || "").trim();
  if (!norm) return "rigorous";
  for (const p of PROMPT_PRESETS) {
    if (p.id === "custom") continue;
    if (p.prompt.trim() === norm) return p.id;
  }
  if (defaultPrompt && norm === String(defaultPrompt).trim()) return "rigorous";
  return "custom";
}

function buildErrorTroubleshooting(errMsg, protocol, isLoggedIn, isRemoteMode, isVisionTest = false) {
  const msg = String(errMsg || "");
  const tips = [];
  if (isVisionTest && /image|vision|multimodal|content|unsupported|识图|图片/i.test(msg)) {
    tips.push("该模型可能不支持多模态识图，建议点击「↻ 自动读取可用模型」并筛选带「识图 Vision」标签的模型（如 gpt-4o / claude-sonnet-4 / gemini-2.5-flash / qwen-vl-max）。");
  }
  if (/cors|failed to fetch|networkerror|跨域/i.test(msg)) {
    tips.push(
      isRemoteMode && !isLoggedIn
        ? "该中转站未开启浏览器 CORS 跨域，请点击右上角「登录」后自动经由学院无痕防跨域代理转发（不存 Key、不扣公费）。"
        : "网络无法直连上游地址或被 CORS 拦截，请确认地址拼写正确并勾选「优先经学院无痕防跨域代理转发」。"
    );
  }
  if (/401|403|unauthorized|invalid.*key|api.?key|鉴权/i.test(msg)) {
    tips.push("请核对 API Key 是否复制完整、未含多余空格，且对应服务商账户仍有余额。");
  }
  if (/404|not found|路径/i.test(msg)) {
    tips.push("请核对当前选中的协议卡片是否与服务商匹配，并确认 Base URL 无需重复拼接路径。");
  }
  if (/model|模型|does not exist/i.test(msg)) {
    tips.push("请先点击「↻ 自动读取可用模型」从上游拉取准确的模型 ID。");
  }
  if (!tips.length && protocol === "anthropic-messages") {
    tips.push("提示：Anthropic 协议使用 x-api-key 请求头；如是 OpenAI 兼容中转站请改选「OpenAI Chat Completions」。");
  }
  return tips.join(" ");
}

function readProfilesBundle(auth) {
  if (typeof auth?.getPersonalAiProfiles === "function") {
    const raw = auth.getPersonalAiProfiles();
    if (Array.isArray(raw)) {
      const activeCfg = typeof auth?.getPersonalAiConfig === "function" ? auth.getPersonalAiConfig() : null;
      return {
        activeId: activeCfg?.id || raw[0]?.id || "",
        profiles: raw,
      };
    }
    if (raw && typeof raw === "object" && Array.isArray(raw.profiles)) {
      return {
        activeId: raw.activeId || raw.profiles[0]?.id || "",
        profiles: raw.profiles,
      };
    }
  }
  const single = typeof auth?.getPersonalAiConfig === "function" ? auth.getPersonalAiConfig() : null;
  if (single && (single.baseUrl || single.endpoint || single.apiKey || single.model)) {
    const id = single.id || "default";
    return {
      activeId: id,
      profiles: [{ id, name: single.name || "默认配置", ...single }],
    };
  }
  return { activeId: "", profiles: [] };
}

function pickNextProfileName(existingProfiles) {
  const used = new Set((existingProfiles || []).map((p) => String(p.name || "").trim()));
  for (const cand of PROFILE_NAME_SUGGESTIONS) {
    if (!used.has(cand)) return cand;
  }
  return `配置 ${(existingProfiles?.length || 0) + 1}`;
}

export function initSettingsStudio({
  auth,
  onToast,
  onThemeModeChange,
  onFxChange,
  onNavigate,
  onRequestLogin,
} = {}) {
  const mount = document.getElementById("settingsMount");
  let prefs = loadUiPrefs();
  applyUiPrefsToDocument(prefs);

  const getProtocols = () =>
    Array.isArray(auth?.AI_PROTOCOLS) && auth.AI_PROTOCOLS.length ? auth.AI_PROTOCOLS : FALLBACK_AI_PROTOCOLS;

  const getPresets = () =>
    Array.isArray(auth?.AI_PROVIDER_PRESETS) && auth.AI_PROVIDER_PRESETS.length
      ? auth.AI_PROVIDER_PRESETS
      : FALLBACK_PROVIDER_PRESETS;

  const normalizeEndpoint = (baseUrl, protocol, model) =>
    typeof auth?.normalizeAiEndpoint === "function"
      ? auth.normalizeAiEndpoint(baseUrl, protocol, model)
      : fallbackNormalizeAiEndpoint(baseUrl, protocol, model);

  const buildModelsUrl = (baseUrl, protocol) =>
    typeof auth?.buildAiModelsUrl === "function"
      ? auth.buildAiModelsUrl(baseUrl, protocol)
      : fallbackBuildAiModelsUrl(baseUrl, protocol);

  let activeTab = "theme"; // "theme" | "ai"
  let aiScope = "personal"; // "personal" (primary BYOK studio) | "cloud" (admin optional)
  let cloudConfig = null;
  let cloudLoaded = false;
  let isFetchingCloud = false;
  let lastAdminIdentityKey = "";

  // Multi-profile editing state
  let editingProfileId = ""; // "" means unsaved new slot draft
  let isDraftingNewSlot = false;

  let formState = {
    name: "识图主力",
    protocol: "openai-chat",
    baseUrl: "",
    apiKey: "",
    model: "",
    systemPrompt: auth?.DEFAULT_SYSTEM_PROMPT || PROMPT_PRESETS[0].prompt,
    preferProxy: true,
    visionOk: false,
    lastTestedAt: 0,
    cloudEnabled: true,
    cloudQuota: 20,
    keyVisible: false,
  };

  let discoveredModels = [];
  let discoveredVia = "";
  let modelFilterText = "";
  let visionOnly = false;
  let isFetchingModels = false;
  let lastModelsFetchFailed = false;
  let isTestingAi = false;
  let testingKind = ""; // "text" | "vision"
  let isSavingAi = false;
  let lastTestResult = null; // { status: "pending"|"ok"|"err", meta, reply, reasoning, tip }
  let showPostSaveBar = false;

  function getAuthState() {
    return auth?.getState?.() || {
      isRemoteMode: false,
      remoteStatus: {},
      session: null,
      isAdmin: false,
      isStudent: false,
      policy: {},
    };
  }

  function loadProfileIntoForm(profile) {
    const defaultPrompt = auth?.DEFAULT_SYSTEM_PROMPT || PROMPT_PRESETS[0].prompt;
    if (!profile) {
      const bundle = readProfilesBundle(auth);
      editingProfileId = "";
      isDraftingNewSlot = true;
      formState = {
        ...formState,
        name: pickNextProfileName(bundle.profiles),
        protocol: "openai-chat",
        baseUrl: "",
        apiKey: "",
        model: "",
        systemPrompt: defaultPrompt,
        preferProxy: true,
        visionOk: false,
        lastTestedAt: 0,
        keyVisible: false,
      };
      return;
    }
    editingProfileId = profile.id || "";
    isDraftingNewSlot = false;
    formState = {
      ...formState,
      name: profile.name || "默认配置",
      protocol: profile.protocol || "openai-chat",
      baseUrl: profile.baseUrl || profile.endpoint || "",
      apiKey: profile.apiKey || "",
      model: profile.model || "",
      systemPrompt: profile.systemPrompt || defaultPrompt,
      preferProxy: profile.preferProxy !== false,
      visionOk: Boolean(profile.visionOk),
      lastTestedAt: Number(profile.lastTestedAt || 0),
      keyVisible: false,
    };
  }

  function loadActivePersonalIntoForm() {
    const bundle = readProfilesBundle(auth);
    const active =
      bundle.profiles.find((p) => p.id === bundle.activeId) ||
      bundle.profiles[0] ||
      null;
    if (active) {
      loadProfileIntoForm(active);
    } else {
      const defaultPrompt = auth?.DEFAULT_SYSTEM_PROMPT || PROMPT_PRESETS[0].prompt;
      editingProfileId = "";
      isDraftingNewSlot = false;
      formState = {
        ...formState,
        name: "识图主力",
        protocol: "openai-chat",
        baseUrl: "",
        apiKey: "",
        model: "",
        systemPrompt: defaultPrompt,
        preferProxy: true,
        visionOk: false,
        lastTestedAt: 0,
        keyVisible: false,
      };
    }
  }

  function loadCloudIntoForm(cfg) {
    const defaultPrompt = auth?.DEFAULT_SYSTEM_PROMPT || PROMPT_PRESETS[0].prompt;
    const c = cfg || cloudConfig || getAuthState().policy || {};
    formState = {
      ...formState,
      protocol: c.protocol || c.aiProtocol || "openai-chat",
      baseUrl: c.baseUrl || c.base_url || c.aiEndpoint || c.endpoint || "",
      apiKey: "",
      model: c.model || c.aiModel || "",
      systemPrompt: c.systemPrompt || c.system_prompt || defaultPrompt,
      cloudEnabled: Boolean(c.aiEnabled ?? c.enabled ?? true),
      cloudQuota: Number(c.defaultDailyQuota ?? c.default_daily_quota ?? 20),
      keyVisible: false,
    };
  }

  async function fetchCloudConfigIfAdmin(force = false) {
    const st = getAuthState();
    if (!st.isAdmin) {
      cloudConfig = null;
      cloudLoaded = false;
      isFetchingCloud = false;
      return null;
    }
    if (isFetchingCloud) return cloudConfig;
    if (cloudLoaded && !force) return cloudConfig;
    isFetchingCloud = true;
    try {
      const data =
        typeof auth?.fetchRemoteAiConfig === "function"
          ? await auth.fetchRemoteAiConfig()
          : typeof auth?.fetchAdminAiConfig === "function"
            ? await auth.fetchAdminAiConfig()
            : st.policy;
      cloudConfig = data || {};
      cloudLoaded = true;
      if (aiScope === "cloud") {
        loadCloudIntoForm(cloudConfig);
        renderAiSection();
      }
      return cloudConfig;
    } catch {
      return cloudConfig;
    } finally {
      isFetchingCloud = false;
    }
  }

  function matchActivePresetId() {
    const normBase = String(formState.baseUrl || "").trim().replace(/\/+$/, "").toLowerCase();
    const presets = getPresets();
    for (const p of presets) {
      const pBase = String(p.baseUrl || "").trim().replace(/\/+$/, "").toLowerCase();
      if (pBase && normBase === pBase && (!p.protocol || p.protocol === formState.protocol)) {
        return p.id || p.name;
      }
    }
    if (!normBase) return "";
    const customPreset = presets.find((p) => !String(p.baseUrl || "").trim());
    return customPreset ? customPreset.id || customPreset.name : "";
  }

  /* ---------- Render Shell ---------- */
  function renderFull() {
    if (!mount) return;
    mount.innerHTML = `
      <div class="settings-tabs" role="tablist" aria-label="设置分类切换">
        <button
          type="button"
          class="settings-tab-btn${activeTab === "theme" ? " is-active" : ""}"
          role="tab"
          aria-selected="${activeTab === "theme" ? "true" : "false"}"
          data-settings-tab="theme"
        >
          <svg class="icon-sm" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <circle cx="9.2" cy="9.5" r="1.3" fill="currentColor" stroke="none" />
            <circle cx="14.8" cy="9.5" r="1.3" fill="currentColor" stroke="none" />
            <circle cx="8.5" cy="14" r="1.3" fill="currentColor" stroke="none" />
            <path d="M14.5 14.2a2.2 2.2 0 0 1 2.2 2.2c0 1.2-1 2.1-2.2 2.1h-2.5" />
          </svg>
          <span>主题配色与排版</span>
        </button>
        <button
          type="button"
          class="settings-tab-btn${activeTab === "ai" ? " is-active" : ""}"
          role="tab"
          aria-selected="${activeTab === "ai" ? "true" : "false"}"
          data-settings-tab="ai"
        >
          <svg class="icon-sm" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9Z" />
            <path d="M18.5 16.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" />
          </svg>
          <span>AI 助教与模型</span>
        </button>
      </div>

      <div id="settingsThemePanel" class="settings-panel" data-settings-panel="theme"${activeTab !== "theme" ? " hidden" : ""}></div>
      <div id="settingsAiPanel" class="settings-panel" data-settings-panel="ai"${activeTab !== "ai" ? " hidden" : ""}></div>
    `;

    renderThemeSection();
    renderAiSection();
  }

  /* ---------- Tab 1: Theme, Typography & PDF Paper Filter ---------- */
  function renderThemeSection() {
    const host = mount?.querySelector("#settingsThemePanel");
    if (!host) return;
    const activePaletteMeta = getPaletteMeta(prefs.palette);
    const activePaperMeta = getPaperMeta(prefs.paper);

    const paletteCardsHtml = THEME_PALETTES.map((p) => {
      const isActive = prefs.palette === p.id;
      return `
        <button
          type="button"
          class="palette-card${isActive ? " is-active" : ""}"
          data-palette-pick="${esc(p.id)}"
          aria-pressed="${isActive ? "true" : "false"}"
          title="切换至 ${esc(p.name)}（${esc(p.en)}）"
        >
          <span class="palette-check" aria-hidden="true">✓</span>
          <div class="palette-preview" aria-hidden="true">
            <div class="palette-preview-sb" style="background:${p.preview.sb}">
              <span class="palette-dot" style="background:${p.preview.secondary}"></span>
              <span class="palette-dot" style="background:rgba(255,255,255,0.42)"></span>
            </div>
            <div class="palette-preview-stage" style="background:${p.preview.stage}">
              <span class="palette-dot" style="background:${p.preview.accent}"></span>
              <span class="palette-dot" style="background:${p.preview.secondary}"></span>
            </div>
          </div>
          <div class="palette-meta">
            <div class="palette-title-row">
              <strong class="palette-name">${esc(p.name)}</strong>
              ${p.isDefault ? `<span class="palette-default-badge">学院默认</span>` : ""}
            </div>
            <span class="palette-en">${esc(p.en)}</span>
            <p class="palette-desc">${esc(p.desc)}</p>
          </div>
        </button>`;
    }).join("");

    const segGroup = (key, currentVal, options) => `
      <div class="settings-seg-group" role="group" data-pref-group="${esc(key)}">
        ${options
          .map(
            (opt) => `
          <button
            type="button"
            class="settings-seg-btn${currentVal === opt.value ? " is-active" : ""}"
            data-pref-key="${esc(key)}"
            data-pref-val="${esc(opt.value)}"
            aria-pressed="${currentVal === opt.value ? "true" : "false"}"
          >${opt.swatch ? `<span class="paper-swatch-dot" style="display:inline-block;width:11px;height:11px;border-radius:50%;border:1px solid rgba(128,128,128,0.42);background:${opt.swatch};flex-shrink:0" aria-hidden="true"></span>` : ""}${esc(opt.label)}</button>`
          )
          .join("")}
      </div>`;

    host.innerHTML = `
      <div class="settings-card glass-surface">
        <div class="settings-card-head">
          <div>
            <h3>学院雅致主题配色</h3>
            <p class="muted-small">6 套浅色与暗色双模精调色系，全量通过 WCAG AA 对比度验证，点选即刻全局生效。</p>
          </div>
          <span class="chip chip-gold">当前：${esc(activePaletteMeta.name)}</span>
        </div>

        <div class="palette-grid">
          ${paletteCardsHtml}
        </div>
      </div>

      <div class="settings-card glass-surface">
        <div class="settings-card-head">
          <div>
            <h3>明暗模式、PDF 护眼纸与阅读排版</h3>
            <p class="muted-small">与顶栏快捷明暗键、流光开关实时双向同步，自动保存在当前浏览器。</p>
          </div>
          <button type="button" id="settingsResetUiBtn" class="btn-soft btn-sm">恢复默认外观</button>
        </div>

        <div class="settings-rows">
          <div class="settings-row">
            <div class="settings-row-info">
              <strong>明暗外观模式</strong>
              <span class="muted-small">浅色晨读、暗色护眼，或自动跟随系统昼夜切换</span>
            </div>
            ${segGroup("themeMode", prefs.themeMode, [
              { value: "light", label: "浅色" },
              { value: "dark", label: "暗色" },
              { value: "system", label: "跟随系统" },
            ])}
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <strong>PDF 护眼阅读纸</strong>
              <span class="muted-small">${esc(activePaperMeta.desc)}</span>
            </div>
            ${segGroup(
              "paper",
              prefs.paper,
              PDF_PAPER_MODES.map((m) => ({ value: m.id, label: m.label, swatch: m.swatch }))
            )}
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <strong>全局字体家族</strong>
              <span class="muted-small">切换现代无衬线、优雅书卷宋体或温润手札楷体</span>
            </div>
            ${segGroup("font", prefs.font, [
              { value: "sans", label: "现代黑体" },
              { value: "serif", label: "书卷宋体" },
              { value: "kai", label: "手札楷体" },
            ])}
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <strong>全局阅读字号</strong>
              <span class="muted-small">平滑调整页面与笔记阅读舒适度，不破坏导航栏布局</span>
            </div>
            ${segGroup("fontSize", prefs.fontSize, [
              { value: "sm", label: "紧凑" },
              { value: "md", label: "标准" },
              { value: "lg", label: "舒适大字" },
              { value: "xl", label: "护眼特大" },
            ])}
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <strong>正文阅读行距</strong>
              <span class="muted-small">适合速览提纲或长时间精读真题解析</span>
            </div>
            ${segGroup("lineHeight", prefs.lineHeight, [
              { value: "compact", label: "紧凑" },
              { value: "normal", label: "标准" },
              { value: "relaxed", label: "宽松" },
            ])}
          </div>

          <div class="settings-row">
            <div class="settings-row-info">
              <strong>动态极光与点击波纹特效</strong>
              <span class="muted-small">关闭后立即隐藏动态流光与粒子背景，进入零干扰静谧模式</span>
            </div>
            ${segGroup("fx", prefs.fx, [
              { value: "on", label: "开启流光" },
              { value: "off", label: "静谧关闭" },
            ])}
          </div>
        </div>

        <div class="typo-preview-card" aria-label="实时中文与数学排版预览">
          <div class="typo-preview-head">
            <span class="chip">实时排版预览</span>
            <span class="muted-small">线性代数 · 特征值与相似对角化 · PDF 纸色：${esc(activePaperMeta.label)}</span>
          </div>
          <h4>定理 4.2（实对称矩阵的正交对角化）</h4>
          <p>
            设 <em>A</em> 为 <em>n</em> 阶实对称矩阵，则必存在正交矩阵 <em>Q</em>，使得
            <code>QᵀAQ = Λ = diag(λ₁, λ₂, …, λₙ)</code>。其中特征值 <code>λᵢ</code> 均由特征方程
            <code>det(A − λE) = 0</code> 唯一确定，且对应不同特征值的特征向量彼此正交。
          </p>
          <p class="muted-small">
            考前提示：使用 <code>np.linalg.eigh(A)</code> 验算对称矩阵特征分解时，记得先将特征向量施密特正交化并单位化。
          </p>
        </div>
      </div>
    `;
  }

  /* ---------- Tab 2: Pure BYOK Multi-Profile AI Studio ---------- */
  function renderAiSection() {
    const host = mount?.querySelector("#settingsAiPanel");
    if (!host) return;

    const st = getAuthState();
    const protocols = getProtocols();
    const presets = getPresets();
    const activePresetId = matchActivePresetId();
    const isCloudScope = st.isAdmin && aiScope === "cloud";
    const bundle = readProfilesBundle(auth);
    const profiles = bundle.profiles || [];
    const activePromptPreset = detectPromptPreset(formState.systemPrompt, auth?.DEFAULT_SYSTEM_PROMPT);

    const canUseProxy = Boolean(st.isRemoteMode && st.session);
    const channelPillHtml = isCloudScope
      ? `<span class="ai-channel-pill is-proxy">☁ 全院云端 D1 加密托管 · 管理员模式</span>`
      : canUseProxy && formState.preferProxy
        ? `<span class="ai-channel-pill is-proxy">🔐 本机存 Key · 已开启云端无痕防跨域代理</span>`
        : `<span class="ai-channel-pill is-direct">🔑 本机存 Key · 浏览器直连模式</span>`;

    const adminScopeHtml = st.isAdmin
      ? `
        <div class="ai-scope-bar" role="tablist" aria-label="管理员 AI 配置作用域">
          <button
            type="button"
            class="ai-scope-btn${!isCloudScope ? " is-active" : ""}"
            role="tab"
            aria-selected="${!isCloudScope ? "true" : "false"}"
            data-ai-scope="personal"
          >🔑 个人多配置工坊（本机存 Key）</button>
          <button
            type="button"
            class="ai-scope-btn${isCloudScope ? " is-active" : ""}"
            role="tab"
            aria-selected="${isCloudScope ? "true" : "false"}"
            data-ai-scope="cloud"
          >☁ 管理员云端配置（D1 托管）</button>
        </div>`
      : "";

    const byokNoticeHtml = !isCloudScope
      ? `
        <div class="settings-card glass-surface ai-status-banner">
          <div class="settings-card-head">
            <div class="ai-status-copy">
              <div class="chips" style="margin-bottom:6px">
                ${channelPillHtml}
                ${profiles.length ? `<span class="chip">已保存 ${profiles.length} 个配置槽位</span>` : ""}
              </div>
              <p class="muted-small">
                ${
                  canUseProxy
                    ? "你的 API Key 仅存在当前浏览器本机；已登录账号自动开启 Cloudflare 无痕防跨域转发（仅内存透传，不落库、不记录日志、不扣任何公费），彻底告别中转站 CORS 报错。游客同样可直接直连使用！"
                    : "纯个人自备 Key（BYOK）：游客无需登录即可直连使用，Key 仅保存在你的本机浏览器。若所用中转站未开浏览器 CORS 跨域，登录学号即可自动启用无痕防跨域代理。"
                }
              </p>
            </div>
            ${!st.session && st.isRemoteMode ? `<button type="button" class="btn-soft btn-sm" id="settingsQuickLoginBtn">登录开启防跨域代理</button>` : ""}
          </div>
        </div>`
      : "";

    // Multi-Profile Slot Bar (Personal Studio)
    const profileBarHtml = !isCloudScope
      ? `
        <div class="ai-section-block">
          <div class="ai-block-label">00 · 多模型配置槽位（阅读器 AI 抽屉内可一键秒切）</div>
          <div class="ai-profile-bar" role="group" aria-label="个人 AI 配置槽位">
            ${profiles
              .map((p) => {
                const isSelected = !isDraftingNewSlot && editingProfileId === p.id;
                const isCurrentActive = bundle.activeId === p.id;
                return `
                  <button
                    type="button"
                    class="ai-profile-chip${isSelected ? " is-active" : ""}"
                    data-profile-select="${esc(p.id)}"
                    aria-pressed="${isSelected ? "true" : "false"}"
                    title="${esc(p.name || p.model || "配置")} · ${esc(p.model || "未填模型")}"
                  >
                    <span class="ai-profile-chip-name">${esc(p.name || "未命名配置")}</span>
                    ${p.model ? `<small class="ai-profile-chip-model mono">${esc(p.model)}</small>` : ""}
                    ${p.visionOk ? `<span class="ai-vision-tag" title="已通过识图实测">识图✓</span>` : ""}
                    ${isCurrentActive ? `<span class="ai-profile-active-dot" title="当前默认生效槽位" aria-hidden="true"></span>` : ""}
                  </button>`;
              })
              .join("")}
            ${
              isDraftingNewSlot
                ? `<span class="ai-profile-chip is-active is-draft">✦ 新建中：${esc(formState.name || "未命名")}</span>`
                : ""
            }
            <button
              type="button"
              id="settingsAddProfileBtn"
              class="ai-profile-add-btn"
              title="新建一个模型槽位（例如：识图主力 / 轻快文本 / 深度推理）"
            >+ 新建槽位</button>
          </div>

          <div class="ai-form-grid" style="align-items:end">
            <label class="ai-field">
              <span>槽位名称（如：识图主力 / 轻快文本 / 深度推理）</span>
              <input
                id="settingsProfileName"
                type="text"
                maxlength="24"
                value="${esc(formState.name)}"
                placeholder="例如：识图主力"
              />
            </label>
            <div class="ai-preset-bar" style="align-items:center">
              ${PROFILE_NAME_SUGGESTIONS.map(
                (label) =>
                  `<button type="button" class="ai-preset-chip" data-profile-name-fill="${esc(label)}">${esc(label)}</button>`
              ).join("")}
              ${
                editingProfileId && profiles.length > 0
                  ? `<button type="button" id="settingsDeleteProfileBtn" class="btn-danger-ghost btn-xs">删除此槽位</button>`
                  : ""
              }
            </div>
          </div>
        </div>`
      : "";

    const presetsHtml = presets
      .map((p) => {
        const pid = p.id || p.name;
        const label = p.name || p.label || pid;
        const isActive = activePresetId === pid;
        return `
          <button
            type="button"
            class="ai-preset-chip${isActive ? " is-active" : ""}"
            data-ai-preset="${esc(pid)}"
            aria-pressed="${isActive ? "true" : "false"}"
          >${esc(label)}</button>`;
      })
      .join("");

    const protocolsHtml = protocols
      .map((proto) => {
        const isActive = formState.protocol === proto.id;
        return `
          <button
            type="button"
            class="ai-protocol-card${isActive ? " is-active" : ""}"
            data-ai-protocol="${esc(proto.id)}"
            aria-pressed="${isActive ? "true" : "false"}"
          >
            <div class="ai-protocol-head">
              <strong>${esc(proto.name)}</strong>
              <code class="ai-protocol-path">${esc(proto.pathHint || "")}</code>
            </div>
            <p class="muted-small">${esc(proto.desc || "")}</p>
          </button>`;
      })
      .join("");

    const keyPlaceholder =
      isCloudScope && cloudConfig?.hasKey
        ? `已加密保存在云端（${cloudConfig.keyPreview || "已配置"}），留空则沿用已存 Key`
        : formState.protocol === "anthropic-messages"
          ? "sk-ant-..."
          : formState.protocol === "gemini-native"
            ? "AIza..."
            : "sk-...（支持官方 Key 或中转站令牌）";

    const resolvedChat = normalizeEndpoint(formState.baseUrl, formState.protocol, formState.model);
    const resolvedModels = buildModelsUrl(formState.baseUrl, formState.protocol);

    host.innerHTML = `
      ${adminScopeHtml}
      ${byokNoticeHtml}

      <div class="settings-card glass-surface">
        <div class="settings-card-head">
          <div>
            <h3>${isCloudScope ? "管理员云端 AI 配置（D1 AES-256 托管）" : "个人多模型 AI 配置工坊"}</h3>
            <p class="muted-small">
              ${
                isCloudScope
                  ? "支持 4 大协议、自动读取上游模型与文本/识图双测通；也可前往「上传与审核 → 管理员审核台 → AI 配置」统一管理。"
                  : "可为不同任务建立多个槽位（识图主力 / 轻快文本 / 深度推理），支持 4 大协议自动规范化地址与实测输出。"
              }
            </p>
          </div>
          ${isCloudScope ? channelPillHtml : ""}
        </div>

        ${profileBarHtml}

        <div class="ai-section-block">
          <div class="ai-block-label">01 · 常用服务商一键预设</div>
          <div class="ai-preset-bar" role="group" aria-label="常用 AI 服务商预设">
            ${presetsHtml}
          </div>
        </div>

        <div class="ai-section-block">
          <div class="ai-block-label">02 · 接口协议（自动补齐标准路径，告别 /v1 404）</div>
          <div class="ai-protocol-grid" role="group" aria-label="AI 接口协议选择">
            ${protocolsHtml}
          </div>
        </div>

        <div class="ai-section-block">
          <div class="ai-block-label">03 · 填写接口地址、密钥与模型</div>
          <div class="ai-form-grid">
            <label class="ai-field ai-field--full">
              <span>API Base URL（只填根域名或 <code>/v1</code> 即可，也兼容完整地址）</span>
              <input
                id="settingsAiBaseUrl"
                type="url"
                value="${esc(formState.baseUrl)}"
                placeholder="例如：https://api.openai.com/v1 或 https://your-relay.com/v1"
                autocomplete="off"
                spellcheck="false"
              />
              <div id="settingsResolvedUrl" class="ai-resolved-url"${resolvedChat ? "" : " hidden"}>
                ${renderResolvedUrlMarkup(resolvedChat, resolvedModels)}
              </div>
            </label>

            <label class="ai-field">
              <span>API Key${isCloudScope && cloudConfig?.hasKey ? "（留空保持云端已存 Key 不变）" : ""}</span>
              <div class="ai-input-wrap">
                <input
                  id="settingsAiKey"
                  type="${formState.keyVisible ? "text" : "password"}"
                  value="${esc(formState.apiKey)}"
                  placeholder="${esc(keyPlaceholder)}"
                  autocomplete="new-password"
                  spellcheck="false"
                />
                <button
                  type="button"
                  id="settingsAiKeyEye"
                  class="ai-eye-btn"
                  aria-label="显示或隐藏 API Key"
                  aria-pressed="${formState.keyVisible ? "true" : "false"}"
                >
                  ${
                    formState.keyVisible
                      ? `<svg class="icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2.6 2.6 0 0 0 3.7 3.7M6.5 6.8C4.1 8.4 2.5 12 2.5 12s3.5 6 9.5 6c2 0 3.8-.6 5.2-1.5M9.9 6.2A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6s-1 1.7-2.6 3.3" /></svg>`
                      : `<svg class="icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.6" /></svg>`
                  }
                </button>
              </div>
            </label>

            <label class="ai-field">
              <span>模型 ID（支持自动拉取点选，也可手动输入/微调）</span>
              <input
                id="settingsAiModel"
                type="text"
                value="${esc(formState.model)}"
                placeholder="例如：gpt-4o-mini / claude-sonnet-4-20250514 / gemini-2.5-flash"
                autocomplete="off"
                spellcheck="false"
              />
            </label>
          </div>

          <div class="ai-model-toolbar">
            <button
              type="button"
              id="settingsFetchModelsBtn"
              class="btn-soft btn-sm"
              ${isFetchingModels ? "disabled" : ""}
            >${isFetchingModels ? "↻ 正在读取上游模型…" : "↻ 自动读取可用模型"}</button>
            <span id="settingsModelCount" class="ai-model-count muted-small">
              ${renderModelCountText()}
            </span>
          </div>

          <div id="settingsModelPicker" class="ai-model-picker"${discoveredModels.length ? "" : " hidden"}>
            <div class="ai-model-picker-head">
              <input
                id="settingsModelFilter"
                type="search"
                value="${esc(modelFilterText)}"
                placeholder="实时筛选模型 ID（如 gpt / claude / gemini / qwen）…"
                autocomplete="off"
              />
              <button
                type="button"
                id="settingsVisionOnlyBtn"
                class="settings-seg-btn${visionOnly ? " is-active" : ""}"
                aria-pressed="${visionOnly ? "true" : "false"}"
              >仅看识图 Vision</button>
            </div>
            <div id="settingsModelList" class="ai-model-list" role="listbox" aria-label="上游可用模型列表">
              ${renderModelListItems()}
            </div>
          </div>
        </div>

        <div class="ai-section-block">
          <div class="ai-block-label">04 · 助教讲解风格与系统提示词</div>
          <div class="settings-seg-group ai-prompt-presets" role="group" aria-label="系统提示词风格预设">
            ${PROMPT_PRESETS.map(
              (p) => `
              <button
                type="button"
                class="settings-seg-btn${activePromptPreset === p.id ? " is-active" : ""}"
                data-prompt-preset="${esc(p.id)}"
                aria-pressed="${activePromptPreset === p.id ? "true" : "false"}"
              >${esc(p.label)}</button>`
            ).join("")}
          </div>
          <label class="ai-field ai-field--full" style="margin-top:10px">
            <textarea id="settingsAiPrompt" rows="4" placeholder="定义 AI 助教讲解试卷的风格与要求…">${esc(formState.systemPrompt)}</textarea>
          </label>
        </div>

        ${
          isCloudScope
            ? `
          <div class="ai-section-block ai-cloud-opts">
            <label class="toggle-chip">
              <input type="checkbox" id="settingsCloudEnabled"${formState.cloudEnabled ? " checked" : ""} />
              <span>开启管理员云端 AI 配置</span>
            </label>
            <label class="ai-field ai-quota-inline">
              <span>默认每人每日额度</span>
              <input id="settingsCloudQuota" type="number" min="0" max="500" value="${esc(formState.cloudQuota)}" />
            </label>
          </div>`
            : st.isRemoteMode
              ? `
          <div class="ai-section-block">
            <label class="toggle-chip">
              <input type="checkbox" id="settingsPreferProxy"${formState.preferProxy ? " checked" : ""} />
              <span>已登录时优先经学院无痕防跨域代理转发（解决中转站 CORS 报错 · 个人 Key 绝不落库或记日志）</span>
            </label>
          </div>`
              : ""
        }

        <div class="ai-actions-row">
          <button type="button" id="settingsTestAiBtn" class="btn-soft" ${isTestingAi ? "disabled" : ""}>
            ${isTestingAi && testingKind === "text" ? "⚡ 正在测试文本…" : "⚡ 测试文本输出"}
          </button>
          <button type="button" id="settingsTestVisionBtn" class="btn-soft" ${isTestingAi ? "disabled" : ""}>
            ${isTestingAi && testingKind === "vision" ? "🖼 正在测试识图…" : "🖼 测试识图能力"}
          </button>
          <button type="button" id="settingsSaveAiBtn" class="btn-primary" ${isSavingAi ? "disabled" : ""}>
            ${isSavingAi ? "正在保存…" : isCloudScope ? "✓ 保存云端配置" : "✓ 保存并全局生效"}
          </button>
          <button type="button" id="settingsResetAiBtn" class="btn-soft">
            ${isCloudScope ? "重新载入云端配置" : "清空全部个人配置"}
          </button>
        </div>

        <div
          id="settingsAiTestBox"
          class="ai-test-box${lastTestResult ? ` is-${lastTestResult.status}` : ""}"
          ${lastTestResult ? "" : " hidden"}
          role="status"
          aria-live="polite"
        >
          ${renderTestBoxMarkup()}
        </div>

        <div id="settingsSaveNextBar" class="ai-save-next-bar"${showPostSaveBar ? "" : " hidden"}>
          <span>配置已生效！现在可以直接在阅读器中框选试卷向 AI 提问并多轮追问：</span>
          <div class="ai-save-next-actions">
            <button type="button" class="btn-primary btn-xs" data-settings-jump="exams">去真题与解析体验</button>
            <button type="button" class="btn-soft btn-xs" data-settings-jump="reader">打开文档阅读器</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderResolvedUrlMarkup(chatUrl, modelsUrl) {
    if (!chatUrl) return "";
    return `
      <div class="ai-resolved-line">
        <span class="ai-resolved-tag">实际对话地址</span>
        <code>${formatResolvedUrlHtml(chatUrl)}</code>
      </div>
      ${
        modelsUrl
          ? `<div class="ai-resolved-line ai-resolved-line--sub">
              <span class="ai-resolved-tag">模型列表地址</span>
              <code>${formatResolvedUrlHtml(modelsUrl)}</code>
            </div>`
          : ""
      }
    `;
  }

  function renderModelCountText() {
    if (isFetchingModels) return "正在连接上游接口拉取模型列表…";
    if (discoveredModels.length) {
      const visionCnt = discoveredModels.filter((m) => m.vision).length;
      const viaLabel = discoveredVia === "proxy" ? " · 经无痕防跨域代理" : discoveredVia === "direct" ? " · 浏览器直连" : "";
      return `已读取 ${discoveredModels.length} 个模型（其中 ${visionCnt} 个支持识图）${viaLabel}`;
    }
    if (lastModelsFetchFailed) {
      return "读取失败（请看下方提示或手动填写模型 ID）";
    }
    return "填好地址与 Key 后点击左侧按钮自动拉取；也支持直接手输模型 ID";
  }

  function renderModelListItems() {
    const q = modelFilterText.trim().toLowerCase();
    const filtered = discoveredModels.filter((m) => {
      if (visionOnly && !m.vision) return false;
      if (!q) return true;
      return `${m.id} ${m.label || ""} ${m.ownedBy || ""}`.toLowerCase().includes(q);
    });
    if (!filtered.length) {
      return `<div class="ai-model-empty muted-small">没有匹配的模型，试试清空搜索词或取消「仅看识图」。</div>`;
    }
    return filtered
      .slice(0, 200)
      .map((m) => {
        const selected = formState.model.trim() === m.id;
        return `
          <button
            type="button"
            class="ai-model-item${selected ? " is-selected" : ""}"
            role="option"
            aria-selected="${selected ? "true" : "false"}"
            data-model-id="${esc(m.id)}"
          >
            <span class="ai-model-main">
              <strong class="mono">${esc(m.id)}</strong>
              ${m.ownedBy ? `<small class="muted-small">${esc(m.ownedBy)}</small>` : ""}
            </span>
            ${m.vision ? `<span class="ai-vision-tag">识图 Vision</span>` : ""}
          </button>`;
      })
      .join("");
  }

  function renderTestBoxMarkup() {
    if (!lastTestResult) return "";
    const metaHtml = lastTestResult.meta ? `<div class="ai-test-meta">${esc(lastTestResult.meta)}</div>` : "";
    const thinkHtml = lastTestResult.reasoning
      ? `<details class="anno-ai-think"><summary>🧠 查看模型推理思考过程</summary><div class="anno-ai-think-body">${esc(lastTestResult.reasoning)}</div></details>`
      : "";
    const replyHtml = `<div class="ai-test-reply">${esc(lastTestResult.reply || "")}</div>`;
    const tipHtml = lastTestResult.tip ? `<p class="ai-test-tip muted-small">${esc(lastTestResult.tip)}</p>` : "";
    return `${metaHtml}${thinkHtml}${replyHtml}${tipHtml}`;
  }

  function updateResolvedUrlLive() {
    const box = mount?.querySelector("#settingsResolvedUrl");
    if (!box) return;
    const chatUrl = normalizeEndpoint(formState.baseUrl, formState.protocol, formState.model);
    const modelsUrl = buildModelsUrl(formState.baseUrl, formState.protocol);
    if (!chatUrl) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.innerHTML = renderResolvedUrlMarkup(chatUrl, modelsUrl);
  }

  function updatePresetHighlightLive() {
    const activeId = matchActivePresetId();
    mount?.querySelectorAll(".ai-preset-chip[data-ai-preset]").forEach((btn) => {
      const active = btn.dataset.aiPreset === activeId;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function updateModelPickerDom() {
    const listEl = mount?.querySelector("#settingsModelList");
    if (listEl) listEl.innerHTML = renderModelListItems();
    const countEl = mount?.querySelector("#settingsModelCount");
    if (countEl) countEl.textContent = renderModelCountText();
    const pickerEl = mount?.querySelector("#settingsModelPicker");
    if (pickerEl) pickerEl.hidden = discoveredModels.length === 0;
  }

  function canReuseSavedCloudKey(baseUrl) {
    if (!cloudConfig?.hasKey) return false;
    const savedBase = String(cloudConfig?.baseUrl || "").trim();
    if (!baseUrl) return true;
    if (!savedBase) return false;
    try {
      const a = new URL(sanitizeFallbackBaseUrl(baseUrl));
      const b = new URL(sanitizeFallbackBaseUrl(savedBase));
      return a.origin === b.origin;
    } catch {
      return false;
    }
  }

  /* ---------- Actions: Discover Models / Test Text & Vision / Save / Delete / Reset ---------- */
  async function handleDiscoverModels() {
    if (isFetchingModels) return;
    const st = getAuthState();
    const isCloudScope = st.isAdmin && aiScope === "cloud";
    const baseUrl = formState.baseUrl.trim();
    const apiKey = formState.apiKey.trim();
    const useSavedKey = Boolean(isCloudScope && !apiKey && canReuseSavedCloudKey(baseUrl));

    if (!baseUrl && !useSavedKey) {
      onToast?.("请先填写 API Base URL（或点选上方服务商预设）");
      mount?.querySelector("#settingsAiBaseUrl")?.focus();
      return;
    }
    if (!apiKey && !useSavedKey) {
      onToast?.(
        isCloudScope && cloudConfig?.hasKey && baseUrl
          ? "已更改 API 接口地址，出于安全保护请重新填写新接口对应的 API Key"
          : "请先填写 API Key 再读取可用模型"
      );
      mount?.querySelector("#settingsAiKey")?.focus();
      return;
    }
    if (typeof auth?.discoverAiModels !== "function") {
      onToast?.("当前客户端尚未加载模型读取引擎");
      return;
    }

    isFetchingModels = true;
    lastModelsFetchFailed = false;
    const btn = mount?.querySelector("#settingsFetchModelsBtn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "↻ 正在读取上游模型…";
    }
    const countEl = mount?.querySelector("#settingsModelCount");
    if (countEl) countEl.textContent = "正在连接上游接口拉取模型列表…";

    try {
      const res = await auth.discoverAiModels({
        protocol: formState.protocol,
        baseUrl,
        apiKey,
        useSavedKey,
      });
      if (!res?.ok) {
        throw new Error(res?.error?.message || res?.error || "上游未返回有效模型列表");
      }
      discoveredModels = Array.isArray(res.models) ? res.models : [];
      discoveredVia = res.via || "";
      modelFilterText = "";
      visionOnly = false;
      isFetchingModels = false;
      lastModelsFetchFailed = false;
      if (!discoveredModels.length) {
        onToast?.("接口已连通，但未返回可用模型列表，你可以直接在输入框手填模型 ID");
      } else {
        onToast?.(`已读取 ${discoveredModels.length} 个可用模型，点击即可一键选用`);
      }
      renderAiSection();
    } catch (err) {
      isFetchingModels = false;
      lastModelsFetchFailed = true;
      const tip = buildErrorTroubleshooting(err?.message, formState.protocol, Boolean(st.session), st.isRemoteMode, false);
      lastTestResult = {
        status: "err",
        meta: `模型读取失败 · ${formState.protocol}`,
        reply: err?.message || "无法读取模型列表",
        reasoning: "",
        tip,
      };
      onToast?.(`读取模型失败：${err?.message || "请检查地址与密钥"}`);
      renderAiSection();
    } finally {
      isFetchingModels = false;
      const b = mount?.querySelector("#settingsFetchModelsBtn");
      if (b) {
        b.disabled = false;
        b.textContent = "↻ 自动读取可用模型";
      }
      const c = mount?.querySelector("#settingsModelCount");
      if (c) {
        c.textContent = renderModelCountText();
      }
    }
  }

  async function handleTestAiConnection({ testVision = false } = {}) {
    if (isTestingAi) return;
    const st = getAuthState();
    const isCloudScope = st.isAdmin && aiScope === "cloud";
    const baseUrl = formState.baseUrl.trim();
    const apiKey = formState.apiKey.trim();
    const model = formState.model.trim();
    const useSavedKey = Boolean(isCloudScope && !apiKey && canReuseSavedCloudKey(baseUrl));

    if (!baseUrl && !useSavedKey) {
      onToast?.("请先填写 API Base URL");
      mount?.querySelector("#settingsAiBaseUrl")?.focus();
      return;
    }
    if (!apiKey && !useSavedKey) {
      onToast?.(
        isCloudScope && cloudConfig?.hasKey && baseUrl
          ? "已更改 API 接口地址，出于安全保护请重新填写新接口对应的 API Key"
          : "请先填写 API Key"
      );
      mount?.querySelector("#settingsAiKey")?.focus();
      return;
    }
    if (!model) {
      onToast?.("请先选择或填写模型 ID（可点上方「自动读取可用模型」）");
      mount?.querySelector("#settingsAiModel")?.focus();
      return;
    }
    if (typeof auth?.testAiConnection !== "function") {
      onToast?.("当前客户端尚未加载实时连通测试模块");
      return;
    }

    isTestingAi = true;
    testingKind = testVision ? "vision" : "text";
    lastTestResult = {
      status: "pending",
      meta: testVision
        ? `正在向 ${model} 发送测试图片验证多模态识图能力…`
        : `正在向 ${model} 发送实测文本对话…`,
      reply: "等待模型返回真实输出，通常需要 1~8 秒…",
      reasoning: "",
      tip: "",
    };
    renderAiSection();

    try {
      const res = await auth.testAiConnection({
        protocol: formState.protocol,
        baseUrl,
        apiKey,
        model,
        useSavedKey,
        testVision,
      });
      if (res?.ok) {
        const viaTxt = res.via === "proxy" ? "无痕防跨域代理" : res.via === "direct" ? "浏览器直连" : "已连通";
        const msTxt = Number.isFinite(Number(res.latencyMs)) ? `${Math.round(Number(res.latencyMs))} ms` : "—";
        const now = Date.now();
        formState.lastTestedAt = now;
        if (testVision) {
          formState.visionOk = true;
          // Auto-persist visionOk badge if editing an existing saved slot with same model
          if (!isCloudScope && editingProfileId && typeof auth?.savePersonalAiProfile === "function") {
            const bundle = readProfilesBundle(auth);
            const existing = bundle.profiles.find((p) => p.id === editingProfileId);
            if (existing && existing.model === model && existing.baseUrl === baseUrl) {
              auth.savePersonalAiProfile({ ...existing, visionOk: true, lastTestedAt: now });
            }
          }
        }
        lastTestResult = {
          status: "ok",
          meta: `✓ ${testVision ? "多模态识图验证通过" : "文本对话连接成功"} · 耗时 ${msTxt} · ${viaTxt} · ${res.resolvedUrl || normalizeEndpoint(baseUrl, formState.protocol, model)}`,
          reply: `模型实际回复：${res.reply || "（已返回空文本）"}`,
          reasoning: res.reasoning || "",
          tip: testVision
            ? "该模型支持直接识别试卷框选截图！点击「✓ 保存并全局生效」即可使用。"
            : "实测文本输出正常！如需框选试卷截图提问，可再点「🖼 测试识图能力」验证多模态支持。",
        };
        onToast?.(testVision ? `识图能力验证通过（${msTxt}）` : `文本实测成功（${msTxt}）`);
      } else {
        const errMsg =
          (typeof res?.error === "object" ? res.error?.message : res?.error) ||
          "模型返回异常，请检查参数";
        if (testVision) formState.visionOk = false;
        const tip = buildErrorTroubleshooting(errMsg, formState.protocol, Boolean(st.session), st.isRemoteMode, testVision);
        lastTestResult = {
          status: "err",
          meta: `✕ ${testVision ? "识图测试失败" : "连接失败"} · ${res?.resolvedUrl || normalizeEndpoint(baseUrl, formState.protocol, model)}`,
          reply: errMsg,
          reasoning: "",
          tip,
        };
        onToast?.(`${testVision ? "识图测试失败" : "实测失败"}：${errMsg.slice(0, 60)}`);
      }
    } catch (err) {
      const errMsg = err?.message || "连接测试异常";
      if (testVision) formState.visionOk = false;
      const tip = buildErrorTroubleshooting(errMsg, formState.protocol, Boolean(st.session), st.isRemoteMode, testVision);
      lastTestResult = {
        status: "err",
        meta: `✕ 请求异常 · ${normalizeEndpoint(baseUrl, formState.protocol, model)}`,
        reply: errMsg,
        reasoning: "",
        tip,
      };
      onToast?.(`${testVision ? "识图测试失败" : "实测失败"}：${errMsg.slice(0, 60)}`);
    } finally {
      isTestingAi = false;
      testingKind = "";
      renderAiSection();
    }
  }

  async function handleSaveAiConfig() {
    if (isSavingAi) return;
    const st = getAuthState();
    const isCloudScope = st.isAdmin && aiScope === "cloud";
    const baseUrl = formState.baseUrl.trim();
    const apiKey = formState.apiKey.trim();
    const model = formState.model.trim();
    const systemPrompt = formState.systemPrompt.trim() || auth?.DEFAULT_SYSTEM_PROMPT || PROMPT_PRESETS[0].prompt;

    if (isCloudScope) {
      const hasExistingKey = Boolean(cloudConfig?.hasKey);
      if (formState.cloudEnabled && (!baseUrl || !model || (!apiKey && !hasExistingKey))) {
        onToast?.("开启云端 AI 配置需要完整填写 Base URL、模型 ID 与 API Key");
        return;
      }
      isSavingAi = true;
      renderAiSection();
      try {
        const rawQ = String(formState.cloudQuota ?? "").trim();
        const parsedQ = rawQ === "" ? 20 : Number(rawQ);
        const safeQuota = Number.isFinite(parsedQ) ? Math.max(0, Math.round(parsedQ)) : 20;
        const payload = {
          enabled: formState.cloudEnabled ? 1 : 0,
          aiEnabled: Boolean(formState.cloudEnabled),
          requireLoginForAi: true,
          require_login: 1,
          protocol: formState.protocol,
          aiProtocol: formState.protocol,
          baseUrl,
          base_url: baseUrl,
          aiEndpoint: baseUrl,
          model,
          aiModel: model,
          systemPrompt,
          system_prompt: systemPrompt,
          defaultDailyQuota: safeQuota,
          default_daily_quota: safeQuota,
        };
        if (apiKey) {
          payload.apiKey = apiKey;
          payload.api_key = apiKey;
          payload.aiApiKey = apiKey;
        }
        const updated =
          typeof auth?.updateRemoteAiConfig === "function"
            ? await auth.updateRemoteAiConfig(payload)
            : typeof auth?.saveAdminAiConfig === "function"
              ? await auth.saveAdminAiConfig(payload)
              : null;
        if (updated) cloudConfig = updated;
        cloudLoaded = true;
        formState.apiKey = "";
        showPostSaveBar = true;
        onToast?.("已加密保存管理员云端 AI 配置！");
      } catch (err) {
        onToast?.(`保存云端配置失败：${err?.message || "请重试"}`);
      } finally {
        isSavingAi = false;
        renderAiSection();
      }
      return;
    }

    // Personal Multi-Profile AI Save
    if (!baseUrl || !model || !apiKey) {
      onToast?.("请完整填写 Base URL、API Key 与模型 ID 后再保存");
      if (!baseUrl) mount?.querySelector("#settingsAiBaseUrl")?.focus();
      else if (!apiKey) mount?.querySelector("#settingsAiKey")?.focus();
      else mount?.querySelector("#settingsAiModel")?.focus();
      return;
    }

    isSavingAi = true;
    renderAiSection();
    try {
      const slotName = formState.name.trim() || model.slice(0, 20) || "默认配置";
      const profilePayload = {
        id: editingProfileId || undefined,
        name: slotName,
        enabled: true,
        protocol: formState.protocol,
        baseUrl,
        apiKey,
        model,
        systemPrompt,
        preferProxy: Boolean(formState.preferProxy),
        visionOk: Boolean(formState.visionOk),
        lastTestedAt: Number(formState.lastTestedAt || 0),
      };

      if (typeof auth?.savePersonalAiProfile === "function") {
        const saved = auth.savePersonalAiProfile(profilePayload);
        const savedId = saved?.id || saved?.activeId || editingProfileId;
        if (savedId) {
          editingProfileId = savedId;
          auth?.setActivePersonalAiProfile?.(savedId);
        }
        isDraftingNewSlot = false;
      } else if (typeof auth?.savePersonalAiConfig === "function") {
        auth.savePersonalAiConfig(profilePayload);
        isDraftingNewSlot = false;
      }
      showPostSaveBar = true;
      onToast?.(`已保存并激活槽位「${slotName}」（${model}）！`);
    } catch (err) {
      onToast?.(`保存失败：${err?.message || "存储写入受限"}`);
    } finally {
      isSavingAi = false;
      renderAiSection();
    }
  }

  function handleDeleteCurrentProfile() {
    if (!editingProfileId) {
      isDraftingNewSlot = false;
      loadActivePersonalIntoForm();
      renderAiSection();
      return;
    }
    const deletedName = formState.name || "该槽位";
    if (typeof auth?.deletePersonalAiProfile === "function") {
      auth.deletePersonalAiProfile(editingProfileId);
    } else {
      auth?.clearPersonalAiConfig?.();
    }
    discoveredModels = [];
    lastModelsFetchFailed = false;
    lastTestResult = null;
    showPostSaveBar = false;
    loadActivePersonalIntoForm();
    renderAiSection();
    onToast?.(`已删除配置槽位「${deletedName}」`);
  }

  async function handleResetAiConfig() {
    const st = getAuthState();
    const isCloudScope = st.isAdmin && aiScope === "cloud";
    if (isCloudScope) {
      discoveredModels = [];
      lastModelsFetchFailed = false;
      lastTestResult = null;
      showPostSaveBar = false;
      await fetchCloudConfigIfAdmin(true);
      loadCloudIntoForm(cloudConfig);
      renderAiSection();
      onToast?.("已重新载入云端当前配置");
      return;
    }
    auth?.clearPersonalAiConfig?.();
    discoveredModels = [];
    lastModelsFetchFailed = false;
    lastTestResult = null;
    showPostSaveBar = false;
    loadActivePersonalIntoForm();
    renderAiSection();
    onToast?.("已清空本机全部个人 AI 配置");
  }

  /* ---------- Event Delegation on #settingsMount ---------- */
  function bindMountEvents() {
    if (!mount) return;

    mount.addEventListener("click", (e) => {
      // 1. Top Tabs
      const tabBtn = e.target.closest("[data-settings-tab]");
      if (tabBtn) {
        openTab(tabBtn.dataset.settingsTab, { updateHash: true });
        return;
      }

      // 2. Palette Cards
      const palCard = e.target.closest("[data-palette-pick]");
      if (palCard) {
        const nextPalette = palCard.dataset.palettePick;
        if (!VALID_PALETTES.has(nextPalette)) return;
        prefs = { ...prefs, palette: nextPalette };
        persistUiPrefs(prefs);
        const { resolvedTheme } = applyUiPrefsToDocument(prefs);
        onThemeModeChange?.(resolvedTheme, prefs.themeMode);
        renderThemeSection();
        const meta = getPaletteMeta(nextPalette);
        onToast?.(`已切换主题：${meta.name}`);
        return;
      }

      // 3. Appearance Segmented Controls (themeMode / paper / font / fontSize / lineHeight / fx)
      const prefBtn = e.target.closest("[data-pref-key]");
      if (prefBtn) {
        const key = prefBtn.dataset.prefKey;
        const val = prefBtn.dataset.prefVal;
        if (!key || !val || prefs[key] === val) return;
        prefs = { ...prefs, [key]: val };
        persistUiPrefs(prefs);
        const { resolvedTheme } = applyUiPrefsToDocument(prefs);
        if (key === "themeMode") {
          onThemeModeChange?.(resolvedTheme, prefs.themeMode);
          const labels = { light: "浅色模式", dark: "暗色模式", system: "跟随系统明暗" };
          onToast?.(`已切换至${labels[val] || val}`);
        } else if (key === "paper") {
          const pMeta = getPaperMeta(val);
          onToast?.(`已切换 PDF 阅读纸：${pMeta.label}`);
        } else if (key === "fx") {
          onFxChange?.(val);
          onToast?.(val === "on" ? "已开启背景极光与点击波纹特效" : "已关闭动效，进入静谧阅读模式");
        } else if (key === "font") {
          const labels = { sans: "现代黑体", serif: "书卷宋体", kai: "手札楷体" };
          onToast?.(`已切换字体：${labels[val] || val}`);
        } else if (key === "fontSize") {
          const labels = { sm: "紧凑字号", md: "标准字号", lg: "舒适大字", xl: "护眼特大" };
          onToast?.(`已切换为${labels[val] || val}`);
        } else if (key === "lineHeight") {
          const labels = { compact: "紧凑行距", normal: "标准行距", relaxed: "宽松行距" };
          onToast?.(`已切换为${labels[val] || val}`);
        }
        renderThemeSection();
        return;
      }

      // 4. Reset Appearance
      if (e.target.closest("#settingsResetUiBtn")) {
        const prevFx = prefs.fx;
        prefs = { ...DEFAULT_UI_PREFS, fx: getDefaultFx() };
        persistUiPrefs(prefs);
        const { resolvedTheme } = applyUiPrefsToDocument(prefs);
        onThemeModeChange?.(resolvedTheme, prefs.themeMode);
        if (prevFx !== prefs.fx) onFxChange?.(prefs.fx);
        renderThemeSection();
        onToast?.("已恢复学院默认外观（星岚御紫 · 原纸纯白）");
        return;
      }

      // 5. AI Scope Switcher (Admin)
      const scopeBtn = e.target.closest("[data-ai-scope]");
      if (scopeBtn) {
        const nextScope = scopeBtn.dataset.aiScope === "cloud" ? "cloud" : "personal";
        if (nextScope === aiScope) return;
        aiScope = nextScope;
        discoveredModels = [];
        lastModelsFetchFailed = false;
        lastTestResult = null;
        showPostSaveBar = false;
        if (aiScope === "cloud") {
          loadCloudIntoForm(cloudConfig);
          renderAiSection();
          fetchCloudConfigIfAdmin(true);
        } else {
          loadActivePersonalIntoForm();
          renderAiSection();
        }
        return;
      }

      // 6. Quick Login Button in BYOK Banner
      if (e.target.closest("#settingsQuickLoginBtn")) {
        onRequestLogin?.("student");
        return;
      }

      // 7. Multi-Profile Slot Select / Add / Quick-Name / Delete
      const slotBtn = e.target.closest("[data-profile-select]");
      if (slotBtn) {
        const id = slotBtn.dataset.profileSelect;
        const bundle = readProfilesBundle(auth);
        const target = bundle.profiles.find((p) => p.id === id);
        if (!target) return;
        auth?.setActivePersonalAiProfile?.(id);
        discoveredModels = [];
        lastModelsFetchFailed = false;
        lastTestResult = null;
        showPostSaveBar = false;
        loadProfileIntoForm(target);
        renderAiSection();
        onToast?.(`已切换当前生效槽位：${target.name || target.model}`);
        return;
      }

      if (e.target.closest("#settingsAddProfileBtn")) {
        discoveredModels = [];
        lastModelsFetchFailed = false;
        lastTestResult = null;
        showPostSaveBar = false;
        loadProfileIntoForm(null);
        renderAiSection();
        mount.querySelector("#settingsProfileName")?.focus();
        return;
      }

      const fillNameBtn = e.target.closest("[data-profile-name-fill]");
      if (fillNameBtn) {
        const nextName = fillNameBtn.dataset.profileNameFill || "";
        formState.name = nextName;
        const inp = mount.querySelector("#settingsProfileName");
        if (inp) inp.value = nextName;
        return;
      }

      if (e.target.closest("#settingsDeleteProfileBtn")) {
        handleDeleteCurrentProfile();
        return;
      }

      // 8. Provider Preset Chips
      const presetBtn = e.target.closest("[data-ai-preset]");
      if (presetBtn) {
        const pid = presetBtn.dataset.aiPreset;
        const preset = getPresets().find((p) => (p.id || p.name) === pid);
        if (!preset) return;
        const prevUrl = formState.baseUrl;
        formState.protocol = preset.protocol || "openai-chat";
        formState.baseUrl = preset.baseUrl || "";
        if (prevUrl !== formState.baseUrl) {
          discoveredModels = [];
          lastModelsFetchFailed = false;
          lastTestResult = null;
          formState.visionOk = false;
        }
        renderAiSection();
        if (!preset.baseUrl) {
          mount.querySelector("#settingsAiBaseUrl")?.focus();
        }
        onToast?.(`已选用预设：${preset.name || preset.label || pid}`);
        return;
      }

      // 9. Protocol Cards
      const protoBtn = e.target.closest("[data-ai-protocol]");
      if (protoBtn) {
        const nextProto = protoBtn.dataset.aiProtocol;
        if (!nextProto || nextProto === formState.protocol) return;
        formState.protocol = nextProto;
        lastModelsFetchFailed = false;
        lastTestResult = null;
        formState.visionOk = false;
        renderAiSection();
        return;
      }

      // 10. API Key Eye Toggle
      if (e.target.closest("#settingsAiKeyEye")) {
        formState.keyVisible = !formState.keyVisible;
        const inp = mount.querySelector("#settingsAiKey");
        const eye = mount.querySelector("#settingsAiKeyEye");
        if (inp) inp.type = formState.keyVisible ? "text" : "password";
        if (eye) {
          eye.setAttribute("aria-pressed", String(formState.keyVisible));
          eye.innerHTML = formState.keyVisible
            ? `<svg class="icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2.6 2.6 0 0 0 3.7 3.7M6.5 6.8C4.1 8.4 2.5 12 2.5 12s3.5 6 9.5 6c2 0 3.8-.6 5.2-1.5M9.9 6.2A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6s-1 1.7-2.6 3.3" /></svg>`
            : `<svg class="icon-sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.6" /></svg>`;
        }
        return;
      }

      // 11. Fetch Models
      if (e.target.closest("#settingsFetchModelsBtn")) {
        handleDiscoverModels();
        return;
      }

      // 12. Vision-only filter
      if (e.target.closest("#settingsVisionOnlyBtn")) {
        visionOnly = !visionOnly;
        const btn = mount.querySelector("#settingsVisionOnlyBtn");
        btn?.classList.toggle("is-active", visionOnly);
        btn?.setAttribute("aria-pressed", String(visionOnly));
        updateModelPickerDom();
        return;
      }

      // 13. Pick Discovered Model Item
      const modelBtn = e.target.closest("[data-model-id]");
      if (modelBtn) {
        const picked = modelBtn.dataset.modelId || "";
        formState.model = picked;
        formState.visionOk = false;
        const modelInput = mount.querySelector("#settingsAiModel");
        if (modelInput) modelInput.value = picked;
        updateResolvedUrlLive();
        updateModelPickerDom();
        onToast?.(`已选择模型：${picked}`);
        return;
      }

      // 14. Prompt Style Preset
      const promptBtn = e.target.closest("[data-prompt-preset]");
      if (promptBtn) {
        const pid = promptBtn.dataset.promptPreset;
        const preset = PROMPT_PRESETS.find((p) => p.id === pid);
        if (!preset) return;
        if (preset.prompt) {
          formState.systemPrompt = preset.prompt;
          const ta = mount.querySelector("#settingsAiPrompt");
          if (ta) ta.value = preset.prompt;
        } else {
          mount.querySelector("#settingsAiPrompt")?.focus();
        }
        mount.querySelectorAll("[data-prompt-preset]").forEach((b) => {
          const active = b.dataset.promptPreset === pid;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        return;
      }

      // 15. Dual Tests (Text + Vision) / Save / Reset AI
      if (e.target.closest("#settingsTestAiBtn")) {
        handleTestAiConnection({ testVision: false });
        return;
      }
      if (e.target.closest("#settingsTestVisionBtn")) {
        handleTestAiConnection({ testVision: true });
        return;
      }
      if (e.target.closest("#settingsSaveAiBtn")) {
        handleSaveAiConfig();
        return;
      }
      if (e.target.closest("#settingsResetAiBtn")) {
        handleResetAiConfig();
        return;
      }

      // 16. Post-save quick navigation
      const jumpBtn = e.target.closest("[data-settings-jump]");
      if (jumpBtn) {
        onNavigate?.(jumpBtn.dataset.settingsJump);
      }
    });

    mount.addEventListener("input", (e) => {
      const target = e.target;
      if (!target) return;
      if (target.id === "settingsProfileName") {
        formState.name = target.value;
      } else if (target.id === "settingsAiBaseUrl") {
        formState.baseUrl = target.value;
        formState.visionOk = false;
        if (lastModelsFetchFailed) {
          lastModelsFetchFailed = false;
          const c = mount?.querySelector("#settingsModelCount");
          if (c) c.textContent = renderModelCountText();
        }
        updateResolvedUrlLive();
        updatePresetHighlightLive();
      } else if (target.id === "settingsAiKey") {
        formState.apiKey = target.value;
        if (lastModelsFetchFailed) {
          lastModelsFetchFailed = false;
          const c = mount?.querySelector("#settingsModelCount");
          if (c) c.textContent = renderModelCountText();
        }
      } else if (target.id === "settingsAiModel") {
        formState.model = target.value;
        formState.visionOk = false;
        updateResolvedUrlLive();
        if (discoveredModels.length) updateModelPickerDom();
      } else if (target.id === "settingsModelFilter") {
        modelFilterText = target.value;
        updateModelPickerDom();
      } else if (target.id === "settingsAiPrompt") {
        formState.systemPrompt = target.value;
        const matched = detectPromptPreset(formState.systemPrompt, auth?.DEFAULT_SYSTEM_PROMPT);
        mount.querySelectorAll("[data-prompt-preset]").forEach((b) => {
          const active = b.dataset.promptPreset === matched;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
      } else if (target.id === "settingsCloudQuota") {
        formState.cloudQuota = Math.max(0, Number(target.value) || 0);
      }
    });

    mount.addEventListener("change", (e) => {
      const target = e.target;
      if (!target) return;
      if (target.id === "settingsPreferProxy") {
        formState.preferProxy = Boolean(target.checked);
        renderAiSection();
      } else if (target.id === "settingsCloudEnabled") {
        formState.cloudEnabled = Boolean(target.checked);
      }
    });
  }

  /* ---------- Watch OS Color Scheme When themeMode === "system" ---------- */
  const colorSchemeMQ = window.matchMedia?.("(prefers-color-scheme: dark)");
  colorSchemeMQ?.addEventListener?.("change", () => {
    if (prefs.themeMode !== "system") return;
    const { resolvedTheme } = applyUiPrefsToDocument(prefs);
    onThemeModeChange?.(resolvedTheme, "system");
  });

  /* ---------- Public API ---------- */
  function openTab(tab = "theme", { updateHash = false } = {}) {
    const normalized = String(tab || "").toLowerCase() === "ai" ? "ai" : "theme";
    activeTab = normalized;

    mount?.querySelectorAll("[data-settings-tab]").forEach((btn) => {
      const active = btn.dataset.settingsTab === activeTab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    const themePane = mount?.querySelector("#settingsThemePanel");
    const aiPane = mount?.querySelector("#settingsAiPanel");
    if (themePane) themePane.hidden = activeTab !== "theme";
    if (aiPane) aiPane.hidden = activeTab !== "ai";

    if (activeTab === "ai") {
      if (getAuthState().isAdmin && aiScope === "cloud") {
        fetchCloudConfigIfAdmin(false);
      } else if (!isDraftingNewSlot) {
        // Sync if active profile changed externally (e.g., switched from Reader AI drawer!)
        const bundle = readProfilesBundle(auth);
        if (bundle.activeId && bundle.activeId !== editingProfileId) {
          const hit = bundle.profiles.find((p) => p.id === bundle.activeId);
          if (hit) loadProfileIntoForm(hit);
        }
      }
      renderAiSection();
    } else {
      renderThemeSection();
    }

    if (updateHash && location.hash.startsWith("#settings")) {
      const nextHash = activeTab === "ai" ? "#settings?tab=ai" : "#settings?tab=theme";
      if (location.hash !== nextHash) {
        history.replaceState(null, "", nextHash);
      }
    }
  }

  function syncThemeToggle() {
    const domTheme = document.documentElement.dataset.theme;
    if (domTheme === "light" || domTheme === "dark") {
      prefs = { ...prefs, themeMode: domTheme };
      persistUiPrefs(prefs);
      applyUiPrefsToDocument(prefs);
      renderThemeSection();
    }
  }

  function syncFxState(mode) {
    if (mode !== "on" && mode !== "off") return;
    if (prefs.fx === mode) return;
    prefs = { ...prefs, fx: mode };
    persistUiPrefs(prefs);
    renderThemeSection();
  }

  function refresh() {
    const st = getAuthState();
    const forcedLeaveCloud = !st.isAdmin && aiScope === "cloud";
    if (forcedLeaveCloud) {
      aiScope = "personal";
    }
    const adminKey = st.isAdmin
      ? `${st.isRemoteMode ? "r" : "l"}:${st.session?.username || "admin"}:${st.session?.token || ""}`
      : "";
    const adminChanged = adminKey !== lastAdminIdentityKey;
    lastAdminIdentityKey = adminKey;

    if (st.isAdmin && aiScope === "cloud") {
      if (adminChanged || !cloudLoaded) {
        fetchCloudConfigIfAdmin(adminChanged);
      }
    } else if (!isDraftingNewSlot) {
      const bundle = readProfilesBundle(auth);
      if (bundle.activeId && bundle.activeId !== editingProfileId) {
        const hit = bundle.profiles.find((p) => p.id === bundle.activeId);
        if (hit) loadProfileIntoForm(hit);
      }
    }

    const activeEl = typeof document !== "undefined" ? document.activeElement : null;
    const editingInsideAi = Boolean(
      !forcedLeaveCloud &&
        activeEl &&
        mount?.querySelector("#settingsAiPanel")?.contains(activeEl) &&
        /INPUT|TEXTAREA|SELECT/.test(activeEl.tagName)
    );
    if (!editingInsideAi) {
      renderAiSection();
    }
    renderThemeSection();
  }

  // Initial Hydrate & Mount (BYOK Personal Studio as Primary Workspace)
  loadActivePersonalIntoForm();
  bindMountEvents();
  renderFull();

  return {
    applySavedUiPrefs,
    openTab,
    syncThemeToggle,
    syncFxState,
    refresh,
    getPrefs: () => ({ ...prefs }),
  };
}

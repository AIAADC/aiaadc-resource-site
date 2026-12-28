// AIAADC Resource Portal Configuration (Pure GitHub Pages + pluggable Admin/Wall API hooks)
export const SITE_CONFIG = {
  org: "AIAADC",
  orgName: "华中科技大学人工智能与自动化学院 · 学业发展与支持中心",
  shortName: "AIAADC 学习资源库",
  orgUrl: "https://github.com/AIAADC",
  siteRepo: "aiaadc-resource-site",
  feedbackRepo: ".github",
  email: "ninghan.wen@hust.edu.cn",
  // Public Sticky-Note Wall (zero-backend public GitHub Issues read + optional custom API)
  wall: {
    repo: ".github",
    label: "wall-note",
    apiBase: "", // Fill when deploying custom backend API (e.g. https://api.aiaadc.org/wall)
  },
  // Unified Auth System (Admin custom account/password + Student 学号/姓名 + AI Proxy)
  auth: {
    apiBase: "https://aiaadc-auth-backend.aiaadc-auth-backend.workers.dev", // Live Cloudflare Worker + D1 auth & AI proxy backend
    allowLocalAdminSetup: true, // Lets admin initialize a salted-hash account locally before backend deployment
  },
  // Upload & Admin Review Workbench (frontend staging ready + pluggable FDE backend)
  admin: {
    apiBase: "", // Automatically falls back to auth.apiBase when set
    githubOrg: "AIAADC",
    demoEnabled: true,
  },
  // Pluggable AI Study Assistant (zero-backend Prompt/PNG export ready now; fill endpoint/model for live chat!)
  ai: {
    endpoint: "", // OpenAI-compatible chat completions URL (e.g. https://api.deepseek.com/v1/chat/completions)
    model: "", // e.g. deepseek-chat / gemini-2.5-flash / gpt-4o-mini
    note: "留空时可直接一键复制结构化复盘 Prompt 或导出当前页标注图 (PNG) 发给任意 AI 助教；也可在阅读器 AI 面板临时填写自己的 API Key。",
  },
  giscus: {
    enabled: false,
    repo: "AIAADC/aiaadc-resource-site",
    repoId: "",
    category: "General",
    categoryId: "",
  },
};

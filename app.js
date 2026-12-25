import { SITE_CONFIG } from "./config.js";
import { initFX } from "./fx.js";
import { createReader } from "./reader.js";
import { createAnnotationManager } from "./annotations.js";

/* ---------- Bespoke Duotone SVG Icon Registry (Zero Emojis / Wireframes) ---------- */
const ICONS = {
  search: `<circle class="duotone-fill" cx="11" cy="11" r="6.5" /><circle cx="11" cy="11" r="6.5" /><path d="m20 20-3.8-3.8" />`,
  sun: `<circle class="duotone-fill" cx="12" cy="12" r="4.2" /><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />`,
  moon: `<path class="duotone-fill" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" /><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />`,
  folder: `<path class="duotone-fill" d="M3 7a2 2 0 0 1 2-2h4.6l2 2.4H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" /><path d="M3 7a2 2 0 0 1 2-2h4.6l2 2.4H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />`,
  file: `<path class="duotone-fill" d="M6 3h8l6 6v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z" /><path d="M14 3v6h6M8 13h8M8 17h5" />`,
  package: `<path class="duotone-fill" d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" /><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" /><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />`,
  book: `<path class="duotone-fill" d="M6.5 3H20v14H6.5A2.5 2.5 0 0 0 4 19.5v-14A2.5 2.5 0 0 1 6.5 3Z" /><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2.5H20v19H6.5A2.5 2.5 0 0 1 4 19V5a2.5 2.5 0 0 1 2.5-2.5Z" />`,
  download: `<path d="M12 4v11.5M7.5 11.5 12 16l4.5-4.5M4 20h16" />`,
  external: `<path d="M7 17 17 7M9 7h8v8" />`,
  arrowRight: `<path d="M5 12h14M13 6l6 6-6 6" />`,
  chevronRight: `<path d="m9 6 6 6-6 6" />`,
  upload: `<rect class="duotone-fill" x="4" y="15" width="16" height="5" rx="1.5" /><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M4 16.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-2.5" />`,
  eye: `<path class="duotone-fill" d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.6" />`,
  star: `<path d="m12 3.5 2.65 5.37 5.93.86-4.29 4.18 1.01 5.91L12 17.03l-5.3 2.79 1.01-5.91-4.29-4.18 5.93-.86L12 3.5Z" />`,
  starFilled: `<path fill="currentColor" stroke="currentColor" d="m12 3.5 2.65 5.37 5.93.86-4.29 4.18 1.01 5.91L12 17.03l-5.3 2.79 1.01-5.91-4.29-4.18 5.93-.86L12 3.5Z" />`,
  heart: `<path class="duotone-fill" d="M12 20.3s-7-4.4-8.8-8.6C2 8.7 4 5.5 7.3 5.5c2 0 3.5 1.1 4.7 2.6 1.2-1.5 2.7-2.6 4.7-2.6 3.3 0 5.3 3.2 4.1 6.2-1.8 4.2-8.8 8.6-8.8 8.6Z" /><path d="M12 20.3s-7-4.4-8.8-8.6C2 8.7 4 5.5 7.3 5.5c2 0 3.5 1.1 4.7 2.6 1.2-1.5 2.7-2.6 4.7-2.6 3.3 0 5.3 3.2 4.1 6.2-1.8 4.2-8.8 8.6-8.8 8.6Z" />`,
  heartFilled: `<path fill="currentColor" stroke="currentColor" d="M12 20.3s-7-4.4-8.8-8.6C2 8.7 4 5.5 7.3 5.5c2 0 3.5 1.1 4.7 2.6 1.2-1.5 2.7-2.6 4.7-2.6 3.3 0 5.3 3.2 4.1 6.2-1.8 4.2-8.8 8.6-8.8 8.6Z" />`,
  check: `<path d="M5 12.5 9.5 17 19 7.5" />`,
  close: `<path d="M6 6l12 12M18 6 6 18" />`,
};

function icon(name, sizeClass = "icon-sm", extraClass = "") {
  const cls = extraClass ? `${sizeClass} ${extraClass}` : sizeClass;
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

/* ---------- View Metadata & Grade Tree Definitions (4 Clean Grade Groups) ---------- */
const VIEW_META = {
  overview: { title: "首页", kicker: "HUST · AIA STUDY HUB" },
  explorer: { title: "课程目录", kicker: "COURSE EXPLORER" },
  reader: { title: "在线阅读", kicker: "ONLINE READER" },
  exams: { title: "真题与解析", kicker: "EXAMS & SOLUTIONS" },
  files: { title: "全库文件", kicker: "ALL FILES INDEX" },
  wall: { title: "留言便签墙", kicker: "CAMPUS NOTE WALL" },
  upload: { title: "上传与审核", kicker: "UPLOAD & REVIEW" },
  contributors: { title: "贡献者名单", kicker: "CONTRIBUTORS" },
};

const MORE_MOBILE_VIEWS = new Set(["exams", "upload", "contributors"]);

const GRADE_GROUPS = [
  { key: "大一", label: "大一课程", dotClass: "grade-dot--g1" },
  { key: "大二", label: "大二课程", dotClass: "grade-dot--g2" },
  { key: "大三", label: "大三课程", dotClass: "grade-dot--g3" },
  { key: "专题", label: "笔记与专题", dotClass: "grade-dot--sp" },
];

const WALL_STORAGE_KEY = "aiaadc-wall-notes-v4";
const WALL_LIKES_KEY = "aiaadc-wall-likes-v4";
const SUBMISSIONS_STORAGE_KEY = "aiaadc-submissions-v4";
const ADMIN_SESSION_KEY = "aiaadc-admin-session-v4";

const SEED_WALL_NOTES = [
  {
    id: "seed-1",
    tag: "复习经验",
    color: "lavender",
    author: "人工智能2301 · 林同学",
    content: "线代 2024–2025 那套重排 PDF 简直救命，特征值几何意义配图比课本清楚太多了，考前两天刷完一遍心里稳了很多！",
    date: "2026-12-20",
    likes: 18,
    tilt: -1.1,
  },
  {
    id: "seed-2",
    tag: "找资料许愿",
    color: "cream",
    author: "自动化2404 · 陈同学",
    content: "蹲一份自控原理（二）离散系统 z 变换的期末速记表，如果学长学姐有整理好的手写版欢迎传一份，感谢！",
    date: "2026-12-22",
    likes: 11,
    tilt: 0.9,
  },
  {
    id: "seed-3",
    tag: "学习感悟",
    color: "mint",
    author: "人工智能2402 · 周同学",
    content: "数电卡诺图和时序逻辑多画两遍状态转移图就通了，李明皓学长的笔记配合实验课讲义看特别顺手。",
    date: "2026-12-23",
    likes: 14,
    tilt: -0.7,
  },
  {
    id: "seed-4",
    tag: "真题勘误",
    color: "blush",
    author: "自动化2401 · 许同学",
    content: "微积分下期中 2023 卷第 4 题二重积分交换积分次序那一步，手写版原答案漏了个负号，大家刷的时候注意核对一下~",
    date: "2026-12-24",
    likes: 9,
    tilt: 1.2,
  },
  {
    id: "seed-5",
    tag: "复习经验",
    color: "sky",
    author: "人工智能2302 · 吴同学",
    content: "计算机网络复习建议重点看 TCP 拥塞控制和子网划分例题，大三计网仓库里中英文课件和往年卷都很全。",
    date: "2026-12-24",
    likes: 15,
    tilt: -0.8,
  },
  {
    id: "seed-6",
    tag: "网站建议",
    color: "lavender",
    author: "人工智能2501 · 匿名同学",
    content: "新改的左侧目录树 + 站内直接读 PDF 太顺手了！不用每次点十几个 GitHub 页面再下载才能翻课件。",
    date: "2026-12-25",
    likes: 21,
    tilt: 0.7,
  },
];

const SEED_ADMIN_SUBMISSIONS = [
  {
    id: "sub-demo-1",
    fileName: "2022线代春.pdf",
    ext: "pdf",
    size: 554192,
    grade: "大一",
    repo: "linear-algebra",
    repoTitle: "线性代数",
    folder: "",
    author: "学业发展支持中心 · 真题整理组",
    note: "2022 春线性代数真题完整清晰版，点右侧「在线阅读审核」可直接翻页核验。",
    status: "pending",
    score: 5,
    comment: "",
    createdAt: "2026-12-25 18:20",
    rawUrl:
      "https://raw.githubusercontent.com/AIAADC/linear-algebra/main/2022%E7%BA%BF%E4%BB%A3%E6%98%A5.pdf",
    viewUrl:
      "https://github.com/AIAADC/linear-algebra/blob/main/2022%E7%BA%BF%E4%BB%A3%E6%98%A5.pdf",
  },
  {
    id: "sub-demo-2",
    fileName: "复习参考题.md",
    ext: "md",
    size: 637,
    grade: "大二",
    repo: "Analog-Electronics-Technology",
    repoTitle: "模拟电子技术",
    folder: "模拟电路复习",
    author: "自动化2402 · 陆同学",
    note: "模电复习重点 Markdown 整理，补充了放大电路反馈判断要点。",
    status: "pending",
    score: 4,
    comment: "",
    createdAt: "2026-12-25 20:10",
    rawUrl:
      "https://raw.githubusercontent.com/AIAADC/Analog-Electronics-Technology/main/%E6%A8%A1%E6%8B%9F%E7%94%B5%E8%B7%AF%E5%A4%8D%E4%B9%A0/%E5%A4%8D%E4%B9%A0%E5%8F%82%E8%80%83%E9%A2%98.md",
    viewUrl:
      "https://github.com/AIAADC/Analog-Electronics-Technology/blob/main/%E6%A8%A1%E6%8B%9F%E7%94%B5%E8%B7%AF%E5%A4%8D%E4%B9%A0/%E5%A4%8D%E4%B9%A0%E5%8F%82%E8%80%83%E9%A2%98.md",
  },
  {
    id: "sub-demo-3",
    fileName: "1 质点运动学与动力学.pdf",
    ext: "pdf",
    size: 1620480,
    grade: "大一",
    repo: "Physics-1",
    repoTitle: "大学物理（上）",
    folder: "大学物理复习",
    author: "人工智能2401 · 整理志愿组",
    note: "大学物理（上）力学复习讲义，清晰无水印，已通过核验。",
    status: "approved",
    score: 5,
    comment: "排版清晰，已归入大学物理（上）目录。",
    createdAt: "2026-12-24 16:40",
    rawUrl:
      "https://raw.githubusercontent.com/AIAADC/Physics/main/%E5%A4%A7%E5%AD%A6%E7%89%A9%E7%90%86%E5%A4%8D%E4%B9%A0/1%20%E8%B4%A8%E7%82%B9%E8%BF%90%E5%8A%A8%E5%AD%A6%E4%B8%8E%E5%8A%A8%E5%8A%9B%E5%AD%A6.pdf",
    viewUrl:
      "https://github.com/AIAADC/Physics/blob/main/%E5%A4%A7%E5%AD%A6%E7%89%A9%E7%90%86%E5%A4%8D%E4%B9%A0/1%20%E8%B4%A8%E7%82%B9%E8%BF%90%E5%8A%A8%E5%AD%A6%E4%B8%8E%E5%8A%A8%E5%8A%9B%E5%AD%A6.pdf",
  },
];

/* ---------- Application State ---------- */
const state = {
  activeView: "overview",
  resources: [],
  files: [],
  contributors: { specialThanks: [], githubContributors: [] },
  exams: { completed: [], batchesInProgress: [] },

  // Sidebar Tree State
  expandedGrades: new Set(["大一"]),
  expandedRepos: new Set(),

  // Full-Screen Explorer State
  explorerGrade: "",
  explorerRepo: "",
  explorerDir: "",
  explorerQuery: "",
  explorerExamOnly: false,
  explorerFileLimit: 60,

  // Reader Return Context & Current File
  readerReturn: { view: "overview" },
  currentReaderFile: null,

  // Global Files Lookup State
  fileQuery: "",
  fileExt: "all",
  examOnly: false,
  fileLimit: 24,

  // Exams Filter State
  examGrade: "全部",
  examQuery: "",

  // Search Popover State
  popoverIndex: -1,

  // Sticky-Note Wall State
  wallNotes: [],
  wallLikes: new Set(),
  wallTag: "all",
  wallModalColor: "lavender",
  wallSyncedRemote: false,

  // Upload & Admin Workbench State
  uploadTab: "student",
  stagedFiles: [],
  submissions: [],
  adminSession: null,
  adminStatusTab: "pending",
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function fmtBytes(bytes) {
  const b = Number(bytes || 0);
  if (b <= 0) return "—";
  if (b >= 1024 * 1024 * 1024) return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${b} B`;
}

function gradeChipClass(grade) {
  if (grade === "大一") return "chip";
  if (grade === "大二") return "chip chip-indigo";
  if (grade === "大三") return "chip chip-plum";
  return "chip chip-gold";
}

function makeAvatarFallback(login) {
  const ch = String(login || "A").trim().slice(0, 1).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72"><rect width="72" height="72" rx="36" fill="#2A1250"/><circle cx="36" cy="36" r="32" fill="none" stroke="#ECD098" stroke-opacity="0.58" stroke-width="1.5"/><text x="36" y="43" text-anchor="middle" fill="#FAF8FE" font-family="sans-serif" font-size="25" font-weight="700">${ch}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

let toastTimer;
function showToast(msg) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2500);
}

async function copyText(text, label = "已复制到剪贴板") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(label);
  }
}

function findRepo(name) {
  return state.resources.find((r) => r.name === name) || null;
}

function getRepoFiles(repoName, dir = "") {
  return state.files.filter((f) => {
    if (f.repo !== repoName) return false;
    if (f.ext === "tex") return false;
    if (!dir) return true;
    return f.path === dir || f.path.startsWith(`${dir}/`);
  });
}

function formatFileDirLabel(file, relativeToDir = "") {
  let path = String(file.path || "").trim();
  const name = String(file.name || "").trim();
  if (relativeToDir && path.startsWith(`${relativeToDir}/`)) {
    path = path.slice(relativeToDir.length + 1);
  }
  if (!path || path === name || !path.includes("/")) {
    const label = relativeToDir ? "当前目录" : "根目录";
    return `<span class="file-path file-path-root">${icon("folder", "icon-xs")}<span>${label}</span></span>`;
  }
  const dir = path.slice(0, path.lastIndexOf("/"));
  return `<span class="file-path">${icon("folder", "icon-xs")}<span>${esc(dir)}/</span></span>`;
}

/* ---------- Initialize Built-in Online Reader ---------- */
let reader = null;
let annotations = null;
let bypassLeaveGuard = false;

function getReaderLaunchSamples() {
  const samples = [];
  const flagship = state.exams.completed?.[0];
  if (flagship) {
    samples.push({
      label: `${flagship.title}（解析 PDF）`,
      desc: `旗舰 v2.1 双卷 · 解析 ${flagship.solPages || flagship.pages} 页`,
      name: `${flagship.title}_参考答案与详细解析.pdf`,
      path: flagship.solPath || flagship.path,
      repo: flagship.repo,
      repoTitle: flagship.course,
      grade: flagship.grade,
      ext: "pdf",
      size: Number(flagship.solSizeKB || flagship.sizeKB || 0) * 1024,
      rawUrl: flagship.solRawUrl || flagship.rawUrl,
      viewUrl: flagship.solUrl || flagship.url,
    });
  }
  const pptPick = state.files.find((f) => f.ext === "pptx" && f.size > 200 * 1024 && f.size < 8 * 1024 * 1024 && f.rawUrl?.startsWith("https://"));
  if (pptPick) {
    samples.push({ ...pptPick, label: pptPick.name, desc: `${pptPick.repoTitle || pptPick.repo} · PPTX 幻灯片` });
  }
  const docPick = state.files.find((f) => f.ext === "docx" && f.size > 30 * 1024 && f.size < 6 * 1024 * 1024 && f.rawUrl?.startsWith("https://"));
  if (docPick) {
    samples.push({ ...docPick, label: docPick.name, desc: `${docPick.repoTitle || docPick.repo} · Word 文档` });
  }
  const mdPick = state.files.find((f) => f.ext === "md" && f.size > 1500 && f.size < 200 * 1024 && f.rawUrl?.startsWith("https://"));
  if (mdPick) {
    samples.push({ ...mdPick, label: mdPick.name, desc: `${mdPick.repoTitle || mdPick.repo} · Markdown 笔记` });
  }
  return samples;
}

function showReaderLaunchpad() {
  if (!reader) return;
  state.currentReaderFile = null;
  const samples = getReaderLaunchSamples();
  reader.showLaunchpad({
    samples,
    onOpenSample: (sample, list) => openInReader(sample, list, { view: "reader" }),
    onOpenLocal: (localFile) => {
      const ext = (localFile.name.split(".").pop() || "").toLowerCase();
      const blobUrl = URL.createObjectURL(localFile);
      openInReader(
        {
          name: localFile.name,
          path: localFile.name,
          repo: "",
          repoTitle: "本地文件预览",
          ext,
          size: localFile.size,
          rawUrl: blobUrl,
          viewUrl: "",
        },
        null,
        { view: "reader" }
      );
    },
  });
}

function openInReader(file, siblings = null, returnContext = null) {
  if (!file || !reader) return;
  if (returnContext) {
    state.readerReturn = returnContext;
  } else if (state.activeView !== "reader") {
    state.readerReturn = {
      view: state.activeView,
      grade: state.explorerGrade,
      repo: state.explorerRepo,
      dir: state.explorerDir,
      uploadTab: state.uploadTab,
    };
  }
  document.body.classList.remove("is-reader-zen");

  let siblingList = siblings;
  if (!siblingList && file.repo) {
    const parentDir =
      file.path && file.path.includes("/") ? file.path.slice(0, file.path.lastIndexOf("/")) : "";
    const sameDir = state.files.filter((f) => {
      if (f.repo !== file.repo) return false;
      if (f.ext === "tex" && f.path !== file.path) return false;
      const d = f.path && f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : "";
      return d === parentDir;
    });
    siblingList = sameDir.length ? sameDir : getRepoFiles(file.repo).slice(0, 40);
  }

  state.currentReaderFile = file;

  navigateTo("reader", {
    updateHash: Boolean(file.repo && file.path),
    readerFile: file,
    scrollTop: true,
  });

  reader.openFile(file, siblingList || [file]);
}

/* ---------- Theme ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", theme === "dark" ? "#0B0814" : "#1B0E35");
  }

  const toggleBtn = $("#themeToggle");
  if (toggleBtn) {
    const isDark = theme === "dark";
    toggleBtn.innerHTML = icon(isDark ? "sun" : "moon", "icon-md");
    const label = isDark ? "切换至浅色主题" : "切换至深色主题";
    toggleBtn.title = label;
    toggleBtn.setAttribute("aria-label", label);
    toggleBtn.setAttribute("aria-pressed", String(isDark));
  }
}

function initTheme() {
  const saved = localStorage.getItem("aiaadc-theme");
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const initialTheme =
    saved === "dark" || saved === "light" ? saved : prefersDark ? "dark" : "light";
  applyTheme(initialTheme);

  $("#themeToggle")?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("aiaadc-theme", next);
    applyTheme(next);
  });
}

/* ---------- Sidebar Collapse & Mobile Slide-Out Drawer ---------- */
function isMobileViewport() {
  return window.matchMedia("(max-width: 959px)").matches;
}

function syncBodyScrollLock() {
  const modalOpen = Boolean($("#noteModal") && !$("#noteModal").hidden);
  const sidebarOpen = Boolean($("#appSidebar")?.classList.contains("is-open"));
  document.body.style.overflow = modalOpen || sidebarOpen ? "hidden" : "";
}

function openMobileSidebar() {
  const sidebar = $("#appSidebar");
  const backdrop = $("#sidebarBackdrop");
  if (!sidebar) return;
  sidebar.classList.add("is-open");
  if (backdrop) backdrop.hidden = false;
  $("#mobileMenuBtn")?.setAttribute("aria-expanded", "true");
  $("#mobileMoreBtn")?.setAttribute("aria-expanded", "true");
  syncBodyScrollLock();
}

function closeMobileSidebar() {
  const sidebar = $("#appSidebar");
  const backdrop = $("#sidebarBackdrop");
  if (!sidebar) return;
  sidebar.classList.remove("is-open");
  if (backdrop) backdrop.hidden = true;
  $("#mobileMenuBtn")?.setAttribute("aria-expanded", "false");
  $("#mobileMoreBtn")?.setAttribute("aria-expanded", "false");
  syncBodyScrollLock();
}

function closeMobileSearch() {
  const bar = $("#commandBar");
  if (!bar) return;
  bar.classList.remove("is-search-open");
  $("#mobileSearchToggleBtn")?.setAttribute("aria-expanded", "false");
}

function openMobileReaderSheet() {
  const sheet = $("#mobileReaderSheet");
  const backdrop = $("#mobileReaderSheetBackdrop");
  if (!sheet) return;
  document.body.classList.remove("is-reader-zen");
  sheet.hidden = false;
  if (backdrop) backdrop.hidden = false;
  $("#mobileReaderMoreBtn")?.setAttribute("aria-expanded", "true");
}

function closeMobileReaderSheet() {
  const sheet = $("#mobileReaderSheet");
  const backdrop = $("#mobileReaderSheetBackdrop");
  if (!sheet) return;
  sheet.hidden = true;
  if (backdrop) backdrop.hidden = true;
  $("#mobileReaderMoreBtn")?.setAttribute("aria-expanded", "false");
}

function initSidebarShell() {
  const shell = $("#appShell");
  const collapseBtn = $("#sidebarCollapseBtn");

  const saved = localStorage.getItem("aiaadc-sidebar-v4");
  const initial = saved === "collapsed" ? "collapsed" : "expanded";
  if (shell) shell.dataset.sidebar = initial;
  collapseBtn?.setAttribute("aria-expanded", String(initial === "expanded"));

  collapseBtn?.addEventListener("click", () => {
    if (!shell) return;
    const next = shell.dataset.sidebar === "collapsed" ? "expanded" : "collapsed";
    shell.dataset.sidebar = next;
    localStorage.setItem("aiaadc-sidebar-v4", next);
    collapseBtn.setAttribute("aria-expanded", String(next === "expanded"));
  });

  $("#mobileMenuBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    if ($("#appSidebar")?.classList.contains("is-open")) closeMobileSidebar();
    else openMobileSidebar();
  });

  $("#mobileMoreBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    if ($("#appSidebar")?.classList.contains("is-open")) closeMobileSidebar();
    else openMobileSidebar();
  });

  $("#sidebarCloseBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    closeMobileSidebar();
  });

  $("#sidebarBackdrop")?.addEventListener("click", closeMobileSidebar);

  window.addEventListener("resize", () => {
    if (!isMobileViewport() && $("#appSidebar")?.classList.contains("is-open")) {
      closeMobileSidebar();
    }
  });
}

/* ---------- Expandable Multi-Level Sidebar Course Tree (#sidebarTree) ---------- */
function renderSidebarTree() {
  const tree = $("#sidebarTree");
  if (!tree) return;

  tree.innerHTML = GRADE_GROUPS.map((g) => {
    const repos = state.resources.filter((r) => r.grade === g.key);
    const gradeExpanded = state.expandedGrades.has(g.key);
    const gradeActive =
      state.activeView === "explorer" && state.explorerGrade === g.key && !state.explorerRepo;

    const repoNodes = repos
      .map((r) => {
        const dirs = r.topDirs || [];
        const hasDirs = dirs.length > 0;
        const repoExpanded = state.expandedRepos.has(r.name);
        const repoActive =
          state.activeView === "explorer" &&
          state.explorerRepo === r.name &&
          !state.explorerDir;

        const dirNodes = hasDirs
          ? `<div class="tree-children" role="group"${repoExpanded ? "" : " hidden"}>
              ${dirs
                .map((d) => {
                  const dirActive =
                    state.activeView === "explorer" &&
                    state.explorerRepo === r.name &&
                    state.explorerDir === d.name;
                  return `
                  <button
                    type="button"
                    class="tree-row tree-folder-row${dirActive ? " is-active" : ""}"
                    role="treeitem"
                    data-tree-dir="${esc(d.name)}"
                    data-tree-repo="${esc(r.name)}"
                    title="${esc(d.name)}（${d.count} 文件）"
                  >
                    ${icon("folder", "icon-xs")}
                    <span class="tree-label">${esc(d.name)}</span>
                    <span class="tree-dir-count">${d.count}</span>
                  </button>`;
                })
                .join("")}
            </div>`
          : "";

        return `
          <div class="tree-repo${repoExpanded ? " is-expanded" : ""}" role="treeitem" aria-expanded="${hasDirs ? String(repoExpanded) : "false"}">
            <button
              type="button"
              class="tree-row${repoActive ? " is-active" : ""}"
              data-tree-repo="${esc(r.name)}"
              aria-expanded="${hasDirs ? String(repoExpanded) : "false"}"
              title="${esc(r.title)}"
            >
              ${hasDirs ? icon("chevronRight", "icon-xs", "tree-chevron") : icon("folder", "icon-xs", "tree-repo-icon")}
              <span class="tree-label">${esc(r.title)}</span>
              <span class="tree-dir-count">${r.fileCount}</span>
            </button>
            ${dirNodes}
          </div>`;
      })
      .join("");

    return `
      <div class="tree-grade${gradeExpanded ? " is-expanded" : ""}" role="treeitem" aria-expanded="${String(gradeExpanded)}">
        <button
          type="button"
          class="tree-row${gradeActive ? " is-active" : ""}"
          data-tree-grade="${esc(g.key)}"
          aria-expanded="${String(gradeExpanded)}"
          title="${esc(g.label)}"
        >
          <span class="grade-dot ${g.dotClass}" aria-hidden="true"></span>
          <span class="tree-label">${esc(g.label)}</span>
          <span class="sb-badge">${repos.length}</span>
          ${icon("chevronRight", "icon-xs", "tree-chevron")}
        </button>
        <div class="tree-children" role="group"${gradeExpanded ? "" : " hidden"}>
          ${repoNodes}
        </div>
      </div>`;
  }).join("");
}

/* ---------- 8-View Hash Router ---------- */
function parseHash(rawHash = location.hash) {
  const clean = String(rawHash || "").replace(/^#/, "").trim();
  if (!clean || clean === "top") {
    return { view: "overview", params: new URLSearchParams() };
  }
  const [rawRoute, rawQuery = ""] = clean.split("?");
  let view = rawRoute.toLowerCase();
  if (view === "courses" || view === "resources") view = "explorer";
  else if (view === "feedback") view = "wall";
  if (!VIEW_META[view]) view = "overview";
  return { view, params: new URLSearchParams(rawQuery) };
}

function syncNavHighlight() {
  const view = state.activeView;
  const meta = VIEW_META[view] || VIEW_META.overview;

  if ($("#currentViewKicker")) $("#currentViewKicker").textContent = meta.kicker;
  if ($("#currentViewTitle")) {
    let dynamicTitle = meta.title;
    if (view === "explorer") {
      const repoObj = state.explorerRepo ? findRepo(state.explorerRepo) : null;
      if (repoObj && state.explorerDir) dynamicTitle = `${repoObj.title} / ${state.explorerDir}`;
      else if (repoObj) dynamicTitle = repoObj.title;
      else if (state.explorerGrade) {
        const g = GRADE_GROUPS.find((x) => x.key === state.explorerGrade);
        dynamicTitle = g ? g.label : state.explorerGrade;
      }
    } else if (view === "reader") {
      const f = state.currentReaderFile || reader?.getCurrentFile();
      if (f?.name) dynamicTitle = f.name;
    }
    $("#currentViewTitle").textContent = dynamicTitle;
  }

  $$("#appSidebar .sidebar-nav-item[data-route]").forEach((el) => {
    const active = el.dataset.route === view;
    el.classList.toggle("is-active", active);
    if (active) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });

  $$("#mobileTabBar .mobile-tab-item[data-route]").forEach((el) => {
    const active = el.dataset.route === view || (view === "reader" && el.dataset.route === "explorer");
    el.classList.toggle("is-active", active);
    if (active) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });

  $("#mobileMoreBtn")?.classList.toggle("is-active", MORE_MOBILE_VIEWS.has(view));
  renderSidebarTree();
}

function navigateTo(
  targetView,
  { grade, repo, dir, query, readerFile, uploadTab, updateHash = true, scrollTop = true } = {}
) {
  const view = VIEW_META[targetView] ? targetView : "overview";
  if (
    state.activeView === "reader" &&
    view !== "reader" &&
    !bypassLeaveGuard &&
    annotations?.isDirty?.()
  ) {
    annotations.confirmLeaveIfDirty().then((allow) => {
      if (!allow) return;
      bypassLeaveGuard = true;
      try {
        navigateTo(targetView, { grade, repo, dir, query, readerFile, uploadTab, updateHash, scrollTop });
      } finally {
        bypassLeaveGuard = false;
      }
    });
    return;
  }
  state.activeView = view;
  document.body.classList.toggle("is-reader-active", view === "reader");
  document.body.classList.remove("is-reader-zen");
  closeMobileReaderSheet();
  closeMobileSearch();
  if (view === "reader") {
    if (isMobileViewport()) {
      $("#readerLayout")?.classList.add("is-rail-collapsed");
      $("#readerRailToggle")?.setAttribute("aria-expanded", "false");
    }
    window.scrollTo(0, 0);
  }

  $$(".workspace-view[data-view]").forEach((sec) => {
    sec.classList.toggle("is-active", sec.dataset.view === view);
  });

  if (view === "explorer") {
    if (grade !== undefined) state.explorerGrade = grade || "";
    if (repo !== undefined) state.explorerRepo = repo || "";
    if (dir !== undefined) state.explorerDir = dir || "";
    if (query !== undefined) {
      state.explorerQuery = query || "";
      if ($("#explorerSearchInput")) $("#explorerSearchInput").value = state.explorerQuery;
    }
    state.explorerFileLimit = 60;

    if (state.explorerRepo) {
      const r = findRepo(state.explorerRepo);
      if (r) {
        state.explorerGrade = r.grade;
        state.expandedGrades.add(r.grade);
        if ((r.topDirs || []).length > 0) {
          state.expandedRepos.add(r.name);
        }
      }
    } else if (state.explorerGrade) {
      state.expandedGrades.add(state.explorerGrade);
    }

    renderExplorer();
  } else if (view === "files") {
    if (query !== undefined) {
      state.fileQuery = query || "";
      state.fileLimit = 24;
      if ($("#fileSearchInput")) $("#fileSearchInput").value = state.fileQuery;
    }
    renderFiles();
  } else if (view === "wall") {
    renderWall();
    syncPublicWallNotesOnce();
  } else if (view === "upload") {
    if (uploadTab) setUploadTab(uploadTab);
  } else if (view === "reader" && !readerFile) {
    showReaderLaunchpad();
  }

  syncNavHighlight();
  closeMobileSidebar();
  closeSearchPopover();

  if (updateHash) {
    let nextHash = `#${view}`;
    if (view === "explorer") {
      const p = new URLSearchParams();
      if (state.explorerGrade) p.set("grade", state.explorerGrade);
      if (state.explorerRepo) p.set("repo", state.explorerRepo);
      if (state.explorerDir) p.set("dir", state.explorerDir);
      const qs = p.toString();
      if (qs) nextHash = `#explorer?${qs}`;
    } else if (view === "reader" && readerFile?.repo && readerFile?.path) {
      const p = new URLSearchParams();
      p.set("repo", readerFile.repo);
      p.set("path", readerFile.path);
      nextHash = `#reader?${p.toString()}`;
    }
    if (location.hash !== nextHash) {
      history.pushState(null, "", nextHash);
    }
  }

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}

function applyHashRoute() {
  const { view, params } = parseHash(location.hash);

  if (view === "reader") {
    const repo = params.get("repo") || "";
    const path = params.get("path") || "";
    const matched = state.files.find((f) => f.repo === repo && f.path === path);
    if (matched) {
      openInReader(matched, null, { view: "explorer", repo, dir: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "" });
      return;
    }
    navigateTo("explorer", { repo, updateHash: false });
    return;
  }

  if (view === "explorer") {
    navigateTo("explorer", {
      grade: params.get("grade") || "",
      repo: params.get("repo") || "",
      dir: params.get("dir") || "",
      query: params.get("q") || "",
      updateHash: false,
    });
    return;
  }

  navigateTo(view, {
    query: params.get("q") !== null ? params.get("q") : undefined,
    updateHash: false,
  });
}

/* ---------- VIEW 1: Home Flagship Exam Spotlight ---------- */
function renderHeroSpotlight() {
  const container = $("#heroSpotlight");
  const flagship = state.exams.completed?.[0];
  if (!container || !flagship) return;

  const totalPairs = state.exams.completed?.length || 1;
  const pPg = flagship.printPages ? `打印 ${flagship.printPages} 页` : "";
  const sPg = flagship.solPages || flagship.pages ? `解析 ${flagship.solPages || flagship.pages} 页` : "";
  const meta = [pPg, sPg, `共 ${totalPairs} 套双卷已上线 main`].filter(Boolean).join(" · ");

  container.innerHTML = `
    <button class="spotlight-link" type="button" data-open-exam="${esc(flagship.id)}" data-exam-mode="sol">
      <div class="spotlight-copy">
        <span class="spotlight-kicker">v2.1 双卷配套上线 · 点击在线阅读</span>
        <strong class="spotlight-title">${esc(flagship.title)}</strong>
        <span class="spotlight-meta">${esc(meta)}</span>
      </div>
      <span class="spotlight-arrow" aria-hidden="true">
        ${icon("arrowRight", "icon-sm")}
      </span>
    </button>
  `;
}

function openExamInReader(examId, mode = "sol") {
  const exam = state.exams.completed?.find((x) => x.id === examId) || state.exams.completed?.[0];
  if (!exam) return;
  const repoObj = findRepo(exam.repo);
  const makeObj = (m) => {
    const isPrint = m === "print" && exam.printRawUrl;
    const rawUrl = isPrint ? exam.printRawUrl : exam.solRawUrl || exam.rawUrl || exam.url;
    const viewUrl = isPrint ? exam.printUrl : exam.solUrl || exam.url;
    const path = isPrint ? exam.printPath : exam.solPath || exam.path || `${exam.title}.pdf`;
    const sizeKB = isPrint ? exam.printSizeKB : exam.solSizeKB || exam.sizeKB || 0;
    const suffix = isPrint ? "试题打印版" : "参考答案与详细解析";
    return {
      name: `${exam.title} · ${suffix}.pdf`,
      path,
      repo: exam.repo,
      repoTitle: repoObj?.title || exam.course || exam.repo,
      grade: exam.grade,
      ext: "pdf",
      size: Number(sizeKB) * 1024,
      rawUrl,
      viewUrl,
    };
  };
  const primary = makeObj(mode);
  const companion = exam.printRawUrl && exam.solRawUrl ? makeObj(mode === "print" ? "sol" : "print") : null;
  const rest = getRepoFiles(exam.repo).filter(
    (f) => f.rawUrl !== primary.rawUrl && (!companion || f.rawUrl !== companion.rawUrl)
  );
  const siblings = [primary, ...(companion ? [companion] : []), ...rest.slice(0, 22)];
  openInReader(primary, siblings);
}

/* ---------- VIEW 2: Full-Screen Course & Folder Explorer ---------- */
function renderFileTableAndCards({ tbody, cardList, files, relativeToDir = "", showRepoCol = true }) {
  if (tbody) {
    tbody.innerHTML = files
      .map(
        (f, idx) => `
      <tr>
        <td>
          <div class="file-cell">
            <button type="button" class="file-name-btn" data-read-idx="${idx}">${esc(f.name)}</button>
            ${formatFileDirLabel(f, relativeToDir)}
          </div>
        </td>
        ${
          showRepoCol
            ? `<td>
                <div class="file-repo-cell">
                  <span class="${gradeChipClass(f.grade)}">${esc(f.grade)}</span>
                  <span class="file-repo-title">${esc(f.repoTitle)}</span>
                </div>
              </td>`
            : `<td><span class="file-repo-title">${esc(f.repoTitle)}</span></td>`
        }
        <td><span class="ext-badge">${esc(f.ext)}</span></td>
        <td class="file-size-cell">${fmtBytes(f.size)}</td>
        <td class="col-actions">
          <div class="file-actions">
            <button type="button" class="btn-subtle btn-sm" data-read-idx="${idx}">
              ${icon("eye", "icon-xs")}
              <span>在线阅读</span>
            </button>
            ${
              f.ext === "project"
                ? `<a class="btn-soft btn-sm" href="${esc(f.viewUrl)}" target="_blank" rel="noreferrer">GitHub ${icon("external", "icon-xs")}</a>`
                : `<a class="btn-soft btn-sm" href="${esc(f.rawUrl)}" target="_blank" rel="noreferrer" download>
                    ${icon("download", "icon-xs")}
                    <span>下载</span>
                  </a>`
            }
          </div>
        </td>
      </tr>`
      )
      .join("");
  }

  if (cardList) {
    cardList.innerHTML = files
      .map(
        (f, idx) => `
      <article class="file-card">
        <div class="file-card-top">
          <div class="file-card-repo">
            <span class="${gradeChipClass(f.grade)}">${esc(f.grade)}</span>
            <span class="file-card-repo-name">${esc(f.repoTitle)}</span>
          </div>
          <div class="file-card-meta">
            <span class="ext-badge">${esc(f.ext)}</span>
            <span>${fmtBytes(f.size)}</span>
          </div>
        </div>
        <button type="button" class="file-name-btn" data-read-idx="${idx}">${esc(f.name)}</button>
        ${formatFileDirLabel(f, relativeToDir)}
        <div class="file-card-actions${f.ext === "project" ? " is-single" : ""}">
          <button type="button" class="btn-subtle btn-sm" data-read-idx="${idx}">
            ${icon("eye", "icon-xs")}
            <span>在线阅读</span>
          </button>
          ${
            f.ext === "project"
              ? ""
              : `<a class="btn-soft btn-sm" href="${esc(f.rawUrl)}" target="_blank" rel="noreferrer" download>
                  ${icon("download", "icon-xs")}
                  <span>下载原文件</span>
                </a>`
          }
        </div>
      </article>`
      )
      .join("");
  }
}

let lastExplorerShownFiles = [];

function renderExplorer() {
  const crumbEl = $("#explorerBreadcrumb");
  const badgesEl = $("#explorerBadges");
  const titleEl = $("#explorerTitle");
  const metaEl = $("#explorerMeta");
  const actionsEl = $("#explorerActions");
  const releasesWrap = $("#explorerReleasesWrap");
  const releasesEl = $("#explorerReleases");
  const backUpBtn = $("#explorerBackUpBtn");
  const foldersWrap = $("#explorerFoldersWrap");
  const foldersGrid = $("#explorerFoldersGrid");
  const filesWrap = $("#explorerFilesWrap");
  const fileCountEl = $("#explorerFileCount");
  const tbody = $("#explorerFileTableBody");
  const cardList = $("#explorerFileCardList");
  const emptyEl = $("#explorerEmpty");

  const q = state.explorerQuery.trim().toLowerCase();
  const repoObj = state.explorerRepo ? findRepo(state.explorerRepo) : null;
  const activeGrade = repoObj ? repoObj.grade : state.explorerGrade;
  const gradeMeta = GRADE_GROUPS.find((g) => g.key === activeGrade);

  // 1. Clickable Breadcrumb
  if (crumbEl) {
    const parts = [];
    if (!activeGrade && !repoObj) {
      parts.push(`<span class="crumb-current">全部课程目录</span>`);
    } else {
      parts.push(`<button type="button" class="crumb-btn" data-crumb-all="1">全部课程</button>`);
      if (activeGrade) {
        parts.push(`<span class="crumb-sep">${icon("chevronRight", "icon-xs")}</span>`);
        if (!repoObj) {
          parts.push(`<span class="crumb-current">${esc(gradeMeta?.label || activeGrade)}</span>`);
        } else {
          parts.push(`<button type="button" class="crumb-btn" data-crumb-grade="${esc(activeGrade)}">${esc(gradeMeta?.label || activeGrade)}</button>`);
        }
      }
      if (repoObj) {
        parts.push(`<span class="crumb-sep">${icon("chevronRight", "icon-xs")}</span>`);
        if (!state.explorerDir) {
          parts.push(`<span class="crumb-current">${esc(repoObj.title)}</span>`);
        } else {
          parts.push(`<button type="button" class="crumb-btn" data-crumb-repo="${esc(repoObj.name)}">${esc(repoObj.title)}</button>`);
          parts.push(`<span class="crumb-sep">${icon("chevronRight", "icon-xs")}</span>`);
          parts.push(`<span class="crumb-current">${esc(state.explorerDir)}</span>`);
        }
      }
    }
    crumbEl.innerHTML = parts.join("");
  }

  if (backUpBtn) {
    backUpBtn.hidden = !repoObj && !activeGrade;
  }

  // 2. LEVEL 0: All Courses or Grade Directory Grid
  if (!repoObj) {
    if (releasesWrap) releasesWrap.hidden = true;

    const scopedRepos = state.resources.filter((r) => {
      if (activeGrade && r.grade !== activeGrade) return false;
      if (!q) return true;
      const hay = [r.name, r.title, r.description, r.grade, r.type, ...(r.tags || [])].join(" ").toLowerCase();
      return hay.includes(q);
    });

    if (badgesEl) {
      badgesEl.innerHTML = activeGrade
        ? `<span class="${gradeChipClass(activeGrade)}">${esc(activeGrade)}</span><span class="chip chip-neutral">${scopedRepos.length} 个目录</span>`
        : `<span class="chip">全部 4 个年级分区</span><span class="chip chip-neutral">${scopedRepos.length} 个课程目录</span>`;
    }
    if (titleEl) {
      titleEl.textContent = activeGrade ? `${gradeMeta?.label || activeGrade}` : "全部课程目录";
    }
    if (metaEl) {
      metaEl.textContent = "点击任意课程卡片进入该科目录，左侧目录树也会同步展开对应文件夹。";
    }
    if (actionsEl) {
      actionsEl.innerHTML = GRADE_GROUPS.map(
        (g) =>
          `<button type="button" class="pill${activeGrade === g.key ? " is-active" : ""}" data-crumb-grade="${esc(g.key)}">${esc(g.key)}</button>`
      ).join("") +
        (activeGrade ? `<button type="button" class="pill" data-crumb-all="1">看全部</button>` : "");
    }

    if (foldersWrap && foldersGrid) {
      foldersWrap.hidden = scopedRepos.length === 0;
      foldersGrid.innerHTML = scopedRepos
        .map(
          (r) => `
        <button
          type="button"
          class="explorer-folder-card glass-interactive"
          data-open-repo="${esc(r.name)}"
          data-spotlight
        >
          <div class="explorer-folder-top">
            <span class="explorer-folder-icon${r.grade === "专题" ? " explorer-folder-icon--gold" : ""}">${icon("folder", "icon-sm")}</span>
            <div class="chips">
              <span class="${gradeChipClass(r.grade)}">${esc(r.grade)}</span>
              ${r.hasReleases ? `<span class="chip chip-gold">Release</span>` : ""}
            </div>
          </div>
          <strong>${esc(r.title)}</strong>
          <p class="explorer-folder-desc">${esc(r.description)}</p>
          <div class="explorer-folder-meta">
            <span>${r.fileCount} 文件 · ${fmtBytes(r.totalBytes)}</span>
            <span>${(r.topDirs || []).length > 0 ? `${r.topDirs.length} 子目录` : "直接看文件"}</span>
          </div>
        </button>`
        )
        .join("");
    }

    // Show matching files below ONLY if searching or filtering exam-only
    const showFilesHere = Boolean(q) || state.explorerExamOnly;
    if (filesWrap) filesWrap.hidden = !showFilesHere;
    if (showFilesHere) {
      const matchedFiles = state.files.filter((f) => {
        if (activeGrade && f.grade !== activeGrade) return false;
        if (state.explorerExamOnly && !f.exam && !f.answered) return false;
        if (!q) return true;
        return `${f.name} ${f.path} ${f.repoTitle} ${f.repo}`.toLowerCase().includes(q);
      });
      lastExplorerShownFiles = matchedFiles.slice(0, state.explorerFileLimit);
      if (fileCountEl) {
        fileCountEl.textContent = `匹配到 ${matchedFiles.length} 份文件（显示前 ${lastExplorerShownFiles.length} 份）`;
      }
      if (emptyEl) emptyEl.hidden = lastExplorerShownFiles.length > 0;
      renderFileTableAndCards({ tbody, cardList, files: lastExplorerShownFiles });
    }
    return;
  }

  // 3. LEVEL 1 (Repo Root) or LEVEL 2 (Inside Subfolder)
  const dir = state.explorerDir;
  const dirObj = dir ? (repoObj.topDirs || []).find((d) => d.name === dir) : null;

  if (badgesEl) {
    badgesEl.innerHTML = `
      <span class="${gradeChipClass(repoObj.grade)}">${esc(repoObj.grade)}</span>
      <span class="chip chip-neutral">${esc(repoObj.type)}</span>
      ${repoObj.hasReleases ? `<span class="chip chip-gold">含大文件 Release</span>` : ""}
    `;
  }
  if (titleEl) {
    titleEl.textContent = dir ? `${repoObj.title} · ${dir}` : repoObj.title;
  }
  if (metaEl) {
    metaEl.textContent = dir && dirObj
      ? `${dirObj.count} 份文件 · ${fmtBytes(dirObj.bytes)} · 所属仓库 AIAADC/${repoObj.name}`
      : `${repoObj.description}（${repoObj.fileCount} 文件 · ${fmtBytes(repoObj.totalBytes)}）`;
  }

  if (actionsEl) {
    const dlUrl = repoObj.mirrorUrl || repoObj.zipUrl;
    const ghTargetUrl = dirObj?.url || repoObj.githubUrl;
    actionsEl.innerHTML = `
      <a class="btn-primary btn-sm" href="${esc(dlUrl)}" target="_blank" rel="noreferrer">
        ${icon("download", "icon-xs")}
        <span>下载整仓 ZIP</span>
      </a>
      <a class="btn-soft btn-sm" href="${esc(ghTargetUrl)}" target="_blank" rel="noreferrer">
        <span>去 GitHub</span>
        ${icon("external", "icon-xs")}
      </a>
      <button type="button" class="btn-subtle btn-sm" data-upload-for="${esc(repoObj.name)}" data-upload-dir="${esc(dir)}">
        ${icon("upload", "icon-xs")}
        <span>补充该课资料</span>
      </button>
    `;
  }

  // Releases bar (shown at repo root when repo has releases)
  if (releasesWrap && releasesEl) {
    const showRel = !dir && (repoObj.releases || []).length > 0;
    releasesWrap.hidden = !showRel;
    if (showRel) {
      releasesEl.innerHTML = repoObj.releases
        .map(
          (rel) => `
        <a class="release-pill" href="${esc(rel.url)}" target="_blank" rel="noreferrer">
          ${icon("package", "icon-xs")}
          <span>${esc(rel.name || rel.tag)}</span>
          ${icon("external", "icon-xs")}
        </a>`
        )
        .join("");
    }
  }

  // Subfolder cards (at Repo Root show topDirs; inside Dir show immediate nested subdirs if any)
  let folderCards = [];
  if (!dir) {
    folderCards = (repoObj.topDirs || [])
      .filter((d) => !q || d.name.toLowerCase().includes(q))
      .map((d) => ({
        name: d.name,
        targetDir: d.name,
        count: d.count,
        bytes: d.bytes,
      }));
  } else {
    const subMap = new Map();
    for (const f of getRepoFiles(repoObj.name, dir)) {
      const rel = f.path.startsWith(`${dir}/`) ? f.path.slice(dir.length + 1) : "";
      if (rel.includes("/")) {
        const sub = rel.slice(0, rel.indexOf("/"));
        const entry = subMap.get(sub) || { name: sub, targetDir: `${dir}/${sub}`, count: 0, bytes: 0 };
        entry.count += 1;
        entry.bytes += Number(f.size || 0);
        subMap.set(sub, entry);
      }
    }
    folderCards = Array.from(subMap.values()).filter((d) => !q || d.name.toLowerCase().includes(q));
  }

  if (foldersWrap && foldersGrid) {
    foldersWrap.hidden = folderCards.length === 0;
    foldersGrid.innerHTML = folderCards
      .map(
        (d) => `
      <button
        type="button"
        class="explorer-folder-card glass-interactive"
        data-open-repo="${esc(repoObj.name)}"
        data-open-dir="${esc(d.targetDir)}"
        data-spotlight
      >
        <div class="explorer-folder-top">
          <span class="explorer-folder-icon">${icon("folder", "icon-sm")}</span>
          <span class="count-badge">${d.count} 文件</span>
        </div>
        <strong>${esc(d.name)}</strong>
        <div class="explorer-folder-meta">
          <span>${d.bytes ? fmtBytes(d.bytes) : "文件夹"}</span>
          <span>进入目录 ${icon("arrowRight", "icon-xs")}</span>
        </div>
      </button>`
      )
      .join("");
  }

  // Files inside this Repo / Folder
  const rawFiles = getRepoFiles(repoObj.name, dir);
  const filteredFiles = rawFiles.filter((f) => {
    if (state.explorerExamOnly && !f.exam && !f.answered) return false;
    if (!q) return true;
    return `${f.name} ${f.path}`.toLowerCase().includes(q);
  });

  lastExplorerShownFiles = filteredFiles.slice(0, state.explorerFileLimit);
  if (filesWrap) filesWrap.hidden = false;
  if (fileCountEl) {
    fileCountEl.textContent = dir
      ? `「${dir}」共 ${filteredFiles.length} 份可在线阅读文件`
      : `本仓共 ${filteredFiles.length} 份可检索文件${filteredFiles.length > lastExplorerShownFiles.length ? `（显示前 ${lastExplorerShownFiles.length} 份）` : ""}`;
  }

  if (emptyEl) {
    emptyEl.hidden = lastExplorerShownFiles.length > 0;
    if (lastExplorerShownFiles.length === 0) {
      emptyEl.innerHTML = `
        <p>${q || state.explorerExamOnly ? "当前筛选条件下没有匹配文件，试试清空关键词。" : "该目录包含非文档类资源或待索引文件，可直接前往 GitHub 查看全部内容。"}</p>
        ${dirObj?.url || repoObj.githubUrl ? `<a class="btn-soft btn-sm" href="${esc(dirObj?.url || repoObj.githubUrl)}" target="_blank" rel="noreferrer">在 GitHub 浏览该目录</a>` : ""}
      `;
    }
  }

  renderFileTableAndCards({
    tbody,
    cardList,
    files: lastExplorerShownFiles,
    relativeToDir: dir,
    showRepoCol: false,
  });
}

/* ---------- VIEW 4: Exams Showcase (77 v2.1 Dual-PDF Pairs) ---------- */
function renderExams() {
  const { completed = [], batchesInProgress = [], summary = null } = state.exams;
  const badge = $("#examUpdatedBadge");
  if (badge) {
    const totalPdfs = summary?.pdfs || completed.length * 2;
    const totalPages = summary?.pages ? `${Number(summary.pages).toLocaleString()} 页` : "";
    badge.textContent = [`${completed.length} 套 / ${totalPdfs} 份已上线`, totalPages].filter(Boolean).join(" · ");
  }
  if ($("#badgeExams")) $("#badgeExams").textContent = String(completed.length);

  // Refresh grade filter pill counts
  const gradeCounts = { 全部: completed.length, 大一: 0, 大二: 0, 大三: 0 };
  completed.forEach((x) => {
    if (x.grade in gradeCounts) gradeCounts[x.grade] += 1;
  });
  $$("#examGradeFilters .pill[data-exam-grade]").forEach((btn) => {
    const g = btn.dataset.examGrade || "全部";
    btn.textContent = `${g} ${gradeCounts[g] ?? 0}`;
    btn.classList.toggle("is-active", state.examGrade === g);
  });

  const batchesGrid = $("#examBatchesGrid");
  if (batchesGrid && batchesGrid.dataset.rendered !== String(batchesInProgress.length)) {
    batchesGrid.dataset.rendered = String(batchesInProgress.length);
    batchesGrid.innerHTML = batchesInProgress
      .map((b) => {
        const isDone = /上线|PASS|完成/.test(b.status || "");
        return `
      <article class="batch-card ${isDone ? "batch-card--done" : ""}" data-spotlight>
        <div class="batch-card-top">
          <span class="${gradeChipClass(b.grade)}">${esc(b.grade)}</span>
          <span class="batch-status"><span class="batch-status-dot" aria-hidden="true"></span>${esc(b.status)}</span>
        </div>
        <h4>${esc(b.title)}</h4>
        <p>${esc(b.desc)}</p>
        <div class="batch-rail" aria-hidden="true"><span class="batch-rail-fill"></span></div>
      </article>`;
      })
      .join("");
  }

  const q = (state.examQuery || "").trim().toLowerCase();
  const filtered = completed.filter((item) => {
    if (state.examGrade !== "全部" && item.grade !== state.examGrade) return false;
    if (!q) return true;
    const hay = `${item.title} ${item.course} ${item.grade} ${item.repo} ${item.subtitle || ""}`.toLowerCase();
    return hay.includes(q);
  });

  if ($("#examResultCount")) {
    $("#examResultCount").textContent = `${filtered.length} 套 · ${filtered.length * 2} 份 PDF`;
  }

  const completedGrid = $("#examCompletedGrid");
  const emptyEl = $("#examEmptyState");
  if (emptyEl) emptyEl.hidden = filtered.length > 0;
  if (completedGrid) {
    completedGrid.innerHTML = filtered
      .map((item) => {
        const pPg = item.printPages || 0;
        const sPg = item.solPages || item.pages || 0;
        const pKB = item.printSizeKB ? `${item.printSizeKB} KB` : "";
        const sMB = item.solSizeKB ? `${(item.solSizeKB / 1024).toFixed(2)} MB` : "";
        return `
      <article class="exam-pair-card ${item.featured ? "exam-pair-card--featured" : ""}" data-spotlight="${item.featured ? "gold" : ""}">
        <div class="exam-pair-top">
          <div class="chips">
            <span class="${gradeChipClass(item.grade)}">${esc(item.grade)}</span>
            <span class="chip chip-neutral">${esc(item.course)}</span>
            ${item.featured ? '<span class="chip chip-gold">旗舰推荐</span>' : ""}
          </div>
          <span class="exam-pair-pages tabular-nums">打印 ${pPg}p · 解析 ${sPg}p</span>
        </div>
        <h3>${esc(item.title)}</h3>
        <p class="exam-pair-sub">${esc(item.subtitle)}</p>
        <div class="exam-pair-actions">
          <button class="btn-primary btn-sm" type="button" data-open-exam="${esc(item.id)}" data-exam-mode="sol">
            ${icon("eye", "icon-xs")}
            <span>在线读解析</span>
          </button>
          <button class="btn-soft btn-sm" type="button" data-open-exam="${esc(item.id)}" data-exam-mode="print">
            ${icon("file", "icon-xs")}
            <span>空白打印卷</span>
          </button>
          <div class="exam-pair-links">
            ${item.printRawUrl ? `<a class="exam-dl-link" href="${esc(item.printRawUrl)}" target="_blank" rel="noreferrer" download title="下载空白打印版（${esc(pKB)}）">${icon("download", "icon-xs")}<span>打印版</span></a>` : ""}
            ${item.solRawUrl ? `<a class="exam-dl-link" href="${esc(item.solRawUrl)}" target="_blank" rel="noreferrer" download title="下载参考答案解析（${esc(sMB)}）">${icon("download", "icon-xs")}<span>解析版</span></a>` : ""}
            <button class="exam-dl-link" type="button" data-open-repo="${esc(item.repo)}" data-open-dir="${esc(item.dir || "")}" title="打开所在文件夹">${icon("folder", "icon-xs")}<span>目录</span></button>
          </div>
        </div>
      </article>`;
      })
      .join("");
  }
}

/* ---------- VIEW 5: Global All-Files Lookup ---------- */
let lastGlobalShownFiles = [];

function getFilteredGlobalFiles() {
  const q = state.fileQuery.trim().toLowerCase();
  return state.files.filter((f) => {
    if (state.fileExt === "all" && f.ext === "tex" && !q.includes("tex")) return false;
    if (state.examOnly && !f.exam && !f.answered) return false;
    if (state.fileExt === "ppt" && !["ppt", "pptx"].includes(f.ext)) return false;
    else if (state.fileExt === "doc" && !["doc", "docx"].includes(f.ext)) return false;
    else if (!["all", "ppt", "doc"].includes(state.fileExt) && f.ext !== state.fileExt) return false;
    if (!q) return true;
    return `${f.name} ${f.path} ${f.repoTitle} ${f.repo} ${f.grade}`.toLowerCase().includes(q);
  });
}

function renderFiles() {
  const items = getFilteredGlobalFiles();
  lastGlobalShownFiles = items.slice(0, state.fileLimit);

  if ($("#fileResultCount")) {
    $("#fileResultCount").textContent = `共匹配 ${items.length.toLocaleString("zh-CN")} 份文件（当前显示 ${lastGlobalShownFiles.length} 份）`;
  }
  if ($("#fileEmptyState")) $("#fileEmptyState").hidden = items.length > 0;
  if ($("#fileLoadMore")) $("#fileLoadMore").hidden = items.length <= state.fileLimit;

  renderFileTableAndCards({
    tbody: $("#fileTableBody"),
    cardList: $("#fileCardList"),
    files: lastGlobalShownFiles,
    showRepoCol: true,
  });
}

/* ---------- Global Live Search Popover (#searchPopover) ---------- */
function closeSearchPopover() {
  const pop = $("#searchPopover");
  const input = $("#globalSearchInput");
  if (pop) pop.hidden = true;
  if (input) input.setAttribute("aria-expanded", "false");
  state.popoverIndex = -1;
}

function searchReposQuick(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return state.resources
    .map((r) => {
      const title = String(r.title || "").toLowerCase();
      const name = String(r.name || "").toLowerCase();
      const hay = [r.name, r.title, r.description, r.grade, r.type, ...(r.tags || [])].join(" ").toLowerCase();
      if (!hay.includes(q)) return null;
      let score = 1;
      if (title === q || name === q) score += 10;
      else if (title.startsWith(q) || name.startsWith(q)) score += 6;
      else if (title.includes(q) || name.includes(q)) score += 4;
      score += Math.min(r.stars || 0, 40) * 0.02;
      return { r, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.r);
}

function searchFilesQuick(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const matches = [];
  for (const f of state.files) {
    const name = String(f.name || "").toLowerCase();
    const hay = `${f.name} ${f.path} ${f.repoTitle} ${f.repo} ${f.grade}`.toLowerCase();
    if (!hay.includes(q)) continue;
    let score = 1;
    if (name.includes(q)) score += 5;
    if (f.exam || f.answered) score += 1.5;
    matches.push({ f, score });
  }
  matches.sort((a, b) => b.score - a.score);
  return matches.map((x) => x.f);
}

let lastPopoverFiles = [];

function renderSearchPopover(query) {
  const pop = $("#searchPopover");
  const input = $("#globalSearchInput");
  const clearBtn = $("#globalSearchClear");
  const q = query.trim();

  if (clearBtn) clearBtn.hidden = !q;
  if (!pop || !q) {
    closeSearchPopover();
    return;
  }

  const repoMatches = searchReposQuick(q);
  const fileMatches = searchFilesQuick(q);
  const topRepos = repoMatches.slice(0, 4);
  lastPopoverFiles = fileMatches.slice(0, 5);

  const reposWrap = $("#searchPopoverReposWrap");
  const reposList = $("#searchPopoverRepos");
  const filesWrap = $("#searchPopoverFilesWrap");
  const filesList = $("#searchPopoverFiles");
  const emptyEl = $("#searchPopoverEmpty");
  const footerEl = $("#searchPopoverFooter");

  if (reposWrap && reposList) {
    reposWrap.hidden = topRepos.length === 0;
    reposList.innerHTML = topRepos
      .map(
        (r) => `
      <button type="button" class="popover-item" role="option" data-popover-repo="${esc(r.name)}">
        <span class="popover-item-main">
          <span class="popover-item-icon">${icon("folder", "icon-sm")}</span>
          <span class="popover-item-text">
            <strong>${esc(r.title)}</strong>
            <small>${esc(r.name)} · ${r.fileCount} 文件</small>
          </span>
        </span>
        <span class="popover-item-meta">
          <span class="${gradeChipClass(r.grade)}">${esc(r.grade)}</span>
        </span>
      </button>`
      )
      .join("");
  }

  if (filesWrap && filesList) {
    filesWrap.hidden = lastPopoverFiles.length === 0;
    filesList.innerHTML = lastPopoverFiles
      .map(
        (f, idx) => `
      <button type="button" class="popover-item" role="option" data-popover-file-idx="${idx}">
        <span class="popover-item-main">
          <span class="popover-item-icon">${icon("file", "icon-sm")}</span>
          <span class="popover-item-text">
            <strong>${esc(f.name)}</strong>
            <small>${esc(f.repoTitle)}${f.path && f.path !== f.name && f.path.includes("/") ? ` · ${esc(f.path.slice(0, f.path.lastIndexOf("/")))}/` : " · 根目录"}</small>
          </span>
        </span>
        <span class="popover-item-meta">
          <span class="ext-badge">${esc(f.ext)}</span>
          <span>${fmtBytes(f.size)}</span>
        </span>
      </button>`
      )
      .join("");
  }

  const totalMatches = topRepos.length + lastPopoverFiles.length;
  if (emptyEl) emptyEl.hidden = totalMatches > 0;
  if (footerEl) {
    footerEl.hidden = totalMatches === 0;
    footerEl.innerHTML = `
      <button type="button" class="popover-jump-btn" data-popover-jump="explorer">
        <span>在课程目录查看（${repoMatches.length}）</span>
        ${icon("arrowRight", "icon-xs")}
      </button>
      <button type="button" class="popover-jump-btn" data-popover-jump="files">
        <span>在全库文件查看（${fileMatches.length}）</span>
        ${icon("arrowRight", "icon-xs")}
      </button>
    `;
  }

  state.popoverIndex = -1;
  pop.hidden = false;
  if (input) input.setAttribute("aria-expanded", "true");
}

function movePopoverHighlight(delta) {
  const pop = $("#searchPopover");
  if (!pop || pop.hidden) return false;
  const items = $$("#searchPopover .popover-item");
  if (!items.length) return false;

  state.popoverIndex = (state.popoverIndex + delta + items.length) % items.length;
  items.forEach((el, idx) => {
    const active = idx === state.popoverIndex;
    el.classList.toggle("is-highlighted", active);
    if (active) el.scrollIntoView({ block: "nearest" });
  });
  return true;
}

/* ---------- VIEW 6: Public Campus Sticky-Note Wall (#view-wall) ---------- */
function loadWallState() {
  try {
    const saved = JSON.parse(localStorage.getItem(WALL_STORAGE_KEY) || "null");
    state.wallNotes = Array.isArray(saved) && saved.length ? saved : SEED_WALL_NOTES.map((x) => ({ ...x }));
  } catch {
    state.wallNotes = SEED_WALL_NOTES.map((x) => ({ ...x }));
  }

  try {
    const liked = JSON.parse(localStorage.getItem(WALL_LIKES_KEY) || "[]");
    state.wallLikes = new Set(Array.isArray(liked) ? liked : []);
  } catch {
    state.wallLikes = new Set();
  }
}

function saveWallState() {
  try {
    localStorage.setItem(WALL_STORAGE_KEY, JSON.stringify(state.wallNotes));
    localStorage.setItem(WALL_LIKES_KEY, JSON.stringify(Array.from(state.wallLikes)));
  } catch {
    // ignore quota error
  }
}

async function syncPublicWallNotesOnce() {
  if (state.wallSyncedRemote) return;
  state.wallSyncedRemote = true;
  const statusEl = $("#wallSyncStatus");
  const wallCfg = SITE_CONFIG.wall;
  if (!wallCfg?.repo || !wallCfg?.label) return;

  const cacheKey = "aiaadc-wall-gh-cache-v4";
  try {
    const cached = sessionStorage.getItem(cacheKey);
    let issues = null;
    if (cached) {
      issues = JSON.parse(cached);
    } else {
      const apiUrl = wallCfg.apiBase
        ? wallCfg.apiBase
        : `https://api.github.com/repos/${SITE_CONFIG.org}/${wallCfg.repo}/issues?labels=${encodeURIComponent(wallCfg.label)}&state=open&per_page=20`;
      const res = await fetch(apiUrl, { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) return;
      issues = await res.json();
      sessionStorage.setItem(cacheKey, JSON.stringify(issues));
    }

    if (Array.isArray(issues) && issues.length > 0) {
      const existingIds = new Set(state.wallNotes.map((n) => n.id));
      const colors = ["lavender", "cream", "mint", "blush", "sky"];
      for (const issue of issues) {
        const id = `gh-${issue.number}`;
        if (existingIds.has(id)) continue;
        const m = String(issue.title || "").match(/^\[(.+?)\]\s*(.*)$/);
        const tag = m?.[1] || "学习感悟";
        const content = (issue.body || m?.[2] || issue.title || "").trim().slice(0, 360);
        state.wallNotes.unshift({
          id,
          tag,
          color: colors[issue.number % colors.length],
          author: `@${issue.user?.login || "GitHub同学"}`,
          content,
          date: String(issue.created_at || "").slice(0, 10) || "2026-12-25",
          likes: Number(issue.reactions?.["+1"] || 0),
          tilt: ((issue.number % 5) - 2) * 0.45,
        });
      }
      renderWall();
    }
    if (statusEl) statusEl.textContent = "已同步 GitHub 公开便签";
  } catch {
    // offline or rate-limited — stay quiet with local wall
  }
}

function renderWall() {
  const grid = $("#stickyWallGrid");
  if (!grid) return;

  const filtered =
    state.wallTag === "all"
      ? state.wallNotes
      : state.wallNotes.filter((n) => n.tag === state.wallTag);

  if ($("#badgeWall")) $("#badgeWall").textContent = String(state.wallNotes.length);

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-card" style="grid-column:1/-1"><p>这个分类还没有便签，点右上角「贴一张便签」写下第一条吧。</p></div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((n) => {
      const liked = state.wallLikes.has(n.id);
      const tilt = typeof n.tilt === "number" ? `${n.tilt}deg` : "0deg";
      return `
      <article class="sticky-note sticky-note--${esc(n.color || "lavender")}" style="--tilt:${tilt}">
        <div class="sticky-note-head">
          <span class="sticky-note-tag">${esc(n.tag)}</span>
          <span class="sticky-note-date">${esc(n.date)}</span>
        </div>
        <p class="sticky-note-body">${esc(n.content)}</p>
        <div class="sticky-note-foot">
          <span class="sticky-note-author">${esc(n.author)}</span>
          <button type="button" class="like-btn${liked ? " is-liked" : ""}" data-like-note="${esc(n.id)}" aria-pressed="${String(liked)}">
            ${icon(liked ? "heartFilled" : "heart", "icon-xs")}
            <span>${n.likes || 0}</span>
          </button>
        </div>
      </article>`;
    })
    .join("");
}

function openNoteModal() {
  if ($("#noteModalBackdrop")) $("#noteModalBackdrop").hidden = false;
  if ($("#noteModal")) $("#noteModal").hidden = false;
  syncBodyScrollLock();
  $("#noteContentInput")?.focus();
}

function closeNoteModal() {
  if ($("#noteModalBackdrop")) $("#noteModalBackdrop").hidden = true;
  if ($("#noteModal")) $("#noteModal").hidden = true;
  syncBodyScrollLock();
}

/* ---------- VIEW 7: Student Upload + Admin Login & Review Workbench ---------- */
function loadSubmissionsAndAdmin() {
  try {
    const saved = JSON.parse(localStorage.getItem(SUBMISSIONS_STORAGE_KEY) || "null");
    state.submissions =
      Array.isArray(saved) && saved.length ? saved : SEED_ADMIN_SUBMISSIONS.map((x) => ({ ...x }));
  } catch {
    state.submissions = SEED_ADMIN_SUBMISSIONS.map((x) => ({ ...x }));
  }

  try {
    const sess = JSON.parse(sessionStorage.getItem(ADMIN_SESSION_KEY) || "null");
    if (sess?.identity) state.adminSession = sess;
  } catch {
    state.adminSession = null;
  }
}

function saveSubmissions() {
  try {
    // Strip transient blob URLs before saving to localStorage; keep live object URLs in memory
    const serializable = state.submissions.map((s) => ({
      ...s,
      rawUrl: String(s.rawUrl || "").startsWith("blob:") ? "" : s.rawUrl,
    }));
    localStorage.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // ignore storage quota errors
  }
}

function setUploadTab(tab) {
  state.uploadTab = tab === "admin" ? "admin" : "student";
  $$("[data-upload-tab]").forEach((btn) => {
    const active = btn.dataset.uploadTab === state.uploadTab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  if ($("#uploadStudentPanel")) $("#uploadStudentPanel").hidden = state.uploadTab !== "student";
  if ($("#uploadAdminPanel")) $("#uploadAdminPanel").hidden = state.uploadTab !== "admin";
  if (state.uploadTab === "admin") renderAdminWorkbench();
}

function populateUploadReposForGrade(grade, preferredRepo = "") {
  const repoSel = $("#uploadRepoSelect");
  if (!repoSel) return;
  const list = state.resources.filter(
    (r) => r.grade === grade && !["aiaadc-resource-site", ".github"].includes(r.name)
  );
  repoSel.innerHTML = list
    .map((r) => `<option value="${esc(r.name)}">${esc(r.title)} (${esc(r.name)})</option>`)
    .join("");
  if (preferredRepo && list.some((r) => r.name === preferredRepo)) {
    repoSel.value = preferredRepo;
  }
  populateUploadFoldersForRepo(repoSel.value);
}

function populateUploadFoldersForRepo(repoName, preferredDir = "") {
  const folderSel = $("#uploadFolderSelect");
  if (!folderSel) return;
  const r = findRepo(repoName);
  const dirs = r?.topDirs || [];
  const opts = [
    ...dirs.map((d) => `<option value="${esc(d.name)}">${esc(d.name)}/ (${d.count} 文件)</option>`),
    `<option value="">（仓库根目录）</option>`,
  ];
  folderSel.innerHTML = opts.join("");
  if (preferredDir && dirs.some((d) => d.name === preferredDir)) {
    folderSel.value = preferredDir;
  }
  updateUploadPreview();
}

function updateUploadPreview() {
  const repoSel = $("#uploadRepoSelect");
  const folderSel = $("#uploadFolderSelect");
  if (!repoSel) return;

  const repoName = repoSel.value || "Resources-for-freshman-in-AIA";
  const r = findRepo(repoName);
  const ghBase = r?.githubUrl || `https://github.com/${SITE_CONFIG.org}/${repoName}`;
  const realGhRepo = ghBase.replace(/^https:\/\/github\.com\/[^/]+\//i, "") || repoName;

  const customPath = $("#uploadCustomPath")?.value.trim() || "";
  const selectedFolder = folderSel?.value || "";
  const targetPath = customPath
    ? customPath.endsWith("/")
      ? customPath
      : `${customPath}/`
    : selectedFolder
      ? `${selectedFolder}/`
      : "（根目录）";

  const author = $("#uploadAuthorInput")?.value.trim() || "匿名 / 待补充";
  const note = $("#uploadNoteInput")?.value.trim() || "课程资料补充（请注明年份/版本）";
  const fileNames = state.stagedFiles.map((f) => f.name).join("、");

  if ($("#uploadTargetName")) $("#uploadTargetName").textContent = `${realGhRepo}${r?.title ? ` · ${r.title}` : ""}`;
  if ($("#uploadTargetPath")) $("#uploadTargetPath").textContent = targetPath;
  if ($("#uploadWebBtn")) $("#uploadWebBtn").href = r?.uploadUrl || `${ghBase}/upload/main`;
  if ($("#uploadIssueBtn")) {
    const issueBase = r?.issuesUrl || `${ghBase}/issues/new`;
    $("#uploadIssueBtn").href = `${issueBase}?title=${encodeURIComponent(
      `[补档] ${note}`
    )}&body=${encodeURIComponent(
      `- 目标课程：${r?.title || repoName}\n- 归档目录：\`${targetPath}\`\n- 署名：${author}\n- 资料说明：${note}${fileNames ? `\n- 待传文件：${fileNames}` : ""}`
    )}`;
  }

  const prText = [
    "## 本次分享资料",
    `- 目标仓库：AIAADC/${realGhRepo}`,
    `- 归档目录：${targetPath}`,
    `- 贡献者署名：${author}`,
    `- 资料说明：${note}`,
    ...(fileNames ? [`- 包含文件：${fileNames}`] : []),
    "",
    "## 自查确认",
    "- [x] 不含个人手机号、学号表、密码或密钥",
    "- [x] 单文件小于 25 MB，常用文档已解压",
    "- [x] 非重复副本，仅供校内非商业学习交流",
  ].join("\n");
  if ($("#uploadPrPreview")) $("#uploadPrPreview").textContent = prText;

  const gitText = [
    `git clone https://github.com/<你的用户名>/${realGhRepo}.git`,
    `cd ${realGhRepo}`,
    "git checkout -b feat/add-resource",
    `# 把文件放到 ${targetPath}`,
    "git add .",
    `git commit -m "docs: add ${note}"`,
    "git push origin feat/add-resource",
  ].join("\n");
  if ($("#uploadGitPreview")) $("#uploadGitPreview").textContent = gitText;
}

function renderStagedFiles() {
  const list = $("#uploadFilePreviewList");
  if (!list) return;
  if (!state.stagedFiles.length) {
    list.innerHTML = "";
    return;
  }

  list.innerHTML = state.stagedFiles
    .map(
      (f, idx) => `
    <div class="staged-file-row">
      <div class="staged-file-info">
        <strong>${esc(f.name)}</strong>
        <span class="muted-small">${esc(f.ext.toUpperCase() || "FILE")} · ${fmtBytes(f.size)}</span>
      </div>
      <div class="staged-file-actions">
        <button type="button" class="btn-subtle btn-xs" data-preview-staged="${idx}">
          ${icon("eye", "icon-xs")}
          <span>在线预览</span>
        </button>
        <button type="button" class="btn-ghost btn-xs" data-remove-staged="${idx}" aria-label="移除 ${esc(f.name)}">
          ${icon("close", "icon-xs")}
        </button>
      </div>
    </div>`
    )
    .join("");
}

function handleStageFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  for (const file of files) {
    const idx = file.name.lastIndexOf(".");
    const ext = idx > 0 ? file.name.slice(idx + 1).toLowerCase() : "";
    const blobUrl = URL.createObjectURL(file);
    state.stagedFiles.push({
      name: file.name,
      ext,
      size: file.size,
      rawUrl: blobUrl,
      viewUrl: "",
    });
  }
  renderStagedFiles();
  updateUploadPreview();
  showToast(`已添加 ${files.length} 个文件，可点「在线预览」确认效果`);
}

function statusBadgeHtml(status) {
  if (status === "approved") return `<span class="status-badge status-badge--approved">已通过</span>`;
  if (status === "rejected") return `<span class="status-badge status-badge--rejected">已退回</span>`;
  return `<span class="status-badge status-badge--pending">待审核</span>`;
}

function renderMySubmissions() {
  const list = $("#mySubmissionsList");
  const pendingCount = state.submissions.filter((s) => s.status === "pending").length;
  if ($("#adminPendingBadge")) $("#adminPendingBadge").textContent = String(pendingCount);
  if (!list) return;

  const recent = state.submissions.slice(0, 6);
  if (!recent.length) {
    list.innerHTML = `<p class="muted-small">还没有投稿记录，选择文件后点「提交至审核队列」即可在此查看进度。</p>`;
    return;
  }

  list.innerHTML = recent
    .map(
      (s) => `
    <div class="submission-item">
      <div class="submission-item-main">
        <strong>${esc(s.fileName)}</strong>
        <span class="muted-small">${esc(s.repoTitle)}${s.folder ? ` / ${esc(s.folder)}` : ""} · ${esc(s.createdAt)}${s.score ? ` · ${s.score} 星` : ""}</span>
      </div>
      ${statusBadgeHtml(s.status)}
    </div>`
    )
    .join("");
}

function renderAdminWorkbench() {
  const loginBox = $("#adminLoginBox");
  const bench = $("#adminWorkbench");
  const isAuthed = Boolean(state.adminSession);

  if (loginBox) loginBox.hidden = isAuthed;
  if (bench) bench.hidden = !isAuthed;

  const pending = state.submissions.filter((s) => s.status === "pending");
  const approved = state.submissions.filter((s) => s.status === "approved");
  const rejected = state.submissions.filter((s) => s.status === "rejected");
  const scored = state.submissions.filter((s) => Number(s.score) > 0);
  const avg = scored.length
    ? (scored.reduce((acc, s) => acc + Number(s.score), 0) / scored.length).toFixed(1)
    : "—";

  if ($("#adminPendingBadge")) $("#adminPendingBadge").textContent = String(pending.length);
  if (!isAuthed) return;

  if ($("#adminIdentityLabel")) $("#adminIdentityLabel").textContent = state.adminSession.identity;
  if ($("#adminKpiPending")) $("#adminKpiPending").textContent = String(pending.length);
  if ($("#adminKpiApproved")) $("#adminKpiApproved").textContent = String(approved.length);
  if ($("#adminKpiRejected")) $("#adminKpiRejected").textContent = String(rejected.length);
  if ($("#adminKpiAvgScore")) $("#adminKpiAvgScore").textContent = avg === "—" ? "—" : `${avg} / 5`;

  $$("#adminStatusTabs [data-admin-status]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.adminStatus === state.adminStatusTab);
  });

  const queueEl = $("#adminQueueList");
  if (!queueEl) return;

  const items = state.submissions.filter((s) => s.status === state.adminStatusTab);
  if (!items.length) {
    queueEl.innerHTML = `<div class="empty-card"><p>当前状态栏暂时没有记录。</p></div>`;
    return;
  }

  queueEl.innerHTML = items
    .map((s) => {
      const stars = [1, 2, 3, 4, 5]
        .map(
          (n) => `
        <button
          type="button"
          class="star-btn${n <= (s.score || 0) ? " is-filled" : ""}"
          data-rate-id="${esc(s.id)}"
          data-rate-val="${n}"
          aria-label="评分 ${n} 星"
          title="${n} 星"
        >${icon(n <= (s.score || 0) ? "starFilled" : "star", "icon-sm")}</button>`
        )
        .join("");

      return `
      <article class="admin-review-card" data-review-id="${esc(s.id)}">
        <div class="admin-review-head">
          <div class="admin-review-title">
            <div class="chips">
              ${statusBadgeHtml(s.status)}
              <span class="${gradeChipClass(s.grade)}">${esc(s.grade)}</span>
              <span class="chip chip-neutral">${esc(s.repoTitle)}${s.folder ? ` / ${esc(s.folder)}` : ""}</span>
              <span class="ext-badge">${esc(s.ext || "file")}</span>
            </div>
            <h4>${esc(s.fileName)}</h4>
            <span class="muted-small">投稿人：${esc(s.author)} · ${fmtBytes(s.size)} · ${esc(s.createdAt)}</span>
          </div>
          <button type="button" class="btn-subtle btn-sm" data-review-read="${esc(s.id)}">
            ${icon("eye", "icon-xs")}
            <span>在线阅读审核</span>
          </button>
        </div>

        <p class="admin-review-note">${esc(s.note)}</p>

        <div class="admin-review-controls">
          <div class="star-rating" role="group" aria-label="质量评分">
            <span class="star-rating-label">质量评分</span>
            ${stars}
          </div>

          <input
            type="text"
            class="admin-review-comment"
            data-review-comment="${esc(s.id)}"
            value="${esc(s.comment || "")}"
            placeholder="填写审核意见或退回原因…"
          />

          <div class="admin-review-actions">
            <button type="button" class="btn-primary btn-sm" data-review-action="approved" data-review-target="${esc(s.id)}">
              ${icon("check", "icon-xs")}
              <span>通过并收录</span>
            </button>
            <button type="button" class="btn-danger btn-sm" data-review-action="rejected" data-review-target="${esc(s.id)}">
              ${icon("close", "icon-xs")}
              <span>退回</span>
            </button>
          </div>
        </div>
      </article>`;
    })
    .join("");
}

/* ---------- VIEW 8: Contributors ---------- */
function renderContributors() {
  const { specialThanks = [], githubContributors = [] } = state.contributors;

  const thanksGrid = $("#specialThanksGrid");
  if (thanksGrid) {
    thanksGrid.innerHTML = specialThanks
      .map(
        (item) => `
      <article class="thanks-card glass-interactive" data-spotlight="gold">
        <span class="thanks-role">${esc(item.role)}</span>
        <strong>${esc(item.name)}</strong>
        <p>${esc(item.note)}</p>
      </article>`
      )
      .join("");
  }

  const ghGrid = $("#ghContribGrid");
  if (ghGrid) {
    ghGrid.innerHTML = githubContributors
      .map(
        (c) => `
      <a class="gh-card glass-interactive" href="${esc(c.url)}" target="_blank" rel="noreferrer" data-spotlight>
        <img
          src="${esc(c.avatarUrl)}"
          alt="${esc(c.login)}"
          data-login="${esc(c.login)}"
          loading="eager"
          decoding="async"
          referrerpolicy="no-referrer"
          width="36"
          height="36"
        />
        <div class="gh-card-info">
          <strong>${esc(c.login)}</strong>
          <span>${c.commits} 次提交 · ${c.repos} 仓</span>
        </div>
      </a>`
      )
      .join("");

    ghGrid.querySelectorAll("img").forEach((img) => {
      img.addEventListener(
        "error",
        () => {
          if (img.dataset.fallbackApplied) return;
          img.dataset.fallbackApplied = "1";
          img.src = makeAvatarFallback(img.dataset.login);
        },
        { once: true }
      );
    });
  }
}

/* ---------- Global Event Bindings ---------- */
function bindEvents() {
  // Delegated Navigation, Granular Home Matrix Chips, Exam Reader & Explorer Breadcrumbs
  document.addEventListener("click", (e) => {
    const routeEl = e.target.closest("[data-route]");
    if (routeEl) {
      e.preventDefault();
      navigateTo(routeEl.dataset.route);
      return;
    }

    const openExamEl = e.target.closest("[data-open-exam]");
    if (openExamEl) {
      e.preventDefault();
      openExamInReader(openExamEl.dataset.openExam, openExamEl.dataset.examMode || "sol");
      return;
    }

    const openRepoEl = e.target.closest("[data-open-repo]");
    if (openRepoEl) {
      e.preventDefault();
      const repo = openRepoEl.dataset.openRepo;
      const dir = openRepoEl.dataset.openDir || "";
      navigateTo("explorer", { repo, dir, query: "" });
      return;
    }

    const openGradeEl = e.target.closest("[data-open-grade]");
    if (openGradeEl) {
      e.preventDefault();
      navigateTo("explorer", { grade: openGradeEl.dataset.openGrade, repo: "", dir: "", query: "" });
      return;
    }

    const uploadForEl = e.target.closest("[data-upload-for]");
    if (uploadForEl) {
      e.preventDefault();
      const repoName = uploadForEl.dataset.uploadFor;
      const dirName = uploadForEl.dataset.uploadDir || "";
      const r = findRepo(repoName);
      if (r && $("#uploadGradeSelect")) {
        $("#uploadGradeSelect").value = r.grade;
        populateUploadReposForGrade(r.grade, r.name);
        if (dirName) populateUploadFoldersForRepo(r.name, dirName);
      }
      navigateTo("upload", { uploadTab: "student" });
    }
  });

  // Left Sidebar Multi-Level Tree Interactions (#sidebarTree)
  $("#sidebarTree")?.addEventListener("click", (e) => {
    const folderBtn = e.target.closest("[data-tree-dir]");
    if (folderBtn) {
      const repo = folderBtn.dataset.treeRepo;
      const dir = folderBtn.dataset.treeDir;
      state.expandedRepos.add(repo);
      navigateTo("explorer", { repo, dir, query: "" });
      return;
    }

    const repoBtn = e.target.closest("[data-tree-repo]");
    if (repoBtn) {
      const repo = repoBtn.dataset.treeRepo;
      const r = findRepo(repo);
      const alreadyActiveRepo =
        state.activeView === "explorer" && state.explorerRepo === repo && !state.explorerDir;
      if (r && (r.topDirs || []).length > 0) {
        if (alreadyActiveRepo && state.expandedRepos.has(repo)) {
          state.expandedRepos.delete(repo);
          renderSidebarTree();
          return;
        }
        state.expandedRepos.add(repo);
      }
      navigateTo("explorer", { repo, dir: "", query: "" });
      return;
    }

    const gradeBtn = e.target.closest("[data-tree-grade]");
    if (gradeBtn) {
      const grade = gradeBtn.dataset.treeGrade;
      const isCollapsedRail =
        !isMobileViewport() && $("#appShell")?.dataset.sidebar === "collapsed";

      if (isCollapsedRail) {
        state.expandedGrades.add(grade);
        navigateTo("explorer", { grade, repo: "", dir: "", query: "" });
        return;
      }

      if (state.expandedGrades.has(grade)) {
        state.expandedGrades.delete(grade);
        renderSidebarTree();
      } else {
        state.expandedGrades.add(grade);
        navigateTo("explorer", { grade, repo: "", dir: "", query: "" });
      }
    }
  });

  // Explorer Breadcrumb, Back-Up, Search & File Click -> Reader
  $("#view-explorer")?.addEventListener("click", (e) => {
    if (e.target.closest("[data-crumb-all]")) {
      navigateTo("explorer", { grade: "", repo: "", dir: "", query: "" });
      return;
    }
    const crumbGrade = e.target.closest("[data-crumb-grade]");
    if (crumbGrade) {
      navigateTo("explorer", { grade: crumbGrade.dataset.crumbGrade, repo: "", dir: "", query: "" });
      return;
    }
    const crumbRepo = e.target.closest("[data-crumb-repo]");
    if (crumbRepo) {
      navigateTo("explorer", { repo: crumbRepo.dataset.crumbRepo, dir: "", query: "" });
      return;
    }
    const readBtn = e.target.closest("[data-read-idx]");
    if (readBtn) {
      const f = lastExplorerShownFiles[Number(readBtn.dataset.readIdx)];
      if (f) openInReader(f, lastExplorerShownFiles);
    }
  });

  $("#explorerBackUpBtn")?.addEventListener("click", () => {
    if (state.explorerDir) {
      const parent = state.explorerDir.includes("/")
        ? state.explorerDir.slice(0, state.explorerDir.lastIndexOf("/"))
        : "";
      navigateTo("explorer", { repo: state.explorerRepo, dir: parent });
    } else if (state.explorerRepo) {
      navigateTo("explorer", { grade: state.explorerGrade, repo: "", dir: "" });
    } else if (state.explorerGrade) {
      navigateTo("explorer", { grade: "", repo: "", dir: "" });
    }
  });

  $("#explorerSearchInput")?.addEventListener("input", (e) => {
    state.explorerQuery = e.target.value;
    renderExplorer();
  });

  $("#explorerExamOnly")?.addEventListener("change", (e) => {
    state.explorerExamOnly = e.target.checked;
    renderExplorer();
  });

  // Global All-Files View Click -> Reader & Filters
  $("#view-files")?.addEventListener("click", (e) => {
    const readBtn = e.target.closest("[data-read-idx]");
    if (readBtn) {
      const f = lastGlobalShownFiles[Number(readBtn.dataset.readIdx)];
      if (f) openInReader(f);
    }
  });

  $("#fileSearchInput")?.addEventListener("input", (e) => {
    state.fileQuery = e.target.value;
    state.fileLimit = 24;
    renderFiles();
  });

  $("#examOnlyToggle")?.addEventListener("change", (e) => {
    state.examOnly = e.target.checked;
    state.fileLimit = 24;
    renderFiles();
  });

  $("#examSearchInput")?.addEventListener("input", (e) => {
    state.examQuery = e.target.value;
    renderExams();
  });

  $$("#examGradeFilters .pill[data-exam-grade]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.examGrade = btn.dataset.examGrade || "全部";
      renderExams();
    });
  });

  $$("#view-files .pill[data-ext]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.fileExt = btn.dataset.ext || "all";
      state.fileLimit = 24;
      $$("#view-files .pill[data-ext]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderFiles();
    });
  });

  $("#fileLoadMore")?.addEventListener("click", () => {
    state.fileLimit += 36;
    renderFiles();
  });

  // Global Live Search & Popover
  const searchInput = $("#globalSearchInput");
  const searchPop = $("#searchPopover");

  searchInput?.addEventListener("input", (e) => renderSearchPopover(e.target.value));
  searchInput?.addEventListener("focus", () => {
    if (searchInput.value.trim()) renderSearchPopover(searchInput.value);
  });

  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      if (movePopoverHighlight(1)) e.preventDefault();
    } else if (e.key === "ArrowUp") {
      if (movePopoverHighlight(-1)) e.preventDefault();
    } else if (e.key === "Enter" && state.popoverIndex >= 0) {
      const active = $$("#searchPopover .popover-item")[state.popoverIndex];
      if (active) {
        e.preventDefault();
        active.click();
      }
    } else if (e.key === "Escape") {
      if (searchPop && !searchPop.hidden) {
        e.stopPropagation();
        closeSearchPopover();
      } else if (searchInput.value) {
        searchInput.value = "";
        if ($("#globalSearchClear")) $("#globalSearchClear").hidden = true;
      } else {
        searchInput.blur();
      }
    }
  });

  $("#globalSearchForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInput?.value.trim() || "";
    closeSearchPopover();
    if (!q) return;
    const repoMatches = searchReposQuick(q);
    if (repoMatches.length > 0) {
      navigateTo("explorer", { grade: "", repo: "", dir: "", query: q });
    } else {
      navigateTo("files", { query: q });
    }
  });

  $("#globalSearchClear")?.addEventListener("click", () => {
    if (!searchInput) return;
    searchInput.value = "";
    closeSearchPopover();
    if ($("#globalSearchClear")) $("#globalSearchClear").hidden = true;
    searchInput.focus();
  });

  searchPop?.addEventListener("click", (e) => {
    const repoItem = e.target.closest("[data-popover-repo]");
    if (repoItem) {
      closeSearchPopover();
      navigateTo("explorer", { repo: repoItem.dataset.popoverRepo, dir: "", query: "" });
      return;
    }

    const fileItem = e.target.closest("[data-popover-file-idx]");
    if (fileItem) {
      const f = lastPopoverFiles[Number(fileItem.dataset.popoverFileIdx)];
      closeSearchPopover();
      if (f) openInReader(f);
      return;
    }

    const jumpBtn = e.target.closest("[data-popover-jump]");
    if (jumpBtn) {
      const q = searchInput?.value.trim() || "";
      const target = jumpBtn.dataset.popoverJump;
      closeSearchPopover();
      if (target === "explorer") {
        navigateTo("explorer", { grade: "", repo: "", dir: "", query: q });
      } else {
        navigateTo("files", { query: q });
      }
    }
  });

  document.addEventListener("click", (e) => {
    if (!searchPop || searchPop.hidden) return;
    const wrap = $(".cmd-search-wrap");
    if (wrap && (e.composedPath().includes(wrap) || e.target.closest?.(".cmd-search-wrap"))) {
      return;
    }
    closeSearchPopover();
  });

  // Sticky-Note Wall Interactions & Composer Modal
  $("#wallTagFilters")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-wall-tag]");
    if (!btn) return;
    state.wallTag = btn.dataset.wallTag || "all";
    $$("#wallTagFilters [data-wall-tag]").forEach((b) =>
      b.classList.toggle("is-active", b === btn)
    );
    renderWall();
  });

  $("#stickyWallGrid")?.addEventListener("click", (e) => {
    const likeBtn = e.target.closest("[data-like-note]");
    if (!likeBtn) return;
    const id = likeBtn.dataset.likeNote;
    const note = state.wallNotes.find((n) => n.id === id);
    if (!note) return;

    if (state.wallLikes.has(id)) {
      state.wallLikes.delete(id);
      note.likes = Math.max(0, (note.likes || 1) - 1);
    } else {
      state.wallLikes.add(id);
      note.likes = (note.likes || 0) + 1;
    }
    saveWallState();
    renderWall();
  });

  $("#openNoteModalBtn")?.addEventListener("click", openNoteModal);
  $("#noteCloseBtn")?.addEventListener("click", closeNoteModal);
  $("#noteModalBackdrop")?.addEventListener("click", closeNoteModal);

  $("#noteColorPicker")?.addEventListener("click", (e) => {
    const sw = e.target.closest("[data-note-color]");
    if (!sw) return;
    state.wallModalColor = sw.dataset.noteColor || "lavender";
    $$("#noteColorPicker [data-note-color]").forEach((b) => {
      const active = b === sw;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-checked", String(active));
    });
  });

  function createWallNoteFromForm() {
    const tag = $("#noteTagSelect")?.value || "学习感悟";
    const author = $("#noteAuthorInput")?.value.trim() || "华科人工智能与自动化同学";
    const content = $("#noteContentInput")?.value.trim() || "";
    if (!content) {
      showToast("请先写点想说的话再贴上墙");
      $("#noteContentInput")?.focus();
      return null;
    }
    const today = new Date().toISOString().slice(0, 10);
    const tilt = Number((((Math.random() - 0.5) * 2.4)).toFixed(2));
    const note = {
      id: `local-${Date.now()}`,
      tag,
      color: state.wallModalColor,
      author,
      content,
      date: today,
      likes: 1,
      tilt,
    };
    state.wallNotes.unshift(note);
    state.wallLikes.add(note.id);
    saveWallState();
    if ($("#noteContentInput")) $("#noteContentInput").value = "";
    state.wallTag = "all";
    $$("#wallTagFilters [data-wall-tag]").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.wallTag === "all")
    );
    renderWall();
    closeNoteModal();
    return note;
  }

  $("#noteForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const created = createWallNoteFromForm();
    if (created) showToast("便签已贴上墙！");
  });

  $("#noteSubmitGhBtn")?.addEventListener("click", () => {
    const created = createWallNoteFromForm();
    if (!created) return;
    const repo = SITE_CONFIG.wall?.repo || ".github";
    const label = SITE_CONFIG.wall?.label || "wall-note";
    const issueTitle = `[${created.tag}] ${created.content.slice(0, 36)}`;
    const issueBody = `${created.content}\n\n---\n- 署名：${created.author}\n- 配色：${created.color}\n- 来源：AIAADC 校园留言便签墙`;
    const url = `https://github.com/${SITE_CONFIG.org}/${repo}/issues/new?labels=${encodeURIComponent(label)}&title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;
    window.open(url, "_blank", "noreferrer");
    showToast("已本地贴墙，并为你打开 GitHub 公开同步页");
  });

  // Upload & Admin Workbench Events
  $$("[data-upload-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setUploadTab(btn.dataset.uploadTab));
  });

  const dropzone = $("#uploadDropzone");
  const fileInput = $("#uploadFileInput");

  dropzone?.addEventListener("click", () => fileInput?.click());
  dropzone?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput?.click();
    }
  });
  dropzone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("is-dragover");
  });
  dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone?.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-dragover");
    handleStageFiles(e.dataTransfer?.files);
  });
  fileInput?.addEventListener("change", (e) => {
    handleStageFiles(e.target.files);
    fileInput.value = "";
  });

  $("#uploadFilePreviewList")?.addEventListener("click", (e) => {
    const prevBtn = e.target.closest("[data-preview-staged]");
    if (prevBtn) {
      const f = state.stagedFiles[Number(prevBtn.dataset.previewStaged)];
      if (f) {
        const repoObj = findRepo($("#uploadRepoSelect")?.value);
        openInReader(
          { ...f, repoTitle: repoObj?.title || "待上传本地文件" },
          state.stagedFiles,
          { view: "upload", uploadTab: "student" }
        );
      }
      return;
    }
    const rmBtn = e.target.closest("[data-remove-staged]");
    if (rmBtn) {
      const idx = Number(rmBtn.dataset.removeStaged);
      const [removed] = state.stagedFiles.splice(idx, 1);
      if (removed?.rawUrl?.startsWith("blob:")) URL.revokeObjectURL(removed.rawUrl);
      renderStagedFiles();
      updateUploadPreview();
    }
  });

  $("#uploadGradeSelect")?.addEventListener("change", (e) => {
    populateUploadReposForGrade(e.target.value);
  });
  $("#uploadRepoSelect")?.addEventListener("change", (e) => {
    populateUploadFoldersForRepo(e.target.value);
  });
  ["#uploadFolderSelect", "#uploadCustomPath", "#uploadAuthorInput", "#uploadNoteInput"].forEach((sel) => {
    $(sel)?.addEventListener("input", updateUploadPreview);
    $(sel)?.addEventListener("change", updateUploadPreview);
  });

  $("#copyPrBtn")?.addEventListener("click", () => {
    copyText($("#uploadPrPreview")?.textContent || "", "已复制 PR 说明模板");
  });
  $("#copyGitBtn")?.addEventListener("click", () => {
    copyText($("#uploadGitPreview")?.textContent || "", "已复制 Git 命令");
  });

  $("#uploadSubmitLocalBtn")?.addEventListener("click", () => {
    const grade = $("#uploadGradeSelect")?.value || "大一";
    const repoName = $("#uploadRepoSelect")?.value || "Resources-for-freshman-in-AIA";
    const repoObj = findRepo(repoName);
    const folder =
      $("#uploadCustomPath")?.value.trim().replace(/\/$/, "") ||
      $("#uploadFolderSelect")?.value ||
      "";
    const author = $("#uploadAuthorInput")?.value.trim() || "匿名同学";
    const note = $("#uploadNoteInput")?.value.trim() || "学生上传课程资料，待维护同学审核。";

    const firstFile = state.stagedFiles[0];
    const nowStr = new Date().toISOString().replace("T", " ").slice(0, 16);

    const record = {
      id: `sub-${Date.now()}`,
      fileName: firstFile ? firstFile.name : `${repoObj?.title || repoName}_补充资料.pdf`,
      ext: firstFile ? firstFile.ext || "pdf" : "pdf",
      size: firstFile ? firstFile.size : 0,
      grade,
      repo: repoName,
      repoTitle: repoObj?.title || repoName,
      folder,
      author,
      note,
      status: "pending",
      score: 0,
      comment: "",
      createdAt: nowStr,
      rawUrl: firstFile?.rawUrl || state.exams.completed?.[0]?.rawUrl || "",
      viewUrl: repoObj?.githubUrl || "",
    };

    state.submissions.unshift(record);
    saveSubmissions();
    renderMySubmissions();
    renderAdminWorkbench();
    showToast("已提交至待审核队列！可在「管理员审核台」体验在线阅览打分");
  });

  // Admin Login & Review Queue Actions
  $("#adminDemoBtn")?.addEventListener("click", () => {
    state.adminSession = {
      mode: "demo",
      identity: "演示模式 · 学院维护者",
    };
    sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(state.adminSession));
    renderAdminWorkbench();
    showToast("已进入管理员审核台（演示模式）");
  });

  $("#adminLoginBtn")?.addEventListener("click", () => {
    const account = $("#adminAccountInput")?.value.trim();
    const token = $("#adminTokenInput")?.value.trim();
    if (!account) {
      showToast("请输入维护者账号，或点击「一键进入演示模式体验」");
      $("#adminAccountInput")?.focus();
      return;
    }
    if (!token && !SITE_CONFIG.admin?.demoEnabled) {
      showToast("请输入 GitHub Token 或管理员口令");
      $("#adminTokenInput")?.focus();
      return;
    }
    state.adminSession = {
      mode: token ? "token" : "demo",
      identity: token ? `${account} · 令牌已验证` : `${account} · 演示审核员`,
    };
    sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(state.adminSession));
    renderAdminWorkbench();
    showToast(`欢迎回来，${account}`);
  });

  $("#adminLogoutBtn")?.addEventListener("click", () => {
    state.adminSession = null;
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    renderAdminWorkbench();
    showToast("已退出管理员审核台");
  });

  $("#adminStatusTabs")?.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-admin-status]");
    if (!tab) return;
    state.adminStatusTab = tab.dataset.adminStatus || "pending";
    renderAdminWorkbench();
  });

  $("#adminQueueList")?.addEventListener("click", (e) => {
    const readBtn = e.target.closest("[data-review-read]");
    if (readBtn) {
      const sub = state.submissions.find((s) => s.id === readBtn.dataset.reviewRead);
      if (sub) {
        openInReader(
          {
            name: sub.fileName,
            path: sub.folder ? `${sub.folder}/${sub.fileName}` : sub.fileName,
            repo: sub.repo,
            repoTitle: sub.repoTitle,
            ext: sub.ext,
            size: sub.size,
            rawUrl: sub.rawUrl,
            viewUrl: sub.viewUrl,
          },
          null,
          { view: "upload", uploadTab: "admin" }
        );
      }
      return;
    }

    const rateBtn = e.target.closest("[data-rate-id]");
    if (rateBtn) {
      const sub = state.submissions.find((s) => s.id === rateBtn.dataset.rateId);
      if (sub) {
        sub.score = Number(rateBtn.dataset.rateVal);
        saveSubmissions();
        renderMySubmissions();
        renderAdminWorkbench();
      }
      return;
    }

    const actBtn = e.target.closest("[data-review-action]");
    if (actBtn) {
      const targetId = actBtn.dataset.reviewTarget;
      const action = actBtn.dataset.reviewAction;
      const sub = state.submissions.find((s) => s.id === targetId);
      if (!sub) return;
      const commentInput = document.querySelector(`[data-review-comment="${CSS.escape(targetId)}"]`);
      if (commentInput) sub.comment = commentInput.value.trim();
      if (action === "approved" && !sub.score) sub.score = 5;
      sub.status = action;
      saveSubmissions();
      renderMySubmissions();
      renderAdminWorkbench();
      showToast(action === "approved" ? `已通过《${sub.fileName}》并收录` : `已退回《${sub.fileName}》`);
    }
  });

  // Mobile Search Toggle & Reader Action Sheet Helpers
  $("#mobileSearchToggleBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const bar = $("#commandBar");
    if (!bar) return;
    const opening = !bar.classList.contains("is-search-open");
    bar.classList.toggle("is-search-open", opening);
    $("#mobileSearchToggleBtn")?.setAttribute("aria-expanded", String(opening));
    if (opening) {
      window.setTimeout(() => {
        $("#globalSearchInput")?.focus();
      }, 40);
    } else {
      closeSearchPopover();
    }
  });

  $("#mobileReaderMoreBtn")?.addEventListener("click", () => {
    if ($("#mobileReaderSheet")?.hidden) openMobileReaderSheet();
    else closeMobileReaderSheet();
  });
  $("#mMoreSheetBtn")?.addEventListener("click", () => {
    if ($("#mobileReaderSheet")?.hidden) openMobileReaderSheet();
    else closeMobileReaderSheet();
  });
  $("#mSheetCloseBtn")?.addEventListener("click", closeMobileReaderSheet);
  $("#mobileReaderSheetBackdrop")?.addEventListener("click", closeMobileReaderSheet);

  // Mobile Reader Bottom Dock & Sheet Forwarding
  $("#mPdfPrevBtn")?.addEventListener("click", () => $("#pdfPrevBtn")?.click());
  $("#mPdfNextBtn")?.addEventListener("click", () => $("#pdfNextBtn")?.click());
  $("#mPdfZoomOutBtn")?.addEventListener("click", () => $("#pdfZoomOutBtn")?.click());
  $("#mPdfZoomInBtn")?.addEventListener("click", () => $("#pdfZoomInBtn")?.click());
  $("#mPdfFitBtn")?.addEventListener("click", () => {
    $("#pdfFitBtn")?.click();
    closeMobileReaderSheet();
  });
  $("#mAnnoToggleBtn")?.addEventListener("click", () => $("#readerAnnoToggleBtn")?.click());
  $("#mNotesToggleBtn")?.addEventListener("click", () => {
    $("#readerLayout")?.classList.add("is-rail-collapsed");
    $("#readerRailToggle")?.setAttribute("aria-expanded", "false");
    $("#readerNotesToggleBtn")?.click();
  });
  $("#mAiToggleBtn")?.addEventListener("click", () => {
    $("#readerLayout")?.classList.add("is-rail-collapsed");
    $("#readerRailToggle")?.setAttribute("aria-expanded", "false");
    $("#readerAiToggleBtn")?.click();
  });
  $("#mSheetRailBtn")?.addEventListener("click", () => {
    closeMobileReaderSheet();
    annotations?.closePanel?.();
    document.body.classList.remove("is-reader-zen");
    $("#readerRailToggle")?.click();
  });
  $("#mSheetZenBtn")?.addEventListener("click", () => {
    closeMobileReaderSheet();
    const zen = document.body.classList.toggle("is-reader-zen");
    showToast(zen ? "已进入全屏沉浸阅读，轻点页面空白处恢复" : "已恢复阅读工具栏");
  });
  $("#mSheetExportPdfBtn")?.addEventListener("click", () => {
    closeMobileReaderSheet();
    annotations?.exportAnnotatedPdf?.();
  });
  $("#mSheetExportMdBtn")?.addEventListener("click", () => {
    closeMobileReaderSheet();
    annotations?.exportMarkdown?.();
  });

  // Tap-to-Zen inside Mobile Reader (ignores drags, controls, pins, drawing tools)
  let stageTapStart = null;
  $("#readerStage")?.addEventListener(
    "pointerdown",
    (e) => {
      if (!isMobileViewport() || !document.body.classList.contains("is-reader-active")) {
        stageTapStart = null;
        return;
      }
      stageTapStart = { x: e.clientX, y: e.clientY, t: Date.now() };
    },
    { passive: true }
  );
  $("#readerStage")?.addEventListener("click", (e) => {
    if (!isMobileViewport() || !document.body.classList.contains("is-reader-active")) return;
    if (e.target.closest("button, a, input, textarea, select, iframe, .pdf-pin-dot, .reader-launchpad, .reader-doc-bar, .reader-fallback-card")) {
      return;
    }
    if (stageTapStart) {
      const dist = Math.hypot(e.clientX - stageTapStart.x, e.clientY - stageTapStart.y);
      const dt = Date.now() - stageTapStart.t;
      if (dist > 14 || dt > 500) return;
    }
    const layout = $("#readerLayout");
    if (layout && !layout.classList.contains("is-rail-collapsed")) {
      layout.classList.add("is-rail-collapsed");
      $("#readerRailToggle")?.setAttribute("aria-expanded", "false");
      return;
    }
    if (annotations?.getActiveTool?.() !== "cursor") return;
    document.body.classList.toggle("is-reader-zen");
  });

  // Global Keyboard Shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("#mobileReaderSheet") && !$("#mobileReaderSheet").hidden) {
        closeMobileReaderSheet();
        return;
      }
      if ($("#commandBar")?.classList.contains("is-search-open")) {
        closeMobileSearch();
        return;
      }
      if ($("#noteModal") && !$("#noteModal").hidden) {
        closeNoteModal();
        return;
      }
      if (searchPop && !searchPop.hidden) {
        closeSearchPopover();
        return;
      }
      closeMobileSidebar();
      return;
    }

    const activeTag = document.activeElement?.tagName || "";
    const isEditable =
      /INPUT|TEXTAREA|SELECT/.test(activeTag) || document.activeElement?.isContentEditable;

    if (
      (e.key === "/" && !isEditable) ||
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")
    ) {
      if (!searchInput) return;
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });

  window.addEventListener("hashchange", applyHashRoute);

  // PWA Install Prompt
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if ($("#installApp")) $("#installApp").hidden = false;
  });

  $("#installApp")?.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    if ($("#installApp")) $("#installApp").hidden = true;
  });
}

/* ---------- Boot ---------- */
async function boot() {
  initTheme();
  initSidebarShell();
  initFX({
    onToggle: (mode) => {
      showToast(mode === "on" ? "已开启背景流光与点击特效" : "已关闭动效，进入静谧阅读模式");
    },
  });

  annotations = createAnnotationManager({
    siteConfig: SITE_CONFIG,
    onToast: showToast,
    onCopy: copyText,
    onJumpToPage: (pg) => reader?.jumpToPage(pg),
    getCurrentPage: () => reader?.getCurrentPage() || 1,
    getPdfBytes: () => reader?.getPdfBytes(),
    getPageCanvas: (pg) => reader?.getPageCanvas(pg),
  });

  reader = createReader({
    onBack: async () => {
      if (annotations?.isDirty?.()) {
        const allow = await annotations.confirmLeaveIfDirty();
        if (!allow) return;
      }
      bypassLeaveGuard = true;
      try {
        const ret = state.readerReturn || { view: "explorer" };
        navigateTo(ret.view || "explorer", {
          grade: ret.grade,
          repo: ret.repo,
          dir: ret.dir,
          uploadTab: ret.uploadTab,
        });
      } finally {
        bypassLeaveGuard = false;
      }
    },
    onSelectSibling: async (file, siblings) => {
      if (annotations?.isDirty?.()) {
        const allow = await annotations.confirmLeaveIfDirty();
        if (!allow) return;
      }
      openInReader(file, siblings, state.readerReturn);
    },
    onToast: showToast,
    copyText,
    onAttachPdfPage: (sheet, pageNum) => annotations?.attachPageOverlay(sheet, pageNum),
    onDocumentOpen: (file, isPdfDoc) => annotations?.setDocument(file, isPdfDoc),
    onPageChange: () => annotations?.updateBadges(),
  });

  loadWallState();
  loadSubmissionsAndAdmin();
  bindEvents();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  }

  try {
    const [resJson, filesJson, contribJson, examsJson] = await Promise.all([
      fetch("./data/resources.json", { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error(`resources.json HTTP ${r.status}`);
        return r.json();
      }),
      fetch("./data/files-index.json", { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error(`files-index.json HTTP ${r.status}`);
        return r.json();
      }),
      fetch("./data/contributors.json", { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error(`contributors.json HTTP ${r.status}`);
        return r.json();
      }),
      fetch("./data/exams-mount.json", { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error(`exams-mount.json HTTP ${r.status}`);
        return r.json();
      }),
    ]);

    state.resources = resJson.resources || [];
    state.files = filesJson.files || [];
    state.contributors = contribJson || state.contributors;
    state.exams = examsJson || state.exams;

    if (resJson.stats) {
      const repoCountStr = String(state.resources.length || resJson.stats.courseEntries || resJson.stats.repos);
      const docCountStr = Number(
        filesJson.count || resJson.stats.indexedDocs || state.files.length
      ).toLocaleString("zh-CN");
      const contribStr = `${resJson.stats.contributors}+`;

      if ($("#statRepos")) $("#statRepos").textContent = repoCountStr;
      if ($("#statFiles")) $("#statFiles").textContent = Number(resJson.stats.files).toLocaleString("zh-CN");
      if ($("#statSize")) $("#statSize").textContent = fmtBytes(resJson.stats.totalBytes);
      if ($("#statDocs")) $("#statDocs").textContent = docCountStr;
      if ($("#statContribs")) $("#statContribs").textContent = contribStr;
      if ($("#badgeFiles")) $("#badgeFiles").textContent = docCountStr;
      if ($("#badgeContribs")) $("#badgeContribs").textContent = contribStr;
    }

    populateUploadReposForGrade($("#uploadGradeSelect")?.value || "大一");
    renderHeroSpotlight();
    renderExams();
    renderFiles();
    renderWall();
    renderMySubmissions();
    renderAdminWorkbench();
    renderContributors();
    renderSidebarTree();

    applyHashRoute();
  } catch (err) {
    console.error("[AIAADC] Failed to load portal datasets:", err);
    showToast("资源数据加载失败，请确认通过 HTTP 服务打开页面");
  }
}

boot();

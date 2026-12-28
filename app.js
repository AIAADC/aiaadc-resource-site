import { SITE_CONFIG } from "./config.js?v=32";
import { initFX } from "./fx.js?v=32";
import { createReader } from "./reader.js?v=32";
import { createAnnotationManager } from "./annotations.js?v=32";
import { createAuthManager } from "./auth.js?v=32";
import { createStudyHub } from "./study-hub.js?v=32";
import { createWrongbookManager } from "./wrongbook.js?v=32";
import { createWrongbookUI } from "./wrongbook-ui.js?v=32";
import { initSettingsStudio, applySavedUiPrefs, THEME_PALETTES } from "./settings.js?v=32";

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
  wrongbook: { title: "我的错题本", kicker: "WRONGBOOK STUDIO" },
  files: { title: "全库文件", kicker: "ALL FILES INDEX" },
  wall: { title: "留言便签墙", kicker: "CAMPUS NOTE WALL" },
  upload: { title: "上传与审核", kicker: "UPLOAD & REVIEW" },
  contributors: { title: "贡献者名单", kicker: "CONTRIBUTORS" },
  settings: { title: "个性化与 AI 设置", kicker: "PERSONALIZATION & AI STUDIO" },
};

const MORE_MOBILE_VIEWS = new Set(["exams", "wrongbook", "upload", "contributors", "settings"]);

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
const EXAM_PROGRESS_PREFIX = "aiaadc-exam-progress-v1::";
const EXAM_STATUS_ORDER = ["todo", "doing", "done"];
const EXAM_STATUS_META = {
  todo: { label: "未刷", toast: "未刷" },
  doing: { label: "刷题中", toast: "刷题中" },
  done: { label: "已吃透", toast: "已吃透" },
};
const KNOWN_FILE_FILTER_EXTS = new Set(["pdf", "ppt", "pptx", "doc", "docx", "tex", "md", "project"]);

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
  examSchedule: { academicYear: "", sourceNote: "", milestones: [], courses: [] },

  // Sidebar Tree State
  expandedGrades: new Set(["大一"]),
  expandedRepos: new Set(),

  // Full-Screen Explorer State
  explorerGrade: "",
  explorerRepo: "",
  explorerDir: "",
  explorerQuery: "",
  explorerExamOnly: false,
  explorerCat: "all", // all | ppt | exam | sol | lab | other
  explorerMerged: false,
  explorerFileLimit: 60,
  subjectAliases: [],

  // Reader Return Context & Current File
  readerReturn: { view: "overview" },
  currentReaderFile: null,

  // Global Files Lookup State
  fileQuery: "",
  fileExt: "all",
  fileGrade: "",
  fileRepo: "",
  fileCat: "all",
  fileSort: "default",
  examOnly: false,
  fileLimit: 24,
  officePreviews: {},

  // Exams Filter State
  examGrade: "全部",
  examStatus: "all",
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
  adminSectionTab: "review",
  rosterQuery: "",
  authModalTab: "student",
  studyHubTab: "recent",
  studyHubTabExplicit: false,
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

function getRepoFiles(repoName, dir = "", { includeTex = false } = {}) {
  return state.files.filter((f) => {
    if (f.repo !== repoName) return false;
    if (!includeTex && f.ext === "tex") return false;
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

/* ---------- File Category Classifier (PPT / Exam / Solution / Lab / Other) ---------- */
const CAT_META = {
  all: { label: "全部", badge: "" },
  ppt: { label: "课件 PPT·讲义", badge: "课件" },
  exam: { label: "真题试卷", badge: "试卷" },
  sol: { label: "答案与解析", badge: "解析" },
  lab: { label: "实验·作业·代码", badge: "实验/作业" },
  other: { label: "教材与其他", badge: "其他" },
};

function isHiddenTexFile(f, query = "") {
  if (!f || f.ext !== "tex") return false;
  return !String(query || "").toLowerCase().includes("tex");
}

function extractFileYear(f) {
  const raw = `${f?.name || ""} ${f?.path || ""}`;
  // Strip known software versions so VC2018 / VS2022 / Office2019 / MATLAB20xx / Keil are not mistaken for exam years
  const cleaned = raw
    .replace(
      /(?:^|[^a-z])(?:vc|vs|vcredist|visual\s*studio|office|matlab|keil|uvision|proteus|multisim|quartus|vivado|solidworks|autocad|windows)[\s._-]*(?:199\d|20[0-2]\d)[a-z]?(?![0-9])/gi,
      " "
    )
    .replace(/keil[^/\\]*/gi, " ");

  const years = [];
  const pushYear = (y) => {
    const n = Number(y);
    if (n >= 1990 && n <= 2029) years.push(n);
  };

  // 1) Academic year ranges with 4-digit start and 2-digit or 4-digit end: 2023～24, 2023-24, 2021-2022, 2024_2025
  for (const m of cleaned.matchAll(
    /(?:^|[^0-9])(199\d|20[0-2]\d)\s*[-~～—_/]\s*(?:(199\d|20[0-2]\d)|([0-2]\d))(?![0-9])/g
  )) {
    const y1 = Number(m[1]);
    pushYear(y1);
    if (m[2]) {
      pushYear(Number(m[2]));
    } else if (m[3]) {
      const shortEnd = Number(m[3]);
      const cand = Math.floor(y1 / 100) * 100 + shortEnd;
      if (cand === y1 + 1 || (cand > y1 && cand - y1 <= 5)) pushYear(cand);
    }
  }

  // 2) Explicit 8-digit (or 12-digit YYYYMMDDHHMM) date stamps like 20240115, 202511031607, 20140322
  for (const m of cleaned.matchAll(
    /(?:^|[^0-9])(199\d|20[0-2]\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:\d{4})?(?![0-9])/g
  )) {
    pushYear(Number(m[1]));
  }

  // 3) All standalone 4-digit years 1990-2029 (multi-year like 2021_2022_2023 or 2018、2019与2020 takes latest)
  for (const m of cleaned.matchAll(/(?:^|[^0-9])(199\d|20[0-2]\d)(?![0-9])/g)) {
    pushYear(Number(m[1]));
  }

  // 4) Short academic year pairs like 23-24, 21-22, 18-19
  for (const m of cleaned.matchAll(/(?:^|[^0-9])([12]\d)[-~～—]([12]\d)(?![0-9])/g)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (b === a + 1 && a >= 10 && b <= 29) pushYear(2000 + b);
  }

  // 5) Short 2-digit year with 年 like AIA24年, 24年春, 25年秋
  for (const m of cleaned.matchAll(/(?:^|[^0-9])([12]\d)年/g)) {
    const a = Number(m[1]);
    if (a >= 10 && a <= 29) pushYear(2000 + a);
  }

  return years.length ? Math.max(...years) : 0;
}

function classifyFileCategory(f) {
  const ext = String(f?.ext || "").toLowerCase();
  const repo = String(f?.repo || "");
  const name = String(f?.name || "").toLowerCase();
  const path = String(f?.path || "").toLowerCase();
  const nameNoMath = name.replace(/解析函数|解析几何/g, "");
  const pathNoMath = path.replace(/解析函数|解析几何/g, "");

  // 1) Explicit negative/blank/print-version exam markers take strict priority (fixes *_无答案.pdf mis-tagged as sol)
  if (/(无答案|不含答案|无解析|空白卷|试题打印版|空白打印版|试题版|原题卷)/.test(name)) {
    return "exam";
  }

  // 2) Presentation files (.ppt/.pptx/.key) default to ppt unless explicitly marked as an exam paper
  if (["ppt", "pptx", "key"].includes(ext)) {
    if (/(真题|试卷|试题|模拟卷|考试题)/.test(name)) return "exam";
    return "ppt";
  }

  // 3) Filename explicit solution/answer markers (excluding mathematical terms 解析函数/解析几何)
  if (
    /(参考答案|详细解析|答案与解析|试题解答|试卷解析|解析版|详解|题解|解答|答案|solution|answer|评分标准)/.test(
      nameNoMath
    )
  ) {
    return "sol";
  }

  // 4) Filename explicit exam/test markers (excluding review outlines/notes/slides/guides)
  const isReviewDoc =
    /(复习提纲|复习大纲|复习指南|专题复习|考前提纲|考前打印版提纲|考前终极|知识总结|复习总结|复习笔记|解题笔记|知识点|复习重点|背诵重点|笔记|讲义|课件|讲座|串讲|要点|guide)/.test(
      name
    );
  if (
    !isReviewDoc &&
    /(真题|试卷|试题|期中|期末|模拟卷|模拟考|考试题|考题|题库|小测验|小测|样卷|练手题|题目版|midterm|final|exam|test|[（(]?[ab][）)]?卷|卷-[ab])/.test(
      name
    )
  ) {
    return "exam";
  }

  // 5) Code / Lab / Homework / Report (before 第.+章 so 第二章作业.docx classifies as lab)
  if (
    ["c", "cpp", "py", "m", "v", "sv", "java", "js", "ts", "sql", "project"].includes(ext) ||
    /(实验|作业|lab|homework|hw\d|上机|源码|代码|报告)/.test(name)
  ) {
    return "lab";
  }

  // 6) Specific exercise-solution directory override (e.g. 习题解析/第1章...)
  if (/(^|\/)(习题解析|作业答案)(\/|$)/.test(pathNoMath) && !isReviewDoc) {
    return "sol";
  }

  // 7) Courseware / Slides / Lectures / Notes / Circuit-Theory chapter PDFs
  if (
    (repo === "Circuit-Theory" && ext === "pdf") ||
    /(课件|讲义|幻灯片|chapter|lecture|slide|第.+章|复习提纲|复习大纲|复习指南|专题复习|总复习|考前提纲|考前终极|知识总结|知识点|复习重点|背诵重点|复习总表|参考公式|速查表|冲刺|笔记|绪论|概要|串讲|讲解|总结|大纲|点评|guide)/.test(
      name
    )
  ) {
    return "ppt";
  }

  // 8) Fallback to parent directory only when filename is ambiguous (never override 无答案)
  if (
    /(^|\/)(解析|答案|详解|解答|习题解析|作业答案)(\/|$)/.test(pathNoMath) &&
    !/(无答案|不含答案|无解析)/.test(path)
  ) {
    return "sol";
  }
  if (
    /(^|\/)(真题|试卷|考题|历年真题|期末试题|期中试卷|真题及答案|大学物理真题及答案|概率论真题|c语言真题及答案)(\/|$)/.test(
      path
    )
  ) {
    return "exam";
  }
  if (/(^|\/)[^/]*(ppt|课件|讲义|笔记|复习)[^/]*(\/|$)/.test(path)) {
    return "ppt";
  }
  if (/(^|\/)(实验|作业|代码|源码)(\/|$)/.test(path)) {
    return "lab";
  }
  if (
    /(参考答案|详细解析|答案与解析|详解|题解|答案|solution|answer)/.test(pathNoMath) &&
    !/(无答案|不含答案|无解析)/.test(path)
  ) {
    return "sol";
  }
  return "other";
}

function isExamOrSolFile(f) {
  const cat = classifyFileCategory(f);
  if (cat === "exam" || cat === "sol") return true;
  const name = String(f?.name || "").toLowerCase();
  if (/(解析函数|解析几何)/.test(name) && !/(真题|试卷|试题|习题|答案|解答|题解)/.test(name)) {
    return false;
  }
  if (cat === "ppt") return false;
  return Boolean(f?.exam || f?.answered);
}

const COURSE_ALIASES = {
  "ai": ["人工智能", "artificial-intelligence", "ai导论"],
  "ai导论": ["人工智能导论", "artificial-intelligence", "人工智能"],
  "人工智能": ["artificial-intelligence", "ai导论"],
  "线代": ["线性代数", "linear-algebra"],
  "线性代数": ["线代", "linear-algebra"],
  "高数": ["微积分", "高等数学", "calculus"],
  "微积分": ["高等数学", "高数", "wjf"],
  "ustc": ["中科大", "中国科学技术大学"],
  "中科大": ["ustc", "中国科学技术大学"],
  "计网": ["计算机网络", "computer-networks"],
  "计算机网络": ["计网"],
  "自控": ["自动控制原理", "automatic-control"],
  "自控一": ["自控原理（一）", "自动控制原理", "principles-of-automatic-control"],
  "自控二": ["自控原理（二）", "现代控制", "principles-of-automatic-control-"],
  "模电": ["模拟电子技术", "模拟电路", "analog-electronics"],
  "数电": ["数字电路", "digital-circuit"],
  "电路": ["电路理论", "circuit-theory"],
  "大物上": ["大学物理（上）", "physics-1"],
  "大物下": ["大学物理（下）", "physics-2"],
  "思修": ["思想道德与法治"],
  "马原": ["马克思主义基本原理"],
  "习概": ["习近平新时代中国特色社会主义思想"],
  "概率论": ["概率论与数理统计", "数统"],
  "数统": ["概率论与数理统计", "概率论"],
  "计方": ["数值计算方法", "计算方法", "numerical-methods"],
  "模识": ["模式识别与机器学习", "ml"],
  "ml": ["模式识别与机器学习", "机器学习"],
  "计组": ["计算机组成原理"],
  "复变": ["复变函数与积分变换"],
  "离散": ["离散数学"],
  "微机": ["微机原理"],
  "运筹": ["运筹学"],
  "最优化": ["最优化理论与方法"],
};

function matchesMultiWord(haystack, query) {
  const tokens = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = String(haystack || "").toLowerCase();
  return tokens.every((tok) => {
    const cands = [tok, ...(COURSE_ALIASES[tok] || [])];
    return cands.some((c) => {
      if (c.length <= 2 && /^[a-z]+$/i.test(c)) {
        return new RegExp(`(^|[^a-z])${c}([^a-z]|$)`, "i").test(hay);
      }
      return hay.includes(c.toLowerCase());
    });
  });
}

function findSubjectOverlap(repoName, dir = "") {
  if (!Array.isArray(state.subjectAliases) || !state.subjectAliases.length) return null;
  const normDir = String(dir || "").replace(/\/+$/, "");
  const matches = state.subjectAliases.filter((group) =>
    (group.sources || []).some((src) => {
      if (src.repo !== repoName) return false;
      const pfx = String(src.pathPrefix || "").replace(/\/+$/, "");
      if (!pfx) return !normDir || repoName !== "Resources-for-freshman-in-AIA" && repoName !== "Resources-for-sophomore-in-AIA" && repoName !== "Resources-for-junior-in-AIA" && repoName !== "Note-Sharing";
      return normDir === pfx || normDir.startsWith(`${pfx}/`);
    })
  );
  if (!matches.length) return null;
  // Prefer the most specific matching subject (longest pathPrefix)
  return matches.sort((a, b) => {
    const maxLen = (g) => Math.max(0, ...(g.sources || []).filter((s) => s.repo === repoName).map((s) => (s.pathPrefix || "").length));
    return maxLen(b) - maxLen(a);
  })[0];
}

/* ---------- Initialize Built-in Online Reader, Unified Auth & Wrongbook ---------- */
let reader = null;
let annotations = null;
let auth = null;
let studyHub = null;
let wb = null;
let wbUI = null;
let settingsStudio = null;
let silentFxSync = false;
let bypassLeaveGuard = false;

function resolveOfficePreviewUrl(file) {
  if (!file || !file.repo || !file.path) return null;
  const key = `${file.repo}::${file.path}`;
  const entry = state.officePreviews?.[key];
  if (!entry || !entry.hash) return null;
  const h = entry.hash;
  return {
    pages: Number(entry.pages || 0),
    pdfUrls: [
      `https://raw.githubusercontent.com/AIAADC/office-previews/main/pdfs/${h}.pdf`,
      `https://cdn.jsdelivr.net/gh/AIAADC/office-previews@main/pdfs/${h}.pdf`,
    ],
  };
}

function resolveTwinPair(file) {
  if (!file || String(file.ext || "").toLowerCase() !== "pdf") return null;
  // 1) Exact match against flagship v2.1 exam pairs
  const completed = state.exams?.completed || [];
  for (const ex of completed) {
    if (!ex.printRawUrl || !ex.solRawUrl) continue;
    const isPrint =
      (file.rawUrl && file.rawUrl === ex.printRawUrl) ||
      (file.repo === ex.repo && file.path && ex.printPath && file.path === ex.printPath);
    const isSol =
      (file.rawUrl && file.rawUrl === ex.solRawUrl) ||
      (file.repo === ex.repo && file.path && ex.solPath && file.path === ex.solPath);
    if (isPrint || isSol) {
      const repoObj = findRepo(ex.repo);
      const targetPrint = !isPrint;
      const counterpart = {
        name: `${ex.title} · ${targetPrint ? "试题打印版" : "参考答案与详细解析"}.pdf`,
        path: targetPrint ? ex.printPath : ex.solPath,
        repo: ex.repo,
        repoTitle: repoObj?.title || ex.course || ex.repo,
        grade: ex.grade || file.grade || "",
        ext: "pdf",
        size: Number(targetPrint ? ex.printSizeKB : ex.solSizeKB || 0) * 1024,
        rawUrl: targetPrint ? ex.printRawUrl : ex.solRawUrl,
        viewUrl: targetPrint ? ex.printUrl : ex.solUrl,
      };
      return {
        kind: isPrint ? "print" : "sol",
        counterpart,
        counterpartLabel: targetPrint ? "试题版" : "解析版",
      };
    }
  }

  // 2) Smart sibling match in same folder (handles 试题A <-> A答案, 期末试题 <-> 期末解答, 试题 <-> 答案, A/B卷 variants)
  if (!file.repo || !file.path) return null;
  const dir = file.path.includes("/") ? file.path.slice(0, file.path.lastIndexOf("/")) : "";
  const myCat = classifyFileCategory(file);
  if (myCat !== "exam" && myCat !== "sol") return null;
  const targetCat = myCat === "exam" ? "sol" : "exam";

  const isTextVer = (n) => /文字版/.test(String(n || ""));
  const extractPaperAB = (n) => {
    const s = String(n || "").toUpperCase();
    const cleanedA = s.replace(/A卷|试题A|A答案|\(A\)|（A）/g, "");
    const hasA =
      /(?:[（(\s_-]|试题|试卷|期末|期中|线代|C|卷)A(?:卷|[）)\s_.-]|答案|解答|解析|试题|$)/.test(s) &&
      !/AIA|LA|NA|MATLAB/.test(cleanedA);
    const hasB =
      /(?:[（(\s_-]|试题|试卷|期末|期中|线代|C|卷)B(?:卷|[）)\s_.-]|答案|解答|解析|试题|$)/.test(s) &&
      !/微积分\(?B\)?|高数B/.test(s);
    if (hasA && !hasB) return "A";
    if (hasB && !hasA) return "B";
    return "";
  };
  const extractTermType = (n) => {
    const s = String(n || "");
    const hasMid = /期中/.test(s);
    const hasFin = /期末/.test(s);
    if (hasMid && !hasFin) return "mid";
    if (hasFin && !hasMid) return "fin";
    return "";
  };

  const makeStem = (name, relaxed = false) => {
    let s = String(name || "")
      .replace(/\.pdf$/i, "")
      .replace(/[（(]\s*\d+\s*[）)]/g, "")
      .replace(/_?文字版/g, "")
      .replace(
        /(?:参考答案与详细解析|答案与解析|答案及评分标准|及自制答案|及仅供参考的答案|试题及答案|试卷及答案|试题解答|试卷解答|试卷解析|详细解析|参考答案|参考解答|答案解析版|LaTeX正式试卷版|正式试卷版|试题打印版|空白打印版|空白卷|试题版|原题卷|答案版|解析版|题目版|含选择答案|含答案|附答案|无答案|不含答案|无解析|部分答案|回忆版|官方版|第一版|评分标准|解析|答案|解答|详解|题解|考试试题|考试试卷|试题|试卷|考试|真题|题目)/gi,
        ""
      );
    if (relaxed) {
      s = s
        .replace(/[（(]?[ab][）)]?卷/gi, "")
        .replace(/学年第?[12一二]学期|学年|级|年/g, "")
        .replace(/（一）|\(一\)|（二）|\(二\)/g, "")
        .replace(/大学物理/g, "物理")
        .replace(/大物二/g, "物理二")
        .replace(/下半年/g, "");
    }
    return s.replace(/[\s_\-·.,，。()（）【】[\]《》]+/g, "").toLowerCase();
  };

  const myTextVer = isTextVer(file.name);
  const myAB = extractPaperAB(file.name);
  const myTerm = extractTermType(file.name);

  const cands = state.files.filter((cand) => {
    if (cand.repo !== file.repo || cand.path === file.path || cand.ext !== "pdf") return false;
    const cDir = cand.path.includes("/") ? cand.path.slice(0, cand.path.lastIndexOf("/")) : "";
    if (cDir !== dir) return false;
    if (classifyFileCategory(cand) !== targetCat) return false;
    const cAB = extractPaperAB(cand.name);
    if (myAB && cAB && myAB !== cAB) return false;
    const cTerm = extractTermType(cand.name);
    if (myTerm && cTerm && myTerm !== cTerm) return false;
    return true;
  });
  if (!cands.length) return null;

  const sortPref = (arr) =>
    arr.slice().sort((a, b) => {
      const aTextMatch = isTextVer(a.name) === myTextVer ? 0 : 1;
      const bTextMatch = isTextVer(b.name) === myTextVer ? 0 : 1;
      if (aTextMatch !== bTextMatch) return aTextMatch - bTextMatch;
      const aDup = /[（(]\d+[）)]/.test(a.name) ? 1 : 0;
      const bDup = /[（(]\d+[）)]/.test(b.name) ? 1 : 0;
      return aDup - bDup;
    });

  const pickResult = (hit) => ({
    kind: myCat === "exam" ? "print" : "sol",
    counterpart: hit,
    counterpartLabel: targetCat === "sol" ? "解析版" : "试题版",
  });

  // Pass 1: strict normalized stem match (preserves A/B & 期中/期末)
  const myStrict = makeStem(file.name, false);
  if (myStrict.length >= 2) {
    const exactHits = cands.filter((c) => makeStem(c.name, false) === myStrict);
    if (exactHits.length) return pickResult(sortPref(exactHits)[0]);
  }

  // Pass 2: relaxed stem match (strips A卷/B卷/学年/级/(一), supports swapped order like 18-19线代 <-> 线代18-19)
  const myRelax = makeStem(file.name, true);
  if (myRelax.length >= 3) {
    const charSig = (str) => Array.from(str).sort().join("");
    const mySig = charSig(myRelax);
    const relaxHits = cands.filter((c) => {
      const cs = makeStem(c.name, true);
      if (!cs || cs.length < 3) return false;
      if (cs === myRelax || (cs.length === myRelax.length && charSig(cs) === mySig)) return true;
      // Allow missing 期末/期中 on one side when the other side didn't conflict (e.g. 2016-2017计网期末考试1 <-> 2016-2017计网答案1)
      const csNoTerm = cs.replace(/期末|期中/g, "");
      const myNoTerm = myRelax.replace(/期末|期中/g, "");
      return myNoTerm.length >= 4 && csNoTerm === myNoTerm;
    });
    if (relaxHits.length) return pickResult(sortPref(relaxHits)[0]);
  }

  return null;
}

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

let activeLocalBlobUrl = "";
function revokeLocalBlobUrl(keepUrl = "") {
  if (activeLocalBlobUrl && activeLocalBlobUrl !== keepUrl) {
    try {
      URL.revokeObjectURL(activeLocalBlobUrl);
    } catch {
      // ignore
    }
    activeLocalBlobUrl = "";
  }
}

function showReaderLaunchpad() {
  if (!reader) return;
  revokeLocalBlobUrl();
  state.currentReaderFile = null;
  document.body.classList.remove("is-reader-zen");
  reader?.exitSplitCompare?.({ refit: false });
  annotations?.stopAiGeneration?.({ silent: true });
  annotations?.toggleRibbon?.(false);
  annotations?.closePanel?.();
  syncReaderFavBtn();
  const samples = getReaderLaunchSamples();
  reader.showLaunchpad({
    samples,
    onOpenSample: (sample, list) => openInReader(sample, list, { view: "reader" }),
    onOpenLocal: (localFile) => {
      const ext = (localFile.name.split(".").pop() || "").toLowerCase();
      const blobUrl = URL.createObjectURL(localFile);
      revokeLocalBlobUrl(blobUrl);
      activeLocalBlobUrl = blobUrl;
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
          isLocal: true,
        },
        null,
        { view: "reader" }
      );
    },
  });
}

function openInReader(file, siblings = null, returnContext = null, { initialPage, updateHash = true } = {}) {
  if (!file || !reader) return;
  if (!file.isLocal || file.rawUrl !== activeLocalBlobUrl) {
    revokeLocalBlobUrl(file.isLocal ? file.rawUrl : "");
  }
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

  let startPage = initialPage;
  if (!startPage && file.repo && file.path && studyHub) {
    const prev = studyHub.getRecent().find((x) => x.repo === file.repo && x.path === file.path);
    if (prev?.page > 1) startPage = prev.page;
  }
  startPage = Math.max(1, Number(startPage) || 1);

  state.currentReaderFile = file;
  studyHub?.recordRecent?.(file, startPage);
  syncReaderFavBtn();

  const backLabelMap = {
    files: "返回文件",
    exams: "返回真题",
    overview: "返回首页",
    wrongbook: "返回错题本",
    reader: "返回启动台",
  };
  const backSpan = $("#readerBackBtn span");
  if (backSpan) {
    if (state.readerReturn?.view === "upload") {
      backSpan.textContent = state.readerReturn.uploadTab === "admin" ? "返回审核" : "返回投稿";
    } else {
      backSpan.textContent = backLabelMap[state.readerReturn?.view] || "返回目录";
    }
  }

  navigateTo("reader", {
    updateHash,
    readerFile: file,
    scrollTop: true,
  });

  reader.openFile(file, siblingList || [file], { initialPage: startPage });
}

function syncReaderFavBtn() {
  const btn = $("#readerFavBtn");
  if (!btn || !studyHub) return;
  const fav = Boolean(state.currentReaderFile && studyHub.isFavorite(state.currentReaderFile));
  btn.classList.toggle("is-active", fav);
  btn.setAttribute("aria-pressed", String(fav));
  btn.title = fav ? "取消收藏" : "收藏至期末复习书单";
}

/* ---------- Theme ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const activePaletteId = document.documentElement.dataset.palette || "amethyst";
    const pMeta = THEME_PALETTES.find((p) => p.id === activePaletteId) || THEME_PALETTES[0];
    metaTheme.setAttribute("content", theme === "dark" ? pMeta.metaDark : pMeta.metaLight);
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
  const { resolvedTheme } = applySavedUiPrefs();
  applyTheme(resolvedTheme);

  $("#themeToggle")?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("aiaadc-theme", next);
    applyTheme(next);
    settingsStudio?.syncThemeToggle?.();
  });
}

/* ---------- Sidebar Collapse & Mobile Slide-Out Drawer ---------- */
function isMobileViewport() {
  return window.matchMedia("(max-width: 959px)").matches;
}

function isAnyModalOpen() {
  const modalSelectors = [
    "#shortcutsModal",
    "#authModal",
    "#noteModal",
    "#wbEditorModal",
    "#wbShareModal",
    "#wbReviewModal",
    "#wbLightbox",
    "#annoExitModal",
    "#annoPinDialog",
    "#mobileReaderSheet",
  ];
  return modalSelectors.some((sel) => {
    const el = $(sel);
    return Boolean(el && !el.hidden);
  });
}

function syncBodyScrollLock() {
  const modalOpen =
    Boolean($("#shortcutsModal") && !$("#shortcutsModal").hidden) ||
    Boolean($("#noteModal") && !$("#noteModal").hidden) ||
    Boolean($("#authModal") && !$("#authModal").hidden) ||
    Boolean($("#wbEditorModal") && !$("#wbEditorModal").hidden) ||
    Boolean($("#wbShareModal") && !$("#wbShareModal").hidden) ||
    Boolean($("#wbReviewModal") && !$("#wbReviewModal").hidden) ||
    Boolean($("#wbLightbox") && !$("#wbLightbox").hidden);
  const sidebarOpen = Boolean($("#appSidebar")?.classList.contains("is-open"));
  document.body.style.overflow = modalOpen || sidebarOpen ? "hidden" : "";
}

function openShortcutsModal() {
  const modal = $("#shortcutsModal");
  const backdrop = $("#shortcutsModalBackdrop");
  if (!modal) return;
  modal.hidden = false;
  if (backdrop) backdrop.hidden = false;
  syncBodyScrollLock();
  $("#shortcutsCloseBtn")?.focus();
}

function closeShortcutsModal() {
  const modal = $("#shortcutsModal");
  const backdrop = $("#shortcutsModalBackdrop");
  if (modal) modal.hidden = true;
  if (backdrop) backdrop.hidden = true;
  syncBodyScrollLock();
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
  $("#mMoreSheetBtn")?.setAttribute("aria-expanded", "true");
}

function closeMobileReaderSheet() {
  const sheet = $("#mobileReaderSheet");
  const backdrop = $("#mobileReaderSheetBackdrop");
  if (!sheet) return;
  sheet.hidden = true;
  if (backdrop) backdrop.hidden = true;
  $("#mobileReaderMoreBtn")?.setAttribute("aria-expanded", "false");
  $("#mMoreSheetBtn")?.setAttribute("aria-expanded", "false");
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

  let wasMobileViewport = isMobileViewport();
  window.addEventListener("resize", () => {
    const nowMobile = isMobileViewport();
    if (!nowMobile) {
      closeMobileSidebar();
      closeMobileReaderSheet();
      closeMobileSearch();
      document.body.classList.remove("is-reader-zen");
    }
    // Shrinking wide screen -> narrow mobile: automatically collapse sidebar & reader rail
    if (!wasMobileViewport && nowMobile) {
      closeMobileSidebar();
      $("#readerLayout")?.classList.add("is-rail-collapsed");
      $("#readerRailToggle")?.setAttribute("aria-expanded", "false");
    }
    wasMobileViewport = nowMobile;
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

function buildExplorerHash() {
  const p = new URLSearchParams();
  if (state.explorerGrade) p.set("grade", state.explorerGrade);
  if (state.explorerRepo) p.set("repo", state.explorerRepo);
  if (state.explorerDir) p.set("dir", state.explorerDir);
  const q = String(state.explorerQuery || "").trim();
  if (q) p.set("q", q);
  const qs = p.toString();
  return qs ? `#explorer?${qs}` : "#explorer";
}

function buildFilesHash() {
  const q = String(state.fileQuery || "").trim();
  if (!q) return "#files";
  const p = new URLSearchParams();
  p.set("q", q);
  return `#files?${p.toString()}`;
}

function syncActiveSearchHash() {
  if (state.activeView === "files") {
    const nextHash = buildFilesHash();
    if (location.hash !== nextHash) history.replaceState(null, "", nextHash);
  } else if (state.activeView === "explorer") {
    const nextHash = buildExplorerHash();
    if (location.hash !== nextHash) history.replaceState(null, "", nextHash);
  }
}

function isLocalReaderFile(file) {
  if (!file) return false;
  return Boolean(file.isLocal || String(file.rawUrl || "").startsWith("blob:") || !file.repo);
}

function buildReaderHash(file) {
  if (file?.repo && file?.path && !isLocalReaderFile(file)) {
    const p = new URLSearchParams();
    p.set("repo", file.repo);
    p.set("path", file.path);
    return `#reader?${p.toString()}`;
  }
  if (isLocalReaderFile(file)) {
    return "#reader?local=1";
  }
  return "#reader";
}

function restoreReaderHashIfNeeded() {
  if (state.activeView !== "reader") return;
  const expected = buildReaderHash(state.currentReaderFile || reader?.getCurrentFile?.());
  if (location.hash !== expected) {
    history.replaceState(null, "", expected);
  }
}

function resetGlobalFileFilters() {
  state.fileGrade = "";
  state.fileRepo = "";
  state.fileCat = "all";
  state.fileExt = "all";
  state.examOnly = false;
  state.fileLimit = 24;
  if ($("#fileGradeSelect")) $("#fileGradeSelect").value = "";
  if ($("#fileCatSelect")) $("#fileCatSelect").value = "all";
  if ($("#examOnlyToggle")) $("#examOnlyToggle").checked = false;
  $$("#view-files .pill[data-ext]").forEach((btn) => {
    const active = btn.dataset.ext === "all";
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function navigateTo(
  targetView,
  { grade, repo, dir, query, readerFile, uploadTab, shareId, tab, resetFilters = false, updateHash = true, scrollTop = true } = {}
) {
  const view = VIEW_META[targetView] ? targetView : "overview";
  const leavingReaderDoc =
    state.activeView === "reader" &&
    (view !== "reader" || (!readerFile && Boolean(state.currentReaderFile)));
  if (
    leavingReaderDoc &&
    !bypassLeaveGuard &&
    annotations?.isDirty?.()
  ) {
    annotations.confirmLeaveIfDirty().then((allow) => {
      if (!allow) {
        restoreReaderHashIfNeeded();
        return;
      }
      bypassLeaveGuard = true;
      try {
        navigateTo(targetView, {
          grade,
          repo,
          dir,
          query,
          readerFile,
          uploadTab,
          shareId,
          tab,
          resetFilters,
          updateHash,
          scrollTop,
        });
      } finally {
        bypassLeaveGuard = false;
      }
    });
    return;
  }
  state.activeView = view;
  document.body.classList.toggle("is-reader-active", view === "reader");
  document.body.classList.remove("is-reader-zen");
  if (view !== "reader") {
    reader?.exitSplitCompare?.({ refit: false });
    annotations?.stopAiGeneration?.({ silent: true });
    annotations?.toggleRibbon?.(false);
    annotations?.closePanel?.();
    if (activeLocalBlobUrl) revokeLocalBlobUrl();
  }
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
    const switchingContext =
      (repo !== undefined && repo !== state.explorerRepo) ||
      (dir !== undefined && dir !== state.explorerDir) ||
      (grade !== undefined && grade !== state.explorerGrade);
    if (switchingContext) {
      state.explorerMerged = false;
      state.explorerCat = "all";
    }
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
    if (resetFilters) {
      resetGlobalFileFilters();
    }
    if (query !== undefined) {
      state.fileQuery = query || "";
      state.fileLimit = 24;
      if ($("#fileSearchInput")) $("#fileSearchInput").value = state.fileQuery;
    }
    populateFileRepoOptions();
    renderFiles();
  } else if (view === "wrongbook") {
    wbUI?.render?.();
    if (shareId) wbUI?.openSharedWrongbook?.(shareId);
    else wbUI?.exitSharedMode?.();
  } else if (view === "wall") {
    renderWall();
    syncPublicWallNotesOnce();
  } else if (view === "overview") {
    renderHomeStudyHub();
  } else if (view === "upload") {
    if (uploadTab) setUploadTab(uploadTab);
  } else if (view === "settings") {
    if (tab) settingsStudio?.openTab?.(tab);
    settingsStudio?.refresh?.();
  } else if (view === "reader" && !readerFile) {
    showReaderLaunchpad();
  }

  syncNavHighlight();
  closeMobileSidebar();
  closeSearchPopover();

  if (updateHash) {
    let nextHash = `#${view}`;
    if (view === "explorer") {
      nextHash = buildExplorerHash();
    } else if (view === "files") {
      nextHash = buildFilesHash();
    } else if (view === "reader") {
      nextHash = readerFile ? buildReaderHash(readerFile) : "#reader";
    } else if (view === "settings" && (tab === "ai" || tab === "theme")) {
      nextHash = `#settings?tab=${tab}`;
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
    const isLocalParam = params.get("local") === "1";
    if (isLocalParam) {
      if (state.activeView === "reader" && isLocalReaderFile(state.currentReaderFile)) {
        return;
      }
      navigateTo("reader", { updateHash: false });
      history.replaceState(null, "", "#reader");
      return;
    }
    if (!repo && !path) {
      navigateTo("reader", { updateHash: false });
      return;
    }
    const matched = state.files.find((f) => f.repo === repo && f.path === path);
    if (matched) {
      const pgNum = Number(params.get("page") || 0) || undefined;
      openInReader(
        matched,
        null,
        { view: "explorer", repo, dir: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "" },
        { initialPage: pgNum, updateHash: false }
      );
      return;
    }
    navigateTo("explorer", { repo, updateHash: false });
    return;
  }

  if (view === "wrongbook") {
    const shareId = params.get("share") || "";
    navigateTo("wrongbook", { shareId, updateHash: false });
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

  if (view === "files") {
    navigateTo("files", {
      query: params.get("q") || "",
      updateHash: false,
    });
    return;
  }

  if (view === "settings") {
    navigateTo("settings", {
      tab: params.get("tab") || undefined,
      updateHash: false,
    });
    return;
  }

  navigateTo(view, {
    query: params.get("q") !== null ? params.get("q") : undefined,
    updateHash: false,
  });
}

function getWeakWrongbookPriority(limit = 6) {
  if (typeof wb?.getWeakPriorityEntries === "function") {
    const list = wb.getWeakPriorityEntries(limit);
    if (Array.isArray(list)) return list.slice(0, limit);
  }
  const all = wb?.getEntries?.() || [];
  return all
    .slice()
    .sort((a, b) => {
      const ma = Number(a.mastery || 2);
      const mb = Number(b.mastery || 2);
      const aw = ma <= 2 ? 0 : 1;
      const bw = mb <= 2 ? 0 : 1;
      if (aw !== bw) return aw - bw;
      if (ma !== mb) return ma - mb;
      return Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0);
    })
    .slice(0, limit);
}

function launchWrongbookReviewFromHub() {
  navigateTo("wrongbook");
  window.setTimeout(() => {
    if (typeof wbUI?.startReview === "function") {
      wbUI.startReview();
    } else if (typeof wbUI?.openReviewModal === "function") {
      wbUI.openReviewModal();
    } else if (typeof wbUI?.openReview === "function") {
      wbUI.openReview();
    } else {
      const btn = $("#wbStartReviewBtn");
      if (btn) btn.click();
    }
  }, 40);
}

function renderHomeStudyHub() {
  const host = $("#homeStudyHub");
  if (!host || !studyHub) return;
  const recent = studyHub.getRecent();
  const favs = studyHub.getFavorites();
  const errDocs = studyHub.collectErrorNotebook();
  const errTotal = errDocs.reduce((acc, d) => acc + d.items.length, 0);
  const wbEntries = wb?.getEntries?.() || [];
  const wbWeakList = getWeakWrongbookPriority(6);
  const wbWeakCount = wbEntries.filter((e) => Number(e.mastery || 0) <= 2).length;

  if (!recent.length && !favs.length && !errTotal && !wbEntries.length) {
    host.hidden = true;
    host.innerHTML = "";
    return;
  }
  host.hidden = false;

  const tabCounts = {
    recent: recent.length,
    fav: favs.length,
    errors: errTotal,
    wrongbook: wbEntries.length,
  };
  if (!(state.studyHubTab in tabCounts)) {
    state.studyHubTab = "recent";
    state.studyHubTabExplicit = false;
  }
  if (!state.studyHubTabExplicit && tabCounts[state.studyHubTab] === 0) {
    const firstAvailable = ["recent", "wrongbook", "fav", "errors"].find((k) => tabCounts[k] > 0);
    if (firstAvailable) state.studyHubTab = firstAvailable;
  }

  let bodyHtml = "";
  if (state.studyHubTab === "recent") {
    bodyHtml = recent.length
      ? recent.slice(0, 6).map((r, i) => `
      <button type="button" class="study-hub-item" data-hub-recent="${i}">
        <div class="study-hub-item-top">
          <span class="chip chip-neutral">${esc(r.repoTitle)}</span>
          <span class="tabular-nums">上次看到第 ${r.page || 1} 页</span>
        </div>
        <strong>${esc(r.name)}</strong>
      </button>`).join("")
      : `<div class="empty-card" style="grid-column:1/-1"><p>还没有阅读记录，点开任意课件或真题即可自动记住上次页码。</p></div>`;
  } else if (state.studyHubTab === "fav") {
    bodyHtml = favs.length
      ? favs.slice(0, 8).map((f, i) => `
      <button type="button" class="study-hub-item" data-hub-fav="${i}">
        <div class="study-hub-item-top">
          <span class="chip chip-gold">已收藏</span>
          <span>${esc(f.repoTitle)}</span>
        </div>
        <strong>${esc(f.name)}</strong>
      </button>`).join("")
      : `<div class="empty-card" style="grid-column:1/-1"><p>还没有收藏文档，在阅读器顶栏点亮星标即可加入期末复习书单。</p></div>`;
  } else if (state.studyHubTab === "wrongbook") {
    bodyHtml = wbWeakList.length
      ? wbWeakList.map((e) => {
          const m = Math.max(1, Math.min(5, Number(e.mastery || 2)));
          const stars = "★".repeat(m) + "☆".repeat(5 - m);
          const starCls = m <= 2 ? "file-cat-badge--exam" : m >= 4 ? "file-cat-badge--sol" : "file-cat-badge--ppt";
          const courseLabel = e.courseTitle || e.courseRepo || "未分类课程";
          const snippet =
            (Array.isArray(e.errorTags) && e.errorTags.length ? e.errorTags.slice(0, 3).join(" · ") : "") ||
            String(e.thinking || e.summary || e.reflection || "").slice(0, 48);
          return `
      <article class="study-hub-item study-hub-item--wb" data-hub-wb-card="${esc(e.id)}">
        <div class="study-hub-item-top">
          <span class="chip ${m <= 2 ? "chip-plum" : "chip-neutral"}">${esc(courseLabel)}</span>
          <span class="file-cat-badge ${starCls} tabular-nums" title="掌握度 ${m} 星">${stars}</span>
        </div>
        <strong>${esc(e.title || "未命名错题")}</strong>
        ${snippet ? `<span class="study-hub-item-note">${esc(snippet)}</span>` : ""}
        <div class="study-hub-wb-actions" style="display:flex;align-items:center;gap:6px;margin-top:auto;padding-top:4px;flex-wrap:wrap">
          <button type="button" class="btn-soft btn-xs" data-hub-wb-open="${esc(e.id)}">直达错题本</button>
          <button type="button" class="btn-primary btn-xs" data-hub-wb-review="${esc(e.id)}">开始刷题复习</button>
        </div>
      </article>`;
        }).join("")
      : `<div class="empty-card" style="grid-column:1/-1"><p>还没有收录错题，刷真题时点击「收错题」或前往错题本工坊即可建立专属错题集。</p></div>`;
  } else {
    bodyHtml = errDocs.length
      ? errDocs.slice(0, 6).map((d, i) => `
      <button type="button" class="study-hub-item" data-hub-err="${i}">
        <div class="study-hub-item-top">
          <span class="file-cat-badge file-cat-badge--exam">${d.items.length} 条批注</span>
          <span>${esc(d.course)}</span>
        </div>
        <strong>${esc(d.docName)}</strong>
        <span class="study-hub-item-note">${esc((d.items[0]?.page ? `P${d.items[0].page}: ` : "") + (d.items[0]?.text || ""))}</span>
      </button>`).join("")
      : `<div class="empty-card" style="grid-column:1/-1"><p>暂无 PDF 批注与重点标记，阅读试卷时可用批注工具贴疑问便签。</p></div>`;
  }

  const headRightHtml =
    state.studyHubTab === "wrongbook"
      ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${wbWeakCount > 0 ? `<span class="chip chip-plum tabular-nums">待攻克 ${wbWeakCount} 题</span>` : ""}
          <button type="button" class="btn-soft btn-xs" id="hubGoWrongbookBtn">打开错题本</button>
          ${wbEntries.length ? `<button type="button" class="btn-primary btn-xs" id="hubStartWbReviewBtn">✦ 开始刷题复习</button>` : ""}
        </div>`
      : errTotal
        ? `<button type="button" class="btn-soft btn-xs" id="exportAllErrorBookBtn">一键导出批注 (.md)</button>`
        : wbEntries.length
          ? `<button type="button" class="btn-soft btn-xs" id="hubGoWrongbookBtn">进入错题本 (${wbEntries.length})</button>`
          : "";

  host.innerHTML = `
    <div class="study-hub-card glass-surface">
      <div class="study-hub-head">
        <div class="segmented-tabs" role="tablist" aria-label="个人学习工作台">
          <button type="button" class="segmented-tab${state.studyHubTab === "recent" ? " is-active" : ""}" role="tab" aria-selected="${state.studyHubTab === "recent" ? "true" : "false"}" data-hub-tab="recent">继续阅读 (${recent.length})</button>
          <button type="button" class="segmented-tab${state.studyHubTab === "fav" ? " is-active" : ""}" role="tab" aria-selected="${state.studyHubTab === "fav" ? "true" : "false"}" data-hub-tab="fav">我的收藏 (${favs.length})</button>
          <button type="button" class="segmented-tab${state.studyHubTab === "errors" ? " is-active" : ""}" role="tab" aria-selected="${state.studyHubTab === "errors" ? "true" : "false"}" data-hub-tab="errors">PDF 批注汇总 (${errTotal})</button>
          <button type="button" class="segmented-tab segmented-tab--highlight${state.studyHubTab === "wrongbook" ? " is-active" : ""}" role="tab" aria-selected="${state.studyHubTab === "wrongbook" ? "true" : "false"}" data-hub-tab="wrongbook">✦ 我的错题本 (${wbEntries.length})</button>
        </div>
        ${headRightHtml}
      </div>
      <div class="study-hub-grid">${bodyHtml}</div>
    </div>`;

  host.querySelectorAll("[data-hub-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.studyHubTab = btn.dataset.hubTab;
      state.studyHubTabExplicit = true;
      renderHomeStudyHub();
    });
  });
  host.querySelectorAll("[data-hub-recent]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const r = recent[Number(btn.dataset.hubRecent)];
      if (r) openInReader(r, null, { view: "overview" }, { initialPage: r.page || 1 });
    });
  });
  host.querySelectorAll("[data-hub-fav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = favs[Number(btn.dataset.hubFav)];
      if (f) openInReader(f, null, { view: "overview" });
    });
  });
  host.querySelectorAll("[data-hub-err]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = errDocs[Number(btn.dataset.hubErr)];
      if (!d || !d.repo || !d.path) return;
      const matched = state.files.find((f) => f.repo === d.repo && f.path === d.path);
      if (matched) {
        openInReader(matched, null, { view: "overview" }, { initialPage: d.items[0]?.page || 1 });
        window.setTimeout(() => annotations?.openPanel?.("notes"), 250);
      }
    });
  });
  host.querySelectorAll("[data-hub-wb-open]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const targetId = btn.dataset.hubWbOpen;
      navigateTo("wrongbook");
      if (targetId) {
        window.setTimeout(() => {
          const card = document.querySelector(`#wbGrid [data-id="${CSS.escape(targetId)}"], #wbGrid [data-wb-id="${CSS.escape(targetId)}"], #wbGrid [data-entry-id="${CSS.escape(targetId)}"]`);
          card?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        }, 80);
      }
    });
  });
  host.querySelectorAll("[data-hub-wb-review]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      launchWrongbookReviewFromHub();
    });
  });
  host.querySelectorAll("[data-hub-wb-card]").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      navigateTo("wrongbook");
    });
  });
  host.querySelector("#hubGoWrongbookBtn")?.addEventListener("click", () => {
    navigateTo("wrongbook");
  });
  host.querySelector("#hubStartWbReviewBtn")?.addEventListener("click", () => {
    launchWrongbookReviewFromHub();
  });
  host.querySelector("#exportAllErrorBookBtn")?.addEventListener("click", () => {
    const md = studyHub.buildErrorNotebookMarkdown(errDocs);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "AIAADC_期末复习批注汇总.md";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast(`已导出 ${errDocs.length} 份文档共 ${errTotal} 条 PDF 批注`);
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
      .map((f, idx) => {
        const cat = classifyFileCategory(f);
        const catLabel = CAT_META[cat]?.badge || "";
        const yr = extractFileYear(f);
        return `
      <tr>
        <td>
          <div class="file-cell">
            <button type="button" class="file-name-btn" data-read-idx="${idx}">${esc(f.name)}</button>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              ${catLabel ? `<span class="file-cat-badge file-cat-badge--${cat}">${catLabel}</span>` : ""}
              ${yr ? `<span class="file-year-badge tabular-nums">${yr}</span>` : ""}
              ${formatFileDirLabel(f, relativeToDir)}
            </div>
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
      </tr>`;
      })
      .join("");
  }

  if (cardList) {
    cardList.innerHTML = files
      .map((f, idx) => {
        const cat = classifyFileCategory(f);
        const catLabel = CAT_META[cat]?.badge || "";
        return `
      <article class="file-card">
        <div class="file-card-top">
          <div class="file-card-repo">
            <span class="${gradeChipClass(f.grade)}">${esc(f.grade)}</span>
            ${catLabel ? `<span class="file-cat-badge file-cat-badge--${cat}">${catLabel}</span>` : ""}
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
      </article>`;
      })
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

  // Always remove dynamic per-course banners/category pills/load-more before rendering ANY level (fixes P1-02 zombie DOM at Level 0!)
  $("#explorerOverlapBanner")?.remove();
  $("#explorerCatBar")?.remove();
  $("#explorerLoadMoreWrap")?.remove();

  // 2. LEVEL 0: All Courses or Grade Directory Grid
  if (!repoObj) {
    if (releasesWrap) releasesWrap.hidden = true;

    const scopedRepos = state.resources.filter((r) => {
      if (activeGrade && r.grade !== activeGrade) return false;
      if (!q) return true;
      const hay = [r.name, r.title, r.description, r.grade, r.type, ...(r.tags || [])].join(" ").toLowerCase();
      return matchesMultiWord(hay, q);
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

    // Show matching files below ONLY if searching or filtering exam-only (unified with searchFilesQuick & #files!)
    const showFilesHere = Boolean(q) || state.explorerExamOnly;
    if (filesWrap) filesWrap.hidden = !showFilesHere;
    if (showFilesHere) {
      const matchedFiles = state.files.filter((f) => {
        if (isHiddenTexFile(f, q)) return false;
        if (activeGrade && f.grade !== activeGrade) return false;
        if (state.explorerExamOnly && !isExamOrSolFile(f)) return false;
        if (!q) return true;
        return matchesMultiWord(`${f.name} ${f.path} ${f.repoTitle} ${f.repo} ${f.grade}`, q);
      });
      lastExplorerShownFiles = matchedFiles.slice(0, state.explorerFileLimit);
      if (fileCountEl) {
        fileCountEl.textContent =
          matchedFiles.length > lastExplorerShownFiles.length
            ? `匹配到 ${matchedFiles.length} 份文件（显示前 ${lastExplorerShownFiles.length} 份）`
            : `匹配到 ${matchedFiles.length} 份文件`;
      }
      if (emptyEl) emptyEl.hidden = lastExplorerShownFiles.length > 0;
      renderFileTableAndCards({ tbody, cardList, files: lastExplorerShownFiles });
      if (matchedFiles.length > lastExplorerShownFiles.length && filesWrap) {
        const moreWrap = document.createElement("div");
        moreWrap.id = "explorerLoadMoreWrap";
        moreWrap.className = "load-more-wrap";
        const moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.className = "btn-soft";
        moreBtn.textContent = `加载更多文件（剩余 ${matchedFiles.length - lastExplorerShownFiles.length} 份）`;
        moreBtn.addEventListener("click", () => {
          state.explorerFileLimit += 60;
          renderExplorer();
        });
        moreWrap.appendChild(moreBtn);
        filesWrap.appendChild(moreWrap);
      }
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

  // Files inside this Repo / Folder (supports merged complementary subject view + PPT/Exam/Solution split!)
  const overlapGroup = findSubjectOverlap(repoObj.name, dir);
  const includeTexInRepo = q.includes("tex");

  let baseFiles = getRepoFiles(repoObj.name, dir, { includeTex: includeTexInRepo });
  const validSources = overlapGroup ? (overlapGroup.sources || []).filter((s) => !s.isStub) : [];
  if (overlapGroup && validSources.length > 1) {
    const normCur = String(dir || "").replace(/\/+$/, "");
    const others = validSources.filter((s) => {
      const pfx = String(s.pathPrefix || "").replace(/\/+$/, "");
      return !(s.repo === repoObj.name && pfx === normCur);
    });
    const totalMergedMap = new Map();
    for (const s of validSources) {
      const pfx = String(s.pathPrefix || "").replace(/\/+$/, "");
      for (const f of getRepoFiles(s.repo, pfx, { includeTex: includeTexInRepo })) {
        const dedupKey = `${String(f.name || "").toLowerCase()}::${f.size || 0}`;
        if (!totalMergedMap.has(dedupKey)) totalMergedMap.set(dedupKey, f);
      }
    }
    const mergedList = Array.from(totalMergedMap.values());
    if (state.explorerMerged) {
      baseFiles = mergedList;
    }

    const dupCnt = overlapGroup.dedupSummary?.exactDupCount || 0;
    const banner = document.createElement("div");
    banner.id = "explorerOverlapBanner";
    banner.className = "explorer-overlap-banner";
    banner.innerHTML = `
      <div class="explorer-overlap-copy">
        <strong>「${esc(overlapGroup.name || overlapGroup.subject)}」关联互补目录 · 去重后共 ${mergedList.length} 份${dupCnt > 0 ? `（已自动去重 ${dupCnt} 份同名重复）` : "（内容零重复、100% 互补）"}</strong>
        <span>${esc(overlapGroup.tip || validSources.map((s) => `${s.label} ${s.indexedCount} 份`).join(" · "))}</span>
      </div>
      <div class="explorer-overlap-actions">
        <button type="button" class="btn-primary btn-xs" id="explorerMergeToggleBtn">
          ${state.explorerMerged ? "切回只看本目录" : `合并去重查看全部 ${mergedList.length} 份`}
        </button>
        ${others
          .slice(0, 3)
          .map((s) => {
            const pfx = String(s.pathPrefix || "").replace(/\/+$/, "");
            return `<button type="button" class="btn-soft btn-xs" data-open-repo="${esc(s.repo)}" data-open-dir="${esc(pfx)}">${esc(s.label)}</button>`;
          })
          .join("")}
      </div>`;
    $("#explorerToolbar")?.insertAdjacentElement("beforebegin", banner);
    banner.querySelector("#explorerMergeToggleBtn")?.addEventListener("click", () => {
      state.explorerMerged = !state.explorerMerged;
      state.explorerFileLimit = 60;
      renderExplorer();
    });
  } else {
    state.explorerMerged = false;
  }

  // Category Counts & Filter Pills (PPT / 试卷 / 解析 / 实验·作业 / 其他)
  const catCounts = { all: baseFiles.length, ppt: 0, exam: 0, sol: 0, lab: 0, other: 0 };
  for (const f of baseFiles) {
    const c = classifyFileCategory(f);
    catCounts[c] = (catCounts[c] || 0) + 1;
  }

  if (baseFiles.length > 0 && filesWrap) {
    const catBar = document.createElement("div");
    catBar.id = "explorerCatBar";
    catBar.className = "explorer-cat-bar";
    catBar.setAttribute("role", "group");
    catBar.setAttribute("aria-label", "按资料类型分类查看");
    catBar.innerHTML = Object.entries(CAT_META)
      .filter(([k]) => k === "all" || catCounts[k] > 0)
      .map(
        ([k, m]) =>
          `<button type="button" class="pill${state.explorerCat === k ? " is-active" : ""}" data-explorer-cat="${k}">${m.label} ${catCounts[k] || 0}</button>`
      )
      .join("");
    filesWrap.insertAdjacentElement("afterbegin", catBar);
    catBar.querySelectorAll("[data-explorer-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.explorerCat = btn.dataset.explorerCat || "all";
        state.explorerFileLimit = 60;
        renderExplorer();
      });
    });
  }

  const filteredFiles = baseFiles.filter((f) => {
    if (state.explorerExamOnly && !isExamOrSolFile(f)) return false;
    if (state.explorerCat !== "all" && classifyFileCategory(f) !== state.explorerCat) return false;
    if (!q) return true;
    return matchesMultiWord(`${f.name} ${f.path} ${f.repoTitle || ""}`, q);
  });

  lastExplorerShownFiles = filteredFiles.slice(0, state.explorerFileLimit);
  if (filesWrap) filesWrap.hidden = false;
  if (fileCountEl) {
    const scopeText = state.explorerMerged && overlapGroup
      ? `「${overlapGroup.name || overlapGroup.subject}」合并去重视图共 ${filteredFiles.length} 份`
      : dir
        ? `「${dir}」共 ${filteredFiles.length} 份可在线阅读文件`
        : `本仓共 ${filteredFiles.length} 份可检索文件`;
    fileCountEl.textContent =
      filteredFiles.length > lastExplorerShownFiles.length
        ? `${scopeText}（当前显示前 ${lastExplorerShownFiles.length} 份）`
        : scopeText;
  }

  if (emptyEl) {
    emptyEl.hidden = lastExplorerShownFiles.length > 0;
    if (lastExplorerShownFiles.length === 0) {
      emptyEl.innerHTML = `
        <p>${q || state.explorerExamOnly || state.explorerCat !== "all" ? "当前筛选条件下没有匹配文件，试试切回「全部」或清空关键词。" : "该目录包含非文档类资源或待索引文件，可直接前往 GitHub 查看全部内容。"}</p>
        ${dirObj?.url || repoObj.githubUrl ? `<a class="btn-soft btn-sm" href="${esc(dirObj?.url || repoObj.githubUrl)}" target="_blank" rel="noreferrer">在 GitHub 浏览该目录</a>` : ""}
      `;
    }
  }

  renderFileTableAndCards({
    tbody,
    cardList,
    files: lastExplorerShownFiles,
    relativeToDir: state.explorerMerged ? "" : dir,
    showRepoCol: state.explorerMerged,
  });

  if (filteredFiles.length > lastExplorerShownFiles.length && filesWrap) {
    const moreWrap = document.createElement("div");
    moreWrap.id = "explorerLoadMoreWrap";
    moreWrap.className = "load-more-wrap";
    const moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "btn-soft";
    moreBtn.textContent = `加载更多文件（剩余 ${filteredFiles.length - lastExplorerShownFiles.length} 份）`;
    moreBtn.addEventListener("click", () => {
      state.explorerFileLimit += 60;
      renderExplorer();
    });
    moreWrap.appendChild(moreBtn);
    filesWrap.appendChild(moreWrap);
  }
}

function isValidIsoDate(str) {
  const m = String(str || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() + 1 === mo && dt.getDate() === d;
}

function parseExamCsvLine(line) {
  const cols = [];
  let start = 0;
  for (let i = 0; i < line.length && cols.length < 3; i += 1) {
    const ch = line[i];
    if (ch === "," || ch === "，" || ch === "\t") {
      cols.push(line.slice(start, i).trim());
      start = i + 1;
    }
  }
  cols.push(line.slice(start).trim());
  return cols;
}

function renderExamCountdown() {
  const host = $("#examCountdownHost");
  if (!host) return;
  let customCourses = [];
  try {
    const raw = JSON.parse(localStorage.getItem("aiaadc-custom-exams-v1") || "[]");
    if (Array.isArray(raw)) {
      customCourses = raw.filter((x) => x && isValidIsoDate(x.date));
    }
  } catch {}
  const baseMilestones = state.examSchedule?.milestones || [];
  const baseCourses = state.examSchedule?.courses || [];
  const merged = [...baseMilestones, ...baseCourses, ...customCourses];
  if (!merged.length) {
    host.innerHTML = "";
    return;
  }
  const nowDay = new Date();
  nowDay.setHours(0, 0, 0, 0);
  const cards = merged
    .map((m) => {
      const target = new Date(`${m.date}T00:00:00`);
      const diff = Math.ceil((target - nowDay) / 86400000);
      const dayText = Number.isNaN(diff)
        ? `<small>无效</small>`
        : diff > 0
          ? `${diff}<small>天</small>`
          : diff === 0
            ? `今天`
            : `<small>已过</small>`;
      return `
        <div class="countdown-pill">
          <div class="countdown-pill-copy">
            <strong>${esc(m.title || m.course || "考试节点")}</strong>
            <span>${esc(m.grade || "全院")} · ${esc(m.date)}${m.note ? ` · ${esc(m.note)}` : ""}</span>
          </div>
          <span class="countdown-days tabular-nums">${dayText}</span>
        </div>`;
    })
    .join("");

  host.innerHTML = `
    <div class="exam-countdown-card glass-surface">
      <div class="exam-countdown-head">
        <div>
          <strong>${esc(state.examSchedule?.academicYear || "2026–2027 校历与考试倒计时")}</strong>
          <span class="muted-small" style="margin-left:8px">具体课程时间与考场以 HUB 教务系统为准</span>
        </div>
        <button type="button" class="btn-soft btn-xs" id="openCustomExamImportBtn">导入个人/HUB考表</button>
      </div>
      <div class="exam-countdown-grid">${cards}</div>
      <details id="customExamImportBox" class="admin-bulk-details" hidden>
        <summary>粘贴考表 CSV（保存在本地浏览器，实时倒计时）</summary>
        <textarea id="customExamCsvInput" rows="3" placeholder="每行一科：年级,课程名,YYYY-MM-DD,备注/考场&#10;大二,模拟电子技术,2027-01-08,西十二 N201 闭卷"></textarea>
        <div class="admin-inline-actions">
          <button type="button" class="btn-primary btn-xs" id="saveCustomExamCsvBtn">保存倒计时</button>
          <button type="button" class="btn-ghost btn-xs" id="clearCustomExamCsvBtn">清空自填</button>
        </div>
      </details>
    </div>`;

  host.querySelector("#openCustomExamImportBtn")?.addEventListener("click", () => {
    const box = host.querySelector("#customExamImportBox");
    if (!box) return;
    box.hidden = !box.hidden;
    box.open = !box.hidden;
  });
  host.querySelector("#saveCustomExamCsvBtn")?.addEventListener("click", () => {
    const txt = host.querySelector("#customExamCsvInput")?.value || "";
    const lines = txt
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = [];
    let skipped = 0;
    for (const line of lines) {
      const cols = parseExamCsvLine(line);
      const grade = cols[0] || "自填";
      const title = cols[1] || "";
      const dateStr = cols[2] || "";
      const note = cols[3] || "";
      if (cols.length >= 3 && title && isValidIsoDate(dateStr)) {
        rows.push({ grade, title, date: dateStr, note });
      } else {
        skipped += 1;
      }
    }
    if (!rows.length) {
      showToast("未解析出有效日历日期行，请按「年级,课程名,YYYY-MM-DD,备注」格式填写合法日期");
      return;
    }
    try {
      localStorage.setItem("aiaadc-custom-exams-v1", JSON.stringify(rows));
    } catch {}
    showToast(
      skipped > 0
        ? `已添加 ${rows.length} 门考试倒计时（已拦截 ${skipped} 行非法日期或空课程名）`
        : `已添加 ${rows.length} 门考试倒计时`
    );
    renderExamCountdown();
  });
  host.querySelector("#clearCustomExamCsvBtn")?.addEventListener("click", () => {
    localStorage.removeItem("aiaadc-custom-exams-v1");
    showToast("已清空自定义考表");
    renderExamCountdown();
  });
}

/* ---------- VIEW 4: Exams Showcase (77 v2.1 Dual-PDF Pairs + Progress Check-in) ---------- */
function getExamProgressKey() {
  const scope = auth?.getActiveScopeId?.() || "guest";
  return `${EXAM_PROGRESS_PREFIX}${scope}`;
}

function loadExamProgressMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(getExamProgressKey()) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const clean = {};
    for (const [k, v] of Object.entries(raw)) {
      if (v === "doing" || v === "done") clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

function saveExamProgressMap(map) {
  try {
    localStorage.setItem(getExamProgressKey(), JSON.stringify(map));
  } catch (err) {
    console.warn("[AIAADC] exam progress save failed:", err);
  }
}

function getExamStatus(progressMap, examId) {
  const v = progressMap?.[examId];
  return v === "doing" || v === "done" ? v : "todo";
}

function cycleExamProgress(examId) {
  if (!examId) return "todo";
  const map = loadExamProgressMap();
  const cur = getExamStatus(map, examId);
  const next = EXAM_STATUS_ORDER[(EXAM_STATUS_ORDER.indexOf(cur) + 1) % EXAM_STATUS_ORDER.length];
  if (next === "todo") delete map[examId];
  else map[examId] = next;
  saveExamProgressMap(map);
  return next;
}

function renderExams() {
  renderExamCountdown();
  const { completed = [], batchesInProgress = [], summary = null } = state.exams;
  const progressMap = loadExamProgressMap();
  const totalCount = completed.length;
  let doneCount = 0;
  let doingCount = 0;
  for (const item of completed) {
    const st = getExamStatus(progressMap, item.id);
    if (st === "done") doneCount += 1;
    else if (st === "doing") doingCount += 1;
  }
  const todoCount = Math.max(0, totalCount - doneCount - doingCount);
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const progressBar = $("#examProgressBar");
  if (progressBar) {
    progressBar.innerHTML = `
      <div class="exam-progress-head">
        <div>
          <strong>${totalCount} 套双卷刷题进度打卡</strong>
          <span class="muted-small tabular-nums" style="margin-left:8px">已吃透 ${doneCount} / ${totalCount} 套 · 刷题中 ${doingCount} 套 · 完成度 ${pct}%</span>
        </div>
        <span class="exam-progress-pct">${pct}%</span>
      </div>
      <div class="exam-progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="真题刷题完成度 ${pct}%">
        <div class="exam-progress-fill" style="width:${pct}%"></div>
      </div>
      <div class="exam-status-pills pill-row" role="group" aria-label="按刷题状态筛选">
        <button class="pill${state.examStatus === "all" ? " is-active" : ""}" type="button" data-exam-status="all" aria-pressed="${state.examStatus === "all" ? "true" : "false"}">全部 ${totalCount}</button>
        <button class="pill${state.examStatus === "todo" ? " is-active" : ""}" type="button" data-exam-status="todo" aria-pressed="${state.examStatus === "todo" ? "true" : "false"}">未刷 ${todoCount}</button>
        <button class="pill${state.examStatus === "doing" ? " is-active" : ""}" type="button" data-exam-status="doing" aria-pressed="${state.examStatus === "doing" ? "true" : "false"}">刷题中 ${doingCount}</button>
        <button class="pill${state.examStatus === "done" ? " is-active" : ""}" type="button" data-exam-status="done" aria-pressed="${state.examStatus === "done" ? "true" : "false"}">已吃透 ${doneCount}</button>
      </div>
    `;
  }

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
    const st = getExamStatus(progressMap, item.id);
    if (state.examStatus !== "all" && st !== state.examStatus) return false;
    if (!q) return true;
    const hay = `${item.title} ${item.course} ${item.grade} ${item.repo} ${item.subtitle || ""}`.toLowerCase();
    return matchesMultiWord(hay, q);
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
        const st = getExamStatus(progressMap, item.id);
        const stLabel = EXAM_STATUS_META[st]?.label || "未刷";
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
          <button
            class="exam-status-btn is-${st}"
            type="button"
            data-exam-progress="${esc(item.id)}"
            data-status="${st}"
            title="点击循环切换刷题状态：未刷 → 刷题中 → 已吃透"
            aria-label="切换刷题状态（当前：${stLabel}）"
          >
            <span>${stLabel}</span>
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

function populateFileRepoOptions() {
  const sel = $("#fileRepoSelect");
  if (!sel) return;
  const prev = state.fileRepo;
  const list = state.resources.filter(
    (r) => !state.fileGrade || r.grade === state.fileGrade
  );
  sel.innerHTML = [
    `<option value="">全部课程（${list.length}）</option>`,
    ...list.map((r) => `<option value="${esc(r.name)}">${esc(r.title)}</option>`),
  ].join("");
  if (prev && list.some((r) => r.name === prev)) {
    sel.value = prev;
  } else {
    sel.value = "";
    state.fileRepo = "";
  }
}

function getFilteredGlobalFiles() {
  const q = state.fileQuery.trim().toLowerCase();
  const list = state.files.filter((f) => {
    if (state.fileExt === "all" && isHiddenTexFile(f, q)) return false;
    if (state.fileGrade && f.grade !== state.fileGrade) return false;
    if (state.fileRepo && f.repo !== state.fileRepo) return false;
    if (state.fileCat !== "all" && classifyFileCategory(f) !== state.fileCat) return false;
    if (state.examOnly && !isExamOrSolFile(f)) return false;
    if (state.fileExt === "ppt" && !["ppt", "pptx"].includes(f.ext)) return false;
    else if (state.fileExt === "doc" && !["doc", "docx"].includes(f.ext)) return false;
    else if (state.fileExt === "other" && KNOWN_FILE_FILTER_EXTS.has(String(f.ext || "").toLowerCase())) return false;
    else if (!["all", "ppt", "doc", "other"].includes(state.fileExt) && f.ext !== state.fileExt) return false;
    if (!q) return true;
    return matchesMultiWord(`${f.name} ${f.path} ${f.repoTitle} ${f.repo} ${f.grade}`, q);
  });

  if (state.fileSort === "year-desc") {
    return list.slice().sort((a, b) => (extractFileYear(b) - extractFileYear(a)) || a.name.localeCompare(b.name, "zh-CN"));
  }
  if (state.fileSort === "year-asc") {
    return list.slice().sort((a, b) => {
      const ya = extractFileYear(a) || 9999;
      const yb = extractFileYear(b) || 9999;
      return (ya - yb) || a.name.localeCompare(b.name, "zh-CN");
    });
  }
  if (state.fileSort === "name-asc") {
    return list.slice().sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }
  if (state.fileSort === "size-desc") {
    return list.slice().sort((a, b) => Number(b.size || 0) - Number(a.size || 0));
  }
  return list;
}

function renderFiles() {
  const items = getFilteredGlobalFiles();
  lastGlobalShownFiles = items.slice(0, state.fileLimit);

  const curQuery = state.fileQuery.trim();
  $$("#filesQuickHotBar .hot-chip[data-hot-query]").forEach((btn) => {
    const active = Boolean(curQuery) && btn.dataset.hotQuery === curQuery;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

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
      if (!matchesMultiWord(hay, q)) return null;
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
    if (isHiddenTexFile(f, q)) continue;
    const name = String(f.name || "").toLowerCase();
    const hay = `${f.name} ${f.path} ${f.repoTitle} ${f.repo} ${f.grade}`.toLowerCase();
    if (!matchesMultiWord(hay, q)) continue;
    let score = 1;
    if (name.includes(q)) score += 5;
    if (isExamOrSolFile(f)) score += 1.5;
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
    const footerBtns = [];
    if (repoMatches.length > 0) {
      footerBtns.push(`
      <button type="button" class="popover-jump-btn" data-popover-jump="explorer">
        <span>在课程目录查看（${repoMatches.length}）</span>
        ${icon("arrowRight", "icon-xs")}
      </button>`);
    }
    if (fileMatches.length > 0) {
      footerBtns.push(`
      <button type="button" class="popover-jump-btn" data-popover-jump="files">
        <span>在全库文件查看（${fileMatches.length}）</span>
        ${icon("arrowRight", "icon-xs")}
      </button>`);
    }
    footerEl.innerHTML = footerBtns.join("");
  }

  state.popoverIndex = -1;
  pop.hidden = false;
  if (input) input.setAttribute("aria-expanded", "true");
}

function getVisiblePopoverNavItems() {
  return $$("#searchPopover .popover-item, #searchPopover .popover-jump-btn").filter(
    (el) => !el.closest("[hidden]")
  );
}

function movePopoverHighlight(delta) {
  const pop = $("#searchPopover");
  if (!pop || pop.hidden) return false;
  const items = getVisiblePopoverNavItems();
  if (!items.length) return false;

  if (state.popoverIndex < 0) {
    state.popoverIndex = delta > 0 ? 0 : items.length - 1;
  } else {
    state.popoverIndex = (state.popoverIndex + delta + items.length) % items.length;
  }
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
    const safeTargetPath = targetPath.replace(/`/g, "'");
    const issueTitle = `[补档] ${note.replace(/[\r\n]+/g, " ").slice(0, 120)}`;
    let issueBody = `- 目标课程：${r?.title || repoName}\n- 归档目录：\`${safeTargetPath}\`\n- 署名：${author}\n- 资料说明：${note}${fileNames ? `\n- 待传文件：${fileNames}` : ""}`;
    if (issueBody.length > 2500) {
      issueBody = `${issueBody.slice(0, 2484)}\n...(内容过长已截断)`;
    }
    $("#uploadIssueBtn").href = `${issueBase}?title=${encodeURIComponent(
      issueTitle
    )}&body=${encodeURIComponent(issueBody)}`;
  }

  const checks = $$("#uploadChecklist input[type='checkbox']");
  const checkLabels = [
    "已检查不含手机号、学号表、密码或 API Key 等隐私信息",
    "单文件小于 25 MB，常用文档已解压而非整包 .rar/.exe",
    "非重复副本（已避免 xxx (1).pdf 类重复命名）",
    "已注明来源或授课教师，仅供校内非商业学习交流",
  ];
  const checklistLines = checkLabels.map((lbl, idx) => {
    const checked = Boolean(checks[idx]?.checked);
    return `- [${checked ? "x" : " "}] ${lbl}`;
  });

  const prText = [
    "## 本次分享资料",
    `- 目标仓库：AIAADC/${realGhRepo}`,
    `- 归档目录：${targetPath}`,
    `- 贡献者署名：${author}`,
    `- 资料说明：${note}`,
    ...(fileNames ? [`- 包含文件：${fileNames}`] : []),
    "",
    "## 自查确认",
    ...checklistLines,
  ].join("\n");
  if ($("#uploadPrPreview")) $("#uploadPrPreview").textContent = prText;

  const safeGitNote = note
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/`/g, "\\`")
    .replace(/\$/g, "\\$")
    .replace(/[\r\n]+/g, " ");
  const gitText = [
    `git clone https://github.com/<你的用户名>/${realGhRepo}.git`,
    `cd ${realGhRepo}`,
    "git checkout -b feat/add-resource",
    `# 把文件放到 ${targetPath}`,
    "git add .",
    `git commit -m "docs: add ${safeGitNote}"`,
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

const FORBIDDEN_UPLOAD_EXTS = new Set(["exe", "msi", "bat", "cmd", "sh", "dll"]);

function handleStageFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const blocked = [];
  let added = 0;
  for (const file of files) {
    const idx = file.name.lastIndexOf(".");
    const ext = idx > 0 ? file.name.slice(idx + 1).toLowerCase() : "";
    if (FORBIDDEN_UPLOAD_EXTS.has(ext)) {
      blocked.push(file.name);
      continue;
    }
    const blobUrl = URL.createObjectURL(file);
    state.stagedFiles.push({
      name: file.name,
      ext,
      size: file.size,
      rawUrl: blobUrl,
      viewUrl: "",
    });
    added += 1;
  }
  renderStagedFiles();
  updateUploadPreview();
  if (blocked.length && added > 0) {
    showToast(`已添加 ${added} 个文件，已拦截禁止上传的可执行文件：${blocked.join("、")}`);
  } else if (blocked.length) {
    showToast(`禁止暂存可执行/脚本文件（.exe/.msi/.bat/.cmd/.sh/.dll）：${blocked.join("、")}`);
  } else if (added > 0) {
    showToast(`已添加 ${added} 个文件，可点「在线预览」确认效果`);
  }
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

  const authSt = auth?.getState?.();
  if (!authSt?.session) {
    list.innerHTML = `<p class="muted-small">请先登录 A 院同学账号，登录后提交的资料审核进度将显示在此处。</p>`;
    return;
  }

  const mine = state.submissions.filter((s) => !String(s.id || "").startsWith("seed-")).slice(0, 8);
  if (!mine.length) {
    list.innerHTML = `<p class="muted-small">你还没有提交过资料，选择文件并点「提交至审核队列」后可在此实时查看审核状态。</p>`;
    return;
  }

  list.innerHTML = mine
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

function syncAccountButton() {
  const btn = $("#accountBtn");
  const lbl = $("#accountBtnLabel");
  if (!btn || !lbl || !auth) return;
  const st = auth.getState();
  btn.classList.toggle("is-student", Boolean(st.isStudent));
  btn.classList.toggle("is-admin", Boolean(st.isAdmin));
  if (st.isAdmin) {
    lbl.textContent = st.session.username || "管理员";
    btn.title = `已登录管理员：${st.session.identity}`;
  } else if (st.isStudent) {
    lbl.textContent = st.session.name || st.session.studentId;
    btn.title = `已登录同学：${st.session.identity}`;
  } else {
    lbl.textContent = "登录";
    btn.title = "同学学号登录 / 管理员登录";
  }
}

function openAuthModal(tab = "student") {
  const modal = $("#authModal");
  const backdrop = $("#authModalBackdrop");
  if (!modal || !auth) return;
  state.authModalTab = ["student", "register", "admin"].includes(tab) ? tab : "student";
  modal.hidden = false;
  if (backdrop) backdrop.hidden = false;
  renderAuthModal();
  syncBodyScrollLock();
}

function closeAuthModal() {
  const modal = $("#authModal");
  const backdrop = $("#authModalBackdrop");
  if (modal) modal.hidden = true;
  if (backdrop) backdrop.hidden = true;
  syncBodyScrollLock();
}

function setAuthAlert(alertSelector, msg, invalidInputSelectors = []) {
  const el = $(alertSelector);
  if (el) {
    el.textContent = msg;
    el.hidden = false;
    // Restart subtle shake animation on repeated submit errors
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
  }
  invalidInputSelectors.forEach((sel) => {
    const inp = $(sel);
    inp?.closest(".auth-input-wrap")?.classList.add("is-invalid");
  });
}

function clearAuthHintErrors() {
  ["#authStuHint", "#authRegHint", "#authAdmHint"].forEach((s) => $(s)?.classList.remove("auth-error-hint"));
  ["#authStuAlert", "#authRegAlert", "#authAdmAlert", "#authPwdAlert", "#adminGateAlert"].forEach((s) => {
    const el = $(s);
    if (el) {
      el.hidden = true;
      el.textContent = "";
    }
  });
  $$(".auth-input-wrap.is-invalid").forEach((w) => w.classList.remove("is-invalid"));
}

function setAuthHintError(selector, msg) {
  const alertMap = {
    "#authStuHint": "#authStuAlert",
    "#authRegHint": "#authRegAlert",
    "#authAdmHint": "#authAdmAlert",
  };
  if (alertMap[selector]) {
    setAuthAlert(alertMap[selector], msg);
    return;
  }
  const el = $(selector);
  if (!el) return;
  el.textContent = msg;
  el.classList.add("auth-error-hint");
}

function setAuthBtnBusy(btn, busy, busyLabel = "验证中…") {
  if (!btn) return;
  const labelEl = btn.querySelector(".auth-btn-label");
  if (busy) {
    if (!btn.dataset.origLabel) btn.dataset.origLabel = labelEl ? labelEl.textContent : btn.textContent;
    btn.disabled = true;
    btn.classList.add("is-busy");
    if (labelEl) labelEl.textContent = busyLabel;
    else btn.textContent = busyLabel;
  } else {
    btn.disabled = false;
    btn.classList.remove("is-busy");
    if (btn.dataset.origLabel) {
      if (labelEl) labelEl.textContent = btn.dataset.origLabel;
      else btn.textContent = btn.dataset.origLabel;
      delete btn.dataset.origLabel;
    }
  }
}

function setAuthBtnLabel(btn, text) {
  if (!btn) return;
  const labelEl = btn.querySelector(".auth-btn-label");
  if (labelEl) labelEl.textContent = text;
  else btn.textContent = text;
  delete btn.dataset.origLabel;
}

function renderAuthConnBadge(st) {
  const badge = $("#authConnBadge");
  const txt = $("#authConnText");
  if (!badge || !txt) return;
  badge.classList.remove("is-checking", "is-online", "is-local", "is-offline");
  if (!st.isRemoteMode) {
    badge.classList.add("is-local");
    txt.textContent = "本机加盐哈希模式";
  } else if (!st.remoteStatus?.loaded) {
    badge.classList.add("is-checking");
    txt.textContent = "正在连接云端 D1 服务…";
  } else if (st.remoteStatus.ok) {
    badge.classList.add("is-online");
    txt.textContent = "云端 D1 服务已连接";
  } else {
    badge.classList.add("is-offline");
    txt.textContent = "云端服务暂不可达";
  }
}

function renderAuthModal() {
  if (!auth) return;
  const st = auth.getState();
  const outBody = $("#authLoggedOutBody");
  const profBody = $("#authProfileBody");
  if (!outBody || !profBody) return;

  renderAuthConnBadge(st);
  outBody.hidden = Boolean(st.session);
  profBody.hidden = !st.session;

  if (st.session) {
    const isAdmin = st.isAdmin;
    if ($("#authModalEyebrow")) $("#authModalEyebrow").textContent = isAdmin ? "ADMIN CONSOLE" : "STUDENT PROFILE";
    if ($("#authModalTitle")) $("#authModalTitle").textContent = isAdmin ? "管理员账号信息" : "我的学习账号";
    if ($("#authModalSubtitle")) {
      $("#authModalSubtitle").textContent = isAdmin
        ? "你已获得学院资源库与加密 AI 配置管理权限"
        : "你的收藏、阅读进度与批注笔记已按学号独立保存";
    }
    if ($("#authProfileAvatar")) {
      const ch = (isAdmin ? (st.session.username || "管") : (st.session.name || "A")).trim().slice(0, 1).toUpperCase();
      $("#authProfileAvatar").textContent = ch || "A";
    }
    if ($("#authProfileBadge")) $("#authProfileBadge").textContent = isAdmin ? "管理员" : "A 院同学";
    if ($("#authProfileTitle")) $("#authProfileTitle").textContent = st.session.identity || "已登录";
    if ($("#authProfileMeta")) {
      $("#authProfileMeta").textContent = isAdmin
        ? `${st.isRemoteMode ? "云端 D1 后端验证" : "本机加盐哈希"} · 学生名册 ${st.rosterCount} 人`
        : `${st.session.className || "人工智能与自动化学院"} · 已开启独立批注空间`;
    }
    const qInfo = auth.getAiQuotaInfo();
    const qWrap = $("#authQuotaWrap");
    if (qWrap) qWrap.hidden = isAdmin;
    if (!isAdmin) {
      if ($("#authQuotaText")) $("#authQuotaText").textContent = `${qInfo.used} / ${qInfo.quota} 次`;
      if ($("#authQuotaFill")) {
        const pct = qInfo.quota > 0 ? Math.min(100, Math.round((qInfo.used / qInfo.quota) * 100)) : 100;
        $("#authQuotaFill").style.width = `${pct}%`;
      }
    }
    if ($("#authGoAdminBtn")) $("#authGoAdminBtn").hidden = !isAdmin;
    if ($("#authStuPwdDetails")) $("#authStuPwdDetails").hidden = isAdmin;
    return;
  }

  const tabMeta = {
    student: {
      idx: 0,
      eyebrow: "STUDENT ACCESS",
      title: "欢迎回来",
      subtitle: "使用学号与密码登录，解锁 AI 助教与资料上传",
    },
    register: {
      idx: 1,
      eyebrow: "FIRST-TIME ACTIVATION",
      title: "激活同学账号",
      subtitle: "核验本院学号与真实姓名，设定专属登录密码",
    },
    admin: {
      idx: 2,
      eyebrow: "ADMIN CONSOLE",
      title: "管理员登录",
      subtitle: "管理全院名册、投稿审核与云端加密 AI Key",
    },
  };
  const meta = tabMeta[state.authModalTab] || tabMeta.student;
  if ($("#authModalEyebrow")) $("#authModalEyebrow").textContent = meta.eyebrow;
  if ($("#authModalTitle")) $("#authModalTitle").textContent = meta.title;
  if ($("#authModalSubtitle")) $("#authModalSubtitle").textContent = meta.subtitle;

  const tabsWrap = $(".auth-tabs");
  if (tabsWrap) tabsWrap.dataset.activeIndex = String(meta.idx);
  clearAuthHintErrors();
  $$("[data-auth-tab]").forEach((b) => {
    const active = b.dataset.authTab === state.authModalTab;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
  });
  if ($("#authStudentForm")) $("#authStudentForm").hidden = state.authModalTab !== "student";
  if ($("#authRegisterForm")) $("#authRegisterForm").hidden = state.authModalTab !== "register";
  if ($("#authAdminForm")) $("#authAdminForm").hidden = state.authModalTab !== "admin";

  const stuHint = $("#authStuHint");
  if (stuHint) {
    stuHint.textContent = st.isRemoteMode
      ? "浏览与下载免登录 · AI 助教与上传需验证身份"
      : "首次使用请切换至「首次注册」核验学号姓名并设定密码。";
  }

  const regHint = $("#authRegHint");
  if (regHint) {
    regHint.textContent = st.isRemoteMode
      ? "须与管理员导入的学院名册完全一致；密码至少 6 位。"
      : st.policy.studentLoginMode === "roster"
        ? `严格名册模式：仅限已导入名册的 ${st.rosterCount} 名同学核验注册。`
        : "请输入 10 位华科学号（如 U202412345）和真实姓名完成注册。";
  }

  const isSetup = !st.isRemoteMode && !st.hasLocalAdmin;
  if ($("#authAdmPwdLabel")) $("#authAdmPwdLabel").textContent = isSetup ? "设定管理员密码" : "管理员密码";
  if ($("#authAdmConfirmWrap")) $("#authAdmConfirmWrap").hidden = !isSetup;
  setAuthBtnLabel($("#authAdmSubmitBtn"), isSetup ? "初始化并进入管理员端" : "登录管理员端");
  if ($("#authAdmHint")) {
    $("#authAdmHint").textContent = isSetup
      ? "首次使用：由你设定管理员账号与密码（PBKDF2-SHA256 加盐哈希保存在本机）。"
      : st.isRemoteMode
        ? st.remoteStatus?.hasAdmin === false
          ? "检测到云端尚未初始化管理员账号，请先在本机执行一次性初始化命令。"
          : "受保护管理入口 · 所有操作经云端 JWT 与 D1 实时鉴权。"
        : `输入管理员账号（${st.localAdminUsername || "已设定"}）与密码登录。`;
  }
}

async function renderAdminRoster() {
  const listEl = $("#adminRosterList");
  const cntEl = $("#rosterCountLabel");
  if (!listEl || !auth) return;
  let rows = [];
  try {
    rows = await auth.fetchStudents();
  } catch (err) {
    listEl.innerHTML = `<div class="empty-card"><p>加载学生名册失败：${esc(err.message)}</p></div>`;
    return;
  }
  if (cntEl) cntEl.textContent = `共 ${rows.length} 人`;
  const q = state.rosterQuery.trim().toLowerCase();
  const filtered = q
    ? rows.filter((s) => `${s.studentId} ${s.name} ${s.className}`.toLowerCase().includes(q))
    : rows;
  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-card"><p>${q ? "未找到匹配同学" : "还没有导入学生名册，请在上方添加或批量粘贴 CSV 导入。"}</p></div>`;
    return;
  }
  listEl.innerHTML = filtered
    .slice(0, 120)
    .map(
      (s) => `
      <div class="admin-roster-row">
        <div class="admin-roster-main">
          <strong>${esc(s.name)} <span class="muted-small mono">(${esc(s.studentId)})</span></strong>
          <span class="muted-small">${esc(s.className || "未填班级")} · 今日 AI 已用 ${s.usedToday || 0}/${s.dailyQuota} 次</span>
        </div>
        <div class="admin-roster-ctrls">
          <span class="chip ${s.registered ? "chip-gold" : "chip-neutral"}">${s.registered ? "已注册" : "待注册"}</span>
          <span class="status-badge ${s.enabled ? "status-badge--approved" : "status-badge--rejected"}">${s.enabled ? "已启用" : "已停用"}</span>
          ${s.registered ? `<button type="button" class="btn-soft btn-xs" data-stu-reset="${esc(s.studentId)}" title="清空密码让该同学重新注册设密">重置密码</button>` : ""}
          <button type="button" class="btn-soft btn-xs" data-stu-toggle="${esc(s.studentId)}" data-stu-enabled="${s.enabled ? "1" : "0"}">${s.enabled ? "停用" : "启用"}</button>
          <button type="button" class="btn-danger-ghost btn-xs" data-stu-del="${esc(s.studentId)}">删除</button>
        </div>
      </div>`
    )
    .join("");
}

function renderUploadLoginGate() {
  const banner = $("#uploadLoginGateBanner");
  if (!banner || !auth) return;
  const st = auth.getState();
  const mustLogin = Boolean(st.policy.requireLoginForUpload && !st.session);
  banner.hidden = !mustLogin;
  const authorInp = $("#uploadAuthorInput");
  if (authorInp && !authorInp.value.trim() && st.isStudent) {
    authorInp.value = `${st.session.className || "A院"}-${st.session.name}`;
  }
}

function updateAdminAiResolvedPreview() {
  const box = $("#adminAiResolvedUrl");
  if (!box) return;
  const protocol = $("#adminAiProtocol")?.value || "openai-chat";
  const baseUrl = $("#adminAiEndpointInput")?.value.trim() || "";
  const model = $("#adminAiModelInput")?.value.trim() || "";
  if (!baseUrl) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  const chatUrl =
    typeof auth?.normalizeAiEndpoint === "function"
      ? auth.normalizeAiEndpoint(baseUrl, protocol, model)
      : baseUrl;
  const modelsUrl =
    typeof auth?.buildAiModelsUrl === "function"
      ? auth.buildAiModelsUrl(baseUrl, protocol)
      : "";
  box.hidden = false;
  box.innerHTML = `
    <div class="ai-resolved-line">
      <span class="ai-resolved-tag">实际请求地址</span>
      <code>${esc(chatUrl)}</code>
    </div>
    ${modelsUrl ? `<div class="ai-resolved-line ai-resolved-line--sub"><span class="ai-resolved-tag">模型列表地址</span><code>${esc(modelsUrl)}</code></div>` : ""}
  `;
}

async function renderAdminAiSettings() {
  if (!auth) return;
  const st = auth.getState();
  const cfg = await (
    typeof auth.fetchRemoteAiConfig === "function"
      ? auth.fetchRemoteAiConfig()
      : auth.fetchAdminAiConfig()
  ).catch(() => st.policy);
  if ($("#adminAiEnabledToggle")) $("#adminAiEnabledToggle").checked = Boolean(cfg.aiEnabled ?? cfg.ai_enabled ?? cfg.enabled ?? true);
  if ($("#adminAiRequireLoginToggle")) {
    $("#adminAiRequireLoginToggle").checked = st.isRemoteMode ? true : Boolean(cfg.requireLoginForAi ?? cfg.require_login ?? true);
    $("#adminAiRequireLoginToggle").disabled = Boolean(st.isRemoteMode);
    $("#adminAiRequireLoginToggle").title = st.isRemoteMode ? "云端代理强制登录后调用，防止匿名盗用 API 额度" : "";
  }
  if ($("#adminAiRequireUploadLoginToggle")) $("#adminAiRequireUploadLoginToggle").checked = Boolean(cfg.requireLoginForUpload ?? true);
  if ($("#adminAiProtocol")) $("#adminAiProtocol").value = cfg.protocol || cfg.aiProtocol || "openai-chat";
  if ($("#adminAiEndpointInput")) {
    const savedBase = cfg.baseUrl || cfg.base_url || cfg.aiEndpoint || cfg.endpoint || "";
    $("#adminAiEndpointInput").value = savedBase;
    $("#adminAiEndpointInput").dataset.savedBaseUrl = savedBase;
    $("#adminAiEndpointInput").dataset.hasSavedKey = cfg.hasKey ? "1" : "0";
  }
  if ($("#adminAiModelInput")) $("#adminAiModelInput").value = cfg.model || cfg.aiModel || "";
  if ($("#adminAiKeyInput")) {
    $("#adminAiKeyInput").placeholder = st.isRemoteMode && cfg.hasKey
      ? `已加密保存（${cfg.keyPreview || "已配置"}），留空则保持不变`
      : "sk-...（不会回显或写入仓库）";
  }
  if ($("#adminAiQuotaInput")) $("#adminAiQuotaInput").value = String(cfg.defaultDailyQuota ?? cfg.default_daily_quota ?? 20);
  if ($("#adminAiSystemPromptInput")) $("#adminAiSystemPromptInput").value = cfg.systemPrompt || cfg.system_prompt || auth.DEFAULT_SYSTEM_PROMPT;
  updateAdminAiResolvedPreview();
  if ($("#adminAiStatusText")) {
    const rt = auth.getAiRuntime();
    $("#adminAiStatusText").textContent = rt.canUseLive
      ? `当前就绪：${rt.modelLabel}${st.isRemoteMode && cfg.encryptedAtRest ? " · D1 AES-256-GCM 已加密" : ""}`
      : st.isRemoteMode && cfg.hasKey
        ? `已保存 Key（${cfg.keyPreview || "****"}），请勾选「开启全站 AI 助教」并保存`
        : "当前未填 Key（学生端可一键复制截图+提问词）";
  }
}

function csvSafeCell(v) {
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function renderAdminWorkbench() {
  const loginBox = $("#adminLoginBox");
  const bench = $("#adminWorkbench");
  const st = auth?.getState?.() || { isAdmin: false, isRemoteMode: false, hasLocalAdmin: false, policy: {} };
  const isAuthed = Boolean(st.isAdmin);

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

  if (!isAuthed) {
    const isSetup = !st.isRemoteMode && !st.hasLocalAdmin;
    if ($("#adminGateTitle")) $("#adminGateTitle").textContent = isSetup ? "首次设置管理员账号密码" : "管理员端登录";
    if ($("#adminGateDesc")) {
      $("#adminGateDesc").textContent = isSetup
        ? "由你自己命名管理员账号并设置密码。密码仅以加盐 PBKDF2-SHA256 哈希保存在你的浏览器中，GitHub 公开代码里不含任何明文密码。"
        : st.isRemoteMode
          ? st.remoteStatus?.hasAdmin === false
            ? "已连接云端后端（D1），检测到管理员尚未初始化。请先在本机执行一次性初始化命令设置你的账号和密码。"
            : "已连接云端认证后端，请输入管理员账号与密码。"
          : "请输入你之前设定的管理员账号和密码（连续输错 5 次将临时锁定 30 秒）。";
    }
    if ($("#adminConfirmWrap")) $("#adminConfirmWrap").hidden = !isSetup;
    setAuthBtnLabel($("#adminLoginBtn"), isSetup ? "完成初始化并登录" : "登录管理员端");
    if ($("#adminModeHint")) {
      $("#adminModeHint").textContent = st.isRemoteMode
        ? `云端后端：${st.apiBase}`
        : `当前为本机安全哈希模式 · 后续部署后端后填入 config.js 即可全院跨设备同步`;
    }
    return;
  }

  if ($("#adminIdentityLabel")) $("#adminIdentityLabel").textContent = st.session.identity;
  if ($("#adminBackendBadge")) $("#adminBackendBadge").textContent = st.isRemoteMode ? "云端后端模式" : "本机哈希模式";
  if ($("#adminLoginModeSelect")) {
    $("#adminLoginModeSelect").value = st.isRemoteMode ? "roster" : (st.policy.studentLoginMode || "format");
    $("#adminLoginModeSelect").disabled = Boolean(st.isRemoteMode);
    $("#adminLoginModeSelect").title = st.isRemoteMode ? "云端后端固定启用严格名册核验" : "";
  }
  if ($("#secNewUser")) {
    $("#secNewUser").disabled = Boolean(st.isRemoteMode);
    $("#secNewUser").placeholder = st.isRemoteMode ? "云端模式保持原账号" : "留空保持不变";
  }
  if ($("#secExportHashBtn")) $("#secExportHashBtn").hidden = Boolean(st.isRemoteMode);

  $$("#adminSectionTabs [data-admin-section]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.adminSection === state.adminSectionTab);
  });
  if ($("#adminSecReview")) $("#adminSecReview").hidden = state.adminSectionTab !== "review";
  if ($("#adminSecStudents")) $("#adminSecStudents").hidden = state.adminSectionTab !== "students";
  if ($("#adminSecAi")) $("#adminSecAi").hidden = state.adminSectionTab !== "ai";
  if ($("#adminSecSecurity")) $("#adminSecSecurity").hidden = state.adminSectionTab !== "security";

  if (state.adminSectionTab === "students") renderAdminRoster();
  if (state.adminSectionTab === "ai") renderAdminAiSettings();
  if (state.adminSectionTab === "security" && $("#secNewUser")) $("#secNewUser").value = st.session.username || "";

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
    syncActiveSearchHash();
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

  $("#filesQuickHotBar")?.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-hot-query]");
    if (!chip) return;
    const q = chip.dataset.hotQuery || "";
    state.fileQuery = q;
    state.fileLimit = 24;
    if ($("#fileSearchInput")) $("#fileSearchInput").value = q;
    renderFiles();
    syncActiveSearchHash();
  });

  $("#fileSearchInput")?.addEventListener("input", (e) => {
    state.fileQuery = e.target.value;
    state.fileLimit = 24;
    renderFiles();
    syncActiveSearchHash();
  });

  $("#examOnlyToggle")?.addEventListener("change", (e) => {
    state.examOnly = e.target.checked;
    state.fileLimit = 24;
    renderFiles();
  });

  $("#examProgressBar")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-exam-status]");
    if (!btn) return;
    state.examStatus = btn.dataset.examStatus || "all";
    renderExams();
  });

  $("#examCompletedGrid")?.addEventListener("click", (e) => {
    const statusBtn = e.target.closest("[data-exam-progress]");
    if (!statusBtn) return;
    e.stopPropagation();
    const id = statusBtn.dataset.examProgress;
    if (!id) return;
    const next = cycleExamProgress(id);
    const exam = (state.exams.completed || []).find((x) => x.id === id);
    renderExams();
    const statusLabel = EXAM_STATUS_META[next]?.toast || next;
    showToast(exam ? `已标记《${exam.title}》为「${statusLabel}」` : `刷题状态已切换为「${statusLabel}」`);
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

  $("#fileGradeSelect")?.addEventListener("change", (e) => {
    state.fileGrade = e.target.value || "";
    state.fileLimit = 24;
    populateFileRepoOptions();
    renderFiles();
  });

  $("#fileRepoSelect")?.addEventListener("change", (e) => {
    state.fileRepo = e.target.value || "";
    state.fileLimit = 24;
    renderFiles();
  });

  $("#fileCatSelect")?.addEventListener("change", (e) => {
    state.fileCat = e.target.value || "all";
    state.fileLimit = 24;
    renderFiles();
  });

  $("#fileSortSelect")?.addEventListener("change", (e) => {
    state.fileSort = e.target.value || "default";
    state.fileLimit = 24;
    renderFiles();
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
      const active = getVisiblePopoverNavItems()[state.popoverIndex];
      if (active) {
        e.preventDefault();
        active.click();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (searchPop && !searchPop.hidden) {
        closeSearchPopover();
      } else if (searchInput.value) {
        searchInput.value = "";
        if ($("#globalSearchClear")) $("#globalSearchClear").hidden = true;
      }
      searchInput.blur();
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
      navigateTo("files", { query: q, resetFilters: true });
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
        navigateTo("files", { query: q, resetFilters: true });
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
  $("#uploadChecklist")?.addEventListener("change", updateUploadPreview);

  $("#copyPrBtn")?.addEventListener("click", () => {
    copyText($("#uploadPrPreview")?.textContent || "", "已复制 PR 说明模板");
  });
  $("#copyGitBtn")?.addEventListener("click", () => {
    copyText($("#uploadGitPreview")?.textContent || "", "已复制 Git 命令");
  });

  $("#uploadSubmitLocalBtn")?.addEventListener("click", () => {
    const authSt = auth?.getState?.();
    if (authSt?.policy?.requireLoginForUpload && !authSt.session) {
      showToast("请先登录或注册 A 院同学账号后再提交资料");
      openAuthModal("student");
      return;
    }

    const checks = $$("#uploadChecklist input[type='checkbox']");
    const firstUnchecked = checks.find((cb) => !cb.checked);
    if (firstUnchecked) {
      showToast("请先勾选完成上传前全部 4 项自查确认后再提交！");
      firstUnchecked.scrollIntoView?.({ behavior: "smooth", block: "center" });
      firstUnchecked.focus();
      return;
    }

    const grade = $("#uploadGradeSelect")?.value || "大一";
    const repoName = $("#uploadRepoSelect")?.value || "Resources-for-freshman-in-AIA";
    const repoObj = findRepo(repoName);
    const folder =
      $("#uploadCustomPath")?.value.trim().replace(/\/$/, "") ||
      $("#uploadFolderSelect")?.value ||
      "";
    const author = $("#uploadAuthorInput")?.value.trim() || "匿名同学";
    const note = $("#uploadNoteInput")?.value.trim() || "学生上传课程资料，待维护同学审核。";

    const nowStr = new Date().toISOString().replace("T", " ").slice(0, 16);
    const nowTs = Date.now();

    if (state.stagedFiles.length > 0) {
      const newRecords = state.stagedFiles.map((f, idx) => ({
        id: `sub-${nowTs}-${idx}`,
        fileName: f.name,
        ext: f.ext || "file",
        size: Number(f.size || 0),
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
        rawUrl: f.rawUrl || "",
        viewUrl: repoObj?.githubUrl || "",
      }));
      state.submissions.unshift(...newRecords);
      state.stagedFiles = [];
      renderStagedFiles();
      updateUploadPreview();
      saveSubmissions();
      renderMySubmissions();
      renderAdminWorkbench();
      showToast(`已批量提交 ${newRecords.length} 份资料至待审核队列！可在「管理员审核台」在线阅览打分`);
    } else {
      const record = {
        id: `sub-${nowTs}`,
        fileName: `${repoObj?.title || repoName}_补充资料说明`,
        ext: "md",
        size: 0,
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
        rawUrl: "",
        viewUrl: repoObj?.githubUrl || "",
      };
      state.submissions.unshift(record);
      saveSubmissions();
      renderMySubmissions();
      renderAdminWorkbench();
      showToast("已提交补档说明至待审核队列（未附本地文件，可前往 GitHub 直传）");
    }
  });

  // Unified Account Modal & Auth Flows
  $("#accountBtn")?.addEventListener("click", () => openAuthModal("student"));
  $("#authCloseBtn")?.addEventListener("click", closeAuthModal);
  $("#authModalBackdrop")?.addEventListener("click", closeAuthModal);
  $$("[data-auth-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.authModalTab = btn.dataset.authTab;
      renderAuthModal();
    });
  });

  // Password show/hide toggle & auto-uppercase student IDs
  document.addEventListener("click", (e) => {
    const tog = e.target.closest("[data-pwd-toggle]");
    if (!tog) return;
    const inp = document.getElementById(tog.dataset.pwdToggle);
    if (!inp) return;
    const nextShow = inp.type === "password";
    inp.type = nextShow ? "text" : "password";
    tog.setAttribute("aria-pressed", nextShow ? "true" : "false");
    inp.focus({ preventScroll: true });
  });
  ["#authStuId", "#authRegId"].forEach((sel) => {
    $(sel)?.addEventListener("input", (e) => {
      const inp = e.target;
      const pos = inp.selectionStart;
      const upper = inp.value.toUpperCase();
      if (inp.value !== upper) {
        inp.value = upper;
        try { inp.setSelectionRange(pos, pos); } catch {}
      }
      inp.closest(".auth-input-wrap")?.classList.remove("is-invalid");
    });
  });

  $("#authStudentForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAuthHintErrors();
    const stuId = $("#authStuId")?.value.trim() || "";
    const pwd = $("#authStuPwd")?.value || "";
    const missing = [];
    if (!stuId) missing.push("#authStuId");
    if (!pwd) missing.push("#authStuPwd");
    if (missing.length) {
      setAuthAlert("#authStuAlert", "请填写完整的学号与登录密码", missing);
      $(missing[0])?.focus();
      return;
    }
    const btn = $("#authStuSubmitBtn");
    setAuthBtnBusy(btn, true, "正在验证身份…");
    try {
      const s = await auth.loginStudent(stuId, pwd);
      if ($("#authStuPwd")) $("#authStuPwd").value = "";
      closeAuthModal();
      showToast(`欢迎回来，${s.name || s.studentId}！`);
    } catch (err) {
      setAuthAlert("#authStuAlert", err.message, ["#authStuPwd"]);
      $("#authStuPwd")?.focus();
    } finally {
      setAuthBtnBusy(btn, false);
    }
  });

  $("#authJumpRegisterBtn")?.addEventListener("click", () => {
    state.authModalTab = "register";
    renderAuthModal();
    $("#authRegId")?.focus();
  });

  $("#authRegisterForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAuthHintErrors();
    const id = $("#authRegId")?.value.trim() || "";
    const name = $("#authRegName")?.value.trim() || "";
    const p1 = $("#authRegPwd")?.value || "";
    const p2 = $("#authRegConfirm")?.value || "";
    const missing = [];
    if (!id) missing.push("#authRegId");
    if (!name) missing.push("#authRegName");
    if (!p1) missing.push("#authRegPwd");
    if (!p2) missing.push("#authRegConfirm");
    if (missing.length) {
      setAuthAlert("#authRegAlert", "请完整填写学号、姓名与登录密码", missing);
      $(missing[0])?.focus();
      return;
    }
    if (p1.length < 6) {
      setAuthAlert("#authRegAlert", "请设置至少 6 位登录密码", ["#authRegPwd"]);
      $("#authRegPwd")?.focus();
      return;
    }
    if (p1 !== p2) {
      setAuthAlert("#authRegAlert", "两次输入的密码不一致，请重新核对", ["#authRegConfirm"]);
      $("#authRegConfirm")?.focus();
      return;
    }
    const btn = $("#authRegSubmitBtn");
    setAuthBtnBusy(btn, true, "核验并注册中…");
    try {
      const s = await auth.registerStudent(id, name, p1);
      if ($("#authRegPwd")) $("#authRegPwd").value = "";
      if ($("#authRegConfirm")) $("#authRegConfirm").value = "";
      closeAuthModal();
      showToast(`注册成功，欢迎你 ${s.name}！`);
    } catch (err) {
      setAuthAlert("#authRegAlert", err.message, ["#authRegId", "#authRegName"]);
    } finally {
      setAuthBtnBusy(btn, false);
    }
  });

  $("#authStuChangePwdForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAuthHintErrors();
    const oldP = $("#authStuOldPwd")?.value || "";
    const newP = $("#authStuNewPwd")?.value || "";
    if (!oldP || newP.length < 6) {
      setAuthAlert("#authPwdAlert", "请输入当前密码，并设置至少 6 位新密码", [!oldP ? "#authStuOldPwd" : "#authStuNewPwd"]);
      return;
    }
    try {
      await auth.changeStudentPassword(oldP, newP);
      if ($("#authStuOldPwd")) $("#authStuOldPwd").value = "";
      if ($("#authStuNewPwd")) $("#authStuNewPwd").value = "";
      showToast("密码已修改");
    } catch (err) {
      setAuthAlert("#authPwdAlert", err.message, ["#authStuOldPwd"]);
    }
  });

  $("#uploadGateLoginBtn")?.addEventListener("click", () => openAuthModal("student"));
  $("#uploadGateRegisterBtn")?.addEventListener("click", () => openAuthModal("register"));

  $("#authAdminForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAuthHintErrors();
    const u = $("#authAdmUser")?.value.trim() || "";
    const p = $("#authAdmPwd")?.value || "";
    const st = auth.getState();
    const isSetup = !st.isRemoteMode && !st.hasLocalAdmin;
    const missing = [];
    if (!u) missing.push("#authAdmUser");
    if (!p) missing.push("#authAdmPwd");
    if (missing.length) {
      setAuthAlert("#authAdmAlert", "请输入管理员账号与密码", missing);
      $(missing[0])?.focus();
      return;
    }
    const btn = $("#authAdmSubmitBtn");
    setAuthBtnBusy(btn, true, isSetup ? "初始化中…" : "正在验证…");
    try {
      if (isSetup) {
        const confirm = $("#authAdmConfirm")?.value || "";
        if (p !== confirm) {
          setAuthAlert("#authAdmAlert", "两次输入的密码不一致", ["#authAdmConfirm"]);
          return;
        }
        await auth.setupLocalAdmin(u, p);
        showToast(`管理员账号「${u}」已初始化并登录`);
      } else {
        await auth.loginAdmin(u, p);
        showToast("管理员登录成功");
      }
      if ($("#authAdmPwd")) $("#authAdmPwd").value = "";
      closeAuthModal();
      navigateTo("upload", { uploadTab: "admin" });
    } catch (err) {
      setAuthAlert("#authAdmAlert", err.message, ["#authAdmPwd"]);
      $("#authAdmPwd")?.focus();
    } finally {
      setAuthBtnBusy(btn, false);
    }
  });

  $("#authGoAdminBtn")?.addEventListener("click", () => {
    closeAuthModal();
    navigateTo("upload", { uploadTab: "admin" });
  });
  $("#authLogoutBtn")?.addEventListener("click", () => {
    auth.logout();
    closeAuthModal();
    showToast("已退出当前账号");
  });

  // Admin Gate Form (First-time setup OR login)
  $("#adminGateForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAuthHintErrors();
    const account = $("#adminAccountInput")?.value.trim() || "";
    const pwd = $("#adminTokenInput")?.value || "";
    const st = auth.getState();
    const isSetup = !st.isRemoteMode && !st.hasLocalAdmin;
    const missing = [];
    if (!account) missing.push("#adminAccountInput");
    if (!pwd) missing.push("#adminTokenInput");
    if (missing.length) {
      setAuthAlert("#adminGateAlert", "请输入管理员账号与密码", missing);
      $(missing[0])?.focus();
      return;
    }
    const btn = $("#adminLoginBtn");
    setAuthBtnBusy(btn, true, isSetup ? "初始化中…" : "正在验证…");
    try {
      if (isSetup) {
        const confirm = $("#adminConfirmInput")?.value || "";
        if (pwd !== confirm) {
          setAuthAlert("#adminGateAlert", "两次输入的密码不一致", ["#adminConfirmInput"]);
          return;
        }
        await auth.setupLocalAdmin(account, pwd);
        showToast(`已成功设定管理员「${account}」`);
      } else {
        await auth.loginAdmin(account, pwd);
        showToast(`欢迎回来，${account}`);
      }
      if ($("#adminTokenInput")) $("#adminTokenInput").value = "";
      if ($("#adminConfirmInput")) $("#adminConfirmInput").value = "";
      renderAdminWorkbench();
    } catch (err) {
      setAuthAlert("#adminGateAlert", err.message, ["#adminTokenInput"]);
    } finally {
      setAuthBtnBusy(btn, false);
    }
  });

  $("#adminLogoutBtn")?.addEventListener("click", () => {
    auth.logout();
    renderAdminWorkbench();
    showToast("已退出管理员端");
  });

  $("#adminSectionTabs")?.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-admin-section]");
    if (!tab) return;
    state.adminSectionTab = tab.dataset.adminSection || "review";
    renderAdminWorkbench();
  });

  // Admin Student Roster Controls
  $("#adminLoginModeSelect")?.addEventListener("change", (e) => {
    auth.savePolicy({ studentLoginMode: e.target.value });
    showToast(e.target.value === "roster" ? "已切换为严格名册核验模式" : "已切换为开放华科学号格式模式");
  });

  $("#rosterAddBtn")?.addEventListener("click", async () => {
    try {
      await auth.upsertStudent({
        studentId: $("#rosterAddId")?.value,
        name: $("#rosterAddName")?.value,
        className: $("#rosterAddClass")?.value,
        dailyQuota: $("#rosterAddQuota")?.value,
      });
      if ($("#rosterAddId")) $("#rosterAddId").value = "";
      if ($("#rosterAddName")) $("#rosterAddName").value = "";
      renderAdminRoster();
      showToast("已添加/更新学生信息");
    } catch (err) {
      showToast(err.message);
    }
  });

  $("#rosterBulkImportBtn")?.addEventListener("click", async () => {
    try {
      const res = await auth.importStudentsCsv($("#rosterBulkInput")?.value || "");
      const cnt = typeof res === "number" ? res : Number(res?.total || 0);
      const skipMsg = res?.skipped ? `（跳过 ${res.skipped} 行无效数据）` : "";
      if ($("#rosterBulkInput")) $("#rosterBulkInput").value = "";
      renderAdminRoster();
      showToast(`成功导入/更新 ${cnt} 名学生${skipMsg}`);
    } catch (err) {
      showToast(err.message);
    }
  });

  $("#rosterCsvFileInput")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await auth.importStudentsCsv(text);
      const cnt = typeof res === "number" ? res : Number(res?.total || 0);
      const skipMsg = res?.skipped ? `（跳过 ${res.skipped} 行无效数据）` : "";
      renderAdminRoster();
      showToast(`已从 CSV 导入/更新 ${cnt} 名学生${skipMsg}`);
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = "";
    }
  });

  $("#rosterExportBtn")?.addEventListener("click", async () => {
    const rows = await auth.fetchStudents();
    const csv = ["学号,姓名,班级,每日AI额度,状态", ...rows.map((s) => [s.studentId, s.name, s.className || "", s.dailyQuota, s.enabled ? "启用" : "停用"].map(csvSafeCell).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "AIAADC_学生名册.csv";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast("已导出学生名册 CSV");
  });

  $("#rosterSearchInput")?.addEventListener("input", (e) => {
    state.rosterQuery = e.target.value;
    renderAdminRoster();
  });

  $("#adminRosterList")?.addEventListener("click", async (e) => {
    const rst = e.target.closest("[data-stu-reset]");
    if (rst) {
      await auth.resetStudentPassword(rst.dataset.stuReset);
      renderAdminRoster();
      showToast(`已重置 ${rst.dataset.stuReset} 的密码，同学可重新注册设密`);
      return;
    }
    const tog = e.target.closest("[data-stu-toggle]");
    if (tog) {
      await auth.updateStudent(tog.dataset.stuToggle, { enabled: tog.dataset.stuEnabled !== "1" });
      renderAdminRoster();
      return;
    }
    const del = e.target.closest("[data-stu-del]");
    if (del) {
      await auth.deleteStudent(del.dataset.stuDel);
      renderAdminRoster();
      showToast("已移除该学生");
    }
  });

  // Admin AI Settings, Protocol Preview, Model Discovery & Live Output Test
  $("#adminAiProtocol")?.addEventListener("change", updateAdminAiResolvedPreview);
  $("#adminAiEndpointInput")?.addEventListener("input", updateAdminAiResolvedPreview);
  $("#adminAiModelInput")?.addEventListener("input", updateAdminAiResolvedPreview);

  $("#adminDiscoveredModels")?.addEventListener("change", (e) => {
    const picked = e.target.value;
    if (!picked) return;
    if ($("#adminAiModelInput")) $("#adminAiModelInput").value = picked;
    updateAdminAiResolvedPreview();
    showToast(`已选用模型：${picked}`);
  });

  function canAdminReuseSavedKey(baseUrl) {
    const epEl = $("#adminAiEndpointInput");
    const hasSavedKey = epEl?.dataset?.hasSavedKey === "1";
    const savedBase = String(epEl?.dataset?.savedBaseUrl || "").trim();
    if (!hasSavedKey) return false;
    if (!baseUrl) return true;
    if (!savedBase) return false;
    try {
      const norm = (u) => new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? u : `https://${u}`);
      return norm(baseUrl).origin === norm(savedBase).origin;
    } catch {
      return false;
    }
  }

  $("#adminFetchModelsBtn")?.addEventListener("click", async () => {
    const btn = $("#adminFetchModelsBtn");
    const selectEl = $("#adminDiscoveredModels");
    const resultBox = $("#adminAiTestResult");
    const st = auth.getState();
    const protocol = $("#adminAiProtocol")?.value || "openai-chat";
    const baseUrl = $("#adminAiEndpointInput")?.value.trim() || "";
    const apiKey = $("#adminAiKeyInput")?.value.trim() || "";
    const useSavedKey = Boolean(st.isRemoteMode && !apiKey && canAdminReuseSavedKey(baseUrl));

    if (!baseUrl && !useSavedKey) {
      showToast("请先填写 AI Base URL");
      $("#adminAiEndpointInput")?.focus();
      return;
    }
    if (!apiKey && !useSavedKey) {
      showToast("已修改 API 接口地址或尚未保存密钥，请填写新接口对应的 API Key");
      $("#adminAiKeyInput")?.focus();
      return;
    }
    if (typeof auth.discoverAiModels !== "function") {
      showToast("当前版本不支持自动读取模型");
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = "↻ 读取模型中…";
    }
    try {
      const res = await auth.discoverAiModels({ protocol, baseUrl, apiKey, useSavedKey });
      if (!res?.ok) throw new Error(res?.error?.message || res?.error || "上游未返回模型列表");
      const models = Array.isArray(res.models) ? res.models : [];
      if (selectEl) {
        selectEl.innerHTML = [
          `<option value="">— 共读取 ${models.length} 个模型，点此选择 —</option>`,
          ...models.map(
            (m) =>
              `<option value="${esc(m.id)}">${esc(m.id)}${m.vision ? " [识图 Vision]" : ""}${m.ownedBy ? ` (${esc(m.ownedBy)})` : ""}</option>`
          ),
        ].join("");
        selectEl.hidden = models.length === 0;
      }
      showToast(models.length ? `已自动读取 ${models.length} 个可用模型` : "连接正常，但上游未返回模型列表，请手填模型 ID");
    } catch (err) {
      if (resultBox) {
        resultBox.hidden = false;
        resultBox.className = "ai-test-box is-err";
        resultBox.innerHTML = `<div class="ai-test-meta">✕ 自动读取模型失败 · ${esc(protocol)}</div><div class="ai-test-reply">${esc(err.message)}</div>`;
      }
      showToast(`读取模型失败：${err.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "↻ 自动读取模型";
      }
    }
  });

  $("#adminAiSaveBtn")?.addEventListener("click", async () => {
    const protocol = $("#adminAiProtocol")?.value || "openai-chat";
    const baseUrl = $("#adminAiEndpointInput")?.value.trim() || "";
    const model = $("#adminAiModelInput")?.value.trim() || "";
    const systemPrompt = $("#adminAiSystemPromptInput")?.value.trim() || auth.DEFAULT_SYSTEM_PROMPT;
    const rawQuotaStr = String($("#adminAiQuotaInput")?.value ?? "").trim();
    const parsedQuota = rawQuotaStr === "" ? 20 : Number(rawQuotaStr);
    const quota = Number.isFinite(parsedQuota) ? Math.max(0, Math.round(parsedQuota)) : 20;
    const enabled = Boolean($("#adminAiEnabledToggle")?.checked);
    const patch = {
      enabled: enabled ? 1 : 0,
      aiEnabled: enabled,
      requireLoginForAi: Boolean($("#adminAiRequireLoginToggle")?.checked),
      require_login: Boolean($("#adminAiRequireLoginToggle")?.checked) ? 1 : 0,
      requireLoginForUpload: Boolean($("#adminAiRequireUploadLoginToggle")?.checked),
      protocol,
      aiProtocol: protocol,
      baseUrl,
      base_url: baseUrl,
      aiEndpoint: baseUrl,
      model,
      aiModel: model,
      defaultDailyQuota: quota,
      default_daily_quota: quota,
      systemPrompt,
      system_prompt: systemPrompt,
    };
    const keyVal = $("#adminAiKeyInput")?.value.trim();
    if (keyVal) {
      patch.aiApiKey = keyVal;
      patch.apiKey = keyVal;
      patch.api_key = keyVal;
    }
    try {
      if (typeof auth.updateRemoteAiConfig === "function" && auth.getState().isRemoteMode) {
        await auth.updateRemoteAiConfig(patch);
      } else {
        await auth.saveAdminAiConfig(patch);
      }
      if ($("#adminAiKeyInput")) $("#adminAiKeyInput").value = "";
      renderAdminAiSettings();
      settingsStudio?.refresh?.();
      annotations?.rerenderAi?.();
      showToast("已保存 AI 助教配置");
    } catch (err) {
      showToast(`保存失败：${err.message}`);
    }
  });

  $("#adminTestAiBtn")?.addEventListener("click", async () => {
    const btn = $("#adminTestAiBtn");
    const resultBox = $("#adminAiTestResult");
    const st = auth.getState();
    const protocol = $("#adminAiProtocol")?.value || "openai-chat";
    const baseUrl = $("#adminAiEndpointInput")?.value.trim() || "";
    const model = $("#adminAiModelInput")?.value.trim() || "";
    const apiKey = $("#adminAiKeyInput")?.value.trim() || "";
    const useSavedKey = Boolean(st.isRemoteMode && !apiKey && canAdminReuseSavedKey(baseUrl));

    if (!model) {
      showToast("请先选择或填写模型名称");
      $("#adminAiModelInput")?.focus();
      return;
    }
    if (!apiKey && !useSavedKey) {
      showToast("已修改 API 接口地址或尚未保存密钥，请填写新接口对应的 API Key");
      $("#adminAiKeyInput")?.focus();
      return;
    }
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⚡ 测试中…";
    }
    if (resultBox) {
      resultBox.hidden = false;
      resultBox.className = "ai-test-box is-pending";
      resultBox.innerHTML = `<div class="ai-test-meta">正在测试 ${esc(model)} (${esc(protocol)})…</div><div class="ai-test-reply">等待上游模型返回真实回复…</div>`;
    }
    try {
      if (typeof auth.testAiConnection === "function") {
        const res = await auth.testAiConnection({ protocol, baseUrl, apiKey, model, useSavedKey });
        if (res?.ok) {
          const msTxt = Number.isFinite(Number(res.latencyMs)) ? `${Math.round(Number(res.latencyMs))} ms` : "—";
          if (resultBox) {
            resultBox.className = "ai-test-box is-ok";
            resultBox.innerHTML = `<div class="ai-test-meta">✓ 测试成功 · 耗时 ${esc(msTxt)} · ${esc(res.resolvedUrl || baseUrl)}</div><div class="ai-test-reply">模型回复：${esc(res.reply || "（空回复）")}</div>`;
          }
          showToast(`连通成功（${msTxt}）：${String(res.reply || "").slice(0, 40)}`);
        } else {
          const errMsg = (typeof res?.error === "object" ? res.error?.message : res?.error) || "上游返回异常";
          if (resultBox) {
            resultBox.className = "ai-test-box is-err";
            resultBox.innerHTML = `<div class="ai-test-meta">✕ 测试失败 · ${esc(res?.resolvedUrl || baseUrl)}</div><div class="ai-test-reply">${esc(errMsg)}</div>`;
          }
          showToast(`测试失败：${errMsg.slice(0, 60)}`);
        }
      } else {
        const reply = await auth.chatWithAi({ prompt: "请用一句话回复：AIAADC AI 助教已连通！", docName: "连通性测试" });
        if (resultBox) {
          resultBox.className = "ai-test-box is-ok";
          resultBox.innerHTML = `<div class="ai-test-meta">✓ 测试成功</div><div class="ai-test-reply">${esc(reply)}</div>`;
        }
        showToast(`连通成功：${reply.slice(0, 40)}`);
      }
    } catch (err) {
      const msg = err.code === "NO_LIVE_AI" ? "请先填写接口地址、模型名和 API Key 并保存" : err.message;
      if (resultBox) {
        resultBox.className = "ai-test-box is-err";
        resultBox.innerHTML = `<div class="ai-test-meta">✕ 请求失败</div><div class="ai-test-reply">${esc(msg)}</div>`;
      }
      showToast(`测试失败：${msg}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "⚡ 测试输出";
      }
    }
  });

  // Admin Security & Password Change
  $("#secSaveCredBtn")?.addEventListener("click", async () => {
    try {
      await auth.changeAdminCredentials(
        $("#secOldPwd")?.value || "",
        $("#secNewUser")?.value.trim() || "",
        $("#secNewPwd")?.value || ""
      );
      if ($("#secOldPwd")) $("#secOldPwd").value = "";
      if ($("#secNewPwd")) $("#secNewPwd").value = "";
      renderAdminWorkbench();
      showToast("管理员账号/密码已更新");
    } catch (err) {
      showToast(err.message);
    }
  });

  $("#secExportHashBtn")?.addEventListener("click", () => {
    const obj = auth.exportAdminCredentialHash();
    if (!obj) {
      showToast("当前为云端模式或未初始化本机管理员");
      return;
    }
    copyText(JSON.stringify(obj, null, 2), "已复制管理员加盐哈希 JSON，可用于初始化后端数据库");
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

  // Reader Bookmark & Share Deep-Link Buttons
  $("#readerFavBtn")?.addEventListener("click", () => {
    const f = state.currentReaderFile || reader?.getCurrentFile?.();
    if (!f || !f.repo || !f.path) {
      showToast("本地临时文件暂不支持收藏");
      return;
    }
    const { added } = studyHub.toggleFavorite(f);
    syncReaderFavBtn();
    renderHomeStudyHub();
    showToast(added ? "已加入「我的收藏 / 期末书单」" : "已取消收藏");
  });

  $("#readerShareBtn")?.addEventListener("click", () => {
    const f = state.currentReaderFile || reader?.getCurrentFile?.();
    if (!f || !f.repo || !f.path) {
      showToast("本地文件无公开分享链接");
      return;
    }
    const pg = reader?.getCurrentPage?.() || 1;
    const p = new URLSearchParams({ repo: f.repo, path: f.path });
    if (f.ext === "pdf" && pg > 1) p.set("page", String(pg));
    const link = `${location.origin}${location.pathname}#reader?${p.toString()}`;
    copyText(link, pg > 1 ? `已复制直达第 ${pg} 页的分享链接` : "已复制文档分享链接");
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
  $("#mSheetSnipBtn")?.addEventListener("click", () => {
    closeMobileReaderSheet();
    annotations?.startSnipTool?.();
  });
  $("#mSheetWbBtn")?.addEventListener("click", () => {
    closeMobileReaderSheet();
    $("#readerWbAddBtn")?.click();
  });
  $("#mSheetTwinBtn")?.addEventListener("click", () => {
    closeMobileReaderSheet();
    $("#readerTwinSwitchBtn")?.click();
  });
  $("#readerWbAddBtn")?.addEventListener("click", () => {
    const f = state.currentReaderFile || reader?.getCurrentFile?.();
    if (!f) {
      wbUI?.openEditor?.({});
      return;
    }
    const isPdf = String(f.ext || "").toLowerCase() === "pdf" || Boolean(resolveOfficePreviewUrl(f));
    if (isPdf && annotations?.startWrongbookSnip) {
      annotations.startWrongbookSnip();
    } else {
      wbUI?.openEditor?.({
        title: `${f.name} · 重点/错题`,
        docName: f.name,
        docPath: f.path || "",
        courseRepo: f.repo || "",
        courseTitle: f.repoTitle || f.repo || "",
        docPage: reader?.getCurrentPage?.() || 1,
        sourceType: ["ppt", "pptx", "doc", "docx"].includes(String(f.ext || "").toLowerCase()) ? "office" : "manual",
      });
    }
  });
  $("#annoWbSnipBtn")?.addEventListener("click", () => {
    annotations?.startWrongbookSnip?.();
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

  // Keyboard Shortcuts Cheatsheet Modal
  $("#openShortcutsBtn")?.addEventListener("click", openShortcutsModal);
  $("#shortcutsCloseBtn")?.addEventListener("click", closeShortcutsModal);
  $("#shortcutsOkBtn")?.addEventListener("click", closeShortcutsModal);
  $("#shortcutsModalBackdrop")?.addEventListener("click", closeShortcutsModal);
  $("#shortcutsModal")?.addEventListener("click", (e) => {
    if (e.target === $("#shortcutsModal")) closeShortcutsModal();
  });

  // Global Keyboard Shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ($("#shortcutsModal") && !$("#shortcutsModal").hidden) {
        closeShortcutsModal();
        return;
      }
      if ($("#authModal") && !$("#authModal").hidden) {
        closeAuthModal();
        return;
      }
      if (wbUI?.closeTopModal?.()) return;
      if ($("#annoPinDialog")) {
        $("#annoPinDialog").remove();
        return;
      }
      if ($("#annoExitModal")) {
        $("#exitStay")?.click();
        return;
      }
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

    const activeEl = document.activeElement;
    if (activeEl === searchInput) return;

    const activeTag = activeEl?.tagName || "";
    const isEditable =
      /INPUT|TEXTAREA|SELECT/.test(activeTag) || Boolean(activeEl?.isContentEditable);

    if (isEditable) return;

    const isQuestionMark =
      (e.key === "?" || (e.code === "Slash" && e.shiftKey)) &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey;

    if (isQuestionMark) {
      if ($("#shortcutsModal") && !$("#shortcutsModal").hidden) {
        e.preventDefault();
        e.stopPropagation();
        closeShortcutsModal();
        return;
      }
      if (!isAnyModalOpen()) {
        e.preventDefault();
        e.stopPropagation();
        openShortcutsModal();
        return;
      }
    }

    if (isAnyModalOpen()) return;

    const isSlashShortcut =
      (e.key === "/" || (e.code === "Slash" && !e.shiftKey)) &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey;
    const isCmdK = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k";

    if (isSlashShortcut || isCmdK) {
      if (!searchInput) return;
      e.preventDefault();
      e.stopPropagation();
      if (isMobileViewport() && $("#commandBar") && !$("#commandBar").classList.contains("is-search-open")) {
        $("#commandBar").classList.add("is-search-open");
        $("#mobileSearchToggleBtn")?.setAttribute("aria-expanded", "true");
      }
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
      settingsStudio?.syncFxState?.(mode);
      if (!silentFxSync) {
        showToast(mode === "on" ? "已开启背景流光与点击特效" : "已关闭动效，进入静谧阅读模式");
      }
    },
  });

  let lastAuthIdentityKey = null;
  auth = createAuthManager({
    siteConfig: SITE_CONFIG,
    onChange: () => {
      const st = auth.getState();
      const nextIdentityKey = `${auth.getActiveScopeId?.() || "guest"}|${st.session?.role || ""}|${Boolean(st.session?.token)}`;
      const identityChanged = lastAuthIdentityKey !== null && nextIdentityKey !== lastAuthIdentityKey;
      lastAuthIdentityKey = nextIdentityKey;

      syncAccountButton();
      renderUploadLoginGate();
      renderMySubmissions();
      if (identityChanged) {
        state.studyHubTabExplicit = false;
        renderHomeStudyHub();
        renderExams();
        syncReaderFavBtn();
        annotations?.refreshScope?.();
        wb?.refreshScope?.();
      } else {
        annotations?.rerenderAi?.();
      }
      settingsStudio?.refresh?.();
      if ($("#authModal") && !$("#authModal").hidden) renderAuthModal();
      if (state.activeView === "upload" && state.uploadTab === "admin" && !st.isAdmin) renderAdminWorkbench();
    },
  });
  {
    const initSt = auth.getState();
    lastAuthIdentityKey = `${auth.getActiveScopeId?.() || "guest"}|${initSt.session?.role || ""}|${Boolean(initSt.session?.token)}`;
  }

  settingsStudio = initSettingsStudio({
    auth,
    onToast: showToast,
    onThemeModeChange: (resolvedTheme) => {
      applyTheme(resolvedTheme);
    },
    onFxChange: (mode) => {
      const btn = $("#fxToggleBtn");
      const btnActive = btn?.getAttribute("aria-pressed") === "true";
      const wantActive = mode === "on";
      if (btn && btnActive !== wantActive) {
        silentFxSync = true;
        try {
          btn.click();
        } finally {
          silentFxSync = false;
        }
      } else {
        document.documentElement.dataset.fx = mode;
        localStorage.setItem("aiaadc-fx", mode);
      }
    },
    onNavigate: (view, opts) => navigateTo(view, opts || {}),
    onRequestLogin: (tab) => openAuthModal(tab || "student"),
  });
  studyHub = createStudyHub({ getScopeId: () => auth?.getActiveScopeId?.() || "" });
  wb = createWrongbookManager({
    auth,
    siteConfig: SITE_CONFIG,
    onChange: () => {
      wbUI?.render?.();
      renderHomeStudyHub();
    },
  });
  wbUI = createWrongbookUI({
    wb,
    auth,
    studyHub,
    getCourses: () => state.resources,
    onToast: showToast,
    onCopy: copyText,
    onJumpToDoc: (repo, path, page) => {
      const matched = state.files.find((f) => f.repo === repo && f.path === path);
      if (matched) {
        openInReader(matched, null, { view: "wrongbook" }, { initialPage: page || 1 });
      } else if (repo) {
        navigateTo("explorer", { repo, dir: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "" });
      }
    },
    onNavigate: (v) => navigateTo(v),
    onRequestLogin: (tab) => openAuthModal(tab || "student"),
    onSyncBodyLock: syncBodyScrollLock,
  });
  syncAccountButton();
  renderUploadLoginGate();

  const handleAddToWrongbook = (payload) => {
    wbUI?.openEditor?.(payload || {});
  };

  annotations = createAnnotationManager({
    siteConfig: SITE_CONFIG,
    auth,
    onRequestLogin: (tab) => openAuthModal(tab || "student"),
    onOpenSettings: (tab) => navigateTo("settings", tab ? { tab } : {}),
    onToast: showToast,
    onCopy: copyText,
    onJumpToPage: (pg) => reader?.jumpToPage(pg),
    onAddToWrongbook: handleAddToWrongbook,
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
    onSelectSibling: async (file, siblings, opts = {}) => {
      if (annotations?.isDirty?.()) {
        const allow = await annotations.confirmLeaveIfDirty();
        if (!allow) return;
      }
      openInReader(file, siblings, state.readerReturn, opts);
    },
    onToast: showToast,
    copyText,
    onAddToWrongbook: handleAddToWrongbook,
    resolveTwinPair,
    resolveOfficePreviewUrl,
    onAttachPdfPage: (sheet, pageNum) => annotations?.attachPageOverlay(sheet, pageNum),
    onDocumentOpen: (file, isPdfDoc) => {
      if (file) state.currentReaderFile = file;
      annotations?.setDocument(file, isPdfDoc);
      syncReaderFavBtn();
    },
    onPageChange: (pg) => {
      annotations?.updateBadges();
      if (state.currentReaderFile) studyHub?.updateRecentPage?.(state.currentReaderFile, pg);
    },
  });

  loadWallState();
  loadSubmissionsAndAdmin();
  bindEvents();

  if ("serviceWorker" in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || swReloading) return;
      const activeEl = document.activeElement;
      const isEditing =
        /INPUT|TEXTAREA|SELECT/.test(activeEl?.tagName || "") ||
        Boolean(activeEl?.isContentEditable) ||
        isAnyModalOpen() ||
        Boolean(annotations?.isDirty?.()) ||
        state.stagedFiles.length > 0;
      if (isEditing) {
        showToast("检测到站点新版本，保存当前内容后刷新即可生效");
        return;
      }
      swReloading = true;
      location.reload();
    });
    navigator.serviceWorker
      .register("./service-worker.js", { updateViaCache: "none" })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch(() => {});
  }

  try {
    const [resJson, filesJson, contribJson, examsJson, aliasesJson, schedJson, officePrevJson] = await Promise.all([
      fetch("./data/resources.json", { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`resources.json HTTP ${r.status}`);
        return r.json();
      }),
      fetch("./data/files-index.json", { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`files-index.json HTTP ${r.status}`);
        return r.json();
      }),
      fetch("./data/contributors.json", { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`contributors.json HTTP ${r.status}`);
        return r.json();
      }),
      fetch("./data/exams-mount.json", { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`exams-mount.json HTTP ${r.status}`);
        return r.json();
      }),
      fetch("./data/subject-aliases.json", { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
      fetch("./data/exam-schedule.json", { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("./data/office-previews.json", { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
    ]);

    state.resources = resJson.resources || [];
    state.files = filesJson.files || [];
    state.contributors = contribJson || state.contributors;
    state.exams = examsJson || state.exams;
    state.subjectAliases = Array.isArray(aliasesJson)
      ? aliasesJson
      : aliasesJson?.subjects || aliasesJson?.groups || [];
    if (schedJson) state.examSchedule = schedJson;
    state.officePreviews = officePrevJson?.map || officePrevJson || {};

    if (resJson.stats) {
      const repoCountStr = String(state.resources.length || resJson.stats.courseEntries || resJson.stats.repos);
      const visibleFilesCount = state.files.filter((f) => !isHiddenTexFile(f, "")).length;
      const docCountStr = visibleFilesCount.toLocaleString("zh-CN");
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
    populateFileRepoOptions();
    renderHeroSpotlight();
    renderHomeStudyHub();
    renderExams();
    renderFiles();
    renderWall();
    renderMySubmissions();
    renderAdminWorkbench();
    renderContributors();
    renderSidebarTree();
    wbUI?.render?.();

    applyHashRoute();
  } catch (err) {
    console.error("[AIAADC] Failed to load portal datasets:", err);
    showToast("资源数据加载失败，请确认通过 HTTP 服务打开页面");
  }
}

boot();

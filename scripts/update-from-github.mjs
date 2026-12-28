import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const dataFile = resolve(root, "data", "resources.json");
const overridesFile = resolve(root, "data", "overrides.json");
const org = process.env.AIAADC_ORG || "AIAADC";
const token = process.env.GITHUB_TOKEN;

const gradeRules = [
  [/physics/i, "跨年级"],
  [/junior|computer-networks|sensor|electric-machines|microcomputers|automatic-control-$|pattern-recognition/i, "大三"],
  [/sophomore|circuit|numerical|complex|signals|data-structure|artificial|analog|automatic|foundation|discrete|digital/i, "大二"],
  [/freshman|wjf|linear|probability|c-programming/i, "大一"],
  [/presentation|note|student-projects|resource-site|^\.github$/i, "专题"],
];

const typeRules = [
  [/resources-for/i, "总仓"],
  [/note/i, "笔记"],
  [/presentation/i, "分享会"],
  [/student-projects/i, "项目"],
  [/resource-site|^\.github$/i, "门户"],
];

const titleMap = new Map([
  ["wjf", "微积分"],
  ["linear-algebra", "线性代数"],
  ["Probability-and-Statistics", "概率论与数理统计"],
  ["C-Programming-Language", "C 语言程序设计"],
  ["Digital-circuit", "数字电路"],
  ["Resources-for-freshman-in-AIA", "大一课程资源总仓"],
  ["Resources-for-sophomore-in-AIA", "大二课程资源总仓"],
  ["Resources-for-junior-in-AIA", "大三课程资源总仓"],
  [".github", "组织主页与治理规范"],
]);

function inferByRules(name, rules, fallback) {
  const match = rules.find(([pattern]) => pattern.test(name));
  return match ? match[1] : fallback;
}

function titleFromName(repo) {
  return titleMap.get(repo.name) || repo.description || repo.name.replaceAll("-", " ");
}

function tagsFromRepo(repo) {
  const words = titleFromName(repo)
    .split(/[\s,，/]+/)
    .map((word) => word.trim())
    .filter(Boolean)
    .slice(0, 3);
  return Array.from(new Set(words.length ? words : ["课程资料"]));
}

async function fetchRepos() {
  const repos = [];
  let page = 1;

  while (true) {
    const url = `https://api.github.com/orgs/${org}/repos?per_page=100&page=${page}&sort=updated`;
    const response = await fetchWithRetry(url);

    if (!response.ok) {
      throw new Error(`GitHub API failed: ${response.status} ${response.statusText}`);
    }

    const batch = await response.json();
    repos.push(...batch);
    if (batch.length < 100) break;
    page += 1;
  }

  return repos;
}

async function fetchWithRetry(url, attempts = 4) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fetch(url, {
        headers: {
          "User-Agent": "AIAADC-resource-site",
          Accept: "application/vnd.github+json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch (error) {
      lastError = error;
      const delay = Math.min(1000 * 2 ** (attempt - 1), 8000);
      console.warn(`Fetch failed on attempt ${attempt}/${attempts}; retrying in ${delay}ms`);
      await new Promise((resolveDelay) => setTimeout(resolveDelay, delay));
    }
  }

  throw lastError;
}

async function readExistingDoc() {
  try {
    const json = JSON.parse(await readFile(dataFile, "utf8"));
    return {
      stats: json.stats || {},
      list: Array.isArray(json.resources) ? json.resources : [],
    };
  } catch {
    return { stats: {}, list: [] };
  }
}

async function readOverrides() {
  try {
    return JSON.parse(await readFile(overridesFile, "utf8"));
  } catch {
    return {};
  }
}

const existingDoc = await readExistingDoc();
const existingByName = new Map(existingDoc.list.map((item) => [item.name, item]));
const existingSplitsByGithubRepo = new Map();
for (const item of existingDoc.list) {
  const gh = item.githubRepo || item.name;
  if (gh !== item.name) {
    if (!existingSplitsByGithubRepo.has(gh)) existingSplitsByGithubRepo.set(gh, []);
    existingSplitsByGithubRepo.get(gh).push(item);
  }
}

const overrides = await readOverrides();
const repos = await fetchRepos();
const resources = [];

for (const repo of repos) {
  const branch = repo.default_branch || "main";
  const splits = existingSplitsByGithubRepo.get(repo.name);

  // Preserve split virtual courses (e.g., Physics-1 / Physics-2) with live GitHub metadata
  if (splits?.length) {
    for (const prevSplit of splits) {
      resources.push({
        ...prevSplit,
        githubRepo: repo.name,
        defaultBranch: branch,
        githubUrl: repo.html_url || prevSplit.githubUrl,
        zipUrl: `https://github.com/${org}/${repo.name}/archive/refs/heads/${branch}.zip`,
        uploadUrl: `https://github.com/${org}/${repo.name}/upload/${branch}`,
        issuesUrl: `https://github.com/${org}/${repo.name}/issues/new`,
        updatedAt: repo.pushed_at || repo.updated_at || prevSplit.updatedAt,
        stars: repo.stargazers_count || 0,
        forks: repo.forks_count || 0,
      });
    }
    continue;
  }

  const previous = existingByName.get(repo.name) || {};
  const override = overrides[repo.name] || {};
  const diskMB =
    previous.diskMB !== undefined
      ? previous.diskMB
      : Math.round(((repo.size || 0) / 1024) * 10) / 10;

  resources.push({
    ...previous,
    name: repo.name,
    githubRepo: previous.githubRepo || repo.name,
    title: previous.title || override.title || titleFromName(repo),
    description: previous.description || override.description || repo.description || "课程资料整理仓库",
    grade: previous.grade || override.grade || inferByRules(repo.name, gradeRules, "专题"),
    type: previous.type || override.type || inferByRules(repo.name, typeRules, "课程资料"),
    tags: previous.tags?.length
      ? previous.tags
      : override.tags?.length
        ? override.tags
        : tagsFromRepo(repo),
    defaultBranch: branch,
    githubUrl: repo.html_url || `https://github.com/${org}/${repo.name}`,
    zipUrl: `https://github.com/${org}/${repo.name}/archive/refs/heads/${branch}.zip`,
    uploadUrl: `https://github.com/${org}/${repo.name}/upload/${branch}`,
    issuesUrl: `https://github.com/${org}/${repo.name}/issues/new`,
    mirrorUrl: override.mirrorUrl ?? previous.mirrorUrl ?? "",
    updatedAt: repo.pushed_at || repo.updated_at || previous.updatedAt || "",
    stars: repo.stargazers_count || 0,
    forks: repo.forks_count || 0,
    fileCount: previous.fileCount ?? 0,
    totalBytes: previous.totalBytes ?? 0,
    diskMB,
    hasReleases: Boolean(previous.hasReleases ?? (previous.releases?.length > 0)),
    releases: Array.isArray(previous.releases) ? previous.releases : [],
    topDirs: Array.isArray(previous.topDirs) ? previous.topDirs : [],
    highlights: Array.isArray(previous.highlights) ? previous.highlights : [],
  });
}

const typeRank = { 总仓: 0, 课程资料: 1, 笔记: 2, 分享会: 3, 项目: 4, 门户: 5 };
resources.sort(
  (a, b) =>
    (typeRank[a.type] ?? 9) - (typeRank[b.type] ?? 9) ||
    (b.stars || 0) - (a.stars || 0) ||
    a.name.toLowerCase().localeCompare(b.name.toLowerCase())
);

const totalStars = repos.reduce((sum, r) => sum + Number(r.stargazers_count || 0), 0);
const stats = {
  ...existingDoc.stats,
  repos: repos.length,
  courseEntries: resources.length,
  stars: totalStars,
};

await writeFile(
  dataFile,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      source: `https://github.com/${org}`,
      stats,
      resources,
    },
    null,
    2
  )}\n`,
  "utf8"
);

console.log(`Updated ${resources.length} course entries (${repos.length} repos) in ${dataFile}`);

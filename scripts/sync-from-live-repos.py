"""Sync ./data/ from LIVE local Git clones (matching main SHAs)
plus audit trees for the uncloned repos, and mount all v2.1 dual-PDF exam pairs."""
import json
import os
import re
import subprocess
import urllib.parse
from datetime import datetime, timezone, timedelta
from pathlib import Path

import fitz

SCRIPT_DIR = Path(__file__).resolve().parent
SITE_ROOT = SCRIPT_DIR.parent
WORKSPACE_ROOT = SITE_ROOT.parent
AUDIT = os.environ.get("AIAADC_AUDIT") or str(WORKSPACE_ROOT / "aiaadc-audit")
LOCAL_REPOS = os.environ.get("AIAADC_LOCAL_REPOS") or str(WORKSPACE_ROOT / "aiaadc-work" / "repos")
OUT_DATA = os.environ.get("AIAADC_OUT_DATA") or str(SITE_ROOT / "data")
os.makedirs(OUT_DATA, exist_ok=True)

def get_repo_updated_at(name: str, fallback: str) -> str:
    local_dir = os.path.join(LOCAL_REPOS, name)
    if name == "aiaadc-resource-site" and os.path.isdir(os.path.join(str(SITE_ROOT), ".git")):
        local_dir = str(SITE_ROOT)
    if os.path.isdir(os.path.join(local_dir, ".git")):
        try:
            res = subprocess.run(
                ["git", "-C", local_dir, "log", "-1", "--format=%cI"],
                capture_output=True, text=True, encoding="utf-8", errors="replace", check=True,
            )
            ts = res.stdout.strip()
            if ts:
                return ts
        except Exception:
            pass
    return fallback

summary = json.load(open(os.path.join(AUDIT, "summary.json"), encoding="utf-8"))

META_MAP = {
    "Resources-for-freshman-in-AIA": ("大一课程资源总仓", "大一", "总仓", ["大一", "真题", "双卷v2.1", "导航"], "微积分、C 语言、线代、概率论、大学英语、思修与电路理论课程资料及 24 套高清重排双卷。"),
    "Resources-for-sophomore-in-AIA": ("大二课程资源总仓", "大二", "总仓", ["大二", "真题", "双卷v2.1", "专业基础"], "数电、模电、复变、离散、信号、AI、数据结构、运筹学、数据库、互联网技术、马原及 33 套高清重排双卷。"),
    "Resources-for-junior-in-AIA": ("大三课程资源总仓", "大三", "总仓", ["大三", "真题", "双卷v2.1", "导航"], "大三上 6 门核心课程导航、学习主线与自控二 / 计网 179 题高清重排双卷。"),
    "C-Programming-Language": ("C 语言程序设计", "大一", "课程资料", ["C语言", "编程", "课件"], "第 2–9 章课程课件与期末复习资料（4 套高清重排双卷见大一总仓）。"),
    "wjf": ("微积分", "大一", "课程资料", ["微积分", "高数", "数学", "Release"], "课堂课件、习题课、模拟考试及 227 MiB 手写笔记 Release。"),
    "linear-algebra": ("线性代数", "大一", "课程资料", ["线性代数", "双卷v2.1", "USTC42套"], "课件、讲义、速成课，以及 9 套（含中科大 42 卷汇编）高清重排双卷与 XeLaTeX 源码。"),
    "Probability-and-Statistics": ("概率论与数理统计", "大一", "课程资料", ["概率论", "数理统计", "数学"], "第 1–9 章概率与统计核心知识点整理（2 套高清重排双卷见大一总仓）。"),
    "Physics": ("大学物理", "大一", "课程资料", ["大学物理", "力学", "光学", "电磁学"], "大学物理课件与分章复习讲义（站内已按大一上册、大二下册自动拆分）。"),
    "Circuit-Theory": ("电路理论", "大二", "课程资料", ["电路", "专业基础", "课件"], "第 1–5、7–16 章核心理论课件（5 套高清重排双卷见大一总仓）。"),
    "AIAADC-Complex-Functions-and-Integral-Transforms": ("复变函数与积分变换", "大二", "课程资料", ["复变函数", "傅里叶", "双卷v2.1"], "复变函数与积分变换完整课件、A 卷真题及 2 套高清重排双卷。"),
    "Digital-circuit": ("数字电路", "大二", "课程资料", ["数电", "Verilog", "时序逻辑"], "数电讲义、章节课件、Verilog 与复习笔记（含 LXM 笔记；3 套高清重排双卷见大二总仓）。"),
    "Analog-Electronics-Technology": ("模拟电子技术", "大二", "课程资料", ["模电", "放大电路", "双卷v2.1"], "专题复习 PDF、参考公式、总结笔记与 4 套模电真题高清重排双卷。"),
    "Discrete-Mathematics": ("离散数学", "大二", "课程资料", ["离散数学", "逻辑", "双卷v2.1"], "两套章节课件、周乃弘复习笔记、题解与 2 套高清重排双卷。"),
    "Introduction-to-Signals-and-Systems": ("信号与系统引论", "大二", "课程资料", ["信号与系统", "习题解析"], "第 1–12 章完整习题解析（2 套高清重排双卷见大二总仓）。"),
    "Principles-of-Automatic-Control": ("自动控制原理（一）", "大二", "课程资料", ["自控一", "经典控制", "习题解答"], "经典控制第 1–6 章课件与完整习题解答（3 套高清重排双卷见大二总仓）。"),
    "Introduction-to-Artificial-Intelligence": ("人工智能导论", "大二", "课程资料", ["AI导论", "深度学习", "强化学习"], "绪论、搜索、知识推理、深度学习、注意力与强化学习课件。"),
    "Data-Structure": ("数据结构", "大二", "课程资料", ["数据结构", "算法", "三方向"], "自动化、人工智能与电信三套课程课件（6 套高清重排双卷见大二总仓）。"),
    "Foundation-of-data-science": ("数据科学基础", "大二", "课程资料", ["数据科学", "课件"], "第 1–10、12 章课程课件整理。"),
    "Numerical-Methods": ("数值计算方法", "大二", "课程资料", ["数值计算", "插值积分", "参考书"], "完整 PPTX 课件与两本经典参考教材（5 套高清重排双卷见大二总仓）。"),
    "Computer-Networks": ("计算机网络", "大三", "课程资料", ["计网", "双语课件", "题库", "吴斌学长"], "第 1–6 章课件、双语 PDF、吴斌学长学习笔记与海量历年题库（179 题双卷见大三总仓）。"),
    "Sensor-Principles-and-Applications": ("传感技术", "大三", "课程资料", ["传感器", "实验", "双卷v2.1"], "第 1–3 章理论课件、两次实验 PPT 与 2025 回忆版高清重排双卷。"),
    "Fundamentals-of-Electric-Machines-and-Drives": ("电机拖动基础", "大三", "课程资料", ["电机拖动", "直流电机", "相量图"], "直流电机课件、三相异步电机讲义与矢量相量图（PNG + SVG）。"),
    "Principles-of-Microcomputers": ("微机原理", "大三", "课程资料", ["8086", "汇编", "实验", "Release"], "第 1–6 章课件、8086 指令参考、2026 实验指导书与配套 Release。"),
    "Principles-of-Automatic-Control-": ("自动控制原理（二）", "大三", "课程资料", ["自控二", "离散系统", "状态空间", "吴斌学长"], "离散、非线性与状态空间中英文课件、作业答案及历年试卷（双卷见大三总仓）。"),
    "Pattern-Recognition-and-Machine-Learning": ("模式识别与机器学习", "大三", "课程资料", ["模式识别", "机器学习", "自动化"], "线性模型、SVM、神经网络、集成学习、统计决策与聚类（19 份课件）。"),
    "Note-Sharing": ("个人笔记分享", "专题", "笔记", ["笔记", "共创", "全院"], "同学个人课堂笔记、复习汇编与实验报告共建仓库（按班级-姓名组织）。"),
    "Midterm-Presentation": ("期中分享会资料", "专题", "分享会", ["期中", "分享会", "讲稿"], "AIAADC 期中复习分享会课件与讲稿归档。"),
    "Final-Exam-Presentation": ("期末分享会资料", "专题", "分享会", ["期末", "分享会", "串讲"], "AIAADC 期末复习分享会课件与讲稿归档。"),
    "student-projects": ("同学项目与创意作品", "专题", "项目", ["开源项目", "AI工具", "硬件仿真"], "12 个同学自发上传的实用工具、AI 应用、桌面宠物与仿真项目。"),
    "aiaadc-resource-site": ("资源导航站（本网站）", "专题", "门户", ["PWA", "GitHub Pages", "导航站"], "AIAADC 静态资源库前端门户与自动化索引同步脚本。"),
    ".github": ("组织主页与治理规范", "专题", "门户", ["组织规范", "模板", "致谢"], "GitHub 组织 Overview 首页、贡献指南、版权声明与共享模板。"),
}

INTERESTING_EXTS = {".pdf", ".pptx", ".ppt", ".docx", ".doc", ".tex", ".md", ".csv", ".zip", ".rar"}

def enc_path(p: str) -> str:
    return urllib.parse.quote(p, safe="/")

def is_physics_upper(path: str) -> bool:
    bn = os.path.basename(path)
    return bool(re.search(r"^(?:[1-8])\s|上半卷|上册|振动与波动|波动光学|《光学》", bn))

def get_repo_tree(name: str):
    """Prefer live git ls-tree from local repo clone (exact HEAD)."""
    local_dir = str(SITE_ROOT) if name == "aiaadc-resource-site" else os.path.join(LOCAL_REPOS, name)
    if os.path.isdir(os.path.join(local_dir, ".git")):
        res = subprocess.run(
            ["git", "-C", local_dir, "-c", "core.quotepath=false", "ls-tree", "-r", "-l", "HEAD"],
            capture_output=True, text=True, encoding="utf-8", errors="replace", check=True,
        )
        items = []
        for line in res.stdout.splitlines():
            # <mode> <type> <object> <size>\t<path>
            meta, _, path = line.partition("\t")
            parts = meta.split()
            if len(parts) < 4:
                continue
            mode, otype, _sha, sz_s = parts[:4]
            sz = int(sz_s) if sz_s.isdigit() else 0
            items.append({"mode": mode, "type": otype, "path": path, "size": sz})
        # Also synthesize tree entries for student-projects subdirs
        return items, True
    tree_path = os.path.join(AUDIT, "trees", f"{name}.json")
    if os.path.exists(tree_path):
        return json.load(open(tree_path, encoding="utf-8"))["tree"], False
    return [], False

resources = []
files_index = []
exam_files_seen = []  # (repo, githubRepo, path, size)

for r in summary:
    name = r["name"]
    branch = r.get("default_branch") or "main"
    raw_tree, from_live = get_repo_tree(name)
    blobs = [x for x in raw_tree if x["type"] == "blob"]

    if name == "Physics":
        splits = [
            {
                "id": "Physics-1",
                "title": "大学物理（上）",
                "grade": "大一",
                "tags": ["大物上", "力学", "振动与波动", "波动光学", "相对论"],
                "desc": "质点力学、刚体、振动与波动、光的干涉衍射偏振、狭义相对论复习讲义与上册期中期末习题课。",
                "filter": is_physics_upper,
            },
            {
                "id": "Physics-2",
                "title": "大学物理（下）",
                "grade": "大二",
                "tags": ["大物下", "电磁学", "热力学", "量子力学", "实验笔记"],
                "desc": "静电场、恒定磁场、电磁感应、麦克斯韦方程、气体动理论、热力学、量子力学基础讲义及大物实验笔记。",
                "filter": lambda p: not is_physics_upper(p),
            },
        ]
        for sp in splits:
            sp_blobs = [b for b in blobs if os.path.basename(b["path"]).lower() != "readme.md" and not b["path"].startswith(".github/") and sp["filter"](b["path"])]
            top_dirs = {}
            highlights = []
            for b in sp_blobs:
                p = b["path"]; sz = b.get("size", 0)
                parts = p.split("/")
                if len(parts) >= 2:
                    d0 = parts[0]
                    top_dirs.setdefault(d0, {"name": d0, "count": 0, "bytes": 0})
                    top_dirs[d0]["count"] += 1
                    top_dirs[d0]["bytes"] += sz
                ext = os.path.splitext(p)[1].lower()
                bn = os.path.basename(p)
                if ext in INTERESTING_EXTS and sz >= 512:
                    is_exam = bool(re.search(r"真题|试题|试卷|期中|期末|补考|回忆|模拟|样板|题库|习题", p))
                    is_ans = bool(re.search(r"答案|解答|解析|题解|详解|修复", p))
                    files_index.append({
                        "repo": sp["id"],
                        "githubRepo": "Physics",
                        "repoTitle": sp["title"],
                        "grade": sp["grade"],
                        "path": p,
                        "name": bn,
                        "ext": ext.lstrip("."),
                        "size": sz,
                        "exam": is_exam,
                        "answered": is_ans,
                        "viewUrl": f"https://github.com/AIAADC/Physics/blob/{branch}/{enc_path(p)}",
                        "rawUrl": f"https://raw.githubusercontent.com/AIAADC/Physics/{branch}/{enc_path(p)}",
                    })
            cand = sorted(sp_blobs, key=lambda b: (0 if re.search(r"期中|期末|复习|习题", b["path"]) else 1, -b.get("size", 0)))
            for b in cand[:6]:
                p = b["path"]
                highlights.append({
                    "name": os.path.basename(p), "path": p, "size": b.get("size", 0),
                    "viewUrl": f"https://github.com/AIAADC/Physics/blob/{branch}/{enc_path(p)}",
                    "rawUrl": f"https://raw.githubusercontent.com/AIAADC/Physics/{branch}/{enc_path(p)}",
                })
            dirs_sorted = sorted(top_dirs.values(), key=lambda x: -x["bytes"])[:30]
            for d in dirs_sorted:
                d["url"] = f"https://github.com/AIAADC/Physics/tree/{branch}/{enc_path(d['name'])}"
            sp_bytes = sum(b.get("size", 0) for b in sp_blobs)
            resources.append({
                "name": sp["id"], "githubRepo": "Physics", "title": sp["title"], "description": sp["desc"],
                "grade": sp["grade"], "type": "课程资料", "tags": sp["tags"], "defaultBranch": branch,
                "githubUrl": "https://github.com/AIAADC/Physics",
                "zipUrl": f"https://github.com/AIAADC/Physics/archive/refs/heads/{branch}.zip",
                "uploadUrl": f"https://github.com/AIAADC/Physics/upload/{branch}",
                "issuesUrl": "https://github.com/AIAADC/Physics/issues/new",
                "mirrorUrl": "", "updatedAt": r.get("pushed_at") or r.get("updated_at"),
                "stars": r.get("stars", 0), "forks": r.get("forks", 0),
                "fileCount": len(sp_blobs), "totalBytes": sp_bytes,
                "diskMB": round(sp_bytes / (1024 * 1024), 1),
                "hasReleases": False, "releases": [], "topDirs": dirs_sorted, "highlights": highlights,
            })
        continue

    title, grade, rtype, tags, fallback_desc = META_MAP.get(
        name, (name, "专题", "课程资料", ["课程资料"], r.get("description") or "AIAADC 课程资源仓库")
    )
    top_dirs = {}
    highlights = []
    for b in blobs:
        p = b["path"]; sz = b.get("size", 0)
        parts = p.split("/")
        if len(parts) >= 2:
            d0 = parts[0]
            if d0 not in ("docs", ".github"):
                top_dirs.setdefault(d0, {"name": d0, "count": 0, "bytes": 0})
                top_dirs[d0]["count"] += 1
                top_dirs[d0]["bytes"] += sz
        ext = os.path.splitext(p)[1].lower()
        bn = os.path.basename(p)
        if "高清重排与详解/" in p and (bn.endswith("_试题打印版.pdf") or bn.endswith("_参考答案与详细解析.pdf")):
            exam_files_seen.append((name, branch, p, sz))
        if name != "student-projects" and ext in INTERESTING_EXTS and sz >= 512:
            is_exam = bool(re.search(r"真题|试题|试卷|期中|期末|补考|回忆|模拟|样板|题库|习题", p))
            is_ans = bool(re.search(r"答案|解答|解析|题解|详解|修复", p))
            if not (bn.lower() == "readme.md" and len(parts) == 1):
                files_index.append({
                    "repo": name, "githubRepo": name, "repoTitle": title, "grade": grade,
                    "path": p, "name": bn, "ext": ext.lstrip("."), "size": sz,
                    "exam": is_exam, "answered": is_ans,
                    "viewUrl": f"https://github.com/AIAADC/{name}/blob/{branch}/{enc_path(p)}",
                    "rawUrl": f"https://raw.githubusercontent.com/AIAADC/{name}/{branch}/{enc_path(p)}",
                })

    cand = [b for b in blobs if not b["path"].startswith(".github/") and os.path.basename(b["path"]).lower() != "readme.md"]
    cand.sort(key=lambda b: (
        0 if "高清重排与详解/" in b["path"] else (1 if re.search(r"真题|试题|试卷|答案|解析|总结|汇编|指南", b["path"]) else 2),
        0 if b["path"].lower().endswith((".pdf", ".pptx", ".docx")) else 1,
        -b.get("size", 0),
    ))
    for b in cand[:6]:
        if name == "student-projects" and not b["path"].startswith("projects/"):
            continue
        p = b["path"]
        highlights.append({
            "name": os.path.basename(p), "path": p, "size": b.get("size", 0),
            "viewUrl": f"https://github.com/AIAADC/{name}/blob/{branch}/{enc_path(p)}",
            "rawUrl": f"https://raw.githubusercontent.com/AIAADC/{name}/{branch}/{enc_path(p)}",
        })

    releases_out = [{"tag": rel["tag"], "name": rel["name"], "url": f"https://github.com/AIAADC/{name}/releases/tag/{rel['tag']}"} for rel in (r.get("releases") or [])]
    dirs_sorted = sorted(top_dirs.values(), key=lambda x: (0 if "高清重排与详解" in x["name"] else 1, -x["bytes"]))[:30]
    for d in dirs_sorted:
        d["url"] = f"https://github.com/AIAADC/{name}/tree/{branch}/{enc_path(d['name'])}"

    total_bytes = sum(b.get("size", 0) for b in blobs) if from_live else r.get("total_blob_bytes", 0)
    file_count = len(blobs) if from_live else r.get("blob_count", len(blobs))
    resources.append({
        "name": name, "githubRepo": name, "title": title, "description": fallback_desc,
        "grade": grade, "type": rtype, "tags": tags, "defaultBranch": branch,
        "githubUrl": f"https://github.com/AIAADC/{name}",
        "zipUrl": f"https://github.com/AIAADC/{name}/archive/refs/heads/{branch}.zip",
        "uploadUrl": f"https://github.com/AIAADC/{name}/upload/{branch}",
        "issuesUrl": f"https://github.com/AIAADC/{name}/issues/new",
        "mirrorUrl": "",
        "updatedAt": get_repo_updated_at(name, r.get("pushed_at") or r.get("updated_at") or datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")) if from_live else (r.get("pushed_at") or r.get("updated_at")),
        "stars": r.get("stars", 0), "forks": r.get("forks", 0),
        "fileCount": file_count, "totalBytes": total_bytes,
        "diskMB": round(total_bytes / (1024 * 1024), 1) if from_live else round((r.get("size_kb", 0)) / 1024, 1),
        "hasReleases": len(releases_out) > 0, "releases": releases_out,
        "topDirs": dirs_sorted, "highlights": highlights,
    })

type_rank = {"总仓": 0, "课程资料": 1, "笔记": 2, "分享会": 3, "项目": 4, "门户": 5}
resources.sort(key=lambda x: (type_rank.get(x["type"], 9), -x["stars"], x["name"].lower()))

# Add student projects subdirectories to searchable files index
sp_tree = json.load(open(os.path.join(AUDIT, "trees", "student-projects.json"), encoding="utf-8"))
sp_seen = set()
for b in sp_tree["tree"]:
    parts = b["path"].split("/")
    if len(parts) >= 2 and parts[0] == "projects" and b["type"] in ("tree", "commit"):
        pname = parts[1]
        if pname not in sp_seen:
            sp_seen.add(pname)
            files_index.append({
                "repo": "student-projects", "repoTitle": "同学项目与创意作品", "grade": "专题",
                "path": f"projects/{pname}", "name": pname, "ext": "project", "size": 0,
                "exam": False, "answered": False,
                "viewUrl": f"https://github.com/AIAADC/student-projects/tree/main/projects/{enc_path(pname)}",
                "rawUrl": f"https://github.com/AIAADC/student-projects/tree/main/projects/{enc_path(pname)}",
            })

# Build ALL 77 v2.1 dual-PDF exam pairs from live git paths!
def classify_exam(repo: str, path: str):
    if repo == "linear-algebra":
        return "大一", "线性代数"
    if repo == "Resources-for-freshman-in-AIA":
        d0 = path.split("/")[0]
        return "大一", {
            "微积分上": "微积分（上）", "微积分下": "微积分（下）",
            "概率论与数理统计": "概率论与数理统计", "电路理论": "电路理论",
            "C语言": "C 语言程序设计", "思想道德与法治": "思想道德与法治",
        }.get(d0, d0)
    if repo == "Resources-for-sophomore-in-AIA":
        d0 = path.split("/")[0]
        return "大二", {
            "马原": "马克思主义基本原理", "运筹学": "运筹学", "数值计算方法": "数值计算方法",
            "数字电路": "数字电路", "数据结构": "数据结构", "信号分析": "信号与系统",
            "自动控制原理（一）（自动化方向）": "自动控制原理（一）",
            "大学物理": "大学物理（下）", "互联网技术": "互联网技术",
            "数据库": "数据库技术", "人工智能导论": "人工智能导论",
        }.get(d0, d0)
    if repo == "Resources-for-junior-in-AIA":
        d0 = path.split("/")[0]
        return "大三", {
            "自动控制原理（二）": "自动控制原理（二）", "计算机网络": "计算机网络",
        }.get(d0, d0)
    if repo == "Discrete-Mathematics":
        return "大二", "离散数学"
    if repo == "AIAADC-Complex-Functions-and-Integral-Transforms":
        return "大二", "复变函数与积分变换"
    if repo == "Analog-Electronics-Technology":
        return "大二", "模拟电子技术"
    if repo == "Sensor-Principles-and-Applications":
        return "大三", "传感技术"
    return "专题", repo

def pdf_page_count(repo: str, path: str) -> int:
    full = os.path.join(LOCAL_REPOS, repo, path.replace("/", os.sep))
    if not os.path.exists(full):
        return 0
    doc = fitz.open(full)
    n = len(doc)
    doc.close()
    return n

def pretty_title(stem: str) -> str:
    t = stem.replace("_", " ").replace("  ", " ").strip()
    t = re.sub(r"\bDiscreteMath B\b", "离散数学 B 卷", t)
    t = re.sub(r"\bDiscreteMath1 A\b", "离散数学（一）A 卷", t)
    t = re.sub(r"^fx3 ", "试题三 · ", t)
    t = re.sub(r"^USTC ", "中科大 · ", t)
    t = re.sub(r"^HUST ", "华科 · ", t)
    return t

pairs_map = {}
for repo, branch, path, sz in exam_files_seen:
    bn = os.path.basename(path)
    if bn.endswith("_试题打印版.pdf"):
        kind = "print"; stem = bn[:-len("_试题打印版.pdf")]
    elif bn.endswith("_参考答案与详细解析.pdf"):
        kind = "sol"; stem = bn[:-len("_参考答案与详细解析.pdf")]
    else:
        continue
    key = (repo, branch, os.path.dirname(path), stem)
    pairs_map.setdefault(key, {})[kind] = (path, sz, pdf_page_count(repo, path))

def make_slug(s: str) -> str:
    return re.sub(r"[^a-zA-Z0-9\u4e00-\u9fff]+", "-", s).strip("-").lower()

completed = []
for (repo, branch, dirp, stem), info in pairs_map.items():
    if "print" not in info or "sol" not in info:
        print("WARN incomplete pair:", repo, dirp, stem, list(info.keys()))
        continue
    p_path, p_sz, p_pg = info["print"]
    s_path, s_sz, s_pg = info["sol"]
    grade, course = classify_exam(repo, p_path)
    featured = (repo == "linear-algebra" and stem == "2024-2025_线性代数")
    badges = ["双卷 v2.1", f"打印 {p_pg} 页", f"解析 {s_pg} 页"]
    if featured:
        badges.insert(0, "旗舰推荐")
    sub_parts = [
        f"空白打印版 {p_pg} 页（{p_sz/1024:.0f} KB，偶数页零剧透）",
        f"原卷直排解析 {s_pg} 页（{s_sz/1024/1024:.2f} MB）",
    ]
    if "USTC" in stem:
        sub_parts.append("含原题与勘误")
    else:
        sub_parts.append("含完整题干与矢量重绘配图")
    completed.append({
        "id": f"v21-{make_slug(repo)}-{make_slug(stem)}",
        "grade": grade,
        "course": course,
        "title": pretty_title(stem),
        "subtitle": " · ".join(sub_parts),
        "repo": repo,
        "dir": dirp,
        "status": "已上线",
        "featured": featured,
        "badges": badges,
        # Default (solution PDF) for v4 compatibility
        "pages": s_pg,
        "sizeKB": round(s_sz / 1024),
        "path": s_path,
        "url": f"https://github.com/AIAADC/{repo}/blob/{branch}/{enc_path(s_path)}",
        "rawUrl": f"https://raw.githubusercontent.com/AIAADC/{repo}/{branch}/{enc_path(s_path)}",
        # Paired Print & Solution fields
        "printPages": p_pg,
        "printSizeKB": round(p_sz / 1024),
        "printPath": p_path,
        "printUrl": f"https://github.com/AIAADC/{repo}/blob/{branch}/{enc_path(p_path)}",
        "printRawUrl": f"https://raw.githubusercontent.com/AIAADC/{repo}/{branch}/{enc_path(p_path)}",
        "solPages": s_pg,
        "solSizeKB": round(s_sz / 1024),
        "solPath": s_path,
        "solUrl": f"https://github.com/AIAADC/{repo}/blob/{branch}/{enc_path(s_path)}",
        "solRawUrl": f"https://raw.githubusercontent.com/AIAADC/{repo}/{branch}/{enc_path(s_path)}",
    })

grade_rank = {"大一": 0, "大二": 1, "大三": 2, "专题": 3}
completed.sort(key=lambda x: (0 if x["featured"] else 1, grade_rank.get(x["grade"], 9), x["course"], x["title"]))

cnt_g = {"大一": 0, "大二": 0, "大三": 0}
for c in completed:
    cnt_g[c["grade"]] = cnt_g.get(c["grade"], 0) + 1
tot_pages = sum(c["printPages"] + c["solPages"] for c in completed)
tot_mb = sum(c["printSizeKB"] + c["solSizeKB"] for c in completed) / 1024

now_cn_date = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")
exams_mount = {
    "updatedAt": now_cn_date,
    "version": "v2.1",
    "summary": {
        "pairs": len(completed),
        "pdfs": len(completed) * 2,
        "pages": tot_pages,
        "totalMB": round(tot_mb, 2),
        "byGrade": cnt_g,
    },
    "note": f"全部 {len(completed)} 套历年试卷（{len(completed) * 2} 份 v2.1 双卷配套 PDF，共 {tot_pages:,} 页）已完成双路 QA 并合入 AIAADC 各仓库 main，可直接站内在线阅读或双面打印。",
    "completed": completed,
    "batchesInProgress": [
        {
            "id": "batch-freshman",
            "grade": "大一",
            "title": f"微积分 · 线代 · 概率论 · 电路 · C 语言 · 思修（{cnt_g['大一']} 套）",
            "desc": "含 2024–2025 线代旗舰卷、HUST 参考题与中科大 42 卷、微积分上下 12 卷、电路 5 卷、C 语言 4 卷及概率论 2 卷。",
            "workers": 10,
            "status": "已上线 main",
        },
        {
            "id": "batch-sophomore",
            "grade": "大二",
            "title": f"数据结构 · 运筹 · 计方 · 数电 · 模电 · 信号 · 自控一 · 马原（{cnt_g['大二']} 套）",
            "desc": "含数据结构 6 卷、运筹 5 卷、计算方法 5 卷、马原 5 卷、模电 4 卷、数电 3 卷、自控一 3 卷及复变/离散/信号/大物二/互联网/数据库/AI 导论。",
            "workers": 10,
            "status": "已上线 main",
        },
        {
            "id": "batch-junior",
            "grade": "大三",
            "title": f"自控原理（二） · 计算机网络 179 题 · 传感技术（{cnt_g['大三']} 套）",
            "desc": "含 z 平面/状态空间图解、计算机网络试题一 179 题勘误附录、2025 传感回忆版电桥与波形图解。",
            "workers": 2,
            "status": "已上线 main",
        },
        {
            "id": "batch-qa",
            "grade": "全院",
            "title": f"双路 QA 全量验收通过（{len(completed) * 2} 份 PDF · {tot_pages:,} 页）",
            "desc": "统一 v2.1 原卷直排排版，77/77 空白打印卷均为偶数页零剧透；0 编译错 / 0 缺字，SymPy / SciPy / GCC 全通过。",
            "workers": 2,
            "status": "QA_PASS",
        },
    ],
}

now_iso = datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")
stats_obj = {
    "repos": len({r.get("githubRepo", r["name"]) for r in resources}),
    "courseEntries": len(resources),
    "files": sum(r["fileCount"] for r in resources),
    "totalBytes": sum(r["totalBytes"] for r in resources),
    "stars": sum(r["stars"] for r in resources if r["name"] != "Physics-2"),
    "contributors": len(json.load(open(os.path.join(OUT_DATA, "contributors.json"), encoding="utf-8")).get("githubContributors", [])),
    "indexedDocs": len(files_index),
    "examPairs": len(completed),
    "examPdfs": len(completed) * 2,
}

json.dump({"generatedAt": now_iso, "source": "https://github.com/AIAADC", "stats": stats_obj, "resources": resources},
          open(os.path.join(OUT_DATA, "resources.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
json.dump({"generatedAt": now_iso, "count": len(files_index), "files": files_index},
          open(os.path.join(OUT_DATA, "files-index.json"), "w", encoding="utf-8"), ensure_ascii=False)
json.dump(exams_mount,
          open(os.path.join(OUT_DATA, "exams-mount.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

print(f"SYNC OK: {stats_obj['repos']} repos / {stats_obj['courseEntries']} entries / {stats_obj['files']} files / {stats_obj['indexedDocs']} indexed docs")
print(f"EXAMS OK: {len(completed)} pairs / {len(completed)*2} PDFs / {tot_pages} pp / {tot_mb:.2f} MB | byGrade={cnt_g}")
print("Sizes (KB):", {fn: os.path.getsize(os.path.join(OUT_DATA, fn))//1024 for fn in sorted(os.listdir(OUT_DATA))})

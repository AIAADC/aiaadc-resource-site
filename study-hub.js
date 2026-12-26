/* ==========================================================================
   AIAADC Study Portal — Personal Study Hub (Bookmarks / Resume / Error Book)
   Zero-backend localStorage scoped per student/guest account!
   ========================================================================== */

const FAV_PREFIX = "aiaadc-favs-v1::";
const RECENT_PREFIX = "aiaadc-recent-v1::";
const ANNO_PREFIX = "aiaadc-anno-v1::";

const KIND_LABELS = {
  hard: "不会 / 疑问",
  key: "重点必背",
  done: "已掌握",
  err: "勘误 / 备注",
};

function readArr(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function writeArr(key, arr) {
  try {
    localStorage.setItem(key, JSON.stringify(arr));
  } catch (err) {
    console.warn("[AIAADC StudyHub] save failed:", err);
  }
}

export function fileIdKey(file) {
  if (!file) return "";
  if (file.repo && file.path) return `${file.repo}::${file.path}`;
  return `local::${file.name || "untitled"}::${file.size || 0}`;
}

export function createStudyHub({ getScopeId }) {
  const scope = () => getScopeId?.() || "guest";
  const favKey = () => `${FAV_PREFIX}${scope()}`;
  const recKey = () => `${RECENT_PREFIX}${scope()}`;

  function getFavorites() {
    return readArr(favKey());
  }

  function isFavorite(file) {
    const id = fileIdKey(file);
    return Boolean(id && getFavorites().some((x) => x.id === id));
  }

  function toggleFavorite(file) {
    const id = fileIdKey(file);
    if (!id || !file.repo || !file.path) return { added: false, list: getFavorites() };
    const list = getFavorites();
    const idx = list.findIndex((x) => x.id === id);
    if (idx >= 0) {
      list.splice(idx, 1);
      writeArr(favKey(), list);
      return { added: false, list };
    }
    const item = {
      id,
      repo: file.repo,
      path: file.path,
      name: file.name,
      repoTitle: file.repoTitle || file.repo,
      grade: file.grade || "",
      ext: file.ext || "pdf",
      size: Number(file.size || 0),
      rawUrl: file.rawUrl || "",
      viewUrl: file.viewUrl || "",
      savedAt: Date.now(),
    };
    list.unshift(item);
    writeArr(favKey(), list.slice(0, 60));
    return { added: true, list };
  }

  function getRecent() {
    return readArr(recKey());
  }

  function recordRecent(file, page = 1) {
    const id = fileIdKey(file);
    if (!id || !file.repo || !file.path) return;
    const list = getRecent().filter((x) => x.id !== id);
    list.unshift({
      id,
      repo: file.repo,
      path: file.path,
      name: file.name,
      repoTitle: file.repoTitle || file.repo,
      grade: file.grade || "",
      ext: file.ext || "pdf",
      size: Number(file.size || 0),
      rawUrl: file.rawUrl || "",
      viewUrl: file.viewUrl || "",
      page: Math.max(1, Number(page) || 1),
      openedAt: Date.now(),
    });
    writeArr(recKey(), list.slice(0, 12));
  }

  function updateRecentPage(file, page) {
    const id = fileIdKey(file);
    if (!id) return;
    const list = getRecent();
    const hit = list.find((x) => x.id === id);
    if (!hit) return;
    const nextPg = Math.max(1, Number(page) || 1);
    if (hit.page === nextPg) return;
    hit.page = nextPg;
    hit.openedAt = Date.now();
    writeArr(recKey(), list);
  }

  function collectErrorNotebook() {
    const activeScope = getScopeId?.() || "";
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(ANNO_PREFIX)) continue;
      const tail = k.slice(ANNO_PREFIX.length);
      const isScopedKey = /^(stu_|adm_)/.test(tail);
      if (activeScope) {
        if (!tail.startsWith(`${activeScope}::`)) continue;
      } else if (isScopedKey) {
        continue;
      }
      let doc = null;
      try {
        doc = JSON.parse(localStorage.getItem(k) || "null");
      } catch {
        continue;
      }
      if (!doc || typeof doc !== "object") continue;
      const rawDocKey = activeScope ? tail.slice(activeScope.length + 2) : tail;
      const sep = rawDocKey.indexOf("::");
      const repo = doc.repo || (sep > 0 && !rawDocKey.startsWith("local::") ? rawDocKey.slice(0, sep) : "");
      const path = sep > 0 && !rawDocKey.startsWith("local::") ? rawDocKey.slice(sep + 2) : "";

      const items = [];
      for (const [pg, flag] of Object.entries(doc.marks || {})) {
        const flags = Array.isArray(flag) ? flag : flag ? [flag] : [];
        for (const fl of flags) {
          if (!fl || fl === "done") continue;
          items.push({ kind: fl, page: Number(pg), text: `整页标记：${KIND_LABELS[fl] || fl}` });
        }
      }
      for (const p of doc.pins || []) {
        if (p.kind === "done") continue;
        items.push({ kind: p.kind || "hard", page: Number(p.page) || 1, text: String(p.text || "") });
      }
      for (const n of doc.notes || []) {
        if (n.kind === "done") continue;
        items.push({ kind: n.kind || "err", page: Number(n.page) || 0, text: String(n.text || "") });
      }
      if (!items.length) continue;
      items.sort((a, b) => (a.page || 999) - (b.page || 999));
      out.push({
        docKey: rawDocKey,
        docName: doc.docName || path || "未命名文档",
        course: doc.course || repo || "学习资料",
        repo,
        path,
        updatedAt: Number(doc.updatedAt || 0),
        items,
      });
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function buildErrorNotebookMarkdown(docs) {
    const lines = [
      "# AIAADC 个人期末复习错题本与重点汇总",
      "",
      `- **导出时间**：${new Date().toLocaleString("zh-CN")}`,
      `- **汇总文档数**：${docs.length} 份`,
      "",
    ];
    for (const d of docs) {
      lines.push(`## ${d.course} · ${d.docName}`);
      for (const it of d.items) {
        const pgTxt = it.page > 0 ? `第 ${it.page} 页 · ` : "";
        lines.push(`- **${pgTxt}【${KIND_LABELS[it.kind] || it.kind}】**：${it.text}`);
      }
      lines.push("");
    }
    return lines.join("\n");
  }

  return {
    getFavorites,
    isFavorite,
    toggleFavorite,
    getRecent,
    recordRecent,
    updateRecentPage,
    collectErrorNotebook,
    buildErrorNotebookMarkdown,
  };
}

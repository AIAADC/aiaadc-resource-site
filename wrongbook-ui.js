/* ==========================================================================
   AIAADC Wrongbook Studio UI Controller
   - Own Studio Grid, KPIs, 4-way filters, inline star rater, Self-Test veil
   - Editor Modal with Ctrl+V clipboard image paste, drag-drop, AI draft helper
   - Share & Export Modal (Printable Full/Quiz PDF, Markdown, JSON Pack, D1 Link)
   - Public Read-Only Shared Wrongbook Viewer & 1-Click Clone
   ========================================================================== */

import {
  WB_ERROR_TAGS,
  WB_MASTERY_LABELS,
  WB_DIFFICULTY_LABELS,
  blobToCompressedDataUrl,
  escapeHtml,
} from "./wrongbook.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

function fmtShortTime(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

export function createWrongbookUI({
  wb,
  auth,
  studyHub,
  getCourses,
  onToast,
  onCopy,
  onJumpToDoc,
  onNavigate,
  onRequestLogin,
  onSyncBodyLock,
}) {
  const uiState = {
    course: "",
    masteryMode: "all",
    tag: "",
    query: "",
    sort: "newest",
    selfTest: false,
    revealedIds: new Set(),

    // Public Share View State (#wrongbook?share=<id>)
    sharedMode: false,
    sharedId: "",
    sharedData: null,

    // Editor State
    editingId: "",
    edMeta: { courseRepo: "", docName: "", docPath: "", sourceType: "manual" },
    edSnipDataUrl: "",
    edMastery: 2,
    edDifficulty: 3,
    edTags: new Set(),
  };

  function updateSidebarBadge() {
    const badge = $("#badgeWrongbook");
    if (!badge) return;
    const total = wb.getEntries().length;
    badge.textContent = String(total);
  }

  function renderSyncPill() {
    const pill = $("#wbSyncPill");
    const txt = $("#wbSyncText");
    if (!pill || !txt) return;
    const rawSync = wb.getSyncState?.();
    const st =
      typeof rawSync === "string"
        ? rawSync
        : rawSync?.syncState ?? rawSync?.state ?? rawSync?.status ?? "local";
    const authSt = auth?.getState?.();
    const isRemoteMode =
      typeof rawSync === "object" && rawSync && "isRemoteMode" in rawSync
        ? Boolean(rawSync.isRemoteMode)
        : Boolean(authSt?.isRemoteMode);
    const isAuthed =
      typeof rawSync === "object" && rawSync && "isAuthedRemote" in rawSync
        ? Boolean(rawSync.isAuthedRemote)
        : Boolean(authSt?.session);
    pill.classList.remove("is-synced", "is-local", "is-syncing", "is-error");
    if (st === "syncing") {
      pill.classList.add("is-syncing");
      txt.textContent = "正在同步云端 D1…";
      pill.title = "";
    } else if (st === "synced") {
      pill.classList.add("is-synced");
      txt.textContent = "云端 D1 已实时同步";
      pill.title = "";
    } else if (st === "error") {
      pill.classList.add("is-error");
      txt.textContent = "云端暂不可达 · 已存本机";
      pill.title = (typeof rawSync === "object" && rawSync?.lastSyncError) || "";
    } else {
      pill.classList.add("is-local");
      txt.textContent = isRemoteMode && !isAuthed
        ? "本机保存 · 登录后自动云同步"
        : "本机按账号隔离保存";
      pill.title = "";
    }
  }

  function activeSourceList() {
    return uiState.sharedMode ? (uiState.sharedData?.entries || []) : wb.getEntries();
  }

  function getFilteredList() {
    return wb.filterEntries(
      {
        course: uiState.course,
        masteryMode: uiState.masteryMode,
        tag: uiState.tag,
        query: uiState.query,
        sort: uiState.sort,
      },
      activeSourceList()
    );
  }

  function populateCourseDatalist() {
    const dl = $("#wbCourseDatalist");
    if (!dl) return;
    const names = new Set();
    for (const c of getCourses?.() || []) {
      if (c?.title) names.add(c.title);
    }
    for (const e of wb.getEntries()) {
      if (e.courseTitle) names.add(e.courseTitle);
    }
    dl.innerHTML = Array.from(names)
      .slice(0, 60)
      .map((n) => `<option value="${escapeHtml(n)}"></option>`)
      .join("");
  }

  function renderFilterControls(stats) {
    // Course filter dropdown
    const courseSel = $("#wbCourseFilter");
    if (courseSel) {
      const prev = uiState.course;
      const opts = [
        `<option value="">全部课程（${stats.total}）</option>`,
        ...stats.courses.map(
          (c) => `<option value="${escapeHtml(c.key)}">${escapeHtml(c.label)}（${c.count}）</option>`
        ),
      ];
      courseSel.innerHTML = opts.join("");
      courseSel.value = stats.courses.some((c) => c.key === prev) ? prev : "";
      if (courseSel.value !== prev) uiState.course = "";
    }

    // Mastery segmented tabs
    $$("#wbMasteryTabs [data-wb-mastery]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.wbMastery === uiState.masteryMode);
    });

    // Tag filter chips
    const tagBar = $("#wbTagBar");
    if (tagBar) {
      const allTags = [
        `<button type="button" class="wb-tag-filter${!uiState.tag ? " is-active" : ""}" data-wb-tag="">全部标签</button>`,
        ...WB_ERROR_TAGS.map((t) => {
          const cnt = stats.tagCounts?.[t] || 0;
          const active = uiState.tag === t ? " is-active" : "";
          return `<button type="button" class="wb-tag-filter${active}" data-wb-tag="${escapeHtml(t)}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}${cnt ? ` <span>${cnt}</span>` : ""}</button>`;
        }),
      ];
      tagBar.innerHTML = allTags.join("");
    }

    // Self-test toggle state
    const stBtn = $("#wbSelfTestToggle");
    if (stBtn) {
      stBtn.classList.toggle("is-active", uiState.selfTest);
      stBtn.setAttribute("aria-pressed", String(uiState.selfTest));
    }
  }

  function starIconsHtml(entryId, currentMastery, interactive) {
    return [1, 2, 3, 4, 5]
      .map((n) => {
        const filled = n <= currentMastery ? " is-filled" : "";
        const label = `${n} 星：${WB_MASTERY_LABELS[n] || ""}`;
        if (!interactive) {
          return `<span class="wb-star-btn${filled}" title="${escapeHtml(label)}" aria-hidden="true">★</span>`;
        }
        return `<button type="button" class="wb-star-btn${filled}" data-wb-rate-id="${escapeHtml(entryId)}" data-wb-rate-val="${n}" title="点击标记掌握度为 ${escapeHtml(label)}" aria-label="${escapeHtml(label)}">★</button>`;
      })
      .join("");
  }

  function renderCardHtml(e, readOnly) {
    const levelClass = e.mastery <= 2 ? "is-weak" : e.mastery === 3 ? "is-mid" : "is-strong";
    const revealed = !uiState.selfTest || uiState.revealedIds.has(e.id);
    const hasNotes = Boolean(e.thinking || e.summary || e.reflection || e.aiExplanation);
    const canJump = Boolean(e.courseRepo && e.docPath);
    const diffLabel = WB_DIFFICULTY_LABELS[e.difficulty] || `难度 ${e.difficulty}`;
    const masteryLabel = WB_MASTERY_LABELS[e.mastery] || `${e.mastery} 星`;

    const tagsHtml = (e.errorTags || [])
      .map((t) => `<span class="wb-tag" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`)
      .join("");

    const notesHtml = hasNotes
      ? `
      <div class="wb-card-notes">
        ${e.thinking ? `<div class="wb-note-block wb-note-block--thinking"><strong>解题思路</strong><p>${escapeHtml(e.thinking)}</p></div>` : ""}
        ${e.summary ? `<div class="wb-note-block wb-note-block--summary"><strong>方法总结</strong><p>${escapeHtml(e.summary)}</p></div>` : ""}
        ${e.reflection ? `<div class="wb-note-block wb-note-block--reflection"><strong>避坑感悟</strong><p>${escapeHtml(e.reflection)}</p></div>` : ""}
        ${
          e.aiExplanation
            ? `<details class="wb-ai-collapse"><summary>查看 AI 助教精讲留存</summary><div class="wb-ai-body">${escapeHtml(e.aiExplanation)}</div></details>`
            : ""
        }
        ${
          uiState.selfTest && !revealed
            ? `<button type="button" class="wb-reveal-curtain" data-wb-reveal="${escapeHtml(e.id)}"><span class="wb-reveal-pill">自测隐藏中 · 点击核对思路、总结与感悟</span></button>`
            : uiState.selfTest && revealed
              ? `<button type="button" class="wb-rehide-btn" data-wb-reveal="${escapeHtml(e.id)}">重新遮住思路</button>`
              : ""
        }
      </div>`
      : `<p class="wb-card-notes-empty muted-small">暂未填写思路与总结${readOnly ? "" : "，点下方「精修编辑」补充你的解题心得。"}</p>`;

    return `
      <article class="wb-card ${levelClass}${revealed ? " is-revealed" : ""}" data-wb-id="${escapeHtml(e.id)}">
        <div class="wb-card-head">
          <div class="wb-card-head-left">
            <span class="wb-course-badge">${escapeHtml(e.courseTitle || e.courseRepo || "通用课程")}</span>
            ${
              canJump
                ? `<button type="button" class="wb-source-link" data-wb-jump-repo="${escapeHtml(e.courseRepo)}" data-wb-jump-path="${escapeHtml(e.docPath)}" data-wb-jump-page="${e.docPage || 1}" title="跳回原文档第 ${e.docPage || 1} 页">
                    <span>${escapeHtml(e.docName || "查看原卷")} · P${e.docPage || 1}</span>
                    <span aria-hidden="true">↗</span>
                  </button>`
                : e.docName
                  ? `<span class="wb-source-plain">${escapeHtml(e.docName)}${e.docPage ? ` · P${e.docPage}` : ""}</span>`
                  : ""
            }
          </div>
          <div class="wb-stars" title="当前掌握度：${escapeHtml(masteryLabel)}">
            ${starIconsHtml(e.id, e.mastery, !readOnly)}
          </div>
        </div>

        <h3 class="wb-card-title">${escapeHtml(e.title || "未命名错题")}</h3>

        ${
          e.snipDataUrl
            ? `<button type="button" class="wb-card-snip" data-wb-zoom-id="${escapeHtml(e.id)}" title="点击放大查看高清原题">
                <img src="${e.snipDataUrl}" alt="${escapeHtml(e.title || "错题截图")}" loading="lazy" />
                <span class="wb-snip-zoom-hint">点击放大</span>
              </button>`
            : ""
        }

        <div class="wb-card-meta">
          <span class="wb-diff-badge" data-diff="${e.difficulty}">难度 · ${escapeHtml(diffLabel)}</span>
          <span class="wb-mastery-chip ${levelClass}">${e.mastery}★ ${escapeHtml(masteryLabel)}</span>
          ${tagsHtml}
        </div>

        ${notesHtml}

        <div class="wb-card-foot">
          <span class="wb-card-time">${fmtShortTime(e.updatedAt || e.createdAt)}</span>
          <div class="wb-card-actions">
            ${
              !readOnly
                ? `<button type="button" class="wb-card-btn" data-wb-edit="${escapeHtml(e.id)}">精修编辑</button>
                   <button type="button" class="wb-card-btn wb-card-btn--ai" data-wb-ai-one="${escapeHtml(e.id)}">AI 提炼</button>
                   <button type="button" class="wb-card-btn wb-card-btn--danger" data-wb-del="${escapeHtml(e.id)}">删除</button>`
                : canJump
                  ? `<button type="button" class="wb-card-btn" data-wb-jump-repo="${escapeHtml(e.courseRepo)}" data-wb-jump-path="${escapeHtml(e.docPath)}" data-wb-jump-page="${e.docPage || 1}">打开原文档</button>`
                  : ""
            }
          </div>
        </div>
      </article>
    `;
  }

  function render() {
    updateSidebarBadge();
    renderSyncPill();

    const sharedBanner = $("#wbSharedBanner");
    const ownHero = $("#wbOwnHero");
    if (sharedBanner) sharedBanner.hidden = !uiState.sharedMode;
    if (ownHero) ownHero.hidden = uiState.sharedMode;

    if (uiState.sharedMode && uiState.sharedData) {
      const s = uiState.sharedData;
      if ($("#wbSharedTitle")) $("#wbSharedTitle").textContent = s.title || "A 院同学分享错题集";
      if ($("#wbSharedDesc")) {
        $("#wbSharedDesc").textContent = s.description || "由 A 院同学公开分享的脱敏错题笔记，可直接自测或打印复习。";
      }
      if ($("#wbSharedMeta")) {
        $("#wbSharedMeta").innerHTML = `
          <span class="wb-shared-author">整理者：${escapeHtml(s.authorLabel || "A院同学")}</span>
          <span class="wb-shared-stat">共 ${s.entryCount || (s.entries || []).length} 题</span>
          <span class="wb-shared-stat">浏览 ${s.viewCount || 0} 次</span>
          <span class="wb-shared-stat">克隆 ${s.cloneCount || 0} 次</span>
        `;
      }
      const cloneBtn = $("#wbCloneShareBtn");
      if (cloneBtn) {
        cloneBtn.hidden = s.allowClone === false;
      }
    }

    const src = activeSourceList();
    const stats = wb.getStats(src);
    if ($("#wbKpiTotal")) $("#wbKpiTotal").textContent = String(stats.total);
    if ($("#wbKpiWeak")) $("#wbKpiWeak").textContent = String(stats.weakCount);
    if ($("#wbKpiStrong")) $("#wbKpiStrong").textContent = String(stats.strongCount);
    if ($("#wbKpiCourses")) $("#wbKpiCourses").textContent = String(stats.courseCount);

    renderFilterControls(stats);

    const list = getFilteredList();
    const grid = $("#wbGrid");
    const empty = $("#wbEmpty");
    if (!grid) return;

    grid.classList.toggle("is-self-test", uiState.selfTest);
    if (!list.length) {
      grid.innerHTML = "";
      if (empty) {
        empty.hidden = false;
        const h3 = empty.querySelector("h3");
        if (h3) {
          h3.textContent = src.length
            ? "当前筛选条件下没有匹配的错题"
            : uiState.sharedMode
              ? "该分享链接暂无错题内容"
              : "还没有收录错题，3 秒开始打造你的专属错题本";
        }
      }
      return;
    }

    if (empty) empty.hidden = true;
    grid.innerHTML = list.map((e) => renderCardHtml(e, uiState.sharedMode)).join("");
  }

  /* ---------- Editor Modal ---------- */
  function renderEditorRaters() {
    const mWrap = $("#wbEdMasteryStars");
    if (mWrap) {
      mWrap.innerHTML = [1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="wb-rater-btn${n <= uiState.edMastery ? " is-filled" : ""}" data-ed-mastery="${n}" aria-label="${n} 星">★</button>`
        )
        .join("");
    }
    if ($("#wbEdMasteryLabel")) {
      $("#wbEdMasteryLabel").textContent = `${uiState.edMastery}★ ${WB_MASTERY_LABELS[uiState.edMastery] || ""}`;
    }

    const dWrap = $("#wbEdDiffStars");
    if (dWrap) {
      dWrap.innerHTML = [1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="wb-rater-btn wb-rater-btn--diff${n <= uiState.edDifficulty ? " is-active" : ""}" data-ed-diff="${n}" aria-label="难度 ${n}">${n}</button>`
        )
        .join("");
    }
    if ($("#wbEdDiffLabel")) {
      $("#wbEdDiffLabel").textContent = WB_DIFFICULTY_LABELS[uiState.edDifficulty] || `${uiState.edDifficulty}`;
    }
  }

  function renderEditorTags() {
    const wrap = $("#wbEdTagPicker");
    if (!wrap) return;
    wrap.innerHTML = WB_ERROR_TAGS.map((t) => {
      const sel = uiState.edTags.has(t);
      return `<button type="button" class="wb-tag-pick${sel ? " is-selected" : ""}" data-ed-tag="${escapeHtml(t)}" data-tag="${escapeHtml(t)}" aria-pressed="${sel}">${escapeHtml(t)}</button>`;
    }).join("");
  }

  function syncEditorImagePreview() {
    const zone = $("#wbPasteZone");
    const img = $("#wbEditorImg");
    const ph = $("#wbPastePlaceholder");
    const clr = $("#wbClearImgBtn");
    const has = Boolean(uiState.edSnipDataUrl);
    if (zone) zone.classList.toggle("has-image", has);
    if (img) {
      img.hidden = !has;
      img.src = has ? uiState.edSnipDataUrl : "";
    }
    if (ph) ph.hidden = has;
    if (clr) clr.hidden = !has;
  }

  function openEditor(prefill = {}) {
    const modal = $("#wbEditorModal");
    const backdrop = $("#wbEditorBackdrop");
    if (!modal) return;

    populateCourseDatalist();

    const isEdit = Boolean(prefill.id && wb.getEntry(prefill.id));
    const base = isEdit ? wb.getEntry(prefill.id) : prefill;

    uiState.editingId = isEdit ? base.id : "";
    uiState.edMeta = {
      courseRepo: base.courseRepo || base.repo || "",
      docName: base.docName || "",
      docPath: base.docPath || "",
      sourceType: base.sourceType || (base.snipDataUrl ? "pdf" : "manual"),
    };
    uiState.edSnipDataUrl = base.snipDataUrl || "";
    uiState.edMastery = Math.max(1, Math.min(5, Number(base.mastery || 2)));
    uiState.edDifficulty = Math.max(1, Math.min(5, Number(base.difficulty || 3)));
    uiState.edTags = new Set(Array.isArray(base.errorTags) ? base.errorTags : []);

    if ($("#wbEditorTitle")) $("#wbEditorTitle").textContent = isEdit ? "精修编辑错题" : "收录到我的错题本";
    if ($("#wbEdTitle")) $("#wbEdTitle").value = base.title || "";
    if ($("#wbEdCourse")) $("#wbEdCourse").value = base.courseTitle || base.course || base.courseRepo || "";
    if ($("#wbEdPage")) $("#wbEdPage").value = String(base.docPage || base.page || 1);
    if ($("#wbEdThinking")) $("#wbEdThinking").value = base.thinking || "";
    if ($("#wbEdSummary")) $("#wbEdSummary").value = base.summary || "";
    if ($("#wbEdReflection")) $("#wbEdReflection").value = base.reflection || "";
    if ($("#wbAiDraftStatus")) $("#wbAiDraftStatus").textContent = "";

    const aiDet = $("#wbEdAiDetails");
    const aiTxt = $("#wbEdAiText");
    if (aiTxt) aiTxt.value = base.aiExplanation || "";
    if (aiDet) {
      aiDet.hidden = !base.aiExplanation;
      aiDet.open = Boolean(base.aiExplanation);
    }

    const srcHint = $("#wbEdSourceHint");
    if (srcHint) {
      if (uiState.edMeta.docName) {
        srcHint.hidden = false;
        srcHint.textContent = `关联原文档：${uiState.edMeta.docName}${uiState.edMeta.sourceType === "office" ? "（看 PPT 时可截屏后直接在此 Ctrl+V 粘贴）" : ""}`;
      } else {
        srcHint.hidden = true;
      }
    }

    syncEditorImagePreview();
    renderEditorRaters();
    renderEditorTags();

    modal.hidden = false;
    if (backdrop) backdrop.hidden = false;
    modal.scrollTop = 0;
    const editorCard = modal.querySelector?.(".wb-editor-card");
    if (editorCard) editorCard.scrollTop = 0;
    onSyncBodyLock?.();
    if (typeof window !== "undefined" && window.innerWidth > 760) {
      window.setTimeout(() => $("#wbEdTitle")?.focus(), 40);
    }
  }

  function closeEditor() {
    const modal = $("#wbEditorModal");
    const backdrop = $("#wbEditorBackdrop");
    if (modal) modal.hidden = true;
    if (backdrop) backdrop.hidden = true;
    onSyncBodyLock?.();
  }

  async function attachImageBlob(blob) {
    if (!blob) return;
    try {
      const compressed = await blobToCompressedDataUrl(blob);
      uiState.edSnipDataUrl = compressed;
      syncEditorImagePreview();
      onToast?.("已自动高清压缩并载入题目截图");
    } catch (err) {
      onToast?.(`图片处理失败：${err.message}`);
    }
  }

  /* ---------- Share & Export Modal ---------- */
  function getExportScopeMode() {
    return document.querySelector('input[name="wbShareScope"]:checked')?.value || "filtered";
  }

  function getExportScopeEntries() {
    if (getExportScopeMode() === "all") return activeSourceList();
    return getFilteredList();
  }

  function emptyScopeNotice(action = "export") {
    if (getExportScopeMode() === "filtered") {
      return "当前筛选结果为 0 题，请放宽筛选或切为「全部错题」";
    }
    return action === "share" ? "当前没有可分享的错题" : "当前没有可导出的错题";
  }

  async function renderShareHistory() {
    const listEl = $("#wbShareHistoryList");
    if (!listEl) return;
    const authSt = auth?.getState?.();
    if (!authSt?.isRemoteMode || !authSt?.session) {
      listEl.innerHTML = `<p class="muted-small">登录后可查看和管理你创建的云端只读分享链接（未登录仍可使用左侧「下载 / 打印」与「含图分享包」）。</p>`;
      return;
    }
    listEl.innerHTML = `<p class="muted-small">正在加载云端分享记录…</p>`;
    try {
      const shares = await wb.listMyShares();
      if (!shares.length) {
        listEl.innerHTML = `<p class="muted-small">还没有生成过云端分享链接。</p>`;
        return;
      }
      listEl.innerHTML = shares
        .map((s) => {
          const url = wb.buildShareUrl(s.shareId);
          return `
            <div class="wb-share-item">
              <div class="wb-share-item-main">
                <strong>${escapeHtml(s.title)}</strong>
                <small>${s.entryCount} 题 · 浏览 ${s.viewCount} · 克隆 ${s.cloneCount} · ${fmtShortTime(s.createdAt)}</small>
              </div>
              <div class="wb-share-item-btns">
                <button type="button" class="btn-soft btn-xs" data-wb-copy-url="${escapeHtml(url)}">复制链接</button>
                <button type="button" class="btn-danger-ghost btn-xs" data-wb-del-share="${escapeHtml(s.shareId)}">撤销</button>
              </div>
            </div>
          `;
        })
        .join("");
    } catch (err) {
      listEl.innerHTML = `<p class="muted-small">加载失败：${escapeHtml(err.message)}</p>`;
    }
  }

  function openShareModal(defaultTab = "export") {
    const modal = $("#wbShareModal");
    const backdrop = $("#wbShareBackdrop");
    if (!modal) return;

    const allCnt = activeSourceList().length;
    const filtCnt = getFilteredList().length;
    if ($("#wbScopeAllCnt")) $("#wbScopeAllCnt").textContent = String(allCnt);
    if ($("#wbScopeFilteredCnt")) $("#wbScopeFilteredCnt").textContent = String(filtCnt);

    if ($("#wbShareTitleInput") && !$("#wbShareTitleInput").value.trim()) {
      const courseLabel = uiState.course
        ? ($("#wbCourseFilter")?.selectedOptions?.[0]?.textContent || "").replace(/（\d+）$/, "")
        : "";
      $("#wbShareTitleInput").value = courseLabel
        ? `${courseLabel} · 个人错题精编`
        : "AIAADC 个人错题复盘笔记";
    }
    if ($("#wbShareAuthorInput") && !$("#wbShareAuthorInput").value.trim()) {
      $("#wbShareAuthorInput").value = "A院同学";
    }
    if ($("#wbShareResultBox")) $("#wbShareResultBox").hidden = true;

    setShareModalTab(defaultTab);
    modal.hidden = false;
    if (backdrop) backdrop.hidden = false;
    onSyncBodyLock?.();
  }

  function closeShareModal() {
    const modal = $("#wbShareModal");
    const backdrop = $("#wbShareBackdrop");
    if (modal) modal.hidden = true;
    if (backdrop) backdrop.hidden = true;
    onSyncBodyLock?.();
  }

  function setShareModalTab(tab) {
    const isCloud = tab === "cloud";
    $$("[data-wb-share-tab]").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.wbShareTab === (isCloud ? "cloud" : "export"))
    );
    if ($("#wbShareTabExport")) $("#wbShareTabExport").hidden = isCloud;
    if ($("#wbShareTabCloud")) $("#wbShareTabCloud").hidden = !isCloud;
    if (isCloud) renderShareHistory();
  }

  /* ---------- Lightbox ---------- */
  function openLightbox(src, caption = "") {
    const lb = $("#wbLightbox");
    if (!lb || !src) return;
    if ($("#wbLightboxImg")) $("#wbLightboxImg").src = src;
    if ($("#wbLightboxCaption")) $("#wbLightboxCaption").textContent = caption;
    lb.hidden = false;
    onSyncBodyLock?.();
  }

  function closeLightbox() {
    const lb = $("#wbLightbox");
    if (lb) lb.hidden = true;
    onSyncBodyLock?.();
  }

  /* ---------- Shared Public View Loader ---------- */
  async function openSharedWrongbook(shareId) {
    const id = String(shareId || "").trim();
    if (!id) {
      exitSharedMode();
      return;
    }
    uiState.sharedMode = true;
    uiState.sharedId = id;
    uiState.sharedData = { title: "正在加载分享错题集…", entries: [] };
    uiState.course = "";
    uiState.masteryMode = "all";
    uiState.tag = "";
    uiState.query = "";
    render();
    try {
      const share = await wb.fetchPublicShare(id);
      uiState.sharedData = share;
      render();
    } catch (err) {
      onToast?.(`打开分享链接失败：${err.message}`);
      exitSharedMode();
    }
  }

  function exitSharedMode() {
    uiState.sharedMode = false;
    uiState.sharedId = "";
    uiState.sharedData = null;
    uiState.revealedIds.clear();
    render();
  }

  /* ---------- AI Helper inside Editor ---------- */
  async function runAiDraftForEditor() {
    const btn = $("#wbAiDraftBtn");
    const status = $("#wbAiDraftStatus");
    const title = $("#wbEdTitle")?.value.trim() || "";
    const course = $("#wbEdCourse")?.value.trim() || "";
    const thinking = $("#wbEdThinking")?.value.trim() || "";
    const snip = uiState.edSnipDataUrl || "";

    if (!title && !snip && !thinking) {
      onToast?.("请先填写题目标题或粘贴原题截图，再让 AI 提炼");
      return;
    }

    const prompt = [
      `我正在华科人工智能与自动化学院（AIAADC）错题本整理一道【${course || "课程"}】错题：${title || "见截图"}。`,
      thinking ? `我目前的思路/卡壳点：${thinking}` : "",
      "请严格按下面 3 段中文结构输出，简洁精准、适合写入考前错题本：",
      "【解题思路】分步说明核心切入点与关键推导；",
      "【方法总结】提炼同类题型的通用套路与核心定理/公式；",
      "【避坑感悟】列出 2~3 条考场最容易扣分的细节提醒。",
    ]
      .filter(Boolean)
      .join("\n");

    if (btn) btn.disabled = true;
    if (status) status.textContent = "AI 助教正在分析本题…";
    try {
      const reply = await auth.chatWithAi({
        prompt,
        imageDataUrl: snip,
        docName: uiState.edMeta.docName || title || "错题本",
        page: Number($("#wbEdPage")?.value || 1),
      });
      // Parse sections if formatted cleanly, and also preserve full AI explanation
      const mThink = reply.match(/【解题思路】([\s\S]*?)(?=【方法总结】|【避坑感悟】|$)/);
      const mSum = reply.match(/【方法总结】([\s\S]*?)(?=【避坑感悟】|$)/);
      const mRef = reply.match(/【避坑感悟】([\s\S]*)$/);
      if (mThink && $("#wbEdThinking") && !$("#wbEdThinking").value.trim()) {
        $("#wbEdThinking").value = mThink[1].trim();
      }
      if (mSum && $("#wbEdSummary") && !$("#wbEdSummary").value.trim()) {
        $("#wbEdSummary").value = mSum[1].trim();
      }
      if (mRef && $("#wbEdReflection") && !$("#wbEdReflection").value.trim()) {
        $("#wbEdReflection").value = mRef[1].trim();
      }
      if ($("#wbEdAiText")) $("#wbEdAiText").value = reply;
      if ($("#wbEdAiDetails")) {
        $("#wbEdAiDetails").hidden = false;
        $("#wbEdAiDetails").open = true;
      }
      if (status) status.textContent = "已生成并填入，可自由修改";
      onToast?.("AI 已帮你提炼思路与避坑要点！");
    } catch (err) {
      if (err.code === "LOGIN_REQUIRED") {
        onToast?.("请先登录 A 院同学账号后再调用在线 AI 提炼");
        onRequestLogin?.("student");
      } else if (err.code === "NO_LIVE_AI") {
        onCopy?.(prompt, "管理员尚未开启在线 AI，已自动复制提炼提示词！");
      } else {
        onToast?.(`AI 提炼失败：${err.message}`);
      }
      if (status) status.textContent = "";
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ---------- Event Bindings ---------- */
  function bindEvents() {
    $("#wbNewBtn")?.addEventListener("click", () => openEditor({}));
    $("#wbEmptyNewBtn")?.addEventListener("click", () => openEditor({}));
    $("#wbEmptyExamsBtn")?.addEventListener("click", () => onNavigate?.("exams"));
    $("#wbEmptyImportBtn")?.addEventListener("click", async () => {
      if (!uiState.sharedMode && studyHub && typeof wb.importFromLegacyNotes === "function") {
        try {
          const added = await wb.importFromLegacyNotes(studyHub);
          if (added > 0) {
            render();
            onToast?.(`已从已有 PDF 批注/疑问便签同步导入 ${added} 条错题！`);
            return;
          }
        } catch (err) {
          onToast?.(`导入旧批注失败：${err.message}`);
          return;
        }
      }
      openShareModal("export");
    });
    $("#wbShareExportBtn")?.addEventListener("click", () => openShareModal("export"));

    $("#wbImportLegacyBtn")?.addEventListener("click", async () => {
      if (!studyHub) return;
      try {
        const added = await wb.importFromLegacyNotes(studyHub);
        render();
        onToast?.(
          added > 0
            ? `已从 PDF 批注/疑问便签导入 ${added} 条到错题本！`
            : "暂无可导入的新批注（或已全部导入过）"
        );
      } catch (err) {
        onToast?.(`导入失败：${err.message}`);
      }
    });

    $("#wbSearchInput")?.addEventListener("input", (e) => {
      uiState.query = e.target.value;
      render();
    });
    $("#wbCourseFilter")?.addEventListener("change", (e) => {
      uiState.course = e.target.value;
      render();
    });
    $("#wbSortSelect")?.addEventListener("change", (e) => {
      uiState.sort = e.target.value || "newest";
      render();
    });
    $("#wbSelfTestToggle")?.addEventListener("click", () => {
      uiState.selfTest = !uiState.selfTest;
      uiState.revealedIds.clear();
      render();
      onToast?.(uiState.selfTest ? "已开启自测模式：思路与感悟已隐藏，点击卡片可核对" : "已退出自测模式");
    });

    $("#wbMasteryTabs")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-wb-mastery]");
      if (!btn) return;
      uiState.masteryMode = btn.dataset.wbMastery || "all";
      render();
    });

    $("#wbTagBar")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-wb-tag]");
      if (!btn) return;
      uiState.tag = btn.dataset.wbTag || "";
      render();
    });

    // Shared Showcase Actions
    $("#wbExitShareBtn")?.addEventListener("click", () => {
      exitSharedMode();
      history.replaceState(null, "", "#wrongbook");
    });
    $("#wbExportSharePdfBtn")?.addEventListener("click", () => {
      const s = uiState.sharedData;
      if (!s?.entries?.length) {
        onToast?.("该分享错题集暂无可导出的题目");
        return;
      }
      const list = getFilteredList();
      if (!list.length) {
        onToast?.("当前筛选结果为 0 题，请放宽筛选或重置条件后再导出 PDF");
        return;
      }
      wb.exportPrintablePdf(list, {
        title: s.title || "A 院同学分享错题集",
        subtitle: s.description || "",
        authorLabel: s.authorLabel || "A院同学",
        includeAnswers: !uiState.selfTest,
      });
    });
    $("#wbCloneShareBtn")?.addEventListener("click", async () => {
      const s = uiState.sharedData;
      if (!s?.entries?.length) return;
      try {
        const res = await wb.clonePublicShare(uiState.sharedId, s.entries);
        onToast?.(`已成功克隆 ${res.cloned} 道错题到你的个人错题本！`);
        exitSharedMode();
        history.replaceState(null, "", "#wrongbook");
      } catch (err) {
        onToast?.(`克隆失败：${err.message}`);
      }
    });

    // Grid Card Delegation (rate stars, reveal curtain, zoom image, jump source, edit, AI, delete)
    $("#wbGrid")?.addEventListener("click", async (e) => {
      const rateBtn = e.target.closest("[data-wb-rate-id]");
      if (rateBtn) {
        const id = rateBtn.dataset.wbRateId;
        const val = Number(rateBtn.dataset.wbRateVal);
        try {
          await wb.updateEntry(id, { mastery: val });
          onToast?.(`已更新掌握度：${val}★ ${WB_MASTERY_LABELS[val] || ""}`);
        } catch (err) {
          onToast?.(`更新失败：${err.message}`);
        }
        return;
      }

      const revBtn = e.target.closest("[data-wb-reveal]");
      if (revBtn) {
        const id = revBtn.dataset.wbReveal;
        if (uiState.revealedIds.has(id)) uiState.revealedIds.delete(id);
        else uiState.revealedIds.add(id);
        render();
        return;
      }

      const zoomBtn = e.target.closest("[data-wb-zoom-id]");
      if (zoomBtn) {
        const entry = activeSourceList().find((x) => x.id === zoomBtn.dataset.wbZoomId);
        if (entry?.snipDataUrl) openLightbox(entry.snipDataUrl, entry.title || "");
        return;
      }

      const jumpBtn = e.target.closest("[data-wb-jump-repo]");
      if (jumpBtn) {
        onJumpToDoc?.(
          jumpBtn.dataset.wbJumpRepo,
          jumpBtn.dataset.wbJumpPath,
          Number(jumpBtn.dataset.wbJumpPage || 1)
        );
        return;
      }

      const editBtn = e.target.closest("[data-wb-edit]");
      if (editBtn) {
        const entry = wb.getEntry(editBtn.dataset.wbEdit);
        if (entry) openEditor(entry);
        return;
      }

      const aiOneBtn = e.target.closest("[data-wb-ai-one]");
      if (aiOneBtn) {
        const entry = wb.getEntry(aiOneBtn.dataset.wbAiOne);
        if (entry) {
          openEditor(entry);
          window.setTimeout(() => runAiDraftForEditor(), 120);
        }
        return;
      }

      const delBtn = e.target.closest("[data-wb-del]");
      if (delBtn) {
        const id = delBtn.dataset.wbDel;
        const entry = wb.getEntry(id);
        if (!entry) return;
        await wb.deleteEntry(id);
        onToast?.(`已移除错题「${(entry.title || "").slice(0, 18)}」`);
      }
    });

    // Editor Modal Events
    $("#wbEditorCloseBtn")?.addEventListener("click", closeEditor);
    $("#wbEditorCancelBtn")?.addEventListener("click", closeEditor);
    $("#wbEditorBackdrop")?.addEventListener("click", closeEditor);

    $("#wbPickImgBtn")?.addEventListener("click", () => $("#wbImgFileInput")?.click());
    $("#wbClearImgBtn")?.addEventListener("click", () => {
      uiState.edSnipDataUrl = "";
      syncEditorImagePreview();
    });
    $("#wbImgFileInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (f) await attachImageBlob(f);
      e.target.value = "";
    });

    const pasteZone = $("#wbPasteZone");
    pasteZone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      pasteZone.classList.add("is-dragover");
    });
    pasteZone?.addEventListener("dragleave", () => pasteZone.classList.remove("is-dragover"));
    pasteZone?.addEventListener("drop", async (e) => {
      e.preventDefault();
      pasteZone.classList.remove("is-dragover");
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith("image/")) await attachImageBlob(f);
    });

    // Global Ctrl+V Image Paste while Editor Modal is open!
    window.addEventListener("paste", async (e) => {
      const modal = $("#wbEditorModal");
      if (!modal || modal.hidden) return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type && it.type.startsWith("image/"));
      if (!imgItem) return;
      e.preventDefault();
      const blob = imgItem.getAsFile();
      if (blob) await attachImageBlob(blob);
    });

    $("#wbEdMasteryStars")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ed-mastery]");
      if (!btn) return;
      uiState.edMastery = Number(btn.dataset.edMastery);
      renderEditorRaters();
    });
    $("#wbEdDiffStars")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ed-diff]");
      if (!btn) return;
      uiState.edDifficulty = Number(btn.dataset.edDiff);
      renderEditorRaters();
    });
    $("#wbEdTagPicker")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ed-tag]");
      if (!btn) return;
      const t = btn.dataset.edTag;
      if (uiState.edTags.has(t)) uiState.edTags.delete(t);
      else if (uiState.edTags.size < 8) uiState.edTags.add(t);
      else onToast?.("每道题最多选择 8 个标签");
      renderEditorTags();
    });

    $("#wbAiDraftBtn")?.addEventListener("click", runAiDraftForEditor);

    $("#wbEditorForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = $("#wbEdTitle")?.value.trim() || "";
      if (!title) {
        onToast?.("请填写题目标题或核心考点");
        $("#wbEdTitle")?.focus();
        return;
      }
      const saveBtn = $("#wbEditorSaveBtn");
      if (saveBtn) saveBtn.disabled = true;
      try {
        const payload = {
          title,
          courseTitle: $("#wbEdCourse")?.value.trim() || "通用课程",
          courseRepo: uiState.edMeta.courseRepo,
          docName: uiState.edMeta.docName,
          docPath: uiState.edMeta.docPath,
          docPage: Math.max(1, Number($("#wbEdPage")?.value || 1)),
          sourceType: uiState.edMeta.sourceType,
          snipDataUrl: uiState.edSnipDataUrl,
          mastery: uiState.edMastery,
          difficulty: uiState.edDifficulty,
          errorTags: Array.from(uiState.edTags),
          thinking: $("#wbEdThinking")?.value.trim() || "",
          summary: $("#wbEdSummary")?.value.trim() || "",
          reflection: $("#wbEdReflection")?.value.trim() || "",
          aiExplanation: $("#wbEdAiText")?.value.trim() || "",
        };
        if (uiState.editingId) {
          await wb.updateEntry(uiState.editingId, payload);
          onToast?.("已保存错题修改");
        } else {
          await wb.addEntry(payload);
          onToast?.("已收录到「我的错题本」！可在左侧栏随时查看与导出");
        }
        closeEditor();
        render();
      } catch (err) {
        onToast?.(`保存失败：${err.message}`);
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });

    // Share & Export Modal Events
    $("#wbShareCloseBtn")?.addEventListener("click", closeShareModal);
    $("#wbShareBackdrop")?.addEventListener("click", closeShareModal);
    $$("[data-wb-share-tab]").forEach((btn) =>
      btn.addEventListener("click", () => setShareModalTab(btn.dataset.wbShareTab))
    );

    $("#wbExpPdfFullBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportPrintablePdf(list, {
        title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题复盘集",
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
        includeAnswers: true,
      });
      onToast?.("已打开 A4 完整复盘打印视图，可在打印窗口选择「另存为 PDF」");
    });

    $("#wbExpPdfQuizBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportPrintablePdf(list, {
        title: `${$("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题集"}（考前空白自测版）`,
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
        includeAnswers: false,
      });
      onToast?.("已打开 A4 空白自测版打印视图（已隐藏思路并留答题线）");
    });

    $("#wbExpMdBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportMarkdown(list, {
        title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题本",
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
        includeAnswers: true,
      });
      onToast?.("已下载 Markdown 错题笔记 (.md)");
    });

    $("#wbExpJsonBtn")?.addEventListener("click", () => {
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("export"));
      wb.exportJsonPack(list, {
        title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题本",
        authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
      });
      onToast?.("已导出含图分享包 (.aiaadc-wb.json)，可直接发给同学导入");
    });

    $("#wbImportJsonInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        const res = await wb.importJsonPack(text);
        render();
        onToast?.(`导入完成：新增 ${res.imported} 题${res.skipped ? `（跳过重复/无效 ${res.skipped} 题）` : ""}`);
        closeShareModal();
      } catch (err) {
        onToast?.(`导入失败：${err.message}`);
      } finally {
        e.target.value = "";
      }
    });

    $("#wbCreateShareBtn")?.addEventListener("click", async () => {
      const authSt = auth?.getState?.();
      if (!authSt?.session) {
        onToast?.("生成云端分享链接需先登录账号（也可使用左侧离线 JSON 分享包）");
        onRequestLogin?.("student");
        return;
      }
      const list = getExportScopeEntries();
      if (!list.length) return onToast?.(emptyScopeNotice("share"));
      const btn = $("#wbCreateShareBtn");
      if (btn) btn.disabled = true;
      try {
        const res = await wb.createCloudShare({
          title: $("#wbShareTitleInput")?.value.trim() || "AIAADC 个人错题精编",
          description: $("#wbShareDescInput")?.value.trim() || "",
          authorLabel: $("#wbShareAuthorInput")?.value.trim() || "A院同学",
          entries: list,
          allowClone: Boolean($("#wbShareAllowClone")?.checked),
        });
        if ($("#wbShareUrlOutput")) $("#wbShareUrlOutput").value = res.shareUrl;
        if ($("#wbOpenShareUrlBtn")) $("#wbOpenShareUrlBtn").href = res.shareUrl;
        if ($("#wbShareResultBox")) $("#wbShareResultBox").hidden = false;
        onCopy?.(res.shareUrl, "云端只读分享链接已生成并复制到剪贴板！");
        renderShareHistory();
      } catch (err) {
        onToast?.(`生成分享链接失败：${err.message}`);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    $("#wbCopyShareUrlBtn")?.addEventListener("click", () => {
      const url = $("#wbShareUrlOutput")?.value || "";
      if (url) onCopy?.(url, "已复制分享链接！");
    });

    $("#wbShareHistoryList")?.addEventListener("click", async (e) => {
      const cp = e.target.closest("[data-wb-copy-url]");
      if (cp) {
        onCopy?.(cp.dataset.wbCopyUrl, "已复制分享链接！");
        return;
      }
      const del = e.target.closest("[data-wb-del-share]");
      if (del) {
        try {
          await wb.deleteCloudShare(del.dataset.wbDelShare);
          onToast?.("已撤销该分享链接");
          renderShareHistory();
        } catch (err) {
          onToast?.(`撤销失败：${err.message}`);
        }
      }
    });

    // Lightbox Close
    $("#wbLightboxClose")?.addEventListener("click", closeLightbox);
    $("#wbLightbox")?.addEventListener("click", (e) => {
      if (e.target === $("#wbLightbox")) closeLightbox();
    });
  }

  function closeTopModal() {
    if ($("#wbLightbox") && !$("#wbLightbox").hidden) {
      closeLightbox();
      return true;
    }
    if ($("#wbEditorModal") && !$("#wbEditorModal").hidden) {
      closeEditor();
      return true;
    }
    if ($("#wbShareModal") && !$("#wbShareModal").hidden) {
      closeShareModal();
      return true;
    }
    return false;
  }

  bindEvents();
  render();

  return {
    render,
    openEditor,
    closeEditor,
    openShareModal,
    closeShareModal,
    openSharedWrongbook,
    exitSharedMode,
    closeTopModal,
  };
}

/* ==========================================================================
   AIAADC Study Portal v4 — Unified Auth, Student Roster & AI Policy Engine
   - Zero plaintext passwords in repo or localStorage (salted PBKDF2-SHA256!)
   - Dual-mode:
     1) Live Backend Mode (auto-enabled when SITE_CONFIG.auth.apiBase is set;
        connects to our Cloudflare Worker + D1 template so students never see
        your AI API key and login/roster/quota sync across all devices!)
     2) Local Static Mode (works immediately on GitHub Pages for setup, testing,
        and per-browser management with salted password hashes & lockout guard)
   ========================================================================== */

const ADMIN_CRED_KEY = "aiaadc-admin-cred-v1";
const ADMIN_LOCK_KEY = "aiaadc-admin-lock-v1";
const SESSION_KEY = "aiaadc-auth-session-v1";
const ROSTER_KEY = "aiaadc-student-roster-v1";
const POLICY_KEY = "aiaadc-site-policy-v1";
const AI_USAGE_KEY = "aiaadc-ai-usage-v1";

const DEFAULT_SYSTEM_PROMPT = `你是华中科技大学人工智能与自动化学院（AIAADC）的官方课程学习助教。
请根据学生圈选的试卷截图、页码与批注疑问，用清晰、严谨、有条理的中文进行讲解：
1. 先点明本题核心考点与解题突破口；
2. 给出规范的分步推导过程（公式使用清晰易读的写法）；
3. 提醒常见易错点与踩坑处；
4. 若学生提供了自己的思路或圈画，先肯定正确部分，再指出需要修正的地方。`;

const DEFAULT_POLICY = {
  studentLoginMode: "format", // "roster" | "format" (open HUST student ID format before roster import)
  aiEnabled: true,
  requireLoginForAi: true, // Mandatory login gate protects AI API quota & assets!
  requireLoginForUpload: true, // Mandatory login gate ensures traceable submissions!
  aiMode: "prompt-only", // "proxy" | "direct" | "prompt-only"
  aiEndpoint: "",
  aiModel: "",
  aiApiKey: "", // Stored locally only in admin browser; NEVER committed to GitHub!
  defaultDailyQuota: 20,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function readJson(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, val) {
  try {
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

async function hashPassword(password, saltHex, iterations = 120000) {
  if (crypto?.subtle?.importKey) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: hexToBuf(saltHex), iterations, hash: "SHA-256" },
      keyMat,
      256
    );
    return `pbkdf2$${iterations}$${saltHex}$${bufToHex(bits)}`;
  }
  // Safe fallback for rare non-HTTPS dev contexts
  const enc = new TextEncoder();
  const data = enc.encode(`${saltHex}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return `sha256$1$${saltHex}$${bufToHex(digest)}`;
}

async function verifyPassword(password, storedHash) {
  const parts = String(storedHash || "").split("$");
  if (parts.length !== 4) return false;
  const [, iterStr, saltHex] = parts;
  const computed = await hashPassword(password, saltHex, Number(iterStr) || 120000);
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

export function createAuthManager({ siteConfig, onChange }) {
  const apiBase = String(siteConfig?.auth?.apiBase || siteConfig?.admin?.apiBase || "").replace(/\/$/, "");
  const isRemoteMode = Boolean(apiBase);

  let session = readJson(sessionStorage, SESSION_KEY, null);
  let policy = { ...DEFAULT_POLICY, ...readJson(localStorage, POLICY_KEY, {}) };
  let remoteStatus = {
    loaded: false,
    ok: false,
    hasAdmin: null,
    setupAllowed: false,
    aiEnabled: false,
    aiRequireLogin: true,
    aiModel: "",
  };

  function notify() {
    onChange?.(getState());
  }

  function saveSession(next) {
    session = next;
    if (next) writeJson(sessionStorage, SESSION_KEY, next);
    else sessionStorage.removeItem(SESSION_KEY);
    notify();
  }

  function savePolicy(patch) {
    policy = { ...policy, ...patch };
    writeJson(localStorage, POLICY_KEY, policy);
    notify();
    return { ...policy };
  }

  function getAdminCred() {
    return readJson(localStorage, ADMIN_CRED_KEY, null);
  }

  function getLockState() {
    return readJson(localStorage, ADMIN_LOCK_KEY, { fails: 0, lockedUntil: 0 });
  }

  function getRoster() {
    const list = readJson(localStorage, ROSTER_KEY, null);
    if (Array.isArray(list)) return list;
    // Empty roster by default so admin imports real college list cleanly
    return [];
  }

  function saveRoster(list) {
    writeJson(localStorage, ROSTER_KEY, list);
    notify();
  }

  function getUsageMap() {
    return readJson(localStorage, AI_USAGE_KEY, {});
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
    // Trim old days (> 14) to keep storage crisp
    const keys = Object.keys(usage).sort();
    while (keys.length > 14) delete usage[keys.shift()];
    writeJson(localStorage, AI_USAGE_KEY, usage);
  }

  async function apiFetch(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;
    const res = await fetch(`${apiBase}${path}`, { ...options, headers });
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

  async function syncRemoteStatus() {
    if (!isRemoteMode) return remoteStatus;
    try {
      const health = await apiFetch("/api/health", { method: "GET" });
      remoteStatus = {
        ...remoteStatus,
        loaded: true,
        ok: Boolean(health.ok && health.dbOk),
        hasAdmin: typeof health.hasAdmin === "boolean" ? health.hasAdmin : null,
        setupAllowed: Boolean(health.setupAllowed),
        aiEnabled: Boolean(health.aiEnabled),
        aiRequireLogin: health.aiRequireLogin !== false,
      };
      if (session?.role === "student" && session?.token) {
        try {
          const me = await apiFetch("/api/student/me", { method: "GET" });
          remoteStatus.aiEnabled = Boolean(me.ai_enabled);
          remoteStatus.aiModel = me.ai_model || remoteStatus.aiModel;
          session = {
            ...session,
            name: me.name || session.name,
            className: me.class_name || session.className,
            usedToday: Number(me.used_today || 0),
            dailyQuota: Number(me.daily_quota ?? session.dailyQuota ?? policy.defaultDailyQuota),
          };
          writeJson(sessionStorage, SESSION_KEY, session);
        } catch (err) {
          if (err.status === 401 || err.status === 403) {
            session = null;
            sessionStorage.removeItem(SESSION_KEY);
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

  if (isRemoteMode) {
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
    writeJson(localStorage, ADMIN_CRED_KEY, {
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
      writeJson(localStorage, ADMIN_LOCK_KEY, { fails: lockedUntil ? 0 : fails, lockedUntil });
      throw new Error(lockedUntil ? "连续 5 次错误，已临时锁定 30 秒" : `账号或密码错误（还剩 ${5 - fails} 次机会）`);
    }

    writeJson(localStorage, ADMIN_LOCK_KEY, { fails: 0, lockedUntil: 0 });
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
    writeJson(localStorage, ADMIN_CRED_KEY, {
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
      const data = await apiFetch("/api/admin/students");
      return (data.students || []).map((s) => ({
        studentId: s.student_id,
        name: s.name,
        className: s.class_name || "",
        dailyQuota: Number(s.daily_quota ?? policy.defaultDailyQuota),
        enabled: Boolean(s.enabled),
        registered: Boolean(s.registered),
        usedToday: Number(s.used_today || 0),
      }));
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
    const row = {
      studentId,
      name,
      className: String(entry.className || "").trim(),
      dailyQuota: Math.max(0, Number(entry.dailyQuota ?? policy.defaultDailyQuota)),
      enabled: entry.enabled !== false,
    };
    if (isRemoteMode) {
      await apiFetch("/api/admin/students/import", {
        method: "POST",
        body: JSON.stringify({
          students: [{
            student_id: row.studentId,
            name: row.name,
            class_name: row.className,
            daily_quota: row.dailyQuota,
            enabled: row.enabled ? 1 : 0,
          }],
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

  async function importStudentsCsv(csvText) {
    const lines = String(csvText || "")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = [];
    for (const line of lines) {
      const cols = line.split(/[,，\t;]+/).map((c) => c.trim());
      if (cols.length < 2) continue;
      if (/学号|student/i.test(cols[0])) continue; // skip header row
      rows.push({
        studentId: normalizeStudentId(cols[0]),
        name: cols[1],
        className: cols[2] || "",
        dailyQuota: cols[3] !== undefined && cols[3] !== "" ? Math.max(0, Number(cols[3])) : policy.defaultDailyQuota,
        enabled: true,
      });
    }
    if (!rows.length) throw new Error("未解析出有效行，请按格式：学号,姓名,班级,每日AI额度");

    if (isRemoteMode) {
      await apiFetch("/api/admin/students/import", {
        method: "POST",
        body: JSON.stringify({
          students: rows.map((r) => ({
            student_id: r.studentId,
            name: r.name,
            class_name: r.className,
            daily_quota: r.dailyQuota,
            enabled: 1,
          })),
        }),
      });
      return rows.length;
    }

    const map = new Map(getRoster().map((s) => [normalizeStudentId(s.studentId), s]));
    for (const r of rows) map.set(r.studentId, r);
    saveRoster(Array.from(map.values()));
    return rows.length;
  }

  async function updateStudent(studentId, patch) {
    const id = normalizeStudentId(studentId);
    if (isRemoteMode) {
      await apiFetch(`/api/admin/students/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          enabled: patch.enabled === undefined ? undefined : (patch.enabled ? 1 : 0),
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

  /* ---------- Admin AI Config & Student AI Proxy ---------- */
  function mapRemoteAiConfig(data) {
    const enabled = Boolean(data.enabled);
    const hasKey = Boolean(data.hasKey);
    const endpoint = data.base_url || data.chat_endpoint || "";
    const model = data.model || "";
    const effective = enabled && hasKey && Boolean(endpoint && model);
    remoteStatus.aiEnabled = effective;
    remoteStatus.aiModel = model;
    remoteStatus.aiRequireLogin = true;
    return {
      ...policy,
      aiEnabled: enabled,
      requireLoginForAi: true,
      aiEndpoint: endpoint,
      aiModel: model,
      systemPrompt: data.system_prompt || DEFAULT_SYSTEM_PROMPT,
      defaultDailyQuota: Number(data.default_daily_quota ?? policy.defaultDailyQuota),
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
        aiEndpoint: mapped.aiEndpoint,
        aiModel: mapped.aiModel,
        defaultDailyQuota: mapped.defaultDailyQuota,
        systemPrompt: mapped.systemPrompt,
        aiApiKey: "",
      };
      notify();
      return mapped;
    }
    return { ...policy };
  }

  async function saveAdminAiConfig(patch) {
    if (isRemoteMode && session?.role === "admin") {
      const payload = {
        enabled: patch.aiEnabled ? 1 : 0,
        require_login: 1,
        base_url: String(patch.aiEndpoint || "").trim(),
        model: String(patch.aiModel || "").trim(),
        system_prompt: patch.systemPrompt || "",
        default_daily_quota: Number(patch.defaultDailyQuota ?? 20),
      };
      if (patch.aiApiKey && String(patch.aiApiKey).trim()) {
        payload.api_key = String(patch.aiApiKey).trim();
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
        aiEndpoint: mapped.aiEndpoint,
        aiModel: mapped.aiModel,
        defaultDailyQuota: mapped.defaultDailyQuota,
        systemPrompt: mapped.systemPrompt,
        aiApiKey: "", // Never persist admin API key in browser storage in remote mode
      });
      return mapped;
    }
    return savePolicy(patch);
  }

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
    const quota = session?.role === "student" ? Number(session.dailyQuota ?? policy.defaultDailyQuota) : policy.defaultDailyQuota;
    return { used: getTodayUsed(id), quota, unlimited: false };
  }

  function getAiRuntime() {
    const localOverride = readJson(localStorage, "aiaadc-ai-cfg-v1", {});
    const hasPersonalKey = Boolean(localOverride.endpoint && localOverride.model && localOverride.apiKey);
    const hasAdminDirectKey = !isRemoteMode && Boolean(policy.aiEndpoint && policy.aiModel && policy.aiApiKey);
    const canProxy = isRemoteMode && remoteStatus.aiEnabled;
    const isLive = canProxy || hasPersonalKey || (policy.aiEnabled && hasAdminDirectKey);
    const modelLabel = hasPersonalKey
      ? `个人 Key · ${localOverride.model}`
      : canProxy
        ? `学院代理 · ${remoteStatus.aiModel || policy.aiModel || "AI 助教"}`
        : hasAdminDirectKey
          ? `管理员配置 · ${policy.aiModel}`
          : "";
    return {
      aiEnabled: isRemoteMode ? (remoteStatus.loaded ? remoteStatus.aiEnabled : true) : policy.aiEnabled,
      requireLoginForAi: isRemoteMode ? true : Boolean(policy.requireLoginForAi),
      requireLoginForUpload: Boolean(policy.requireLoginForUpload),
      canUseLive: isLive,
      mode: hasPersonalKey ? "personal" : isRemoteMode ? "proxy" : hasAdminDirectKey ? "admin-direct" : "prompt-only",
      modelLabel,
      endpoint: hasPersonalKey ? localOverride.endpoint : policy.aiEndpoint || siteConfig?.ai?.endpoint || "",
      model: hasPersonalKey ? localOverride.model : remoteStatus.aiModel || policy.aiModel || siteConfig?.ai?.model || "",
      apiKey: hasPersonalKey ? localOverride.apiKey : isRemoteMode ? "" : policy.aiApiKey || "",
      systemPrompt: policy.systemPrompt || DEFAULT_SYSTEM_PROMPT,
      hasPersonalKey,
    };
  }

  async function chatWithAi({ prompt, imageDataUrl = "", docName = "", page = 0 }) {
    const rt = getAiRuntime();
    if (rt.requireLoginForAi && !session && !rt.hasPersonalKey) {
      const err = new Error("请先使用学号和密码登录后再使用 AI 助教");
      err.code = "LOGIN_REQUIRED";
      throw err;
    }

    if (rt.mode === "proxy" && !rt.hasPersonalKey) {
      if (remoteStatus.loaded && !remoteStatus.aiEnabled) {
        const err = new Error("NO_LIVE_AI");
        err.code = "NO_LIVE_AI";
        throw err;
      }
      const qInfo = getAiQuotaInfo();
      if (!qInfo.unlimited && qInfo.used >= qInfo.quota) {
        throw new Error(`今日 AI 提问额度已用完（${qInfo.used}/${qInfo.quota}），明天会自动恢复或联系管理员调整。`);
      }
      const userContent = imageDataUrl
        ? [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageDataUrl, detail: "auto" } },
          ]
        : prompt;
      const res = await apiFetch("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          messages: [{ role: "user", content: userContent }],
          stream: false,
          meta: { docName, page },
        }),
      });
      if (res.quota && session?.role === "student" && !res.quota.unlimited) {
        saveSession({
          ...session,
          usedToday: Number(res.quota.used ?? session.usedToday ?? 0),
          dailyQuota: Number(res.quota.limit ?? session.dailyQuota ?? policy.defaultDailyQuota),
        });
      }
      return res.reply || res.content || "（未收到有效回复）";
    }

    if (!rt.aiEnabled && !rt.hasPersonalKey) {
      throw new Error("管理员已暂时关闭站内 AI 助教，你仍可一键复制提问词与截图发给其他 AI。");
    }

    const qInfo = getAiQuotaInfo();
    if (!qInfo.unlimited && !rt.hasPersonalKey && qInfo.used >= qInfo.quota) {
      throw new Error(`今日 AI 提问额度已用完（${qInfo.used}/${qInfo.quota}），明天会自动恢复或联系管理员调整。`);
    }

    if (!rt.endpoint || !rt.model || !rt.apiKey) {
      const err = new Error("NO_LIVE_AI");
      err.code = "NO_LIVE_AI";
      throw err;
    }

    const userContent = imageDataUrl
      ? [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ]
      : prompt;

    const resp = await fetch(rt.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${rt.apiKey}`,
      },
      body: JSON.stringify({
        model: rt.model,
        messages: [
          { role: "system", content: rt.systemPrompt },
          { role: "user", content: userContent },
        ],
        temperature: 0.35,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      throw new Error(`AI 接口返回 HTTP ${resp.status}${errText ? `：${errText.slice(0, 120)}` : ""}`);
    }
    const json = await resp.json();
    bumpTodayUsed(getActiveScopeId() || "guest");
    return json?.choices?.[0]?.message?.content || "（未收到有效回复）";
  }

  return {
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
    fetchAdminAiConfig,
    saveAdminAiConfig,
    savePolicy,
    getAiQuotaInfo,
    getAiRuntime,
    chatWithAi,
    DEFAULT_SYSTEM_PROMPT,
  };
}

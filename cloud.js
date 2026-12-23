/**
 * cloud.js — Firebase Auth & Firestore REST sync layer for صندوق العمارة
 * Reads configuration from window.CFG = { apiKey, projectId, authDomain? }.
 * Uses strictly isolated Firestore paths per building and month to avoid data overlap:
 *   - buildings/{buildingId}/meta/info
 *   - buildings/{buildingId}/months/{YYYY-MM}/config/main
 *   - buildings/{buildingId}/months/{YYYY-MM}/payments/{paymentId}
 *   - buildings/{buildingId}/months/{YYYY-MM}/expenses/{expenseId}
 *   - buildings/{buildingId}/months/{YYYY-MM}/receipts/{receiptId}
 *   - backups/{backupId}
 */
(function () {
  const SESSION_KEY = "sandouk_fb_session_v1";
  const QUEUE_KEY = "sandouk_fb_queue_v1";

  function getCfg() {
    const cfg = window.CFG || {};
    const projectId = (cfg.projectId || "citeaadl-200").trim();
    const apiKey = (cfg.apiKey || "").trim();
    const authDomain = (cfg.authDomain || `${projectId}.firebaseapp.com`).trim();
    return { apiKey, projectId, authDomain };
  }

  function isConfigured() {
    const cfg = getCfg();
    return Boolean(cfg.apiKey && cfg.projectId);
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadQueue() {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveQueue(queue) {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage errors
    }
  }

  function normalizeEmail(username) {
    const clean = String(username || "").trim().toLowerCase();
    if (!clean) return "";
    if (clean.includes("@")) return clean;
    const { projectId } = getCfg();
    return `${clean.replace(/[^a-z0-9._-]/g, "")}@${projectId}.local`;
  }

  function firestoreBaseUrl() {
    const { projectId } = getCfg();
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`;
  }

  function toFirestoreValue(val) {
    if (val === null || val === undefined) return { nullValue: null };
    if (typeof val === "boolean") return { booleanValue: val };
    if (typeof val === "number") {
      if (Number.isInteger(val)) return { integerValue: String(val) };
      return { doubleValue: val };
    }
    if (typeof val === "string") return { stringValue: val };
    if (Array.isArray(val)) {
      return { arrayValue: { values: val.map(toFirestoreValue) } };
    }
    if (typeof val === "object") {
      const fields = {};
      for (const [k, v] of Object.entries(val)) {
        if (v !== undefined) fields[k] = toFirestoreValue(v);
      }
      return { mapValue: { fields } };
    }
    return { stringValue: String(val) };
  }

  function fromFirestoreValue(field) {
    if (!field || typeof field !== "object") return null;
    if ("nullValue" in field) return null;
    if ("booleanValue" in field) return field.booleanValue;
    if ("integerValue" in field) return Number(field.integerValue);
    if ("doubleValue" in field) return Number(field.doubleValue);
    if ("stringValue" in field) return field.stringValue;
    if ("timestampValue" in field) return field.timestampValue;
    if ("arrayValue" in field) {
      return (field.arrayValue.values || []).map(fromFirestoreValue);
    }
    if ("mapValue" in field) {
      const obj = {};
      const fields = field.mapValue.fields || {};
      for (const [k, v] of Object.entries(fields)) {
        obj[k] = fromFirestoreValue(v);
      }
      return obj;
    }
    return null;
  }

  function toFirestoreDoc(obj) {
    const fields = {};
    for (const [k, v] of Object.entries(obj || {})) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { fields };
  }

  function fromFirestoreDoc(doc) {
    if (!doc || !doc.fields) return null;
    const obj = {};
    for (const [k, v] of Object.entries(doc.fields)) {
      obj[k] = fromFirestoreValue(v);
    }
    return obj;
  }

  async function ensureFreshToken() {
    const cfg = getCfg();
    const session = loadSession();
    if (!session || !cfg.apiKey) return null;
    if (session.expiresAt && Date.now() < session.expiresAt - 60000) {
      return session.idToken;
    }
    if (!session.refreshToken) return null;
    try {
      const res = await fetch(
        `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: session.refreshToken,
          }),
        }
      );
      if (!res.ok) return null;
      const data = await res.json();
      const updated = {
        ...session,
        idToken: data.id_token,
        refreshToken: data.refresh_token || session.refreshToken,
        expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
      };
      saveSession(updated);
      return updated.idToken;
    } catch {
      return null;
    }
  }

  async function signIn(username, password) {
    const cfg = getCfg();
    if (!cfg.apiKey) {
      return { ok: false, reason: "NO_API_KEY", message: "Firebase API key not set in config.js" };
    }
    const email = normalizeEmail(username);
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, returnSecureToken: true }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          reason: data?.error?.message || "AUTH_FAILED",
          message: data?.error?.message || "Authentication failed",
        };
      }
      const session = {
        uid: data.localId,
        email: data.email,
        idToken: data.idToken,
        refreshToken: data.refreshToken,
        expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
      };
      saveSession(session);
      return { ok: true, session };
    } catch (err) {
      return { ok: false, reason: "NETWORK_ERROR", message: String(err?.message || err) };
    }
  }

  async function changePassword(newPassword) {
    const cfg = getCfg();
    if (!cfg.apiKey) {
      return { ok: false, reason: "NO_API_KEY" };
    }
    const idToken = await ensureFreshToken();
    if (!idToken) return { ok: false, reason: "NOT_SIGNED_IN" };
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idToken,
            password: newPassword,
            returnSecureToken: true,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, reason: data?.error?.message || "UPDATE_FAILED" };
      }
      const current = loadSession() || {};
      saveSession({
        ...current,
        idToken: data.idToken,
        refreshToken: data.refreshToken || current.refreshToken,
        expiresAt: Date.now() + Number(data.expiresIn || 3600) * 1000,
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: "NETWORK_ERROR", message: String(err?.message || err) };
    }
  }

  function signOut() {
    saveSession(null);
  }

  function paths() {
    return {
      buildingMeta: (bId) => `buildings/${bId}/meta/info`,
      monthConfig: (bId, month) => `buildings/${bId}/months/${month}/config/main`,
      payment: (bId, month, id) => `buildings/${bId}/months/${month}/payments/${id}`,
      expense: (bId, month, id) => `buildings/${bId}/months/${month}/expenses/${id}`,
      receipt: (bId, month, id) => `buildings/${bId}/months/${month}/receipts/${id}`,
      residents: (bId) => `buildings/${bId}/residents/list`,
      backup: (id) => `backups/${id}`,
    };
  }

  async function writeDoc(docPath, data) {
    if (!isConfigured() || !navigator.onLine) {
      enqueue({ op: "SET", path: docPath, data, ts: Date.now() });
      return { ok: false, queued: true, reason: !isConfigured() ? "LOCAL_MODE" : "OFFLINE" };
    }
    const idToken = await ensureFreshToken();
    const url = `${firestoreBaseUrl()}/${docPath}`;
    const headers = { "Content-Type": "application/json" };
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
    try {
      const res = await fetch(url, {
        method: "PATCH",
        headers,
        body: JSON.stringify(toFirestoreDoc({ ...data, updatedAt: new Date().toISOString() })),
      });
      if (!res.ok) {
        enqueue({ op: "SET", path: docPath, data, ts: Date.now() });
        return { ok: false, queued: true, status: res.status };
      }
      return { ok: true };
    } catch {
      enqueue({ op: "SET", path: docPath, data, ts: Date.now() });
      return { ok: false, queued: true, reason: "NETWORK_ERROR" };
    }
  }

  async function readDoc(docPath) {
    if (!isConfigured() || !navigator.onLine) return { ok: false, reason: "UNAVAILABLE" };
    const idToken = await ensureFreshToken();
    const headers = {};
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
    try {
      const res = await fetch(`${firestoreBaseUrl()}/${docPath}`, { headers });
      if (!res.ok) return { ok: false, status: res.status };
      const json = await res.json();
      return { ok: true, data: fromFirestoreDoc(json) };
    } catch (err) {
      return { ok: false, reason: "NETWORK_ERROR", message: String(err?.message || err) };
    }
  }

  function enqueue(item) {
    const q = loadQueue();
    const idx = q.findIndex((x) => x.path === item.path && x.op === item.op);
    if (idx >= 0) q[idx] = item;
    else q.push(item);
    saveQueue(q);
    window.dispatchEvent(new CustomEvent("cloudsync:queue", { detail: { count: q.length } }));
  }

  async function flushQueue() {
    if (!isConfigured() || !navigator.onLine) {
      return { synced: 0, remaining: loadQueue().length };
    }
    const queue = loadQueue();
    if (!queue.length) return { synced: 0, remaining: 0 };
    const remaining = [];
    let synced = 0;
    const idToken = await ensureFreshToken();
    const headers = { "Content-Type": "application/json" };
    if (idToken) headers.Authorization = `Bearer ${idToken}`;
    for (const item of queue) {
      try {
        const res = await fetch(`${firestoreBaseUrl()}/${item.path}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(toFirestoreDoc({ ...item.data, updatedAt: new Date().toISOString() })),
        });
        if (res.ok) synced += 1;
        else remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }
    saveQueue(remaining);
    window.dispatchEvent(
      new CustomEvent("cloudsync:queue", { detail: { count: remaining.length, synced } })
    );
    return { synced, remaining: remaining.length };
  }

  async function syncSnapshot(snapshot) {
    const p = paths();
    const backupId = `full_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
    if (!isConfigured() || !navigator.onLine) {
      enqueue({ op: "SET", path: p.backup(backupId), data: { payload: JSON.stringify(snapshot), savedAt: new Date().toISOString() }, ts: Date.now() });
      return { ok: false, queued: true, reason: !isConfigured() ? "LOCAL_MODE" : "OFFLINE" };
    }
    const res = await writeDoc(p.backup(backupId), {
      payload: JSON.stringify(snapshot),
      savedAt: new Date().toISOString(),
      projectId: getCfg().projectId,
    });
    return res;
  }

  window.addEventListener("online", () => {
    if (isConfigured()) {
      flushQueue().then((result) => {
        window.dispatchEvent(new CustomEvent("cloudsync:synced", { detail: result }));
      });
    }
  });

  window.CloudSync = {
    getConfig: getCfg,
    isConfigured,
    getSession: loadSession,
    getQueueCount: () => loadQueue().length,
    getPaths: paths,
    signIn,
    signOut,
    changePassword,
    writeDoc,
    readDoc,
    enqueue,
    flushQueue,
    syncSnapshot,
  };
})();

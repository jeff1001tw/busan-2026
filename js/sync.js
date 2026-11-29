import { FIREBASE_CONFIG, isFirebaseConfigured } from "./firebase-config.js";

const FIREBASE_CDN_BASE = "https://www.gstatic.com/firebasejs/11.6.0";
const UUID_RE =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const VALID_OWNERS = new Set(["both", "me", "partner"]);

export function isValidRoomId(value) {
  return typeof value === "string" && UUID_RE.test(value.trim().toLowerCase());
}

export function extractRoomId(input) {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();
  const hashMatch = trimmed.match(/room=([a-f0-9-]{36})/i);
  const candidate = (hashMatch ? hashMatch[1] : trimmed).toLowerCase();
  return isValidRoomId(candidate) ? candidate : null;
}

export function generateRoomId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().toLowerCase();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createSyncStore({ storagePrefix, onUpdate, onStatusChange }) {
  const DONE_KEY = `${storagePrefix}_done_v1`;
  const CUSTOM_KEY = `${storagePrefix}_custom_prep_v1`;
  const ROOM_KEY = `${storagePrefix}_room_v1`;

  let doneMap = loadJson(DONE_KEY, {});
  let customItems = normalizeCustomList(loadJson(CUSTOM_KEY, []));
  let roomId = null;
  let status = {
    state: "local", // local | connecting | synced | offline | error
    label: "📱 本機模式",
    detail: "資料目前僅儲存在這支手機。",
  };

  // Lazy-loaded Firebase handles
  let fb = null;
  let db = null;
  let auth = null;
  let unsubChecks = null;
  let unsubCustom = null;
  let pendingStatusTimer = null;
  const streamMeta = {
    checks: { fromCache: true, hasPendingWrites: false },
    custom: { fromCache: true, hasPendingWrites: false },
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage quota / private mode failures
    }
  }

  function normalizeCustomList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item.id === "string" && item.title)
      .map((item) => ({
        id: item.id,
        title: String(item.title).slice(0, 100),
        owner: VALID_OWNERS.has(item.owner) ? item.owner : "both",
        done: Boolean(item.done ?? doneMap[item.id]),
        createdAtMs: Number(item.createdAtMs || 0),
      }));
  }

  function setStatus(next) {
    status = next;
    onStatusChange?.(status);
  }

  function notify() {
    onUpdate?.({ doneMap, customItems, roomId, status });
  }

  async function ensureFirebase() {
    if (!isFirebaseConfigured()) {
      throw new Error("Firebase 尚未設定完成");
    }
    if (fb && db && auth) return;

    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${FIREBASE_CDN_BASE}/firebase-app.js`),
      import(`${FIREBASE_CDN_BASE}/firebase-auth.js`),
      import(`${FIREBASE_CDN_BASE}/firebase-firestore.js`),
    ]);

    fb = { ...appMod, ...authMod, ...fsMod };
    const app = fb.getApps().length
      ? fb.getApps()[0]
      : fb.initializeApp(FIREBASE_CONFIG);

    auth = fb.getAuth(app);
    try {
      db = fb.initializeFirestore(app, {
        localCache: fb.persistentLocalCache({
          tabManager: fb.persistentMultipleTabManager(),
        }),
      });
    } catch {
      // Fallback if Firestore was already initialized or IndexedDB unavailable
      db = fb.getFirestore(app);
    }

    if (!auth.currentUser) {
      await fb.signInAnonymously(auth);
    }
  }

  function detachListeners() {
    clearTimeout(pendingStatusTimer);
    pendingStatusTimer = null;
    streamMeta.checks = { fromCache: true, hasPendingWrites: false };
    streamMeta.custom = { fromCache: true, hasPendingWrites: false };
    if (unsubChecks) {
      unsubChecks();
      unsubChecks = null;
    }
    if (unsubCustom) {
      unsubCustom();
      unsubCustom = null;
    }
  }

  function updateUrlHash(targetRoomId) {
    try {
      const base = `${window.location.pathname}${window.location.search}`;
      const nextUrl = targetRoomId ? `${base}#room=${targetRoomId}` : base;
      window.history.replaceState(null, "", nextUrl);
    } catch {
      // ignore history restrictions (e.g. file://)
    }
  }

  function syncOnlineIndicator(streamName, meta) {
    if (!roomId) return;
    if (streamName && meta) {
      streamMeta[streamName] = {
        fromCache: Boolean(meta.fromCache),
        hasPendingWrites: Boolean(meta.hasPendingWrites),
      };
    }

    clearTimeout(pendingStatusTimer);
    pendingStatusTimer = null;

    if (!navigator.onLine) {
      setStatus({
        state: "offline",
        label: "🟡 離線暫存中",
        detail: "目前無網路，變更已暫存於本機，恢復連線後將自動雙向同步。",
      });
      return;
    }

    const anyPending =
      streamMeta.checks.hasPendingWrites || streamMeta.custom.hasPendingWrites;
    const allFromCache =
      streamMeta.checks.fromCache && streamMeta.custom.fromCache;

    if (allFromCache) {
      setStatus({
        state: "connecting",
        label: "🔄 同步中...",
        detail: "正在從雲端取得最新雙人共編資料。",
      });
      return;
    }

    if (anyPending) {
      // Debounce 400ms so fast normal writes stay smoothly on "🟢 雲端同步中" without flickering
      pendingStatusTimer = setTimeout(() => {
        if (!roomId || !navigator.onLine) return;
        setStatus({
          state: "connecting",
          label: "🔄 同步中...",
          detail: "正在將最新變更上傳至雲端同步房間。",
        });
      }, 400);
      return;
    }

    setStatus({
      state: "synced",
      label: "🟢 雲端同步中",
      detail: "行前檢核、自訂清單與每日行程進度已即時同步。",
    });
  }

  async function connectRoom(targetRoomId, { migrateLocal = false } = {}) {
    const cleanId = extractRoomId(targetRoomId);
    if (!cleanId) {
      throw new Error("房間碼格式不正確");
    }

    detachListeners();
    roomId = cleanId;
    saveJson(ROOM_KEY, roomId);
    updateUrlHash(roomId);

    setStatus({
      state: "connecting",
      label: "🔄 連線中...",
      detail: "正在連線至 Firebase 即時同步房間。",
    });

    try {
      await ensureFirebase();

      // If user just created a brand-new room, push existing local state into it
      if (migrateLocal) {
        const batch = fb.writeBatch(db);
        const nowTs = fb.serverTimestamp();

        for (const [checkId, isDone] of Object.entries(doneMap)) {
          if (
            isDone &&
            /^[a-zA-Z0-9_-]{1,64}$/.test(checkId) &&
            !checkId.startsWith("custom")
          ) {
            batch.set(fb.doc(db, "trips", roomId, "checks", checkId), {
              done: true,
              updatedAt: nowTs,
            });
          }
        }

        for (const item of customItems) {
          const safeId = /^[a-zA-Z0-9_-]{1,64}$/.test(item.id)
            ? item.id
            : `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          batch.set(fb.doc(db, "trips", roomId, "customItems", safeId), {
            title: item.title.slice(0, 100),
            owner: VALID_OWNERS.has(item.owner) ? item.owner : "both",
            done: Boolean(item.done),
            createdAt: nowTs,
            updatedAt: nowTs,
          });
        }

        await batch.commit();
      }

      const checksCol = fb.collection(db, "trips", roomId, "checks");
      const customCol = fb.collection(db, "trips", roomId, "customItems");

      unsubChecks = fb.onSnapshot(
        checksCol,
        { includeMetadataChanges: true },
        (snap) => {
          const nextDone = {};
          snap.forEach((d) => {
            const data = d.data();
            if (typeof data.done === "boolean") {
              nextDone[d.id] = data.done;
            }
          });
          doneMap = nextDone;
          saveJson(DONE_KEY, doneMap);
          syncOnlineIndicator("checks", snap.metadata);
          notify();
        },
        (err) => {
          console.error("Firestore checks listener error:", err);
          setStatus({
            state: "error",
            label: "⚠️ 同步異常",
            detail: "無法讀取雲端同步資料，請確認網路或共編連結是否正確。",
          });
        },
      );

      unsubCustom = fb.onSnapshot(
        customCol,
        { includeMetadataChanges: true },
        (snap) => {
          const items = [];
          snap.forEach((d) => {
            const data = d.data();
            if (typeof data.title !== "string") return;
            items.push({
              id: d.id,
              title: data.title,
              owner: VALID_OWNERS.has(data.owner) ? data.owner : "both",
              done: Boolean(data.done),
              createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            });
          });
          items.sort((a, b) => a.createdAtMs - b.createdAtMs);
          customItems = items;
          saveJson(CUSTOM_KEY, customItems);
          syncOnlineIndicator("custom", snap.metadata);
          notify();
        },
        (err) => {
          console.error("Firestore customItems listener error:", err);
        },
      );
    } catch (err) {
      console.error("Failed to connect Firebase room:", err);
      setStatus({
        state: "error",
        label: "⚠️ 連線失敗",
        detail: err?.message || "無法連線至雲端同步服務，已暫存於本機。",
      });
      throw err;
    }
  }

  function disconnectRoom() {
    detachListeners();
    roomId = null;
    try {
      localStorage.removeItem(ROOM_KEY);
    } catch {
      // ignore
    }
    updateUrlHash(null);
    setStatus({
      state: "local",
      label: "📱 本機模式",
      detail: "已退出共編房間，資料僅儲存在這支手機。",
    });
    notify();
  }

  async function init() {
    window.addEventListener("online", () => syncOnlineIndicator());
    window.addEventListener("offline", () => syncOnlineIndicator());

    const hashRoom = extractRoomId(window.location.hash);
    const savedRoom = extractRoomId(loadJson(ROOM_KEY, null));
    const initialRoom = hashRoom || savedRoom;

    if (initialRoom && isFirebaseConfigured()) {
      try {
        await connectRoom(initialRoom, { migrateLocal: false });
      } catch {
        // Error state already surfaced via status
      }
    } else {
      notify();
    }
  }

  async function createNewRoom() {
    const newId = generateRoomId();
    await connectRoom(newId, { migrateLocal: true });
    return newId;
  }

  function getShareUrl() {
    if (!roomId) return "";
    return `${window.location.origin}${window.location.pathname}#room=${roomId}`;
  }

  async function setCheck(checkId, done) {
    const val = Boolean(done);
    doneMap = { ...doneMap, [checkId]: val };
    saveJson(DONE_KEY, doneMap);
    notify();

    if (roomId && db && fb) {
      try {
        await fb.setDoc(fb.doc(db, "trips", roomId, "checks", checkId), {
          done: val,
          updatedAt: fb.serverTimestamp(),
        });
      } catch (err) {
        console.error("setCheck sync failed:", err);
      }
    }
  }

  async function addCustomItem(rawTitle, rawOwner = "both") {
    const title = String(rawTitle || "").trim().slice(0, 100);
    if (!title) return null;
    const owner = VALID_OWNERS.has(rawOwner) ? rawOwner : "both";
    const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const newItem = {
      id,
      title,
      owner,
      done: false,
      createdAtMs: Date.now(),
    };
    customItems = [...customItems, newItem];
    saveJson(CUSTOM_KEY, customItems);
    notify();

    if (roomId && db && fb) {
      try {
        const nowTs = fb.serverTimestamp();
        await fb.setDoc(fb.doc(db, "trips", roomId, "customItems", id), {
          title,
          owner,
          done: false,
          createdAt: nowTs,
          updatedAt: nowTs,
        });
      } catch (err) {
        console.error("addCustomItem sync failed:", err);
      }
    }
    return newItem;
  }

  async function updateCustomItem(itemId, patch) {
    const idx = customItems.findIndex((i) => i.id === itemId);
    if (idx === -1) return;

    const cleanPatch = {};
    if (typeof patch.done === "boolean") cleanPatch.done = patch.done;
    if (patch.owner && VALID_OWNERS.has(patch.owner)) {
      cleanPatch.owner = patch.owner;
    }
    if (typeof patch.title === "string" && patch.title.trim()) {
      cleanPatch.title = patch.title.trim().slice(0, 100);
    }

    customItems = customItems.map((item) =>
      item.id === itemId ? { ...item, ...cleanPatch } : item,
    );
    saveJson(CUSTOM_KEY, customItems);
    notify();

    if (roomId && db && fb) {
      try {
        await fb.updateDoc(
          fb.doc(db, "trips", roomId, "customItems", itemId),
          {
            ...cleanPatch,
            updatedAt: fb.serverTimestamp(),
          },
        );
      } catch (err) {
        console.error("updateCustomItem sync failed:", err);
      }
    }
  }

  async function deleteCustomItem(itemId) {
    customItems = customItems.filter((i) => i.id !== itemId);
    saveJson(CUSTOM_KEY, customItems);
    notify();

    if (roomId && db && fb) {
      try {
        await fb.deleteDoc(fb.doc(db, "trips", roomId, "customItems", itemId));
      } catch (err) {
        console.error("deleteCustomItem sync failed:", err);
      }
    }
  }

  async function resetChecks(checkIds, { includeCustomDone = false } = {}) {
    const nextDone = { ...doneMap };
    checkIds.forEach((id) => delete nextDone[id]);
    doneMap = nextDone;
    saveJson(DONE_KEY, doneMap);

    if (includeCustomDone) {
      customItems = customItems.map((item) => ({ ...item, done: false }));
      saveJson(CUSTOM_KEY, customItems);
    }
    notify();

    if (roomId && db && fb) {
      try {
        const batch = fb.writeBatch(db);
        const nowTs = fb.serverTimestamp();
        checkIds.forEach((id) => {
          batch.delete(fb.doc(db, "trips", roomId, "checks", id));
        });
        if (includeCustomDone) {
          customItems.forEach((item) => {
            batch.update(fb.doc(db, "trips", roomId, "customItems", item.id), {
              done: false,
              updatedAt: nowTs,
            });
          });
        }
        await batch.commit();
      } catch (err) {
        console.error("resetChecks sync failed:", err);
      }
    }
  }

  return {
    init,
    isConfigured: isFirebaseConfigured,
    getState: () => ({ doneMap, customItems, roomId, status }),
    getShareUrl,
    createNewRoom,
    joinRoom: (input) => connectRoom(input, { migrateLocal: false }),
    disconnectRoom,
    setCheck,
    addCustomItem,
    updateCustomItem,
    deleteCustomItem,
    resetChecks,
  };
}

// Firebase Web App 公開識別設定（此處僅包含前端連線識別資訊，不含任何私鑰、Admin Token 或共編房間 ID）
// 真正的資料保護由 firestore.rules（匿名 Auth + 128-bit UUID 房間驗證 + 嚴格 Schema）把關。

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAk295JwvD6upcqx_rQ6VpZ7wrdBW9qsgo",
  authDomain: "jeff-travel-sync-2026.firebaseapp.com",
  projectId: "jeff-travel-sync-2026",
  storageBucket: "jeff-travel-sync-2026.firebasestorage.app",
  messagingSenderId: "479653567549",
  appId: "1:479653567549:web:d6127b0510dce385a79e54",
};

export function isFirebaseConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
}

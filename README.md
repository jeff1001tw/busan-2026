# 2026 釜山五天四夜自由行｜手機導航 ＆ 雙人即時共編框架

> 零編譯（No-Build）、純原生 ES Modules、支援離線快取與雙人雲端即時同步的行動優先旅遊行程 Web App，可直接部署於 GitHub Pages 並作為**未來各國自由行的可重用模板**。

- **線上網址（GitHub Pages）**：https://jeff1001tw.github.io/busan-2026/
- **適用裝置**：iOS Safari / Android Chrome（支援「加入主畫面」當作獨立 App 使用，自動跟隨系統深／淺色模式）

---

## 核心功能

- **多圖資一鍵導航**：每站內建精準 Google Maps 地標連結，點「更多 / 地址」可切換 **Naver Map**、**KakaoMap**（自動帶入韓文店名搜尋）、**Uber 叫車 Deep Link**，並提供**一鍵複製英文地址**與大字地址卡給當地司機看。
- **獨立「行前檢核」專頁**：內建台灣出發 12 月韓國行前清單（28 項，含電子入境卡 72 小時黃金提醒、2026 行動電源航空新規、釜山 12 月防風穿搭與 220V 轉接頭），支援「全部 / 未完成 / ★ 必辦」篩選。
- **雙人即時共編 ＋ 分工標籤**：透過 Firebase Firestore 即時同步「行前檢核」、「自訂補充清單」與「每日行程進度」，自訂項目可標註 **`共用` / `我` / `旅伴`**，一鍵循環切換避免重複打包。
- **離線優先（Offline-First）**：啟用 Firestore IndexedDB 本地快取與 `localStorage` 雙軌備援；搭飛機或地鐵沒網路照樣可打勾／新增，連網後自動雙向合併同步。
- **28 處地點即時搜尋總表**：支援中／英／韓文關鍵字與天數篩選。

---

## 專案架構

採用「**資料與引擎分離**」的零打包原生 ES Modules 設計，不需 Node build step 即可直接部署至任何靜態主機：

```text
.
├── index.html               # 極簡語意 HTML 骨架（語言切換、分頁與天數皆由 JS 動態生成）
├── styles.css               # 響應式設計系統（支援 light-dark() 系統深淺色）
├── data/
│   ├── trip.js              # ★ 單一資料來源（結構、ID、時間、地址、導航／訂位連結與預設文案）
│   └── locales/
│       ├── en.js            # 英文純文字翻譯覆蓋層（自動合併回 trip.js，缺字自動回退）
│       └── ko.js            # 韓文純文字翻譯覆蓋層（未來去東京可替換為 ja.js）
├── js/
│   ├── app.js               # 可重用 UI 引擎（渲染行程、行前檢核、導航與同步視窗）
│   ├── i18n.js              # 可重用多語系引擎（介面字典 + Locale Overlay 合併與自動回退）
│   ├── sync.js              # 離線優先同步引擎（localStorage + Firestore 即時監聽）
│   └── firebase-config.js   # Firebase Web 前端公開識別設定（不含私鑰與房間碼）
├── firebase.json            # Firebase CLI 設定（Firestore + Anonymous Auth）
├── firestore.rules          # 資料庫安全規則（反列舉、UUID 驗證、嚴格 Schema）
├── firestore.indexes.json   # Firestore 索引設定
└── .firebaserc              # Firebase 專案別名對應
```

### Firestore 資料結構（防衝突設計）

每個勾選狀態與自訂項目皆存成獨立 Document，雙人同時操作不會互相覆蓋：

```text
trips/{roomId}                           # 禁止一切讀寫（防止列舉房間）
 ├── checks/{checkId}                    # { done: bool, updatedAt: timestamp }
 └── customItems/{itemId}                # { title: string(1..100), owner: 'both'|'me'|'partner', done: bool, createdAt, updatedAt }
```

---

## 手機使用說明

### 1. 加入手機主畫面（推薦）
- **iPhone Safari**：打開網址 → 點底部「分享」→「**加入主畫面**」。
- **Android Chrome**：打開網址 → 右上角選單 →「**加到主畫面**」。

### 2. 開啟雙人即時共編
1. 點網頁右上角 **`📱 本機模式`** → 按 **`✨ 建立新的雙人共編房間`**（會自動將本機已勾選與自訂的項目遷移到雲端，並產生一組 128-bit 專屬房間碼）。
2. 點 **`📋 複製共編邀請連結`** 私下傳 LINE 給旅伴（**請勿公開張貼**）。
3. 旅伴點開連結一次後會自動記憶在手機中，之後直接從主畫面打開就能即時雙向同步；右上角會顯示狀態：
   - `🟢 雲端同步中`：已連線且即時同步。
   - `🟡 離線暫存中`：目前無網路或待送出變更，恢復連線自動同步。
   - `📱 本機模式`：未綁定共編房間，僅存於該支手機。

---

## 如何複用此框架給下一趟旅程（東京、大阪、曼谷等）

你完全不需要改寫 `index.html`、`styles.css`、`js/app.js` 或 `js/sync.js`，只需：

1. **複製／Fork 本專案**並改名為新 Repo（例如 `tokyo-2027`）。
2. **修改單一資料來源 `data/trip.js`**：
   - 更新 `TRIP_META`：
     - `storagePrefix`：改為新行程前綴（如 `"tokyo2027"`），避免與舊行程快取衝突。
     - `i18n`：設定該趟旅程想顯示的語言清單（例如東京行程改為 `zh`、`en`、`ja`；若僅保留單一語系，頁首切換器會自動隱藏）。
     - `departDate` / `returnDate`：改為新旅程日期（倒數與當日自動切頁會自動跟著算）。
     - `mapProviders`：非韓國行程把 `naver: false`、`kakao: false` 即可自動隱藏韓系地圖按鈕。
   - 替換 `OVERVIEW_DATA`、`WEATHER_DATA`、`PLACES`、`DAYS`（支援任意天數，分頁自動生成）、`PREP_GROUPS`、`SHOPPING_GUIDE`。
3. **新增／更新純翻譯檔 `data/locales/<lang>.js`（可選）**：
   - 僅需填寫翻譯文字（依 ID 對應），**不必重複寫網址、時間、地址或 `gmaps`／`bookingUrl`**；日後在 `data/trip.js` 新增景點或修改時間時，所有語言自動生效，漏翻欄位也會安全回退至預設語言。
   - 若新增未內建的介面語系（如日文 `ja`），只需在 `js/i18n.js` 的 `UI_STRINGS` 補一組通用介面字典即可跨所有旅程重複使用。
4. **沿用同一個 Firebase 專案**：不需要重開 Firebase！新旅程開一個新的 `#room=<UUID>` 就會自動與舊旅程完全隔離。
5. 推上 GitHub 並開啟新 Repo 的 GitHub Pages 即可上線。

---

## 安全機制與機敏資料邊界

### 防護層級
1. **匿名驗證（Anonymous Auth）＋ 128-bit 秘密房間碼**：
   - 前端背景自動取得匿名 Firebase Auth Token，未驗證請求一律被資料庫拒絕。
   - 房間 ID 為 36 字元標準小寫 UUID（$2^{122}$ 種組合），僅存在兩人手機的 URL `#room=` hash 與 `localStorage`，**絕不寫入 Git 程式碼**；路人點進公開 GitHub Pages 只會使用自己的本機模式。
2. **Firestore Security Rules（`firestore.rules`）**：
   - `trips/{roomId}` 禁止任何 `read` / `write`（完全阻斷房間列舉與 `collectionGroup` 掃描）。
   - 強制驗證 `roomId` 為嚴格 UUID 格式、欄位採 `hasOnly` + `hasAll` 精確白名單、`title` 限制 1–100 字、`owner` 限合法列舉值、`createdAt` 建立後不可變、`updatedAt` 必須等於伺服器時間 `request.time`。
   - Catch-all `/{document=**}` 預設拒絕所有未宣告路徑。
3. **不進 Git 的資料**：
   - 原始 `.docx` 行程檔、`.firebase/` 快取與除錯 log 皆列於 `.gitignore`。
   - Repo 內不含任何私鑰、Service Account、OAuth Token、護照號或訂房代號。

### API Key 進階加固（Google Cloud Console 30 秒設定）
`js/firebase-config.js` 中的 `apiKey` 是 Firebase Web SDK 公開專案識別碼（非私鑰），建議額外在 Google Cloud Console 鎖定來源網域與可用 API，防止他人盜用免費額度：

1. 開啟 [Google Cloud Credentials（jeff-travel-sync-2026）](https://console.cloud.google.com/apis/credentials?project=jeff-travel-sync-2026)。
2. 點選 **`Browser key (auto created by Firebase)`**。
3. **Application restrictions** → 選 **Websites**，加入：
   - `https://jeff1001tw.github.io/*`
   - `http://localhost:*/*`（本機測試用，可選）
4. **API restrictions** → 選 **Restrict key**，**僅勾選以下 3 個 API**（缺 `Token Service API` 會導致 1 小時後 Token 無法續期）：
   - `Identity Toolkit API`
   - `Token Service API`
   - `Cloud Firestore API`
5. 點 **Save**（約 1–5 分鐘內生效）。

---

## 本機預覽與部署指令

```bash
# 本機預覽（ES Modules 需透過 HTTP Server 開啟，勿直接雙擊 file://）
python3 -m http.server 8000
# 瀏覽器開啟 http://localhost:8000

# 更新行程或前端後推送至 GitHub Pages
git add .
git commit -m "Update itinerary"
git push origin main

# 若有修改 firestore.rules，部署最新安全規則至 Firebase
npx -y firebase-tools@latest deploy --only firestore:rules --project jeff-travel-sync-2026
```

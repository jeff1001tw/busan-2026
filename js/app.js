import {
  TRIP_META,
  OVERVIEW_DATA,
  WEATHER_DATA,
  PLACES,
  DAYS,
  PREP_GROUPS,
  SHOPPING_GUIDE,
} from "../data/trip.js?v=20261201a";
import { createSyncStore, extractRoomId } from "./sync.js?v=20261201a";

const STORAGE_TAB_KEY = `${TRIP_META.storagePrefix}_tab_v1`;
const OWNER_MAP = Object.fromEntries(TRIP_META.owners.map((o) => [o.id, o]));
const OWNER_CYCLE = TRIP_META.owners.map((o) => o.id);
const SHOP_MAP = Object.fromEntries(SHOPPING_GUIDE.map((s) => [s.id, s]));

let doneMap = {};
let customPrepItems = [];
let currentRoomId = null;
let currentSyncStatus = {
  state: "local",
  label: "📱 本機模式",
  detail: "資料目前僅儲存在這支手機。",
};

let prepFilterMode = "all"; // all | todo | priority
let customOwnerFilter = "all"; // all | both | me | partner
let newCustomOwner = "both";
const prepOpenGroups = new Set(
  PREP_GROUPS.filter((g) => g.defaultOpen).map((g) => g.id),
);
let shopCategoryFilter = "全部";
let shopDayFilter = "全區";
let currentDirFilter = TRIP_META.directoryFilters[0] || "全部";
let currentDirQuery = "";
let activePlace = null;

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function badgeClass(type) {
  if (type === "uber") return "badge badge-uber";
  if (type === "pass-purple") return "badge badge-pass-purple";
  if (type === "pass-blue") return "badge badge-pass-blue";
  if (type === "warn") return "badge badge-warn";
  return "badge badge-food";
}

// Toast
const toastEl = document.getElementById("toast");
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2400);
}

async function copyText(text, successMsg = "已複製地址，可直接貼進 Uber！") {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    showToast(successMsg);
  } catch {
    showToast("請長按文字手動複製");
  }
}

// Build static shell dynamically from TRIP_META & DAYS (100% reusable across trips)
function buildAppShell() {
  document.title = TRIP_META.pageTitle;
  document.getElementById("hero-title").textContent = TRIP_META.title;
  document.getElementById("hero-sub").textContent = TRIP_META.subtitle;

  const heroActions = document.getElementById("hero-actions");
  heroActions.innerHTML = TRIP_META.heroShortcuts
    .map((btn) => {
      const dataAttr =
        btn.type === "place"
          ? `data-nav-place="${escapeHtml(btn.target)}"`
          : `data-jump-tab="${escapeHtml(btn.target)}"`;
      return `
        <button type="button" class="hero-chip ${btn.primary ? "primary" : ""}" ${dataAttr}>
          ${escapeHtml(btn.icon)} ${escapeHtml(btn.label)}
        </button>
      `;
    })
    .join("");

  const tabsEl = document.getElementById("nav-tabs");
  const mainEl = document.getElementById("main-panels");

  const tabDefs = [
    { id: "overview", label: "總覽", sub: "航班＆車資" },
    { id: "prep", label: TRIP_META.prepTabLabel, sub: TRIP_META.prepTabSub },
    ...DAYS.map((d) => ({ id: d.id, label: d.tabLabel, sub: d.tabSub })),
    ...(SHOPPING_GUIDE.length
      ? [
          {
            id: "shop",
            label: TRIP_META.shopTabLabel || "逛街",
            sub: TRIP_META.shopTabSub || "選品＆品牌",
          },
        ]
      : []),
    { id: "directory", label: "總表", sub: "全部地圖" },
  ];

  tabsEl.innerHTML = tabDefs
    .map(
      (t) => `
      <button
        type="button"
        class="tab-btn"
        role="tab"
        id="tab-${t.id}"
        aria-controls="panel-${t.id}"
        aria-selected="false"
        data-tab="${t.id}"
      >
        <span>${escapeHtml(t.label)}</span>
        <span class="tab-sub">${escapeHtml(t.sub)}</span>
      </button>
    `,
    )
    .join("");

  mainEl.innerHTML = tabDefs
    .map(
      (t) => `
      <section
        id="panel-${t.id}"
        class="view-panel"
        role="tabpanel"
        aria-labelledby="tab-${t.id}"
        hidden
      ></section>
    `,
    )
    .join("");
}

function renderSyncPill() {
  const pill = document.getElementById("sync-pill");
  if (!pill) return;
  pill.textContent = currentSyncStatus.label;
  pill.classList.toggle("is-synced", currentSyncStatus.state === "synced");
  pill.classList.toggle("is-offline", currentSyncStatus.state === "offline");
}

function renderPlaceButtons(placeIds) {
  if (!placeIds || placeIds.length === 0) return "";
  const multi = placeIds.length > 1;
  return `
    <div class="place-actions">
      ${placeIds
        .map((pid) => {
          const p = PLACES[pid];
          if (!p) return "";
          return `
            <div class="place-action-group">
              ${multi ? `<div class="place-action-label">📍 ${escapeHtml(p.shortName)}</div>` : ""}
              <div class="btn-row">
                <a
                  class="btn btn-primary"
                  href="${p.gmaps}"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  🗺️ Google Maps 導航
                </a>
                <button
                  type="button"
                  class="btn"
                  data-nav-place="${p.id}"
                >
                  更多 / 地址
                </button>
              </div>
              ${
                p.bookingUrl
                  ? `<a
                      class="btn"
                      href="${p.bookingUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ${escapeHtml(p.bookingLabel || "📅 線上訂位 ↗")}
                    </a>`
                  : ""
              }
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderDay(day) {
  const panel = document.getElementById(`panel-${day.id}`);
  if (!panel) return;
  const total = day.stops.length;
  const doneCount = day.stops.filter((s) => doneMap[s.id]).length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  panel.innerHTML = `
    <div class="day-header">
      <div class="day-kicker">
        <span>${escapeHtml(day.kicker)}</span>
        <span>${doneCount} / ${total} 完成</span>
      </div>
      <h2 class="day-title">${escapeHtml(day.title)}</h2>
      ${
        day.uberSummary
          ? `<div class="day-meta-row"><span>🚕 ${escapeHtml(day.uberSummary)}</span></div>`
          : ""
      }
      <div class="progress-wrap">
        <div class="progress-track">
          <div class="progress-fill" style="width: ${pct}%"></div>
        </div>
      </div>
    </div>

    <div class="timeline">
      ${day.stops
        .map((stop) => {
          const isDone = Boolean(doneMap[stop.id]);
          const primaryPlace = stop.places?.[0] ? PLACES[stop.places[0]] : null;
          return `
            <article class="stop-card ${isDone ? "is-done" : ""} ${stop.isTransit ? "is-transit" : ""}">
              <div class="stop-top">
                <div class="stop-left">
                  <span class="time-pill">${escapeHtml(stop.time)}</span>
                </div>
                <label class="check-wrap">
                  <input
                    type="checkbox"
                    data-done-id="${stop.id}"
                    data-day-id="${day.id}"
                    ${isDone ? "checked" : ""}
                  />
                  <span>已完成</span>
                </label>
              </div>
              <h3 class="stop-title">${escapeHtml(stop.title)}</h3>
              ${
                stop.badges?.length
                  ? `<div class="badges">${stop.badges
                      .map(
                        (b) =>
                          `<span class="${badgeClass(b.type)}">${escapeHtml(b.text)}</span>`,
                      )
                      .join("")}</div>`
                  : ""
              }
              <p class="stop-desc">${escapeHtml(stop.desc)}</p>
              ${
                primaryPlace && !stop.isTransit && stop.places.length === 1
                  ? `<p class="stop-hours">📍 ${escapeHtml(primaryPlace.address)}</p>`
                  : ""
              }
              ${renderPlaceButtons(stop.places)}
            </article>
          `;
        })
        .join("")}
    </div>
  `;
}

function getPrepStats() {
  const fixedItems = PREP_GROUPS.flatMap((g) => g.items);
  const fixedDone = fixedItems.filter((item) => doneMap[item.id]).length;
  const customDone = customPrepItems.filter((item) => item.done).length;
  const total = fixedItems.length + customPrepItems.length;
  const done = fixedDone + customDone;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

function getCountdownInfo() {
  const now = new Date();
  const todayMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const [dy, dm, dd] = TRIP_META.departDate.split("-").map(Number);
  const [ry, rm, rd] = TRIP_META.returnDate.split("-").map(Number);
  const departDate = new Date(dy, dm - 1, dd);
  const returnDate = new Date(ry, rm - 1, rd);
  const diffDays = Math.round(
    (departDate - todayMidnight) / (1000 * 60 * 60 * 24),
  );

  if (diffDays > 0) {
    const showUrgent =
      TRIP_META.countdownAlertDays && diffDays <= TRIP_META.countdownAlertDays;
    return {
      label: `距離出發還有 ${diffDays} 天`,
      alert: showUrgent ? TRIP_META.countdownAlertText : "",
    };
  }
  if (todayMidnight <= returnDate) {
    return { label: "✈️ 旅程進行中", alert: "" };
  }
  return { label: TRIP_META.title, alert: "" };
}

function renderPrep() {
  const panel = document.getElementById("panel-prep");
  if (!panel) return;
  const stats = getPrepStats();
  const countdown = getCountdownInfo();

  const groupsHtml = PREP_GROUPS.map((group) => {
    const groupTotal = group.items.length;
    const groupDone = group.items.filter((i) => doneMap[i.id]).length;
    const filtered = group.items.filter((item) => {
      if (prepFilterMode === "todo") return !doneMap[item.id];
      if (prepFilterMode === "priority") return Boolean(item.priority);
      return true;
    });
    if (filtered.length === 0) return "";
    const isOpen = prepFilterMode !== "all" || prepOpenGroups.has(group.id);
    const allDone = groupDone === groupTotal;

    return `
      <details data-prep-group="${group.id}" ${isOpen ? "open" : ""}>
        <summary>
          <span class="prep-summary-text">${escapeHtml(group.title)}</span>
          <span class="prep-group-meta">
            <span class="prep-timing">${escapeHtml(group.timing)}</span>
            <span class="prep-count ${allDone ? "all-done" : ""}">${allDone ? "✓ 完成" : `${groupDone}/${groupTotal}`}</span>
          </span>
        </summary>
        <div class="accordion-body">
          <ul class="checklist">
            ${filtered
              .map((item) => {
                const checked = Boolean(doneMap[item.id]);
                return `
                  <li class="${checked ? "checked" : ""}">
                    <input
                      type="checkbox"
                      id="prep-${item.id}"
                      data-done-id="${item.id}"
                      data-prep-item="1"
                      ${checked ? "checked" : ""}
                    />
                    <div class="chk-body">
                      <label class="chk-title" for="prep-${item.id}">
                        ${item.priority ? "★ " : ""}${escapeHtml(item.title)}
                      </label>
                      ${item.sub ? `<span class="chk-sub">${escapeHtml(item.sub)}</span>` : ""}
                      ${
                        item.actions?.length
                          ? `<div class="chk-actions">
                              ${item.actions
                                .map((act) =>
                                  act.type === "link"
                                    ? `<a class="mini-btn ${act.primary ? "primary" : ""}" href="${act.href}" target="_blank" rel="noopener noreferrer">${escapeHtml(act.label)}</a>`
                                    : `<button type="button" class="mini-btn" data-copy-text="${escapeHtml(act.value)}" data-copy-toast="${escapeHtml(act.toast || "已複製！")}">${escapeHtml(act.label)}</button>`,
                                )
                                .join("")}
                            </div>`
                          : ""
                      }
                    </div>
                  </li>
                `;
              })
              .join("")}
          </ul>
        </div>
      </details>
    `;
  }).join("");

  const visibleCustom = customPrepItems.filter((item) => {
    if (prepFilterMode === "todo" && item.done) return false;
    if (customOwnerFilter !== "all" && item.owner !== customOwnerFilter) {
      return false;
    }
    return true;
  });

  // Preserve custom input draft if user was typing while partner synced an item!
  const prevDraft = document.getElementById("custom-prep-input")?.value || "";
  const wasFocused =
    document.activeElement?.id === "custom-prep-input";

  panel.innerHTML = `
    <div class="day-header">
      <div class="day-kicker">
        <span>${escapeHtml(countdown.label)}</span>
        <span>${stats.done} / ${stats.total} 完成（${stats.pct}%）</span>
      </div>
      <h2 class="day-title">${escapeHtml(TRIP_META.prepPageTitle)}</h2>
      <div class="day-meta-row">
        ${TRIP_META.prepMetaBadges.map((b) => `<span>${escapeHtml(b)}</span>`).join("")}
      </div>
      <div class="progress-wrap">
        <div class="progress-track">
          <div class="progress-fill" style="width: ${stats.pct}%"></div>
        </div>
      </div>
      ${countdown.alert ? `<div class="prep-alert">${escapeHtml(countdown.alert)}</div>` : ""}
    </div>

    <article class="weather-card">
      <h2>${escapeHtml(WEATHER_DATA.title)}</h2>
      <div class="weather-grid">
        ${WEATHER_DATA.stats
          .map(
            (s) => `
          <div class="weather-stat">
            <div class="weather-stat-label">${escapeHtml(s.label)}</div>
            <div class="weather-stat-val">${escapeHtml(s.value)}</div>
          </div>
        `,
          )
          .join("")}
      </div>
      <ul class="weather-tips">
        ${WEATHER_DATA.tips
          .map(
            (t) =>
              `<li><strong>${escapeHtml(t.strong)}</strong>：${escapeHtml(t.text)}</li>`,
          )
          .join("")}
      </ul>
      ${
        WEATHER_DATA.forecastUrl
          ? `<div class="chk-actions" style="margin-top: 10px">
              <a class="mini-btn" href="${WEATHER_DATA.forecastUrl}" target="_blank" rel="noopener noreferrer">
                ${escapeHtml(WEATHER_DATA.forecastLabel)}
              </a>
            </div>`
          : ""
      }
    </article>

    <div class="prep-toolbar">
      <div class="filter-chips" role="group" aria-label="篩選檢核項目">
        <button type="button" class="filter-chip" data-prep-filter="all" aria-pressed="${prepFilterMode === "all"}">
          全部（${stats.total}）
        </button>
        <button type="button" class="filter-chip" data-prep-filter="todo" aria-pressed="${prepFilterMode === "todo"}">
          未完成（${stats.total - stats.done}）
        </button>
        <button type="button" class="filter-chip" data-prep-filter="priority" aria-pressed="${prepFilterMode === "priority"}">
          ★ 必辦／嚴查
        </button>
      </div>
    </div>

    <section class="accordion" aria-label="行前準備分類清單">
      ${
        groupsHtml ||
        `<div class="empty-state">🎉 這個篩選條件下的項目都已經完成！</div>`
      }
    </section>

    <article class="card" style="margin-top: 12px">
      <h2>📝 雙人自訂補充清單</h2>
      <p class="stop-desc" style="margin-bottom: 10px">
        點右側負責人標籤可快速切換「共用 / 我 / 旅伴」避免重複攜帶。${currentRoomId ? "已即時同步至雲端共編房間。" : "開啟右上角共編即可與旅伴即時同步。"}
      </p>

      <div class="filter-chips" role="group" aria-label="依負責人篩選自訂清單" style="margin-bottom: 10px">
        <button type="button" class="filter-chip" data-owner-filter="all" aria-pressed="${customOwnerFilter === "all"}">
          全部（${customPrepItems.length}）
        </button>
        ${TRIP_META.owners
          .map((o) => {
            const count = customPrepItems.filter((i) => i.owner === o.id).length;
            return `
              <button type="button" class="filter-chip" data-owner-filter="${o.id}" aria-pressed="${customOwnerFilter === o.id}">
                ${escapeHtml(o.label)}（${count}）
              </button>
            `;
          })
          .join("")}
      </div>

      ${
        visibleCustom.length > 0
          ? `<ul class="checklist" style="margin-bottom: 12px">
              ${visibleCustom
                .map((item) => {
                  const ownerMeta = OWNER_MAP[item.owner] || OWNER_MAP.both;
                  return `
                    <li class="${item.done ? "checked" : ""}">
                      <input
                        type="checkbox"
                        id="custom-${item.id}"
                        data-custom-done="${item.id}"
                        ${item.done ? "checked" : ""}
                      />
                      <div class="chk-body">
                        <label class="chk-title" for="custom-${item.id}">${escapeHtml(item.title)}</label>
                      </div>
                      <div class="custom-item-controls">
                        <button
                          type="button"
                          class="owner-pill ${ownerMeta.className}"
                          data-cycle-owner="${item.id}"
                          title="點擊切換負責人"
                          aria-label="負責人：${escapeHtml(ownerMeta.label)}，點擊切換"
                        >
                          ${escapeHtml(ownerMeta.label)}
                        </button>
                        <button
                          type="button"
                          class="custom-del-btn"
                          data-del-custom="${item.id}"
                          aria-label="刪除自訂項目"
                        >
                          ✕
                        </button>
                      </div>
                    </li>
                  `;
                })
                .join("")}
            </ul>`
          : `<p class="stop-desc" style="margin-bottom: 10px">${customPrepItems.length === 0 ? "目前還沒有自訂項目，在下方新增一筆試試！" : "此負責人篩選下沒有符合的項目。"}</p>`
      }

      <div class="owner-selector" role="group" aria-label="選擇新增項目的負責人">
        <span class="owner-selector-label">誰帶：</span>
        ${TRIP_META.owners
          .map(
            (o) => `
          <button
            type="button"
            class="owner-choice ${o.className}"
            data-new-owner="${o.id}"
            aria-pressed="${newCustomOwner === o.id}"
          >
            ${escapeHtml(o.label)}
          </button>
        `,
          )
          .join("")}
      </div>

      <form id="custom-prep-form" class="custom-add-form">
        <input
          type="text"
          id="custom-prep-input"
          class="search-input"
          placeholder="新增自訂項目（例：隱形眼鏡、暖暖包 10 片）"
          aria-label="新增自訂行前項目"
          maxlength="100"
          value="${escapeHtml(prevDraft)}"
        />
        <button type="submit" class="btn btn-primary">＋ 新增</button>
      </form>
    </article>

    <div class="reset-row">
      <button type="button" class="reset-btn" id="reset-prep-btn">
        清除行前清單打勾進度
      </button>
    </div>
  `;

  if (wasFocused) {
    const nextInput = document.getElementById("custom-prep-input");
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(prevDraft.length, prevDraft.length);
    }
  }
}

function renderOverview() {
  const panel = document.getElementById("panel-overview");
  if (!panel) return;
  const prepStats = getPrepStats();
  const hotelPlace = PLACES[OVERVIEW_DATA.hotelPlaceId];

  panel.innerHTML = `
    <div class="info-grid">
      <article class="card">
        <h2>✅ 出發前準備進度（雙人共編同步）</h2>
        <p class="stop-desc">
          含電子入境卡（72hr 黃金期）、2026 行動電源新規、12 月釜山防風穿搭、220V 轉接頭、門票 Pass 與雙人分工自訂清單。
        </p>
        <div class="progress-wrap">
          <div class="progress-label">
            <span>行前檢核完成度</span>
            <span>${prepStats.done} / ${prepStats.total}（${prepStats.pct}%）</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width: ${prepStats.pct}%"></div>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-primary prep-overview-link"
          data-jump-tab="prep"
        >
          開啟完整行前檢核清單 ➔
        </button>
      </article>

      <article class="card">
        <h2>✈️ 航班與住宿核心資訊</h2>
        <div class="kv-list">
          ${OVERVIEW_DATA.coreInfo
            .map(
              (row) => `
            <div class="kv-item">
              <div class="kv-label">${escapeHtml(row.label)}</div>
              <div class="kv-value">${escapeHtml(row.value)}</div>
            </div>
          `,
            )
            .join("")}
          ${
            hotelPlace
              ? `<div class="kv-item">
                  <div class="kv-label">四晚連住飯店</div>
                  <div class="kv-value">${escapeHtml(OVERVIEW_DATA.hotelTitle)}</div>
                  <div class="stop-hours">${escapeHtml(OVERVIEW_DATA.hotelNote)}</div>
                  <div class="btn-row" style="margin-top: 10px">
                    <a class="btn btn-primary" href="${hotelPlace.gmaps}" target="_blank" rel="noopener noreferrer">🗺️ Google Maps 導航</a>
                    <button type="button" class="btn" data-nav-place="${hotelPlace.id}">更多 / 地址</button>
                  </div>
                </div>`
              : ""
          }
        </div>
      </article>

      <article class="card">
        <h2>${escapeHtml(OVERVIEW_DATA.passCardTitle)}</h2>
        <div class="kv-list">
          ${OVERVIEW_DATA.passItems
            .map(
              (item) => `
            <div class="kv-item">
              <div class="kv-label">${escapeHtml(item.label)}</div>
              <div class="kv-value">${escapeHtml(item.value)}</div>
            </div>
          `,
            )
            .join("")}
        </div>
      </article>
    </div>

    <section class="accordion" aria-label="機場入出境、交通策略與導航小抄">
      ${
        OVERVIEW_DATA.airportGuide
          ? `<details open>
              <summary>${escapeHtml(OVERVIEW_DATA.airportGuide.title)}</summary>
              <div class="accordion-body">
                <div class="kv-item" style="margin-bottom: 10px">
                  <div class="kv-label">${escapeHtml(OVERVIEW_DATA.airportGuide.taxiCardZh)}</div>
                  <div class="dialog-addr-big" style="margin-top: 4px">${escapeHtml(OVERVIEW_DATA.airportGuide.taxiCardKo)}</div>
                  <div class="chk-actions" style="margin-top: 8px">
                    <button
                      type="button"
                      class="mini-btn primary"
                      data-copy-text="${escapeHtml(OVERVIEW_DATA.airportGuide.taxiCardKo)}"
                      data-copy-toast="已複製韓文上車暗號，可直接傳給司機！"
                    >
                      📋 複製給司機看
                    </button>
                    <a
                      class="mini-btn"
                      href="${OVERVIEW_DATA.airportGuide.sourceUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      📖 原攻略圖文版 ↗
                    </a>
                  </div>
                </div>
                <p style="margin: 8px 0 6px; font-weight: 800; color: var(--text)">🛬 抵達金海機場（Day 1 20:00）</p>
                <ul style="margin: 0 0 12px; padding-left: 18px">
                  ${OVERVIEW_DATA.airportGuide.arrival
                    .map(
                      (item) =>
                        `<li style="margin-bottom: 4px"><strong>${escapeHtml(item.strong)}</strong>：${escapeHtml(item.text)}</li>`,
                    )
                    .join("")}
                </ul>
                <p style="margin: 8px 0 6px; font-weight: 800; color: var(--text)">🛫 離開金海機場（Day 5 18:05 到／20:50 起飛）</p>
                <ul style="margin: 0; padding-left: 18px">
                  ${OVERVIEW_DATA.airportGuide.departure
                    .map(
                      (item) =>
                        `<li style="margin-bottom: 4px"><strong>${escapeHtml(item.strong)}</strong>：${escapeHtml(item.text)}</li>`,
                    )
                    .join("")}
                </ul>
              </div>
            </details>`
          : ""
      }

      <details open>
        <summary>${escapeHtml(OVERVIEW_DATA.transportSummary.title)}</summary>
        <div class="accordion-body">
          <p style="margin-top: 0">${escapeHtml(OVERVIEW_DATA.transportSummary.intro)}</p>
          <table class="budget-table">
            <thead>
              <tr>
                <th>天數</th>
                <th>主要搭乘路段</th>
                <th>預估車資</th>
              </tr>
            </thead>
            <tbody>
              ${OVERVIEW_DATA.transportSummary.rows
                .map(
                  (r) => `
                <tr>
                  <td>${escapeHtml(r.day)}</td>
                  <td>${escapeHtml(r.route)}</td>
                  <td>${escapeHtml(r.cost)}</td>
                </tr>
              `,
                )
                .join("")}
              <tr>
                <td colspan="2">${escapeHtml(OVERVIEW_DATA.transportSummary.totalLabel)}</td>
                <td>${escapeHtml(OVERVIEW_DATA.transportSummary.totalCost)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <details>
        <summary>${escapeHtml(OVERVIEW_DATA.navTipsTitle)}</summary>
        <div class="accordion-body">
          <p style="margin-top: 0">
            點任一景點的「<strong>更多 / 地址</strong>」即可開啟快速導航選單：
          </p>
          <ul style="margin: 0; padding-left: 18px">
            ${OVERVIEW_DATA.navTips
              .map(
                (t) =>
                  `<li><strong>${escapeHtml(t.strong)}</strong>：${escapeHtml(t.text)}</li>`,
              )
              .join("")}
          </ul>
        </div>
      </details>
    </section>

    <div class="reset-row">
      <button type="button" class="reset-btn" id="reset-progress-btn">
        清除所有行程與檢核打勾進度
      </button>
    </div>
  `;
}

function renderDirectoryShell() {
  const panel = document.getElementById("panel-directory");
  if (!panel) return;
  const totalPlaces = Object.keys(PLACES).length;
  panel.innerHTML = `
    <div class="search-box">
      <input
        type="search"
        id="dir-search"
        class="search-input"
        placeholder="搜尋景點、餐廳、韓文或地址（共 ${totalPlaces} 處）..."
        aria-label="搜尋景點或地址"
      />
      <div class="filter-chips" role="group" aria-label="依天數篩選">
        ${TRIP_META.directoryFilters
          .map(
            (f) => `
          <button
            type="button"
            class="filter-chip"
            data-dir-filter="${escapeHtml(f)}"
            aria-pressed="${currentDirFilter === f}"
          >
            ${escapeHtml(f)}
          </button>
        `,
          )
          .join("")}
      </div>
    </div>
    <div id="dir-list" class="dir-list"></div>
  `;
  renderDirectoryList();
}

function renderDirectoryList() {
  const listEl = document.getElementById("dir-list");
  if (!listEl) return;

  document.querySelectorAll("[data-dir-filter]").forEach((btn) => {
    btn.setAttribute(
      "aria-pressed",
      String(btn.dataset.dirFilter === currentDirFilter),
    );
  });

  const dayNumMatch = currentDirFilter.match(/^Day (\d+)$/);
  const list = Object.values(PLACES).filter((p) => {
    const matchDay =
      currentDirFilter === "全部" ||
      p.dayTag === currentDirFilter ||
      (dayNumMatch &&
        p.dayTag.startsWith("Day ") &&
        new RegExp(`\\b${dayNumMatch[1]}\\b`).test(p.dayTag));
    const q = currentDirQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q) ||
      p.hours.toLowerCase().includes(q) ||
      (p.naverQuery || "").toLowerCase().includes(q);
    return matchDay && matchQuery;
  });

  listEl.innerHTML =
    list.length === 0
      ? `<div class="empty-state">找不到符合「${escapeHtml(currentDirQuery)}」的地點</div>`
      : list
          .map(
            (p) => `
          <article class="dir-card">
            <div class="dir-head">
              <span class="dir-day">${escapeHtml(p.dayTag)}</span>
            </div>
            <h3 class="dir-name">${escapeHtml(p.name)}</h3>
            <p class="dir-addr">${escapeHtml(p.address)}</p>
            <p class="dir-addr" style="margin-top: 2px">${escapeHtml(p.hours)}</p>
            <div class="dir-actions">
              <a
                class="btn btn-primary"
                href="${p.gmaps}"
                target="_blank"
                rel="noopener noreferrer"
              >
                🗺️ Google Maps
              </a>
              <button
                type="button"
                class="btn"
                data-nav-place="${p.id}"
              >
                更多導航 / 複製
              </button>
              ${
                p.bookingUrl
                  ? `<a
                      class="btn span-2"
                      href="${p.bookingUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ${escapeHtml(p.bookingLabel || "📅 線上訂位 ↗")}
                    </a>`
                  : ""
              }
            </div>
          </article>
        `,
          )
          .join("");
}

function renderShop() {
  const panel = document.getElementById("panel-shop");
  if (!panel || SHOPPING_GUIDE.length === 0) return;

  const savedCount = SHOPPING_GUIDE.filter((s) => doneMap[s.id]).length;
  const categories = [...(TRIP_META.shopCategories || ["全部"]), "❤️ 想逛清單"];
  const dayFilters = TRIP_META.shopDayFilters || ["全區"];

  const filtered = SHOPPING_GUIDE.filter((s) => {
    const matchCat =
      shopCategoryFilter === "全部" ||
      (shopCategoryFilter === "❤️ 想逛清單"
        ? Boolean(doneMap[s.id])
        : s.category === shopCategoryFilter);
    const matchDay =
      shopDayFilter === "全區" || s.dayGroup === shopDayFilter;
    return matchCat && matchDay;
  });

  panel.innerHTML = `
    <div class="day-header">
      <div class="day-kicker">
        <span>✨ 順路逛街、在地美食、咖啡與換錢口袋名單</span>
        <span>❤️ 想去 ${savedCount} / ${SHOPPING_GUIDE.length} 處</span>
      </div>
      <h2 class="day-title">不塞進正式行程，有空順路挑著去</h2>
      <div class="day-meta-row">
        <span>🛍️ 含 EMIS／選品店</span>
        <span>🍜 金導遊精選美食＆咖啡</span>
        <span>🔄 勾「想去」雙人同步</span>
      </div>
      ${
        TRIP_META.externalMapUrl
          ? `<div class="chk-actions" style="margin-top: 10px">
              <a
                class="mini-btn primary"
                href="${TRIP_META.externalMapUrl}"
                target="_blank"
                rel="noopener noreferrer"
              >
                ${escapeHtml(TRIP_META.externalMapLabel)}
              </a>
            </div>`
          : ""
      }
    </div>

    <div class="search-box">
      <div class="filter-chips" role="group" aria-label="依風格篩選店家">
        ${categories
          .map(
            (cat) => `
          <button
            type="button"
            class="filter-chip"
            data-shop-cat="${escapeHtml(cat)}"
            aria-pressed="${shopCategoryFilter === cat}"
          >
            ${escapeHtml(cat)}${cat === "❤️ 想逛清單" ? `（${savedCount}）` : ""}
          </button>
        `,
          )
          .join("")}
      </div>
      <div class="filter-chips" role="group" aria-label="依順路區域篩選">
        ${dayFilters
          .map(
            (df) => `
          <button
            type="button"
            class="filter-chip"
            data-shop-day="${escapeHtml(df)}"
            aria-pressed="${shopDayFilter === df}"
          >
            ${escapeHtml(df)}
          </button>
        `,
          )
          .join("")}
      </div>
    </div>

    <div class="timeline">
      ${
        filtered.length === 0
          ? `<div class="empty-state">這個條件下沒有符合的店家，試著切換上方分類或區域！</div>`
          : filtered
              .map((shop) => {
                const isSaved = Boolean(doneMap[shop.id]);
                return `
                  <article class="stop-card shop-card ${isSaved ? "is-saved" : ""}">
                    <div class="stop-top">
                      <div class="stop-left">
                        <span class="time-pill">${escapeHtml(shop.dayGroup)}</span>
                        <span class="dir-day">${escapeHtml(shop.category)}</span>
                      </div>
                      <label class="check-wrap">
                        <input
                          type="checkbox"
                          data-done-id="${shop.id}"
                          ${isSaved ? "checked" : ""}
                        />
                        <span>${isSaved ? "❤️ 想逛" : "想逛"}</span>
                      </label>
                    </div>
                    <h3 class="stop-title">${escapeHtml(shop.name)}</h3>
                    ${
                      shop.highlight
                        ? `<div class="badges"><span class="${badgeClass(shop.badgeType)}">${escapeHtml(shop.highlight)}</span></div>`
                        : ""
                    }
                    <p class="stop-desc">${escapeHtml(shop.desc)}</p>
                    <p class="stop-hours">📍 ${escapeHtml(shop.address)}｜${escapeHtml(shop.hours)}</p>
                    <div class="place-actions">
                      <div class="btn-row">
                        <a
                          class="btn btn-primary"
                          href="${shop.gmaps}"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          🗺️ Google Maps 導航
                        </a>
                        <button
                          type="button"
                          class="btn"
                          data-nav-place="${shop.id}"
                        >
                          更多 / 地址
                        </button>
                      </div>
                      ${
                        shop.bookingUrl
                          ? `<a
                              class="btn"
                              href="${shop.bookingUrl}"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              ${escapeHtml(shop.bookingLabel || "📅 線上訂位 ↗")}
                            </a>`
                          : ""
                      }
                    </div>
                  </article>
                `;
              })
              .join("")
      }
    </div>
  `;
}

function renderDynamicPanels() {
  renderOverview();
  renderPrep();
  DAYS.forEach(renderDay);
  renderShop();
  renderSyncPill();
  if (syncDialog?.open) renderSyncDialogContent();
}

// Tabs switching
function switchTab(tabId, { scrollTop = true } = {}) {
  const tabs = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".view-panel");

  tabs.forEach((btn) => {
    const active = btn.dataset.tab === tabId;
    btn.setAttribute("aria-selected", String(active));
    if (active) {
      btn.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  });

  panels.forEach((p) => {
    p.hidden = p.id !== `panel-${tabId}`;
  });

  try {
    localStorage.setItem(STORAGE_TAB_KEY, tabId);
  } catch {
    // ignore
  }

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

// Native modal dialog setup helper (with mandatory Safari light-dismiss fallback)
function wireDialogLightDismiss(dialogEl) {
  dialogEl.addEventListener("close", () => {
    dialogEl.returnValue = "";
  });

  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    dialogEl.addEventListener("pointerdown", (e) => {
      pressedOutside = isOutside(e, dialogEl);
    });
    dialogEl.addEventListener("pointerup", (e) => {
      if (pressedOutside && isOutside(e, dialogEl)) {
        dialogEl.close();
      }
    });
  }
}

// Navigation Dialog
const navDialog = document.getElementById("nav-dialog");
const navTitle = document.getElementById("nav-dialog-title");
const navAddr = document.getElementById("nav-dialog-addr");
const navNote = document.getElementById("nav-dialog-note");
const navGmaps = document.getElementById("nav-gmaps");
const navNaver = document.getElementById("nav-naver");
const navKakao = document.getElementById("nav-kakao");
const navUber = document.getElementById("nav-uber");
const navCopy = document.getElementById("nav-copy");

wireDialogLightDismiss(navDialog);

function openNavDialog(placeId) {
  const p = PLACES[placeId] || SHOP_MAP[placeId];
  if (!p) return;
  activePlace = p;
  navTitle.textContent = p.name;
  navAddr.textContent = p.address;
  navNote.textContent = p.hours;
  navGmaps.href = p.gmaps;

  const query = p.naverQuery || p.address;
  navNaver.hidden = !TRIP_META.mapProviders.naver;
  navKakao.hidden = !TRIP_META.mapProviders.kakao;
  navUber.hidden = !TRIP_META.mapProviders.uber;
  navNaver.href = `https://map.naver.com/p/search/${encodeURIComponent(query)}`;
  navKakao.href = `https://map.kakao.com/link/search/${encodeURIComponent(query)}`;
  navUber.href = `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[formatted_address]=${encodeURIComponent(p.address)}`;
  navDialog.showModal();
}

navCopy.addEventListener("click", () => {
  if (activePlace) copyText(activePlace.address);
});

// Sync / Room Dialog
const syncDialog = document.getElementById("sync-dialog");
const syncDialogBody = document.getElementById("sync-dialog-body");
wireDialogLightDismiss(syncDialog);

function renderSyncDialogContent() {
  if (!store.isConfigured()) {
    syncDialogBody.innerHTML = `
      <div class="dialog-info">
        <div class="kv-label">尚未綁定雲端資料庫</div>
        <p class="dialog-note" style="margin-top: 6px">
          請在 <code>js/firebase-config.js</code> 填入 Firebase Web 設定即可啟用雙人即時同步。目前所有進度皆安全儲存在本機。
        </p>
      </div>
    `;
    return;
  }

  if (currentRoomId) {
    const shareUrl = store.getShareUrl();
    syncDialogBody.innerHTML = `
      <div class="dialog-info">
        <div class="kv-label">目前狀態：${escapeHtml(currentSyncStatus.label)}</div>
        <p class="dialog-note" style="margin-top: 4px">${escapeHtml(currentSyncStatus.detail)}</p>
        <div class="kv-label" style="margin-top: 10px">專屬共編連結（請私下傳 LINE 給旅伴，勿公開張貼）</div>
        <p class="dialog-addr-big room-code">${escapeHtml(shareUrl)}</p>
      </div>
      <div class="sync-stack">
        <button type="button" class="btn btn-primary" id="btn-copy-room-url">
          📋 複製共編邀請連結（傳給旅伴）
        </button>
        <button type="button" class="btn btn-danger" id="btn-leave-room">
          🚪 退出共編（切回本機模式）
        </button>
      </div>
    `;
  } else {
    syncDialogBody.innerHTML = `
      <div class="dialog-info">
        <div class="kv-label">目前狀態：📱 本機模式</div>
        <p class="dialog-note" style="margin-top: 6px">
          建立專屬 128-bit 秘密共編房間後，會自動把你目前的打勾與自訂項目搬到雲端，並產生一條專屬連結；旅伴點開連結即可與你即時同步「行前檢核＋自訂清單＋每日行程」。
        </p>
      </div>
      <div class="sync-stack">
        <button type="button" class="btn btn-primary" id="btn-create-room">
          ✨ 建立新的雙人共編房間
        </button>
        <form id="join-room-form" class="custom-add-form" style="margin-top: 4px">
          <input
            type="text"
            id="join-room-input"
            class="search-input"
            placeholder="或貼上旅伴的共編連結／房間碼"
            aria-label="貼上共編連結或房間碼"
          />
          <button type="submit" class="btn">加入</button>
        </form>
      </div>
    `;
  }
}

// Create Sync Store
const store = createSyncStore({
  storagePrefix: TRIP_META.storagePrefix,
  onUpdate: (state) => {
    doneMap = state.doneMap;
    customPrepItems = state.customItems;
    currentRoomId = state.roomId;
    currentSyncStatus = state.status;
    renderDynamicPanels();
  },
  onStatusChange: (status) => {
    currentSyncStatus = status;
    renderSyncPill();
    if (syncDialog.open) renderSyncDialogContent();
  },
});

// Track open <details> groups in prep checklist
document.addEventListener(
  "toggle",
  (e) => {
    const details = e.target;
    if (!(details instanceof HTMLDetailsElement)) return;
    const gid = details.dataset.prepGroup;
    if (!gid) return;
    if (details.open) {
      prepOpenGroups.add(gid);
    } else {
      prepOpenGroups.delete(gid);
    }
  },
  { capture: true },
);

// Global Click Delegation
document.addEventListener("click", async (e) => {
  if (e.target.closest("#sync-pill")) {
    renderSyncDialogContent();
    syncDialog.showModal();
    return;
  }

  if (e.target.closest("#btn-create-room")) {
    const btn = e.target.closest("#btn-create-room");
    btn.disabled = true;
    btn.textContent = "建立房間中...";
    try {
      await store.createNewRoom();
      renderSyncDialogContent();
      showToast("已建立雙人共編房間！點上方按鈕複製連結給旅伴");
    } catch {
      btn.disabled = false;
      btn.textContent = "✨ 建立新的雙人共編房間";
      showToast("建立房間失敗，請檢查網路連線");
    }
    return;
  }

  if (e.target.closest("#btn-copy-room-url")) {
    const url = store.getShareUrl();
    if (url) copyText(url, "已複製共編連結，直接貼到 LINE 給旅伴！");
    return;
  }

  if (e.target.closest("#btn-leave-room")) {
    if (confirm("確定退出雲端共編並切回純本機模式嗎？（雲端資料不會被刪除）")) {
      store.disconnectRoom();
      renderSyncDialogContent();
      showToast("已切回本機模式");
    }
    return;
  }

  const tabBtn = e.target.closest("[data-tab]");
  if (tabBtn) {
    switchTab(tabBtn.dataset.tab);
    return;
  }

  const jumpBtn = e.target.closest("[data-jump-tab]");
  if (jumpBtn) {
    switchTab(jumpBtn.dataset.jumpTab);
    return;
  }

  const navBtn = e.target.closest("[data-nav-place]");
  if (navBtn) {
    openNavDialog(navBtn.dataset.navPlace);
    return;
  }

  const copyBtn = e.target.closest("[data-copy-text]");
  if (copyBtn) {
    copyText(copyBtn.dataset.copyText, copyBtn.dataset.copyToast);
    return;
  }

  const prepFilterBtn = e.target.closest("[data-prep-filter]");
  if (prepFilterBtn) {
    prepFilterMode = prepFilterBtn.dataset.prepFilter;
    renderPrep();
    return;
  }

  const ownerFilterBtn = e.target.closest("[data-owner-filter]");
  if (ownerFilterBtn) {
    customOwnerFilter = ownerFilterBtn.dataset.ownerFilter;
    renderPrep();
    return;
  }

  const newOwnerBtn = e.target.closest("[data-new-owner]");
  if (newOwnerBtn) {
    newCustomOwner = newOwnerBtn.dataset.newOwner;
    document.querySelectorAll("[data-new-owner]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.newOwner === newCustomOwner));
    });
    return;
  }

  const cycleOwnerBtn = e.target.closest("[data-cycle-owner]");
  if (cycleOwnerBtn) {
    const cid = cycleOwnerBtn.dataset.cycleOwner;
    const item = customPrepItems.find((i) => i.id === cid);
    if (!item) return;
    const nextOwner =
      OWNER_CYCLE[(OWNER_CYCLE.indexOf(item.owner) + 1) % OWNER_CYCLE.length];
    await store.updateCustomItem(cid, { owner: nextOwner });
    showToast(`已切換為「${OWNER_MAP[nextOwner].label}」`);
    return;
  }

  const delCustomBtn = e.target.closest("[data-del-custom]");
  if (delCustomBtn) {
    await store.deleteCustomItem(delCustomBtn.dataset.delCustom);
    showToast("已刪除自訂項目");
    return;
  }

  const filterBtn = e.target.closest("[data-dir-filter]");
  if (filterBtn) {
    currentDirFilter = filterBtn.dataset.dirFilter;
    renderDirectoryList();
    return;
  }

  const shopCatBtn = e.target.closest("[data-shop-cat]");
  if (shopCatBtn) {
    shopCategoryFilter = shopCatBtn.dataset.shopCat;
    renderShop();
    return;
  }

  const shopDayBtn = e.target.closest("[data-shop-day]");
  if (shopDayBtn) {
    shopDayFilter = shopDayBtn.dataset.shopDay;
    renderShop();
    return;
  }

  if (e.target.closest("#reset-prep-btn")) {
    if (confirm("確定要清除行前清單的打勾進度嗎？（不影響每日行程進度）")) {
      const prepIds = PREP_GROUPS.flatMap((g) => g.items.map((i) => i.id));
      await store.resetChecks(prepIds, { includeCustomDone: true });
      showToast("已清除行前打勾進度");
    }
    return;
  }

  if (e.target.closest("#reset-progress-btn")) {
    if (confirm("確定要清除所有行程與檢核表的打勾進度嗎？")) {
      const allIds = [
        ...PREP_GROUPS.flatMap((g) => g.items.map((i) => i.id)),
        ...DAYS.flatMap((d) => d.stops.map((s) => s.id)),
      ];
      await store.resetChecks(allIds, { includeCustomDone: true });
      showToast("已重設全部進度");
    }
  }
});

// Form Submissions
document.addEventListener("submit", async (e) => {
  if (e.target.id === "custom-prep-form") {
    e.preventDefault();
    const input = document.getElementById("custom-prep-input");
    const val = input?.value.trim();
    if (!val) return;
    input.value = "";
    await store.addCustomItem(val, newCustomOwner);
    showToast(`已新增（${OWNER_MAP[newCustomOwner].label}）`);
    return;
  }

  if (e.target.id === "join-room-form") {
    e.preventDefault();
    const input = document.getElementById("join-room-input");
    const roomId = extractRoomId(input?.value || "");
    if (!roomId) {
      showToast("找不到有效的共編房間碼，請貼上完整連結");
      return;
    }
    try {
      await store.joinRoom(roomId);
      renderSyncDialogContent();
      showToast("已加入雙人共編房間！");
    } catch {
      showToast("加入房間失敗，請確認網路連線");
    }
  }
});

// Checkbox Changes
document.addEventListener("change", async (e) => {
  const customChk = e.target.closest("input[data-custom-done]");
  if (customChk) {
    await store.updateCustomItem(customChk.dataset.customDone, {
      done: customChk.checked,
    });
    return;
  }

  const chk = e.target.closest("input[data-done-id]");
  if (!chk) return;
  await store.setCheck(chk.dataset.doneId, chk.checked);
});

// Search Input (IME-safe)
document.addEventListener("input", (e) => {
  if (e.target.id === "dir-search") {
    currentDirQuery = e.target.value;
    renderDirectoryList();
  }
});

function getInitialTab() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const todayISO = `${yyyy}-${mm}-${dd}`;
  const matchedDay = DAYS.find((d) => d.dateISO === todayISO);
  if (matchedDay) return matchedDay.id;

  try {
    const saved = localStorage.getItem(STORAGE_TAB_KEY);
    if (saved && document.getElementById(`panel-${saved}`)) return saved;
  } catch {
    // ignore
  }
  return DAYS[0]?.id || "overview";
}

// Bootstrap
buildAppShell();
renderDirectoryShell();
const initial = store.getState();
doneMap = initial.doneMap;
customPrepItems = initial.customItems;
currentRoomId = initial.roomId;
currentSyncStatus = initial.status;
renderDynamicPanels();
switchTab(getInitialTab(), { scrollTop: false });
store.init();

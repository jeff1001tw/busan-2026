import * as BASE_TRIP from "../data/trip.js?v=20261204a";
import { createSyncStore, extractRoomId } from "./sync.js?v=20261204a";
import { getUiStrings, mergeTripLocale } from "./i18n.js?v=20261204a";

const ASSET_VERSION = "20261204a";
const STORAGE_PREFIX = BASE_TRIP.TRIP_META.storagePrefix;
const STORAGE_TAB_KEY = `${STORAGE_PREFIX}_tab_v1`;
const STORAGE_LANG_KEY = `${STORAGE_PREFIX}_lang_v1`;

// Trip-driven language registry (configure in data/trip.js -> TRIP_META.i18n)
const I18N_CONFIG = BASE_TRIP.TRIP_META.i18n || {
  defaultLang: "zh",
  languages: [{ id: "zh", htmlLang: "zh-Hant", label: "中文" }],
};
const DEFAULT_LANG = I18N_CONFIG.defaultLang || I18N_CONFIG.languages[0]?.id || "zh";
const LANG_LIST = I18N_CONFIG.languages || [{ id: DEFAULT_LANG, htmlLang: DEFAULT_LANG, label: DEFAULT_LANG }];
const LANG_MAP = Object.fromEntries(LANG_LIST.map((l) => [l.id, l]));

const DATA_CACHE = { [DEFAULT_LANG]: BASE_TRIP };

let currentLang = DEFAULT_LANG;
let langSwitchToken = 0;

let TRIP_META = BASE_TRIP.TRIP_META;
let OVERVIEW_DATA = BASE_TRIP.OVERVIEW_DATA;
let WEATHER_DATA = BASE_TRIP.WEATHER_DATA;
let PLACES = BASE_TRIP.PLACES;
let DAYS = BASE_TRIP.DAYS;
let PREP_GROUPS = BASE_TRIP.PREP_GROUPS;
let SHOPPING_GUIDE = BASE_TRIP.SHOPPING_GUIDE;
let OWNER_MAP = {};
let OWNER_CYCLE = [];
let SHOP_MAP = {};

function applyTripData(mod) {
  TRIP_META = mod.TRIP_META;
  OVERVIEW_DATA = mod.OVERVIEW_DATA;
  WEATHER_DATA = mod.WEATHER_DATA;
  PLACES = mod.PLACES;
  DAYS = mod.DAYS;
  PREP_GROUPS = mod.PREP_GROUPS;
  SHOPPING_GUIDE = mod.SHOPPING_GUIDE;
  OWNER_MAP = Object.fromEntries(TRIP_META.owners.map((o) => [o.id, o]));
  OWNER_CYCLE = TRIP_META.owners.map((o) => o.id);
  SHOP_MAP = Object.fromEntries(SHOPPING_GUIDE.map((s) => [s.id, s]));
}
applyTripData(BASE_TRIP);

function t() {
  return getUiStrings(currentLang, DEFAULT_LANG);
}

async function loadTripData(lang) {
  if (DATA_CACHE[lang]) return DATA_CACHE[lang];
  const cfg = LANG_MAP[lang];
  if (!cfg?.file) return BASE_TRIP;
  const sep = cfg.file.includes("?") ? "&" : "?";
  const overlayMod = await import(`${cfg.file}${sep}v=${ASSET_VERSION}`);
  const merged = mergeTripLocale(BASE_TRIP, overlayMod.default || overlayMod);
  DATA_CACHE[lang] = merged;
  return merged;
}

let doneMap = {};
let customPrepItems = [];
let currentRoomId = null;
let currentSyncStatus = {
  state: "local",
  label: getUiStrings(DEFAULT_LANG, DEFAULT_LANG).syncStatus.local.label,
  detail: getUiStrings(DEFAULT_LANG, DEFAULT_LANG).syncStatus.local.detail,
};

let activeTab = null;
let prepFilterMode = "all"; // all | todo | priority
let customOwnerFilter = "all"; // all | both | me | partner
let newCustomOwner = "both";
const prepOpenGroups = new Set(
  PREP_GROUPS.filter((g) => g.defaultOpen).map((g) => g.id),
);
let shopCategoryFilter = "0"; // "0".."N" index into TRIP_META.shopCategories | "saved"
let shopDayFilterIdx = 0;
let dirFilterIdx = 0;
let currentDirQuery = "";
let activePlaceId = null;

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

function getLocalizedSyncStatus() {
  const dict = t().syncStatus;
  return dict[currentSyncStatus.state] || dict.local;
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

async function copyText(text, successMsg) {
  const msg = successMsg || t().toastCopiedAddr;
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
    showToast(msg);
  } catch {
    showToast(t().toastCopyFallback);
  }
}

function renderLangSwitcher() {
  const langSwitchEl = document.getElementById("lang-switch");
  if (!langSwitchEl) return;
  if (LANG_LIST.length <= 1) {
    langSwitchEl.hidden = true;
    return;
  }
  langSwitchEl.hidden = false;
  langSwitchEl.setAttribute("aria-label", t().langSwitchAria);
  langSwitchEl.innerHTML = LANG_LIST.map(
    (l) => `
      <button
        type="button"
        class="lang-btn"
        data-lang="${escapeHtml(l.id)}"
        aria-pressed="${String(l.id === currentLang)}"
      >
        ${escapeHtml(l.label)}
      </button>
    `,
  ).join("");
}

function applyStaticChrome() {
  const ui = t();
  const langMeta = LANG_MAP[currentLang] || LANG_LIST[0];
  document.documentElement.lang = langMeta.htmlLang || langMeta.id;
  document.title = TRIP_META.pageTitle;

  renderLangSwitcher();

  const syncPill = document.getElementById("sync-pill");
  if (syncPill) syncPill.setAttribute("aria-label", ui.syncPillAria);

  const navBar = document.getElementById("nav-bar");
  if (navBar) navBar.setAttribute("aria-label", ui.navAria);

  const navAddrLabel = document.getElementById("nav-dialog-addr-label");
  if (navAddrLabel) navAddrLabel.textContent = ui.navDialogAddrLabel;
  const navClose = document.getElementById("nav-dialog-close");
  if (navClose) navClose.setAttribute("aria-label", ui.navDialogCloseAria);
  const navGmapsEl = document.getElementById("nav-gmaps");
  if (navGmapsEl) navGmapsEl.textContent = ui.navDialogGmaps;
  const navCopyEl = document.getElementById("nav-copy");
  if (navCopyEl) navCopyEl.textContent = ui.navDialogCopy;
  const navUberEl = document.getElementById("nav-uber");
  if (navUberEl) navUberEl.textContent = ui.navDialogUber;

  const syncDialogTitle = document.getElementById("sync-dialog-title");
  if (syncDialogTitle) syncDialogTitle.textContent = ui.syncDialogTitle;
  const syncClose = document.getElementById("sync-dialog-close");
  if (syncClose) syncClose.setAttribute("aria-label", ui.syncDialogCloseAria);
}

// Build static shell dynamically from TRIP_META & DAYS (100% reusable across trips)
function buildAppShell() {
  const ui = t();
  applyStaticChrome();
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
    { id: "overview", label: ui.tabOverview, sub: ui.tabOverviewSub },
    { id: "prep", label: TRIP_META.prepTabLabel, sub: TRIP_META.prepTabSub },
    ...DAYS.map((d) => ({ id: d.id, label: d.tabLabel, sub: d.tabSub })),
    ...(SHOPPING_GUIDE.length
      ? [
          {
            id: "shop",
            label: TRIP_META.shopTabLabel || "Shop",
            sub: TRIP_META.shopTabSub || "",
          },
        ]
      : []),
    { id: "directory", label: ui.tabDirectory, sub: ui.tabDirectorySub },
  ];

  tabsEl.innerHTML = tabDefs
    .map(
      (tab) => `
      <button
        type="button"
        class="tab-btn"
        role="tab"
        id="tab-${tab.id}"
        aria-controls="panel-${tab.id}"
        aria-selected="false"
        data-tab="${tab.id}"
      >
        <span>${escapeHtml(tab.label)}</span>
        <span class="tab-sub">${escapeHtml(tab.sub)}</span>
      </button>
    `,
    )
    .join("");

  mainEl.innerHTML = tabDefs
    .map(
      (tab) => `
      <section
        id="panel-${tab.id}"
        class="view-panel"
        role="tabpanel"
        aria-labelledby="tab-${tab.id}"
        hidden
      ></section>
    `,
    )
    .join("");
}

function renderSyncPill() {
  const pill = document.getElementById("sync-pill");
  if (!pill) return;
  const status = getLocalizedSyncStatus();
  pill.textContent = status.label;
  pill.classList.toggle("is-synced", currentSyncStatus.state === "synced");
  pill.classList.toggle("is-offline", currentSyncStatus.state === "offline");
}

function renderPlaceButtons(placeIds) {
  if (!placeIds || placeIds.length === 0) return "";
  const ui = t();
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
                  ${escapeHtml(ui.btnGmapsNav)}
                </a>
                <button
                  type="button"
                  class="btn"
                  data-nav-place="${p.id}"
                >
                  ${escapeHtml(ui.btnMoreAddr)}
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
                      ${escapeHtml(p.bookingLabel || ui.btnBookDefault)}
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
  const ui = t();
  const total = day.stops.length;
  const doneCount = day.stops.filter((s) => doneMap[s.id]).length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  panel.innerHTML = `
    <div class="day-header">
      <div class="day-kicker">
        <span>${escapeHtml(day.kicker)}</span>
        <span>${escapeHtml(ui.doneCount(doneCount, total))}</span>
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
                  <span>${escapeHtml(ui.done)}</span>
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
              ${
                stop.mapImage?.src
                  ? `<figure class="stop-map-card">
                      <a
                        class="stop-map-link"
                        href="${escapeHtml(stop.mapImage.src)}"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <img
                          class="stop-map-img"
                          src="${escapeHtml(stop.mapImage.src)}"
                          alt="${escapeHtml(stop.mapImage.alt || stop.title)}"
                          loading="lazy"
                        />
                        ${
                          stop.mapImage.caption
                            ? `<figcaption class="stop-map-caption">${escapeHtml(stop.mapImage.caption)}</figcaption>`
                            : ""
                        }
                      </a>
                    </figure>`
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
  const ui = t();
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
      label: ui.countdownDays(diffDays),
      alert: showUrgent ? TRIP_META.countdownAlertText : "",
    };
  }
  if (todayMidnight <= returnDate) {
    return { label: ui.countdownActive, alert: "" };
  }
  return { label: TRIP_META.title, alert: "" };
}

function renderPrep() {
  const panel = document.getElementById("panel-prep");
  if (!panel) return;
  const ui = t();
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
            <span class="prep-count ${allDone ? "all-done" : ""}">${allDone ? escapeHtml(ui.prepAllDone) : `${groupDone}/${groupTotal}`}</span>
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
                                    : `<button type="button" class="mini-btn" data-copy-text="${escapeHtml(act.value)}" data-copy-toast="${escapeHtml(act.toast || ui.toastCopiedDefault)}">${escapeHtml(act.label)}</button>`,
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
  const wasFocused = document.activeElement?.id === "custom-prep-input";

  panel.innerHTML = `
    <div class="day-header">
      <div class="day-kicker">
        <span>${escapeHtml(countdown.label)}</span>
        <span>${escapeHtml(ui.doneCountPct(stats.done, stats.total, stats.pct))}</span>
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
            (tip) =>
              `<li><strong>${escapeHtml(tip.strong)}</strong>${ui.colon}${escapeHtml(tip.text)}</li>`,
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
      <div class="filter-chips" role="group" aria-label="${escapeHtml(ui.prepFilterAria)}">
        <button type="button" class="filter-chip" data-prep-filter="all" aria-pressed="${prepFilterMode === "all"}">
          ${escapeHtml(ui.prepFilterAll(stats.total))}
        </button>
        <button type="button" class="filter-chip" data-prep-filter="todo" aria-pressed="${prepFilterMode === "todo"}">
          ${escapeHtml(ui.prepFilterTodo(stats.total - stats.done))}
        </button>
        <button type="button" class="filter-chip" data-prep-filter="priority" aria-pressed="${prepFilterMode === "priority"}">
          ${escapeHtml(ui.prepFilterPriority)}
        </button>
      </div>
    </div>

    <section class="accordion" aria-label="${escapeHtml(ui.prepListAria)}">
      ${groupsHtml || `<div class="empty-state">${escapeHtml(ui.prepEmpty)}</div>`}
    </section>

    <article class="card" style="margin-top: 12px">
      <h2>${escapeHtml(ui.customCardTitle)}</h2>
      <p class="stop-desc" style="margin-bottom: 10px">
        ${escapeHtml(currentRoomId ? ui.customCardDescSynced : ui.customCardDescLocal)}
      </p>

      <div class="filter-chips" role="group" aria-label="${escapeHtml(ui.customOwnerFilterAria)}" style="margin-bottom: 10px">
        <button type="button" class="filter-chip" data-owner-filter="all" aria-pressed="${customOwnerFilter === "all"}">
          ${escapeHtml(ui.customOwnerAll(customPrepItems.length))}
        </button>
        ${TRIP_META.owners
          .map((o) => {
            const count = customPrepItems.filter((i) => i.owner === o.id).length;
            return `
              <button type="button" class="filter-chip" data-owner-filter="${o.id}" aria-pressed="${customOwnerFilter === o.id}">
                ${escapeHtml(ui.customOwnerOption(o.label, count))}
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
                          title="${escapeHtml(ui.customCycleTitle)}"
                          aria-label="${escapeHtml(ui.customCycleAria(ownerMeta.label))}"
                        >
                          ${escapeHtml(ownerMeta.label)}
                        </button>
                        <button
                          type="button"
                          class="custom-del-btn"
                          data-del-custom="${item.id}"
                          aria-label="${escapeHtml(ui.customDelAria)}"
                        >
                          ✕
                        </button>
                      </div>
                    </li>
                  `;
                })
                .join("")}
            </ul>`
          : `<p class="stop-desc" style="margin-bottom: 10px">${escapeHtml(customPrepItems.length === 0 ? ui.customEmptyNone : ui.customEmptyFilter)}</p>`
      }

      <div class="owner-selector" role="group" aria-label="${escapeHtml(ui.customWhoBringsAria)}">
        <span class="owner-selector-label">${escapeHtml(ui.customWhoBrings)}</span>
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
          placeholder="${escapeHtml(ui.customPlaceholder)}"
          aria-label="${escapeHtml(ui.customInputAria)}"
          maxlength="100"
          value="${escapeHtml(prevDraft)}"
        />
        <button type="submit" class="btn btn-primary">${escapeHtml(ui.customAddBtn)}</button>
      </form>
    </article>

    <div class="reset-row">
      <button type="button" class="reset-btn" id="reset-prep-btn">
        ${escapeHtml(ui.resetPrepBtn)}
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
  const ui = t();
  const prepStats = getPrepStats();
  const hotelPlace = PLACES[OVERVIEW_DATA.hotelPlaceId];

  panel.innerHTML = `
    <div class="info-grid">
      <article class="card">
        <h2>${escapeHtml(ui.overviewPrepTitle)}</h2>
        <p class="stop-desc">
          ${escapeHtml(OVERVIEW_DATA.prepDesc || ui.overviewPrepDescFallback)}
        </p>
        <div class="progress-wrap">
          <div class="progress-label">
            <span>${escapeHtml(ui.overviewPrepLabel)}</span>
            <span>${escapeHtml(ui.doneCountPct(prepStats.done, prepStats.total, prepStats.pct))}</span>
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
          ${escapeHtml(ui.overviewPrepBtn)}
        </button>
      </article>

      <article class="card">
        <h2>${escapeHtml(ui.overviewFlightTitle)}</h2>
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
                  <div class="kv-label">${escapeHtml(ui.overviewHotelLabel)}</div>
                  <div class="kv-value">${escapeHtml(OVERVIEW_DATA.hotelTitle)}</div>
                  <div class="stop-hours">${escapeHtml(OVERVIEW_DATA.hotelNote)}</div>
                  <div class="btn-row" style="margin-top: 10px">
                    <a class="btn btn-primary" href="${hotelPlace.gmaps}" target="_blank" rel="noopener noreferrer">${escapeHtml(ui.btnGmapsNav)}</a>
                    <button type="button" class="btn" data-nav-place="${hotelPlace.id}">${escapeHtml(ui.btnMoreAddr)}</button>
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

    <section class="accordion" aria-label="${escapeHtml(ui.overviewAccordionAria)}">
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
                      data-copy-toast="${escapeHtml(ui.airportCopyToast)}"
                    >
                      ${escapeHtml(ui.airportCopyBtn)}
                    </button>
                    <a
                      class="mini-btn"
                      href="${OVERVIEW_DATA.airportGuide.sourceUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ${escapeHtml(ui.airportGuideLink)}
                    </a>
                  </div>
                </div>
                <p style="margin: 8px 0 6px; font-weight: 800; color: var(--text)">${escapeHtml(OVERVIEW_DATA.airportGuide.arrivalTitle || ui.airportArrivalFallback)}</p>
                <ul style="margin: 0 0 12px; padding-left: 18px">
                  ${OVERVIEW_DATA.airportGuide.arrival
                    .map(
                      (item) =>
                        `<li style="margin-bottom: 4px"><strong>${escapeHtml(item.strong)}</strong>${ui.colon}${escapeHtml(item.text)}</li>`,
                    )
                    .join("")}
                </ul>
                <p style="margin: 8px 0 6px; font-weight: 800; color: var(--text)">${escapeHtml(OVERVIEW_DATA.airportGuide.departureTitle || ui.airportDepartureFallback)}</p>
                <ul style="margin: 0; padding-left: 18px">
                  ${OVERVIEW_DATA.airportGuide.departure
                    .map(
                      (item) =>
                        `<li style="margin-bottom: 4px"><strong>${escapeHtml(item.strong)}</strong>${ui.colon}${escapeHtml(item.text)}</li>`,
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
                <th>${escapeHtml(ui.tableDay)}</th>
                <th>${escapeHtml(ui.tableRoute)}</th>
                <th>${escapeHtml(ui.tableCost)}</th>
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
            ${ui.navTipsLeadHtml}
          </p>
          <ul style="margin: 0; padding-left: 18px">
            ${OVERVIEW_DATA.navTips
              .map(
                (tip) =>
                  `<li><strong>${escapeHtml(tip.strong)}</strong>${ui.colon}${escapeHtml(tip.text)}</li>`,
              )
              .join("")}
          </ul>
        </div>
      </details>
    </section>

    <div class="reset-row">
      <button type="button" class="reset-btn" id="reset-progress-btn">
        ${escapeHtml(ui.resetAllBtn)}
      </button>
    </div>
  `;
}

function renderDirectoryShell() {
  const panel = document.getElementById("panel-directory");
  if (!panel) return;
  const ui = t();
  const totalPlaces = Object.keys(PLACES).length;
  const filters = TRIP_META.directoryFilters;
  if (dirFilterIdx >= filters.length) dirFilterIdx = 0;

  panel.innerHTML = `
    <div class="search-box">
      <input
        type="search"
        id="dir-search"
        class="search-input"
        placeholder="${escapeHtml(ui.dirSearchPlaceholder(totalPlaces))}"
        aria-label="${escapeHtml(ui.dirSearchAria)}"
        value="${escapeHtml(currentDirQuery)}"
      />
      <div class="filter-chips" role="group" aria-label="${escapeHtml(ui.dirFilterAria)}">
        ${filters
          .map(
            (f, idx) => `
          <button
            type="button"
            class="filter-chip"
            data-dir-filter-idx="${idx}"
            aria-pressed="${dirFilterIdx === idx}"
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
  const ui = t();
  const filters = TRIP_META.directoryFilters;
  const activeFilterLabel = filters[dirFilterIdx] || filters[0];

  document.querySelectorAll("[data-dir-filter-idx]").forEach((btn) => {
    btn.setAttribute(
      "aria-pressed",
      String(Number(btn.dataset.dirFilterIdx) === dirFilterIdx),
    );
  });

  const dayNumMatch = activeFilterLabel.match(/^Day (\d+)$/);
  const list = Object.values(PLACES).filter((p) => {
    const matchDay =
      dirFilterIdx === 0 ||
      p.dayTag === activeFilterLabel ||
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
      ? `<div class="empty-state">${escapeHtml(ui.dirEmpty(currentDirQuery))}</div>`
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
                ${escapeHtml(ui.btnGmapsShort)}
              </a>
              <button
                type="button"
                class="btn"
                data-nav-place="${p.id}"
              >
                ${escapeHtml(ui.btnMoreCopy)}
              </button>
              ${
                p.bookingUrl
                  ? `<a
                      class="btn span-2"
                      href="${p.bookingUrl}"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      ${escapeHtml(p.bookingLabel || ui.btnBookDefault)}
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
  const ui = t();

  const savedCount = SHOPPING_GUIDE.filter((s) => doneMap[s.id]).length;
  const categories = TRIP_META.shopCategories || ["All"];
  const dayFilters = TRIP_META.shopDayFilters || ["All"];
  if (shopDayFilterIdx >= dayFilters.length) shopDayFilterIdx = 0;

  const activeCategoryLabel =
    shopCategoryFilter === "saved"
      ? null
      : categories[Number(shopCategoryFilter)] || categories[0];
  const activeDayLabel = dayFilters[shopDayFilterIdx] || dayFilters[0];

  const filtered = SHOPPING_GUIDE.filter((s) => {
    const matchCat =
      shopCategoryFilter === "0" ||
      (shopCategoryFilter === "saved"
        ? Boolean(doneMap[s.id])
        : s.category === activeCategoryLabel);
    const matchDay = shopDayFilterIdx === 0 || s.dayGroup === activeDayLabel;
    return matchCat && matchDay;
  });

  const shopHeader = TRIP_META.shopHeader || {};
  const shopBadges = shopHeader.badges || [];
  const externalMaps =
    Array.isArray(TRIP_META.externalMaps) && TRIP_META.externalMaps.length
      ? TRIP_META.externalMaps
      : TRIP_META.externalMapUrl
        ? [
            {
              label: TRIP_META.externalMapLabel,
              url: TRIP_META.externalMapUrl,
              primary: true,
            },
          ]
        : [];

  panel.innerHTML = `
    <div class="day-header">
      <div class="day-kicker">
        <span>${escapeHtml(shopHeader.kicker || ui.shopKickerFallback)}</span>
        <span>${escapeHtml(ui.shopSavedCount(savedCount, SHOPPING_GUIDE.length))}</span>
      </div>
      <h2 class="day-title">${escapeHtml(shopHeader.title || ui.shopTitleFallback)}</h2>
      ${
        shopBadges.length
          ? `<div class="day-meta-row">
              ${shopBadges.map((b) => `<span>${escapeHtml(b)}</span>`).join("")}
            </div>`
          : ""
      }
      ${
        externalMaps.length
          ? `<div class="chk-actions" style="margin-top: 10px">
              ${externalMaps
                .map(
                  (m) => `
              <a
                class="mini-btn${m.primary ? " primary" : ""}"
                href="${escapeHtml(m.url)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                ${escapeHtml(m.label)}
              </a>`,
                )
                .join("")}
            </div>`
          : ""
      }
    </div>

    <div class="search-box">
      <div class="filter-chips" role="group" aria-label="${escapeHtml(ui.shopCatAria)}">
        ${categories
          .map(
            (cat, idx) => `
          <button
            type="button"
            class="filter-chip"
            data-shop-cat="${idx}"
            aria-pressed="${shopCategoryFilter === String(idx)}"
          >
            ${escapeHtml(cat)}
          </button>
        `,
          )
          .join("")}
        <button
          type="button"
          class="filter-chip"
          data-shop-cat="saved"
          aria-pressed="${shopCategoryFilter === "saved"}"
        >
          ${escapeHtml(ui.shopSavedTabCount(savedCount))}
        </button>
      </div>
      <div class="filter-chips" role="group" aria-label="${escapeHtml(ui.shopDayAria)}">
        ${dayFilters
          .map(
            (df, idx) => `
          <button
            type="button"
            class="filter-chip"
            data-shop-day-idx="${idx}"
            aria-pressed="${shopDayFilterIdx === idx}"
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
          ? `<div class="empty-state">${escapeHtml(ui.shopEmpty)}</div>`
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
                        <span>${escapeHtml(isSaved ? ui.shopWanted : ui.shopWant)}</span>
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
                          ${escapeHtml(ui.btnGmapsNav)}
                        </a>
                        <button
                          type="button"
                          class="btn"
                          data-nav-place="${shop.id}"
                        >
                          ${escapeHtml(ui.btnMoreAddr)}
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
                              ${escapeHtml(shop.bookingLabel || ui.btnBookDefault)}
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

  activeTab = tabId;
  tabs.forEach((btn) => {
    const active = btn.dataset.tab === tabId;
    btn.setAttribute("aria-selected", String(active));
    if (active) {
      btn.scrollIntoView({
        behavior: scrollTop ? "smooth" : "auto",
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

// Language switching
async function setLanguage(lang, { notify = true } = {}) {
  const langCfg = LANG_MAP[lang];
  if (!langCfg) return;
  const token = ++langSwitchToken;
  let mod = BASE_TRIP;
  try {
    mod = await loadTripData(lang);
  } catch {
    mod = BASE_TRIP;
  }
  if (token !== langSwitchToken) return;

  currentLang = lang;
  try {
    localStorage.setItem(STORAGE_LANG_KEY, lang);
  } catch {
    // ignore
  }

  const prevTab = activeTab || getInitialTab();
  applyTripData(mod);
  buildAppShell();
  renderDirectoryShell();
  renderDynamicPanels();
  switchTab(
    document.getElementById(`panel-${prevTab}`) ? prevTab : getInitialTab(),
    { scrollTop: false },
  );

  if (navDialog?.open && activePlaceId) {
    populateNavDialog(activePlaceId);
  }
  if (notify) {
    showToast(t().toastLangSwitched(langCfg.label));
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

function populateNavDialog(placeId) {
  const p = PLACES[placeId] || SHOP_MAP[placeId];
  if (!p) return false;
  activePlaceId = placeId;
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
  return true;
}

function openNavDialog(placeId) {
  if (!populateNavDialog(placeId)) return;
  navDialog.showModal();
}

navCopy.addEventListener("click", () => {
  const p = activePlaceId && (PLACES[activePlaceId] || SHOP_MAP[activePlaceId]);
  if (p) copyText(p.address);
});

// Sync / Room Dialog
const syncDialog = document.getElementById("sync-dialog");
const syncDialogBody = document.getElementById("sync-dialog-body");
wireDialogLightDismiss(syncDialog);

function renderSyncDialogContent() {
  const ui = t();
  const status = getLocalizedSyncStatus();
  if (!store.isConfigured()) {
    syncDialogBody.innerHTML = `
      <div class="dialog-info">
        <div class="kv-label">${escapeHtml(ui.syncNotConfiguredTitle)}</div>
        <p class="dialog-note" style="margin-top: 6px">
          ${escapeHtml(ui.syncNotConfiguredDesc)}
        </p>
      </div>
    `;
    return;
  }

  if (currentRoomId) {
    const shareUrl = store.getShareUrl();
    syncDialogBody.innerHTML = `
      <div class="dialog-info">
        <div class="kv-label">${escapeHtml(ui.syncCurrentStatus(status.label))}</div>
        <p class="dialog-note" style="margin-top: 4px">${escapeHtml(status.detail)}</p>
        <div class="kv-label" style="margin-top: 10px">${escapeHtml(ui.syncShareLabel)}</div>
        <p class="dialog-addr-big room-code">${escapeHtml(shareUrl)}</p>
      </div>
      <div class="sync-stack">
        <button type="button" class="btn btn-primary" id="btn-copy-room-url">
          ${escapeHtml(ui.syncCopyBtn)}
        </button>
        <button type="button" class="btn btn-danger" id="btn-leave-room">
          ${escapeHtml(ui.syncLeaveBtn)}
        </button>
      </div>
    `;
  } else {
    syncDialogBody.innerHTML = `
      <div class="dialog-info">
        <div class="kv-label">${escapeHtml(ui.syncCurrentStatus(ui.syncStatus.local.label))}</div>
        <p class="dialog-note" style="margin-top: 6px">
          ${escapeHtml(ui.syncLocalIntro)}
        </p>
      </div>
      <div class="sync-stack">
        <button type="button" class="btn btn-primary" id="btn-create-room">
          ${escapeHtml(ui.syncCreateBtn)}
        </button>
        <form id="join-room-form" class="custom-add-form" style="margin-top: 4px">
          <input
            type="text"
            id="join-room-input"
            class="search-input"
            placeholder="${escapeHtml(ui.syncJoinPlaceholder)}"
            aria-label="${escapeHtml(ui.syncJoinAria)}"
          />
          <button type="submit" class="btn">${escapeHtml(ui.syncJoinBtn)}</button>
        </form>
      </div>
    `;
  }
}

// Create Sync Store
const store = createSyncStore({
  storagePrefix: STORAGE_PREFIX,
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
  const langBtn = e.target.closest("[data-lang]");
  if (langBtn) {
    const nextLang = langBtn.dataset.lang;
    if (nextLang && nextLang !== currentLang) {
      await setLanguage(nextLang, { notify: true });
    }
    return;
  }

  if (e.target.closest("#sync-pill")) {
    renderSyncDialogContent();
    syncDialog.showModal();
    return;
  }

  if (e.target.closest("#btn-create-room")) {
    const ui = t();
    const btn = e.target.closest("#btn-create-room");
    btn.disabled = true;
    btn.textContent = ui.syncCreatingBtn;
    try {
      await store.createNewRoom();
      renderSyncDialogContent();
      showToast(ui.toastRoomCreated);
    } catch {
      btn.disabled = false;
      btn.textContent = ui.syncCreateBtn;
      showToast(ui.toastRoomCreateErr);
    }
    return;
  }

  if (e.target.closest("#btn-copy-room-url")) {
    const url = store.getShareUrl();
    if (url) copyText(url, t().toastRoomCopied);
    return;
  }

  if (e.target.closest("#btn-leave-room")) {
    const ui = t();
    if (confirm(ui.confirmLeaveRoom)) {
      store.disconnectRoom();
      renderSyncDialogContent();
      showToast(ui.toastRoomLeft);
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
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.newOwner === newCustomOwner),
      );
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
    showToast(t().toastOwnerSwitched(OWNER_MAP[nextOwner].label));
    return;
  }

  const delCustomBtn = e.target.closest("[data-del-custom]");
  if (delCustomBtn) {
    await store.deleteCustomItem(delCustomBtn.dataset.delCustom);
    showToast(t().toastCustomDeleted);
    return;
  }

  const filterBtn = e.target.closest("[data-dir-filter-idx]");
  if (filterBtn) {
    dirFilterIdx = Number(filterBtn.dataset.dirFilterIdx) || 0;
    renderDirectoryList();
    return;
  }

  const shopCatBtn = e.target.closest("[data-shop-cat]");
  if (shopCatBtn) {
    shopCategoryFilter = shopCatBtn.dataset.shopCat;
    renderShop();
    return;
  }

  const shopDayBtn = e.target.closest("[data-shop-day-idx]");
  if (shopDayBtn) {
    shopDayFilterIdx = Number(shopDayBtn.dataset.shopDayIdx) || 0;
    renderShop();
    return;
  }

  if (e.target.closest("#reset-prep-btn")) {
    const ui = t();
    if (confirm(ui.confirmResetPrep)) {
      const prepIds = PREP_GROUPS.flatMap((g) => g.items.map((i) => i.id));
      await store.resetChecks(prepIds, { includeCustomDone: true });
      showToast(ui.toastPrepReset);
    }
    return;
  }

  if (e.target.closest("#reset-progress-btn")) {
    const ui = t();
    if (confirm(ui.confirmResetAll)) {
      const allIds = [
        ...PREP_GROUPS.flatMap((g) => g.items.map((i) => i.id)),
        ...DAYS.flatMap((d) => d.stops.map((s) => s.id)),
      ];
      await store.resetChecks(allIds, { includeCustomDone: true });
      showToast(ui.toastAllReset);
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
    showToast(t().toastCustomAdded(OWNER_MAP[newCustomOwner].label));
    return;
  }

  if (e.target.id === "join-room-form") {
    e.preventDefault();
    const ui = t();
    const input = document.getElementById("join-room-input");
    const roomId = extractRoomId(input?.value || "");
    if (!roomId) {
      showToast(ui.toastRoomInvalid);
      return;
    }
    try {
      await store.joinRoom(roomId);
      renderSyncDialogContent();
      showToast(ui.toastRoomJoined);
    } catch {
      showToast(ui.toastRoomJoinErr);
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

function getInitialLang() {
  try {
    const urlLang = new URLSearchParams(window.location.search)
      .get("lang")
      ?.toLowerCase();
    if (urlLang && LANG_MAP[urlLang]) return urlLang;
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved && LANG_MAP[saved]) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_LANG;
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

const initialLang = getInitialLang();
if (initialLang !== DEFAULT_LANG) {
  setLanguage(initialLang, { notify: false });
}

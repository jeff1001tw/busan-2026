// Reusable Trip i18n Engine:
// - 100% trip-agnostic UI strings with automatic fallback
// - Single-Source-of-Truth locale overlay merger (mergeTripLocale)
//   so future trips only maintain structure/URLs/times in data/trip.js
//   and store pure translated text in data/locales/<lang>.js.

export const UI_STRINGS = {
  zh: {
    colon: "：",
    langSwitchAria: "切換語言",
    navAria: "行程天數切換",
    syncPillAria: "雙人共編同步狀態與設定",
    tabOverview: "總覽",
    tabOverviewSub: "航班＆車資",
    tabDirectory: "總表",
    tabDirectorySub: "全部地圖",
    done: "已完成",
    doneCount: (done, total) => `${done} / ${total} 完成`,
    doneCountPct: (done, total, pct) => `${done} / ${total} 完成（${pct}%）`,
    btnGmapsNav: "🗺️ Google Maps 導航",
    btnGmapsShort: "🗺️ Google Maps",
    btnMoreAddr: "更多 / 地址",
    btnMoreCopy: "更多導航 / 複製",
    btnBookDefault: "📅 線上訂位 ↗",
    countdownDays: (n) => `距離出發還有 ${n} 天`,
    countdownActive: "✈️ 旅程進行中",
    prepAllDone: "✓ 完成",
    prepFilterAria: "篩選檢核項目",
    prepFilterAll: (n) => `全部（${n}）`,
    prepFilterTodo: (n) => `未完成（${n}）`,
    prepFilterPriority: "★ 必辦／嚴查",
    prepEmpty: "🎉 這個篩選條件下的項目都已經完成！",
    prepListAria: "行前準備分類清單",
    customCardTitle: "📝 雙人自訂補充清單",
    customCardDescSynced:
      "點右側負責人標籤可快速切換負責人避免重複攜帶。已即時同步至雲端共編房間。",
    customCardDescLocal:
      "點右側負責人標籤可快速切換負責人避免重複攜帶。開啟右上角共編即可與旅伴即時同步。",
    customOwnerFilterAria: "依負責人篩選自訂清單",
    customOwnerAll: (n) => `全部（${n}）`,
    customOwnerOption: (label, n) => `${label}（${n}）`,
    customEmptyNone: "目前還沒有自訂項目，在下方新增一筆試試！",
    customEmptyFilter: "此負責人篩選下沒有符合的項目。",
    customWhoBrings: "誰帶：",
    customWhoBringsAria: "選擇新增項目的負責人",
    customPlaceholder: "新增自訂項目（例：隱形眼鏡、常備藥）",
    customInputAria: "新增自訂行前項目",
    customAddBtn: "＋ 新增",
    customCycleTitle: "點擊切換負責人",
    customCycleAria: (label) => `負責人：${label}，點擊切換`,
    customDelAria: "刪除自訂項目",
    resetPrepBtn: "清除行前清單打勾進度",
    overviewPrepTitle: "✅ 出發前準備進度（雙人共編同步）",
    overviewPrepDescFallback: "查看行前證件、門票預訂、行李規定與雙人分工清單。",
    overviewPrepLabel: "行前檢核完成度",
    overviewPrepBtn: "開啟完整行前檢核清單 ➔",
    overviewFlightTitle: "✈️ 航班與住宿核心資訊",
    overviewHotelLabel: "主要住宿",
    overviewAccordionAria: "入出境攻略、交通策略與導航小抄",
    airportCopyBtn: "📋 複製給司機看",
    airportCopyToast: "已複製上車暗號，可直接傳給司機！",
    airportGuideLink: "📖 原攻略圖文版 ↗",
    airportArrivalFallback: "🛬 抵達機場",
    airportDepartureFallback: "🛫 離開機場",
    tableDay: "天數",
    tableRoute: "主要搭乘路段",
    tableCost: "預估車資",
    navTipsLeadHtml:
      "點任一景點的「<strong>更多 / 地址</strong>」即可開啟快速導航選單：",
    resetAllBtn: "清除所有行程與檢核打勾進度",
    dirSearchPlaceholder: (n) => `搜尋景點、餐廳、外文或地址（共 ${n} 處）...`,
    dirSearchAria: "搜尋景點或地址",
    dirFilterAria: "依天數篩選",
    dirEmpty: (q) => `找不到符合「${q}」的地點`,
    shopSavedTabCount: (n) => `❤️ 想逛清單（${n}）`,
    shopKickerFallback: "✨ 順路逛街、在地美食與口袋名單",
    shopSavedCount: (saved, total) => `❤️ 想去 ${saved} / ${total} 處`,
    shopTitleFallback: "不塞進正式行程，有空順路挑著去",
    shopCatAria: "依風格篩選店家",
    shopDayAria: "依順路區域篩選",
    shopEmpty: "這個條件下沒有符合的店家，試著切換上方分類或區域！",
    shopWant: "想逛",
    shopWanted: "❤️ 想逛",
    navDialogTitleDefault: "導航地點",
    navDialogCloseAria: "關閉導航視窗",
    navDialogAddrLabel: "地址（可複製貼進叫車 App 或給司機看）",
    navDialogGmaps: "🗺️ 開啟 Google Maps",
    navDialogCopy: "📋 複製地址",
    navDialogUber: "🚕 Uber 叫車",
    syncDialogTitle: "🔄 雙人雲端共編同步",
    syncDialogCloseAria: "關閉同步視窗",
    syncNotConfiguredTitle: "尚未綁定雲端資料庫",
    syncNotConfiguredDesc:
      "請在 js/firebase-config.js 填入 Firebase Web 設定即可啟用雙人即時同步。目前所有進度皆安全儲存在本機。",
    syncCurrentStatus: (label) => `目前狀態：${label}`,
    syncShareLabel: "專屬共編連結（請私下傳給旅伴，勿公開張貼）",
    syncCopyBtn: "📋 複製共編邀請連結（傳給旅伴）",
    syncLeaveBtn: "🚪 退出共編（切回本機模式）",
    syncLocalIntro:
      "建立專屬 128-bit 秘密共編房間後，會自動把你目前的打勾與自訂項目搬到雲端，並產生一條專屬連結；旅伴點開連結即可與你即時同步「行前檢核＋自訂清單＋每日行程」。",
    syncCreateBtn: "✨ 建立新的雙人共編房間",
    syncCreatingBtn: "建立房間中...",
    syncJoinPlaceholder: "或貼上旅伴的共編連結／房間碼",
    syncJoinAria: "貼上共編連結或房間碼",
    syncJoinBtn: "加入",
    syncStatus: {
      local: {
        label: "📱 本機模式",
        detail: "資料目前僅儲存在這支手機。",
      },
      connecting: {
        label: "🔄 同步中...",
        detail: "正在與 Firebase 雲端共編房間同步最新資料。",
      },
      synced: {
        label: "🟢 雲端同步中",
        detail: "行前檢核、自訂清單與每日行程進度已即時同步。",
      },
      offline: {
        label: "🟡 離線暫存中",
        detail: "目前無網路，變更已暫存於本機，恢復連線後將自動雙向同步。",
      },
      error: {
        label: "⚠️ 同步異常",
        detail: "雲端同步暫時異常，目前改存本機，連網後會自動重試。",
      },
    },
    toastCopiedAddr: "已複製地址，可直接貼進叫車 App！",
    toastCopiedDefault: "已複製！",
    toastCopyFallback: "請長按文字手動複製",
    toastRoomCreated: "已建立雙人共編房間！點上方按鈕複製連結給旅伴",
    toastRoomCreateErr: "建立房間失敗，請檢查網路連線",
    toastRoomCopied: "已複製共編連結，直接傳給旅伴即可！",
    toastRoomLeft: "已切回本機模式",
    toastOwnerSwitched: (label) => `已切換為「${label}」`,
    toastCustomAdded: (label) => `已新增（${label}）`,
    toastCustomDeleted: "已刪除自訂項目",
    toastPrepReset: "已清除行前打勾進度",
    toastAllReset: "已重設全部進度",
    toastRoomInvalid: "找不到有效的共編房間碼，請貼上完整連結",
    toastRoomJoined: "已加入雙人共編房間！",
    toastRoomJoinErr: "加入房間失敗，請確認網路連線",
    toastLangSwitched: (label) => `已切換為 ${label}`,
    confirmLeaveRoom: "確定退出雲端共編並切回純本機模式嗎？（雲端資料不會被刪除）",
    confirmResetPrep: "確定要清除行前清單的打勾進度嗎？（不影響每日行程進度）",
    confirmResetAll: "確定要清除所有行程與檢核表的打勾進度嗎？",
  },
  en: {
    colon: ": ",
    langSwitchAria: "Switch language",
    navAria: "Trip sections",
    syncPillAria: "Cloud sync status and settings",
    tabOverview: "Overview",
    tabOverviewSub: "Flights & Tips",
    tabDirectory: "Map List",
    tabDirectorySub: "All Places",
    done: "Done",
    doneCount: (done, total) => `${done} / ${total} done`,
    doneCountPct: (done, total, pct) => `${done} / ${total} done (${pct}%)`,
    btnGmapsNav: "🗺️ Google Maps",
    btnGmapsShort: "🗺️ Google Maps",
    btnMoreAddr: "More / Address",
    btnMoreCopy: "More / Copy",
    btnBookDefault: "📅 Book Online ↗",
    countdownDays: (n) => `${n} day${n === 1 ? "" : "s"} until departure`,
    countdownActive: "✈️ Trip in Progress",
    prepAllDone: "✓ Done",
    prepFilterAria: "Filter checklist items",
    prepFilterAll: (n) => `All (${n})`,
    prepFilterTodo: (n) => `To-do (${n})`,
    prepFilterPriority: "★ Essential",
    prepEmpty: "🎉 All items in this filter are complete!",
    prepListAria: "Pre-trip checklist categories",
    customCardTitle: "📝 Shared Custom Packing List",
    customCardDescSynced:
      "Tap the owner badge to cycle assignees so you don't double-pack. Synced live in the cloud.",
    customCardDescLocal:
      "Tap the owner badge to cycle assignees so you don't double-pack. Enable Cloud Sync at top right to share live.",
    customOwnerFilterAria: "Filter custom items by owner",
    customOwnerAll: (n) => `All (${n})`,
    customOwnerOption: (label, n) => `${label} (${n})`,
    customEmptyNone: "No custom items yet — add one below!",
    customEmptyFilter: "No items match this owner filter.",
    customWhoBrings: "Assigned:",
    customWhoBringsAria: "Choose assignee for new item",
    customPlaceholder: "Add custom item (e.g., contact lenses, meds)",
    customInputAria: "Add custom pre-trip item",
    customAddBtn: "+ Add",
    customCycleTitle: "Tap to switch assignee",
    customCycleAria: (label) => `Assigned to ${label}, tap to switch`,
    customDelAria: "Delete custom item",
    resetPrepBtn: "Clear Checklist Progress",
    overviewPrepTitle: "✅ Pre-Trip Checklist (Live Sync)",
    overviewPrepDescFallback:
      "Track travel documents, ticket bookings, packing essentials, and your shared checklist.",
    overviewPrepLabel: "Checklist Progress",
    overviewPrepBtn: "Open Full Checklist ➔",
    overviewFlightTitle: "✈️ Flights & Hotel Info",
    overviewHotelLabel: "Main Accommodation",
    overviewAccordionAria: "Airport guide, transport strategy & map tips",
    airportCopyBtn: "📋 Copy for Driver",
    airportCopyToast: "Copied pickup note — ready to show driver!",
    airportGuideLink: "📖 Original Visual Guide ↗",
    airportArrivalFallback: "🛬 Airport Arrival",
    airportDepartureFallback: "🛫 Airport Departure",
    tableDay: "Day",
    tableRoute: "Main Routes",
    tableCost: "Est. Fare",
    navTipsLeadHtml:
      'Tap "<strong>More / Address</strong>" on any stop to open quick navigation:',
    resetAllBtn: "Reset All Progress & Checklists",
    dirSearchPlaceholder: (n) => `Search spots, restaurants, local name or address (${n} places)...`,
    dirSearchAria: "Search places or addresses",
    dirFilterAria: "Filter by day",
    dirEmpty: (q) => `No places matching "${q}"`,
    shopSavedTabCount: (n) => `❤️ Wishlist (${n})`,
    shopKickerFallback: "✨ Curated Shopping, Local Eats & Saved Picks",
    shopSavedCount: (saved, total) => `❤️ Saved ${saved} / ${total}`,
    shopTitleFallback: "Optional Picks Along Your Route",
    shopCatAria: "Filter by category",
    shopDayAria: "Filter by area",
    shopEmpty: "No spots match this filter — try switching category or area!",
    shopWant: "Save",
    shopWanted: "❤️ Saved",
    navDialogTitleDefault: "Navigation",
    navDialogCloseAria: "Close navigation dialog",
    navDialogAddrLabel: "Address (copy for ride-hailing or show driver)",
    navDialogGmaps: "🗺️ Open in Google Maps",
    navDialogCopy: "📋 Copy Address",
    navDialogUber: "🚕 Ride with Uber",
    syncDialogTitle: "🔄 2-Person Cloud Sync",
    syncDialogCloseAria: "Close sync dialog",
    syncNotConfiguredTitle: "Cloud Sync Not Configured",
    syncNotConfiguredDesc:
      "Fill in Firebase Web config in js/firebase-config.js to enable live sync. All progress is safely saved locally.",
    syncCurrentStatus: (label) => `Status: ${label}`,
    syncShareLabel: "Private Sync Link (share directly with travel partner only)",
    syncCopyBtn: "📋 Copy Invite Link",
    syncLeaveBtn: "🚪 Leave Room (Local Mode)",
    syncLocalIntro:
      "Create a private 128-bit sync room to migrate your checks & custom items to the cloud. Share the link once with your partner to stay synced in real time.",
    syncCreateBtn: "✨ Create New Sync Room",
    syncCreatingBtn: "Creating room...",
    syncJoinPlaceholder: "Or paste partner's sync link / room ID",
    syncJoinAria: "Paste sync link or room ID",
    syncJoinBtn: "Join",
    syncStatus: {
      local: {
        label: "📱 Local Mode",
        detail: "Data is currently stored on this device only.",
      },
      connecting: {
        label: "🔄 Syncing...",
        detail: "Syncing latest changes with your Firebase cloud room.",
      },
      synced: {
        label: "🟢 Cloud Synced",
        detail: "Checklist, custom items, and daily itinerary are synced live.",
      },
      offline: {
        label: "🟡 Offline Cache",
        detail: "No connection. Changes are cached locally and will auto-sync once back online.",
      },
      error: {
        label: "⚠️ Sync Issue",
        detail: "Cloud sync paused — saving locally and retrying when connected.",
      },
    },
    toastCopiedAddr: "Address copied — paste right into your ride app!",
    toastCopiedDefault: "Copied!",
    toastCopyFallback: "Long-press text to copy manually",
    toastRoomCreated: "Sync room created! Tap above to copy the invite link",
    toastRoomCreateErr: "Failed to create room — check your connection",
    toastRoomCopied: "Invite link copied — send it to your partner!",
    toastRoomLeft: "Switched back to Local Mode",
    toastOwnerSwitched: (label) => `Switched to "${label}"`,
    toastCustomAdded: (label) => `Added (${label})`,
    toastCustomDeleted: "Deleted custom item",
    toastPrepReset: "Cleared checklist progress",
    toastAllReset: "Reset all progress",
    toastRoomInvalid: "Invalid room code — please paste the full invite link",
    toastRoomJoined: "Joined 2-person sync room!",
    toastRoomJoinErr: "Failed to join room — check your connection",
    toastLangSwitched: (label) => `Switched to ${label}`,
    confirmLeaveRoom: "Leave cloud sync and switch to Local Mode? (Cloud data won't be deleted)",
    confirmResetPrep: "Clear all checklist checkmarks? (Daily itinerary won't be affected)",
    confirmResetAll: "Clear all itinerary and checklist checkmarks?",
  },
  ko: {
    colon: ": ",
    langSwitchAria: "언어 전환",
    navAria: "일정 탭 전환",
    syncPillAria: "클라우드 공동편집 동기화 상태 및 설정",
    tabOverview: "요약",
    tabOverviewSub: "항공·교통",
    tabDirectory: "전체지도",
    tabDirectorySub: "장소 목록",
    done: "완료",
    doneCount: (done, total) => `${done} / ${total} 완료`,
    doneCountPct: (done, total, pct) => `${done} / ${total} 완료 (${pct}%)`,
    btnGmapsNav: "🗺️ 구글 지도 길찾기",
    btnGmapsShort: "🗺️ 구글 지도",
    btnMoreAddr: "더보기 / 주소",
    btnMoreCopy: "지도 더보기 / 복사",
    btnBookDefault: "📅 온라인 예약 ↗",
    countdownDays: (n) => `출발까지 D-${n}`,
    countdownActive: "✈️ 여행 진행 중",
    prepAllDone: "✓ 완료",
    prepFilterAria: "체크리스트 필터",
    prepFilterAll: (n) => `전체 (${n})`,
    prepFilterTodo: (n) => `미완료 (${n})`,
    prepFilterPriority: "★ 필수 확인",
    prepEmpty: "🎉 이 조건의 항목을 모두 완료했어요!",
    prepListAria: "출발 전 체크리스트 분류",
    customCardTitle: "📝 2인 커스텀 준비물 리스트",
    customCardDescSynced:
      "오른쪽 담당자 태그를 눌러 담당자를 전환하면 중복 준비를 막을 수 있어요. 클라우드 실시간 동기화 중.",
    customCardDescLocal:
      "오른쪽 담당자 태그를 눌러 담당자를 전환하세요. 우측 상단 동기화를 켜면 동행과 실시간 공유됩니다.",
    customOwnerFilterAria: "담당자별 필터",
    customOwnerAll: (n) => `전체 (${n})`,
    customOwnerOption: (label, n) => `${label} (${n})`,
    customEmptyNone: "아직 추가된 항목이 없어요. 아래에서 추가해 보세요!",
    customEmptyFilter: "선택한 담당자의 항목이 없어요.",
    customWhoBrings: "담당:",
    customWhoBringsAria: "새 항목 담당자 선택",
    customPlaceholder: "준비물 추가 (예: 렌즈, 상비약)",
    customInputAria: "커스텀 준비물 추가",
    customAddBtn: "+ 추가",
    customCycleTitle: "눌러서 담당자 변경",
    customCycleAria: (label) => `담당: ${label}, 눌러서 변경`,
    customDelAria: "항목 삭제",
    resetPrepBtn: "체크리스트 진행 초기화",
    overviewPrepTitle: "✅ 출발 전 준비 현황 (실시간 동기화)",
    overviewPrepDescFallback:
      "서류, 티켓 예약, 패킹 규정 및 공동 준비물 체크리스트를 한눈에 관리하세요.",
    overviewPrepLabel: "체크리스트 완료율",
    overviewPrepBtn: "전체 체크리스트 열기 ➔",
    overviewFlightTitle: "✈️ 항공편 및 숙소 핵심 정보",
    overviewHotelLabel: "주요 숙소",
    overviewAccordionAria: "공항 가이드, 교통 전략 및 지도 팁",
    airportCopyBtn: "📋 기사님께 보여주기 복사",
    airportCopyToast: "승차 안내 문구를 복사했어요!",
    airportGuideLink: "📖 원문 가이드 보기 ↗",
    airportArrivalFallback: "🛬 공항 도착",
    airportDepartureFallback: "🛫 공항 출국",
    tableDay: "일차",
    tableRoute: "주요 이동 구간",
    tableCost: "예상 요금",
    navTipsLeadHtml:
      "어느 장소에서나 「<strong>더보기 / 주소</strong>」를 누르면 빠른 길찾기 메뉴가 열립니다:",
    resetAllBtn: "전체 일정 및 체크리스트 초기화",
    dirSearchPlaceholder: (n) => `장소, 맛집, 현지명 또는 주소 검색 (총 ${n}곳)...`,
    dirSearchAria: "장소 또는 주소 검색",
    dirFilterAria: "일차별 필터",
    dirEmpty: (q) => `"${q}"에 해당하는 장소가 없습니다`,
    shopSavedTabCount: (n) => `❤️ 찜 목록 (${n})`,
    shopKickerFallback: "✨ 동선별 쇼핑, 로컬 맛집 & 추천 리스트",
    shopSavedCount: (saved, total) => `❤️ 가고 싶은 곳 ${saved} / ${total}`,
    shopTitleFallback: "일정 틈틈이 들르기 좋은 추천 스팟",
    shopCatAria: "카테고리별 필터",
    shopDayAria: "지역별 필터",
    shopEmpty: "조건에 맞는 매장이 없어요. 카테고리나 지역을 바꿔보세요!",
    shopWant: "찜하기",
    shopWanted: "❤️ 찜함",
    navDialogTitleDefault: "길찾기",
    navDialogCloseAria: "길찾기 창 닫기",
    navDialogAddrLabel: "주소 (택시 앱에 붙여넣거나 기사님께 제시)",
    navDialogGmaps: "🗺️ 구글 지도 열기",
    navDialogCopy: "📋 주소 복사",
    navDialogUber: "🚕 우버 호출",
    syncDialogTitle: "🔄 2인 클라우드 실시간 동기화",
    syncDialogCloseAria: "동기화 창 닫기",
    syncNotConfiguredTitle: "클라우드 DB 미연동",
    syncNotConfiguredDesc:
      "js/firebase-config.js에 Firebase 설정을 입력하면 실시간 동기화를 사용할 수 있습니다. 현재는 기기에 안전하게 저장됩니다.",
    syncCurrentStatus: (label) => `현재 상태: ${label}`,
    syncShareLabel: "전용 공유 링크 (동행에게만 비공개 전달)",
    syncCopyBtn: "📋 초대 링크 복사 (동행에게 전달)",
    syncLeaveBtn: "🚪 방 나가기 (로컬 모드로 전환)",
    syncLocalIntro:
      "전용 128-bit 비공개 동기화 방을 만들면 현재 체크 내역이 클라우드로 이전되며, 링크를 동행에게 공유하면 체크리스트와 일정이 실시간 동기화됩니다.",
    syncCreateBtn: "✨ 새 2인 동기화 방 만들기",
    syncCreatingBtn: "방 생성 중...",
    syncJoinPlaceholder: "또는 동행의 공유 링크 / 방 코드 붙여넣기",
    syncJoinAria: "공유 링크 또는 방 코드 붙여넣기",
    syncJoinBtn: "참여",
    syncStatus: {
      local: {
        label: "📱 로컬 모드",
        detail: "현재 이 기기에만 데이터가 저장됩니다.",
      },
      connecting: {
        label: "🔄 동기화 중...",
        detail: "Firebase 클라우드 방과 최신 데이터를 동기화하고 있습니다.",
      },
      synced: {
        label: "🟢 클라우드 동기화",
        detail: "체크리스트, 커스텀 항목 및 일정이 실시간 동기화 중입니다.",
      },
      offline: {
        label: "🟡 오프라인 저장",
        detail: "오프라인 상태입니다. 기기에 임시 저장되며 연결 시 자동 동기화됩니다.",
      },
      error: {
        label: "⚠️ 동기화 오류",
        detail: "클라우드 동기화가 일시 중단되어 로컬에 저장 중입니다.",
      },
    },
    toastCopiedAddr: "주소를 복사했어요. 택시 앱에 바로 붙여넣으세요!",
    toastCopiedDefault: "복사되었습니다!",
    toastCopyFallback: "텍스트를 길게 눌러 수동으로 복사하세요",
    toastRoomCreated: "동기화 방을 만들었어요! 위 버튼을 눌러 링크를 공유하세요",
    toastRoomCreateErr: "방 생성에 실패했어요. 네트워크를 확인하세요",
    toastRoomCopied: "초대 링크를 복사했어요. 동행에게 바로 보내세요!",
    toastRoomLeft: "로컬 모드로 전환했습니다",
    toastOwnerSwitched: (label) => `「${label}」(으)로 변경했어요`,
    toastCustomAdded: (label) => `추가됨 (${label})`,
    toastCustomDeleted: "항목을 삭제했어요",
    toastPrepReset: "체크리스트 진행을 초기화했어요",
    toastAllReset: "전체 진행을 초기화했어요",
    toastRoomInvalid: "유효한 방 코드가 아닙니다. 전체 링크를 붙여넣어 주세요",
    toastRoomJoined: "2인 동기화 방에 참여했어요!",
    toastRoomJoinErr: "방 참여에 실패했어요. 네트워크를 확인하세요",
    toastLangSwitched: (label) => `${label}(으)로 전환했습니다`,
    confirmLeaveRoom: "클라우드 동기화를 종료하고 로컬 모드로 전환할까요? (클라우드 데이터는 유지됩니다)",
    confirmResetPrep: "체크리스트 체크 내역을 모두 초기화할까요? (일정 체크는 유지됩니다)",
    confirmResetAll: "모든 일정 및 체크리스트 체크 내역을 초기화할까요?",
  },
};

export function getUiStrings(lang, defaultLang = "zh") {
  const fallback = UI_STRINGS[defaultLang] || UI_STRINGS.zh;
  const target = UI_STRINGS[lang];
  if (!target || target === fallback) return fallback;
  return {
    ...fallback,
    ...target,
    syncStatus: {
      ...fallback.syncStatus,
      ...(target.syncStatus || {}),
    },
  };
}

function mergeArrayObjects(baseArr = [], overlayArr) {
  if (!Array.isArray(overlayArr)) return baseArr;
  return baseArr.map((item, idx) =>
    overlayArr[idx] ? { ...item, ...overlayArr[idx] } : item,
  );
}

/**
 * Merges a pure text locale overlay onto the canonical base trip module.
 * - All structural fields (IDs, URLs, times, addresses, gmaps, bookingUrl,
 *   naverQuery, places, badge types, action hrefs/values) stay exclusively
 *   in data/trip.js (Single Source of Truth).
 * - Any missing or newly added items automatically fall back to baseTrip.
 */
export function mergeTripLocale(baseTrip, overlay) {
  if (!overlay) return baseTrip;

  const baseMeta = baseTrip.TRIP_META;
  const ovMeta = overlay.TRIP_META || {};

  const shopCategories =
    Array.isArray(ovMeta.shopCategories) &&
    ovMeta.shopCategories.length === (baseMeta.shopCategories || []).length
      ? ovMeta.shopCategories
      : baseMeta.shopCategories;

  const shopDayFilters =
    Array.isArray(ovMeta.shopDayFilters) &&
    ovMeta.shopDayFilters.length === (baseMeta.shopDayFilters || []).length
      ? ovMeta.shopDayFilters
      : baseMeta.shopDayFilters;

  const TRIP_META = {
    ...baseMeta,
    ...ovMeta,
    // Always preserve structural config from baseTrip
    storagePrefix: baseMeta.storagePrefix,
    i18n: baseMeta.i18n,
    departDate: baseMeta.departDate,
    returnDate: baseMeta.returnDate,
    countdownAlertDays: baseMeta.countdownAlertDays,
    mapProviders: baseMeta.mapProviders,
    externalMapUrl: baseMeta.externalMapUrl,
    externalMaps: Array.isArray(baseMeta.externalMaps)
      ? baseMeta.externalMaps.map((m, idx) => ({
          ...m,
          label:
            ovMeta.externalMaps?.[m.id] ??
            ovMeta.externalMaps?.[idx] ??
            m.label,
        }))
      : baseMeta.externalMaps,
    shopCategories,
    shopDayFilters,
    shopHeader: baseMeta.shopHeader
      ? {
          ...baseMeta.shopHeader,
          ...(ovMeta.shopHeader || {}),
        }
      : ovMeta.shopHeader,
    heroShortcuts: baseMeta.heroShortcuts.map((btn, idx) => ({
      ...btn,
      label: ovMeta.heroShortcuts?.[idx] ?? btn.label,
    })),
    owners: baseMeta.owners.map((o) => ({
      ...o,
      label: ovMeta.owners?.[o.id] ?? o.label,
    })),
    directoryFilters:
      Array.isArray(ovMeta.directoryFilters) &&
      ovMeta.directoryFilters.length === baseMeta.directoryFilters.length
        ? ovMeta.directoryFilters
        : baseMeta.directoryFilters,
  };

  const baseOv = baseTrip.OVERVIEW_DATA;
  const ovOv = overlay.OVERVIEW_DATA || {};
  const OVERVIEW_DATA = {
    ...baseOv,
    ...ovOv,
    hotelPlaceId: baseOv.hotelPlaceId,
    coreInfo: mergeArrayObjects(baseOv.coreInfo, ovOv.coreInfo),
    passItems: mergeArrayObjects(baseOv.passItems, ovOv.passItems),
    transportSummary: baseOv.transportSummary
      ? {
          ...baseOv.transportSummary,
          ...(ovOv.transportSummary || {}),
          totalCost: baseOv.transportSummary.totalCost,
          rows: mergeArrayObjects(
            baseOv.transportSummary.rows,
            ovOv.transportSummary?.rows,
          ),
        }
      : baseOv.transportSummary,
    navTips: mergeArrayObjects(baseOv.navTips, ovOv.navTips),
    airportGuide: baseOv.airportGuide
      ? {
          ...baseOv.airportGuide,
          ...(ovOv.airportGuide || {}),
          sourceUrl: baseOv.airportGuide.sourceUrl,
          taxiCardKo: baseOv.airportGuide.taxiCardKo,
          arrival: mergeArrayObjects(
            baseOv.airportGuide.arrival,
            ovOv.airportGuide?.arrival,
          ),
          departure: mergeArrayObjects(
            baseOv.airportGuide.departure,
            ovOv.airportGuide?.departure,
          ),
        }
      : baseOv.airportGuide,
  };

  const baseWeather = baseTrip.WEATHER_DATA;
  const ovWeather = overlay.WEATHER_DATA || {};
  const WEATHER_DATA = {
    ...baseWeather,
    ...ovWeather,
    forecastUrl: baseWeather.forecastUrl,
    stats: mergeArrayObjects(baseWeather.stats, ovWeather.stats),
    tips: mergeArrayObjects(baseWeather.tips, ovWeather.tips),
  };

  const ovPlaces = overlay.PLACES || {};
  const PLACES = Object.fromEntries(
    Object.entries(baseTrip.PLACES).map(([pid, basePlace]) => {
      const ov = ovPlaces[pid];
      if (!ov) return [pid, basePlace];
      return [
        pid,
        {
          ...basePlace,
          ...ov,
          id: basePlace.id,
          naverQuery: basePlace.naverQuery,
          address: basePlace.address,
          gmaps: basePlace.gmaps,
          bookingUrl: basePlace.bookingUrl,
        },
      ];
    }),
  );

  const ovDays = overlay.DAYS || {};
  const DAYS = baseTrip.DAYS.map((baseDay) => {
    const ovDay = ovDays[baseDay.id];
    if (!ovDay) return baseDay;
    const ovStops = ovDay.stops || {};
    return {
      ...baseDay,
      ...ovDay,
      id: baseDay.id,
      dateISO: baseDay.dateISO,
      stops: baseDay.stops.map((baseStop) => {
        const ovStop = ovStops[baseStop.id];
        if (!ovStop) return baseStop;
        return {
          ...baseStop,
          title: ovStop.title ?? baseStop.title,
          desc: ovStop.desc ?? baseStop.desc,
          badges: (baseStop.badges || []).map((b, idx) => ({
            ...b,
            text: ovStop.badges?.[idx] ?? b.text,
          })),
          ...(baseStop.mapImage
            ? {
                mapImage: {
                  ...baseStop.mapImage,
                  ...(ovStop.mapImage || {}),
                },
              }
            : {}),
        };
      }),
    };
  });

  const ovPrep = overlay.PREP_GROUPS || {};
  const PREP_GROUPS = baseTrip.PREP_GROUPS.map((baseGroup) => {
    const ovGroup = ovPrep[baseGroup.id];
    if (!ovGroup) return baseGroup;
    const ovItems = ovGroup.items || {};
    return {
      ...baseGroup,
      title: ovGroup.title ?? baseGroup.title,
      timing: ovGroup.timing ?? baseGroup.timing,
      items: baseGroup.items.map((baseItem) => {
        const ovItem = ovItems[baseItem.id];
        if (!ovItem) return baseItem;
        return {
          ...baseItem,
          title: ovItem.title ?? baseItem.title,
          sub: ovItem.sub ?? baseItem.sub,
          actions: baseItem.actions
            ? mergeArrayObjects(baseItem.actions, ovItem.actions)
            : undefined,
        };
      }),
    };
  });

  // Auto-map category & dayGroup via baseMeta index so newly added shops
  // automatically appear under the right translated filter chips!
  const baseCatIndex = Object.fromEntries(
    (baseMeta.shopCategories || []).map((c, i) => [c, i]),
  );
  const baseDayIndex = Object.fromEntries(
    (baseMeta.shopDayFilters || []).map((d, i) => [d, i]),
  );
  const ovShop = overlay.SHOPPING_GUIDE || {};
  const SHOPPING_GUIDE = baseTrip.SHOPPING_GUIDE.map((baseItem) => {
    const ovItem = ovShop[baseItem.id] || {};
    const catIdx = baseCatIndex[baseItem.category];
    const dayIdx = baseDayIndex[baseItem.dayGroup];
    return {
      ...baseItem,
      ...ovItem,
      id: baseItem.id,
      badgeType: baseItem.badgeType,
      naverQuery: baseItem.naverQuery,
      address: baseItem.address,
      gmaps: baseItem.gmaps,
      bookingUrl: baseItem.bookingUrl,
      category:
        catIdx !== undefined && shopCategories?.[catIdx]
          ? shopCategories[catIdx]
          : baseItem.category,
      dayGroup:
        dayIdx !== undefined && shopDayFilters?.[dayIdx]
          ? shopDayFilters[dayIdx]
          : baseItem.dayGroup,
    };
  });

  return {
    TRIP_META,
    OVERVIEW_DATA,
    WEATHER_DATA,
    PLACES,
    DAYS,
    PREP_GROUPS,
    SHOPPING_GUIDE,
  };
}

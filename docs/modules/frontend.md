# 前端版型與程式閱讀

## 後台表單的初始載入

`page-pipeline.mjs` 在建置 admin.js 頁面時，將靜態表單放進 disabled fieldset。CSS 保留欄位空間並先顯示「正在載入表單…」。admin.js 等待身分、權限與頁面資料初始化完成後移除外層鎖定，沿用各頁原有的唯讀及失敗停用狀態，避免提前輸入被載入資料覆蓋。共用確認與關閉視窗的 method=dialog 表單保持原生操作。身分讀取或初始化失敗時保留鎖定並提示重新整理。登入與重設密碼等 auth.js 頁面使用自己的流程。

消息／優惠保存提示共用 publicationLabel 判斷草稿、排程、發布與下架，讓提示符合實際公開狀態。首頁館舍入口連到 museum.html；電影與消息的通用行程入口標示「前往旅行計畫」。詳情標題以 text-wrap: balance 分配換行，不限制內容長度。

## 後台分頁的共用排版

後台清單、推薦行程的候選景點、優惠的合作店家搜尋，以及營運稽核的上一頁／下一頁統一使用 `nav.pagination`。`assets/css/states.css` 負責水平與垂直置中，窄螢幕可換行；頁碼與總數使用相同容器，不再混用靠右的 `admin-form-actions` 或靠左的 `route-picker-actions`。儲存／取消列仍維持原本表單操作樣式。

## 現行行程程式的責任

- trip-overview.js 負責清單、分頁與新增；trip-detail.js 負責閱讀、選為目前行程及刪除。
- [trip-editor-state.js](../../frontend/assets/js/core/trip-editor-state.js) 只負責指定行程的開啟、草稿、保存、套用與站點編排；已移除舊的新增／刪除／整份清單狀態。開啟直接GET該份行程，非目前行程才選取；保存直接採用回應，不另外讀取清單。操作前後的本人重新驗證仍保留。
- [member-resources-api.js](../../frontend/assets/js/api/member-resources-api.js) 只提供收藏操作；會員行程呼叫統一走 itineraries-api.js，不再保留缺少itineraryId的舊封裝。

日期：2026-10-14。`U-05` 要求沿用原始交付的排版，`E-12` 是前端建置與唯讀內容快照，`E-14` 是中文閱讀與介面狀態補充。沒有新增 API 或資料表。

2026-10-23 複驗補充（U-05／E-14）：真實「更改密碼／登出」加入頂列後，`phase2.css` 的 `.admin-topbar>.admin-preview` 保持「查看網站 ↗」完整文字，避免窄螢幕箭頭單獨換行。原型 style.css 不變，頁名仍可依可用寬度換行。

`website/` 是原始交付參考，仍與第一筆提交逐 byte 相同。實際服務從 `frontend/dist/` 提供，來源在 `frontend/pages/`、`templates/`、`assets/`。不要修改 dist；也不要把網站連回原始示範的 localStorage 認證。

2026-10-23 階段六：固定來源增為 65 頁。favorites.html 沿用 place-grid，planner.html 沿用雙欄／站點結構；`phase6.css` 只補忙碌／待辦／失效項狀態。`member-resources-api.js` 沿用 api-client，`member-resource-state.js`／`current-trip-state.js` 分別處理真實收藏與行程狀態，`member-actions.js` 共用所有受管景點入口，pages/favorites.js／planner.js 處理頁面。名稱／日期保留位置且唯讀，加入／移除自動保存，完整編排待後續開放。私人資料不存 localStorage；畫面實際瀏覽器驗收仍待工具恢復，不能把 DOM 邊界測試當成排版驗收。

## 原版設計如何沿用

`frontend/assets/css/style.css` 完整複製原始 `website/css/style.css`，包括 Noto Sans TC／Noto Serif TC 字型載入、色彩、尺寸與斷點。`phase2.css` 只補充 API 錯誤、必要新增欄位、確認對話框與互動狀態，不覆寫 account-card 寬度、標題字級或卡片造型。

共用 `status()` 以 `data-error` 表示結果；`phase2.css` 的成功／一般提示使用原版綠色，錯誤使用紅色（E-14）。這會覆蓋認證表單原本 `.form-error` 的預設紅色，避免「資料已載入」或重設信申請成功也顯示為錯誤色。

| 畫面 | 原始來源與 CSS 結構 | 現在的程式 |
| --- | --- | --- |
| 登入／註冊 | website/login.html、register.html 的 site-shell → page → account-page → account-card | pages/login.html、register.html；auth.js 共用真正 API |
| 新增／編輯管理員 | website/admin/admin-add.html、admin-edit.html 的 admin-wrap、admin-page-heading、admin-panel、admin-form-grid、admin-field | pages/admin/admin-add.html、admin-edit.html；pages/admin-form.js |
| 管理員清單 | website/js/app.js 的 renderAdmin('admins')：帳號表格、狀態標籤、固定保護說明 | pages/admin/admins.html；pages/admin-list.js |
| 個人權限矩陣 | renderAdmin('permissions')：permission-toolbar、permission-table、permission-check、admin-form-actions | pages/admin/permissions.html；pages/permissions.js |
| 景點／優惠／消息／電影 | 原始 renderPlaces、renderOffers、renderNews、renderFilms、renderHomeFilms 的 DOM 與 class | components/content-cards.js；public.js |
| 搜尋／路線／行程示意 | 原始 search-hit、route-card、itinerary-stop | components/content-cards.js；public.js；data/prototype.js |
| 詳情與文章導覽 | 原始 detail-cover、detail-body、article-neighbors | pages/public-details.js |

公開資料是交付時的唯讀快照，尚未接後續內容 API。行程保留原始三站示意版型並明示唯讀；收藏、移動、套用與保存只告知待開放，不保存假會員資料。後台尚未實作的內容頁也只保留原版後台外框與待開放提示。

## 新功能與原版的差別

規格要求的真實驗證碼／條款同意（S-016）和權限保存（S-027）仍保留。必填且一致的確認密碼（U-15）、8–128 Unicode 字元提示（U-13）、Email 驗證碼替代方式、忘記／重設／本人改密碼入口、初始密碼、狀態、搜尋、分頁、重新載入及登出等，沿用已記錄的工程選擇；不是為了改版新增功能。具體來源與政策見 DESIGN-TRACEABILITY.md、PHASE-2-PLAN.md。

例如管理員表單比原型多一列狀態／初始密碼，因此面板高度增加；原版的雙欄、欄距、字型與欄位樣式仍相同。註冊增加確認密碼與條款說明也會增加高度，不能拿掉真正的認證要求來追求等高。

## 先讀哪些檔案

1. `scripts/build.mjs`：把共用模板組成 64 個固定 HTML，保留各原型頁的導覽 active 狀態，設定表單 POST fallback。PHP 不組 HTML。
2. `templates/`：公開頁 header/footer 與後台 sidebar/topbar、共用確認對話框。頁首右側以看不見的「搜尋＋會員登入」撐住訪客版寬度，實際的搜尋與 member-navigation 疊在上面靠右，帳號狀態改變時主選單位置不變。
3. `assets/js/core/ui.js`：安全建立 DOM、錯誤標籤、焦點、導覽、提交等待與未保存提示。
4. `assets/js/auth.js`、`admin.js`：先讀身分，再接各頁模組。後台拒絕／錯誤只更新 admin-content，保留側欄外框。
5. `assets/js/components/content-cards.js`：每個函式建立一種原型卡片，使用 element／textContent，不把資料直接拼成 HTML。
6. `assets/js/public.js`：分類、地區、搜尋及唯讀列表的組合；保留原版進入畫面的 reveal 動畫及 reduced-motion 行為。
7. `assets/js/pages/public-details.js`：詳情資料與同主題前後篇。使用站內絕對網址，巢狀頁不會因相對路徑連錯。
8. `assets/js/components/admin-preview.js`：U-06 固定 root 的左下唯讀模擬選單，沿用原版 admin-session-switch 外觀；API 取真實帳號、顯示模擬提示與退出，不儲存假身分。詳見 [admin-preview.md](admin-preview.md)。

## 建置與驗收

```powershell
docker compose run --rm frontend
```

重整 http://localhost:8080/。瀏覽器驗收先比對同一 viewport 的原版與新版，再確認真實 API 與手機導覽；不要只確認 HTML 有 class 就宣稱畫面一致。

本次對照尺寸、原始檔保留與功能觀察記錄在 PHASE-2-ACCEPTANCE.md。圖片仍使用原交付的外部來源；素材品質、正式內容、SEO 與全站最終驗收屬後續階段。

全 57 個原始網址的再次複查與差異分類見 [WEBSITE-COMPARISON-REVIEW.md](../archive/WEBSITE-COMPARISON-REVIEW.md)。本次還恢復 24 頁原有 head 文案、30 頁 aria-current、註冊／footer 文字、首頁真實 href 與詳情箭頭。美食 tab 沒有計數 span 時不能假定節點存在；原「在地店家」的分類值錯誤只修新 frontend，website 仍保留交付原貌。

## 共用模組（2026-11-03 整併）

| 需要做的事 | 使用 | 說明 |
| --- | --- | --- |
| 後台內容列表 | `core/admin-table.js` 的 `adminTable()`、`createPagedList()`、`publicationLabel()` | 各列表只描述取資料、欄位與操作；換頁、最新回應優先、刪除後退回有效頁與焦點、唯讀模擬規則統一 |
| 頁內事件 | `core/page-events.js` | 同一頁不同模組間的通知名稱與 `emitPageEvent()`／`onPageEvent()`：收藏變更、一般設定與 SEO 設定互相通知重新讀取 |
| SEO 覆寫列 | `components/seo-override-row.js` | SEO 設定頁「各頁覆寫」的一列（欄位、清空關鍵字、清除按鈕、預覽區）；頁面 `pages/seo-settings.js` 只管列表、預覽計算與儲存，`render()` 分為全站預設、覆寫列表、單筆內容搜尋、說明與按鈕四段 |
| 公開內容類型對照 | `core/content-kinds.js` | 景點、電影、消息、優惠的快照鍵、網址目錄與 SEO 類型（對應後端 `PublicContentType`）；SEO 解析、結構化資料、搜尋卡片、sitemap 與發布腳本都由此判斷網址類型與組詳情頁網址。結構化資料以 `entityBuilders` 依類型產生 Schema.org 實體 |
| 後台表單共同規則 | `core/admin-form.js` | `createFormState()`（景點、電影、消息／優惠、推薦行程表單共用的狀態：載入中→可編輯⇄處理中→已完成，並負責未儲存提醒與只採用最後一次載入；頁面只寫自己的 `controls()`）、`redirectBackLinks()`（沒有列表權限時的返回連結）、`confirmDiscard()`、`adminFormErrors()`、`latestRequest()`、`uploadFormImage()` |
| 台北時間 | `core/taipei-time.js` | 格式化器會重複使用；顯示、英文月份星期與 datetime-local 欄位互轉都在這裡 |
| 後台 API | `api/admin-resource.js` | `adminResource(base)` 提供 list／get／save／delete；`publishRetry()`、`uploadMedia()` |
| 背景圖載入失敗 | `core/content-view.js` 的 `fallbackContentImages()` | |
| 欄位錯誤、離頁提醒、狀態訊息 | `core/ui.js` 的 `clearFieldErrors()`、`unsavedChanges()`、`status()` | |

測試：`tests/support/fake-dom.mjs` 提供最小 DOM，`tests/support/load-module.mjs` 以 node:test 的模組替身載入真正的頁面模組（`npm test` 已加 `--experimental-test-module-mocks`）。新測試請用這種方式，不要再複製原始碼到 `node:vm` 執行。`core/routes.js` 原始碼是空清單，建置時以實際頁面清單覆寫。


# 程式碼導覽：從頁面一路讀到資料庫

這份指南給要閱讀、修改或接手本專案的人。先選一個實際功能跟讀，不需要從頭看完全部檔案。架構與環境總表在 [全站導讀](../PROJECT-GUIDE.md)，本指南負責回答「接下來開哪個檔案、為什麼」。

## 1. 第一次看，照這個順序

| 順序 | 開啟檔案 | 先理解什麼 |
| --- | --- | --- |
| 1 | [compose.yaml](../../compose.yaml) | web 是 Nginx、app 是 PHP-FPM、db 是 MariaDB、frontend 是 Node 建置、publisher 是常駐發布程序 |
| 2 | [Nginx 設定](../../docker/nginx/default.conf) | 哪些網址讀靜態頁、哪些轉到 PHP、公開發布目錄與固定頁的差別 |
| 3 | [後台入口 admin.js](../../frontend/assets/js/admin.js) | 頁面依 body 的 data-page／data-module／data-action 選擇模組及權限入口 |
| 4 | [API 共用請求](../../frontend/assets/js/core/api-client.js) | JSON、登入身分、CSRF、逾時與錯誤如何共用處理 |
| 5 | [PHP HTTP 入口](../../backend/public/index.php) → [路由表](../../backend/config/routes.php) | 一個 API 網址會落到哪個 Controller 方法；health 有獨立入口分流 |
| 6 | [Composition](../../backend/src/Composition.php) → [SharedServices](../../backend/src/Composition/SharedServices.php) | Controller／Service／Repository 是如何組裝及注入依賴的 |
| 7 | 下一節的推薦行程範例 | 跟完一次使用者按儲存到資料保存與發布的完整過程 |

如果熟悉 Spring Boot：Controller／Service／Repository 的分工相近；本專案透過 PHP 建構子與 Composition 明確組裝物件，沒有引入 Spring 的註解掃描或容器。HTML View 在前端，PHP HTTP 入口提供 API。

## 2. 先分清楚三種 HTML

| 你看到的檔案 | 用途 | 修改入口 |
| --- | --- | --- |
| website/ | 業主原始交付的設計與互動範本 | 留作對照，不在這裡實作新功能 |
| frontend/pages/、templates/ | 工程使用的頁面原始檔與共用頁首／頁尾／後台側欄 | 改版型、表單標籤、區塊結構時改這裡 |
| frontend/dist/ | build.mjs 產生的固定頁與資產 | 由建置重產；手改會被覆蓋 |
| /var/www/publication/current | 容器中的最後成功公開版本 | 由 publish.mjs 產生；改公開頁要追對應產頁程式 |

公開內容已經寫進發布 HTML，因此在瀏覽器看得到的文字，不一定出現在 pages 原始檔；也不一定是在頁面打開後才呼叫 API 取得。

## 3. 範例一：後台儲存推薦行程

從 [route-add.html](../../frontend/pages/admin/route-add.html) 或 [route-edit.html](../../frontend/pages/admin/route-edit.html) 開始。兩頁共用同一組程式。

```mermaid
flowchart TD
  A[新增／編輯表單] --> B[admin.js 選擇 route-form.js]
  B --> C[recommended-routes-api.js]
  C --> D[admin-resource.js → api-client.js]
  D --> E[PHP index.php → Kernel → routes.php]
  E --> F[RecommendedRouteController]
  F --> G[RecommendedRoutes → ContentWriter]
  G --> H[RecommendedRouteRepository → MariaDB]
  G --> I[ContentPublication → 公開發布]
```

| 閱讀順序 | 檔案／方法 | 它在這條流程做什麼 |
| --- | --- | --- |
| 1 | [route-form.js](../../frontend/assets/js/pages/route-form.js)：initializeRouteForm() | 取得表單、載入既有資料、找候選景點，綁定儲存與排序事件 |
| 2 | 同檔 renderStops()／submit 事件 | stops 陣列就是順序；上移、下移、備註先改本機狀態，儲存時組成 payload。編號由 ol 顯示 |
| 3 | [recommended-routes-api.js](../../frontend/assets/js/api/recommended-routes-api.js) → [admin-resource.js](../../frontend/assets/js/api/admin-resource.js) | save 有 id 時 PUT，沒有 id 時 POST；共用工具固定使用管理員身分 |
| 4 | [Kernel.php](../../backend/src/Http/Kernel.php)／[routes.php](../../backend/config/routes.php) | 處理登入、CSRF 與路由要求；POST /api/v1/admin/routes 對應 create，PUT /api/v1/admin/routes/{id} 對應 update |
| 5 | [RecommendedRouteController.php](../../backend/src/Controllers/RecommendedRouteController.php)：create()／update() | 取得 HTTP JSON、呼叫 Service，依保存與發布結果決定回應 |
| 6 | [RecommendedRoutes.php](../../backend/src/Services/RecommendedRoutes.php)：save() | 協調權限、輸入規則、站點可用性，使用共用 ContentWriter 進行寫入 |
| 7 | [RecommendedRouteInput.php](../../backend/src/DTO/RecommendedRouteInput.php)／[RouteStopInput.php](../../backend/src/DTO/RouteStopInput.php) | 看可接收的欄位、格式、每站的時間與備註驗證 |
| 8 | [ContentWriter.php](../../backend/src/Services/ContentWriter.php) | 集中保存交易、稽核與發布協調；不是每種內容各寫一份相同保存流程 |
| 9 | [RecommendedRouteRepository.php](../../backend/src/Repositories/RecommendedRouteRepository.php) | 真正的 SQL、主檔與站點關聯、版本及排序保存 |
| 10 | [018_recommended_routes.sql](../../backend/database/migrations/018_recommended_routes.sql) | routes 是行程主檔，route_attractions 是每站與順序 |
| 11 | [route-form.test.mjs](../../frontend/tests/route-form.test.mjs)／[phase10_integration.py](../../backend/tests/phase10_integration.py) | 看排序／草稿／失敗的前端行為，以及真 API 與資料庫驗證 |

注意兩個不同結果：「資料已保存」與「公開頁同步成功」。同步失敗不能把已保存的新資料當成沒新增，再送另一筆。前端要讀回應的 publication 狀態，不只看畫面有沒有換頁。

## 4. 範例二：會員編輯自己的行程

這和後台「推薦行程」是兩個功能。後台維護 routes；會員自己的內容保存在 itineraries／itinerary_items。確認套用推薦行程時，才把路線站點套進會員的行程。

| 從畫面找程式 | 檔案 | 職責 |
| --- | --- | --- |
| /planner.html | [planner.js](../../frontend/assets/js/pages/planner.js)／[planner-links.js](../../frontend/assets/js/core/planner-links.js) | 依網址選總覽、詳情或編輯；網址組法集中管理 |
| 沒有 trip／edit 參數 | [trip-overview.js](../../frontend/assets/js/pages/trip-overview.js)／[trip-card.js](../../frontend/assets/js/components/trip-card.js) | 行程清單、新增、分頁及前三站預覽；新增失敗重試沿用請求 ID |
| ?trip=行程ID | [trip-detail.js](../../frontend/assets/js/pages/trip-detail.js)／[trip-stop-view.js](../../frontend/assets/js/components/trip-stop-view.js) | 閱讀內容、設為目前行程、刪除入口 |
| ?edit=行程ID | [trip-editor.js](../../frontend/assets/js/pages/trip-editor.js) | 綁定輸入、選景點、排序、儲存、推薦路線套用確認 |
| 編輯的資料狀態 | [trip-editor-state.js](../../frontend/assets/js/core/trip-editor-state.js) | trip 是保存版本、draft 是未保存輸入；dirty／stale／uncertain 分別標示修改、衝突、結果不確定 |
| API 呼叫 | [itineraries-api.js](../../frontend/assets/js/api/itineraries-api.js) | 對 /api/v1/me/itineraries 讀寫，沒有自行傳 memberId |
| PHP 處理 | [MemberItineraryController.php](../../backend/src/Controllers/MemberItineraryController.php) → [MemberItineraries.php](../../backend/src/Services/MemberItineraries.php) | HTTP 與 DTO 轉換；本人限制、版本比對、整份保存與套用路線 |
| SQL | [ItineraryRepository.php](../../backend/src/Repositories/ItineraryRepository.php) | 查詢明確包含本人；行程主檔、站點、每份行程版本與清單預覽 |
| 測試 | [member-pages.test.mjs](../../frontend/tests/member-pages.test.mjs)／[trip-editor-state.test.mjs](../../frontend/tests/trip-editor-state.test.mjs)／[phase11_integration.py](../../backend/tests/phase11_integration.py) | 頁面事件、草稿狀態、真實交易／越權／並行 |

追儲存事件時，先在 trip-editor.js 找 submit，再追 state.save()、itinerariesApi.save()。不要把「只是修改 draft」誤認成已經寫進資料庫。409 通常代表伺服器版本已變更；應保留輸入讓使用者確認，而不是自動強覆蓋。

## 5. 公開頁為什麼需要發布

[ContentPublication.php](../../backend/src/Services/ContentPublication.php) 管發布流程；[PublicationSnapshotBuilder.php](../../backend/src/Services/PublicationSnapshotBuilder.php) 組各類公開內容；[NodeContentRenderer.php](../../backend/src/Adapters/NodeContentRenderer.php) 呼叫 Node 產頁。

Node 的入口是 [publish.mjs](../../frontend/scripts/publish.mjs)，共用輸出在 [publish-page.mjs](../../frontend/scripts/publish-page.mjs)，個別內容在 public-attractions／public-films／public-news／public-offers／public-routes 等腳本。首頁集中在 [home-page.mjs](../../frontend/scripts/home-page.mjs)。

搜尋投影由 PHP 的 ContentPublication 使用 SearchRepository 寫入 MariaDB；不是 Node 直接操作資料庫。公開 HTML、快照與搜尋使用發布版本識別相互對應。

讀取公開 API 通常從 Public 開頭的 Controller／Service 追起；它們讀成功快照，不重新讀出未發布的管理資料。publisher 正常運作時約每10秒檢查排程；發布失敗會保留上一版，不能把檢查週期當更新成功的保證。

## 6. 要改哪個功能，就從哪裡進去

以下 JS 路徑位於 frontend/assets/js/，PHP 類別位於 backend/src/；可依同名檔案往下追，再看右欄現有指南。

| 功能 | JS 入口 | PHP 核心入口 | 深入指南 |
| --- | --- | --- | --- |
| 登入、註冊、密碼 | api/auth-api.js、core/session.js | AuthController → Authentication／PasswordReset | [登入與session](authentication.md) |
| 管理員與權限 | pages/admin-list.js、admin-form.js、permissions.js | AdminController／PermissionController → AdminManagement／PermissionManagement | [管理權限](admin-permissions.md) |
| 景點與 Google 匯入 | pages/attraction-form.js、core/place-candidate.js | AttractionController／MapController → AttractionManagement／MapResolver | [景點](attractions.md)／[地圖](maps-import.md) |
| 電影與多場次 | pages/film-form.js、components/screening-editor.js | FilmController → FilmManagement → FilmRepository／FilmScreeningRepository | [電影](films.md) |
| 消息、優惠 | pages/content-form.js、api/content-admin-api.js | AdminContentController → NewsManagement／OfferManagement | [消息優惠](news-offers-admin.md) |
| 收藏 | pages/favorites.js、core/member-actions.js | FavoriteController → MemberFavorites → FavoriteRepository | [會員資源](member-resources.md) |
| 搜尋 | pages/search.js、core/search-state.js | SearchController → PublicSearch → SearchRepository | [搜尋](site-search.md) |
| SEO 與網站設定 | pages/seo-settings.js、general-settings.js | SeoSettingsController／GeneralSettingsController → SeoSettings／GeneralSiteSettings | [SEO](seo-settings.md)／[網站設定](general-site-settings.md) |
| 圖片上傳 | api/admin-resource.js 的 uploadMedia | MediaController → MediaManagement → LocalImageStorage | [圖片](media.md) |
| 營運／會員查詢 | pages/member-directory.js、後台總覽入口 | OperationsController／MemberDirectoryController | [營運](operations-overview.md)／[會員](member-directory.md) |

## 7. 共用程式：讀懂這些就不用每頁重新猜

| 檔案／目錄 | 什麼時候看 |
| --- | --- |
| [core/admin-form.js](../../frontend/assets/js/core/admin-form.js) | 後台載入、busy、完成、dirty、重載前確認；不直接放某個功能的 SQL 或規則 |
| [core/admin-table.js](../../frontend/assets/js/core/admin-table.js) | 後台清單、刪除後焦點與共用列表互動 |
| [core/ui.js](../../frontend/assets/js/core/ui.js) | element、status、表單錯誤與未保存提醒 |
| [core/content-kinds.js](../../frontend/assets/js/core/content-kinds.js)／[PublicContentType.php](../../backend/src/Models/PublicContentType.php) | 四類公開內容的網址、快照鍵或類型差異 |
| [Contracts/](../../backend/src/Contracts/)／[Adapters/](../../backend/src/Adapters/) | 一個外部能力的介面與實作；例如時鐘、交易、Google、寄信與發布器 |
| [Policies/](../../backend/src/Policies/) | 只依輸入計算結果的規則；適合找營業時間、有效期間、公開挑選邏輯 |
| [DTO/](../../backend/src/DTO/) | 看資料長什麼樣、哪些格式會被拒絕；不是每個 DTO 都負責完整業務驗證 |
| [openapi.json](../../backend/resources/openapi.json) | API 可傳的欄位、回應及錯誤；業務依據仍回 Excel 與設計追溯核對 |

這些分工對應到 Service Layer、Repository、DTO、Adapter、Builder 與建構子依賴注入。模式名稱是幫助找到責任，不要求每次小修改都增加一層或新介面。

## 8. 實際要修改時，照這個路徑找

- 改文案／區塊：pages 或 templates；若是公開詳情的產生結果，改 scripts/public-*.mjs。
- 改字體／間距／排版：assets/css 對應功能檔；不要改 dist 裡的產物。
- 改按鈕、表單或草稿：pages 的事件入口 → components／core；共用 api-client 不放個別功能業務。
- 改 API 規則：routes.php → Controller → DTO／Service／Policy；需要查詢才往 Repository。
- 改資料欄位：先核對 Excel／website／明確使用者決定，再同步 DTO、API契約、Service、Repository與新 migration；既有 migration 不回頭修改。
- 改登入與權限：前端只負責入口顯示，真正的拒絕仍必須在後端；核對 Kernel、Authorization 與使用案例。
- 改公開內容後沒看到變化：先確認「管理資料保存」與「公開發布」各自的結果，再看 ContentPublication 與 publisher；不要反覆新增同一筆。

每次沿著「畫面事件 → API 網址 → 路由 → Controller → Service → Repository」跟一條實際操作，再讀該功能測試，通常比一次展開全部類別更容易理解。

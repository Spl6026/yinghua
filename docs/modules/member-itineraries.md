# 完整會員行程閱讀指南

更新：2026-11-12。階段十一；規劃及來源見[計畫](../archive/PHASE-11-PLAN.md)，實際測試見[驗收](../archive/PHASE-11-ACCEPTANCE.md)。原型 `website/planner.html` 保留；實作只放 `frontend/`、`backend/`。

## 2026-11-03 畫面拆分（使用者指定，見 DESIGN-TRACEABILITY U-26）

行程頁 `/planner.html` 依網址顯示三個畫面之一，入口 `pages/planner.js` 以對照表選擇：

| 網址 | 畫面 | 模組 |
| --- | --- | --- |
| `/planner.html` | 行程總覽：本人所有行程卡片（名稱、日期、地點數、目前行程），新增行程後直接進入編輯 | `pages/trip-overview.js`、`components/trip-card.js` |
| `/planner.html?trip=<id>` | 行程內容：唯讀的地點順序、時間與備註；可設為目前行程、刪除，或按「編輯行程」 | `pages/trip-detail.js`、`components/trip-stop-view.js` |
| `/planner.html?edit=<id>` | 編輯畫面：原本的草稿編排（新增地點、排序、時間、備註、套用推薦路線），只編輯這一份 | `pages/trip-editor.js`、`core/trip-editor-state.js` 的 `edit()` |

`?place=`／`?route=` 待辦沒有指定行程時先到總覽選擇，網址組合集中在 `core/planner-links.js`。清單 API 的每筆摘要多了 `stopCount` 與 `stopPreview`（依順序的前三站名稱，有公開資料時用目前名稱，否則用加入時保存的名稱；`ItineraryRepository::previewStops()` 以一次查詢取整頁行程），總覽卡片據此顯示「甲 → 乙 → 丙 → …」。編輯畫面的狀態訊息放在儲存列下方，成功時不移動焦點，畫面不會再捲到頁尾。以下為階段十一原始說明，其中「本人選單、頁碼」已移到總覽。

## 2026-11-03 版本號改為每份行程各自計算（U-28）

原本同一位會員的所有行程共用一個遞增的版本號，連續操作不同行程時會互相造成衝突（例如用同一次清單讀到的版本連續刪除兩份行程，第二份會被判為已變更）。現在版本號以每份行程為單位：只有該行程的名稱、日期、站點改變或刪除時才加一，切換目前行程不改版本。

舊的「目前行程」站點 API（`PUT／DELETE /api/v1/me/itineraries/current/items/{id}`）原本只靠版本號判斷；改為已有行程時（version 大於 0）必須同時送 `itineraryId`，且要等於目前行程，否則回 409。現有介面不使用這組 API（景點卡片的「加入行程」會帶到行程頁選擇）。

## 編輯器的資料請求

TripEditorState只讀寫指定行程，不再保留總覽清單、頁碼、新增與刪除行程方法。edit(id)直接取得該行程，只有非目前行程才呼叫select；save／apply採用伺服器回應，不再讀取無關清單。保存前後仍重新核對登入者，401保留同帳號草稿，409與網路結果未知仍阻止盲目重送。

## 先理解資料流

行程內容頁的初始畫面是「載入行程中…」，並以 `aria-busy` 標示讀取。只有 API 確認 404 時才顯示「找不到這份行程」；連線或服務錯誤另外顯示「暫時無法載入行程」，保留返回總覽的連結。

`pages/trip-detail.js` 在取得行程前後各重新讀取會員身分。重新取得焦點時若已換帳號，先清除原標題與私人站點再等待回應；讀取途中登出或換帳號，也不採用前一人的延遲回應。這與後端本人檢查互補，不改 API 或資料庫權限。`tests/trip-detail-loading.test.mjs` 以延遲成功、404、503、換會員與登出六種情境驗證。

瀏覽器 planner → `itineraries-api.js` → API Controller → `MemberItineraries` Service → `ItineraryRepository` → MariaDB。Controller只處理HTTP及DTO；Service組織所有權、交易、版本與可用性；Repository只執行綁參數SQL。`Composition.php`建構子注入依賴。沿用[架構文件](../ARCHITECTURE.md)既有Service Layer／Repository／DTO慣例，沒有PHP HTML View或另一套會員身分系統。

畫面有兩份狀態：`trip`為伺服器已保存版本，`draft`為目前輸入。改名稱、日期、站點時間、備註、上移／下移／移除只改草稿；按「儲存行程」才整份交易保存。景點詳情的加入入口導向planner待確認，選定行程後按「加入並儲存至此行程」。推薦路線GET只預覽，按套用並確認才替換名稱與站點、時間及備註，同一交易保存畫面上的日期。

## 套用路線與日期保存

`TripRouteApplyInput` 驗證 routeId、version 及選填 tripDate。新前端送出畫面日期，後端在同一交易檢查本人、版本、路線與站點可用性，再保存路線內容與日期。明確傳 null 會清除日期，舊呼叫省略 tripDate 則保留資料庫中的日期。驗證、越權或版本衝突失敗時整份保持原狀，前端保留草稿供使用者處理。

`pages/trip-editor.js` 在再次修改名稱、日期、時間或備註時更新未保存訊息，取代上一輪成功提示；已有版本衝突或結果未知警告時保留該警告。API 契約見 OpenAPI 的 TripRouteApply，回歸見 TripInputTest、phase11_integration.py 與 trip-editor-state／trip-editor-status 測試。

## 檔案用途

| 檔案（相對專案根目錄） | 用途 |
| --- | --- |
| backend/config/routes.php | 七個新會員操作；在路由表中排在P0靜態current之後，避免泛用id攔走current。 |
| backend/src/Controllers/MemberItineraryController.php | 集合、單筆、新增、全量更新、刪除、切換、套用的HTTP入口。 |
| backend/src/Services/MemberItineraries.php | 重查本人、鎖會員及行程、版本比較、去重建立、全量保存、套用公開路線。 |
| backend/src/DTO/TripInput.php、TripStopInput.php、TripRouteApplyInput.php | 輸入白名單、UUID／日期／時間／長度、重複景點。順序依items陣列位置。 |
| backend/src/DTO/TripView.php、TripCreated.php | 安全輸出整份行程；建立結果區分新建201與同ID重試200。 |
| backend/src/DTO/Input.php | 共用objects增加可傳容量上限；其他呼叫仍用原100。 |
| backend/src/Repositories/ItineraryRepository.php | 本人集合及站點、建立／保存／切換／刪除；每份行程各自遞增版本。 |
| backend/src/Services/MemberAttractions.php | 成功公開投影及即時景點驗證；批次固定ID次序鎖定，避免每站重讀投影。 |
| backend/src/Services/PublicRecommendedRoutes.php、Controllers/RecommendedRouteController.php、config/routes.php | 公開路線單筆預覽；既有列表不變。 |
| backend/src/Composition.php、backend/phpstan.neon | 組裝與路由品質分析範圍。 |
| frontend/pages/planner.html、assets/css/phase11.css | 保留原型hero、左右欄、編號卡片；補本人選單、頁碼、編輯／確認控制及手機重排。 |
| frontend/assets/js/pages/planner.js | DOM、確認框、欄位錯誤、未保存提醒、地點／路線意圖及登入恢復。 |
| frontend/assets/js/core/trip-editor-state.js | 伺服器／草稿分離、身分前後檢查、409與不確定結果保留、建立去重ID。 |
| frontend/assets/js/components/trip-stop-editor.js | 原型站點卡片、安全文字、時間／備註label及上下移除控制。 |
| frontend/assets/js/api/itineraries-api.js | 沿用共用Cookie／CSRF／API錯誤客戶端，沒有第二套HTTP工具。 |
| frontend/assets/js/core/member-actions.js | 詳情加入導向待確認planner；收藏原流程保持。 |
| frontend/assets/js/core/route-view.js | 公開路線恢復原型套用連結。 |
| frontend/assets/js/public.js | 完整planner由模組處理，舊示範toast／導航不再重複攔截。 |
| backend/resources/openapi.json | 104個操作；新8個API及安全輸出／輸入契約。 |
| backend/tests/phase11_fixture.py | 只建立／清理自有yinghua_test兩會員及既有隔離內容。 |
| backend/tests/phase11_integration.py、phase11_contracts.py、phase11_queries.php | 真HTTP／MariaDB越權並行與持久化、獨立契約、回滾式EXPLAIN。 |
| backend/tests/Unit/TripInputTest.php、frontend/tests/trip-editor-state.test.mjs | 邊界及非同步草稿狀態回歸；member-pages／route-view舊測試同步新行為。 |

## API與資料庫

新增8個操作列於[計畫API表](../archive/PHASE-11-PLAN.md)。集合每頁預設20、最多100；選擇行程會更新本人current。DELETE帶JSON version，成功204沒有JSON；刪目前行程會選下一份，最後一份刪除則回空狀態。所有會員API強制member session；admin Cookie不能代替，memberId不接受客戶端指定。

沿用migration `016_member_itineraries.sql`的`itineraries`／`itinerary_items`，本階段無新表、欄位或migration。`tripDate→trip_date`、`startTime→planned_time`、`note→note`；`sort_order`依陣列順序重排；原有不可用站保留`id`及`snapshot_name`，新增不可用站拒絕。父子同交易，錯誤不留半份。保留軟刪父列及版本，避免刪除後重用舊版本。舊P0目前行程API讀寫同一資料，沒有複製／遷移來源。

E-33：先鎖會員列，再鎖行程／景點；每次修改版本大於同會員全部歷史版本。切換不碰另一會員；舊分頁只送version的P0請求不能誤改新current。POST可選UUID供重試去重，不是使用者要填的業務欄位；同本人已建立ID只載回舊結果，不覆寫。

來源基準：功能規格E15/F15/G15/L15、E14/G14/L14/E24/G24/L24，API草案C21:G24、資料表建議C19:D20；後兩者為D。名稱／日期原型未required，允許空行程。200字名稱、2000字備註、1000站點、64KiB JSON及確認／版本策略為E-33工程邊界，不新增業務必填或時間碰撞限制。

## 環境與操作

PHP 8.5／MariaDB 12.3／Docker沿用現有環境；33表327欄19 migration、68固定HTML、104 API。沒有新env、依賴、容器、公開DB port或正式設定。公開資料仍經成功generation，發布暫時失敗不從私人草稿取資料。查詢證據及索引取捨見驗收，不冒稱大規模壓測。

```powershell
docker compose run --rm --no-deps frontend
docker compose run --rm --no-deps frontend node --test tests/*.test.mjs
docker compose exec -T app-test /var/www/tools/vendor/bin/phpunit -c phpunit.xml
docker compose exec -T app-test /var/www/tools/vendor/bin/phpstan analyse -c phpstan.neon --no-progress
python -X utf8 backend/tests/phase11_fixture.py
python -X utf8 backend/tests/phase11_contracts.py --dependency-path .cache/validation/python
docker compose exec -T app-test php tests/phase11_queries.php
python -X utf8 backend/tests/phase11_fixture.py --cleanup
```

先準備fixture再執行整合；整合會清自有兩會員行程，勿與同fixture的Browser同時操作。測試密碼／manifest／截圖只放被忽略artifacts，測後撤銷session、停用自有帳號並清理內容，不改真實帳號。401保留同本人草稿、重新驗證後再由本人操作；更換會員會清私人草稿。409／結果不確定不自動重送，重新載入先確認捨棄。

## 新增行程的連線失敗重試

總覽的新增動作在同一頁生命週期內沿用一個請求用 UUID。若後端已建立但回應遺失，再按新增仍送同一個 ID，後端回傳已建立的本人行程，避免重複空行程。切換登入者後清除待確認識別；此防護不跨重新整理頁面保存。既有 API／資料表不變。

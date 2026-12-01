# 共用導覽、表單與無障礙閱讀指南

本文件說明目前程式與驗證入口。當輪結果及未確認項目集中在 [CHANGELOG](../CHANGELOG.md)，完整範圍見 [驗收計畫](../ACCEPTANCE-PLAN.md)。archive的歷史結果不能代替現行版本證據。

## 檔案與責任

| 檔案 | 用途 |
| --- | --- |
| `frontend/assets/js/core/ui.js` | 手機選單、頁面返回通知、toast及表單錯誤共用處理 |
| `frontend/assets/js/components/dialog.js` | 原生確認框、取消初始焦點、首尾Tab循環、Escape與焦點返回 |
| `frontend/assets/js/components/session-prompt.js` | 登入預警、到期、重新登入、錯誤摘要與草稿保留 |
| `frontend/assets/css/style.css` | 原型版型、焦點、搜尋與回頂圖示置中 |
| `frontend/assets/css/states.css` | API狀態、錯誤、載入及必要對比覆寫 |
| `frontend/scripts/language-passages.mjs` | 建置與發布共用的已核對英文片段標記，未知內容不推定語言 |

## 導覽與焦點

`initializeMenus()`由前端入口呼叫，以WeakSet避免會員區更新時重複綁定。公開`.menu-toggle`及後台`.admin-mobile-menu`共用狀態管理。手機關閉選單使用inert略過不可見連結，開啟與桌面斷點解除inert，aria-expanded反映狀態。

Escape在焦點位於選單內時返回開關。跳至主內容連結將焦點帶到main。確認框首尾Tab攔截只作用於當次開框，關閉清除監聽並返回觸發點。

Session提示將帳號與說明關聯到標題，模式轉換時聚焦訊息。登入失敗聚焦錯誤摘要，下一個Tab進密碼欄。未保存草稿留在記憶體，不自動重新提交。

## 對比與顯示

`states.css`以`.stat-card small`使用現有muted色，`.split-index span`使用深色區域的淺文字色，維持原型尺寸與間距。對比須核對實際前景、背景、透明度、字級及字重。

照片與漸層文字需要核對遮罩及文字位置。純色DOM探針排除項不得計為通過。原生200%／400%縮放需保存瀏覽器縮放證據，320px viewport測試另外記錄。

## 驗證入口

專案根目錄可執行 `python -X utf8 backend/tests/aa_checklist.py`。先啟動及發布隔離站 `localhost:8081`。腳本使用 Playwright Chromium，Windows 亦可設定 `$env:AA_BROWSER_CHANNEL = 'msedge'` 使用既有 Edge。入口建立一次性測試資料並在結束後清理。

`artifacts/aa-checklist/report.json` 記錄九項狀態、固定頁與從列表連入的發布詳情在 1280／320 CSS 像素的無障礙樹、圖片名稱、閱讀順序、語言及欄位資料。附加 JSON 檔路徑可讀入人工複核證據。格式如 `{"1.1.1":{"result":"pass","evidence":"本版圖片與讀屏對照紀錄的位置"}}`，發現問題填 `fail`。退出碼 1 表示有問題或採證失敗，2 表示仍需複核，0 表示所有列都有通過證據。每次建置應使用該版的複核資料。主入口一併執行以下兩種實測。

- `aa-native-zoom.mjs` 用隔離 Chromium 的暫時擴充套件設定真正的 200%／400% 縮放，操作搜尋、登入、行程儲存及後台表單，輸出 `native-zoom.json` 和畫面。
- `aa-image-contrast.mjs` 比較同位置顯示／隱藏字形的兩張截圖，使用字形覆蓋的實際背景計算對比，輸出 `image-contrast.json`。逐頁 axe 掃描的違規和無法自判項目另記於 `report.json`。

`menu-state.test.mjs`、`dialog-keyboard.test.mjs`、`session-prompt.test.mjs`及`language-passages.test.mjs`驗證共用行為。Docker測試通過後另以真實Browser操作。

```sh
docker compose run --rm --no-deps frontend npm test
docker compose run --rm --no-deps frontend npm run format:check
docker compose run --rm --no-deps frontend
```

修改來源後重新建置，公開靜態頁另走內容發布，確認HTML引用的新資產版本。隔離Firefox／Orca的啟停及證據收集見 [隔離無障礙工具](isolated-accessibility.md)，結束後停止隔離讀屏。

## 欄位錯誤與既有說明

`formErrors()`在欄位原有aria-describedby後追加本次錯誤提示ID。`clearFieldErrors()`先記錄本次.field-error的ID，移除提示及aria-invalid時只刪除這些關聯，保留電話格式等原始說明。一般input及data-field-name複合欄位使用相同規則。

`field-error-descriptions.test.mjs`驗證重複報錯、清除、焦點、原有多個說明及沒有原說明的情況。admin-state與attraction-form的DOM替身提供對應的getAttribute及複合selector行為，避免把替身缺少瀏覽器API誤判為產品錯誤。

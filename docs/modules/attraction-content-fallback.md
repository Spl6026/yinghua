# 景點摘要摘錄與 Google 匯入

## 目前行為

- 人工已填的列表摘要與景點介紹保持原樣。
- 後台確認 Google 候選「帶入欄位」時，兩欄各自判斷：空白才帶入 editorialSummary，Google 沒有簡介則留空。超過既有欄位容量不截斷原文，留空並提示；按儲存才保存。內容使用及保存仍須具備相應授權。
- 公開列表的摘要若空白、但網站介紹有內容，顯示介紹的120個Unicode字元摘錄；只影響顯示，不回寫管理資料。
- 景點介紹空白時維持「尚未提供景點介紹」，不再於公開頁即時請求 Google，不另外插入 Google 原文參考框。

## 閱讀路徑

| 檔案 | 責任 |
| --- | --- |
| [place-candidate.js](../../frontend/assets/js/core/place-candidate.js) | 確認候選後逐欄補空白；人工既有文字優先 |
| [attraction-form.js](../../frontend/assets/js/pages/attraction-form.js)／[place-reference.js](../../frontend/assets/js/components/place-reference.js) | 候選確認、來源提示與一般保存流程 |
| [GooglePlaceMapper.php](../../backend/src/Adapters/GooglePlaceMapper.php)／[MapResolver.php](../../backend/src/Services/MapResolver.php) | 現行地圖解析與候選資料；仍會回傳可用的 Google 簡介 |
| [AttractionContentPolicy.php](../../backend/src/Policies/AttractionContentPolicy.php)／[AttractionContent.php](../../backend/src/DTO/AttractionContent.php) | 自填優先與網站介紹摘錄，不負責外部請求 |
| [Attraction.php](../../backend/src/DTO/Attraction.php) | 公開輸出提供顯示值、authoredContent與contentSource |

舊的 content-preview 與 google-summary HTTP 路由、專用服務及外部請求鎖已移除，OpenAPI不再列出。來源說明只有 authored、description-excerpt及empty，不再產生google-pending。既有Google匯入、金鑰與地點關聯不變，無新環境設定或資料表變更。

## 驗證入口

[AttractionContentTest.php](../../backend/tests/Unit/AttractionContentTest.php) 驗證自填優先、Unicode摘錄與空白；[place-candidate.test.mjs](../../frontend/tests/place-candidate.test.mjs) 驗匯入補空白及已填內容保留；[content_fallback_integration.py](../../backend/tests/content_fallback_integration.py) 驗真API／MariaDB保存、公開摘錄、退場路由404及現行保存的CSRF／Origin拒絕。

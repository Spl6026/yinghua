# cPanel 共用主機部署

專案根目錄的 releases/<版本>/ 是可直接上傳的版本，內含兩個同層目錄。將 public_html 的內容放進網域的文件根目錄（含隱藏檔 .htaccess），將 yinghua-private 放在文件根目錄旁邊。請先用測試子網域與空的文件根目錄驗收。既有站台切換前請備份檔案與資料庫。

固定頁面（例如 login.html、admin/login.html）由 Web Server 直接提供。瀏覽器透過 /api/ 呼叫獨立 PHP 入口。首頁、景點與消息等後台管理內容在發布時產生 HTML，由公開入口讀取當前版本。

## 主機條件

PHP 8.5（網頁與 CLI 使用同版）、DOM HTML5、mbstring、gd、pdo_mysql、MariaDB 相容的資料表／trigger 權限。Apache 或相容 Web Server 須允許 .htaccess、RewriteRule、Header、Options。PHP 需可使用 同目錄 rename 和 flock，PHP CLI 排程可選用。確認 HTTPS 已啟用。Node 和 Docker 只用於開發，不用上傳。

## 初次設定

1. 以 cPanel 建立資料庫及限定該庫的帳號，保留主機指定的帳號前綴。複製私有目錄中的 environment.example.php 為 environment.php。填妥正式 HTTPS origin、資料庫、SMTP 和需要的 Google Places 設定。APP_KEY 使用至少 32 個隨機字元，升級時沿用。限制設定檔只讓帳號與其 PHP 程序讀取。
2. 確認 PHP 可寫入 yinghua-private/storage/media 和 storage/publication。請保留這兩個目錄及 environment.php，升級時不可用空目錄覆蓋。
3. 初次安裝請在 phpMyAdmin 左側選取剛建立的空資料庫，按「匯入」，選擇發行目錄中的 `yinghua-private/empty-database.sql`，使用 UTF-8 執行。此檔只供空庫初始化，已有資料的版本升級請執行 db:migrate。匯入完成後，資料表和基礎權限已建立。

   在 cPanel Terminal 切換至 yinghua-private，以下 php 必須是該站 PHP 8.5 CLI（絕對路徑請查主機商）。若帳號只能上傳，由主機管理人員執行一次性命令。

```sh
php -d auto_prepend_file="$PWD/environment.php" backend/bin/console.php admin:init
php -d auto_prepend_file="$PWD/environment.php" backend/bin/console.php content:publish
php -d auto_prepend_file="$PWD/environment.php" backend/bin/readiness.php public
```

固定管理員初始化時依終端提示輸入 Email、密碼並再次確認。用自己的資料庫初次發布，發布目錄沒有會員、編輯內容或正式帳密。

4. 公開頁與內容 API 在第一次到期讀取時會檢查並同步發布，同時到站者共用發布鎖。也可用 cPanel Cron Jobs 預先定期執行以下命令，將路徑換成主機實際位置。編輯後會立即嘗試發布。預約上下架隨排程生效；若方案只能每分鐘執行，可能延後約一個排程週期，請在上線前確認可接受的時間。

```sh
/path/to/php -d auto_prepend_file=/home/ACCOUNT/yinghua-private/environment.php /home/ACCOUNT/yinghua-private/backend/bin/console.php content:tick
```

5. 以正式設定核對首頁、登入、後台新增與下架、媒體預覽、典藏網址轉址、站內搜尋、發信和 sitemap。草稿圖片與私有資料夾應無法透過公開網址取得。初次上線的正式外部服務仍需業主端驗收。

## 開發機重新製作

以 backend/composer.lock 安裝正式依賴（composer install --no-dev），執行 python scripts/operations/build-cpanel.py --vendor 路徑。可加 --origin https://正式網域，預設由正式設定提供網址。每個版本獨立輸出在專案根目錄 releases/，直接上傳兩個目錄。固定頁、第三方 PHP 依賴和瀏覽器資產皆已包含。

指定 `--origin` 時，`.htaccess` 會加入 HTTP 轉 HTTPS 的規則，`/.well-known/` 除外，讓憑證可以自動更新。未指定網域的通用版本不含這條規則。

### releases 與原始碼的關係

releases/ 是產出物，不進 Git，也不直接修改。所有修正都先改 `backend/`、`frontend/` 或 `deploy/cpanel/`，再重新產生：

- `backend/` 的程式、設定與資料庫遷移複製到 `yinghua-private/backend`。
- `frontend/` 建置後，瀏覽器資產與登入、會員、後台等固定頁放進 `public_html`，公開頁的頁殼放進 `yinghua-private/fixed`，由 PHP 填入內容。
- `deploy/cpanel/` 提供 `.htaccess`、PHP 入口、設定範例與空資料庫。

更新包只含主機需要更換的檔案，不含 `environment.php`、`storage/`、第三方套件與初始化資料庫。以主機目前版本的提交為基準產生：

```sh
python scripts/operations/build-cpanel.py --vendor <vendor 路徑> --origin https://正式網域 --since <主機版本的提交>
```

前端一有變動，更新包就附上全部 JS、CSS、固定頁與頁殼，必須整包上傳。JS 互相引用時帶有版本號，只換幾個檔案會讓同一個模組重複載入。資料庫遷移與刪除的檔案須另行處理。若在主機上直接改過檔案，須把同樣的修改補回原始碼，否則下次上傳完整版本會被覆蓋。

若先前匯入中斷，先在 phpMyAdmin 的「結構」確認資料表數量。只將初始化檔匯入空庫；已有資料表時，先確認來源或改用新建的空庫，不要在原庫重複執行。

開發機回歸測試：啟動本機 Docker app，使用含景點、電影、消息及優惠的本機公開快照，執行 `python scripts/operations/test-cpanel-publication.py <正式 vendor 路徑>`。測試在獨立容器與發布目錄比對空清單、週期、舊網址及錯誤頁。

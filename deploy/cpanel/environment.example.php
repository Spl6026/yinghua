<?php

declare(strict_types=1);

// 請複製為 environment.php，僅放在 public_html 外；網頁與 CLI 共用相同設定。
foreach ([
    'PUBLICATION_ENGINE' => 'php',
    'APP_ENV' => 'production',
    'APP_URL' => 'https://your-domain.invalid',
    'SESSION_SECURE' => 'true',
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_DATABASE' => '',
    'DB_USERNAME' => '',
    'DB_PASSWORD' => '',
    'APP_KEY' => '',
    'SMTP_HOST' => '',
    'SMTP_PORT' => '587',
    'SMTP_ENCRYPTION' => 'tls',
    'SMTP_USERNAME' => '',
    'SMTP_PASSWORD' => '',
    'MAIL_FROM_ADDRESS' => '',
    'MAIL_FROM_NAME' => '映畫竹塹',
    'GOOGLE_PLACES_API_KEY' => '',
    'MEDIA_PATH' => __DIR__ . '/storage/media',
    'PUBLICATION_PATH' => __DIR__ . '/storage/publication',
    'FRONTEND_SOURCE_PATH' => __DIR__ . '/frontend',
] as $name => $value) {
    putenv($name . '=' . $value);
}
putenv('APP_VERSION=' . trim(file_get_contents(__DIR__ . '/version.txt')));

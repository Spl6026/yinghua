<?php

declare(strict_types=1);

$private = dirname(__DIR__, 2) . '/yinghua-private';
unset($_SERVER['HTTP_X_ORIGINAL_URI']);
require $private . '/environment.php';
require_once $private . '/backend/vendor/autoload.php';
$path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
if (in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET', 'HEAD'], true)
    && is_string($path) && preg_match('~^/api/v1/(?:home|films|news|offers|attractions|search|routes|museum|site-settings/public|publication)(?:/|$)~D', $path)) {
    try {
        require $private . '/refresh-publication.php';
        refreshPublicationIfDue(new \Yinghua\Config());
    } catch (Throwable $error) {
        error_log('cPanel publication refresh: ' . get_class($error));
        http_response_code(503);
        header('Cache-Control: no-store');
        header('Content-Type: application/json; charset=utf-8');
        echo '{"message":"公開內容更新中，請稍後再試。"}';
        return;
    }
}
require $private . '/backend/public/index.php';

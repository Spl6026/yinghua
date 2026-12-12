<?php

declare(strict_types=1);

use Yinghua\Composition;
use Yinghua\Config;
use Yinghua\Http\Request;

$private = dirname(__DIR__) . '/yinghua-private';
header('Cache-Control: no-store');
try {
    require $private . '/environment.php';
    require $private . '/backend/vendor/autoload.php';
    require $private . '/refresh-publication.php';
    $config = new Config();
    $origin = $config->origin();
    $uri = $_SERVER['REQUEST_URI'] ?? '/';
    $path = parse_url($uri, PHP_URL_PATH);
    if (!is_string($path) || !str_starts_with($path, '/') || str_starts_with($path, '//')) {
        http_response_code(400);
        return;
    }
    unset($_SERVER['HTTP_X_ORIGINAL_URI']);
    if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
        header('Allow: GET, HEAD', true, 405);
        return;
    }
    $head = $_SERVER['REQUEST_METHOD'] === 'HEAD';
    $authority = substr($origin, strpos($origin, '://') + 3);
    if (strcasecmp($_SERVER['HTTP_HOST'] ?? '', $authority) !== 0
        || (str_starts_with($origin, 'https://') && !in_array(strtolower((string) ($_SERVER['HTTPS'] ?? '')), ['on','1'], true))) {
        header('Location: ' . $origin . $uri, true, 302);
        return;
    }
    $dist = $private . '/fixed';
    $path = $path === '/' ? '/index.html' : $path;
    $type = 'text/html; charset=UTF-8';
    $internal = static function (string $endpoint) use ($uri, $config) {
        $_SERVER['HTTP_X_ORIGINAL_URI'] = $uri;
        $_SERVER['REQUEST_URI'] = '/api/v1/' . $endpoint;
        $_SERVER['REQUEST_METHOD'] = 'GET';
        return (new Composition($config))->kernel()->handle(Request::capture());
    };
    $notFound = static function () use ($dist, $head): void {
        http_response_code(404);
        header('Content-Type: text/html; charset=UTF-8');
        if (!$head) {
            readfile($dist . '/404.html');
        }
    };
    $resolveDetail = static function (string $module) use ($internal, $notFound, $head): void {
        $response = $internal($module . '/resolve-url');
        if ($response->status === 404) {
            $notFound();
            return;
        }
        $response->emit(bin2hex(random_bytes(16)), $head);
    };
    if (preg_match('~^/media/([a-f0-9-]{36}\.(jpg|png|webp))$~D', $path, $m)) {
        $gate = $internal('admin/media/access');
        if ($gate->status !== 204) {
            http_response_code($gate->status >= 500 ? 503 : 404);
            return;
        }
        $file = $config->mediaPath() . '/' . $m[1];
        $type = 'image/' . ($m[2] === 'jpg' ? 'jpeg' : $m[2]);
    } elseif (preg_match('~^/(?:[a-z0-9-]+/)?[a-z0-9-]+\.html$|^/(?:robots\.txt|sitemap(?:-[1-9][0-9]*)?\.xml)$~D', $path)) {
        $aliases = ['place' => 'attractions', 'film' => 'films', 'news' => 'news', 'offer' => 'offers'];
        if (preg_match('~^/(place|film|news|offer)-detail\.html$~D', $path, $m)) {
            refreshPublicationIfDue($config);
            $resolveDetail($aliases[$m[1]]);
            return;
        }
        if ($path === '/404.html') {
            $notFound();
            return;
        }
        $shell = in_array($path, require $private . '/shells.php', true);
        if ($shell && in_array($path, ['/planner.html', '/favorites.html', '/change-password.html'], true)
            && empty($_COOKIE['spl_member_session']) && empty($_SERVER['QUERY_STRING'])) {
            header('Location: /login.html?returnTo=' . rawurlencode($path), true, 302);
            return;
        }
        $file = $dist . $path;
        if (!$shell) {
            refreshPublicationIfDue($config);
            $published = \Yinghua\Adapters\PhpContentRenderer::activeDirectory($config->string('PUBLICATION_PATH'));
            $file = $published . $path;
            if ($internal('publication/access')->status !== 204) {
                http_response_code(503);
                if (!$head && $path === '/index.html') {
                    readfile($dist . '/home-unavailable.response');
                }
                return;
            }
            if (preg_match('~^/(events|activities|city-news|offers)\.html$~D', $path, $m)) {
                $page = $_GET['page'] ?? '1';
                $category = match ($m[1]) {
                    'activities' => 'event', 'city-news' => 'city', 'offers' => 'active',
                    default => ($_GET['type'] ?? '') ?: 'all',
                };
                if (!is_string($page) || !preg_match('/^[1-9][0-9]{0,4}$/D', $page)
                    || !in_array($category, ['all', 'event', 'city', 'active'], true)) {
                    $notFound();
                    return;
                }
                $file = "$published/_content_pages/$m[1]/$category/$page.html";
            }
            if (!is_file($file) && preg_match('~^/(places|films|news|offers)/~', $path, $m)) {
                $module = $m[1] === 'places' ? 'attractions' : $m[1];
                $resolveDetail($module);
                return;
            }
            $type = match (pathinfo($path, PATHINFO_EXTENSION)) {
                'xml' => 'application/xml', 'txt' => 'text/plain; charset=UTF-8', default => $type,
            };
            header('Cache-Control: no-cache');
        }
    } else {
        $notFound();
        return;
    }
    if (!is_file($file)) {
        $notFound();
        return;
    }
    header('Content-Type: ' . $type);
    if (!$head) {
        if (isset($shell) && $shell) {
            $html = file_get_contents($file);
            if ($html === false) {
                throw new RuntimeException('Missing page.');
            }
            echo str_replace('https://cpanel-build.invalid', htmlspecialchars($origin, ENT_QUOTES, 'UTF-8'), $html);
        } else {
            readfile($file);
        }
    }
} catch (Throwable $error) {
    error_log('cPanel request failure: ' . get_class($error));
    http_response_code(503);
}

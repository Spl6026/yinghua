<?php

declare(strict_types=1);

// 僅供開發機驗收：使用獨立暫存發布目錄，不更動資料庫。
use Yinghua\Adapters\PhpContentRenderer;
use Yinghua\Config;

[$script, $private, $fixture] = $argv;
require $private . '/backend/vendor/autoload.php';
$directory = sys_get_temp_dir() . '/cpanel-publication-' . bin2hex(random_bytes(8));
mkdir($directory, 0700);
putenv('FRONTEND_SOURCE_PATH=' . $private . '/frontend');
putenv('PUBLICATION_PATH=' . $directory);
$renderer = new PhpContentRenderer(new Config());
$check = static function (bool $ok, string $label): void {
    if (!$ok) {
        throw new RuntimeException($label);
    }
};
try {
    $snapshot = json_decode(file_get_contents($fixture), true, 512, JSON_THROW_ON_ERROR);
    $post = ['id' => 'cpanel-qa', 'slug' => 'cpanel-qa', 'type' => 'city', 'title' => '第一版消息',
        'summary' => '驗收', 'body' => '<p>內文</p>', 'publishAt' => '2026-12-01T00:00:00+00:00'];
    $publish = static function (array $data) use ($renderer): void {
        $data['generation'] = hash('sha256', serialize($data));
        $renderer->exclusive(static fn() => $renderer->render($data));
    };
    $detail = static fn() => PhpContentRenderer::activeDirectory($directory) . '/news/cpanel-qa.html';
    $snapshot['news'][] = $post;
    $key = array_key_last($snapshot['news']);
    $publish($snapshot);
    $check($renderer->filesComplete() && str_contains(file_get_contents($detail()), '第一版消息'), 'first release');
    $snapshot['news'][$key]['title'] = '第二版消息';
    $publish($snapshot);
    $check(str_contains(file_get_contents($detail()), '第二版消息'), 'edit');
    $stable = file_get_contents($directory . '/active-version');
    $broken = $snapshot;
    $broken['news'][$key]['slug'] = 'invalid slug';
    try {
        $publish($broken);
        throw new LogicException('invalid candidate accepted');
    } catch (RuntimeException) {
        $check(file_get_contents($directory . '/active-version') === $stable, 'rollback');
    }
    unset($snapshot['news'][$key]);
    $publish($snapshot);
    $check(!is_file($detail()) && $renderer->filesComplete(), 'unpublish');
    echo "PHP-only publication: publish, edit, rollback and unpublish passed.\n";
} finally {
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($directory, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $file) {
        $file->isLink() || !$file->isDir() ? unlink($file->getPathname()) : rmdir($file->getPathname());
    }
    rmdir($directory);
}

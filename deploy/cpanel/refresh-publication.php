<?php

declare(strict_types=1);

use Yinghua\Adapters\PhpContentRenderer;
use Yinghua\Composition;
use Yinghua\Config;

function refreshPublicationIfDue(Config $config): void
{
    $base = $config->string('PUBLICATION_PATH');
    $isDue = static function () use ($base): bool {
        clearstatcache();
        $marker = PhpContentRenderer::activeDirectory($base) . '/.refresh-at';
        return !is_file($marker) || (int) file_get_contents($marker) <= time();
    };
    if (!$isDue()) {
        return;
    }
    $publication = (new Composition($config))->publication();
    $publication->exclusive(static function () use ($isDue, $publication): void {
        // 其他訪客可能已在我們等候發布鎖時更新完成。
        if ($isDue() && !$publication->synchronize()) {
            throw new RuntimeException('Publication refresh failed.');
        }
    });
}

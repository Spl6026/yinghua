<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;
use Throwable;
use Yinghua\Support\Json;

/** 完整寫入新版本後才切換指標，失敗時訪客仍能讀取上一版。
 * @phpstan-import-type Snapshot from PhpPublicationViews
 */
final class PhpContentRenderer extends FileContentRenderer
{
    // 共用主機可能停用符號連結；指標與新版本在同一檔案系統中切換。
    public static function activeDirectory(string $base): string
    {
        $pointer = $base . '/active-version';
        $name = is_file($pointer) ? file_get_contents($pointer) : false;
        if ($name === false || !preg_match('/^[a-f0-9]{64}-[a-f0-9]{16}$/D', $name)) {
            return $base . '/generations/unpublished';
        }
        return $base . '/generations/' . $name;
    }

    protected function currentDirectory(): string
    {
        return self::activeDirectory($this->config->string('PUBLICATION_PATH'));
    }

    /** 由頁殼與產頁程式的內容算出版本；只更新其中一個檔案，下次同步也會重新產生頁面。 */
    public function version(): string
    {
        $shells = dirname($this->config->frontendSourcePath()) . '/fixed';
        $files = [...glob($shells . '/*.html') ?: [], ...glob(__DIR__ . '/Php*.php') ?: []];
        $digest = hash_init('sha256');
        foreach ($files as $file) {
            $content = file_get_contents($file);
            if ($content === false) {
                throw new RuntimeException('Cannot read publication source.');
            }
            hash_update($digest, basename($file) . "\0" . strlen($content) . "\0" . $content);
        }
        if (!is_file($shells . '/index.html')) {
            throw new RuntimeException('Missing built pages.');
        }

        return hash_final($digest);
    }

    public function render(array $snapshot): void
    {
        $base = $this->config->string('PUBLICATION_PATH');
        $versions = $base . '/generations';
        $generation = $snapshot['generation'] ?? null;
        if (!is_string($generation) || !preg_match('/^[a-f0-9]{64}$/D', $generation)) {
            throw new RuntimeException('Invalid publication version.');
        }
        if (($this->current()['generation'] ?? null) === $generation && $this->filesComplete()) {
            return;
        }
        $name = $generation . '-' . bin2hex(random_bytes(8));
        $root = $versions . '/' . $name;
        if (!mkdir($root, 0755, true)) {
            throw new RuntimeException('Cannot create publication.');
        }
        $temporary = $base . '/.current-' . $name;
        try {
            $files = [];
            $pages = new PhpPublicationPages($this->config->frontendSourcePath());
            /** @var Snapshot $projection 由 PublicationSnapshotBuilder 的公開投影提供。 */
            $projection = $snapshot;
            foreach ($pages->generate($projection) as $path => $html) {
                if (!preg_match('~^(?:[a-z0-9_-]+/)*[a-z0-9-]+\.(?:html|xml|txt)$~D', $path)) {
                    throw new RuntimeException('Invalid public file.');
                }
                $target = $root . '/' . $path;
                if (!is_dir(dirname($target)) && !mkdir(dirname($target), 0755, true)) {
                    throw new RuntimeException('Cannot create publication directory.');
                }
                self::write($target, $html);
                $files[$path] = strlen($html);
            }
            $manifest = Json::encode($files);
            self::write($root . '/.files.json', $manifest);
            self::write($root . '/.snapshot.json', Json::encode([...$snapshot, 'filesChecksum' => hash('sha256', $manifest)]));
            $nextRefreshAt = $snapshot['nextRefreshAt'] ?? null;
            self::write($root . '/.refresh-at', is_int($nextRefreshAt) ? (string) $nextRefreshAt : '0');
            self::write($temporary, $name);
            if (!rename($temporary, $base . '/active-version')) {
                throw new RuntimeException('Cannot activate publication.');
            }
        } catch (Throwable $error) {
            if (is_file($temporary)) {
                unlink($temporary);
            }
            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $file) {
                /** @var \SplFileInfo $file */
                $file->isDir() ? rmdir($file->getPathname()) : unlink($file->getPathname());
            }
            rmdir($root);
            throw $error;
        }
    }

    private static function write(string $path, string $content): void
    {
        if (file_put_contents($path, $content) !== strlen($content)) {
            throw new RuntimeException('Incomplete publication write.');
        }
    }
}

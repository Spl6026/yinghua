<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use Closure;
use RuntimeException;
use Yinghua\Config;
use Yinghua\Contracts\ContentRenderer;

/** 發布器共用鎖定、快照讀取、完整性檢查；每種部署方式各自產生檔案。 */
abstract class FileContentRenderer implements ContentRenderer
{
    protected readonly string $directory;

    public function __construct(protected readonly Config $config)
    {
        $this->directory = $config->string('PUBLICATION_PATH', '/var/www/publication');
    }

    public static function forDeployment(Config $config): ContentRenderer
    {
        return match ($config->string('PUBLICATION_ENGINE', 'node')) {
            'php' => new PhpContentRenderer($config),
            'node' => new NodeContentRenderer($config),
            default => throw new RuntimeException('Unsupported publication engine.'),
        };
    }

    protected function currentDirectory(): string
    {
        return $this->directory . '/current';
    }

    /** 只在巡檢與排程時檢查產物，避免每個公開 API 請求都掃描檔案。 */
    public function filesComplete(): bool
    {
        clearstatcache(true);
        $root = realpath($this->currentDirectory());
        if ($root === false || !is_file($root . '/.files.json')) {
            return false;
        }
        $manifest = file_get_contents($root . '/.files.json');
        $snapshot = is_file($root . '/.snapshot.json') ? file_get_contents($root . '/.snapshot.json') : false;
        $data = is_string($snapshot) ? json_decode($snapshot, true) : null;
        if (!is_array($data) || $manifest === false || ($data['filesChecksum'] ?? null) !== hash('sha256', $manifest)) {
            return false;
        }
        $files = json_decode($manifest, true);
        if (!is_array($files) || !isset($files['index.html'], $files['robots.txt'])) {
            return false;
        }
        foreach ($files as $path => $size) {
            if (!is_string($path) || !is_int($size) || !is_file($root . '/' . $path) || filesize($root . '/' . $path) !== $size) {
                return false;
            }
        }
        return true;
    }

    /** @return array<string,mixed>|null */
    public function current(): ?array
    {
        // 發布可能由另一個程序完成，讀取前先清除 FPM 的路徑快取。
        clearstatcache(true);
        $path = $this->currentDirectory() . '/.snapshot.json';
        if (!is_file($path)) {
            return null;
        }
        $data = file_get_contents($path);
        if ($data === false) {
            throw new RuntimeException('Cannot read publication.');
        }
        $value = json_decode($data, true, 128, JSON_THROW_ON_ERROR);
        if (!is_array($value)) {
            throw new RuntimeException('Invalid publication.');
        }
        $result = [];
        foreach ($value as $key => $entry) {
            if (is_string($key)) {
                $result[$key] = $entry;
            }
        }

        return $result;
    }

    /** @template T
     * @param Closure():T $callback
     * @return T
     */
    public function exclusive(Closure $callback): mixed
    {
        $lock = fopen($this->directory . '/.publish.lock', 'c');
        if ($lock === false) {
            throw new RuntimeException('Cannot acquire publication lock.');
        }
        try {
            $deadline = microtime(true) + 5;
            do {
                if (flock($lock, LOCK_EX | LOCK_NB)) {
                    return $callback();
                }
                usleep(20000);
            } while (microtime(true) < $deadline);
            throw new RuntimeException('Publication is busy.');
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}

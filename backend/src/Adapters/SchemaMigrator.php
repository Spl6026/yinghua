<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use RuntimeException;
use Yinghua\Repositories\Database;
use Yinghua\Repositories\Row;

class SchemaMigrator
{
    public function __construct(private readonly Database $database) {}

    public function migrate(string $directory): void
    {
        $files = glob($directory . '/*.sql');
        if (!$files) {
            throw new RuntimeException('No SQL migrations found in ' . $directory);
        }
        $this->database->pdo->exec(
            'CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(100) PRIMARY KEY,checksum CHAR(64) NOT NULL,applied_statements INT UNSIGNED NOT NULL DEFAULT 0,applied_at DATETIME NULL) ENGINE=InnoDB',
        );
        $lock = $this->database->row("SELECT GET_LOCK(CONCAT(DATABASE(),':migration'),10) AS acquired");
        if ((new Row($lock ?? []))->integer('acquired') !== 1) {
            throw new RuntimeException('Another migration is running.');
        }
        try {
            foreach ($files as $file) {
                $this->apply($file);
            }
        } finally {
            $this->database->row("SELECT RELEASE_LOCK(CONCAT(DATABASE(),':migration')) AS released");
        }
    }

    private function apply(string $file): void
    {
        $sql = file_get_contents($file);
        if ($sql === false) {
            throw new RuntimeException('Cannot read migration.');
        }
        $version = basename($file);
        // 先檢查整份檔案，再記錄版本；避免漏寫分隔標記時跳過 SQL 卻顯示成功。
        $parts = preg_split('/^-- @statement[^\S\r\n]*\r?$/m', $sql);
        if ($parts === false || count($parts) < 2 || self::hasSql(array_shift($parts))) {
            throw new RuntimeException('Missing or misplaced -- @statement in ' . $version);
        }
        foreach ($parts as $statement) {
            if (!self::hasSql($statement)) {
                throw new RuntimeException('Empty migration statement in ' . $version);
            }
        }
        $checksum = MigrationChecksum::canonical($sql);
        $record = $this->database->row('SELECT * FROM schema_migrations WHERE version=:version', ['version' => $version]);
        if ($record !== null && !MigrationChecksum::matches($sql, (new Row($record))->string('checksum'))) {
            throw new RuntimeException('Migration checksum changed: ' . $version);
        }
        $this->database->execute(
            'INSERT IGNORE INTO schema_migrations (version,checksum) VALUES (:version,:checksum)',
            ['version' => $version, 'checksum' => $checksum],
        );
        $done = $record === null ? 0 : (new Row($record))->integer('applied_statements');
        foreach ($parts as $index => $statement) {
            if ($index < $done) {
                continue;
            }
            // MariaDB 的 DDL 會自動提交、無法包進交易，所以靠冪等 DDL 加上進度紀錄，讓中斷後能重跑。
            $this->database->pdo->exec(trim($statement));
            $this->database->execute(
                'UPDATE schema_migrations SET applied_statements=:done WHERE version=:version',
                ['done' => $index + 1, 'version' => $version],
            );
        }
        $this->database->execute(
            'UPDATE schema_migrations SET applied_at=COALESCE(applied_at,UTC_TIMESTAMP()) WHERE version=:version',
            ['version' => $version],
        );
    }

    private static function hasSql(string $section): bool
    {
        // MariaDB 的版本條件註解可能執行 SQL，不能當作普通檔頭註解略過。
        return preg_match('~\A(?:\s|;|--(?=\s|$)[^\r\n]*|\#[^\r\n]*|/\*(?![!+]|M!)[\s\S]*?\*/)*\z~i', $section) !== 1;
    }
}

<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

/** Git 在 Windows 與 Linux 檢出時可能轉換行尾；既有紀錄保留，仍核對完整 SQL 內容。 */
final class MigrationChecksum
{
    public static function canonical(string $sql): string
    {
        return hash('sha256', str_replace("\r\n", "\n", $sql));
    }

    public static function matches(string $sql, string $stored): bool
    {
        $lf = str_replace("\r\n", "\n", $sql);
        return self::canonical($lf) === $stored || hash('sha256', $sql) === $stored
            || hash('sha256', str_replace("\n", "\r\n", $lf)) === $stored;
    }
}

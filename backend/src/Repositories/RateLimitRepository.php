<?php

declare(strict_types=1);

namespace Yinghua\Repositories;

use Yinghua\Support\UtcDateTime;

class RateLimitRepository
{
    public function __construct(private readonly Database $database) {}

    public function hit(string $scope, string $key, int $start, int $expires): int
    {
        // 由 MariaDB 以 INSERT／UPDATE 原子累加，不依賴單一 FPM process 的記憶體計數器。
        $parameters = ['scope' => $scope, 'key' => $key, 'start' => $start];
        $this->database->execute(
            'INSERT INTO auth_rate_limits (scope,bucket_key,window_start,expires_at) VALUES (:scope,:key,:start,:expires) ON DUPLICATE KEY UPDATE attempt_count=attempt_count+1',
            [...$parameters, 'expires' => UtcDateTime::sql($expires)],
        );
        $row = $this->database->row(
            'SELECT attempt_count FROM auth_rate_limits WHERE scope=:scope AND bucket_key=:key AND window_start=:start',
            $parameters,
        );

        return (new Row($row ?? []))->integer('attempt_count');
    }

    /** 在登入交易內保留同一組帳號與來源的順序，讓並行請求無法同時通過第五次檢查。 */
    public function lockLogin(string $scope, string $key, int $now): Row
    {
        $params = ['scope' => $scope, 'key' => $key];
        $this->database->execute(
            'INSERT INTO auth_rate_limits (scope,bucket_key,window_start,attempt_count,expires_at)
             VALUES (:scope,:key,0,0,:expires) ON DUPLICATE KEY UPDATE window_start=0',
            [...$params, 'expires' => UtcDateTime::sql($now + 900)],
        );
        return new Row($this->database->row(
            'SELECT attempt_count, UNIX_TIMESTAMP(expires_at) AS expires, COALESCE(UNIX_TIMESTAMP(locked_until),0) AS deadline
             FROM auth_rate_limits WHERE scope=:scope AND bucket_key=:key AND window_start=0 FOR UPDATE',
            $params,
        ) ?? []);
    }

    public function saveLoginFailure(string $scope, string $key, int $count, int $now, int $wait): void
    {
        $this->database->execute(
            'UPDATE auth_rate_limits SET attempt_count=:count, locked_until=:deadline, expires_at=:expires
             WHERE scope=:scope AND bucket_key=:key AND window_start=0',
            ['scope' => $scope, 'key' => $key, 'count' => $count,
                'deadline' => $wait ? UtcDateTime::sql($now + $wait) : null,
                'expires' => UtcDateTime::sql($now + ($wait ?: 900))],
        );
    }

    public function clear(string $scope, string $key): void
    {
        $this->database->execute('DELETE FROM auth_rate_limits WHERE scope=:scope AND bucket_key=:key', ['scope' => $scope, 'key' => $key]);
    }
}

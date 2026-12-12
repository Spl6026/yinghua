<?php

declare(strict_types=1);

namespace Yinghua\Services;

use Yinghua\Support\Secrets;
use Yinghua\Contracts\Clock;
use Yinghua\Exceptions\ApplicationError;
use Yinghua\Repositories\RateLimitRepository;
use Yinghua\Exceptions\ErrorCode;

class RateLimiter
{
    public function __construct(
        private readonly RateLimitRepository $repository,
        private readonly Secrets $secrets,
        private readonly Clock $clock,
    ) {}

    public function check(string $scope, string $identifier, int $maximum, int $seconds): void
    {
        $now = $this->clock->now();
        $start = intdiv($now, $seconds) * $seconds;
        if ($this->repository->hit($scope, $this->secrets->keyed('rate', $identifier), $start, $start + $seconds) > $maximum) {
            throw new ApplicationError(ErrorCode::RateLimited, '操作過於頻繁，請稍後再試。', [], $start + $seconds - $now);
        }
    }

    public function loginFailures(string $scope, string $identifier): int
    {
        $row = $this->repository->lockLogin($scope, $this->secrets->keyed('rate', $identifier), $this->clock->now());
        $now = $this->clock->now();
        $remaining = $row->integer('deadline') - $now;
        if ($remaining > 0) {
            throw new ApplicationError(ErrorCode::RateLimited, '登入嘗試過於頻繁。', [], $remaining);
        }
        return $row->integer('expires') <= $now ? 0 : $row->integer('attempt_count');
    }

    public function failedLogin(string $scope, string $identifier, int $count): ApplicationError
    {
        $wait = $count >= 5 ? 30 : 0;
        $this->repository->saveLoginFailure($scope, $this->secrets->keyed('rate', $identifier), $count, $this->clock->now(), $wait);
        return $wait > 0
            ? new ApplicationError(ErrorCode::RateLimited, '登入嘗試過於頻繁。', [], $wait)
            : new ApplicationError(ErrorCode::InvalidCredentials, '帳號或密碼不正確。');
    }

    public function clear(string $scope, string $identifier): void
    {
        $this->repository->clear($scope, $this->secrets->keyed('rate', $identifier));
    }
}

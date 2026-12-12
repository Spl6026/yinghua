<?php

declare(strict_types=1);

use Yinghua\Composition;
use Yinghua\Composition\SharedServices;
use Yinghua\Config;
use Yinghua\DTO\ClientContext;
use Yinghua\DTO\LoginInput;
use Yinghua\Exceptions\ApplicationError;
use Yinghua\Exceptions\ErrorCode;
use Yinghua\Models\IdentityKind;
use Yinghua\Repositories\Database;
use Yinghua\Support\Secrets;

require dirname(__DIR__) . '/vendor/autoload.php';
$config = new Config();
if ($config->string('DB_DATABASE') !== 'yinghua_test') {
    throw new RuntimeException('Requires yinghua_test');
}
$db = Database::connect($config);
// 連線結束後由 MariaDB 清除所有測試帳號、工作階段及計數。
foreach (['auth_rate_limits', 'admin_users', 'members', 'auth_events', 'sessions'] as $table) {
    $db->execute("CREATE TEMPORARY TABLE qa_$table LIKE $table");
    $db->execute("CREATE TEMPORARY TABLE $table LIKE qa_$table");
}
$services = new SharedServices($config, $db, (new Composition($config))->publication($db));
$password = bin2hex(random_bytes(16));
$hash = $services->passwords->hash($password);
$client = new ClientContext('', hash('sha256', 'local'), hash('sha256', 'qa'), bin2hex(random_bytes(16)));
foreach ([IdentityKind::Member, IdentityKind::Admin] as $kind) {
    $id = Secrets::uuid();
    $email = 'login-qa@example.invalid';
    if ($kind === IdentityKind::Admin) {
        $db->execute("INSERT INTO admin_users (id,account,email,display_name,password_hash,role_id) VALUES (:id,'qa',:email,'QA',:hash,'editor')", compact('id', 'email', 'hash'));
    } else {
        $db->execute("INSERT INTO members (id,email,display_name,password_hash) VALUES (:id,:email,'QA',:hash)", compact('id', 'email', 'hash'));
    }
    $identifier = $kind === IdentityKind::Admin ? 'qa' : $email;
    $attempt = static function (string $secret, ?ErrorCode $expected = null) use ($services, $kind, $identifier, $client): void {
        try {
            $services->authentication->login($kind, new LoginInput($identifier, $secret), $client);
        } catch (ApplicationError $e) {
            if ($expected !== $e->errorCode || ($expected === ErrorCode::RateLimited && ($e->retryAfter < 1 || $e->retryAfter > 30))) {
                throw $e;
            }
            return;
        }
        if ($expected !== null) {
            throw new RuntimeException('Unexpected successful login');
        }
    };
    for ($i = 0; $i < 4; $i++) {
        $attempt('wrong', ErrorCode::InvalidCredentials);
    }
    $attempt($password);
    for ($i = 0; $i < 4; $i++) {
        $attempt('wrong', ErrorCode::InvalidCredentials);
    }
    $attempt('wrong', ErrorCode::RateLimited);
    $attempt($password, ErrorCode::RateLimited);
    $db->execute('UPDATE auth_rate_limits SET locked_until=UTC_TIMESTAMP()-INTERVAL 1 SECOND, expires_at=UTC_TIMESTAMP()-INTERVAL 1 SECOND WHERE scope=:scope', ['scope' => $kind->value . '-login-failures']);
    $attempt($password);
    echo $kind->value . " OK\n";
}

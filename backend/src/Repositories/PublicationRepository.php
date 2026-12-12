<?php

declare(strict_types=1);

namespace Yinghua\Repositories;

class PublicationRepository
{
    public function __construct(private readonly Database $database) {}

    /** 沒有常駐排程的主機靠訪客觸發更新；下次檢查取最近的預約發布時間，最晚到台北午夜。 */
    public function nextPublicationTime(int $now): int
    {
        $midnight = (new \DateTimeImmutable('@' . $now))->setTimezone(new \DateTimeZone('Asia/Taipei'))->modify('tomorrow midnight')->getTimestamp();
        $deadline = $midnight;
        foreach (['attractions', 'films', 'news_posts', 'offers'] as $table) {
            $row = $this->database->row(
                "SELECT MIN(publish_at) AS upcoming FROM $table WHERE status='published' AND deleted_at IS NULL AND publish_at > :now",
                ['now' => gmdate('Y-m-d H:i:s', $now)],
            );
            if (is_string($row['upcoming'] ?? null)) {
                $deadline = min($deadline, (new \DateTimeImmutable($row['upcoming'], new \DateTimeZone('UTC')))->getTimestamp());
            }
        }
        return $deadline;
    }

    public function begin(string $generation): int
    {
        $this->database->execute(
            "INSERT INTO content_publications (generation,status) VALUES (:generation,'pending')",
            ['generation' => $generation],
        );

        return (int) $this->database->pdo->lastInsertId();
    }

    public function finish(int $id, bool $success): void
    {
        $this->database->execute(
            'UPDATE content_publications SET status=:status,error_code=:error,completed_at=UTC_TIMESTAMP() WHERE id=:id',
            ['id' => $id,'status' => $success ? 'succeeded' : 'failed','error' => $success ? null : 'RENDER_FAILED'],
        );
    }
}

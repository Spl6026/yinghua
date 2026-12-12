<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

/** cPanel 產頁共用的跳脫、日期、圖片與網址規則；卡片、詳情及整頁組裝都由此取得相同結果。
 *
 * @phpstan-import-type Row from PhpPublicationViews
 */
final class PhpPublicationHtml
{
    public const SEGMENTS = ['items' => 'places', 'films' => 'films', 'news' => 'news', 'offers' => 'offers'];

    private const WEEK = [1 => '週一', 2 => '週二', 3 => '週三', 4 => '週四', 5 => '週五', 6 => '週六', 0 => '週日'];

    public static function json(mixed $value): string
    {
        return json_encode(
            $value,
            JSON_THROW_ON_ERROR | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_UNESCAPED_UNICODE,
        );
    }

    public static function escape(string|int|null $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /** 跳脫後保留使用者輸入的換行。 */
    public static function multiline(?string $value): string
    {
        return str_replace("\n", '<br>', str_replace("\r\n", "\n", self::escape($value)));
    }

    /** 資料庫保存 UTC 時間，公開頁一律顯示台北時間。 */
    public static function date(?string $time, string $format = 'Y/m/d'): string
    {
        return $time === null || $time === ''
            ? ''
            : (new DateTimeImmutable($time))->setTimezone(new DateTimeZone('Asia/Taipei'))->format($format);
    }

    /** @param Row $item */
    public static function url(array $item, string $group): string
    {
        if (!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $item['slug'])) {
            throw new RuntimeException('Invalid published slug.');
        }

        return $group === 'items' && ($item['isMuseum'] ?? false)
            ? '/museum.html'
            : '/' . self::SEGMENTS[$group] . '/' . $item['slug'] . '.html';
    }

    /** @param Row $item */
    public static function picture(array $item, string $class): string
    {
        $image = ($item['image'] ?? '') ?: '/assets/image-placeholder.svg';
        $alt = empty($item['image'])
            ? '圖片尚未提供'
            : (($item['imageAlt'] ?? '') ?: ($item['name'] ?? $item['title'] ?? ''));

        return '<div class="' . $class . '" role="img" aria-label="' . self::escape($alt) . '"'
            . ' data-image-url="' . self::escape($image) . '"'
            . ' style="background-image:url(' . self::escape(self::json($image)) . ')"></div>';
    }

    public static function externalLink(?string $url, string $label): string
    {
        return ($url ?? '') === ''
            ? ''
            : '<a class="text-link" href="' . self::escape($url) . '" target="_blank" rel="noopener noreferrer">' . $label . ' ↗</a>';
    }

    /** @param Row $item
     * @return list<string>
     */
    public static function openingHours(array $item): array
    {
        if (empty($item['openingHours'])) {
            return [($item['hours'] ?? '') ?: '依店家公告'];
        }
        $days = array_column($item['openingHours']['days'], null, 'day');
        $lines = [];
        foreach (self::WEEK as $index => $label) {
            $day = $days[$index] ?? null;
            $lines[] = $label . '：' . match ($day['status'] ?? '') {
                'closed' => '公休',
                'all_day' => '全天開放',
                'periods' => implode('、', array_map(
                    static fn($period) => $period['opens'] . '–' . ($period['nextDay'] ? '次日 ' : '') . $period['closes'],
                    $day['periods'],
                )),
                default => '依店家公告',
            };
        }
        if (!empty($item['openingHours']['note'])) {
            $lines[] = '備註：' . $item['openingHours']['note'];
        }

        return $lines;
    }
}

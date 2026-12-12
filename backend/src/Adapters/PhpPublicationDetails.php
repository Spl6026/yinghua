<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use RuntimeException;
use Yinghua\Adapters\PhpPublicationHtml as Html;

/** 景點、電影、消息與優惠的詳情頁內文。
 *
 * @phpstan-import-type Row from PhpPublicationViews
 */
final class PhpPublicationDetails
{
    private const PLANNER_LINK = '<a class="text-link" href="/planner.html">前往旅行計畫 <span>→</span></a>';

    // 詳情頁的欄位名稱、順序與樣式類別須和本機發布的 news-view、film-view、offer-view、public-attractions 一致。
    /** @param Row $item */
    public static function render(array $item, string $group): string
    {
        return Html::picture($item, 'detail-cover') . '<div class="detail-body">' . match ($group) {
            'items' => self::place($item),
            'films' => self::film($item),
            'news' => self::news($item),
            'offers' => self::offer($item),
            default => throw new RuntimeException('Unknown content group.'),
        } . '</div>';
    }

    /** @param Row $item */
    private static function place(array $item): string
    {
        $id = Html::escape($item['id']);
        $html = '<p class="eyebrow">CITY STORY / DETAIL</p><h1>' . Html::escape($item['name'] ?? '') . '</h1>';
        if (($item['summary'] ?? '') !== '') {
            $html .= '<p class="detail-lead">' . Html::escape($item['summary']) . '</p>';
        }
        $description = str_replace("\r\n", "\n", $item['description'] ?? '');
        foreach (preg_split('/\n\s*\n/', $description) ?: [] as $paragraph) {
            if (trim($paragraph) !== '') {
                $html .= '<p>' . Html::multiline($paragraph) . '</p>';
            }
        }
        if ($description === '') {
            $html .= '<div class="attraction-description-empty"><p>尚未提供景點介紹。</p></div>';
        }
        if (($item['address'] ?? '') !== '') {
            $html .= '<p>地址：' . Html::multiline($item['address']) . '</p>';
        }
        if (($item['transport'] ?? '') !== '') {
            $html .= '<p>交通：' . Html::multiline($item['transport']) . '</p>';
        }
        $html .= '<div class="opening-hours-detail"><h2>營業時間</h2>';
        foreach (Html::openingHours($item) as $line) {
            $html .= '<p>' . Html::multiline($line) . '</p>';
        }
        $html .= (empty($item['openingHours']) ? '' : '<small>跨日時段歸開始日；實際營業以店家公告為準。</small>') . '</div>';
        if (($item['phone'] ?? '') !== '' && preg_match('/^tel:[+0-9]+(?:;ext=[0-9]+)?$/D', $item['phoneUrl'] ?? '')) {
            $html .= '<p>電話：<a href="' . Html::escape($item['phoneUrl'] ?? '') . '">' . Html::escape($item['phone']) . '</a></p>';
        }
        $tags = array_filter([($item['typeLabel'] ?? '') ?: ($item['category'] ?? ''), $item['district'] ?? '']);
        $html .= '<div class="detail-meta">' . Html::escape(implode('・', $tags)) . '</div>';
        $html .= implode('　', array_filter([
            Html::externalLink($item['mapUrl'] ?? '', '在 Google 地圖開啟'),
            Html::externalLink($item['websiteUrl'] ?? '', '官方網站'),
        ]));
        $html .= self::actions(
            '/explore.html',
            '回到城市散策',
            '<button type="button" class="text-link" data-add-stop="' . $id . '">安排進旅行 <span>→</span></button>'
            . '<button type="button" class="text-link" data-favorite="' . $id . '" aria-pressed="false">收藏此景點 ♡</button>',
        );
        $updated = Html::date($item['updatedAt'] ?? '', 'Y-m-d');

        return $html . ($updated === '' ? '' : '<small>更新日期：' . $updated . '</small>');
    }

    /** @param Row $item */
    private static function film(array $item): string
    {
        $genre = Html::escape(($item['genre'] ?? '') ?: '城市放映');
        $screenings = '';
        foreach ($item['screenings'] ?? [] as $screening) {
            $ticket = Html::externalLink($screening['effectiveTicketUrl'] ?? '', '前往售票');
            $time = Html::date($screening['startsAt']) . '　' . Html::date($screening['startsAt'], 'H:i');
            $screenings .= '<div>' . $genre . '・<time datetime="' . Html::escape($screening['startsAt']) . '">' . $time . '</time>'
                . ($ticket === '' ? '' : '　' . $ticket) . '</div>';
        }
        $html = '<p class="eyebrow">IMAGE MUSEUM / SCREENING</p><h1>' . Html::escape($item['title'] ?? '') . '</h1>';
        if (($item['synopsis'] ?? '') !== '') {
            $html .= '<p class="detail-lead">' . Html::multiline($item['synopsis']) . '</p>';
        }
        $html .= '<p>實際片單、票價與放映時間請以新竹市影像博物館公告為準。</p>'
            . '<div class="detail-meta film-screenings" role="group" aria-label="放映場次">'
            . ($screenings ?: '<div>' . $genre . '・目前尚未安排場次。</div>')
            . '</div>';
        if ($screenings === '' && ($item['ticketUrl'] ?? '') !== '') {
            $html .= '<p>' . Html::externalLink($item['ticketUrl'], '前往售票') . '</p>';
        }

        return $html . self::actions('/cinema.html', '回到本週映演', self::PLANNER_LINK);
    }

    /** @param Row $item */
    private static function news(array $item): string
    {
        $html = '<p class="eyebrow">CITY STORY / DETAIL</p><h1>' . Html::escape($item['title'] ?? '') . '</h1>';
        if (($item['summary'] ?? '') !== '') {
            $html .= '<p class="detail-lead">' . Html::escape($item['summary']) . '</p>';
        }
        // body 在寫入時經後端的 HTML 白名單清理。
        $html .= '<div class="public-article-body">' . ($item['body'] ?? '') . '</div>';
        foreach (['eventStartAt' => '開始', 'eventEndAt' => '結束'] as $key => $label) {
            if (($item[$key] ?? '') !== '') {
                $html .= '<p>' . $label . '：' . Html::date($item[$key], 'Y/m/d H:i') . '</p>';
            }
        }
        if (($item['eventLocation'] ?? '') !== '') {
            $html .= '<p>活動地點：' . Html::escape($item['eventLocation']) . '</p>';
        }
        $published = $item['publishAt'] ?? '';
        $html .= '<div class="detail-meta">' . (($item['type'] ?? '') === 'event' ? '活動' : '城市消息')
            . '・發布日期 <time datetime="' . Html::escape($published) . '">' . Html::date($published) . '</time></div>';

        return $html . self::actions('/events.html', '回到新竹現場', self::PLANNER_LINK);
    }

    /** @param Row $item */
    private static function offer(array $item): string
    {
        $from = $item['validFrom'] ?? '';
        $to = $item['validTo'] ?? '';
        $period = match (true) {
            $from !== '' && $to !== '' => "$from 至 $to",
            $from !== '' => "$from 起，截止依店家公告",
            $to !== '' => "截止 $to",
            default => '依店家公告',
        };
        $state = match ($item['validity'] ?? '') {
            'expired' => '這項優惠已結束，內容僅供參考。',
            'upcoming' => '這項優惠尚未開始，請留意開始日期。',
            default => '',
        };
        $html = '<p class="eyebrow"><span lang="en">LOCAL OFFER</span> / ' . Html::escape($item['merchant']['district'] ?? '') . '</p>'
            . '<h1>' . Html::escape($item['title'] ?? '') . '</h1><p class="detail-lead">' . Html::escape($item['discount'] ?? '') . '</p>';
        if ($state !== '') {
            $html .= '<p class="offer-validity-note" role="status">' . $state . '</p>';
        }
        $html .= '<p>' . Html::multiline($item['description'] ?? '') . '</p>'
            . '<p>合作店家：' . Html::escape($item['merchant']['name'] ?? '') . '<br>優惠期間：' . Html::escape($period) . '</p>'
            . '<div class="detail-meta">優惠使用方式與注意事項：' . Html::multiline($item['terms'] ?? '') . '</div>';

        return $html . self::actions('/offers.html', '回到店家優惠', '<a class="text-link" href="/explore.html">探索更多新竹店家 →</a>');
    }

    private static function actions(string $backUrl, string $backLabel, string $secondary): string
    {
        return '<div class="detail-actions"><a class="button button-dark" href="' . $backUrl . '">' . $backLabel . ' ↗</a>' . $secondary . '</div>';
    }
}

<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use Yinghua\Adapters\PhpPublicationHtml as Html;

/** 公開清單與首頁使用的內容卡片。
 *
 * @phpstan-import-type Row from PhpPublicationViews
 */
final class PhpPublicationCards
{
    /** @param list<Row> $items */
    public static function places(array $items): string
    {
        return implode('', array_map(self::place(...), $items));
    }

    /** @param list<Row> $items */
    public static function news(array $items): string
    {
        return implode('', array_map(self::newsPost(...), $items));
    }

    /** @param list<Row> $items */
    public static function offers(array $items): string
    {
        return implode('', array_map(self::offer(...), $items));
    }

    /** @param Row $item */
    private static function place(array $item): string
    {
        $id = Html::escape($item['id']);
        $title = Html::escape($item['name'] ?? '');
        $summary = self::summary($item);
        $area = implode('　/　', array_filter([$item['district'] ?? '', ($item['recommendationLabel'] ?? '') ?: '在地推薦']));
        // 圖片內還有收藏按鈕，不能整塊宣告成單一圖片。
        $picture = str_replace('role="img"', 'role="group"', Html::picture($item, 'place-image'));

        return '<article class="place-card reveal in-view">' . substr($picture, 0, -strlen('</div>'))
            . '<span class="place-type">' . Html::escape(($item['typeLabel'] ?? '') ?: ($item['category'] ?? '')) . '</span>'
            . '<button type="button" class="favorite-button" aria-label="收藏' . $title . '" aria-pressed="false" data-favorite="' . $id . '">♡</button></div>'
            . '<div class="place-body"><span class="place-area">' . Html::escape($area) . '</span><h3>' . $title . '</h3>'
            . ($summary === '' ? '' : '<p>' . $summary . '</p>')
            . '<div class="place-details"><span>◷ ' . Html::escape(($item['hours'] ?? '') ?: '依店家公告') . '</span>'
            . '<span class="place-actions"><a href="' . Html::escape(Html::url($item, 'items')) . '">看介紹 ↗</a>'
            . '<button type="button" data-add-stop="' . $id . '">＋ 行程</button></span></div></div></article>';
    }

    /** @param Row $item */
    private static function newsPost(array $item): string
    {
        $date = Html::date($item['publishAt'] ?? '');

        return '<a class="news-item news-card reveal in-view" href="' . Html::escape(Html::url($item, 'news')) . '" target="_blank" rel="noopener noreferrer">'
            . Html::picture($item, 'news-card-photo')
            . '<div class="news-card-body"><div class="news-item-top"><span>新竹現場</span><time>' . $date . '</time></div>'
            . '<h3>' . Html::escape($item['title'] ?? '') . '</h3><p>' . self::summary($item) . '</p>'
            . '<div class="news-card-footer"><span>發布日期　' . $date . '</span><strong>閱讀文章 ↗</strong></div></div>'
            . '<span class="sr-only">（另開新分頁）</span></a>';
    }

    /** @param Row $item */
    private static function offer(array $item): string
    {
        $summary = self::summary($item);

        return '<article class="place-card reveal in-view">' . Html::picture($item, 'place-image')
            . '<div class="place-body"><span class="place-area">' . Html::escape($item['merchant']['name'] ?? '')
            . (empty($item['validTo']) ? '' : '　/　優惠至 ' . Html::escape($item['validTo'])) . '</span>'
            . '<h3>' . Html::escape($item['title'] ?? '') . '</h3>'
            . ($summary === '' ? '' : '<p>' . $summary . '</p>')
            . '<div class="place-details"><span>' . Html::escape($item['discount'] ?? '') . '</span>'
            . '<span class="place-actions"><a href="' . Html::escape(Html::url($item, 'offers')) . '">看介紹 ↗</a></span></div></div></article>';
    }

    /** @param Row $item */
    private static function summary(array $item): string
    {
        return Html::escape($item['summary'] ?? $item['description'] ?? '');
    }
}

<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use Closure;
use DateTimeImmutable;
use Dom\AdjacentPosition;
use Dom\Element;
use Dom\HTMLDocument;
use Generator;
use RuntimeException;
use Yinghua\Adapters\PhpPublicationCards as Cards;
use Yinghua\Adapters\PhpPublicationHtml as Html;

/** 列出 cPanel 要產生的公開頁，並把內容填入已建置的頁殼。只讀已篩選的發布投影，表單及後台權限仍由 API 處理。
 *
 * @phpstan-type Row array{id: string, slug: string, name?: string|null, title?: string|null, image?: string|null, imageAlt?: string|null, bodyImages?:list<string>, category?: string|null, typeLabel?:string|null, recommendationLabel?:string|null, openingHours?:array{days:list<array{day:int,status:string,periods:list<array{opens:string,closes:string,nextDay:bool}>}>,note?:string}|null, validity?:string|null, district?: string|null, genre?: string|null, summary?: string|null, description?: string|null, synopsis?: string|null, hours?: string|null, discount?: string|null, body?: string|null, phone?: string|null, address?: string|null, transport?: string|null, phoneUrl?: string|null, updatedAt?: string|null, eventLocation?: string|null, eventStartAt?: string|null, eventEndAt?: string|null, validFrom?: string|null, validTo?: string|null, terms?: string|null, ticketUrl?: string|null, websiteUrl?: string|null, mapUrl?: string|null, type?: string|null, publishAt?:string|null, seoTitle?: string|null, seoDescription?: string|null, active?: bool, isMuseum?: bool, merchant?: array{name?:string,district?:string}, screenings?: list<array{startsAt:string,effectiveTicketUrl?:string|null}>}
 * @phpstan-type Home array{museum:Row|null, featured:Row|null, films:list<Row>, news:list<Row>, filmTotal:int}
 * @phpstan-type Route array{id:string, title:string, theme:string|null, summary:string|null, durationMinutes:int|null, stops:list<array{url:string,name:string,suggestedTime:string|null,note:string|null}>}
 * @phpstan-type Snapshot array{detailNeighbors?:array<string,array<string,array{url:string,image:string,title:string}|null>>,origin:string,generation:string,policyVersion:string,items:list<Row>,films:list<Row>,news:list<Row>,offers:list<Row>,home:Home,filmPeriod:array{from:string,to:string},general:array{values:array<string,string>},recommendedRoutes:list<Route>,seo:array{defaults?:array<string,string>,overrides?:list<array{target:array{type:string,path?:string,id?:string},title?:string,description?:string,keywords?:string,robots?:string,ogImageUrl?:string}>}}
 * @phpstan-type View array{string,string,string,Row|null,Closure(HTMLDocument):void}
 */
final class PhpPublicationViews
{
    private const PAGE_SIZE = 20;

    private const PLACE_PAGE_SIZE = 12;

    private const INDEX_LABELS = [
        'items' => '景點、美食與店家',
        'films' => '電影介紹與歷史場次',
        'news' => '消息與活動',
        'offers' => '店家優惠與歷史資訊',
    ];

    private const DETAIL_TEMPLATES = [
        'items' => 'museum.html',
        'films' => 'film-detail.html',
        'news' => 'news-detail.html',
        'offers' => 'offer-detail.html',
    ];

    private const LIST_CATEGORIES = [
        'events' => ['all', 'event', 'city'],
        'activities' => ['event'],
        'city-news' => ['city'],
        'offers' => ['active'],
    ];

    /** @param Snapshot $data */
    public function __construct(private readonly array $data) {}

    /** @return Generator<int,View> */
    public function pages(): Generator
    {
        yield from $this->details();
        yield self::page('site-map', fn(HTMLDocument $doc) => self::fill($doc, '#public-content-index', $this->contentIndex()));
        yield self::page('explore', fn(HTMLDocument $doc) => $this->fillPlaces($doc, 'explore'));
        yield self::page('food', fn(HTMLDocument $doc) => $this->fillPlaces($doc, 'food'));
        yield self::page('privacy', fn(HTMLDocument $doc) => $this->fillPolicy($doc, 'privacy'));
        yield self::page('terms', fn(HTMLDocument $doc) => $this->fillPolicy($doc, 'terms'));
        yield from $this->lists();
        yield self::page('routes', $this->fillRoutes(...));
        yield self::page('cinema', $this->fillCinema(...));
        yield self::page('index', $this->fillHome(...));
    }

    /**
     * @param Closure(HTMLDocument):void $fill
     * @return View
     */
    private static function page(string $name, Closure $fill): array
    {
        return ["$name.html", "$name.html", "/$name.html", null, $fill];
    }

    /** @return Generator<int,View> */
    private function details(): Generator
    {
        $hasMuseum = false;
        foreach (self::DETAIL_TEMPLATES as $group => $template) {
            $target = $group === 'offers' ? '#offer-detail-content' : '.detail-page';
            foreach ($this->data[$group] as $item) {
                $url = Html::url($item, $group);
                $hasMuseum = $hasMuseum || $url === '/museum.html';
                yield [substr($url, 1), $template, $url, $item, static fn(HTMLDocument $doc) => self::fill($doc, $target, PhpPublicationDetails::render($item, $group))];
            }
        }
        if (!$hasMuseum) {
            yield self::page('museum', static fn(HTMLDocument $doc) => self::fill(
                $doc,
                '.detail-page',
                '<h1>博物館資訊更新中</h1><p>博物館介紹即將更新。</p><a class="button button-dark" href="/explore.html">回到城市散策 ↗</a>',
            ));
        }
    }

    private function contentIndex(): string
    {
        $html = '';
        foreach (self::INDEX_LABELS as $group => $label) {
            $id = 'index-' . Html::SEGMENTS[$group];
            $html .= '<section class="public-index-group" id="' . $id . '" aria-labelledby="' . $id . '-title"><h2 id="' . $id . '-title">' . $label . '</h2><ul>';
            foreach ($this->data[$group] as $item) {
                $title = $item['name'] ?? $item['title'] ?? '';
                $html .= '<li data-index-item><a href="' . Html::escape(Html::url($item, $group)) . '">' . Html::escape($title) . '</a></li>';
            }
            $html .= '</ul>' . ($this->data[$group] === [] ? '<p>目前還沒有內容。</p>' : '') . '</section>';
        }

        return $html;
    }

    private function fillPlaces(HTMLDocument $doc, string $kind): void
    {
        $items = array_values(array_filter(
            $this->data['items'],
            static fn($item) => $kind === 'explore' || ($item['category'] ?? '') === '美食',
        ));
        $empty = $kind === 'food' ? '目前尚無公開美食。' : '目前尚無公開景點。';
        self::fill($doc, '#place-grid', Cards::places(array_slice($items, 0, self::PLACE_PAGE_SIZE)) ?: self::emptyResults($empty));
        foreach ($doc->querySelectorAll('[data-category]') as $button) {
            $category = $button->getAttribute('data-category');
            $count = $button->querySelector('span');
            if ($count) {
                $count->textContent = (string) count(array_filter(
                    $items,
                    static fn($item) => $category === 'all' || ($item['category'] ?? '') === $category,
                ));
            }
        }
        self::element($doc, 'body')->setAttribute('data-managed-attractions', 'true');
        self::module($doc, 'attractions');
    }

    private function fillPolicy(HTMLDocument $doc, string $kind): void
    {
        $general = $this->data['general']['values'];
        self::element($doc, '[data-policy-version]')->textContent = ($general[$kind . 'Version'] ?? '') ?: $this->data['policyVersion'];
        $text = $general[$kind . 'Text'] ?? '';
        if ($text === '') {
            return;
        }
        $content = implode('', array_map(
            static fn($line) => '<p>' . Html::escape($line) . '</p>',
            preg_split('/\R/', $text) ?: [],
        ));
        $article = self::element($doc, '[data-policy-kind]');
        $article->innerHTML = preg_replace_callback(
            '~<!-- POLICY_CONTENT_START -->.*?<!-- POLICY_CONTENT_END -->~s',
            static fn() => $content,
            $article->innerHTML,
        ) ?? throw new RuntimeException('Invalid policy template.');
    }

    /** 每個分類的所有分頁都先產生，重新整理帶查詢參數的網址時不會退回第一頁。
     *
     * @return Generator<int,View>
     */
    private function lists(): Generator
    {
        foreach (self::LIST_CATEGORIES as $name => $categories) {
            $group = $name === 'offers' ? 'offers' : 'news';
            foreach ($categories as $category) {
                $items = array_values(array_filter($this->data[$group], static fn($item) => match ($category) {
                    'all' => true,
                    'active' => $item['active'] ?? false,
                    default => ($item['type'] ?? '') === $category,
                }));
                $pages = max(1, (int) ceil(count($items) / self::PAGE_SIZE));
                for ($number = 1; $number <= $pages; $number++) {
                    yield [
                        "_content_pages/$name/$category/$number.html",
                        "$name.html",
                        self::listUrl($name, $category, $number),
                        null,
                        fn(HTMLDocument $doc) => $this->fillList($doc, $name, $category, $items, $number, $pages),
                    ];
                }
            }
        }
    }

    private static function listUrl(string $name, string $category, int $number): string
    {
        $query = [];
        if ($name === 'events' && $category !== 'all') {
            $query['type'] = $category;
        }
        if ($number > 1) {
            $query['page'] = $number;
        }

        return "/$name.html" . ($query ? '?' . http_build_query($query) : '');
    }

    /** @param list<Row> $items */
    private function fillList(HTMLDocument $doc, string $name, string $category, array $items, int $number, int $pages): void
    {
        $slice = array_slice($items, ($number - 1) * self::PAGE_SIZE, self::PAGE_SIZE);
        $type = in_array($category, ['all', 'active'], true) ? '' : $category;
        if ($name === 'offers') {
            self::fill($doc, '#offers-list', Cards::offers($slice) ?: self::emptyResults('目前沒有進行中的優惠。'));
        } else {
            $empty = $type === '' ? '目前沒有已發布的消息。' : '目前沒有符合分類的消息。';
            self::fill($doc, '#news-list', Cards::news($slice) ?: self::emptyResults($empty));
        }
        if ($name === 'events') {
            self::fill($doc, '.news-featured-lead', Cards::news(array_slice($items, 0, 1)));
            self::element($doc, '#news-filter')->outerHTML = self::newsFilter($type);
        }
        self::element($doc, 'main')->insertAdjacentHTML(
            AdjacentPosition::BeforeEnd,
            '<div class="section-pad public-content-controls">' . self::pagination($name, $category, $number, $pages)
            . '<p class="public-content-status" role="status" tabindex="-1"></p></div>',
        );
        $module = $name === 'offers' ? 'offers' : 'news';
        self::script($doc, "public-$module-state", [
            'items' => $slice,
            'page' => $number,
            'total' => count($items),
            'pageSize' => self::PAGE_SIZE,
            'type' => $type,
            'generation' => $this->data['generation'],
        ]);
        self::module($doc, $module);
    }

    private static function newsFilter(string $selected): string
    {
        $options = '';
        foreach (['' => '全部消息', 'event' => '活動', 'city' => '城市消息'] as $value => $label) {
            $options .= '<option value="' . $value . '"' . ($value === $selected ? ' selected' : '') . '>' . $label . '</option>';
        }

        return '<form class="public-content-filter" method="get" action="/events.html"><select id="news-filter" name="type">' . $options . '</select>'
            . '<noscript><button class="button button-outline" type="submit">篩選</button></noscript></form>';
    }

    private static function pagination(string $name, string $category, int $number, int $pages): string
    {
        if ($pages <= 1) {
            return '';
        }
        $link = static fn(int $target, string $label): string => $target < 1 || $target > $pages
            ? ''
            : '<a data-content-page href="' . Html::escape(self::listUrl($name, $category, $target)) . '">' . $label . '</a>';

        return '<nav class="pagination-controls" aria-label="內容分頁">' . $link($number - 1, '上一頁')
            . "<span>第 {$number}／{$pages} 頁</span>" . $link($number + 1, '下一頁') . '</nav>';
    }

    private function fillRoutes(HTMLDocument $doc): void
    {
        $html = '';
        foreach ($this->data['recommendedRoutes'] as $route) {
            $html .= '<article class="route-card"><p class="eyebrow">' . Html::escape($route['theme']) . '</p><h3>' . Html::escape($route['title']) . '</h3>'
                . '<p>' . nl2br(Html::escape($route['summary'])) . '</p><p>' . Html::escape($route['durationMinutes']) . ' 分鐘</p><ol class="route-stop-links">';
            foreach ($route['stops'] as $stop) {
                $html .= '<li><a href="' . Html::escape($stop['url']) . '">' . Html::escape($stop['name']) . '</a> '
                    . Html::escape($stop['suggestedTime']) . '<p>' . Html::escape($stop['note']) . '</p></li>';
            }
            $html .= '</ol><a class="button button-dark" href="/planner.html?route=' . rawurlencode($route['id']) . '">套用這條路線 ↗</a></article>';
        }
        self::fill($doc, '#route-cards', $html ?: '<p>目前沒有推薦行程。</p>');
    }

    private function fillCinema(HTMLDocument $doc): void
    {
        $period = $this->data['filmPeriod'];
        $rows = [];
        foreach ($this->data['films'] as $film) {
            foreach ($film['screenings'] ?? [] as $screening) {
                if ($screening['startsAt'] >= $period['from'] && $screening['startsAt'] < $period['to']) {
                    $rows[] = [$screening['startsAt'], $film];
                }
            }
        }
        usort($rows, static fn($a, $b) => strcmp($a[0], $b[0]));
        $html = '';
        foreach ($rows as [$start, $film]) {
            $html .= '<article class="cinema-row">' . Html::picture($film, 'cinema-poster')
                . '<div class="cinema-date">' . Html::date($start, 'm/d') . '</div>'
                . '<div class="cinema-info"><h3>' . Html::escape($film['title'] ?? '') . '</h3><p>' . Html::escape($film['synopsis'] ?? '') . '</p></div>'
                . '<div class="cinema-time">' . Html::date($start, 'H:i') . '</div>'
                . '<a class="button button-outline" href="' . Html::escape(Html::url($film, 'films')) . '">場次介紹 ↗</a></article>';
        }
        self::fill($doc, '#cinema-list', $html ?: '<p>目前沒有本週映演場次。</p>');
        self::fill($doc, '#film-period', '<bdi lang="en">THIS WEEK</bdi> · ' . $this->weekLabel());
        self::fill($doc, '.museum-info', self::museumVisit($this->data['home']['museum']));
        self::replaceDemoNote($doc, '實際放映資訊請以最新公告為準。');
        self::script($doc, 'film-publication', ['total' => $this->data['home']['filmTotal'], 'period' => $period]);
        self::module($doc, 'films');
    }

    /** @param Row|null $museum */
    private static function museumVisit(?array $museum): string
    {
        $lines = $museum === null
            ? ['博物館介紹即將更新。']
            : array_filter([$museum['address'] ?? '', ...Html::openingHours($museum)]);

        return '<div><p class="eyebrow">VISIT THE MUSEUM</p><h2>' . Html::escape($museum['name'] ?? '博物館參觀資訊') . '</h2>'
            . '<p>' . implode('<br>', array_map(Html::multiline(...), $lines)) . '</p></div>'
            . '<a class="text-link" href="/museum.html">' . ($museum === null ? '查看館舍介紹' : '查看館舍與交通資訊') . ' <span>↗</span></a>';
    }

    private function fillHome(HTMLDocument $doc): void
    {
        $home = $this->data['home'];
        self::element($doc, '#home-film-period')->textContent = $this->weekLabel();
        self::fill(
            $doc,
            '.intro-copy',
            '<p>' . Html::escape($home['museum']['summary'] ?? '博物館參觀資訊更新中。') . '</p><p>' . Html::escape($home['museum']['description'] ?? '') . '</p>',
        );
        self::element($doc, '.museum-feature')->outerHTML = self::homeFeature($home['featured']);
        self::fill($doc, '.screening-grid', self::homeFilms($home['films']) ?: '<p>目前沒有本週映演場次。</p>');
        self::fill($doc, '.event-list', self::homeNews($home['news']) ?: '<p>目前沒有活動與消息。</p>');
        self::replaceDemoNote($doc, '實際放映資訊請以影像博物館最新公告為準。');
        self::script($doc, 'home-publication', [...$home, 'period' => $this->data['filmPeriod'], 'generation' => $this->data['generation']]);
    }

    /** @param Row|null $item */
    private static function homeFeature(?array $item): string
    {
        return $item === null
            ? '<p>精選景點即將更新。</p>'
            : '<a class="museum-feature" href="' . Html::escape(Html::url($item, 'items')) . '">' . Html::picture($item, 'museum-photo')
                . '<div class="museum-feature-label"><strong>' . Html::escape($item['name'] ?? '') . '</strong></div></a>';
    }

    /** @param list<Row> $films */
    private static function homeFilms(array $films): string
    {
        $html = '';
        foreach ($films as $index => $film) {
            $html .= '<article class="film-card reveal in-view' . ($index === 0 ? ' film-featured' : '') . '">' . Html::picture($film, 'film-art')
                . '<div class="film-meta"><span>' . Html::escape($film['genre'] ?? '城市放映') . '</span></div>'
                . '<h3>' . Html::escape($film['title'] ?? '') . '</h3><p>' . Html::escape($film['synopsis'] ?? '') . '</p>'
                . '<div class="film-footer"><span>' . Html::date($film['screenings'][0]['startsAt'] ?? '', 'm/d H:i') . '</span>'
                . '<a class="round-arrow small" aria-label="查看電影詳情" href="' . Html::escape(Html::url($film, 'films')) . '">↗</a></div></article>';
        }

        return $html;
    }

    /** @param list<Row> $posts */
    private static function homeNews(array $posts): string
    {
        $html = '';
        foreach ($posts as $post) {
            $stamp = ($post['eventStartAt'] ?? '') ?: ($post['publishAt'] ?? '');
            $html .= '<a class="event-row reveal in-view" href="' . Html::escape(Html::url($post, 'news')) . '" target="_blank" rel="noopener noreferrer">'
                . '<span class="event-date"><b>' . Html::date($stamp, 'd') . '</b><small lang="en">' . Html::date($stamp, 'M / D') . '</small></span>'
                . '<span class="event-type">' . (($post['type'] ?? '') === 'event' ? '活動消息' : '城市消息') . '</span>'
                . '<strong>' . Html::escape($post['title'] ?? '') . '</strong><span class="event-location">' . Html::escape($post['eventLocation'] ?? '') . '</span>'
                . '<span class="event-arrow">↗</span><span class="sr-only">（另開新分頁）</span></a>';
        }

        return $html;
    }

    /** 週期的結束時間是下週一零點，顯示時退回週日。 */
    private function weekLabel(): string
    {
        $period = $this->data['filmPeriod'];
        $lastMoment = (new DateTimeImmutable($period['to']))->modify('-1 second')->format(DATE_ATOM);

        return Html::date($period['from'], 'm.d') . ' — ' . Html::date($lastMoment, 'm.d');
    }

    private static function emptyResults(string $message): string
    {
        return '<p class="empty-results">' . $message . '</p>';
    }

    private static function replaceDemoNote(HTMLDocument $doc, string $text): void
    {
        $note = $doc->querySelector('.demo-note');
        if ($note) {
            $note->textContent = $text;
        }
    }

    private static function element(HTMLDocument $doc, string $selector): Element
    {
        return $doc->querySelector($selector) ?? throw new RuntimeException('Missing page element: ' . $selector);
    }

    private static function fill(HTMLDocument $doc, string $selector, string $html): void
    {
        self::element($doc, $selector)->innerHTML = $html;
    }

    private static function script(HTMLDocument $doc, string $name, mixed $state): void
    {
        $script = $doc->createElement('script');
        $script->setAttribute('type', 'application/json');
        $script->id = $name;
        $script->textContent = Html::json($state);
        self::element($doc, 'body')->appendChild($script);
    }

    /** 沿用頁殼既有模組的版本參數，避免瀏覽器載入舊檔。 */
    private static function module(HTMLDocument $doc, string $name): void
    {
        $asset = $doc->querySelector('script[type="module"][src*="?v="]')?->getAttribute('src') ?? '';
        $query = parse_url($asset, PHP_URL_QUERY);
        $script = $doc->createElement('script');
        $script->setAttribute('type', 'module');
        $script->setAttribute('src', '/assets/js/pages/' . $name . '.js' . ($query ? '?' . $query : ''));
        self::element($doc, 'body')->appendChild($script);
    }
}

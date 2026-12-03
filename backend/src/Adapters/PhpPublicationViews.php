<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use Dom\HTMLDocument;
use Generator;
use RuntimeException;

/** cPanel 端只讀已篩選的發布投影，網頁表單及後台權限仍由原本的 API 處理。
 *
 * @phpstan-type Row array{id: string, slug: string, name?: string|null, title?: string|null, image?: string|null, imageAlt?: string|null, bodyImages?:list<string>, category?: string|null, typeLabel?:string|null, recommendationLabel?:string|null, openingHours?:array{days:list<array{day:int,status:string,periods:list<array{opens:string,closes:string,nextDay:bool}>}>,note?:string}|null, validity?:string|null, district?: string|null, genre?: string|null, summary?: string|null, description?: string|null, synopsis?: string|null, hours?: string|null, discount?: string|null, body?: string|null, phone?: string|null, address?: string|null, eventLocation?: string|null, eventStartAt?: string|null, eventEndAt?: string|null, validFrom?: string|null, validTo?: string|null, terms?: string|null, ticketUrl?: string|null, websiteUrl?: string|null, mapUrl?: string|null, type?: string|null, publishAt?:string|null, seoTitle?: string|null, seoDescription?: string|null, active?: bool, isMuseum?: bool, merchant?: array{name?:string}, screenings?: list<array{startsAt:string,effectiveTicketUrl?:string|null}>}
 * @phpstan-type Home array{museum:Row|null, featured:Row|null, films:list<Row>, news:list<Row>, filmTotal:int}
 * @phpstan-type Route array{id:string, title:string, theme:string|null, summary:string|null, durationMinutes:int|null, stops:list<array{url:string,name:string,suggestedTime:string|null,note:string|null}>}
 * @phpstan-type Snapshot array{detailNeighbors?:array<string,array<string,array{url:string,image:string,title:string}|null>>,origin:string,generation:string,policyVersion:string,items:list<Row>,films:list<Row>,news:list<Row>,offers:list<Row>,home:Home,filmPeriod:array{from:string,to:string},general:array{values:array<string,string>},recommendedRoutes:list<Route>,seo:array{defaults?:array<string,string>,overrides?:list<array{target:array{type:string,path?:string,id?:string},title?:string,description?:string,keywords?:string,robots?:string,ogImageUrl?:string}>}}
 * @phpstan-type View array{string,string,string,Row|null,\Closure(HTMLDocument):void}
 */
final class PhpPublicationViews
{
    private const GROUPS = ['items' => 'places', 'films' => 'films', 'news' => 'news', 'offers' => 'offers'];

    /** @param Snapshot $data */
    public function __construct(private readonly array $data) {}

    public static function json(mixed $value): string
    {
        return json_encode($value, JSON_THROW_ON_ERROR | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_APOS | JSON_UNESCAPED_UNICODE);
    }

    private static function e(string|int|null $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    private static function element(HTMLDocument $doc, string $selector): \Dom\Element
    {
        return $doc->querySelector($selector) ?? throw new RuntimeException('Missing page element: ' . $selector);
    }

    private static function fill(HTMLDocument $doc, string $selector, string $html): void
    {
        $node = $doc->querySelector($selector) ?? throw new RuntimeException('Missing page element: ' . $selector);
        $node->innerHTML = $html;
    }

    private static function script(HTMLDocument $doc, string $name, mixed $state): void
    {
        $script = $doc->createElement('script');
        $script->setAttribute('type', 'application/json');
        $script->id = $name;
        $script->textContent = self::json($state);
        self::element($doc, 'body')->appendChild($script);
    }

    private static function module(HTMLDocument $doc, string $name): void
    {
        $script = $doc->createElement('script');
        $script->setAttribute('type', 'module');
        $asset = $doc->querySelector('script[type="module"][src*="?v="]')?->getAttribute('src') ?? '';
        $query = parse_url($asset, PHP_URL_QUERY);
        $script->setAttribute('src', '/assets/js/pages/' . $name . '.js' . ($query ? '?' . $query : ''));
        self::element($doc, 'body')->appendChild($script);
    }

    /** @param Row $item */
    private static function url(array $item, string $group): string
    {
        if (!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $item['slug'])) {
            throw new RuntimeException('Invalid published slug.');
        }
        return $group === 'items' && ($item['isMuseum'] ?? false) ? '/museum.html' : '/' . self::GROUPS[$group] . '/' . $item['slug'] . '.html';
    }

    /** @param Row $item */
    private static function picture(array $item, string $class): string
    {
        $image = ($item['image'] ?? '') ?: '/assets/image-placeholder.svg';
        $alt = empty($item['image']) ? '圖片尚未提供' : (($item['imageAlt'] ?? '') ?: ($item['name'] ?? $item['title'] ?? ''));
        return '<div class="' . $class . '" role="img" aria-label="' . self::e($alt) . '" data-image-url="' . self::e($image) . '" style="background-image:url(' . self::e(self::json($image)) . ')"></div>';
    }

    private static function date(string $time, string $format = 'Y/m/d'): string
    {
        return $time === '' ? '' : (new \DateTimeImmutable($time))->setTimezone(new \DateTimeZone('Asia/Taipei'))->format($format);
    }

    /** @param list<Row> $items */
    private static function cards(array $items, string $group): string
    {
        $html = '';
        foreach ($items as $item) {
            $url = self::e(self::url($item, $group));
            $id = self::e($item['id']);
            $title = self::e($item['name'] ?? ($item['title'] ?? ''));
            $summary = self::e($item['summary'] ?? $item['description'] ?? $item['synopsis'] ?? '');
            if ($group === 'news') {
                $date = self::date($item['publishAt'] ?? '');
                $html .= '<a class="news-item news-card reveal in-view" href="' . $url . '" target="_blank" rel="noopener noreferrer">' . self::picture($item, 'news-card-photo') . '<div class="news-card-body"><div class="news-item-top"><span>新竹現場</span><time>' . $date . '</time></div><h3>' . $title . '</h3><p>' . $summary . '</p><div class="news-card-footer"><span>發布日期　' . $date . '</span><strong>閱讀文章 ↗</strong></div></div><span class="sr-only">（另開新分頁）</span></a>';
                continue;
            }
            if ($group === 'items') {
                $type = self::e(($item['typeLabel'] ?? '') ?: ($item['category'] ?? ''));
                $area = self::e(implode('　/　', array_filter([$item['district'] ?? '', ($item['recommendationLabel'] ?? '') ?: '在地推薦'])));
                $img = str_replace('role="img"', 'role="group"', self::picture($item, 'place-image'));
                $img = substr($img, 0, -6) . '<span class="place-type">' . $type . '</span><button type="button" class="favorite-button" aria-label="收藏' . $title . '" aria-pressed="false" data-favorite="' . $id . '">♡</button></div>';
                $html .= '<article class="place-card reveal in-view">' . $img . '<div class="place-body"><span class="place-area">' . $area . '</span><h3>' . $title . '</h3>' . ($summary ? '<p>' . $summary . '</p>' : '') . '<div class="place-details"><span>◷ ' . self::e(($item['hours'] ?? '') ?: '依店家公告') . '</span><span class="place-actions"><a href="' . $url . '">看介紹 ↗</a><button type="button" data-add-stop="' . $id . '">＋ 行程</button></span></div></div></article>';
                continue;
            }
            $html .= '<article class="place-card reveal in-view">' . self::picture($item, 'place-image') . '<div class="place-body"><span class="place-area">' . self::e($item['district'] ?? $item['genre'] ?? $item['merchant']['name'] ?? '') . "</span><h3>$title</h3>" . ($summary === '' ? '' : "<p>$summary</p>") . '<div class="place-details"><span>' . self::e($item['hours'] ?? $item['discount'] ?? '') . "</span><span class=\"place-actions\"><a href=\"$url\">看介紹 ↗</a></span></div></div></article>";
        }
        return $html ?: '<p class="empty-results">目前沒有內容。</p>';
    }

    /** @param Row $item */
    private static function detail(array $item, string $group): string
    {
        $title = self::e($item['name'] ?? ($item['title'] ?? ''));
        $id = self::e($item['id']);
        $html = self::picture($item, 'detail-cover') . "<div class=\"detail-body\"><h1>$title</h1>";
        foreach (['summary', 'description', 'synopsis', 'district', 'address', 'hours', 'phone', 'eventLocation', 'eventStartAt', 'eventEndAt', 'discount', 'validFrom', 'validTo', 'terms'] as $key) {
            if (($item[$key] ?? '') !== '') {
                $html .= '<p>' . nl2br(self::e($item[$key])) . '</p>';
            }
        }
        if ($group === 'items' && !empty($item['openingHours'])) {
            $days = array_column($item['openingHours']['days'], null, 'day');
            foreach ([1 => '週一', 2 => '週二', 3 => '週三', 4 => '週四', 5 => '週五', 6 => '週六', 0 => '週日'] as $index => $label) {
                $day = $days[$index] ?? null;
                $text = match ($day['status'] ?? '') {
                    'closed' => '公休', 'all_day' => '全天開放',
                    'periods' => implode('、', array_map(static fn($period) => $period['opens'] . '–' . ($period['nextDay'] ? '次日 ' : '') . $period['closes'], $day['periods'])),
                    default => '依店家公告',
                };
                $html .= '<p>' . $label . '：' . self::e($text) . '</p>';
            }
            if (!empty($item['openingHours']['note'])) {
                $html .= '<p>備註：' . self::e($item['openingHours']['note']) . '</p>';
            }
        }
        if ($group === 'offers') {
            $html .= '<p>合作店家：' . self::e($item['merchant']['name'] ?? '') . '</p>';
            $status = match ($item['validity'] ?? '') {
                'expired' => '這項優惠已結束，內容僅供參考。', 'upcoming' => '這項優惠尚未開始，請留意開始日期。', default => '',
            };
            if ($status !== '') {
                $html .= '<p class="offer-validity-note" role="status">' . $status . '</p>';
            }
        }
        if ($group === 'news') {
            // body 在寫入時經後端的 HTML 白名單清理。
            $html .= '<div class="public-article-body">' . ($item['body'] ?? '') . '</div>';
        }
        foreach ($item['screenings'] ?? [] as $screening) {
            $time = (new \DateTimeImmutable($screening['startsAt']))->setTimezone(new \DateTimeZone('Asia/Taipei'));
            $html .= '<p>' . $time->format('Y/m/d H:i');
            if (!empty($screening['effectiveTicketUrl'])) {
                $html .= '　<a class="text-link" href="' . self::e($screening['effectiveTicketUrl']) . '" target="_blank" rel="noopener noreferrer">前往售票 ↗</a>';
            }
            $html .= '</p>';
        }
        foreach (['mapUrl' => '在 Google 地圖開啟', 'websiteUrl' => '官方網站', 'ticketUrl' => '前往售票'] as $key => $label) {
            if (!empty($item[$key])) {
                $html .= '<a class="text-link" rel="noopener noreferrer" href="' . self::e($item[$key]) . '">' . $label . ' ↗</a> ';
            }
        }
        if ($group === 'items') {
            $html .= "<div class=\"detail-actions\"><button data-add-stop=\"$id\">安排進旅行</button><button data-favorite=\"$id\" aria-pressed=\"false\">收藏此景點</button></div>";
        }
        $back = ['items' => 'explore', 'films' => 'cinema', 'news' => 'events', 'offers' => 'offers'][$group];
        return $html . '<a class="button button-outline" href="/' . $back . '.html">回到列表 ↗</a></div>';
    }

    /** @return Generator<int,View> */
    public function pages(): Generator
    {
        $museum = null;
        $index = '';
        foreach (self::GROUPS as $group => $segment) {
            $index .= '<section class="route-card"><h2>' . ['items' => '景點與美食', 'films' => '電影', 'news' => '消息', 'offers' => '優惠'][$group] . '</h2><ul>';
            foreach ($this->data[$group] ?? [] as $item) {
                $url = self::url($item, $group);
                if ($url === '/museum.html') {
                    $museum = $item;
                }
                $index .= '<li data-index-item><a href="' . self::e($url) . '">' . self::e($item['name'] ?? $item['title'] ?? '') . '</a></li>';
                $template = ['items' => 'museum', 'films' => 'film-detail', 'offers' => 'offer-detail', 'news' => 'news-detail'][$group] . '.html';
                yield [substr($url, 1), $template, $url, $item, static fn(HTMLDocument $doc) => self::fill($doc, $group === 'offers' ? '#offer-detail-content' : '.detail-page', self::detail($item, $group))];
            }
            $index .= '</ul></section>';
        }
        if (!$museum) {
            yield ['museum.html', 'museum.html', '/museum.html', null, static fn(HTMLDocument $doc) => self::fill($doc, '.detail-page', '<h1>博物館資訊更新中</h1><a href="/explore.html">回到城市散策</a>')];
        }
        yield ['site-map.html', 'site-map.html', '/site-map.html', null, static fn(HTMLDocument $doc) => self::fill($doc, '#public-content-index', $index)];
        foreach (['explore', 'food'] as $kind) {
            yield ["$kind.html", "$kind.html", "/$kind.html", null, function (HTMLDocument $doc) use ($kind) {
                /** @var list<Row> $places */
                $places = $this->data['items'];
                $items = array_filter($places, static fn($item) => $kind === 'explore' || ($item['category'] ?? '') === '美食');
                self::fill($doc, '#place-grid', self::cards(array_values(array_slice($items, 0, 12)), 'items'));
                foreach ($doc->querySelectorAll('[data-category]') as $button) {
                    $category = $button->getAttribute('data-category');
                    $count = $button->querySelector('span');
                    if ($count) {
                        $count->textContent = (string) count(array_filter($items, static fn($row) => $category === 'all' || ($row['category'] ?? '') === $category));
                    }
                }
                self::element($doc, 'body')->setAttribute('data-managed-attractions', 'true');
                self::module($doc, 'attractions');
            }];
        }
        foreach (['privacy', 'terms'] as $kind) {
            yield ["$kind.html", "$kind.html", "/$kind.html", null, function (HTMLDocument $doc) use ($kind) {
                /** @var array<string,string> $general */
                $general = $this->data['general']['values'] ?? [];
                self::element($doc, '[data-policy-version]')->textContent = ($general[$kind . 'Version'] ?? '') ?: (is_string($this->data['policyVersion']) ? $this->data['policyVersion'] : '');
                if (!empty($general[$kind . 'Text'])) {
                    $article = self::element($doc, '[data-policy-kind]');
                    $content = implode('', array_map(static fn($line) => '<p>' . self::e($line) . '</p>', (preg_split('/\R/', $general[$kind . 'Text']) ?: [])));
                    $article->innerHTML = preg_replace_callback('~<!-- POLICY_CONTENT_START -->.*?<!-- POLICY_CONTENT_END -->~s', static fn() => $content, $article->innerHTML) ?? throw new RuntimeException('Invalid policy template.');
                }
            }];
        }
        yield from $this->lists();
        yield from $this->features();
    }
    /** @return Generator<int,View> */
    private function lists(): Generator
    {
        foreach (['events' => ['all','event','city'], 'activities' => ['event'], 'city-news' => ['city'], 'offers' => ['active']] as $page => $categories) {
            $group = $page === 'offers' ? 'offers' : 'news';
            foreach ($categories as $category) {
                $items = array_values(array_filter($this->data[$group], static fn($row) => match ($category) {
                    'all' => true, 'active' => ($row['active'] ?? false), default => ($row['type'] ?? '') === $category,
                }));
                $pages = max(1, (int) ceil(count($items) / 20));
                $href = static function (int $number) use ($page, $category): string {
                    $query = [];
                    if ($page === 'events' && $category !== 'all') {
                        $query['type'] = $category;
                    }
                    if ($number > 1) {
                        $query['page'] = $number;
                    }
                    return "/$page.html" . ($query ? '?' . http_build_query($query) : '');
                };
                for ($n = 1; $n <= $pages; $n++) {
                    $slice = array_slice($items, ($n - 1) * 20, 20);
                    yield ["_content_pages/$page/$category/$n.html", "$page.html", $href($n), null, function (HTMLDocument $doc) use ($page, $slice, $items, $n, $category, $pages, $group, $href) {
                        self::fill($doc, $group === 'news' ? '#news-list' : '#offers-list', self::cards($slice, $group));
                        if ($page === 'events') {
                            self::fill($doc, '.news-featured-lead', self::cards(array_slice($items, 0, 1), $group));
                            $select = self::element($doc, '#news-filter');
                            $select->outerHTML = '<form class="public-content-filter" method="get" action="/events.html"><label for="category">分類</label><select id="category" name="type">' . implode('', array_map(static fn($k, $v) => '<option value="' . $k . '"' . (($category === 'all' ? '' : $category) === $k ? ' selected' : '') . '>' . $v . '</option>', ['', 'event', 'city'], ['全部消息', '活動', '城市消息'])) . '</select><noscript><button>篩選</button></noscript></form>';
                        }
                        $nav = '<nav class="pagination-controls" aria-label="內容分頁">';
                        if ($n > 1) {
                            $nav .= '<a data-content-page href="' . self::e($href($n - 1)) . '">上一頁</a>';
                        }
                        $nav .= "<span>第 {$n}／{$pages} 頁</span>";
                        if ($n < $pages) {
                            $nav .= '<a data-content-page href="' . self::e($href($n + 1)) . '">下一頁</a>';
                        }
                        self::element($doc, 'main')->insertAdjacentHTML(\Dom\AdjacentPosition::BeforeEnd, '<div class="section-pad public-content-controls">' . $nav . '</nav><p class="public-content-status" role="status" tabindex="-1"></p></div>');
                        self::script($doc, 'public-' . $group . '-state', ['items' => $slice, 'page' => $n, 'total' => count($items), 'pageSize' => 20, 'type' => in_array($category, ['all','active'], true) ? '' : $category, 'generation' => $this->data['generation']]);
                        self::module($doc, $group);
                    }];
                }
            }
        }
    }

    /** @return Generator<int,View> */
    private function features(): Generator
    {
        yield ['routes.html', 'routes.html', '/routes.html', null, function (HTMLDocument $doc) {
            $html = '';
            foreach ($this->data['recommendedRoutes'] as $route) {
                $html .= '<article class="route-card"><p class="eyebrow">' . self::e($route['theme']) . '</p><h3>' . self::e($route['title']) . '</h3><p>' . nl2br(self::e($route['summary'])) . '</p><p>' . self::e($route['durationMinutes']) . ' 分鐘</p><ol class="route-stop-links">';
                foreach ($route['stops'] as $stop) {
                    $html .= '<li><a href="' . self::e($stop['url']) . '">' . self::e($stop['name']) . '</a> ' . self::e($stop['suggestedTime']) . '<p>' . self::e($stop['note']) . '</p></li>';
                }
                $html .= '</ol><a class="button button-dark" href="/planner.html?route=' . rawurlencode($route['id']) . '">套用這條路線 ↗</a></article>';
            }
            self::fill($doc, '#route-cards', $html ?: '<p>目前沒有推薦行程。</p>');
        }];
        $home = $this->data['home'];
        $period = $this->data['filmPeriod'];
        yield ['cinema.html', 'cinema.html', '/cinema.html', null, function (HTMLDocument $doc) use ($period, $home) {
            $rows = [];
            foreach ($this->data['films'] as $film) {
                foreach (($film['screenings'] ?? []) as $session) {
                    if ($session['startsAt'] >= $period['from'] && $session['startsAt'] < $period['to']) {
                        $rows[] = [$session['startsAt'], $film];
                    }
                }
            }
            usort($rows, static fn($a, $b) => strcmp($a[0], $b[0]));
            $html = '';
            foreach ($rows as [$start, $film]) {
                $local = (new \DateTimeImmutable($start))->setTimezone(new \DateTimeZone('Asia/Taipei'));
                $html .= '<article class="cinema-row">' . self::picture($film, 'cinema-poster') . '<div class="cinema-date">' . $local->format('m/d') . '</div><div class="cinema-info"><h3>' . self::e($film['title'] ?? '') . '</h3><p>' . self::e($film['synopsis'] ?? '') . '</p></div><div class="cinema-time">' . $local->format('H:i') . '</div><a class="button button-outline" href="' . self::e(self::url($film, 'films')) . '">場次介紹 ↗</a></article>';
            }
            self::fill($doc, '#cinema-list', $html ?: '<p>目前沒有本週映演場次。</p>');
            self::element($doc, '#film-period')->textContent = substr($period['from'], 0, 10) . ' 起';
            self::fill($doc, '.museum-info', '<h2>' . self::e($home['museum']['name'] ?? '博物館資訊更新中') . '</h2><p>' . self::e($home['museum']['address'] ?? '') . '</p><a href="/museum.html">查看館舍介紹</a>');
            $note = $doc->querySelector('.demo-note');
            if ($note) {
                $note->textContent = '實際放映資訊請以最新公告為準。';
            }
            self::script($doc, 'film-publication', ['total' => $home['filmTotal']]);
            self::module($doc, 'films');
        }];
        yield ['index.html', 'index.html', '/index.html', null, function (HTMLDocument $doc) use ($home) {
            self::fill($doc, '.intro-copy', '<p>' . self::e($home['museum']['summary'] ?? '博物館參觀資訊更新中。') . '</p><p>' . self::e($home['museum']['description'] ?? '') . '</p>');
            $featured = self::element($doc, '.museum-feature');
            $featured->outerHTML = $home['featured'] ? '<a class="museum-feature" href="' . self::e(self::url($home['featured'], 'items')) . '">' . self::picture($home['featured'], 'museum-photo') . '<div class="museum-feature-label"><strong>' . self::e($home['featured']['name'] ?? '') . '</strong></div></a>' : '<p>精選景點即將更新。</p>';
            $films = '';
            foreach ($home['films'] as $i => $film) {
                $films .= '<article class="film-card reveal in-view' . ($i === 0 ? ' film-featured' : '') . '">' . self::picture($film, 'film-art') . '<div class="film-meta"><span>' . self::e($film['genre'] ?? '城市放映') . '</span></div><h3>' . self::e($film['title'] ?? '') . '</h3><p>' . self::e($film['synopsis'] ?? '') . '</p><div class="film-footer"><span>' . self::date($film['screenings'][0]['startsAt'] ?? '', 'm/d H:i') . '</span><a class="round-arrow small" aria-label="查看電影詳情" href="' . self::e(self::url($film, 'films')) . '">↗</a></div></article>';
            }
            self::fill($doc, '.screening-grid', $films ?: '<p>目前沒有本週映演場次。</p>');
            $news = '';
            foreach ($home['news'] as $post) {
                $stamp = ($post['eventStartAt'] ?? '') ?: ($post['publishAt'] ?? '');
                $news .= '<a class="event-row reveal in-view" href="' . self::e(self::url($post, 'news')) . '" target="_blank" rel="noopener noreferrer"><span class="event-date"><b>' . self::date($stamp, 'd') . '</b><small lang="en">' . self::date($stamp, 'M / D') . '</small></span><span class="event-type">' . (($post['type'] ?? '') === 'event' ? '活動消息' : '城市消息') . '</span><strong>' . self::e($post['title'] ?? '') . '</strong><span class="event-location">' . self::e($post['eventLocation'] ?? '') . '</span><span class="event-arrow">↗</span><span class="sr-only">（另開新分頁）</span></a>';
            }
            self::fill($doc, '.event-list', $news ?: '<p>目前沒有活動與消息。</p>');
            $note = $doc->querySelector('.demo-note');
            if ($note) {
                $note->textContent = '實際放映資訊請以影像博物館最新公告為準。';
            }
            self::script($doc, 'home-publication', [...$home, 'generation' => $this->data['generation']]);
        }];
    }
}

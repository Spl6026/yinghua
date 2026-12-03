<?php

declare(strict_types=1);

namespace Yinghua\Adapters;

use Dom\HTMLDocument;
use Generator;
use RuntimeException;

/** 從已建置的前端 HTML 填入公開快照，模板、CSS、模組與後台共用同一版本。
 * @phpstan-import-type Row from PhpPublicationViews
 * @phpstan-import-type Snapshot from PhpPublicationViews
 */
final class PhpPublicationPages
{
    public function __construct(private readonly string $source) {}

    /** @param Snapshot $snapshot
     * @return Generator<string,string>
     */
    public function generate(array $snapshot): Generator
    {
        $fixed = dirname($this->source) . '/fixed';
        $origin = rtrim($snapshot['origin'], '/');
        $links = [];
        $publicImages = [];
        foreach (['items', 'films', 'news', 'offers'] as $collection) {
            /** @var list<Row> $records */
            $records = $snapshot[$collection];
            foreach ($records as $record) {
                foreach ([$record['image'] ?? '', ...($record['bodyImages'] ?? [])] as $image) {
                    if ($image !== '') {
                        $publicImages[$image] = true;
                    }
                }
            }
        }
        $views = new PhpPublicationViews($snapshot);
        foreach ($views->pages() as [$file, $template, $url, $item, $fill]) {
            $html = file_get_contents($fixed . '/' . $template);
            if ($html === false) {
                throw new RuntimeException('Missing built page: ' . $template);
            }
            $doc = HTMLDocument::createFromString($html, LIBXML_NOERROR, 'UTF-8');
            $fill($doc);
            $asset = $doc->querySelector('link[rel="stylesheet"][href*="?v="]')?->getAttribute('href') ?? '';
            $version = parse_url($asset, PHP_URL_QUERY);
            foreach (['member-actions', 'places', 'films', 'public-content', 'ui-consistency'] as $style) {
                $path = '/assets/css/' . $style . '.css';
                $doc->querySelector('link[href^="' . $path . '"]')?->remove();
                $link = $doc->createElement('link');
                $link->setAttribute('rel', 'stylesheet');
                $link->setAttribute('href', $path . ($version ? '?' . $version : ''));
                $doc->head?->appendChild($link);
            }
            /** @var array{defaults?:array<string,string>,overrides?:list<array{target:array{type:string,path?:string,id?:string},title?:string,description?:string,keywords?:string,robots?:string,ogImageUrl?:string}>} $seo */
            $seo = $snapshot['seo'];
            $defaults = $seo['defaults'] ?? [];
            $override = [];
            $specific = [];
            $pathname = explode('?', $url, 2)[0];
            $kind = match (explode('/', $pathname)[1]) {
                'places', 'museum.html' => 'attraction', 'films' => 'film',
                'news' => 'news', 'offers' => 'offer', default => '',
            };
            $pattern = preg_replace('~/[^/]+\.html$~', '/*.html', $pathname);
            foreach ($seo['overrides'] ?? [] as $row) {
                $target = $row['target'];
                if ($target['type'] === 'page' && (($target['path'] ?? null) === $pathname || (($target['path'] ?? null) === $pattern && !$override))) {
                    $override = $row;
                } elseif ($kind !== '' && $target['type'] === $kind && isset($item['id']) && ($target['id'] ?? null) === $item['id']) {
                    $specific = $row;
                }
            }
            $settings = array_replace($defaults, array_filter($override, 'is_string'), array_filter($specific, 'is_string'));
            $brand = $defaults['siteName'] ?? '映畫竹塹';
            $titleNode = $doc->querySelector('title') ?? throw new RuntimeException('Missing page title.');
            $baseTitle = $item['name'] ?? $item['title'] ?? explode('｜', ($titleNode->textContent ?? ''))[0];
            $title = ($specific['title'] ?? '') ?: (($item['seoTitle'] ?? '') ?: (($override['title'] ?? '') ?: $baseTitle . ($defaults['titleSuffix'] ?? '｜映畫竹塹')));
            if (preg_match('/[?&]page=([1-9][0-9]*)/', $url, $matches)) {
                $title .= '・第 ' . $matches[1] . ' 頁';
            }
            $titleNode->textContent = $title;
            $description = ($specific['description'] ?? '') ?: (($item['seoDescription'] ?? '') ?: (($override['description'] ?? '') ?: ($item['summary'] ?? $item['synopsis'] ?? $item['description'] ?? $doc->querySelector('meta[name="description"]')?->getAttribute('content') ?? '')));
            $canonical = (rtrim($defaults['canonicalOrigin'] ?? '', '/') ?: $origin) . $url;
            $doc->querySelector('link[rel="canonical"]')?->setAttribute('href', $canonical);
            $image = ($settings['ogImageUrl'] ?? '') ?: (($item['image'] ?? '') ?: '/assets/image-placeholder.svg');
            $imagePath = parse_url($image, PHP_URL_PATH);
            $imageHost = parse_url($image, PHP_URL_HOST);
            if ((is_string($imagePath) && str_starts_with($imagePath, '/media/')
                && ($imageHost === null || in_array($imageHost, [parse_url($origin, PHP_URL_HOST), parse_url($canonical, PHP_URL_HOST)], true))
                && !isset($publicImages[$imagePath]) && !isset($publicImages[$image]))
                || (!str_starts_with($image, '/') && !preg_match('~^https?://~i', $image))) {
                $image = '/assets/image-placeholder.svg';
            }
            if (str_starts_with($image, '/')) {
                $image = $origin . $image;
            }
            $robots = $settings['robots'] ?? 'index,follow';
            foreach (['description' => $description, 'robots' => $robots, 'googlebot' => $robots, 'keywords' => $settings['keywords'] ?? '', 'google-site-verification' => $settings['googleVerification'] ?? '', 'msvalidate.01' => $settings['bingVerification'] ?? '', 'twitter:site' => $settings['twitterSite'] ?? '', 'twitter:card' => $settings['twitterCard'] ?? 'summary_large_image', 'og:type' => $kind ? 'article' : 'website', 'og:title' => $title, 'og:url' => $canonical, 'og:description' => $description, 'og:site_name' => $brand, 'og:image' => $image, 'twitter:image' => $image, 'twitter:title' => $title, 'twitter:description' => $description] as $key => $value) {
                $attribute = str_starts_with($key, 'og:') ? 'property' : 'name';
                $node = $doc->querySelector("meta[$attribute=\"$key\"]");
                if (!$node && $value !== '') {
                    $node = $doc->createElement('meta');
                    $node->setAttribute($attribute, $key);
                    $doc->head?->appendChild($node);
                }
                $node?->setAttribute('content', $value);
            }
            foreach ($doc->querySelectorAll('.brand-copy strong') as $node) {
                $node->textContent = $brand;
            }
            foreach ($doc->querySelectorAll('[data-site-copyright]') as $node) {
                $node->textContent = '© 2026 ' . $brand . '・新竹城市生活指南';
            }
            $contact = $snapshot['general']['values']['contactEmail'] ?? '';
            $footer = $doc->querySelector('footer a[href="/site-map.html"]');
            if ($footer && is_string($contact) && $contact !== '') {
                $a = $doc->createElement('a');
                $a->setAttribute('href', 'mailto:' . $contact);
                $a->textContent = '聯絡我們';
                $footer->before($a);
            }
            /** @var array<string,array<string,array{url:string,image:string,title:string}|null>> $byPath */
            $byPath = $snapshot['detailNeighbors'] ?? [];
            $cards = '';
            foreach (['previous' => '上一篇', 'next' => '下一篇'] as $direction => $label) {
                $neighbor = $byPath[$pathname][$direction] ?? null;
                if ($neighbor === null || !preg_match('~^/(?:museum\.html|(?:places|films|news|offers)/[a-z0-9-]+\.html)$~D', $neighbor['url'])) {
                    continue;
                }
                $escape = static fn(string $value): string => htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
                $thumbnail = preg_match('~^(?:https?://|/media/)~', $neighbor['image']) ? $neighbor['image'] : '/assets/image-placeholder.svg';
                $cards .= '<a class="article-neighbor article-neighbor-' . $direction . '" href="' . $escape($neighbor['url']) . '"><img alt="" loading="lazy" width="240" height="160" src="' . $escape($thumbnail) . '"><span class="article-neighbor-copy"><span class="article-neighbor-label">' . $label . '</span><strong>' . $escape($neighbor['title']) . '</strong></span></a>';
            }
            if ($cards !== '') {
                $doc->querySelector('main')?->insertAdjacentHTML(\Dom\AdjacentPosition::BeforeEnd, '<nav class="article-neighbors" aria-label="同主題文章導覽"><h2>繼續閱讀</h2><div class="article-neighbor-grid">' . $cards . '</div></nav>');
            }
            $listContext = $doc->querySelector('#public-list-seo');
            if ($listContext) {
                $client = json_decode($listContext->textContent ?? '{}', true, flags: JSON_THROW_ON_ERROR);
                $listContext->textContent = PhpPublicationViews::json(['origin' => $origin, 'publicImages' => array_keys($publicImages), 'catalog' => is_array($client) ? ($client['catalog'] ?? []) : [], 'seo' => ['defaults' => $defaults, 'overrides' => array_values(array_filter($seo['overrides'] ?? [], static fn($r) => $r['target']['type'] === 'page' && ($r['target']['path'] ?? '') === $pathname))]]);
            }
            $doc->querySelector('script[type="application/ld+json"]')?->remove();
            if (!preg_match('/\b(noindex|none)\b/i', $robots) && !($url === '/museum.html' && !$item)) {
                $base = rtrim($defaults['canonicalOrigin'] ?? '', '/') ?: $origin;
                $site = ['@type' => 'WebSite', '@id' => $base . '/#website', 'name' => $brand, 'url' => $base . '/index.html', 'inLanguage' => 'zh-Hant-TW', 'publisher' => ['@id' => $base . '/#organization']];
                $org = ['@type' => 'Organization', '@id' => $base . '/#organization', 'name' => $brand, 'url' => $base . '/index.html'];
                $webpage = ['@type' => 'WebPage', '@id' => $canonical . '#webpage', 'name' => $title, 'url' => $canonical, 'inLanguage' => 'zh-Hant-TW', 'isPartOf' => ['@id' => $site['@id']]];
                $graph = [$site, $org];
                if ($item) {
                    $event = ($item['type'] ?? '') === 'event' && !empty($item['eventStartAt']) && !empty($item['eventLocation']);
                    $entity = ['@id' => $canonical . '#content', 'url' => $canonical, 'name' => $baseTitle, 'description' => $description, '@type' => match ($kind) {
                        'film' => 'Movie', 'offer' => 'Offer', 'news' => $event ? 'Event' : 'Article', default => $url === '/museum.html' ? 'Museum' : (in_array($item['category'] ?? '', ['美食','在地店家'], true) ? 'LocalBusiness' : 'TouristAttraction'),
                    }];
                    if ($event) {
                        $entity['startDate'] = $item['eventStartAt'];
                        $entity['location'] = ['@type' => 'Place', 'name' => $item['eventLocation']];
                    }
                    $webpage['mainEntity'] = ['@id' => $entity['@id']];
                    $graph[] = $entity;
                }
                $graph[] = $webpage;
                $schema = $doc->createElement('script');
                $schema->setAttribute('type', 'application/ld+json');
                $schema->textContent = PhpPublicationViews::json(['@context' => 'https://schema.org', '@graph' => $graph]);
                $doc->head?->appendChild($schema);
                $links[] = $canonical;
            }
            yield $file => $doc->saveHtml();
        }
        $sitemap = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
        foreach (array_unique($links) as $link) {
            $sitemap .= '<url><loc>' . htmlspecialchars($link, ENT_XML1 | ENT_QUOTES, 'UTF-8') . '</loc></url>';
        }
        yield 'sitemap.xml' => $sitemap . '</urlset>';
        yield 'robots.txt' => "User-agent: *\nDisallow: /admin/\nSitemap: $origin/sitemap.xml\n";
    }
}

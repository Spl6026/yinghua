"""以同一份本機公開快照驗證 Node 與 cPanel，並在隔離的 cPanel 入口測試舊網址。"""
import hashlib
import json
import re
import runpy
import subprocess
import sys
import tempfile
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import urlopen, build_opener, HTTPRedirectHandler, Request
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/operations'))


def run(*args, data=None):
    return subprocess.run(args, cwd=ROOT, input=data, stdout=subprocess.PIPE, check=True).stdout


class DetailOutline(HTMLParser):
    """取出詳情內文的標籤、樣式類別、連結與文字，忽略屬性順序及空白。"""
    KEEP = ('class', 'href', 'datetime', 'data-add-stop', 'data-favorite')

    def __init__(self):
        super().__init__()
        self.depth = 0
        self.outline = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if self.depth or attrs.get('class') == 'detail-body':
            self.depth += tag not in ('br', 'img')
            self.outline.append((tag, *(attrs.get(key) for key in self.KEEP)))

    def handle_endtag(self, tag):
        self.depth -= bool(self.depth)

    def handle_data(self, data):
        if self.depth and data.strip():
            self.outline.append(' '.join(data.split()))


def detail_outline(html):
    parser = DetailOutline()
    parser.feed(html)
    assert parser.outline, 'missing detail body'
    return parser.outline


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def check_routes(base, aliases):
    opener = build_opener(NoRedirect())

    def visit(path, method='GET'):
        try:
            reply = opener.open(Request(base + path, method=method), timeout=12)
        except HTTPError as error:
            reply = error
        with reply:
            return reply.status, reply.headers, reply.read().decode()

    for old, target in aliases.items():
        status, headers, _ = visit(old)
        assert (status, headers.get('Location')) == (301, target), old
        assert visit(target)[0] == 200, target
    missing = ['/missing.html', '/missing/path/page.html', '/404.html']
    missing += [f'/{group}/missing-visitor.html' for group in ['places', 'films', 'news', 'offers']]
    missing += [f'/{kind}-detail.html?id=missing' for kind in ['place', 'film', 'news', 'offer']]
    missing += [f'/{page}.html?page={n}' for page in ['events', 'activities', 'city-news', 'offers'] for n in ['0', 'abc', '99999']]
    for path in missing:
        status, headers, body = visit(path)
        assert status == 404 and headers.get_content_type() == 'text/html' and '回到首頁' in body, path
        status, _, body = visit(path, 'HEAD')
        assert status == 404 and not body, path
    print(f'{len(aliases)} redirects and {len(missing)} GET/HEAD error pages passed')


def verify(stage, snapshot):
    private = stage / 'yinghua-private'
    aliases = {}
    details = ['/museum.html']
    for key, group, alias_key, kind in [
        ('items', 'places', 'aliases', 'place'), ('films', 'films', 'filmAliases', 'film'),
        ('news', 'news', 'newsAliases', 'news'), ('offers', 'offers', 'offerAliases', 'offer')
    ]:
        row = next(r for r in snapshot[key] if r['url'].startswith('/' + group + '/'))
        details.append(row['url'])
        old = f'/{group}/regression-previous-slug.html'
        snapshot[alias_key] = dict(snapshot[alias_key]) | {old: row['url']}
        aliases[old] = aliases[f"/{kind}-detail.html?id={row['id']}"] = row['url']
    (private / 'environment.php').write_text("""<?php
putenv('APP_URL=http://' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
putenv('DB_DATABASE=yinghua_test');
putenv('PUBLICATION_ENGINE=php');
putenv('FRONTEND_SOURCE_PATH=/site/yinghua-private/frontend');
putenv('PUBLICATION_PATH=/tmp/publication-regression');
""", encoding='utf8')
    cid = run('docker','compose','run','--no-deps','-d','-p','127.0.0.1::8085','-v',f'{stage}:/site:ro',
              'app','php','-S','0.0.0.0:8085','/site/public_html/index.php').decode().strip().splitlines()[-1]
    try:
        port = run('docker','port',cid,'8085/tcp').decode().strip().split(':')[-1]
        base = 'http://127.0.0.1:' + port
        for empty in [False, True]:
            if empty:
                for key in ['items','films','news','offers']:
                    snapshot[key] = []
                snapshot['home'].update(museum=None,featured=None,films=[],news=[],filmTotal=0)
            snapshot['nextRefreshAt'] = int(time.time()) + 3600
            snapshot['generation'] = hashlib.sha256(json.dumps(snapshot).encode()).hexdigest()
            data = json.dumps(snapshot, ensure_ascii=False).encode()
            run('docker','exec','-i',cid,'php','-r',"""
require '/site/yinghua-private/environment.php'; require '/site/yinghua-private/backend/vendor/autoload.php';
if (!is_dir(getenv('PUBLICATION_PATH'))) mkdir(getenv('PUBLICATION_PATH'));
(new Yinghua\\Adapters\\PhpContentRenderer(new Yinghua\\Config()))->render(json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR));
""",data=data)
            if not empty:
                check_routes(base, aliases)
            # 在容器的 Linux 暫存目錄發布，保留 Node 使用的符號連結行為。
            pages = ['index.html','cinema.html','explore.html','food.html','_content_pages/events/all/1.html','_content_pages/offers/active/1.html']
            if not empty:
                pages += [url.lstrip('/') for url in details]
            node = run('docker','compose','run','--rm','--no-deps','-T','frontend','sh','-ec',
                       'node scripts/publish.mjs /tmp/regression >&2; node -e \'const fs=require("fs");console.log(JSON.stringify(process.argv.slice(1).map(p=>fs.readFileSync("/tmp/regression/current/"+p,"utf8"))))\' "$@"',
                       'verify',*pages,data=data)
            for route, html, marker in zip(['/', '/cinema.html','/explore.html','/food.html','/events.html','/offers.html'], json.loads(node),
                    ['id="home-film-period"','id="film-period"','目前尚無公開景點。','目前尚無公開美食。','目前沒有已發布的消息。','目前沒有進行中的優惠。']):
                with urlopen(base + route,timeout=12) as response:
                    actual = response.read().decode()
                if marker.startswith('id='):
                    for text in [html, actual]:
                        assert re.search(marker + r'>[^<]*(?:<[^>]+>[^<]*</[^>]+>)?[^<]*\d\d\.\d\d — \d\d\.\d\d', text), route
                    assert re.search(r'\d\d\.\d\d — \d\d\.\d\d',html)[0] == re.search(r'\d\d\.\d\d — \d\d\.\d\d',actual)[0]
                else:
                    assert (marker in html) == (marker in actual), route
                    if empty: assert marker in actual, route
            if not empty:
                for route, html in zip(details, json.loads(node)[-len(details):]):
                    with urlopen(base + route, timeout=12) as response:
                        assert detail_outline(response.read().decode()) == detail_outline(html), route
            print('Publication parity passed, empty =', empty)
    finally:
        run('docker','rm','-f',cid)


if __name__ == '__main__':
    # python scripts/operations/test-cpanel-publication.py <正式 vendor 路徑>
    snapshot = json.loads(run('docker','compose','exec','-T','app','cat','/var/www/publication/current/.snapshot.json'))
    with tempfile.TemporaryDirectory(dir=ROOT/'releases') as tmp:
        stage = Path(tmp)
        runpy.run_path(str(ROOT/'scripts/operations/build-cpanel.py'))['build'](stage,'https://cpanel-build.invalid',Path(sys.argv[1]).resolve())
        verify(stage,snapshot)

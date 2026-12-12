"""在開發機組裝 cPanel 檔案；只將明確選取的公開資產放進 public_html。"""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from cpanel_database import OUTPUT as EMPTY_DATABASE, source_digest

ROOT = Path(__file__).resolve().parents[2]
PLACEHOLDER_ORIGIN = 'https://cpanel-build.invalid'


def build(root, origin, vendor):
    public = root / 'public_html'
    private = root / 'yinghua-private'
    public.mkdir()
    private.mkdir()
    frontend = private / 'frontend'
    for directory in ('src', 'config', 'public', 'database', 'bin'):
        shutil.copytree(ROOT / 'backend' / directory, private / 'backend' / directory)
    for filename in ('composer.json', 'composer.lock', 'resources/openapi.json', 'resources/role-templates.json'):
        destination = private / 'backend' / filename
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / 'backend' / filename, destination)
    lock = json.loads((private / 'backend/composer.lock').read_text(encoding='utf8'))
    installed = json.loads((vendor / 'composer/installed.json').read_text(encoding='utf8'))
    def versions(packages):
        return {p['name']: (p['version'], p.get('dist', {}).get('reference')) for p in packages}
    if versions(lock['packages']) != versions(installed['packages']):
        raise ValueError('vendor 套件與正式 composer.lock 不一致')
    shutil.copytree(vendor, private / 'backend/vendor')
    for directory in ('assets', 'templates', 'resources', 'pages', 'scripts'):
        shutil.copytree(ROOT / 'frontend' / directory, frontend / directory)
    for kind in ('film', 'news', 'offer'):
        name = kind + '-detail.html'
        shutil.copy2(frontend / 'templates' / name, frontend / 'pages' / name)
    subprocess.run(['node', 'scripts/build.mjs'], cwd=frontend, check=True,
                   env={**os.environ, 'APP_URL': origin})
    fixed = private / 'fixed'
    (frontend / 'dist').rename(fixed)
    (fixed / 'assets').rename(public / 'assets')
    catalog = json.loads((frontend / 'resources/seo-pages.json').read_text(encoding='utf8'))
    shells = [page['path'] for page in catalog if page['protected']]
    shells += ['/admin/' + page.name for page in (fixed / 'admin').glob('*.html')]
    (private / 'shells.php').write_text('<?php return ' + repr(sorted(shells)) + ';\n', encoding='utf8')
    for route in shells:
        relative = route.lstrip('/')
        target = public / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        html = (fixed / relative).read_text(encoding='utf8')
        target.write_text(html.replace(PLACEHOLDER_ORIGIN + '/', '/'), encoding='utf8')
    shutil.rmtree(frontend / 'scripts')
    for directory in ('pages', 'templates', 'assets'):
        shutil.rmtree(frontend / directory)
    for name in ('.htaccess', 'index.php'):
        shutil.copy2(ROOT / 'deploy/cpanel' / name, public / name)
    shutil.copytree(ROOT / 'deploy/cpanel/api', public / 'api')
    rules = public / '.htaccess'
    paths = '|'.join(re.escape(route.lstrip('/')) for route in sorted(shells))
    # 固定頁由 Apache 直接送出，不會經過 PHP 的網址檢查，所以在這裡轉到 HTTPS。
    # 網址寫死為正式網域，不沿用請求的 Host。憑證更新要能用 HTTP 讀取 .well-known。
    https = '' if origin == PLACEHOLDER_ORIGIN else (
        'RewriteCond %{HTTPS} !=on\n'
        'RewriteCond %{REQUEST_URI} !^/\\.well-known/\n'
        f'RewriteRule ^ {origin}%{{REQUEST_URI}} [R=301,END]\n')
    rules.write_text(rules.read_text(encoding='utf8').replace('# HTTPS_RULE\n', https).replace(
        '# STATIC_HTML_RULE', f'RewriteRule ^(?:{paths})$ - [END]'
    ), encoding='utf8')
    shutil.copy2(ROOT / 'deploy/cpanel/refresh-publication.php', private)
    shutil.copy2(ROOT / 'deploy/cpanel/environment.example.php', private)
    with EMPTY_DATABASE.open(encoding='utf8') as sql:
        if sql.readline().rstrip() != '-- Source SHA256: ' + source_digest():
            raise ValueError('資料庫結構已更新，請先執行 python scripts/operations/cpanel_database.py')
    shutil.copy2(EMPTY_DATABASE, private / 'empty-database.sql')
    shutil.copy2(ROOT / 'docs/CPANEL.md', private / 'README.md')
    (private / 'version.txt').write_text(subprocess.check_output(
        ['git', 'rev-parse', '--short=12', 'HEAD'], cwd=ROOT, text=True).strip(), encoding='ascii')
    for path in ('storage/media', 'storage/publication'):
        (private / path).mkdir(parents=True)


def main():
    from urllib.parse import urlsplit
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', default=PLACEHOLDER_ORIGIN)
    parser.add_argument('--vendor', type=Path, required=True)
    args = parser.parse_args()
    origin = urlsplit(args.origin)
    if origin.scheme != 'https' or not origin.hostname or origin.username or origin.password or origin.path not in ('', '/') or origin.query or origin.fragment:
        parser.error('需要完整的 HTTPS 網站來源')
    if not (args.vendor / 'autoload.php').is_file():
        parser.error('請指定與 backend/composer.lock 同版的正式 vendor 目錄')
    output = ROOT / 'releases'
    output.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as temporary:
        stage = Path(temporary) / 'upload'
        stage.mkdir()
        build(stage, args.origin.rstrip('/'), args.vendor)
        version = (stage / 'yinghua-private/version.txt').read_text(encoding='ascii')
        name = version if args.origin.rstrip('/') == PLACEHOLDER_ORIGIN else f'{version}-{origin.hostname}'
        destination = output / name
        if destination.exists():
            parser.exit(1, f'發布目錄已存在，為保留原始交付內容未覆寫：{destination}\n')
        stage.rename(destination)
        print(destination)


if __name__ == '__main__':
    main()

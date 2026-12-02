import { homeErrorView } from './home-error-view.mjs';
// 固定 HTML 頁面在前端建置時組合，PHP 不輸出任何畫面。
import { readFile, writeFile, mkdir, readdir, cp, rm, mkdtemp, rename, copyFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSeoHead } from './seo-head.mjs';
import { DEFAULT_POLICY_VERSION, renderPolicyVersion } from './policy-pages.mjs';
import { annotateEnglishPassages } from './language-passages.mjs';
import { finalizePage, loadTemplates, markActiveNavigation } from './page-pipeline.mjs';
import { assetVersion, versionModuleFiles } from './asset-version.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const live = join(root, 'dist');
const modulePreloadCache = new Map();
const version = assetVersion(root);
const seoCatalog = JSON.parse(await readFile(join(root, 'resources/seo-pages.json'), 'utf8'));
const stage = await mkdtemp(join(root, '.frontend-build-'));
let preserveBackup = false;
try {
  const output = join(stage, 'new');
  await mkdir(output);
  const templates = await loadTemplates(root);
  async function pages(directory) {
    const result = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) result.push(...(await pages(path)));
      else if (entry.name.endsWith('.html')) result.push(path);
    }
    return result;
  }
  const routes = [];
  // 內容新增／編輯頁保留原型上方的「返回列表」連結，其他後台頁則維持「查看網站」。
  const adminBackLinks = {
    'admin/route-add.html': ['/admin/routes.html', '← 返回推薦行程'],
    'admin/route-edit.html': ['/admin/routes.html', '← 返回推薦行程'],
    'admin/news-add.html': ['/admin/news.html', '← 返回消息與活動'],
    'admin/news-edit.html': ['/admin/news.html', '← 返回消息與活動'],
    'admin/offer-add.html': ['/admin/offers.html', '← 返回店家優惠'],
    'admin/offer-edit.html': ['/admin/offers.html', '← 返回店家優惠'],
    'admin/place-add.html': ['/admin/places.html', '← 返回景點與店家'],
    'admin/place-edit.html': ['/admin/places.html', '← 返回景點與店家'],
    'admin/film-add.html': ['/admin/films.html', '← 返回本週映演'],
    'admin/film-edit.html': ['/admin/films.html', '← 返回本週映演'],
  };
  for (const source of await pages(join(root, 'pages'))) {
    const route = relative(join(root, 'pages'), source).split(sep).join('/');
    let html = renderPolicyVersion(
      await readFile(source, 'utf8'),
      process.env.TERMS_VERSION || DEFAULT_POLICY_VERSION
    );
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.split('｜')[0] ?? '映畫竹塹';
    html = html.replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
      if (name === 'ADMIN_TOPBAR' && adminBackLinks[route]) {
        const [href, label] = adminBackLinks[route];
        return templates[name].replace(
          /<a class="admin-preview"[^>]*>[^<]*<\/a>/,
          `<a class="admin-preview" href="${href}">${label}</a>`
        );
      }
      if (name === 'SITE_HEADER') return markActiveNavigation(templates[name], '/' + route);
      if (name === 'PAGE_TITLE') return title;
      if (!(name in templates)) throw new Error(`Unknown template: ${name}`);
      return templates[name];
    });
    html = html.replaceAll('{{PAGE_TITLE}}', title);
    // 固定頁、保護頁與發布頁共用同一套 head；任何 query 都不含私人資料。
    html = renderSeoHead(html, {
      path: '/' + route,
      title: html.match(/<title>([^<]*)<\/title>/)?.[1],
      description: html.match(/<meta name="description" content="([^"]*)"/)?.[1],
      catalog: seoCatalog,
      origin: process.env.APP_URL || 'http://localhost:8080',
    });
    if (html.includes('{{')) throw new Error(`Unresolved template: ${route}`);
    const target = join(output, route);
    await mkdir(dirname(target), { recursive: true });
    html = finalizePage(html, {
      assetsRoot: join(root, 'assets'),
      version,
      preloadCache: modulePreloadCache,
    });
    await writeFile(target, annotateEnglishPassages(html));
    // 內部使用的 503 回應頁資產，不列入固定公開頁、sitemap 或正常發布資料。
    if (route === 'index.html')
      await writeFile(
        join(output, 'home-unavailable.response'),
        annotateEnglishPassages(homeErrorView(html))
      );
    routes.push(`/${route}`);
  }
  await cp(join(root, 'assets'), join(output, 'assets'), { recursive: true });
  await mkdir(join(output, 'assets/js/core'), { recursive: true });
  await writeFile(
    join(output, 'assets/js/core/routes.js'),
    `export const routes = new Set(${JSON.stringify(['/', ...routes])});\n`
  );
  // 輸出目錄裡的模組改寫成帶版本號的 import，和 HTML 引用的網址一致；原始檔不動。
  versionModuleFiles(join(output, 'assets'), version);
  // 真正的 robots.txt 由成功的發布版本提供；建置階段不放入可能過時的 sitemap 網址。
  await writeFile(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /admin/\n');
  // 保留掛載中的 dist 目錄。檔案先在同一檔案系統備妥，再逐檔 rename；
  // 發布途中失敗時，按相反順序還原已切換的檔案。
  await mkdir(live, { recursive: true });
  const lock = join(root, '.frontend-install-lock');
  await mkdir(lock);
  try {
    const files = async directory =>
      (await readdir(directory, { recursive: true, withFileTypes: true }))
        .filter(entry => entry.isFile())
        .map(entry => relative(directory, join(entry.parentPath, entry.name)));
    const previous = new Set(await files(live));
    const next = await files(output);
    const installed = [];
    const backup = join(stage, 'previous');
    try {
      for (const file of previous) {
        await mkdir(dirname(join(backup, file)), { recursive: true });
        await copyFile(join(live, file), join(backup, file));
      }
      for (const file of next) {
        const target = join(live, file);
        await mkdir(dirname(target), { recursive: true });
        await rename(join(output, file), target);
        installed.push(file);
      }
      const keep = new Set(next);
      for (const file of previous) {
        if (keep.has(file)) continue;
        await rm(join(live, file));
        installed.push(file);
      }
    } catch (error) {
      try {
        for (const file of installed.reverse()) {
          if (previous.has(file)) await rename(join(backup, file), join(live, file));
          else await rm(join(live, file));
        }
      } catch (rollbackError) {
        preserveBackup = true;
        throw new AggregateError([error, rollbackError], `固定頁還原失敗，備份保留於 ${backup}`);
      }
      throw error;
    }
  } finally {
    if (!preserveBackup) await rm(lock, { recursive: true });
  }
  console.log(`Built ${routes.length} HTML routes with shared templates (assets v=${version}).`);
} finally {
  if (!preserveBackup) await rm(stage, { recursive: true, force: true });
}

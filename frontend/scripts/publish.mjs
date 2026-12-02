// 由 PHP CLI／API 提供已驗證的資料，HTML 只在前端產生。
// 每個 generation 都包含完整的公開資料與頁面，全部寫完後才以原子操作切換 current。
// 這裡只負責流程：讀入快照、依序呼叫各類內容的發布器，最後寫出索引並啟用版本。
// 發布順序決定 sitemap 的項目順序，調整時要一併確認索引輸出。
import {
  readFile,
  writeFile,
  mkdir,
  rename,
  symlink,
  rm,
  realpath,
  readdir,
  stat,
  mkdtemp,
  chmod,
} from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { weeklyFilms, screeningPeriodLabel } from '../assets/js/core/film-view.js';
import { snapshotContent } from '../assets/js/core/content-kinds.js';
import { loadTemplates } from './page-pipeline.mjs';
import { buildSitemaps, robotsText } from './crawler-index.mjs';
import { assetVersion } from './asset-version.mjs';
import { createPagePublisher } from './publish-page.mjs';
import { publishAttractions } from './public-attractions.mjs';
import { publishFilms } from './public-films.mjs';
import { publishNews } from './public-news.mjs';
import { publishOffers } from './public-offers.mjs';
import { publishRoutes } from './public-routes.mjs';
import { publishStaticPages } from './public-static.mjs';
import { buildHomePage } from './home-page.mjs';

const source = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(process.argv[2] || '/var/www/publication');
// 管線的區塊可能切在一個中文字中間，收齊原始位元組後才解碼。
const chunks = [];
let bytes = 0;
for await (const chunk of process.stdin) {
  bytes += chunk.length;
  if (bytes > 32 * 1024 * 1024) throw new Error('Publication too large');
  chunks.push(chunk);
}
const snapshot = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
const seoCatalog = JSON.parse(await readFile(join(source, 'resources/seo-pages.json'), 'utf8'));
const publicImages = snapshotContent(snapshot)
  .flatMap(item => [item.image, ...(item.bodyImages || [])])
  .filter(Boolean);
if (
  !/^[a-f0-9]{64}$/.test(snapshot.generation) ||
  !Array.isArray(snapshot.items) ||
  !/^https?:\/\//.test(snapshot.origin)
)
  throw new Error('Invalid publication');
const filmItems = weeklyFilms(snapshot.films || [], snapshot.filmPeriod);
const weekLabel = snapshot.filmPeriod ? screeningPeriodLabel(snapshot.filmPeriod) : '';
const generations = join(output, 'generations');
await mkdir(generations, { recursive: true });
let root;
try {
  root = await realpath(join(output, 'current'));
  const saved = JSON.parse(await readFile(join(root, '.snapshot.json'), 'utf8'));
  const manifest = await readFile(join(root, '.files.json'), 'utf8');
  if (
    saved.generation !== snapshot.generation ||
    createHash('sha256').update(manifest).digest('hex') !== saved.filesChecksum
  )
    throw new Error('Publication changed');
  for (const [path, size] of Object.entries(JSON.parse(manifest))) {
    const file = await stat(join(root, path));
    if (!file.isFile() || file.size !== size) throw new Error('Incomplete publication');
  }
} catch {
  root = null;
}

if (!root) {
  root = await mkdtemp(join(generations, snapshot.generation + '-'));
  try {
    const { page, indexEntries } = createPagePublisher({
      source,
      snapshot,
      root,
      templates: await loadTemplates(source),
      seoCatalog,
      publicImages,
      version: assetVersion(source),
      filmItems,
    });
    const museum = snapshot.home ? snapshot.home.museum : snapshot.items.find(item => item.isMuseum);
    const featured = snapshot.home
      ? snapshot.home.featured
      : snapshot.items.find(item => item.featured) || museum;

    await publishAttractions(source, snapshot, page);
    if (Array.isArray(snapshot.films))
      await publishFilms(source, snapshot, page, { filmItems, weekLabel, museum });
    if (Array.isArray(snapshot.news)) await publishNews(source, snapshot, page);
    if (Array.isArray(snapshot.offers)) await publishOffers(source, snapshot, page);
    await publishRoutes(source, snapshot, page);
    // 與原型及後台 SEO 目錄使用同一個標題；舊字串以品牌開頭又被加上後綴，會讓「映畫竹塹」重複出現。
    await page(
      '/index.html',
      await buildHomePage(source, snapshot, { museum, featured, filmItems, weekLabel }),
      '在城市裡，遇見一場好電影｜映畫竹塹',
      '從新竹市影像博物館出發，探索本週電影、城市散策、在地美食、店家優惠、活動消息與新竹旅行提案。',
      featured
    );
    await publishStaticPages(source, snapshot, page, seoCatalog);

    // 索引與 HTML 全部成功才啟用此版本；不掃描 dist 或舊的 generation。
    const canonicalOrigin = snapshot.seo?.defaults?.canonicalOrigin || snapshot.origin;
    for (const [name, xml] of buildSitemaps(indexEntries, canonicalOrigin))
      await writeFile(join(root, name), xml);
    await writeFile(join(root, 'robots.txt'), robotsText(canonicalOrigin));
    // 寫完所有頁面最後才放快照，避免半成品被當成可重用版本。
    const files = {};
    for (const path of await readdir(root, { recursive: true })) {
      const file = await stat(join(root, path));
      if (file.isFile()) files[path] = file.size;
    }
    const manifest = JSON.stringify(files);
    await writeFile(join(root, '.files.json'), manifest);
    const filesChecksum = createHash('sha256').update(manifest).digest('hex');
    await writeFile(join(root, '.snapshot.json'), JSON.stringify({ ...snapshot, filesChecksum }));
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
}
// 同一 volume 的 symlink rename 是啟用點；PHP 與 Nginx 都讀 current。
// 暫存目錄預設只有發布者能進入；啟用前讓 Nginx 可依網址讀檔。
await chmod(root, 0o755);
const temporary = join(output, `.current-${process.pid}`);
await rm(temporary, { force: true });
await symlink(root, temporary);
await rename(temporary, join(output, 'current'));
console.log('Publication activated.');

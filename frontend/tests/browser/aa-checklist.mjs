import { chromium } from 'playwright';
import axe from 'axe-core';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const base = 'http://localhost:8081';
const output = resolve('artifacts/aa-checklist');
const dist = new URL('../../dist/', import.meta.url);
const criteria = {
  '1.1.1': '對照圖片內容、用途、載入失敗及驗證碼替代方式',
  '1.3.2': '比較桌面與窄畫面標題、內容及操作的閱讀順序',
  '1.4.1': '比較灰階畫面的選取、收藏、發布及錯誤狀態',
  '1.4.3': '量測照片、漸層及透明遮罩上的文字',
  '1.4.4': '原生 200% 縮放下走完主要操作',
  '1.4.10': '原生 400% 縮放下走完主要操作並判讀二維布局例外',
  '1.4.11': '量測控制項邊界、圖示、選取及鍵盤焦點',
  '3.1.2': '判讀混合語句、管理員發布內容及專名例外',
  '3.3.3': '送出各類表單錯誤並確認提示包含修正方式',
};

const paths = (await readdir(dist, { recursive: true }))
  .filter(path => path.endsWith('.html'))
  .map(path => '/' + path.replaceAll('\\', '/'))
  .sort();
if (!paths.length) throw new Error('請先建置且發布隔離測試站。');
await mkdir(output, { recursive: true });

const pages = [];
const issues = [];
const errors = [];
const channel = process.env.AA_BROWSER_CHANNEL;
const browser = await chromium.launch(channel ? { channel } : {});
try {
  const authenticated = await browser.newPage();
  const anonymous = await browser.newPage();
  const login = authenticated;
  if (process.env.AA_MEMBER && process.env.AA_PASSWORD) {
    await login.goto(base + '/login.html');
    await login.locator('#email').fill(process.env.AA_MEMBER);
    await login.locator('#password').fill(process.env.AA_PASSWORD);
    await login.getByRole('button', { name: /登入會員/ }).click();
    await login.waitForURL(base + '/index.html');
  }
  if (process.env.AA_ADMIN && process.env.AA_PASSWORD) {
    await login.goto(base + '/admin/login.html');
    await login.getByLabel('管理員帳號').fill(process.env.AA_ADMIN);
    await login.getByLabel('密碼', { exact: true }).fill(process.env.AA_PASSWORD);
    await login.getByRole('button', { name: '登入', exact: true }).click();
    await login.waitForURL(base + '/admin/index.html');
  }
  for (const path of paths) {
    const page = /\/(?:login|register|forgot-password|reset-password)\.html$/.test(path)
      ? anonymous
      : authenticated;
    for (const width of [1280, 320]) {
      try {
        await page.setViewportSize({ width, height: 900 });
        const target = new URL(path, base);
        const id = {
          '/admin/place-edit.html': process.env.AA_PLACE_ID,
          '/admin/admin-edit.html': process.env.AA_ADMIN_ID,
          '/admin/news-edit.html': process.env.AA_NEWS_ID,
          '/admin/offer-edit.html': process.env.AA_OFFER_ID,
          '/admin/route-edit.html': process.env.AA_ROUTE_ID,
          '/admin/film-edit.html': process.env.AA_FILM_ID,
        }[path];
        if (id) target.searchParams.set('id', id);
        const navigate = () => page.goto(target.href, { waitUntil: 'domcontentloaded', timeout: 8000 });
        const response = await navigate().catch(error => {
          if (!error.message.includes('ERR_ABORTED')) throw error;
          return navigate();
        });
        if (await page.locator('#admin-display-name').count()) {
          await page.waitForFunction(
            () => {
              const identity = document.querySelector('#admin-display-name');
              return (
                identity?.textContent.trim() &&
                !identity.textContent.includes('確認登入中') &&
                !document.querySelector('.admin-content[aria-busy="true"],[data-admin-form-loading]')
              );
            },
            null,
            { timeout: 10000 }
          );
        }
        const actual = new URL(page.url());
        if (
          actual.origin !== base ||
          actual.pathname !== path ||
          response?.status() !== (path === '/404.html' ? 404 : 200)
        ) {
          errors.push({ path, width, actual: actual.pathname, status: response?.status() });
          continue;
        }
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.allSettled(
            document
              .getAnimations()
              .filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
              .map(animation => animation.finished)
          );
        });
        const evidence = await page.evaluate(() => {
          const visible = node =>
            node.getClientRects().length && !node.closest('[hidden],[aria-hidden="true"]');
          const images = [...document.querySelectorAll('img,[role="img"]')].filter(visible).map(node => ({
            source: node.getAttribute('src') || node.dataset.imageUrl || '',
            alt: node.getAttribute('alt'),
            label: node.getAttribute('aria-label'),
            labelledBy: node.getAttribute('aria-labelledby'),
          }));
          const sequence = [...document.querySelectorAll('main h1,main h2,main h3,main button,main a')]
            .filter(visible)
            .map(node => {
              const rect = node.getBoundingClientRect();
              return {
                tag: node.tagName,
                text: (node.getAttribute('aria-label') || node.textContent).trim(),
                x: Math.round(rect.x),
                y: Math.round(rect.y),
              };
            });
          const language = [...document.querySelectorAll('main p,main small,main span,main h2')]
            .filter(node => visible(node) && !node.childElementCount && /[A-Za-z]{3,}/.test(node.textContent))
            .map(node => ({ text: node.textContent.trim(), lang: node.closest('[lang]')?.lang }));
          const fields = [...document.querySelectorAll('input:not([type="hidden"]),select,textarea')]
            .filter(visible)
            .map(node => {
              const style = getComputedStyle(node);
              return {
                id: node.id,
                type: node.type,
                required: node.required,
                describedBy: node.getAttribute('aria-describedby'),
                border: style.borderColor,
                background: style.backgroundColor,
              };
            });
          return {
            viewport: innerWidth,
            invalidReferences: [...document.querySelectorAll('[aria-describedby],[aria-labelledby]')]
              .filter(visible)
              .flatMap(node =>
                ['aria-describedby', 'aria-labelledby'].flatMap(attribute =>
                  (node.getAttribute(attribute) || '')
                    .split(/\s+/)
                    .filter(id => id && !document.getElementById(id))
                    .map(id => ({ element: node.id || node.tagName, attribute, id }))
                )
              ),
            scrollWidth: document.documentElement.scrollWidth,
            images,
            sequence,
            language,
            fields,
            accessibility: null,
          };
        });
        evidence.accessibility = await page.locator('body').ariaSnapshot({ timeout: 4000 });
        const details = await page.locator('main a[href]').evaluateAll(links =>
          links
            .map(link => new URL(link.href))
            .filter(
              url =>
                url.origin === location.origin &&
                /^\/(places|films|news|offers|routes)\/[^/]+\.html$/.test(url.pathname)
            )
            .map(url => url.pathname)
        );
        for (const detail of details) if (!paths.includes(detail)) paths.push(detail);
        await page.evaluate(axe.source);
        const audit = await page.evaluate(async () => {
          const results = await window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          });
          const compact = rows =>
            rows.map(({ id, tags, nodes }) => ({
              id,
              tags,
              targets: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
            }));
          return { violations: compact(results.violations), incomplete: compact(results.incomplete) };
        });
        evidence.axe = audit;
        for (const finding of audit.violations) issues.push({ path, width, detail: finding.id, finding });
        pages.push({ path, width, ...evidence });
        for (const reference of evidence.invalidReferences)
          issues.push({ criterion: '1.3.1', path, width, detail: 'ARIA 參照不存在', reference });
        if (evidence.scrollWidth > evidence.viewport + 1)
          issues.push({ criterion: '1.4.10', path, width, detail: '整頁橫向溢出' });
        for (const image of evidence.images) {
          if (image.alt === null && !image.label?.trim() && !image.labelledBy?.trim())
            issues.push({ criterion: '1.1.1', path, width, detail: '圖片缺少名稱', image });
        }
      } catch (error) {
        errors.push({ path, width, detail: error.message });
      }
    }
  }
} finally {
  await browser.close();
}

const reviewPath = process.argv[2];
const reviewed = reviewPath ? JSON.parse(await readFile(reviewPath, 'utf8')) : {};
const checklist = Object.entries(criteria).map(([criterion, review]) => ({
  criterion,
  status:
    issues.some(
      issue =>
        issue.criterion === criterion || issue.finding?.tags.includes('wcag' + criterion.replaceAll('.', ''))
    ) || reviewed[criterion]?.result === 'fail'
      ? 'issue'
      : !errors.length && reviewed[criterion]?.result === 'pass' && reviewed[criterion]?.evidence?.trim()
        ? 'pass'
        : 'review-required',
  review,
  evidence: reviewed[criterion]?.evidence || null,
}));
await writeFile(
  resolve(output, 'report.json'),
  JSON.stringify({ checklist, pages, issues, errors }, null, 2)
);
console.log(
  `完成 ${pages.length} 次頁面檢查，${issues.length} 個自動發現，${errors.length} 個未成功載入或量測。`
);
if (errors.length || issues.length || checklist.some(item => item.status === 'issue')) process.exitCode = 1;
else if (checklist.some(item => item.status !== 'pass')) process.exitCode = 2;

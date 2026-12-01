import { chromium } from 'playwright';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const base = 'http://localhost:8081';
const root = await mkdtemp(join(tmpdir(), 'yinghua-aa-'));
const extension = join(root, 'extension');
const output = resolve('artifacts/aa-checklist');
let context;
const results = [];
try {
  await mkdir(extension);
  await mkdir(output, { recursive: true });
  await writeFile(
    join(extension, 'manifest.json'),
    JSON.stringify({
      manifest_version: 3,
      name: 'Local AA zoom verification',
      version: '1.0',
      host_permissions: ['http://localhost/*'],
      background: { service_worker: 'worker.js' },
    })
  );
  await writeFile(join(extension, 'worker.js'), 'chrome.runtime.onInstalled.addListener(() => {});');
  context = await chromium.launchPersistentContext(join(root, 'profile'), {
    channel: 'chromium',
    viewport: null,
    args: [
      '--window-size=1280,900',
      '--disable-extensions-except=' + extension,
      '--load-extension=' + extension,
    ],
  });
  const worker = context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker'));
  const page = context.pages()[0];
  await page.goto(base + '/index.html');
  for (const factor of [2, 4]) {
    const actual = await worker.evaluate(
      async ({ origin, factor }) => {
        const [tab] = await chrome.tabs.query({ active: true });
        if (new URL(tab.url).origin !== origin) throw new Error('Unexpected test origin');
        await chrome.tabs.setZoom(tab.id, factor);
        return await chrome.tabs.getZoom(tab.id);
      },
      { origin: base, factor }
    );
    assert.ok(Math.abs(actual - factor) < 0.01, 'Browser zoom differs from requested value');
    for (const path of ['/index.html', '/explore.html', '/search.html', '/login.html', '/admin/login.html']) {
      await page.goto(base + path);
      const state = await page.evaluate(() => ({
        viewport: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        devicePixelRatio,
      }));
      const entry = { path, zoom: actual, ...state };
      if (path === '/index.html') {
        await page.locator('.menu-toggle').click();
        await page.locator('#primary-nav a[href="/explore.html"]').click();
        await page.waitForURL(base + '/explore.html');
      }
      if (path === '/search.html' || path.endsWith('/login.html')) {
        const field = page.getByRole(path === '/search.html' ? 'searchbox' : 'textbox').first();
        await field.fill(path === '/search.html' ? '新竹' : 'aa-test@example.test');
        entry.fieldOperable = Boolean(await field.inputValue());
        if (path === '/search.html') {
          await field.press('Enter');
          await page.waitForURL(url => url.searchParams.get('q') === '新竹');
        }
      }
      results.push(entry);
    }
    if (process.env.AA_MEMBER) {
      await context.clearCookies();
      await page.goto(base + '/login.html');
      await page.locator('#email').fill(process.env.AA_MEMBER);
      await page.locator('#password').fill(process.env.AA_PASSWORD);
      await page.getByRole('button', { name: /登入會員/ }).click();
      await page.waitForURL(base + '/index.html');
      await page.goto(base + '/planner.html');
      await page.locator('#overview-new-trip').click();
      await page.locator('#trip-title').fill('縮放驗收');
      await page.locator('#reload-trip').click();
      const dialog = page.getByRole('alertdialog');
      await dialog.getByRole('button', { name: '取消' }).click();
      assert.equal(await page.locator('#trip-title').inputValue(), '縮放驗收');
      await page.locator('#save-trip').click();
      await page.getByText('行程已儲存至帳號。', { exact: true }).waitFor();
      for (const path of ['/planner.html', '/admin/place-add.html']) {
        if (path.startsWith('/admin/')) {
          await page.goto(base + '/admin/login.html');
          await page.getByLabel('管理員帳號').fill(process.env.AA_ADMIN);
          await page.getByLabel('密碼', { exact: true }).fill(process.env.AA_PASSWORD);
          await page.getByRole('button', { name: '登入', exact: true }).click();
          await page.waitForURL(base + '/admin/index.html');
          await page.goto(base + path);
          await page.locator('#place-name').fill('縮放測試');
          await page.locator('#place-phone').fill('wrong');
          await page.getByRole('button', { name: '新增內容 ↗' }).click();
          await page.locator('#place-phone[aria-invalid=true]').waitFor();
          await page.locator('#upload-place-image').click();
          assert.match(await page.locator('#media-status').innerText(), /選擇圖片並填寫替代文字/);
          await page.locator('#place-image').setInputFiles({
            name: 'invalid.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from('AA fixture'),
          });
          await page.locator('#place-alt').fill('測試格式提示');
          await page.locator('#upload-place-image').click();
          await page
            .getByText(/只接受有效 JPEG、PNG 或 WebP 圖片/)
            .first()
            .waitFor();
          await page.locator('#place-phone').focus();
        }
        results.push({
          path,
          zoom: actual,
          fieldOperable: true,
          ...(await page.evaluate(() => ({
            viewport: innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
          }))),
        });
        const session = await context.newCDPSession(page);
        const { data } = await session.send('Page.captureScreenshot', { captureBeyondViewport: false });
        await writeFile(
          join(output, (path.includes('admin') ? 'admin' : 'planner') + '-' + factor + '.png'),
          Buffer.from(data, 'base64')
        );
        await session.detach();
      }
    }
  }
  await writeFile(join(output, 'native-zoom.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
  if (results.some(row => row.scrollWidth > row.viewport + 1 || row.fieldOperable === false))
    process.exitCode = 1;
} finally {
  await context?.close();
  await rm(root, { recursive: true, force: true });
}

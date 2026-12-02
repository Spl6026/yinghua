import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost:8081';
const browser = await chromium.launch();
const readCard = card =>
  card.evaluate(node => ({
    title: node.querySelector('h3').textContent,
    summary: node.querySelector('.place-body > p')?.textContent ?? null,
    area: node.querySelector('.place-area').textContent,
    hours: node.querySelector('.place-details > span').textContent,
    detail: node.querySelector('.place-actions a').getAttribute('href'),
    favorite: node.querySelector('[data-favorite]').dataset.favorite,
    stop: node.querySelector('[data-add-stop]').dataset.addStop,
  }));
try {
  const initial = await browser.newPage({ javaScriptEnabled: false });
  await initial.goto(origin + '/explore.html');
  const first = await readCard(initial.locator('#place-grid article').first());
  const page = await browser.newPage();
  await page.goto(origin + '/explore.html');
  await page
    .getByRole('status')
    .filter({ hasText: /找到 \d+ 筆景點/ })
    .waitFor();
  await page.locator('#place-grid .place-image[data-image-checked]').first().waitFor();
  assert.deepEqual(
    await readCard(
      page.locator('#place-grid article').filter({
        has: page.locator('[data-add-stop="' + first.stop + '"]'),
      })
    ),
    first
  );
  const id = '03000000-0000-4000-8000-000000000003';
  const item = {
    id,
    name: '驗收 <餐廳>',
    category: '美食',
    summary: '',
    image: '/missing-card.jpg',
    imageAlt: '門口',
    url: '/places/sample.html',
  };
  await page.route('**/missing-card.jpg', route => route.fulfill({ status: 404, body: '' }));
  await page.route('**/api/v1/attractions?**', route =>
    route.fulfill({ json: { items: [item], total: 1, counts: {} } })
  );
  await page
    .getByRole('tab', { name: /吃新竹/ })
    .first()
    .click();
  const broken = page.locator('.place-image[aria-label="圖片暫時無法顯示"]');
  await broken.waitFor();
  const filtered = await readCard(page.locator('#place-grid article'));
  assert.equal(filtered.title, item.name);
  assert.equal(filtered.summary, null);
  await page.goto(origin + '/login.html');
  await page.locator('#email').fill(process.env.AA_MEMBER);
  await page.locator('#password').fill(process.env.AA_PASSWORD);
  await page.getByRole('button', { name: /登入會員/ }).click();
  await page.waitForURL(origin + '/index.html');
  await page.route('**/api/v1/me/favorites?**', route =>
    route.fulfill({
      json: {
        items: [{ attraction: item }],
        nextCursor: new URL(route.request().url()).searchParams.get('cursor') ? null : 'next',
      },
    })
  );
  await page.goto(origin + '/favorites.html');
  await broken.waitFor();
  assert.deepEqual(await readCard(page.locator('#favorites-list article')), filtered);
  const previous = await broken.elementHandle();
  await page.locator('#favorites-next').click();
  await page.waitForFunction(node => !node.isConnected, previous);
  await broken.waitFor();
  assert.match(await broken.evaluate(n => n.style.backgroundImage), /image-placeholder/);
  console.log(
    'PASS: published and interactive cards agree; filtered and paginated favorites retain the broken-image fallback.'
  );
} finally {
  await browser.close();
}

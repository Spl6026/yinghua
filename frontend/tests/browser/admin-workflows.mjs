// 在 localhost:8081 的真實表單操作，測試帳號限 yinghua_test，結束後停用。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { toTaipeiInput } from '../../assets/js/core/taipei-time.js';

const origin = 'http://localhost:8081';
const id = randomUUID();

const name = 'workflow' + id.slice(0, 8);
const password = randomBytes(24).toString('hex');
const php = (args, input) =>
  execFileSync('docker', ['compose', 'exec', '-T', '--user', 'www-data', 'app-test', 'php', ...args], {
    input,
    encoding: 'utf8',
  });
const sql = query => JSON.parse(php(['tests/integration-fixture.php', 'sql'], query));
const hash = php(['-r', 'echo password_hash(stream_get_contents(STDIN), PASSWORD_ARGON2ID);'], password);
const browser = await chromium.launch(
  process.env.BROWSER_EXE ? { executablePath: process.env.BROWSER_EXE } : {}
);
const page = await browser.newPage({ baseURL: origin });
page.setDefaultTimeout(10000);
// 以交付檔覆蓋本機靜態頁與 JS，API 和訪客詳情仍直接使用隔離站。
if (process.env.CPANEL_PUBLIC_UPDATE) {
  await page
    .context()
    .route(
      /^http:\/\/localhost:8081\/(admin\/[a-z-]+\.html|assets\/js\/[a-z0-9/-]+\.js|assets\/css\/content-admin\.css)(\?|$)/,
      route => {
        const file = join(process.env.CPANEL_PUBLIC_UPDATE, new URL(route.request().url()).pathname);
        return existsSync(file) ? route.fulfill({ path: file }) : route.continue();
      }
    );
}
const guest = await browser.newContext({ baseURL: origin });
const errors = [];
const writes = [];
page.on('pageerror', error => errors.push(error.message));
page.on('dialog', async dialog => {
  errors.push(new URL(page.url()).pathname + ':' + dialog.type());
  await dialog.accept();
});
page.on('request', req => {
  if (req.method() !== 'GET' && /\/admin\/(settings|permissions)/.test(req.url())) writes.push(req.method());
});
const button = label => page.getByRole('button', { name: label, exact: true });
const goto = path => page.goto('/admin/' + path + '.html');
const visible = selector => page.locator(selector).isVisible();
async function workflows(width, height) {
  await page.setViewportSize({ width, height });
  await goto('index');
  if (width === 390) {
    const toggle = page.locator('.admin-mobile-menu');
    await page.locator('#operations .quick-actions a').first().waitFor();
    await toggle.click();
    const first = page.locator('.admin-sidebar a:visible').first();
    assert.ok(await first.evaluate(a => a === document.activeElement));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await toggle.evaluate(a => a === document.activeElement));
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.locator('.admin-sidebar :focus').count(), 1);
    await page.keyboard.press('Tab');
    assert.ok(await toggle.evaluate(a => a === document.activeElement));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.ok(await toggle.evaluate(a => a === document.activeElement));
    console.log('mobile sidebar forward/reverse/Escape passed');
  }
  const shortcut = label => page.getByRole('link', { name: '＋ 新增' + label, exact: true });
  await shortcut('電影').click();
  await page.waitForURL('**/admin/film-add.html');
  await button('儲存草稿').waitFor();
  await goto('index');
  await shortcut('推薦行程').click();
  await page.waitForURL('**/admin/route-add.html');
  await page.locator('#route-place-query').fill(name + 'missing');
  await page.locator('#route-place-query').press('Enter');
  await page.getByText('沒有符合搜尋條件的已發布景點。').waitFor();
  assert.equal(await visible('nav[aria-label="候選景點分頁"]'), false);
  await page.locator('#route-cancel').click();
  await page.waitForURL('**/admin/routes.html');
  await goto('offer-add');
  await page.locator('#merchant-query').fill(name + 'missing');
  await page.locator('#merchant-query').press('Enter');
  await page.getByText('找不到符合的合作店家。').waitFor();
  await page.locator('#merchant-editor summary').click();
  assert.ok(await page.locator('#update-merchant').isDisabled());
  assert.equal(await visible('nav[aria-label="合作店家分頁"]'), false);
  console.log(width, 'quick actions + route and merchant search passed');
  await goto('members');
  await page.locator('#member-query').fill(name + 'missing');
  await page.locator('#member-query').press('Enter');
  await page.getByText('沒有符合條件的會員。').waitFor();
  assert.equal(await visible('#member-pagination'), false);
  await page.locator('#member-clear').click();
  await page.locator('#member-status').filter({ hasText: '已載入' }).waitFor();
  assert.equal(await page.locator('#member-query').inputValue(), '');
  assert.equal(await visible('#member-clear'), false);
  assert.equal(await page.locator('#member-query:focus').count(), 1);
  assert.equal(await visible('#member-pagination'), (await page.locator('#member-rows button').count()) > 0);
  console.log(width, 'members empty search and clear passed');
  await goto('admins');
  await page.locator('#q').fill(name + 'missing');
  await page.locator('#q').press('Enter');
  await page.getByText('沒有符合條件的管理員。').waitFor();
  assert.equal(await visible('#pagination'), false);
  await page.locator('#admin-clear').click();
  await page.locator('#pagination').waitFor();
  assert.equal(await page.locator('#q').inputValue(), '');
  await page.locator('#q').fill(name);
  await page.locator('#status').selectOption('active');
  await page.locator('#search-form [type=submit]').click();
  await page.getByText('共 1 筆管理員。', { exact: true }).waitFor();
  await page.locator('#admin-rows').getByText('編輯', { exact: true }).click();
  await page.getByText('資料已載入。', { exact: true }).waitFor();
  assert.equal(await page.locator('.admin-preview').getAttribute('href'), '/index.html');
  await page.locator('#admin-cancel').click();
  await page.waitForURL(url => url.pathname === '/admin/admins.html' && url.searchParams.get('q') === name);
  await page.getByText('共 1 筆管理員。', { exact: true }).waitFor();
  assert.equal(await page.locator('#status').inputValue(), 'active');
  console.log(width, 'admin empty list, clear, edit cancel and clean preview URL passed');
  await page.goto('/admin/permissions.html?id=' + id);
  await page.locator('#permission-templates').waitFor();
  const root = sql('SELECT id FROM admin_users WHERE is_root=1 AND deleted_at IS NULL LIMIT 1')[0];
  assert.ok(root);
  await page.locator('#target').selectOption(root.id);
  await page.getByText('固定管理員具有完整權限，無法變更。').waitFor();
  assert.equal(await visible('#permission-templates'), false);
  assert.ok(await page.locator('#template').isDisabled());
  assert.ok(await page.locator('#permissions-form [type=submit]').isDisabled());
  await page.locator('#target').selectOption(id);
  await page.locator('#permission-templates').waitFor();
  assert.ok(await page.locator('#template').isEnabled());
  console.log(width, 'root and ordinary permission controls passed');
  await goto('settings');
  const query = page.locator('[name="seo-target-query"]');
  const choice = page.locator('#seo-content-choice');
  const add = button('加入單筆內容覆寫');
  await query.waitFor();
  assert.ok(await add.isDisabled());
  await query.fill(name + 'missing');
  await query.press('Enter');
  await page.getByText('找不到符合的內容。請更換關鍵字再搜尋。').waitFor();
  assert.ok(await add.isDisabled());
  await query.fill(name);
  await button('搜尋內容').click();
  await page.getByText(/找到 [1-9]\d* 筆內容/).waitFor();
  assert.ok(await add.isDisabled());
  await choice.selectOption({ index: 1 });
  assert.ok(await add.isEnabled());
  await query.fill(name + 'other');
  assert.ok(await add.isDisabled());
  assert.equal(await choice.inputValue(), '');
  assert.equal(await choice.locator('option').count(), 1);
  await query.fill('');
  assert.ok(await add.isDisabled());
  assert.ok((await choice.locator('option').count()) > 1);
  await button('搜尋內容').click();
  await page.getByText(/找到 [1-9]\d* 筆內容|結果較多/).waitFor();
  assert.ok(await add.isDisabled());
  assert.deepEqual(writes, []);
  console.log(width, 'SEO empty, Enter, selection, stale result and no writes passed');
  await goto('place-add');
  await button('儲存草稿').waitFor();
  const state = page.locator('#place-status');
  const date = page.locator('#place-publishAt');
  assert.equal(await date.isVisible(), false);
  await page.locator('#google-short-url').press('Enter');
  await page.getByText('請先輸入 Google Maps 網址。', { exact: true }).waitFor();
  await page.locator('#google-short-url').fill('https://maps.google.com/');
  assert.equal(await page.getByText('請先輸入 Google Maps 網址。').count(), 0);
  await page.getByLabel('週一營業狀態').selectOption('periods');
  const monday = page.getByRole('group', { name: '週一', exact: true });
  await monday.getByLabel('結束', { exact: true }).fill('19:30');
  await button('週一新增營業時段').click();
  assert.equal(await monday.getByLabel('開始', { exact: true }).last().inputValue(), '19:30');
  assert.equal(await monday.getByLabel('結束', { exact: true }).last().inputValue(), '21:30');
  await state.selectOption('published');
  await date.waitFor();
  await button('立即發布').waitFor();
  await date.fill(toTaipeiInput(Date.now() + 2500));
  await button('排程發布').waitFor();
  await button('立即發布').waitFor();
  await date.fill(toTaipeiInput(Date.now() + 86400000));
  await button('排程發布').waitFor();
  await date.fill(toTaipeiInput(Date.now() - 86400000));
  await button('立即發布').waitFor();
  await state.selectOption('archived');
  await button('儲存為下架').waitFor();
  assert.equal(await date.isVisible(), false);
  await state.selectOption('draft');
  await button('儲存草稿').waitFor();
  assert.deepEqual(errors, []);
  // 只有實際修改發布設定的這張表單，離開時才應出現未儲存提醒。
  await goto('index');
  assert.deepEqual(errors.splice(0), ['/admin/place-add.html:beforeunload']);
  console.log(width, 'place add states, past, future, archived and map Enter passed');
}
async function testPublication() {
  await goto('place-add');
  await button('儲存草稿').waitFor();
  const slug = name + '-place';
  await page.locator('#place-name').fill(slug);
  await page.locator('#place-slug').fill(slug);
  async function verify(label) {
    await goto('index');
    await page
      .locator('#operations tbody tr')
      .filter({ hasText: slug })
      .getByText(label, { exact: true })
      .waitFor();
  }
  async function visibility(code) {
    for (const path of ['/api/v1/attractions/' + slug, '/places/' + slug + '.html']) {
      const res = await guest.request.get(path);
      assert.equal(res.status(), code, path);
      if (code === 200) assert.ok((await res.text()).includes(slug));
    }
  }
  async function save(label, notice, expected, created = false) {
    const response = page.waitForResponse(
      r =>
        r.url().includes('/api/v1/admin/attractions') && r.request().method() === (created ? 'POST' : 'PUT')
    );
    await button(label).click();
    const res = await response;
    assert.equal(res.status(), created ? 201 : 200);
    await page.waitForURL('**/admin/places.html*');
    await page.locator('#toast').filter({ hasText: notice }).waitFor();
    await page
      .locator('#place-rows tr')
      .filter({ hasText: slug })
      .getByText(expected, { exact: true })
      .waitFor();
    const [record] = sql(
      `SELECT id,status,UNIX_TIMESTAMP(publish_at)*1000 AS due FROM attractions WHERE created_by='${id}' AND slug='${slug}'`
    );
    await verify(expected);
    return record;
  }
  const draft = await save('儲存草稿', '景點草稿已儲存，尚未公開。', '草稿', true);
  assert.equal(draft.status, 'draft');
  await visibility(404);
  const edit = async () => {
    await page.goto('/admin/place-edit.html?id=' + draft.id);
    await page.getByText('資料已載入。', { exact: true }).waitFor();
  };
  await edit();
  assert.equal(await visible('#place-publishAt'), false);
  await page.locator('#place-status').selectOption('published');
  await page.locator('#place-publishAt').fill('');
  const published = await save('立即發布', '景點已發布，公開頁面已同步。', '已發布');
  assert.equal(published.status, 'published');
  await visibility(200);
  await edit();
  const due = Math.floor(Date.now() / 1000) * 1000 + 18000;
  await page.locator('#place-publishAt').fill(toTaipeiInput(due));
  const scheduled = await save('排程發布', '景點已排程，將於設定時間發布。', '排程發布');
  assert.equal(Number(scheduled.due), due);
  await visibility(404);
  console.log(
    'place draft, immediate and scheduled saves, notices, dashboard, database and public API/HTML passed'
  );
  await new Promise(resolve => setTimeout(resolve, Math.max(0, due - Date.now() + 1200)));
  php(['bin/console.php', 'content:tick']);
  await visibility(200);
  await verify('已發布');
  console.log('due schedule and post-tick visibility passed');
}
try {
  sql(
    `INSERT INTO admin_users(id,account,email,display_name,password_hash,role_id,must_change_password) VALUES('${id}','${name}','${name}@example.test','QA','${hash}','content-editor',0)`
  );
  sql(
    `INSERT INTO admin_role_permissions(admin_id,permission_id,allowed,updated_by) SELECT '${id}',id,1,'${id}' FROM permissions WHERE (module_key IN ('dashboard','members','permissions','settings','admins','attractions','films','routes','offers') AND action_key='view') OR (module_key IN ('attractions','films','routes','offers') AND action_key='create') OR (module_key IN ('attractions','permissions','settings','admins') AND action_key='edit')`
  );
  sql(`INSERT INTO films(id,title,slug,created_by) VALUES(UUID(),'${name}','${name}','${id}')`);
  assert.equal((await guest.request.get('/api/v1/admin/dashboard')).status(), 401);
  await page.goto('/admin/login.html?returnTo=%2Fadmin%2Findex.html');
  await page.locator('#account').fill(name);
  await page.locator('[name=password]').fill(password);
  await button('登入').click();
  await page.waitForURL('**/admin/index.html');
  assert.equal((await page.request.get('/api/v1/admin/audit-logs')).status(), 403);
  const summary = await (await page.request.get('/api/v1/admin/dashboard')).json();
  assert.equal('news' in summary.counts, false);
  assert.ok(summary.recent.every(x => x.module !== 'news' && Number.isFinite(Date.parse(x.publishAt))));
  await workflows(1366, 900);
  await workflows(390, 844);
  await testPublication();
  assert.deepEqual(errors, []);
  assert.deepEqual(writes, []);
} catch (error) {
  console.log('failure path', new URL(page.url()).pathname, errors);
  console.log(
    await page
      .locator('.form-status:visible,#operations-status,#seo-status')
      .allTextContents()
      .catch(() => [])
  );
  throw error;
} finally {
  await browser.close();
  for (const table of ['attractions', 'films'])
    sql(`UPDATE ${table} SET deleted_at=UTC_TIMESTAMP() WHERE created_by='${id}' AND deleted_at IS NULL`);
  sql(`UPDATE admin_users SET status='disabled',deleted_at=UTC_TIMESTAMP() WHERE id='${id}'`);
  php(['bin/console.php', 'content:publish']);
}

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
const merchant = randomUUID();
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
const archives = [];
const button = name => page.getByRole('button', { name, exact: true });
async function richText() {
  const editor = page.locator('#content-body');
  await editor.waitFor();
  assert.equal(await page.locator('[name=type]').inputValue(), 'city');
  assert.equal(await page.locator('textarea[name=body]:visible').count(), 0);
  for (const [label, selector] of [
    ['粗體', 'b,strong'],
    ['斜體', 'i,em'],
    ['標題', 'h2'],
    ['項目清單', 'ul li'],
    ['編號清單', 'ol li'],
  ]) {
    await editor.fill('');
    await button(label).click();
    await page.keyboard.insertText('中文格式');
    assert.equal(
      await editor
        .locator(selector)
        .allTextContents()
        .then(a => a.join('')),
      '中文格式',
      label + ' ' + (await editor.innerHTML())
    );
    await editor.press('Control+a');
    await editor.press('Backspace');
    await button('段落').click();
    await editor.fill('');
    if (label === '項目清單' || label === '編號清單') {
      if (await editor.locator('li').count()) await button(label).click();
    }
  }
  await editor.fill('');
  await page.keyboard.insertText('第一行');
  assert.equal(await page.locator('input[name=body]').inputValue(), '<p>第一行</p>');
  await editor.fill('');
  await button('段落').click();
  await page.keyboard.insertText('說明');
  await editor.press('Enter');
  await button('項目清單').click();
  await page.keyboard.insertText('第一項');
  // 清單不能放在段落裡，否則公開頁會多出空段落。
  assert.equal(await page.locator('input[name=body]').inputValue(), '<p>說明</p><ul><li>第一項</li></ul>');
  await editor.press('Control+a');
  await editor.press('Backspace');
  if (await editor.locator('li').count()) await button('項目清單').click();
  await editor.fill('竹塹影展');
  await editor.press('Control+a');
  await button('插入連結').click();
  assert.equal(await page.locator('#body-link-label').inputValue(), '竹塹影展');
  await page.locator('#body-link-url').fill('ftp://example.test/');
  await button('加入連結').click();
  assert.ok(await page.locator('.body-link-dialog').isVisible());
  await page.locator('#body-link-url').fill('https://example.test/festival');
  await button('加入連結').click();
  await editor.locator('a').waitFor();
  assert.equal(await editor.locator('a').innerText(), '竹塹影展');
  await button('復原').click();
  assert.equal(await editor.locator('a').count(), 0);
  await button('重做').click();
  assert.equal(await editor.locator('a').count(), 1);
  await editor.press('Control+End');
  await editor.press('Enter');
  await page.keyboard.insertText('節目介紹');
  await editor.press('Shift+Home');
  await button('粗體').click();
  await page.getByText('正文預覽', { exact: true }).click();
  assert.equal(await page.locator('#body-preview a').getAttribute('href'), 'https://example.test/festival');
  assert.ok(
    (await page.locator('#body-preview b,#body-preview strong').allTextContents()).includes('節目介紹')
  );
  await button('插入連結').click();
  await page.keyboard.press('Escape');
  await page.locator('.body-link-dialog').waitFor({ state: 'hidden' });
  assert.equal(await editor.locator('a').count(), 1);
  console.log(
    'visual editor: formatting, selection, link validation and cancellation, preview, undo/redo passed'
  );
}
const dbTables = { films: 'films', offers: 'offers', news: 'news_posts' };
async function visibility(module, slug, expected) {
  for (const path of ['/api/v1/' + module + '/' + slug, '/' + module + '/' + slug + '.html']) {
    const response = await guest.request.get(path);
    assert.equal(response.status(), expected, path);
    if (expected === 200) assert.ok((await response.text()).includes(slug), path);
  }
}
try {
  sql(
    `INSERT INTO admin_users(id,account,email,display_name,password_hash,role_id,must_change_password) VALUES('${id}','${name}','${name}@example.test','QA','${hash}','content-editor',0)`
  );
  sql(
    `INSERT INTO admin_role_permissions(admin_id,permission_id,allowed,updated_by) SELECT '${id}',id,1,'${id}' FROM permissions WHERE module_key IN ('films','news','offers','routes','attractions') AND action_key IN ('view','create','edit')`
  );
  sql(`INSERT INTO merchants(id,name,status) VALUES('${merchant}','${name}','active')`);
  await page.goto('/admin/login.html?returnTo=%2Fadmin%2Ffilms.html');
  await page.locator('#account').fill(name);
  await page.locator('[name=password]').fill(password);
  await page.getByRole('button', { name: '登入', exact: true }).click();
  await page.waitForURL('**/admin/films.html');
  await page.waitForFunction(() =>
    document.querySelector('#film-list-status')?.textContent.includes('已載入')
  );
  await page.locator('#admin-film-search').fill(name);
  await page.locator('#film-status-filter').selectOption('draft');
  await page.getByRole('button', { name: '清除篩選' }).waitFor();
  assert.equal(await page.locator('nav.pagination').isVisible(), false);
  for (const selector of ['#film-cancel', '.admin-preview']) {
    await page.locator('#add-film').click();
    await page.getByRole('heading', { name: '新增電影' }).waitFor();
    await page.getByRole('button', { name: '儲存草稿' }).waitFor();
    await page.locator(selector).click();
    await page.getByRole('button', { name: '清除篩選' }).waitFor();
    assert.equal(await page.locator('#admin-film-search').inputValue(), name);
    assert.equal(await page.locator('#film-status-filter').inputValue(), 'draft');
  }
  await page.getByRole('button', { name: '清除篩選' }).click();
  assert.equal(await page.locator('#admin-film-search').inputValue(), '');
  assert.equal(await page.locator('#film-status-filter').inputValue(), '');
  console.log('Film filters restored after cancel and header return; clear filters passed.');
  for (const [module, kind] of [
    ['news', 'news'],
    ['offers', 'offer'],
    ['films', 'film'],
  ]) {
    const slug = name + '-' + kind;
    if (module === 'news') {
      await page.goto('/admin/news.html');
      await page.getByLabel('分類', { exact: true }).selectOption('city');
      await page.locator('a[href*="news-add.html?type=city"]').first().click();
    } else await page.goto('/admin/' + kind + '-add.html');
    await page.getByRole('button', { name: '儲存草稿' }).waitFor();
    await page.locator('[name=status]').selectOption('published');
    await page.locator('[name=publishAt]').fill(toTaipeiInput(Date.now() + 2600));
    await button('排程發布').waitFor();
    await button('立即發布').waitFor();
    await page.locator('[name=publishAt]').fill('');
    await page.locator('[name=status]').selectOption('draft');
    await page.locator('[name=title]').fill(slug);
    await page.locator('[name=slug]').fill(slug);
    if (module === 'offers') {
      await page.locator('#merchant-query').fill(name);
      await page.locator('#search-merchants').click();
      await page.locator('#search-merchants:enabled').waitFor();
      await page.locator('#merchant-editor summary').click();
      assert.ok(await page.locator('#update-merchant').isDisabled());
      await page.locator('[name=merchantId]').selectOption(merchant);
      assert.ok(await page.locator('#update-merchant').isEnabled());
      await page.locator('[name=discount]').fill('九折');
      await page.locator('[name=terms]').fill('限測試');
    }
    if (module === 'news') await richText();
    const save = async (label, creating = false) => {
      const response = page.waitForResponse(
        r =>
          r.url().includes('/api/v1/admin/' + module) && r.request().method() === (creating ? 'POST' : 'PUT')
      );
      await page.getByRole('button', { name: label, exact: true }).click();
      const result = await response;
      assert.equal(result.status(), creating ? 201 : 200);
      await page.waitForURL('**/admin/' + module + '.html*');
      const noun = { films: '電影', offers: '優惠', news: '消息' }[module];
      const notice = {
        儲存草稿: '草稿已儲存，尚未公開。',
        立即發布: '已發布，公開頁面已同步。',
        排程發布: '已排程，將於設定時間發布。',
      }[label];
      await page
        .locator('#toast')
        .filter({ hasText: noun + notice })
        .waitFor();
      const [saved] = sql(
        `SELECT id,status,UNIX_TIMESTAMP(publish_at)*1000 AS due FROM ${dbTables[module]} WHERE created_by='${id}' AND slug='${slug}'`
      );
      return saved;
    };
    assert.equal(await page.locator('[name=publishAt]').isVisible(), false);
    const record = await save('儲存草稿', true);
    assert.equal(record.status, 'draft');
    await visibility(module, slug, 404);
    const edit = async () => {
      await page.goto('/admin/' + kind + '-edit.html?id=' + record.id);
      await page.waitForFunction(() => document.querySelector('[name=title]')?.value);
      if (module === 'news') {
        assert.equal(
          await page.locator('#content-body a').getAttribute('href'),
          'https://example.test/festival'
        );
        assert.ok(
          (await page.locator('#content-body b,#content-body strong').allTextContents()).includes('節目介紹')
        );
      }
      await page.locator('[name=status]').selectOption('published');
    };
    await edit();
    await page.locator('[name=publishAt]').fill('');
    assert.equal((await save('立即發布')).status, 'published');
    await visibility(module, slug, 200);
    await edit();
    const due = Math.floor(Date.now() / 1000) * 1000 + 45000;
    await page.locator('[name=publishAt]').fill(toTaipeiInput(due));
    const scheduled = await save('排程發布');
    assert.equal(Number(scheduled.due), due);
    await visibility(module, slug, 404);
    archives.push({ module, slug, due });
    console.log(module + ' draft, immediate and pre-schedule visibility passed.');
  }
  sql(
    `INSERT INTO films(id,title,slug,created_by) SELECT UUID(),CONCAT('${name}-page-',seq),CONCAT('${name}-page-',seq),'${id}' FROM seq_1_to_21`
  );
  await page.goto('/admin/films.html?q=' + name + '-page&status=draft');
  await page.locator('#film-next').click();
  await page.waitForURL(url => url.pathname === '/admin/films.html' && url.searchParams.get('page') === '2');
  await page.locator('#film-rows a').first().click();
  await page.getByRole('button', { name: '儲存草稿' }).waitFor();
  await page.locator('#film-cancel').click();
  await page.getByText('第 2 頁，共 21 筆').waitFor();
  assert.equal(await page.locator('#admin-film-search').inputValue(), name + '-page');
  assert.equal(await page.locator('#film-status-filter').inputValue(), 'draft');
  await page.getByRole('button', { name: '重新同步公開頁面' }).click();
  await page.getByText('公開頁面已同步。', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: '重試公開頁面同步' }).count(), 0);
  await page.goto('/admin/route-add.html');
  await page.locator('[name=title]').fill(name);
  await page.locator('#route-place-query').fill(name);
  await page.locator('#route-place-search').click();
  const popup = page.waitForEvent('popup');
  await page.getByRole('link', { name: /前往景點管理/ }).click();
  const places = await popup;
  await places.waitForURL('**/admin/places.html');
  await places.close();
  assert.equal(await page.locator('[name=title]').inputValue(), name);
  console.log('Second-page edit return, sync status and route handoff passed.');
  const wait = Math.max(0, Math.max(...archives.map(x => x.due)) - Date.now() + 1100);
  await new Promise(resolve => setTimeout(resolve, wait));
  php(['bin/console.php', 'content:tick']);
  for (const { module, slug } of archives) await visibility(module, slug, 200);
  console.log('All scheduled items visible through anonymous HTML and API when due.');
} finally {
  await browser.close();
  for (const table of Object.values(dbTables))
    sql(`UPDATE ${table} SET deleted_at=UTC_TIMESTAMP() WHERE created_by='${id}' AND deleted_at IS NULL`);
  sql(`UPDATE merchants SET deleted_at=UTC_TIMESTAMP() WHERE id='${merchant}'`);
  sql(`UPDATE admin_users SET status='disabled', deleted_at=UTC_TIMESTAMP() WHERE id='${id}'`);
  php(['bin/console.php', 'content:publish']);
}

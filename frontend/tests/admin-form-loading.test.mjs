import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { prepareAdminForms } from '../scripts/page-pipeline.mjs';

test('後台表單在任何JavaScript執行前已有停用的初始欄位群組', () => {
  const html =
    '<form id="edit"><input name="title"><button>儲存</button></form><script type="module" src="/assets/js/admin.js"></script>';
  const result = prepareAdminForms(html);
  assert.match(result, /<form id="edit"><fieldset disabled data-admin-form-loading>/);
  assert.match(result, /<legend data-admin-loading-status>正在載入表單…<\/legend>/);
  assert.match(result, /<input name="title"><button>儲存<\/button><\/fieldset><\/form>/);
});

test('原始新增與編輯頁均透過同一建置步驟鎖定表單', async () => {
  for (const page of [
    'film-add',
    'film-edit',
    'news-add',
    'news-edit',
    'place-add',
    'place-edit',
    'route-add',
    'route-edit',
    'admin-add',
    'admin-edit',
  ]) {
    const html = await readFile(new URL(`../pages/admin/${page}.html`, import.meta.url), 'utf8');
    assert.match(prepareAdminForms(html), /<fieldset disabled data-admin-form-loading>/, page);
  }
});

test('會員及管理員登入頁維持原本的認證初始化流程', () => {
  const html = '<form method="post"><input name="email"></form><script src="/assets/js/auth.js"></script>';
  assert.equal(prepareAdminForms(html), html);
});

test('共用確認視窗及會員摘要視窗保持可操作', async () => {
  const dialog = await readFile(new URL('../templates/dialog.html', import.meta.url), 'utf8');
  const html = `${dialog}<script src="/assets/js/admin.js"></script>`;
  assert.equal(prepareAdminForms(html), html);
});

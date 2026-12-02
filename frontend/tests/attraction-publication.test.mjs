import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmod, mkdtemp, readFile, realpath, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyOpeningHours } from '../assets/js/core/opening-hours.js';

// 真正執行 renderer；檢查產物，不以 source substring 當功能測試。
const script = fileURLToPath(new URL('../scripts/publish.mjs', import.meta.url));
const sample = {
  id: '03000000-0000-4000-8000-000000000001',
  slug: 'test-place',
  name: '測試「景點」',
  category: '景點',
  district: '北區',
  typeLabel: '測試',
  summary: '摘要',
  description: '<script>alert(1)</script>\n\n第二段',
  hours: '09:00–17:00',
  address: '測試地址',
  transport: '',
  websiteUrl: '',
  mapUrl: '',
  image: '/media/test.png',
  imageAlt: '安全圖片',
  featured: true,
  isMuseum: false,
  updatedAt: '2026-10-17T16:30:00+00:00',
};
const snapshot = (generation, items) => ({
  origin: 'https://example.test',
  generation: generation.repeat(64),
  items,
  aliases: {},
});
function publish(directory, data) {
  return spawnSync(process.execPath, [script, directory], { input: JSON.stringify(data), encoding: 'utf8' });
}

test('公開 HTML 含可讀詳情、正確 canonical 與安全編碼', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'spl-publish-'));
  try {
    assert.equal(publish(directory, snapshot('a', [sample])).status, 0);
    const html = await readFile(join(directory, 'current/places/test-place.html'), 'utf8');
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    assert.match(html, /rel="canonical" href="https:\/\/example.test\/places\/test-place.html"/);
    assert.match(html, /name="description" content="摘要"/);
    assert.match(html, /更新日期：2026-10-18/);
    assert.match(html, /data-managed-attractions="true"/);
    assert.match(html, /src="\/assets\/js\/pages\/attractions.js\?v=[a-f0-9]{12}"/);
    const listing = await readFile(join(directory, 'current/explore.html'), 'utf8');
    assert.match(listing, /class="place-image"[^>]*role="group"/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('空白介紹維持空狀態，不載入即時 Google 參考區', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'spl-import-empty-'));
  try {
    const item = { ...sample, description: '', contentSource: { description: 'empty' } };
    assert.equal(publish(directory, snapshot('f', [item])).status, 0);
    const html = await readFile(join(directory, 'current/places/test-place.html'), 'utf8');
    assert.match(html, /尚未提供景點介紹/);
    assert.doesNotMatch(html, /data-google-summary|components\/google-summary\.js|google-summary-reference/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('失敗不切換 current；下架後新版本不含舊詳情', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'spl-publish-'));
  try {
    assert.equal(publish(directory, snapshot('b', [sample])).status, 0);
    const active = await realpath(join(directory, 'current'));
    assert.notEqual(publish(directory, snapshot('c', [{ ...sample, slug: '../invalid' }])).status, 0);
    assert.equal(await realpath(join(directory, 'current')), active);
    assert.equal(publish(directory, snapshot('d', [])).status, 0);
    await assert.rejects(readFile(join(directory, 'current/places/test-place.html'), 'utf8'), {
      code: 'ENOENT',
    });
    assert.equal(
      JSON.parse(await readFile(join(directory, 'current/.snapshot.json'), 'utf8')).items.length,
      0
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('選填介紹與行政區留空可發布，詳情和列表不留下空段落或孤立分隔符號', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'spl-optional-view-'));
  try {
    const item = { ...sample, district: '', summary: '', description: '' };
    assert.equal(publish(directory, snapshot('f', [item])).status, 0);
    const detail = await readFile(join(directory, 'current/places/test-place.html'), 'utf8');
    const list = await readFile(join(directory, 'current/explore.html'), 'utf8');
    assert.match(detail, /<div class="detail-meta">測試<\/div>/);
    assert.doesNotMatch(detail, /<p class="detail-lead"><\/p>|<p><\/p>|測試・<\/div>/);
    assert.match(list, /<span class="place-area">在地推薦<\/span>/);
    assert.doesNotMatch(list, /<p><\/p>|　\/　在地推薦/);
    assert.doesNotMatch(detail, /Google 簡介|尚未提供介紹/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('週表詳情含午休、跨日、公休及安全備註，卡片保留短摘要', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'spl-hours-'));
  try {
    const openingHours = emptyOpeningHours('<script>備註</script>');
    openingHours.days[1] = {
      day: 1,
      status: 'periods',
      periods: [
        { opens: '09:00', closes: '12:00', nextDay: false },
        { opens: '22:00', closes: '02:00', nextDay: true },
      ],
    };
    openingHours.days[2].status = 'closed';
    assert.equal(
      publish(directory, snapshot('e', [{ ...sample, hours: '每週時段不同，詳見介紹', openingHours }]))
        .status,
      0
    );
    const html = await readFile(join(directory, 'current/places/test-place.html'), 'utf8');
    assert.match(html, /週一：09:00–12:00、22:00–次日 02:00/);
    assert.match(html, /週二：公休/);
    assert.match(html, /&lt;script&gt;備註&lt;\/script&gt;/);
    const list = await readFile(join(directory, 'current/explore.html'), 'utf8');
    assert.match(list, /◷ 每週時段不同，詳見介紹/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('同版本缺少詳情時重新發布可修復，缺圖詳情和卡片都標示未提供', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'spl-repair-'));
  try {
    const data = snapshot('c', [{ ...sample, image: '', imageAlt: '舊圖描述' }]);
    const render = () => {
      const result = publish(directory, data);
      assert.equal(result.status, 0, result.stderr);
    };
    render();
    const detail = join(directory, 'current/places/test-place.html');
    const old = await realpath(join(directory, 'current'));
    if (process.platform !== 'win32') {
      assert.ok((await stat(old)).mode & 0o001);
      await chmod(old, 0o700);
    }
    render();
    assert.equal(await realpath(join(directory, 'current')), old);
    if (process.platform !== 'win32') assert.ok((await stat(old)).mode & 0o001);
    await rm(detail);
    render();
    assert.notEqual(await realpath(join(directory, 'current')), old);
    for (const path of [detail, join(directory, 'current/explore.html')])
      assert.match(await readFile(path, 'utf8'), /aria-label="圖片尚未提供"/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('管線分段剛好切開中文字仍完整發布', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'spl-utf8-'));
  try {
    const data = Buffer.from(JSON.stringify(snapshot('d', [sample])));
    const cut = data.indexOf(Buffer.from(sample.name)) + 1;
    assert.ok(cut > 0);
    const child = spawn(process.execPath, [script, dir], { stdio: ['pipe', 'ignore', 'inherit'] });
    const done = new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', resolve);
    });
    child.stdin.write(data.subarray(0, cut));
    await new Promise(resolve => setTimeout(resolve, 250));
    child.stdin.end(data.subarray(cut));
    assert.equal(await done, 0);
    const saved = JSON.parse(await readFile(join(dir, 'current/.snapshot.json'), 'utf8'));
    assert.equal(saved.items[0].name, sample.name);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

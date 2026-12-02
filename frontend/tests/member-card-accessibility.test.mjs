import test from 'node:test';
import assert from 'node:assert/strict';
import { placeCardHtml } from '../assets/js/components/content-cards.js';

test('景點卡保留收藏名稱、圖片群組、行程操作及選填欄位規則', () => {
  const item = { id: 'a', name: '景點甲', image: '/example.png', url: '/places/a.html' };
  const html = placeCardHtml(item);
  assert.match(html, /role="group" aria-label="景點甲"/);
  assert.match(html, /aria-label="收藏景點甲" aria-pressed="false" data-favorite="a"/);
  assert.match(html, /◷ 依店家公告/);
  assert.match(html, /data-add-stop="a"/);
  assert.doesNotMatch(html, /<p>/);
  const described = placeCardHtml({ ...item, summary: 'A & B', imageAlt: '門廊' });
  assert.match(described, /<p>A &amp; B<\/p>/);
  assert.match(described, /aria-label="門廊"/);
  assert.match(placeCardHtml({ ...item, image: '' }), /aria-label="圖片尚未提供"/);
});

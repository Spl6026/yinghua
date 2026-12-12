import { escapeHtml, fallbackContentImages } from '../core/content-view.js';

// 發布程序與互動頁使用同一份標記。所有資料依 HTML 上下文編碼後才交給瀏覽器。
export function placeCardHtml(item) {
  const type = item.typeLabel || item.category;
  const area = [item.district, item.recommendationLabel || '在地推薦'].filter(Boolean).join('　/　');
  const image = item.image || '/assets/image-placeholder.svg';
  const alt = item.image ? item.imageAlt || item.name : '圖片尚未提供';
  return `<article class="place-card reveal in-view">
    <div class="place-image" role="group" aria-label="${escapeHtml(alt)}" data-image-url="${escapeHtml(image)}" style="background-image:url(${escapeHtml(JSON.stringify(image))})">
      <span class="place-type">${escapeHtml(type)}</span>
      <button type="button" class="favorite-button" aria-label="收藏${escapeHtml(item.name)}" aria-pressed="false" data-favorite="${escapeHtml(item.id)}">♡</button>
    </div>
    <div class="place-body">
      <span class="place-area">${escapeHtml(area)}</span><h3>${escapeHtml(item.name)}</h3>
      ${item.summary ? `<p>${escapeHtml(item.summary)}</p>` : ''}
      <div class="place-details"><span>◷ ${escapeHtml(item.hours || '依店家公告')}</span>
        <span class="place-actions"><a href="${escapeHtml(item.url)}">看介紹 ↗</a><button type="button" data-add-stop="${escapeHtml(item.id)}">＋ 行程</button></span>
      </div>
    </div>
  </article>`;
}

export function placeCard(item) {
  const template = document.createElement('template');
  template.innerHTML = placeCardHtml(item);
  const card = template.content.firstElementChild;
  fallbackContentImages(card);
  return card;
}

export function placeEmptyMessage(foodPage, filtered = false) {
  if (filtered) return '沒有符合條件的地點，請調整篩選條件。';
  return foodPage ? '目前尚無公開美食。' : '目前尚無公開景點。';
}

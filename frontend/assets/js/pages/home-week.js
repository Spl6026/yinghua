import { publicApi } from '../api/public-api.js';
import { filmCards, screeningPeriodExpired, screeningPeriodLabel } from '../core/film-view.js';
import { fallbackContentImages } from '../core/content-view.js';

const snapshot = document.querySelector('#home-publication');
if (snapshot && screeningPeriodExpired(JSON.parse(snapshot.textContent).period)) {
  const grid = document.querySelector('.screening-grid');
  try {
    const data = await publicApi.films({ week: 'current', page: 1, pageSize: 3 });
    grid.innerHTML = filmCards(data.items, data.total);
    document.querySelector('#home-film-period').textContent = screeningPeriodLabel(data.period);
    fallbackContentImages(grid);
  } catch {
    const notice = document.createElement('p');
    notice.setAttribute('role', 'status');
    notice.textContent = '本週片單更新失敗，目前顯示上次發布的資料。';
    grid.before(notice);
  }
}

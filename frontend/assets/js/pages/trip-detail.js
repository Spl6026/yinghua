import { itinerariesApi } from '../api/itineraries-api.js';
import { tripStopView } from '../components/trip-stop-view.js';
import { confirmAction } from '../components/dialog.js';
import { readMember } from '../core/member-actions.js';
import { handleSessionExpiry } from '../core/session.js';
import { tripDateLabel, tripEditUrl, tripOverviewUrl, tripTitle } from '../core/planner-links.js';
import { status, onPageReturn, flash } from '../core/ui.js';

// 行程內容：唯讀列出這份行程的地點、時間與備註；要修改時按「編輯行程」進入編輯畫面。
export async function initializeTripDetail({ tripId }) {
  const section = document.querySelector('#trip-detail'),
    heading = document.querySelector('#trip-detail-title'),
    meta = document.querySelector('#trip-detail-meta'),
    stops = document.querySelector('#trip-detail-stops'),
    empty = document.querySelector('#trip-detail-empty'),
    message = document.querySelector('#trip-detail-status');
  const edit = document.querySelector('#trip-detail-edit'),
    makeCurrent = document.querySelector('#trip-detail-current'),
    remove = document.querySelector('#trip-detail-delete');
  section.hidden = false;
  for (const link of [edit, document.querySelector('#trip-detail-empty-edit')])
    link.href = tripEditUrl(tripId);
  let trip = null,
    emptyState = 'loading',
    busy = false,
    request = 0,
    memberId = null;

  function controls() {
    edit.hidden = remove.hidden = !trip;
    makeCurrent.hidden = !trip || trip.isCurrent;
    makeCurrent.disabled = remove.disabled = busy;
    section.setAttribute('aria-busy', String(busy));
  }
  function render() {
    const titles = {
      loading: '載入行程中…',
      missing: '找不到這份行程',
      error: '暫時無法載入行程',
    };
    heading.textContent = trip ? tripTitle(trip) : titles[emptyState];
    meta.textContent = trip
      ? [tripDateLabel(trip), `${trip.items.length} 個地點`, trip.isCurrent ? '目前行程' : '']
          .filter(Boolean)
          .join('・')
      : '';
    stops.replaceChildren(...(trip?.items || []).map(tripStopView));
    empty.hidden = !trip || trip.items.length > 0;
    controls();
  }
  function failed(error) {
    if (error.status === 401) {
      handleSessionExpiry('member');
      return;
    }
    status(message, error.message, true);
    message.focus({ preventScroll: true });
  }
  async function load() {
    const current = ++request;
    busy = true;
    if (!trip) {
      emptyState = 'loading';
      status(message, '載入行程中…');
      render();
    } else controls();
    try {
      const member = await readMember();
      if (current !== request) return;
      if (!member) {
        trip = null;
        render();
        handleSessionExpiry('member');
        return;
      }
      // 換帳號後先移除前一人的內容，再等待新回應，避免把舊私人資料留在畫面上。
      if (memberId && member.id !== memberId) {
        trip = null;
        emptyState = 'loading';
        status(message, '載入行程中…');
        render();
      }
      memberId = member.id;
      const { itinerary } = await itinerariesApi.get(tripId);
      if (current !== request) return;
      // 等待回應期間可能已在其他分頁登出或換帳號，顯示私人內容前再核對一次身分。
      const confirmedMember = await readMember();
      if (current !== request) return;
      if (!confirmedMember) {
        throw Object.assign(new Error('登入已到期，請重新登入後查看行程。'), { status: 401 });
      }
      if (confirmedMember.id !== member.id) {
        trip = null;
        memberId = confirmedMember.id;
        throw Object.assign(new Error('登入身分已變更，請回到我的行程重新選擇。'), { status: 409 });
      }
      trip = itinerary;
      status(message, '');
    } catch (error) {
      if (current !== request) return;
      if (error.status === 404) {
        trip = null;
        emptyState = 'missing';
        status(message, '這份行程不存在或已刪除，請回到我的行程重新選擇。', true);
      } else {
        if (error.status === 401) trip = null;
        emptyState = 'error';
        failed(error);
      }
    } finally {
      if (current === request) {
        busy = false;
        render();
      }
    }
  }
  async function run(task) {
    if (busy || !trip) return;
    busy = true;
    controls();
    try {
      await task();
    } catch (error) {
      failed(error);
    } finally {
      busy = false;
      controls();
    }
  }
  makeCurrent.addEventListener('click', () =>
    run(async () => {
      const { itinerary } = await itinerariesApi.select(trip.id, trip.version);
      trip = itinerary;
      render();
      status(message, '已設為目前行程；在景點頁按「加入行程」會加到這份。');
    })
  );
  remove.addEventListener('click', () =>
    run(async () => {
      if (!(await confirmAction('刪除行程', `確定刪除「${tripTitle(trip)}」？刪除後無法復原。`, remove)))
        return;
      await itinerariesApi.delete(trip.id, trip.version);
      flash(`已刪除「${tripTitle(trip)}」。`);
      location.assign(tripOverviewUrl());
    })
  );
  onPageReturn(() => {
    if (!busy) void load();
  });
  render();
  await load();
}

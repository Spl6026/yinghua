import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeNode, installDom, settle } from './support/fake-dom.mjs';
import { loadModule } from './support/load-module.mjs';

function deferred() {
  let resolve, reject;
  const promise = new Promise((done, failed) => {
    resolve = done;
    reject = failed;
  });
  return { promise, resolve, reject };
}

async function open(get) {
  const node = installDom();
  const events = new Map();
  window.addEventListener = (name, handler) => events.set(name, handler);
  const state = { member: { id: 'member-a' }, expired: false };
  const module = await loadModule('pages/trip-detail.js', {
    'api/itineraries-api.js': { itinerariesApi: { get } },
    'components/trip-stop-view.js': {
      tripStopView: item => {
        const result = new FakeNode('li');
        result.textContent = item.snapshotName;
        return result;
      },
    },
    'core/member-actions.js': { readMember: async () => state.member },
    'core/session.js': { handleSessionExpiry: () => (state.expired = true) },
  });
  const loading = module.initializeTripDetail({ tripId: 'trip-a' });
  await settle();
  return { node, state, events, loading };
}

const trip = {
  id: 'trip-a',
  title: '已保存的旅行',
  tripDate: null,
  isCurrent: true,
  items: [{ snapshotName: '私人站點' }],
};

test('詳情回應尚未抵達時顯示載入中，不先宣告找不到行程', async () => {
  const response = deferred();
  const view = await open(() => response.promise);
  assert.match(view.node('trip-detail-title').textContent, /載入/);
  assert.doesNotMatch(view.node('trip-detail-title').textContent, /找不到/);
  assert.equal(view.node('trip-detail').getAttribute('aria-busy'), 'true');
  assert.equal(view.node('trip-detail-edit').hidden, true);
  response.resolve({ itinerary: trip });
  await view.loading;
  assert.equal(view.node('trip-detail-title').textContent, trip.title);
  assert.equal(view.node('trip-detail-stops').children.length, 1);
});

test('服務端確認404後才顯示找不到，不把連線失敗當成不存在', async () => {
  const response = deferred();
  const view = await open(() => response.promise);
  response.reject(Object.assign(new Error('行程不存在'), { status: 404 }));
  await view.loading;
  assert.equal(view.node('trip-detail-title').textContent, '找不到這份行程');
  assert.match(view.node('trip-detail-status').textContent, /不存在或已刪除/);
  assert.equal(view.node('trip-detail-edit').hidden, true);
});

test('暫時讀取失敗提供錯誤狀態，保留回到總覽的選擇', async () => {
  const response = deferred();
  const view = await open(() => response.promise);
  response.reject(Object.assign(new Error('暫時無法連線'), { status: 503 }));
  await view.loading;
  assert.match(view.node('trip-detail-title').textContent, /無法載入/);
  assert.doesNotMatch(view.node('trip-detail-title').textContent, /找不到/);
  assert.equal(view.node('trip-detail-status').textContent, '暫時無法連線');
});

test('換會員重新讀取期間立即清除前一人的標題與站點', async () => {
  const response = deferred();
  let reads = 0;
  const view = await open(() => (++reads === 1 ? { itinerary: trip } : response.promise));
  await view.loading;
  view.state.member = { id: 'member-b' };
  view.events.get('focus')();
  await settle();
  assert.match(view.node('trip-detail-title').textContent, /載入/);
  assert.equal(view.node('trip-detail-stops').children.length, 0);
  assert.equal(view.node('trip-detail-edit').hidden, true);
  response.reject(Object.assign(new Error('行程不存在'), { status: 404 }));
  await settle();
  assert.equal(view.node('trip-detail-title').textContent, '找不到這份行程');
});

test('讀取途中換會員，不呈現前一個登入身分的延遲回應', async () => {
  const response = deferred();
  const view = await open(() => response.promise);
  view.state.member = { id: 'member-b' };
  response.resolve({ itinerary: trip });
  await view.loading;
  assert.notEqual(view.node('trip-detail-title').textContent, trip.title);
  assert.equal(view.node('trip-detail-stops').children.length, 0);
  assert.equal(view.node('trip-detail-edit').hidden, true);
  assert.match(view.node('trip-detail-status').textContent, /身分已變更/);
});

test('讀取途中登出，延遲回應不會重新顯示私人行程', async () => {
  const response = deferred();
  const view = await open(() => response.promise);
  view.state.member = null;
  response.resolve({ itinerary: trip });
  await view.loading;
  assert.equal(view.state.expired, true);
  assert.equal(view.node('trip-detail-stops').children.length, 0);
  assert.equal(view.node('trip-detail-edit').hidden, true);
});

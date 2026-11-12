import test from 'node:test';
import assert from 'node:assert/strict';
import { TripEditorState } from '../assets/js/core/trip-editor-state.js';

function fixture() {
  const data = { member: { id: 'a' }, currentId: 't', writes: [], lists: 0 };
  const original = {
    id: 't',
    title: '原名稱',
    tripDate: '2026-11-05',
    version: 3,
    isCurrent: true,
    items: [
      { attractionId: 'a', startTime: '10:30', note: '先走', snapshotName: '甲' },
      { attractionId: 'b', startTime: null, note: '', snapshotName: '乙' },
    ],
  };
  data.trip = structuredClone(original);
  const api = {
    list: async () => {
      data.lists++;
      if (data.listError) throw new Error('清單讀取失敗');
      return { items: [data.trip], total: 1, page: 1, currentId: data.currentId };
    },
    get: async () => ({ itinerary: data.trip }),
    save: async (id, body) => {
      data.writes.push({ id, body });
      if (data.error) throw data.error;
      data.trip = { ...data.trip, ...body, version: body.version + 1 };
      return { itinerary: data.trip };
    },
    select: async () => ({ itinerary: data.trip }),
    apply: async () => ({ itinerary: { ...data.trip, title: '推薦名稱', items: [] } }),
  };
  const state = new TripEditorState(api, async () => data.member);
  return { data, api, state, original };
}
test('站點排序保留時間備註且只在保存後改server版本', async () => {
  const f = fixture();
  await f.state.edit('t');
  assert.equal(f.state.move(0, -1), false);
  f.state.move(1, -1);
  assert.equal(f.data.writes.length, 0);
  await f.state.save();
  assert.deepEqual(
    f.data.writes[0].body.items.map(i => i.attractionId),
    ['b', 'a']
  );
  assert.equal(f.data.writes[0].body.items[1].startTime, '10:30');
  assert.equal(f.data.writes[0].body.items[1].note, '先走');
  assert.equal(f.data.writes[0].body.version, 3);
  assert.equal(f.state.dirty, false);
});
test('409保留草稿且不能重送直到明確重新載入', async () => {
  const f = fixture();
  await f.state.edit('t');
  f.state.draft.title = '保留';
  f.state.dirty = true;
  f.data.error = Object.assign(new Error('衝突'), { status: 409 });
  await assert.rejects(f.state.save());
  assert.equal(f.state.draft.title, '保留');
  assert.equal(f.state.stale, true);
  await assert.rejects(f.state.save());
  assert.equal(f.data.writes.length, 1);
  f.data.error = null;
  await f.state.edit('t');
  assert.equal(f.state.draft.title, '原名稱');
  assert.equal(f.state.stale, false);
});
test('保存只採用回應，不重新取得無關清單', async () => {
  const f = fixture();
  await f.state.edit('t');
  f.data.listError = true;
  await f.state.save();
  assert.equal(f.state.trip.version, 4);
  assert.equal(f.state.dirty, false);
  assert.equal(f.data.lists, 0);
});

test('開啟非目前行程時比對版本後選取，但不讀取整份清單', async () => {
  const f = fixture();
  f.data.trip.isCurrent = false;
  const selections = [];
  f.api.select = async (id, version) => {
    selections.push({ id, version });
    return { itinerary: { ...f.data.trip, isCurrent: true } };
  };
  await f.state.edit('t');
  assert.deepEqual(selections, [{ id: 't', version: 3 }]);
  assert.equal(f.state.trip.isCurrent, true);
  assert.equal(f.data.lists, 0);
});

test('寫入途中換帳號清除原私人草稿', async () => {
  const f = fixture();
  await f.state.edit('t');
  f.api.save = async () => {
    f.data.member = { id: 'b' };
    return { itinerary: f.original };
  };
  await assert.rejects(f.state.save());
  assert.equal(f.state.draft, null);
  assert.equal(f.state.member, null);
});
test('同帳號登入到期保留草稿，恢復後由使用者再次保存', async () => {
  const f = fixture();
  await f.state.edit('t');
  f.state.draft.title = '未存';
  f.state.dirty = true;
  f.data.member = null;
  await assert.rejects(f.state.save(), e => e.status === 401);
  assert.equal(f.state.draft.title, '未存');
  assert.equal(f.data.writes.length, 0);
  f.data.member = { id: 'a' };
  await f.state.save();
  assert.equal(f.state.trip.title, '未存');
});
test('新增景點去重，移除與邊界移動不破壞其餘站點', async () => {
  const f = fixture();
  await f.state.edit('t');
  assert.equal(f.state.add({ id: 'a', name: '甲' }), false);
  f.state.add({ id: 'c', name: '丙' });
  assert.equal(f.state.draft.items.length, 3);
  f.state.remove(1);
  assert.deepEqual(
    f.state.draft.items.map(i => i.attractionId),
    ['a', 'c']
  );
  assert.equal(f.state.move(1, 1), false);
});
test('讀取行程不會自動套用推薦或寫入', async () => {
  const f = fixture();
  await f.state.edit('t');
  assert.equal(f.data.writes.length, 0);
  assert.equal(f.state.draft.items.length, 2);
});

for (const date of ['2026-11-16', '']) {
  test('套用推薦路線一併保存畫面日期 ' + (date || '清空'), async () => {
    const f = fixture();
    await f.state.edit('t');
    f.state.draft.tripDate = date;
    f.state.dirty = true;
    f.api.apply = async (id, routeId, version, tripDate) => {
      assert.equal(id, 't');
      assert.equal(routeId, 'route');
      assert.equal(version, 3);
      assert.equal(tripDate, date || null);
      return { itinerary: { ...f.data.trip, title: '推薦名稱', tripDate, version: 4 } };
    };
    await f.state.apply('route');
    assert.equal(f.state.trip.tripDate, date || null);
    assert.equal(f.state.draft.tripDate, date);
    assert.equal(f.state.dirty, false);
    assert.equal(f.data.writes.length, 0);
  });
}

test('套用失敗保留畫面日期與未儲存修改', async () => {
  const f = fixture();
  await f.state.edit('t');
  f.state.draft.tripDate = '2026-11-16';
  f.state.dirty = true;
  f.api.apply = async () => {
    throw Object.assign(new Error('版本衝突'), { status: 409 });
  };
  await assert.rejects(f.state.apply('route'));
  assert.equal(f.state.draft.tripDate, '2026-11-16');
  assert.equal(f.state.dirty, true);
  assert.equal(f.state.stale, true);
});

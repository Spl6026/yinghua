import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeNode, installDom, settle } from './support/fake-dom.mjs';
import { loadModule } from './support/load-module.mjs';

test('儲存後再編輯名稱、日期、時間與備註會替換舊成功訊息', async () => {
  const node = installDom();
  const query = document.querySelector;
  document.querySelector = selector => {
    if (selector === '#confirm-place') return null;
    return selector === '.planner-user .text-link' ? node('account-link') : query(selector);
  };
  const trip = {
    id: 't',
    isCurrent: true,
    title: '旅行',
    tripDate: null,
    version: 1,
    items: [{ attractionId: 'a', note: '', startTime: null }],
  };
  let editStop;
  let rejectSave = false;
  const api = {
    get: async () => ({ itinerary: trip }),
    save: async (_id, body) => {
      if (rejectSave)
        throw Object.assign(new Error('請修正行程名稱。'), {
          fieldErrors: { title: '請輸入 200 字內的行程名稱。' },
        });
      return { itinerary: { ...trip, ...body, version: 2 } };
    },
    routes: async () => ({ items: [] }),
  };
  const module = await loadModule('pages/trip-editor.js', {
    'api/itineraries-api.js': { itinerariesApi: api },
    'components/attraction-picker.js': { attractionPicker: () => ({ refresh() {}, open() {} }) },
    'components/trip-stop-editor.js': {
      tripStopEditor: (_item, _index, _count, handlers) => {
        editStop = handlers.onEdit;
        return new FakeNode('article');
      },
    },
    'core/member-actions.js': {
      readMember: async () => ({ id: 'member', displayName: '會員' }),
      resolvePublicAttraction() {},
      clearMemberIntent() {},
    },
    'core/session.js': { handleSessionExpiry() {} },
    'core/ui.js': {
      element: () => new FakeNode(),
      status: (target, text) => {
        target.textContent = text;
      },
      formErrors(_form, error) {
        if (!error.fieldErrors?.title) return false;
        assert.equal(node('trip-title').disabled, false);
        node('trip-title').focus();
        return true;
      },
      onPageReturn() {},
      unsavedChanges() {},
    },
    'components/dialog.js': { confirmAction: async () => true },
  });
  await module.initializeTripEditor({ tripId: 't', intent: {} });
  const form = node('trip-form');
  for (const change of [
    async () => {
      node('trip-title').value = '新名稱';
      await node('trip-title').dispatch('input');
    },
    async () => {
      node('trip-date').value = '2026-11-16';
      await node('trip-date').dispatch('input');
    },
    async () => editStop('startTime', '10:30'),
    async () => editStop('note', '新備註'),
  ]) {
    await form.dispatch('submit', { preventDefault() {} });
    await settle();
    assert.equal(node('trip-status').textContent, '行程已儲存至帳號。');
    await change();
    assert.match(node('trip-status').textContent, /尚未儲存/);
    assert.doesNotMatch(node('trip-status').textContent, /已儲存至帳號/);
  }
  rejectSave = true;
  await form.dispatch('submit', { preventDefault() {} });
  await settle();
  assert.match(node('trip-status').textContent, /請修正行程名稱/);
  assert.equal(document.activeElement, node('trip-title'));
});

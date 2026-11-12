import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeNode, installDom } from './support/fake-dom.mjs';
import { clearFieldErrors, formErrors } from '../assets/js/core/ui.js';

function fixture(description, group = false) {
  installDom();
  globalThis.HTMLElement = FakeNode;
  const parent = new FakeNode();
  const field = new FakeNode(group ? 'div' : 'input', 'contact');
  if (description) field.setAttribute('aria-describedby', description);
  if (group) field.dataset.fieldName = 'phone';
  field.closest = () => parent;
  parent.append(field);
  document.createElement = tag => {
    const node = new FakeNode(tag);
    const setAttribute = node.setAttribute.bind(node);
    node.setAttribute = (name, value) => {
      setAttribute(name, value);
      if (name === 'id') node.id = value;
    };
    node.remove = () => {
      parent.children = parent.children.filter(child => child !== node);
    };
    return node;
  };
  const form = {
    elements: { namedItem: () => field },
    querySelectorAll(selector) {
      if (selector === '.field-error')
        return parent.children.filter(node => node.className === 'field-error');
      if (selector === '[data-field-name]') return group ? [field] : [];
      return field.getAttribute('aria-invalid') || field.getAttribute('aria-describedby') ? [field] : [];
    },
  };
  return { field, form, parent };
}

for (const group of [false, true]) {
  test((group ? '複合欄位' : '一般欄位') + '重複驗證及清除錯誤後保留原有說明', () => {
    const { field, form, parent } = fixture('phone-help format-help', group);
    for (const message of ['請輸入有效電話', '請確認電話格式']) {
      assert.equal(formErrors(form, { fieldErrors: { phone: message } }), true);
      assert.equal(document.activeElement, field);
      assert.equal(field.getAttribute('aria-describedby'), 'phone-help format-help contact-error');
      assert.equal(parent.children.length, 2);
    }
    clearFieldErrors(form);
    assert.equal(field.getAttribute('aria-describedby'), 'phone-help format-help');
    assert.equal(field.getAttribute('aria-invalid'), null);
    assert.equal(parent.children.length, 1);
  });
}

test('沒有原有說明的欄位清除錯誤後移除空關聯', () => {
  const { field, form } = fixture(null);
  formErrors(form, { fieldErrors: { phone: '格式錯誤' } });
  clearFieldErrors(form);
  assert.equal(field.getAttribute('aria-describedby'), null);
  assert.equal(field.getAttribute('aria-invalid'), null);
});

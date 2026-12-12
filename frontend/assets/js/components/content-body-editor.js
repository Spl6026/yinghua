import { element, status } from '../core/ui.js';

const allowed = new Set([
  'P',
  'BR',
  'H2',
  'H3',
  'H4',
  'UL',
  'OL',
  'LI',
  'STRONG',
  'EM',
  'B',
  'I',
  'BLOCKQUOTE',
  'A',
  'IMG',
]);

function webAddress(value) {
  if (!value) return false;
  try {
    return ['http:', 'https:'].includes(new URL(value, location.origin).protocol);
  } catch {
    return false;
  }
}

const blocks = new Set(['P', 'H2', 'H3', 'H4', 'UL', 'OL', 'BLOCKQUOTE']);

// 瀏覽器編輯時會把清單或段落放進另一個段落，但 HTML 段落不能包含其他區塊，公開頁會因此多出空段落。
// 將區塊移到外層，前後若有文字則各自保留成段落。
function separateBlocks(container) {
  const result = document.createDocumentFragment();
  let current = null;
  for (const child of [...container.childNodes]) {
    if (blocks.has(child.tagName)) {
      result.append(child);
      current = null;
    } else if (current || child.textContent.trim() || child.nodeName === 'IMG') {
      if (!current) {
        current = document.createElement('p');
        result.append(current);
      }
      current.append(child);
    }
  }
  return result;
}

// 讀回、預覽與儲存共用伺服器允許的標記；編輯器產生的 div 換行要保留成段落。
function copyBody(source, target) {
  function copy(node) {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent);
    if (
      node.nodeType !== Node.ELEMENT_NODE ||
      ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG'].includes(node.tagName)
    )
      return document.createDocumentFragment();
    const tag = node.tagName === 'DIV' ? 'P' : node.tagName;
    const result = allowed.has(tag)
      ? document.createElement(tag.toLowerCase())
      : document.createDocumentFragment();
    if (tag === 'A' || tag === 'IMG') {
      const attr = tag === 'A' ? 'href' : 'src';
      const value = node.getAttribute(attr);
      if (webAddress(value)) result.setAttribute(attr, value);
      for (const key of tag === 'A' ? ['title'] : ['alt', 'width', 'height']) {
        if (node.hasAttribute(key)) result.setAttribute(key, node.getAttribute(key));
      }
    }
    for (const child of node.childNodes) result.append(copy(child));
    const nested = tag === 'P' && [...result.children].some(child => blocks.has(child.tagName));
    return nested ? separateBlocks(result) : result;
  }
  target.replaceChildren(...Array.from(source.childNodes, copy));
}

function linkDialog() {
  const dialog = element('dialog', { 'aria-labelledby': 'body-link-title', className: 'body-link-dialog' });
  const form = element('form', { method: 'dialog' });
  const title = element('h2', { id: 'body-link-title' }, '插入連結');
  const label = element('input', { id: 'body-link-label', type: 'text', required: '', autocomplete: 'off' });
  const url = element('input', {
    id: 'body-link-url',
    type: 'url',
    required: '',
    placeholder: 'https://…',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const actions = element('div', { className: 'dialog-actions' });
  const cancel = element('button', { type: 'button', className: 'button button-outline' }, '取消');
  const confirm = element(
    'button',
    { type: 'submit', className: 'button button-dark', value: 'insert' },
    '加入連結'
  );
  cancel.addEventListener('click', () => dialog.close('cancel'));
  label.addEventListener('input', () =>
    label.setCustomValidity(label.value.trim() ? '' : '請填寫顯示文字。')
  );
  url.addEventListener('input', () =>
    url.setCustomValidity(
      /^https?:\/\//i.test(url.value) && webAddress(url.value)
        ? ''
        : '請填寫以 https:// 或 http:// 開頭的完整網址。'
    )
  );
  actions.append(cancel, confirm);
  form.append(
    title,
    element('label', { for: label.id }, '顯示文字'),
    label,
    element('label', { for: url.id }, '連結網址'),
    url,
    actions
  );
  dialog.append(form);
  document.body.append(dialog);
  return (selected, finish) => {
    dialog.returnValue = 'cancel';
    label.value = selected.trim();
    url.value = '';
    for (const field of [label, url]) field.setCustomValidity('');
    dialog.addEventListener(
      'close',
      () => {
        const link =
          dialog.returnValue === 'insert'
            ? element('a', { href: url.value.trim() }, label.value.trim())
            : null;
        finish(link);
      },
      { once: true }
    );
    dialog.showModal();
    (label.value ? url : label).focus();
  };
}

export function initializeContentBodyEditor(form, service, module, available, setBusy, changed) {
  const input = form.elements.body;
  if (!input) return;
  const editor = document.querySelector('#content-body');
  const toolbar = document.querySelector('#body-toolbar');
  const preview = document.querySelector('#body-preview');
  const message = document.querySelector('#content-media-status');
  const openLink = linkDialog();
  const toggles = new Map();
  let bookmark;

  function render() {
    const parsed = new DOMParser().parseFromString(input.value, 'text/html');
    copyBody(parsed.body, editor);
    copyBody(editor, preview);
    bookmark = null;
  }
  function synchronize() {
    copyBody(editor, preview);
    // 直接輸入的第一行沒有標籤，補成段落才會套用公開頁的段落樣式。
    preview.replaceChildren(separateBlocks(preview));
    input.value = preview.textContent.trim() || preview.querySelector('img') ? preview.innerHTML : '';
  }
  function remember() {
    const selection = document.getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;
    bookmark = range.cloneRange();
    for (const [command, button] of toggles)
      button.setAttribute('aria-pressed', String(document.queryCommandState(command)));
  }
  function restore() {
    const saved = bookmark;
    editor.focus();
    if (!saved || !editor.contains(saved.commonAncestorContainer)) return;
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(saved);
  }
  // 使用瀏覽器的編輯紀錄，讓鍵盤復原及中文輸入法沿用原生行為。
  function apply(command, value = '') {
    if (!available()) return;
    if (document.activeElement !== editor) restore();
    document.execCommand(command, false, value);
    remember();
  }
  function tool(label, action) {
    const button = element(
      'button',
      { type: 'button', className: 'button button-outline', 'data-write': '' },
      label
    );
    button.addEventListener('mousedown', event => event.preventDefault());
    button.addEventListener('click', () => {
      if (available()) action();
    });
    toolbar.append(button);
    return button;
  }
  for (const [label, command, value] of [
    ['段落', 'formatBlock', 'p'],
    ['標題', 'formatBlock', 'h2'],
    ['粗體', 'bold'],
    ['斜體', 'italic'],
    ['項目清單', 'insertUnorderedList'],
    ['編號清單', 'insertOrderedList'],
  ]) {
    const button = tool(label, () => apply(command, value));
    if (!value) {
      button.setAttribute('aria-pressed', 'false');
      toggles.set(command, button);
    }
  }
  tool('插入連結', () => {
    remember();
    openLink(bookmark?.toString() || '', link => {
      restore();
      if (link) apply('insertHTML', link.outerHTML);
    });
  });
  tool('移除連結', () => apply('unlink'));
  tool('復原', () => apply('undo'));
  tool('重做', () => apply('redo'));
  document.addEventListener('selectionchange', remember);
  editor.addEventListener('input', synchronize);
  editor.addEventListener('paste', event => {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain');
    if (text) apply('insertText', text);
  });
  editor.addEventListener('drop', event => event.preventDefault());
  document.querySelector('#body-label').addEventListener('click', () => editor.focus());
  document.querySelector('#insert-body-image').addEventListener('click', async () => {
    if (!available()) return;
    const file = document.querySelector('#body-image'),
      alt = document.querySelector('#body-image-alt');
    if (!file.files[0] || !alt.value.trim()) {
      status(message, '請選擇正文圖片並填寫替代文字。', true);
      (file.files[0] ? alt : file).focus();
      return;
    }
    const body = new FormData();
    body.set('image', file.files[0]);
    body.set('alt', alt.value);
    body.set('source', '');
    body.set('license', '');
    body.set('module', module);
    body.set('action', document.body.dataset.action);
    let media;
    setBusy(true);
    try {
      ({ media } = await service.upload(body));
    } catch (error) {
      status(message, error.message, true);
      message.focus();
      return;
    } finally {
      setBusy(false);
    }
    const image = element('img', { src: media.url, alt: alt.value.trim() });
    restore();
    apply('insertHTML', image.outerHTML);
    file.value = '';
    alt.value = '';
    changed();
    status(message, '正文圖片已插入；儲存內容後才會公開。');
  });
  return {
    render,
    setDisabled(disabled) {
      const value = String(!disabled);
      if (editor.contentEditable !== value) editor.contentEditable = value;
      editor.setAttribute('aria-readonly', String(disabled));
    },
  };
}

/**
 * 应聘小助手 content script
 * - YM_FILL_PROFILE：扫描当前页面可见表单字段，匹配并填入个人档案，高亮已填字段并弹出 Toast
 * - YM_INSERT_GREETING：在当前聚焦输入框或常见聊天输入框插入开场白文本
 * 红线：绝不自动点击任何提交/发送按钮，绝不处理验证码。
 */
(function () {
  'use strict';

  var Matcher = (typeof window !== 'undefined') ? window.YMFieldMatcher : null;
  if (!Matcher) {
    console.warn('[YM] 未找到 YMFieldMatcher，content script 不工作');
    return;
  }

  var HIGHLIGHT = '#0E7A56';

  function isVisible(el) {
    try {
      var rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      var style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
    } catch (e) {
      return false;
    }
  }

  function collectFields() {
    var nodes = document.querySelectorAll('input, textarea, select');
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (Matcher.isFillable(el) && isVisible(el)) out.push(el);
    }
    return out;
  }

  function highlight(el) {
    try {
      el.style.setProperty('outline', '2px solid ' + HIGHLIGHT, 'important');
      el.style.setProperty('outline-offset', '1px', 'important');
      el.style.setProperty('background-color', '#EAF5EF', 'important');
    } catch (e) { /* 忽略 */ }
  }

  function showToast(text) {
    var toast = document.getElementById('ym-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'ym-toast';
      toast.setAttribute('style',
        'position:fixed;right:16px;bottom:16px;z-index:2147483647;' +
        'background:' + HIGHLIGHT + ';color:#ffffff;padding:10px 16px;border-radius:8px;' +
        'font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;max-width:320px;' +
        'box-shadow:0 4px 12px rgba(0,0,0,0.25);transition:opacity 0.3s;');
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.style.opacity = '1';
    if (toast._ymTimer) clearTimeout(toast._ymTimer);
    toast._ymTimer = setTimeout(function () { toast.style.opacity = '0'; }, 3500);
  }

  function fillProfile(profile) {
    var matches = Matcher.matchFields(collectFields());
    var filled = 0;
    for (var i = 0; i < matches.length; i++) {
      var m = matches[i];
      var value = profile ? profile[m.key] : '';
      if (value === undefined || value === null || String(value) === '') continue;
      if (Matcher.setNativeValue(m.el, value)) {
        highlight(m.el);
        filled++;
      }
    }
    if (filled > 0) {
      showToast('已填入 ' + filled + ' 项，请人工核对后提交');
    } else {
      showToast('未找到可匹配的字段');
    }
    return filled;
  }

  function isEditable(el) {
    if (!el) return false;
    var tag = String(el.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA') return true;
    if (tag === 'INPUT') {
      var t = String(el.type || '').toLowerCase();
      return t === 'text' || t === '';
    }
    return el.isContentEditable === true;
  }

  /* 常见招聘/聊天页面输入框的选择器兜底列表 */
  var CHAT_INPUT_SELECTORS = [
    '[contenteditable="true"]',
    'textarea',
    '.chat-input',
    '.chat-editor',
    '#chat-input',
    '.input-area textarea',
    '[class*="chat"] textarea',
    '[class*="editor"] textarea',
    '[data-placeholder]'
  ];

  function findChatInput() {
    var active = document.activeElement;
    if (isEditable(active)) return active;
    for (var i = 0; i < CHAT_INPUT_SELECTORS.length; i++) {
      try {
        var el = document.querySelector(CHAT_INPUT_SELECTORS[i]);
        if (el && isEditable(el) && isVisible(el) && el.disabled !== true && el.readOnly !== true) return el;
      } catch (e) { /* 忽略无效选择器 */ }
    }
    return null;
  }

  function insertGreeting(text) {
    if (!text) return false;
    var el = findChatInput();
    if (!el) return false;

    if (el.isContentEditable === true) {
      try { el.focus(); } catch (e) { /* 忽略 */ }
      var ok = false;
      try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
      if (!ok) el.appendChild(document.createTextNode(text));
      try {
        el.dispatchEvent(new InputEvent('input', { bubbles: true }));
      } catch (e) { /* 忽略 */ }
      return true;
    }

    /* input/textarea：在光标处插入，无光标信息则追加到末尾 */
    var existing = String(el.value || '');
    var start = typeof el.selectionStart === 'number' ? el.selectionStart : existing.length;
    var end = typeof el.selectionEnd === 'number' ? el.selectionEnd : existing.length;
    var next = existing.slice(0, start) + text + existing.slice(end);
    return Matcher.setNativeValue(el, next);
  }

  chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'YM_FILL_PROFILE') {
      var filled = fillProfile(msg.profile || {});
      sendResponse({ ok: true, filled: filled });
    } else if (msg.type === 'YM_INSERT_GREETING') {
      var inserted = insertGreeting(msg.text || '');
      if (inserted) showToast('开场白已插入，请人工核对后发送');
      sendResponse({ ok: inserted });
    }
  });

  /* 再次强调：本脚本只填值、高亮、提示；
     绝不自动点击提交/发送按钮，绝不处理验证码。 */
})();

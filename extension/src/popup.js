/* global chrome */
(function () {
  'use strict';

  var M = window.YMFieldMatcher;

  function $(id) { return document.getElementById(id); }

  var statusTimer = null;
  function setStatus(text, isError) {
    var el = $('status');
    el.textContent = text || '';
    el.classList.toggle('err', !!isError);
    if (statusTimer) clearTimeout(statusTimer);
    if (text) {
      statusTimer = setTimeout(function () { el.textContent = ''; }, 3000);
    }
  }

  /* ---------- Tab 切换 ---------- */
  function switchTab(name) {
    $('tab-profile').classList.toggle('active', name === 'profile');
    $('tab-greeting').classList.toggle('active', name === 'greeting');
    $('panel-profile').classList.toggle('active', name === 'profile');
    $('panel-greeting').classList.toggle('active', name === 'greeting');
  }
  $('tab-profile').addEventListener('click', function () { switchTab('profile'); });
  $('tab-greeting').addEventListener('click', function () { switchTab('greeting'); });

  /* ---------- 个人档案表单 ---------- */
  var inputs = {};

  function renderProfile() {
    var wrap = $('profile-fields');
    M.FIELD_KEYS.forEach(function (key) {
      var label = document.createElement('label');
      label.className = 'field';
      var span = document.createElement('span');
      span.textContent = M.FIELD_LABELS[key] || key;
      var input = document.createElement('input');
      input.type = 'text';
      input.placeholder = '（未填写）';
      input.addEventListener('input', saveProfile);
      label.appendChild(span);
      label.appendChild(input);
      wrap.appendChild(label);
      inputs[key] = input;
    });
  }

  function readProfile() {
    var profile = {};
    M.FIELD_KEYS.forEach(function (k) {
      profile[k] = (inputs[k].value || '').trim();
    });
    return profile;
  }

  function writeProfile(profile) {
    M.FIELD_KEYS.forEach(function (k) {
      inputs[k].value = (profile && profile[k]) || '';
    });
  }

  function saveProfile() {
    chrome.storage.local.set({ ymProfile: readProfile() });
  }

  /* ---------- 与 content script 通信 ---------- */
  function withActiveTab(cb) {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab || typeof tab.id !== 'number') {
        setStatus('无法获取当前标签页', true);
        return;
      }
      cb(tab);
    });
  }

  $('btn-fill').addEventListener('click', function () {
    saveProfile();
    withActiveTab(function (tab) {
      chrome.tabs.sendMessage(tab.id, { type: 'YM_FILL_PROFILE', profile: readProfile() }, function (resp) {
        if (chrome.runtime.lastError) {
          setStatus('请先刷新目标网页再重试', true);
          return;
        }
        setStatus(resp && resp.filled ? ('已填入 ' + resp.filled + ' 项，请核对') : '未找到可匹配字段');
      });
    });
  });

  /* ---------- 开场白 ---------- */
  var greetingEl = $('greeting-text');
  greetingEl.addEventListener('input', function () {
    chrome.storage.local.set({ ymGreeting: greetingEl.value });
  });

  $('btn-insert-greeting').addEventListener('click', function () {
    var text = greetingEl.value.trim();
    if (!text) {
      setStatus('请先填写开场白', true);
      return;
    }
    withActiveTab(function (tab) {
      chrome.tabs.sendMessage(tab.id, { type: 'YM_INSERT_GREETING', text: text }, function (resp) {
        if (chrome.runtime.lastError) {
          setStatus('请先刷新目标网页再重试', true);
          return;
        }
        setStatus(resp && resp.ok ? '已插入，请核对后手动发送' : '未找到可输入的聊天框');
      });
    });
  });

  /* ---------- JSON 导入 / 导出 / 清空 ---------- */
  $('btn-export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(readProfile(), null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'yingmian-profile.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    setStatus('已导出 JSON');
  });

  $('btn-import').addEventListener('click', function () { $('file-import').click(); });

  $('file-import').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('bad json');
        writeProfile(data);
        saveProfile();
        setStatus('导入成功');
      } catch (err) {
        setStatus('JSON 解析失败', true);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('btn-clear').addEventListener('click', function () {
    if (!window.confirm('确定清空全部个人档案吗？')) return;
    writeProfile({});
    saveProfile();
    setStatus('已清空');
  });

  /* ---------- 初始化 ---------- */
  renderProfile();
  chrome.storage.local.get(['ymProfile', 'ymGreeting'], function (data) {
    writeProfile(data.ymProfile || M.DEFAULT_PROFILE);
    greetingEl.value = data.ymGreeting || '';
  });
})();

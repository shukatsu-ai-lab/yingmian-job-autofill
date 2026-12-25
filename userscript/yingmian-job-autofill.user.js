// ==UserScript==
// @name         赢面网申自动填表助手（开源轻量版）
// @namespace    https://yingmian.zmtgo.cn/
// @version      1.0.0
// @description  零依赖、纯本地的网申/校招/社招表单自动填写助手：15+ 字段智能匹配，兼容 React/Vue 受控组件，一键填入、Boss 开场白快捷插入、JSON 导入导出。绝不自动提交、绝不绕过验证码、绝不上传任何数据。
// @author       shukatsu-ai-lab / YingMian AI
// @match        *://*/*
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @license      MIT
// @homepage     https://yingmian.zmtgo.cn/
// @supportURL   https://yingmian.zmtgo.cn/
// ==/UserScript==

/*
 * 赢面网申自动填表助手（开源轻量版）v1.0.0
 * ----------------------------------------------------------
 * 使用方式：
 *   1. 安装本脚本后，任意页面右下角会出现「赢面填表」悬浮胶囊；
 *   2. 点击胶囊打开抽屉，在「我的档案」里填写一次个人信息（支持填示例数据试跑）；
 *   3. 到网申 / 校招 / 社招表单页，点「⚡ 一键填入当前页」即可自动填写；
 *   4. 在 Boss 等沟通页，点「💬 插入开场白」把话术填进聊天输入框（不会自动发送）。
 *
 * 安全承诺（硬约束）：
 *   - 绝不自动提交任何表单，提交永远由用户亲手完成；
 *   - 绝不识别或绕过验证码；
 *   - 绝不填写密码、短信验证码、身份证、银行卡等敏感字段；
 *   - 所有数据只保存在浏览器本地（GM 存储，localStorage 兜底），零上传、零后端、零密钥。
 */

(function () {
  'use strict';

  /* ============================================================
   * 0. 常量：字段规则（17 类，覆盖 15+ 常见网申字段）
   * ========================================================== */

  var STORAGE_KEY_PROFILE = 'yingmian_profile_v1';
  var STORAGE_KEY_GREETING = 'yingmian_greeting_v1';
  var STORAGE_KEY_COLLAPSED = 'yingmian_capsule_collapsed_v1';

  var DEFAULT_GREETING =
    '您好！我对贵公司的这个岗位很感兴趣，我的专业技能与岗位需求匹配度较高，' +
    '有过相关的项目与实习经验，期待能与您进一步沟通，谢谢！';

  // 示例档案（明显虚构，仅用于离线演示页试跑，切勿直接用于真实投递）
  var SAMPLE_PROFILE = {
    name: '张示例',
    phone: '13800000000',
    email: 'example@example.com',
    city: '杭州',
    school: '示例大学',
    degree: '本科',
    major: '计算机科学与技术',
    gradYear: '2026',
    position: '前端开发工程师',
    github: 'https://github.com/example',
    portfolio: 'https://example.com',
    intro: '示例大学计算机科学与技术专业 2026 届本科生，热爱前端开发，有多个完整项目经验。（示例数据，请替换为本人真实信息）',
    strengths: '学习能力强，动手能力强，有多个可展示的完整项目。（示例数据，请替换为本人真实信息）',
    experience: '曾在某公司实习，负责前端页面开发与联调。（示例数据，请替换为本人真实信息）',
    remark: ''
  };

  /*
   * 字段匹配规则：按数组顺序「先匹配先生效」，越具体的规则越靠前。
   * test  : 命中该字段的正则（对标签 / 占位符 / name / id 等文本逐段尝试）
   * not  : 排除正则（命中则拒绝，避免把「岗位描述」当「期望岗位」等误填）
   * ph   : 抽屉里输入框的占位提示
   */
  var FIELD_RULES = [
    { key: 'github', label: 'GitHub / 代码仓库', ph: 'https://github.com/yourname', test: /github|gitlab|代码仓库|开源主页|源码/i },
    { key: 'portfolio', label: '作品集 / 个人网站', ph: 'https://...', test: /作品集|个人网站|个人主页|portfolio|website|个人链接/i },
    { key: 'gradYear', label: '毕业年份', ph: '如 2026', test: /毕业年份|毕业时间|毕业届|graduat/i },
    { key: 'phone', label: '手机号', ph: '11 位手机号', test: /手机|电话|联系方式|phone|mobile|telephone|\btel\b/i },
    { key: 'email', label: '邮箱', ph: 'name@example.com', test: /邮箱|邮件|e-?mail/i },
    { key: 'degree', label: '学历', ph: '本科 / 硕士 …', test: /学历|学位|education|degree/i },
    { key: 'major', label: '专业', ph: '所学专业', test: /专业方向|所学专业|专业|major|speciality|specialty/i },
    { key: 'school', label: '毕业院校', ph: '学校名称', test: /学校|院校|大学|学院|school|university|college/i },
    { key: 'city', label: '所在城市', ph: '如 杭州', test: /城市|现居|所在地|居住地|location|city/i },
    {
      key: 'position', label: '期望岗位', ph: '如 前端开发工程师',
      not: /描述|职责|要求|jd/i,
      test: /期望岗位|应聘岗位|意向岗位|申请职位|目标岗位|岗位|职位|position|job\s?title/i
    },
    { key: 'salary', label: '期望薪资', ph: '如 15-20K', test: /期望薪资|薪资|薪水|月薪|年薪|salary/i },
    { key: 'startDate', label: '到岗时间', ph: '如 一周内', test: /到岗|入职时间|可入职|start\s?date|available/i },
    { key: 'intro', label: '自我介绍', ph: '两三句话介绍自己', test: /自我介绍|个人简介|简介|about\s?me|self\s?introduction|introduce/i },
    { key: 'strengths', label: '核心优势', ph: '你的差异化亮点', test: /核心优势|自我评价|优势|亮点|strength|highlight/i },
    { key: 'experience', label: '工作 / 实习经历', ph: '简述经历', test: /工作经历|工作经验|实习经历|项目经验|experience|work\s?history/i },
    { key: 'remark', label: '备注 / 附加信息', ph: '选填', test: /备注|补充说明|其他说明|附加信息|remark|additional|comment|note/i },
    { key: 'name', label: '姓名', ph: '真实姓名', not: /用户名|nickname|昵称/i, test: /姓名|full\s?name|your\s?name/i }
  ];

  var RULE_BY_KEY = {};
  FIELD_RULES.forEach(function (r) { RULE_BY_KEY[r.key] = r; });

  // 抽屉里的分组展示
  var FIELD_GROUPS = [
    { title: '基本信息', keys: ['name', 'phone', 'email', 'city'] },
    { title: '教育背景', keys: ['school', 'degree', 'major', 'gradYear'] },
    { title: '求职意向', keys: ['position', 'salary', 'startDate'] },
    { title: '链接与作品', keys: ['github', 'portfolio'] },
    { title: '自我展示', keys: ['intro', 'strengths', 'experience', 'remark'] }
  ];

  var LONG_KEYS = { intro: 1, strengths: 1, experience: 1, remark: 1 };

  // 绝不触碰的输入类型（隐藏 / 密码 / 文件 / 提交类 / 勾选类）
  var SKIP_INPUT_TYPES = {
    hidden: 1, password: 1, file: 1, submit: 1, button: 1,
    reset: 1, image: 1, checkbox: 1, radio: 1, range: 1, color: 1
  };

  // 敏感字段黑名单：即使命中了字段规则也一律跳过（纵深防御）
  var SENSITIVE_RE = /密码|password|验证码|captcha|短信|动态码|身份证|银行卡|cvv/i;

  /* ============================================================
   * 1. 本地存储（GM 优先，localStorage 兜底）—— 数据不出浏览器
   * ========================================================== */

  var store = {
    get: function (key, def) {
      try {
        if (typeof GM_getValue === 'function') {
          var v = GM_getValue(key);
          return (v === undefined || v === null) ? def : v;
        }
      } catch (e) { /* 忽略，走兜底 */ }
      try {
        var raw = localStorage.getItem(key);
        return raw === null ? def : JSON.parse(raw);
      } catch (e2) { return def; }
    },
    set: function (key, val) {
      try {
        if (typeof GM_setValue === 'function') { GM_setValue(key, val); return; }
      } catch (e) { /* 忽略，走兜底 */ }
      try { localStorage.setItem(key, JSON.stringify(val)); } catch (e2) { /* 放弃 */ }
    }
  };

  var profile = Object.assign({}, store.get(STORAGE_KEY_PROFILE, null) || {});
  var greeting = store.get(STORAGE_KEY_GREETING, null) || DEFAULT_GREETING;

  function saveProfile() { store.set(STORAGE_KEY_PROFILE, profile); }
  function saveGreeting() { store.set(STORAGE_KEY_GREETING, greeting); }

  /* ============================================================
   * 2. 字段扫描与匹配
   * ========================================================== */

  function buildLabelMap(doc) {
    var map = new Map();
    var labels = doc.querySelectorAll('label[for]');
    for (var i = 0; i < labels.length; i++) {
      var l = labels[i];
      var forId = l.getAttribute('for');
      if (!forId) continue;
      var txt = (l.textContent || '').trim();
      map.set(forId, map.has(forId) ? map.get(forId) + ' ' + txt : txt);
    }
    return map;
  }

  // 收集一个输入框可用于匹配的文本段（按「越具体越靠前」排序，逐段匹配）
  function collectFieldParts(el, labelMap) {
    var parts = [];
    function push(s) {
      s = (s || '').replace(/\s+/g, ' ').trim();
      if (s && parts.indexOf(s) === -1) parts.push(s);
    }

    var id = el.id || '';
    if (id && labelMap.has(id)) push(labelMap.get(id));   // label[for] 最准确
    push(el.getAttribute('aria-label'));
    push(el.getAttribute('placeholder'));
    var wrapLabel = el.closest ? el.closest('label') : null;
    if (wrapLabel) push(wrapLabel.textContent);           // 包裹式 label
    push(el.getAttribute('name'));
    push(id);

    // 向上 3 层找组件库的表单项标签（antd / element 等），避免抓到整页大标题
    var node = el.parentElement;
    for (var i = 0; i < 3 && node; i++) {
      var lab = null;
      try {
        lab = node.querySelector(
          ':scope > label, :scope > .form-label, :scope > .field-label, ' +
          ':scope > .ant-form-item-label, :scope > .el-form-item__label, :scope > [class*="label"]'
        );
      } catch (e) { lab = null; }
      if (lab && !lab.contains(el)) push(lab.textContent);
      node = node.parentElement;
    }

    // 表格布局：同一行前一单元格常为标签
    var td = el.closest ? el.closest('td') : null;
    if (td && td.parentElement && td.parentElement.cells) {
      var cells = td.parentElement.cells;
      var idx = Array.prototype.indexOf.call(cells, td);
      if (idx > 0) push(cells[idx - 1].textContent);
    }

    return parts;
  }

  // 逐段 × 逐规则匹配：先命中的规则生效；not 命中则拒绝该段
  function matchRule(parts) {
    for (var p = 0; p < parts.length; p++) {
      var part = parts[p];
      if (!part) continue;
      for (var r = 0; r < FIELD_RULES.length; r++) {
        var rule = FIELD_RULES[r];
        if (rule.not && rule.not.test(part)) continue;
        if (rule.test.test(part)) return rule;
      }
    }
    return null;
  }

  function isFillable(el) {
    var tag = el.tagName;
    if (tag === 'SELECT' || tag === 'TEXTAREA') {
      return !el.disabled && !el.readOnly;
    }
    if (tag !== 'INPUT') return false;
    var t = (el.getAttribute('type') || 'text').toLowerCase();
    if (SKIP_INPUT_TYPES[t]) return false;   // 隐藏/密码/文件/提交/勾选等一律不碰
    if (el.disabled || el.readOnly) return false;
    return true;
  }

  // 扫描全页可填字段，返回 [{ el, rule }]
  function collectFields(doc) {
    var labelMap = buildLabelMap(doc);
    var nodes = doc.querySelectorAll('input, textarea, select');
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!isFillable(el)) continue;
      var parts = collectFieldParts(el, labelMap);
      if (SENSITIVE_RE.test(parts.join(' '))) continue;  // 敏感字段纵深防御
      var rule = matchRule(parts);
      if (rule) out.push({ el: el, rule: rule });
    }
    return out;
  }

  /* ============================================================
   * 3. React / Vue 受控组件兼容的值写入
   *    关键：React 会追踪 value 的原生 setter，直接赋值 el.value=…
   *    会被框架的值追踪忽略；必须用原型上的原生 setter + 派发
   *    input/change 事件，Vue 与 React 才能同步到组件状态。
   * ========================================================== */

  function setControlledValue(el, value) {
    var win = (el.ownerDocument && el.ownerDocument.defaultView) || window;
    var str = String(value);
    var proto;
    if (el.tagName === 'TEXTAREA') proto = win.HTMLTextAreaElement.prototype;
    else if (el.tagName === 'SELECT') proto = win.HTMLSelectElement.prototype;
    else proto = win.HTMLInputElement.prototype;

    var desc = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
    if (desc && typeof desc.set === 'function') {
      desc.set.call(el, str);            // 原生 setter，绕过 React 值追踪
    } else {
      el.value = str;
    }

    var E = win.Event || Event;
    el.dispatchEvent(new E('input', { bubbles: true }));   // React / Vue 都监听 input
    el.dispatchEvent(new E('change', { bubbles: true }));  // 部分框架只监听 change
  }

  // 下拉框：优先按选项文本精确匹配，其次 value，再次包含匹配
  function applyToSelect(el, value) {
    var v = String(value).trim();
    if (!v) return false;
    var opts = Array.prototype.slice.call(el.options);
    var target =
      opts.find(function (o) { return o.textContent.trim() === v; }) ||
      opts.find(function (o) { return o.value === v; }) ||
      opts.find(function (o) {
        var t = o.textContent.trim();
        return !!t && (t.indexOf(v) !== -1 || v.indexOf(t) !== -1);
      });
    if (!target) return false;
    setControlledValue(el, target.value);
    return true;
  }

  function applyToField(el, value) {
    try {
      if (el.tagName === 'SELECT') return applyToSelect(el, value);
      setControlledValue(el, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ============================================================
   * 4. 填入引擎（只填不提交：永远由用户点提交按钮）
   * ========================================================== */

  function fillPage() {
    var fields = collectFields(document);
    var filled = 0, noValue = 0, failed = 0;
    var detail = [];

    for (var i = 0; i < fields.length; i++) {
      var el = fields[i].el, rule = fields[i].rule;
      var raw = profile[rule.key];
      var value = (typeof raw === 'string') ? raw.trim() : '';
      if (!value) { noValue++; detail.push([rule.label, '未配置']); continue; }
      if (applyToField(el, value)) { filled++; detail.push([rule.label, '已填入']); }
      else { failed++; detail.push([rule.label, '填充失败']); }
    }

    toast('⚡ 已填入 ' + filled + ' 项 · ' + noValue + ' 项未配置 · ' + failed + ' 项失败（请人工核对后再提交）');
    try { console.info('[赢面填表] 填入明细', detail); } catch (e) { /* ignore */ }
    return { filled: filled, noValue: noValue, failed: failed };
  }

  /* ============================================================
   * 5. Boss 开场白插入（只插入输入框，绝不自动发送）
   * ========================================================== */

  function isVisibleEl(el) {
    var r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return true;
    var win = el.ownerDocument && el.ownerDocument.defaultView;
    if (!win) return false;
    var st = win.getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden' && st.opacity !== '0';
  }

  function findGreetingTarget() {
    var doc = document;
    var ae = doc.activeElement;
    if (ae && isVisibleEl(ae)) {
      if (ae.isContentEditable || ae.tagName === 'TEXTAREA') return ae;
      if (ae.tagName === 'INPUT') {
        var t = (ae.getAttribute('type') || 'text').toLowerCase();
        if (!SKIP_INPUT_TYPES[t]) return ae;
      }
    }
    var tas = Array.prototype.slice.call(doc.querySelectorAll('textarea')).filter(isVisibleEl);
    if (tas.length) return tas[tas.length - 1];
    var ces = Array.prototype.slice.call(
      doc.querySelectorAll('[contenteditable="true"], [contenteditable=""]')
    ).filter(isVisibleEl);
    if (ces.length) return ces[ces.length - 1];
    var ins = Array.prototype.slice.call(doc.querySelectorAll('input')).filter(function (el) {
      var t = (el.getAttribute('type') || 'text').toLowerCase();
      return !SKIP_INPUT_TYPES[t] && isVisibleEl(el);
    });
    if (ins.length) return ins[ins.length - 1];
    return null;
  }

  function insertGreeting() {
    var target = findGreetingTarget();
    if (!target) {
      toast('💬 未找到可输入的沟通框：请先点一下页面上的聊天输入框，再重试');
      return;
    }
    var had = target.isContentEditable ? (target.textContent || '').trim() : (target.value || '').trim();
    if (target.isContentEditable) {
      target.textContent = had ? greeting + '\n' + had : greeting;
      var EWin = target.ownerDocument.defaultView;
      target.dispatchEvent(new (EWin.Event || Event)('input', { bubbles: true }));
    } else {
      setControlledValue(target, had ? greeting + '\n' + had : greeting);
    }
    try { target.focus(); } catch (e) { /* ignore */ }
    toast(had ? '💬 开场白已插入（原内容保留在后面），请人工确认后手动发送'
              : '💬 开场白已插入，请人工确认后手动发送（本脚本绝不自动发送）');
  }

  /* ============================================================
   * 6. JSON 导入 / 导出（本地文件，零上传）
   * ========================================================== */

  function dateStamp() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  }

  function exportJSON() {
    try {
      var data = {
        app: 'yingmian-job-autofill',
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        profile: profile,
        greeting: greeting
      };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'yingmian-profile-' + dateStamp() + '.json';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast('📤 已导出 JSON 备份到本地下载');
    } catch (e) {
      toast('❌ 导出失败：' + (e && e.message ? e.message : e));
    }
  }

  function importJSON(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var p = (data && typeof data === 'object' && data.profile && typeof data.profile === 'object')
          ? data.profile : data;
        if (!p || typeof p !== 'object') throw new Error('格式不正确');
        var n = 0;
        for (var i = 0; i < FIELD_RULES.length; i++) {
          var key = FIELD_RULES[i].key;
          if (typeof p[key] === 'string' && p[key].trim()) { profile[key] = p[key]; n++; }
        }
        if (data && typeof data.greeting === 'string' && data.greeting.trim()) greeting = data.greeting;
        saveProfile();
        saveGreeting();
        ensureUI();
        if (ui.root) {
          renderProfilePane(ui.root);
          var g = ui.root.getElementById('ymGreeting');
          if (g) g.value = greeting;
        }
        toast('📥 导入成功，覆盖 ' + n + ' 个字段');
      } catch (e) {
        toast('❌ 导入失败：文件格式不正确');
      }
    };
    reader.readAsText(file);
  }

  function pickFile() {
    ensureUI();
    if (!ui.fileInput) return;
    ui.fileInput.value = '';
    ui.fileInput.click();
  }

  /* ============================================================
   * 7. UI：右下角可折叠悬浮胶囊 + 档案/开场白配置抽屉（Shadow DOM 隔离）
   * ========================================================== */

  var ui = { root: null, capsule: null, fold: null, mask: null, drawer: null, toastEl: null, fileInput: null };

  var CSS = [
    '* { box-sizing: border-box; margin: 0; padding: 0; }',
    '.ym-capsule { position: fixed; right: 20px; bottom: 24px; z-index: 2147483647; display: flex; align-items: center; gap: 8px;',
    '  padding: 9px 14px 9px 10px; border-radius: 999px; background: linear-gradient(135deg, #e07a45, #c95f33); color: #fff;',
    '  font: 600 13px/1 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; box-shadow: 0 6px 18px rgba(180,80,40,.35);',
    '  cursor: pointer; user-select: none; touch-action: none; transition: transform .15s ease; }',
    '.ym-capsule:hover { transform: translateY(-2px); }',
    '.ym-cap-dot { flex: none; width: 24px; height: 24px; border-radius: 50%; background: #fff8f0; color: #c95f33;',
    '  display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; }',
    '.ym-cap-fold { flex: none; border: 0; background: rgba(255,255,255,.22); color: #fff; width: 20px; height: 20px;',
    '  border-radius: 50%; font-size: 11px; cursor: pointer; line-height: 1; }',
    '.ym-capsule.is-collapsed { padding: 8px; }',
    '.ym-capsule.is-collapsed .ym-cap-text, .ym-capsule.is-collapsed .ym-cap-fold { display: none; }',
    '.ym-mask { position: fixed; inset: 0; z-index: 2147483646; background: rgba(40,30,20,.35); opacity: 0; pointer-events: none; transition: opacity .2s ease; }',
    '.ym-mask.is-on { opacity: 1; pointer-events: auto; }',
    '.ym-drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 2147483647; width: 400px; max-width: 94vw;',
    '  display: flex; flex-direction: column; background: #fbf6ec; color: #3f3527;',
    '  font: 14px/1.6 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;',
    '  box-shadow: -8px 0 30px rgba(60,40,20,.18); transform: translateX(105%); transition: transform .25s ease; }',
    '.ym-drawer.is-open { transform: translateX(0); }',
    '.ym-dhead { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 16px 18px 12px;',
    '  border-bottom: 1px solid #eadfca; background: linear-gradient(135deg, #fdf9f0, #f7efdf); }',
    '.ym-dtitle { font-size: 16px; font-weight: 700; color: #4a3a26; }',
    '.ym-dsub { font-size: 12px; color: #9a8a6f; margin-top: 2px; }',
    '.ym-close { border: 0; background: transparent; font-size: 16px; color: #8a7a5f; cursor: pointer; padding: 4px 8px; border-radius: 6px; }',
    '.ym-close:hover { background: #f0e6d2; }',
    '.ym-tabs { flex: none; display: flex; gap: 6px; padding: 10px 14px 0; }',
    '.ym-tab { flex: 1; border: 1px solid #e4d7bd; background: #f6efe0; color: #7a6a4f; padding: 7px 0;',
    '  border-radius: 8px 8px 0 0; font-size: 13px; cursor: pointer; }',
    '.ym-tab.is-on { background: #fffdf7; color: #c05a2e; font-weight: 700; border-bottom-color: #fffdf7; }',
    '.ym-body { flex: 1; overflow-y: auto; padding: 14px; background: #fffdf7; border-top: 1px solid #eadfca; }',
    '.ym-pane { display: none; }',
    '.ym-pane.is-on { display: block; }',
    '.ym-tip { font-size: 12px; color: #9a8a6f; margin-bottom: 12px; }',
    '.ym-group { margin-bottom: 16px; }',
    '.ym-gtitle { font-size: 13px; font-weight: 700; color: #6a5a3f; margin-bottom: 8px; padding-left: 8px; border-left: 3px solid #d9814e; }',
    '.ym-field { display: block; margin-bottom: 10px; }',
    '.ym-field span { display: block; font-size: 12px; color: #7a6a4f; margin-bottom: 4px; }',
    '.ym-field input, .ym-field textarea, .ym-pane > textarea { width: 100%; border: 1px solid #e0d4ba; border-radius: 8px;',
    '  background: #fffef9; padding: 8px 10px; font: inherit; color: #3f3527; resize: vertical; }',
    '.ym-field input:focus, .ym-field textarea:focus, .ym-pane > textarea:focus { outline: none; border-color: #d9814e;',
    '  box-shadow: 0 0 0 3px rgba(217,129,78,.15); }',
    '.ym-row { display: flex; gap: 8px; margin-top: 10px; }',
    '.ym-row.small { margin-top: 8px; }',
    '.ym-btn { flex: 1; border: 1px solid #d9814e; background: #fff; color: #c05a2e; border-radius: 8px;',
    '  padding: 9px 10px; font-size: 13px; font-weight: 600; cursor: pointer; }',
    '.ym-btn:hover { background: #fdf3e7; }',
    '.ym-btn.primary { background: linear-gradient(135deg, #e07a45, #c95f33); border: 0; color: #fff; }',
    '.ym-btn.primary:hover { filter: brightness(1.05); }',
    '.ym-btn.ghost { border-color: #ddd0b4; color: #7a6a4f; font-weight: 500; }',
    '.ym-foot { flex: none; padding: 12px 14px 14px; border-top: 1px solid #eadfca; background: #fbf6ec; }',
    '.ym-list { padding-left: 18px; font-size: 13px; color: #5a4c37; }',
    '.ym-list li { margin-bottom: 6px; }',
    '.ym-pane a { color: #c05a2e; }',
    '.ym-toast { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%) translateY(10px); z-index: 2147483647;',
    '  background: rgba(50,40,28,.92); color: #fff7ea; padding: 10px 18px; border-radius: 999px;',
    '  font: 13px/1.4 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;',
    '  opacity: 0; pointer-events: none; transition: opacity .25s ease, transform .25s ease; max-width: 80vw; text-align: center; }',
    '.ym-toast.is-on { opacity: 1; transform: translateX(-50%) translateY(0); }'
  ].join('\n');

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function buildUI() {
    if (ui.root) return;
    if (document.querySelector('[data-yingmian-autofill]')) return; // 防重复注入

    var host = document.createElement('div');
    host.setAttribute('data-yingmian-autofill', '1');
    var root = host.attachShadow({ mode: 'open' });

    root.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="ym-capsule" id="ymCapsule" title="赢面网申自动填表助手（点击打开配置，可拖动）">' +
      '  <span class="ym-cap-dot">赢</span>' +
      '  <span class="ym-cap-text">赢面填表</span>' +
      '  <button class="ym-cap-fold" id="ymFold" title="折叠 / 展开胶囊">▾</button>' +
      '</div>' +
      '<div class="ym-mask" id="ymMask"></div>' +
      '<aside class="ym-drawer" id="ymDrawer" aria-hidden="true">' +
      '  <header class="ym-dhead">' +
      '    <div>' +
      '      <div class="ym-dtitle">赢面网申自动填表助手</div>' +
      '      <div class="ym-dsub">开源轻量版 v1.0.0 · 数据仅存本地 · MIT 开源</div>' +
      '    </div>' +
      '    <button class="ym-close" id="ymClose" title="关闭">✕</button>' +
      '  </header>' +
      '  <nav class="ym-tabs">' +
      '    <button class="ym-tab is-on" data-tab="profile">我的档案</button>' +
      '    <button class="ym-tab" data-tab="greeting">开场白</button>' +
      '    <button class="ym-tab" data-tab="about">关于 / 隐私</button>' +
      '  </nav>' +
      '  <div class="ym-body">' +
      '    <section class="ym-pane is-on" data-pane="profile" id="ymProfilePane"></section>' +
      '    <section class="ym-pane" data-pane="greeting">' +
      '      <p class="ym-tip">在 Boss 等沟通页面，点下方「💬 插入开场白」即可把这段话填进聊天输入框。只插入、不发送，发送永远由你亲手完成。</p>' +
      '      <textarea id="ymGreeting" rows="8" placeholder="输入你的打招呼话术…"></textarea>' +
      '      <div class="ym-row">' +
      '        <button class="ym-btn" id="ymSaveGreeting">保存开场白</button>' +
      '        <button class="ym-btn ghost" id="ymResetGreeting">恢复默认</button>' +
      '      </div>' +
      '    </section>' +
      '    <section class="ym-pane" data-pane="about">' +
      '      <div class="ym-group">' +
      '        <div class="ym-gtitle">隐私与安全承诺</div>' +
      '        <ul class="ym-list">' +
      '          <li>✅ 所有数据只保存在你自己的浏览器本地（脚本存储），<b>绝不上传</b>到任何服务器；</li>' +
      '          <li>✅ 只有你点击「填入」才会工作，<b>绝不自动提交</b>任何表单；</li>' +
      '          <li>✅ <b>绝不识别或绕过验证码</b>；密码、短信验证码、身份证、银行卡等敏感字段一律跳过；</li>' +
      '          <li>✅ 零外部依赖、零后端、零密钥，代码逐行可审查。</li>' +
      '        </ul>' +
      '      </div>' +
      '      <div class="ym-group">' +
      '        <div class="ym-gtitle">使用边界</div>' +
      '        <ul class="ym-list">' +
      '          <li>仅限企业招聘求职场景，填写<b>本人真实信息</b>；</li>' +
      '          <li>严禁用于国家统一组织的正式考试（公务员、事业单位、各类执业资格考试等）报名。</li>' +
      '        </ul>' +
      '      </div>' +
      '      <p class="ym-tip">配套免费工具与完整版介绍：<a href="https://yingmian.zmtgo.cn/" target="_blank" rel="noopener">yingmian.zmtgo.cn</a></p>' +
      '    </section>' +
      '  </div>' +
      '  <footer class="ym-foot">' +
      '    <div class="ym-row">' +
      '      <button class="ym-btn primary" id="ymFill">⚡ 一键填入当前页</button>' +
      '      <button class="ym-btn" id="ymGreet">💬 插入开场白</button>' +
      '    </div>' +
      '    <div class="ym-row small">' +
      '      <button class="ym-btn ghost" id="ymExport">📤 导出 JSON</button>' +
      '      <button class="ym-btn ghost" id="ymImport">📥 导入 JSON</button>' +
      '      <input type="file" id="ymFile" accept=".json,application/json" style="display:none">' +
      '    </div>' +
      '  </footer>' +
      '</aside>' +
      '<div class="ym-toast" id="ymToast"></div>';

    (document.body || document.documentElement).appendChild(host);
    wire(root);
  }

  function renderProfilePane(root) {
    var pane = root.getElementById('ymProfilePane');
    var html = '<p class="ym-tip">填写一次，全站通用。脚本会按标签 / 占位符 / name / id 自动匹配页面上的 15+ 类字段；下拉框自动选中对应选项。</p>';

    for (var g = 0; g < FIELD_GROUPS.length; g++) {
      var group = FIELD_GROUPS[g];
      html += '<div class="ym-group"><div class="ym-gtitle">' + group.title + '</div>';
      for (var k = 0; k < group.keys.length; k++) {
        var rule = RULE_BY_KEY[group.keys[k]];
        var val = escapeHtml(profile[rule.key] || '');
        var ph = escapeHtml(rule.ph || '');
        html += '<label class="ym-field"><span>' + rule.label + '</span>' +
          (LONG_KEYS[rule.key]
            ? '<textarea data-key="' + rule.key + '" rows="3" placeholder="' + ph + '">' + val + '</textarea>'
            : '<input data-key="' + rule.key + '" type="text" value="' + val + '" placeholder="' + ph + '">') +
          '</label>';
      }
      html += '</div>';
    }

    html += '<div class="ym-row">' +
      '<button class="ym-btn primary" id="ymSaveProfile">💾 保存档案</button>' +
      '<button class="ym-btn ghost" id="ymSample">填示例数据</button>' +
      '<button class="ym-btn ghost" id="ymClear">清空</button>' +
      '</div>';

    pane.innerHTML = html;

    var inputs = pane.querySelectorAll('input[data-key], textarea[data-key]');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('input', function () {
        profile[this.getAttribute('data-key')] = this.value;
      });
    }
    pane.querySelector('#ymSaveProfile').addEventListener('click', function () {
      saveProfile();
      toast('💾 档案已保存到浏览器本地');
    });
    pane.querySelector('#ymSample').addEventListener('click', function () {
      Object.assign(profile, SAMPLE_PROFILE);
      saveProfile();
      renderProfilePane(root);
      toast('已填入示例数据（仅供演示页试跑，真实使用请替换为本人信息）');
    });
    pane.querySelector('#ymClear').addEventListener('click', function () {
      FIELD_RULES.forEach(function (r) { profile[r.key] = ''; });
      saveProfile();
      renderProfilePane(root);
      toast('已清空档案');
    });
  }

  var toastTimer = null;
  function toast(msg) {
    if (!ui.toastEl) return;
    ui.toastEl.textContent = msg;
    ui.toastEl.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { ui.toastEl.classList.remove('is-on'); }, 3200);
  }

  function switchTab(name) {
    if (!ui.root) return;
    var tabs = ui.root.querySelectorAll('.ym-tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('is-on', tabs[i].getAttribute('data-tab') === name);
    var panes = ui.root.querySelectorAll('.ym-pane');
    for (var j = 0; j < panes.length; j++) panes[j].classList.toggle('is-on', panes[j].getAttribute('data-pane') === name);
  }

  function toggleDrawer(open) {
    if (!ui.drawer) return;
    var willOpen = (typeof open === 'boolean') ? open : !ui.drawer.classList.contains('is-open');
    if (!willOpen && ui.root) {
      // 关闭抽屉时静默保存，避免漏存
      var g = ui.root.getElementById('ymGreeting');
      if (g) greeting = g.value;
      saveProfile();
      saveGreeting();
    }
    ui.drawer.classList.toggle('is-open', willOpen);
    ui.mask.classList.toggle('is-on', willOpen);
    ui.drawer.setAttribute('aria-hidden', willOpen ? 'false' : 'true');
  }

  function wire(root) {
    ui.root = root;
    ui.capsule = root.getElementById('ymCapsule');
    ui.fold = root.getElementById('ymFold');
    ui.mask = root.getElementById('ymMask');
    ui.drawer = root.getElementById('ymDrawer');
    ui.toastEl = root.getElementById('ymToast');
    ui.fileInput = root.getElementById('ymFile');

    if (store.get(STORAGE_KEY_COLLAPSED, false)) ui.capsule.classList.add('is-collapsed');

    // 胶囊：点击开抽屉；按住拖动可移位；折叠按钮收起成小圆点
    var dragging = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
    ui.capsule.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('.ym-cap-fold')) return;
      dragging = true; moved = false;
      var r = ui.capsule.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      try { ui.capsule.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    ui.capsule.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 6) return;
      moved = true;
      var w = ui.capsule.offsetWidth, h = ui.capsule.offsetHeight;
      ui.capsule.style.left = Math.max(4, Math.min(window.innerWidth - w - 4, ox + dx)) + 'px';
      ui.capsule.style.top = Math.max(4, Math.min(window.innerHeight - h - 4, oy + dy)) + 'px';
      ui.capsule.style.right = 'auto';
      ui.capsule.style.bottom = 'auto';
    });
    ui.capsule.addEventListener('pointerup', function () {
      if (dragging && !moved) toggleDrawer();
      dragging = false;
    });
    document.addEventListener('pointerup', function () { dragging = false; });
    ui.fold.addEventListener('click', function (e) {
      e.stopPropagation();
      var collapsed = ui.capsule.classList.toggle('is-collapsed');
      store.set(STORAGE_KEY_COLLAPSED, collapsed);
    });

    ui.mask.addEventListener('click', function () { toggleDrawer(false); });
    root.getElementById('ymClose').addEventListener('click', function () { toggleDrawer(false); });

    var tabs = root.querySelectorAll('.ym-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () { switchTab(this.getAttribute('data-tab')); });
    }

    root.getElementById('ymFill').addEventListener('click', function () { fillPage(); });
    root.getElementById('ymGreet').addEventListener('click', function () { insertGreeting(); });
    root.getElementById('ymExport').addEventListener('click', function () { exportJSON(); });
    root.getElementById('ymImport').addEventListener('click', function () { pickFile(); });
    ui.fileInput.addEventListener('change', function () {
      var f = ui.fileInput.files && ui.fileInput.files[0];
      if (f) importJSON(f);
    });

    var gEl = root.getElementById('ymGreeting');
    gEl.value = greeting;
    root.getElementById('ymSaveGreeting').addEventListener('click', function () {
      greeting = gEl.value;
      saveGreeting();
      toast('💬 开场白已保存');
    });
    root.getElementById('ymResetGreeting').addEventListener('click', function () {
      gEl.value = DEFAULT_GREETING;
      toast('已恢复默认开场白（点「保存开场白」后生效）');
    });

    renderProfilePane(root);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') toggleDrawer(false);
    });
  }

  function ensureUI() {
    if (!ui.root) buildUI();
  }

  /* ============================================================
   * 8. 油猴菜单命令
   * ========================================================== */

  function registerMenus() {
    if (typeof GM_registerMenuCommand !== 'function') return;
    try {
      GM_registerMenuCommand('🗂 打开档案 / 开场白配置', function () {
        ensureUI(); toggleDrawer(true); switchTab('profile');
      });
      GM_registerMenuCommand('⚡ 一键填入当前页', function () {
        ensureUI(); fillPage();
      });
      GM_registerMenuCommand('💬 插入 Boss 开场白', function () { insertGreeting(); });
      GM_registerMenuCommand('📤 导出 JSON 备份', function () { exportJSON(); });
      GM_registerMenuCommand('📥 导入 JSON 备份', function () { pickFile(); });
      GM_registerMenuCommand('🔒 隐私与安全说明', function () {
        ensureUI(); toggleDrawer(true); switchTab('about');
      });
    } catch (e) { /* 个别环境不支持菜单，忽略 */ }
  }

  /* ============================================================
   * 9. 启动
   * ========================================================== */

  function init() {
    buildUI();
    registerMenus();
    try {
      console.info(
        '%c赢面网申自动填表助手 v1.0.0%c 已加载 · 点击右下角「赢面填表」胶囊开始 · 绝不自动提交 / 绝不绕过验证码 / 绝不上传数据',
        'color:#c95f33;font-weight:700', 'color:inherit'
      );
    } catch (e) { /* ignore */ }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

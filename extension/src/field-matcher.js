/**
 * 应聘信息字段匹配器（零依赖原生 JS）
 * - 浏览器环境：挂载到 window.YMFieldMatcher
 * - Node 环境（测试）：module.exports
 * 红线：只负责“识别字段 + 填值”，绝不自动提交表单、绝不处理验证码。
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.YMFieldMatcher = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  /* 15 个常见网申字段 */
  var FIELD_KEYS = [
    'name', 'phone', 'email', 'city', 'school', 'degree', 'major',
    'graduation', 'expected_role', 'experience', 'github', 'portfolio',
    'self_intro', 'why_company', 'strengths'
  ];

  var FIELD_LABELS = {
    name: '姓名',
    phone: '手机号',
    email: '邮箱',
    city: '所在城市',
    school: '毕业院校',
    degree: '学历',
    major: '专业',
    graduation: '毕业时间',
    expected_role: '期望职位',
    experience: '工作经验',
    github: 'GitHub',
    portfolio: '作品集/个人主页',
    self_intro: '自我介绍',
    why_company: '求职理由',
    strengths: '个人优势'
  };

  var DEFAULT_PROFILE = {
    name: '', phone: '', email: '', city: '', school: '', degree: '',
    major: '', graduation: '', expected_role: '', experience: '',
    github: '', portfolio: '', self_intro: '', why_company: '', strengths: ''
  };

  /* 这些类型的输入框一律跳过（规格要求 hidden/password/file 严格跳过，其余为防御性排除） */
  var BLOCKED_TYPES = ['hidden', 'password', 'file', 'checkbox', 'radio', 'submit', 'button', 'reset', 'image'];

  /* 每个字段的匹配规则：正则 + 基础权重。
     注意互斥设计：如“毕业院校”只命中 school，“毕业时间/毕业年份”才命中 graduation，
     “邮箱”与“手机号/电话”关键词互不包含，避免 phone/email 误配。 */
  var FIELD_RULES = {
    name: [
      { re: /姓\s*名|名字|真实姓名/, weight: 3 },
      { re: /full\s*name|\bname\b/i, weight: 2 },
      { re: /联系人(?!.*(?:电话|手机|号码|邮箱))/, weight: 1 }
    ],
    phone: [
      { re: /手机|电话|联系方式/, weight: 3 },
      { re: /\b(?:phone|telephone|mobile)\b|\btel\b/i, weight: 2 }
    ],
    email: [
      { re: /邮箱|电邮|电子邮件|邮件地址/, weight: 3 },
      { re: /e-?mail/i, weight: 3 }
    ],
    city: [
      { re: /城市|现居|所在地|居住地|工作地点/, weight: 3 },
      { re: /\bcity\b|location/i, weight: 2 }
    ],
    school: [
      { re: /毕业院校|就读|学校|院校|大学/, weight: 3 },
      { re: /\b(?:school|university|college)\b/i, weight: 2 }
    ],
    degree: [
      { re: /学历|学位|教育程度|文化程度/, weight: 3 },
      { re: /\bdegree\b|education\s*level/i, weight: 2 }
    ],
    major: [
      { re: /专业/, weight: 3 },
      { re: /\bmajor\b/i, weight: 2 }
    ],
    graduation: [
      { re: /毕业时间|毕业年份|毕业年月|预计毕业/, weight: 3 },
      { re: /graduation|graduate(?:d)?\s*(?:date|year)|grad\s*year/i, weight: 2 }
    ],
    expected_role: [
      { re: /期望职位|期望岗位|应聘职位|应聘岗位|求职意向|意向职位|意向岗位|应聘方向/, weight: 3 },
      { re: /职位|岗位|position|\brole\b|job\s*title/i, weight: 1.5 }
    ],
    experience: [
      { re: /工作经验|工作年限|从业经验|工作经历|项目经验|相关经验/, weight: 3 },
      { re: /experience|years?\s*of/i, weight: 2 }
    ],
    github: [
      { re: /github|git\s*hub/i, weight: 3 },
      { re: /代码仓库|开源仓库/, weight: 2 }
    ],
    portfolio: [
      { re: /作品集|作品链接|个人主页|个人网站|博客/, weight: 3 },
      { re: /portfolio|website|personal\s*(?:site|homepage)|\bblog\b/i, weight: 2 }
    ],
    self_intro: [
      { re: /自我介绍|个人简介|个人介绍|个人概况|简介/, weight: 3 },
      { re: /self[-\s]?intro|about\s*(?:me|yourself)|introduction/i, weight: 2 }
    ],
    why_company: [
      { re: /为什么|求职理由|申请理由|申请动机|求职动机|选择我们/, weight: 2.5 },
      { re: /why\s*(?:you|our|us)|motivation|cover\s*letter/i, weight: 2 }
    ],
    strengths: [
      { re: /优势|强项|特长|擅长/, weight: 3 },
      { re: /strength|superpower/i, weight: 2 }
    ]
  };

  /**
   * 对单个字段元信息打分。
   * meta: { tag, type, name, id, placeholder, ariaLabel, title, labelText }
   * 返回 0 表示不匹配；blocked 类型（hidden/password/file 等）恒为 0。
   */
  function scoreField(meta, key) {
    if (!meta || !key || !FIELD_RULES[key]) return 0;
    var type = String(meta.type || '').toLowerCase();
    if (BLOCKED_TYPES.indexOf(type) !== -1) return 0;

    var sources = [
      { text: meta.name, weight: 3 },
      { text: meta.labelText, weight: 3 },
      { text: meta.ariaLabel, weight: 2.5 },
      { text: meta.placeholder, weight: 2.5 },
      { text: meta.id, weight: 2 },
      { text: meta.title, weight: 1.5 }
    ];

    var score = 0;
    var rules = FIELD_RULES[key];
    for (var i = 0; i < rules.length; i++) {
      var rule = rules[i];
      for (var j = 0; j < sources.length; j++) {
        var s = sources[j];
        if (s.text && rule.re.test(String(s.text))) {
          score += rule.weight * s.weight;
          break; /* 每条规则对同一字段只计一次 */
        }
      }
    }

    /* 浏览器原生类型是强信号 */
    if (type === 'email' && key === 'email') score += 6;
    if ((type === 'tel' || type === 'phone') && key === 'phone') score += 6;
    return score;
  }

  /** 判断元素是否可填充（标签类型/隐藏/密码/文件/禁用/只读一律排除） */
  function isFillable(el) {
    if (!el) return false;
    var tag = String(el.tagName || '').toUpperCase();
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return false;
    var type = String(el.type || '').toLowerCase();
    if (BLOCKED_TYPES.indexOf(type) !== -1) return false;
    if (el.disabled === true) return false;
    if (el.readOnly === true) return false;
    return true;
  }

  /** 从 DOM 元素提取匹配用的元信息（对非浏览器环境做防御） */
  function buildMeta(el) {
    if (!el) return null;
    var attr = function (n) {
      try {
        return (typeof el.getAttribute === 'function' && el.getAttribute(n)) || '';
      } catch (e) { return ''; }
    };
    var labelText = '';
    try {
      if (el.labels && el.labels.length && el.labels[0]) {
        labelText = el.labels[0].textContent || '';
      }
      if (!labelText && typeof el.closest === 'function') {
        var lab = el.closest('label');
        if (lab) labelText = lab.textContent || '';
      }
    } catch (e) { /* 忽略 */ }
    return {
      tag: String(el.tagName || '').toLowerCase(),
      type: String(el.type || '').toLowerCase(),
      name: el.name || attr('name'),
      id: el.id || attr('id'),
      placeholder: el.placeholder || attr('placeholder'),
      ariaLabel: attr('aria-label'),
      title: el.title || attr('title'),
      labelText: labelText
    };
  }

  /**
   * 批量匹配：输入字段元素数组，返回 [{ el, key, score }]。
   * 每个字段最多分配一个键；每个键只保留得分最高的字段。
   */
  function matchFields(fields) {
    var list = Array.prototype.slice.call(fields || []);
    var bestByKey = {};
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (!isFillable(el)) continue;
      var meta = buildMeta(el);
      if (!meta) continue;
      var best = null;
      for (var k = 0; k < FIELD_KEYS.length; k++) {
        var key = FIELD_KEYS[k];
        var score = scoreField(meta, key);
        if (score > 0 && (!best || score > best.score)) {
          best = { el: el, key: key, score: score };
        }
      }
      if (best && (!bestByKey[best.key] || best.score > bestByKey[best.key].score)) {
        bestByKey[best.key] = best;
      }
    }
    var result = [];
    for (var outKey in bestByKey) {
      if (Object.prototype.hasOwnProperty.call(bestByKey, outKey)) result.push(bestByKey[outKey]);
    }
    return result;
  }

  function fireEvents(el) {
    var events = [];
    try {
      if (typeof Event === 'function') {
        events.push(new Event('input', { bubbles: true }));
        events.push(new Event('change', { bubbles: true }));
      }
    } catch (e) { events = []; }
    for (var i = 0; i < events.length; i++) {
      try { el.dispatchEvent(events[i]); } catch (e) { /* 忽略 */ }
    }
  }

  /**
   * 以“原生方式”写入值，兼容 React/Vue 受控组件：
   * - input/textarea：优先调用 HTMLInputElement/HTMLTextAreaElement 原型上的原生 value setter，
   *   再派发冒泡的 input/change 事件；
   * - select：按选项文本/值匹配后赋值并派发 change；
   * - hidden/password/file/disabled/readonly 等一律返回 false 不写入。
   */
  function setNativeValue(el, value) {
    if (!el || !isFillable(el)) return false;
    if (value === undefined || value === null) return false;
    var str = String(value);
    if (str === '') return false;
    var tag = String(el.tagName || '').toUpperCase();

    if (tag === 'SELECT') {
      var target = str.trim().toLowerCase();
      var options = el.options ? Array.prototype.slice.call(el.options) : [];
      var hit = null;
      var i, t, v;
      for (i = 0; i < options.length; i++) {
        t = String(options[i].textContent || '').trim().toLowerCase();
        v = String(options[i].value || '').trim().toLowerCase();
        if (t === target || v === target) { hit = options[i]; break; }
      }
      if (!hit) {
        for (i = 0; i < options.length; i++) {
          t = String(options[i].textContent || '').trim().toLowerCase();
          v = String(options[i].value || '').trim().toLowerCase();
          if ((t && t.indexOf(target) !== -1) || (target && target.indexOf(t) !== -1) ||
              (v && v.indexOf(target) !== -1)) { hit = options[i]; break; }
        }
      }
      if (!hit) return false;
      el.value = hit.value;
      fireEvents(el);
      return true;
    }

    /* input / textarea：优先走原生 value setter，绕过框架对 value 的劫持 */
    var proto = null;
    if (tag === 'TEXTAREA' && typeof HTMLTextAreaElement !== 'undefined') {
      proto = HTMLTextAreaElement.prototype;
    } else if (typeof HTMLInputElement !== 'undefined') {
      proto = HTMLInputElement.prototype;
    }
    var setter = null;
    if (proto) {
      var desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && typeof desc.set === 'function') setter = desc.set;
    }
    if (setter) setter.call(el, str);
    else el.value = str;
    fireEvents(el);
    return true;
  }

  return {
    FIELD_KEYS: FIELD_KEYS,
    FIELD_LABELS: FIELD_LABELS,
    DEFAULT_PROFILE: DEFAULT_PROFILE,
    scoreField: scoreField,
    matchFields: matchFields,
    setNativeValue: setNativeValue,
    isFillable: isFillable,
    buildMeta: buildMeta
  };
});

'use strict';
/* 零依赖自测：node tests/test_matcher.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const M = require(path.join(EXT_DIR, 'src', 'field-matcher.js'));

let count = 0;
function ok(name) {
  count++;
  console.log('  ok ' + count + ' - ' + name);
}

function meta(over) {
  return Object.assign({
    tag: 'input', type: 'text', name: '', id: '',
    placeholder: '', ariaLabel: '', title: '', labelText: ''
  }, over || {});
}

function fakeEl(props) {
  const el = Object.assign({
    tagName: 'INPUT',
    type: 'text',
    value: '',
    disabled: false,
    readOnly: false,
    labels: null,
    getAttribute(name) {
      if (name === 'aria-label') return this._aria || null;
      if (name === 'placeholder') return this.placeholder || null;
      if (name === 'name') return this.name || null;
      if (name === 'id') return this.id || null;
      if (name === 'title') return this.title || null;
      return null;
    }
  }, props);
  if (el.labelText && (!el.labels || !el.labels.length)) {
    el.labels = [{ textContent: el.labelText }];
  }
  if (typeof el.dispatchEvent !== 'function') el.dispatchEvent = () => true;
  return el;
}

/* 1. 导出与结构：FIELD_KEYS / FIELD_LABELS / DEFAULT_PROFILE / 全部 8 个导出 */
const REQUIRED = ['name', 'phone', 'email', 'city', 'school', 'degree', 'major',
  'graduation', 'expected_role', 'experience', 'github', 'portfolio',
  'self_intro', 'why_company', 'strengths'];
assert.deepStrictEqual(M.FIELD_KEYS, REQUIRED, 'FIELD_KEYS 应恰为 15 个约定字段');
REQUIRED.forEach(k => {
  assert.ok(typeof M.FIELD_LABELS[k] === 'string' && M.FIELD_LABELS[k].length > 0, 'FIELD_LABELS 缺少 ' + k);
  assert.ok(Object.prototype.hasOwnProperty.call(M.DEFAULT_PROFILE, k), 'DEFAULT_PROFILE 缺少 ' + k);
});
['scoreField', 'matchFields', 'setNativeValue', 'isFillable', 'buildMeta']
  .forEach(fn => assert.strictEqual(typeof M[fn], 'function', '缺少函数 ' + fn));
ok('导出 FIELD_KEYS / FIELD_LABELS / DEFAULT_PROFILE / scoreField / matchFields / setNativeValue / isFillable / buildMeta');

/* 2. 15 个字段的中文 label / placeholder / aria-label / name 识别，且最优键正确 */
const CASES = [
  /* name */
  [meta({ labelText: '姓名' }), 'name'],
  [meta({ placeholder: '请输入姓名' }), 'name'],
  [meta({ ariaLabel: 'Full Name' }), 'name'],
  [meta({ name: 'applicant-name' }), 'name'],
  /* phone */
  [meta({ labelText: '手机号' }), 'phone'],
  [meta({ placeholder: '请输入手机号' }), 'phone'],
  [meta({ ariaLabel: 'Phone number' }), 'phone'],
  [meta({ name: 'telephone' }), 'phone'],
  /* email */
  [meta({ labelText: '邮箱' }), 'email'],
  [meta({ placeholder: '请输入邮箱' }), 'email'],
  [meta({ ariaLabel: 'Email' }), 'email'],
  [meta({ name: 'email_address' }), 'email'],
  /* city */
  [meta({ labelText: '所在城市' }), 'city'],
  [meta({ placeholder: '期望城市' }), 'city'],
  [meta({ ariaLabel: 'City' }), 'city'],
  [meta({ name: 'city' }), 'city'],
  /* school */
  [meta({ labelText: '毕业院校' }), 'school'],
  [meta({ placeholder: '毕业院校名称' }), 'school'],
  [meta({ ariaLabel: 'School' }), 'school'],
  [meta({ name: 'school' }), 'school'],
  /* degree */
  [meta({ labelText: '学历' }), 'degree'],
  [meta({ placeholder: '请选择学历' }), 'degree'],
  [meta({ ariaLabel: 'Degree' }), 'degree'],
  [meta({ name: 'degree' }), 'degree'],
  /* major */
  [meta({ labelText: '专业' }), 'major'],
  [meta({ placeholder: '所学专业' }), 'major'],
  [meta({ ariaLabel: 'Major' }), 'major'],
  [meta({ name: 'major' }), 'major'],
  /* graduation */
  [meta({ labelText: '毕业时间' }), 'graduation'],
  [meta({ placeholder: '毕业年份' }), 'graduation'],
  [meta({ ariaLabel: 'Graduation Date' }), 'graduation'],
  [meta({ name: 'graduation_date' }), 'graduation'],
  /* expected_role */
  [meta({ labelText: '期望职位' }), 'expected_role'],
  [meta({ placeholder: '请输入期望职位' }), 'expected_role'],
  [meta({ ariaLabel: 'Desired position' }), 'expected_role'],
  [meta({ name: 'job title' }), 'expected_role'],
  /* experience */
  [meta({ labelText: '工作经验' }), 'experience'],
  [meta({ placeholder: '工作年限' }), 'experience'],
  [meta({ ariaLabel: 'Years of experience' }), 'experience'],
  [meta({ name: 'experience' }), 'experience'],
  /* github */
  [meta({ labelText: 'GitHub 地址' }), 'github'],
  [meta({ placeholder: 'GitHub 链接' }), 'github'],
  [meta({ ariaLabel: 'GitHub' }), 'github'],
  [meta({ name: 'github_url' }), 'github'],
  /* portfolio */
  [meta({ labelText: '个人主页' }), 'portfolio'],
  [meta({ placeholder: '作品链接' }), 'portfolio'],
  [meta({ ariaLabel: 'Portfolio' }), 'portfolio'],
  [meta({ name: 'portfolio' }), 'portfolio'],
  /* self_intro */
  [meta({ labelText: '自我介绍' }), 'self_intro'],
  [meta({ placeholder: '请输入自我介绍' }), 'self_intro'],
  [meta({ ariaLabel: 'Self introduction' }), 'self_intro'],
  [meta({ name: 'self-intro' }), 'self_intro'],
  /* why_company */
  [meta({ labelText: '求职理由' }), 'why_company'],
  [meta({ placeholder: '申请理由' }), 'why_company'],
  [meta({ ariaLabel: 'Motivation' }), 'why_company'],
  [meta({ name: 'motivation' }), 'why_company'],
  /* strengths */
  [meta({ labelText: '个人优势' }), 'strengths'],
  [meta({ placeholder: '你的强项' }), 'strengths'],
  [meta({ ariaLabel: 'Strengths' }), 'strengths'],
  [meta({ name: 'strengths' }), 'strengths']
];
for (const [m, expectKey] of CASES) {
  let best = null;
  for (const k of M.FIELD_KEYS) {
    const s = M.scoreField(m, k);
    if (s > 0 && (!best || s > best.s)) best = { k, s };
  }
  assert.ok(best, '无匹配: ' + JSON.stringify(m));
  assert.strictEqual(best.k, expectKey,
    '期望 ' + expectKey + ' 实际 ' + best.k + ' meta=' + JSON.stringify(m));
  assert.ok(M.scoreField(m, expectKey) > 0);
}
/* 边界：空 meta / 未知键 */
assert.strictEqual(M.scoreField(null, 'name'), 0);
assert.strictEqual(M.scoreField(meta({}), 'not_a_key'), 0);
ok('15 个字段的中文 label / placeholder / aria-label / name 识别且最优键正确');

/* 3. phone / tel 与 email 互不误配 */
const emailMeta = meta({ placeholder: '请输入邮箱' });
assert.strictEqual(M.scoreField(emailMeta, 'phone'), 0, '邮箱字段不得匹配 phone');
assert.ok(M.scoreField(emailMeta, 'email') > 0);
const phoneMeta = meta({ placeholder: '请输入手机号' });
assert.strictEqual(M.scoreField(phoneMeta, 'email'), 0, '手机号字段不得匹配 email');
assert.ok(M.scoreField(phoneMeta, 'phone') > 0);
const telMeta = meta({ type: 'tel' });
assert.ok(M.scoreField(telMeta, 'phone') > 0, 'type=tel 应命中 phone');
assert.strictEqual(M.scoreField(telMeta, 'email'), 0, 'type=tel 不得命中 email');
assert.ok(M.scoreField(meta({ type: 'email' }), 'email') > 0);
assert.strictEqual(M.scoreField(meta({ type: 'email' }), 'phone'), 0);
/* 毕业院校不得误配毕业时间 */
assert.strictEqual(M.scoreField(meta({ labelText: '毕业院校' }), 'graduation'), 0);
assert.strictEqual(M.scoreField(meta({ labelText: '毕业时间' }), 'school'), 0);
ok('phone / tel 与 email 互不误配（school / graduation 亦不误配）');

/* 4. isFillable / scoreField 严格跳过 hidden / password / file / disabled / readonly */
['hidden', 'password', 'file'].forEach(t => {
  assert.strictEqual(M.scoreField(meta({ type: t, labelText: '姓名' }), 'name'), 0, 'type=' + t + ' 不得打分');
});
assert.ok(M.scoreField(meta({ type: 'text', labelText: '姓名' }), 'name') > 0);
assert.strictEqual(M.isFillable(fakeEl({ type: 'hidden' })), false);
assert.strictEqual(M.isFillable(fakeEl({ type: 'password' })), false);
assert.strictEqual(M.isFillable(fakeEl({ type: 'file' })), false);
assert.strictEqual(M.isFillable(fakeEl({ disabled: true })), false);
assert.strictEqual(M.isFillable(fakeEl({ readOnly: true })), false);
assert.strictEqual(M.isFillable(fakeEl({})), true);
assert.strictEqual(M.isFillable(fakeEl({ tagName: 'TEXTAREA', type: undefined })), true);
assert.strictEqual(M.isFillable(fakeEl({ tagName: 'SELECT', type: 'select-one' })), true);
assert.strictEqual(M.isFillable(fakeEl({ tagName: 'DIV' })), false);
assert.strictEqual(M.isFillable(null), false);
ok('isFillable / scoreField 严格跳过 hidden/password/file/disabled/readonly');

/* 5. buildMeta 提取元信息 */
const bmEl = fakeEl({ placeholder: '请输入姓名', id: 'f-name', title: '姓名栏' });
bmEl._aria = 'Full Name';
const bm = M.buildMeta(bmEl);
assert.strictEqual(bm.tag, 'input');
assert.strictEqual(bm.placeholder, '请输入姓名');
assert.strictEqual(bm.id, 'f-name');
assert.strictEqual(bm.ariaLabel, 'Full Name');
assert.strictEqual(bm.title, '姓名栏');
assert.strictEqual(M.buildMeta(null), null);
ok('buildMeta 正确提取 tag/type/name/id/placeholder/aria-label/title');

/* 6. matchFields 批量匹配并跳过不可填字段 */
const fields = [
  fakeEl({ placeholder: '请输入姓名' }),
  fakeEl({ placeholder: '请输入手机号' }),
  fakeEl({ placeholder: '请输入邮箱' }),
  fakeEl({ tagName: 'TEXTAREA', type: undefined, labelText: '自我介绍' }),
  fakeEl({ type: 'password', placeholder: '请输入姓名' }),
  fakeEl({ disabled: true, placeholder: '邮箱' }),
  fakeEl({ readOnly: true, placeholder: '手机号' }),
  fakeEl({ type: 'file', placeholder: '作品集' }),
  fakeEl({ type: 'hidden', name: 'phone' })
];
const result = M.matchFields(fields);
const byKey = {};
result.forEach(r => { byKey[r.key] = r.el; });
assert.strictEqual(result.length, 4, '只应匹配 4 个可填字段');
assert.strictEqual(byKey.name.placeholder, '请输入姓名');
assert.strictEqual(byKey.phone.placeholder, '请输入手机号');
assert.strictEqual(byKey.email.placeholder, '请输入邮箱');
assert.strictEqual(byKey.self_intro.tagName, 'TEXTAREA');
assert.ok(result.every(r => r.score > 0));
assert.ok(!result.some(r => r.el.disabled || r.el.readOnly ||
  ['password', 'file', 'hidden'].includes(String(r.el.type).toLowerCase())),
  '不得返回被排除字段');
assert.deepStrictEqual(M.matchFields([]), [], '空输入返回空数组');
ok('matchFields 批量匹配、每键取最优、严格跳过不可填字段');

/* 7. setNativeValue：input / textarea / select / 拒绝规则 */
assert.strictEqual(M.setNativeValue(fakeEl({ type: 'password' }), 'x'), false);
assert.strictEqual(M.setNativeValue(fakeEl({ type: 'hidden' }), 'x'), false);
assert.strictEqual(M.setNativeValue(fakeEl({ type: 'file' }), 'x'), false);
assert.strictEqual(M.setNativeValue(fakeEl({ disabled: true }), 'x'), false);
assert.strictEqual(M.setNativeValue(fakeEl({ readOnly: true }), 'x'), false);
assert.strictEqual(M.setNativeValue(fakeEl({}), ''), false, '空值不写入');
assert.strictEqual(M.setNativeValue(fakeEl({}), null), false);
assert.strictEqual(M.setNativeValue(fakeEl({}), undefined), false);

const events = [];
const input = fakeEl({ placeholder: '姓名' });
input.dispatchEvent = (e) => { events.push(e && e.type); return true; };
assert.strictEqual(M.setNativeValue(input, '张三'), true);
assert.strictEqual(input.value, '张三');
if (typeof Event === 'function') {
  assert.ok(events.includes('input') && events.includes('change'), 'input 应派发 input/change 事件');
}

const textarea = fakeEl({ tagName: 'TEXTAREA', type: undefined, labelText: '自我介绍' });
assert.strictEqual(M.setNativeValue(textarea, '我是一名工程师'), true);
assert.strictEqual(textarea.value, '我是一名工程师');

const select = fakeEl({
  tagName: 'SELECT',
  type: 'select-one',
  options: [
    { textContent: '本科', value: 'bachelor' },
    { textContent: '硕士', value: 'master' },
    { textContent: '博士', value: 'phd' }
  ]
});
assert.strictEqual(M.setNativeValue(select, '硕士'), true, 'select 按选项文本命中');
assert.strictEqual(select.value, 'master');
assert.strictEqual(M.setNativeValue(select, 'bachelor'), true, 'select 按选项值命中');
assert.strictEqual(M.setNativeValue(select, '不存在的学历'), false, '无命中选项返回 false');
ok('setNativeValue 覆盖 input / textarea / select 及拒绝规则');

/* 8. manifest.json 合法、品牌名对齐、引用文件/图标全部存在 */
const manifestPath = path.join(EXT_DIR, 'manifest.json');
assert.ok(fs.existsSync(manifestPath), 'manifest.json 不存在');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert.strictEqual(manifest.manifest_version, 3, '必须为 Manifest V3');
assert.strictEqual(manifest.name, '赢面网申自动填表助手（开源轻量版）', 'manifest.name 品牌名不对齐');
assert.strictEqual(manifest.action.default_title, '赢面网申填表助手', 'default_title 品牌名不对齐');
assert.ok(Array.isArray(manifest.permissions), 'permissions 应为数组');
['storage', 'activeTab', 'scripting'].forEach(p =>
  assert.ok(manifest.permissions.includes(p), '缺少权限 ' + p));

const refs = [];
(function walk(node) {
  if (typeof node === 'string') { refs.push(node); return; }
  if (Array.isArray(node)) { node.forEach(walk); return; }
  if (node && typeof node === 'object') Object.values(node).forEach(walk);
})(manifest);
const fileRefs = refs.filter(s => /\.(html|js|png|css)$/i.test(s));
fileRefs.forEach(rel => {
  assert.ok(fs.existsSync(path.join(EXT_DIR, rel)), '引用文件缺失: ' + rel);
});
['src/popup.html', 'src/field-matcher.js', 'src/content.js',
  'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png'
].forEach(rel => {
  assert.ok(fileRefs.some(r => r.replace(/\\/g, '/') === rel), 'manifest 未引用 ' + rel);
});
ok('manifest.json 合法（MV3、最小权限、品牌名对齐）且引用文件/图标全部存在');

/* 9. userscript 头部元数据完整；不依赖外部 CDN 脚本 */
const usPath = path.join(ROOT, 'userscript', 'yingmian-job-autofill.user.js');
assert.ok(fs.existsSync(usPath), 'userscript 不存在');
const usText = fs.readFileSync(usPath, 'utf8');
const headerMatch = usText.match(/\/\/ ==UserScript==([\s\S]*?)\/\/ ==\/UserScript==/);
assert.ok(headerMatch, 'userscript 缺少 ==UserScript== 头部');
const header = headerMatch[1];
const headerFields = ['@name', '@namespace', '@version', '@description',
  '@author', '@match', '@license', '@grant'];
headerFields.forEach(f =>
  assert.ok(new RegExp('^\\s*\\/\\/' + f.replace('@', '@') + '\\s+', 'm').test(header) ||
    header.indexOf(f) !== -1, 'userscript 头部缺少 ' + f));
assert.ok((header.match(/@grant\s+GM_(get|set)Value/g) || []).length >= 2,
  'userscript 应声明 GM_getValue / GM_setValue');
/* 外部依赖红线：不得从任何外部 CDN 拉脚本（仅允许本地同源运行） */
assert.ok(!/@require\s+https?:\/\//.test(usText), 'userscript 不得 @require 外部 CDN 脚本');
assert.ok(!/<script[^>]+src=["']https?:\/\//i.test(usText), 'userscript 不得加载外部脚本');
ok('userscript 头部元数据完整且不依赖外部 CDN 脚本');

console.log('\n全部通过：' + count + ' 组测试');

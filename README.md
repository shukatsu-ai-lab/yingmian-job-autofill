# 赢面网申自动填表助手（开源轻量版）

> 投简历最痛的不是写简历，而是**在每一个网申页面重复敲同样的信息**。
> 这个开源小工具帮你把姓名、手机、邮箱、学校、专业、期望岗位等 **15+ 个字段一次配好、处处一键填入**，兼容 React / Vue 写的现代网申系统，数据 100% 存在你自己浏览器里，零上传、零后端、零依赖、零密钥。

![MIT License](https://img.shields.io/badge/License-MIT-green.svg)
![Zero Dependency](https://img.shields.io/badge/Dependencies-Zero-brightgreen.svg)
![Chrome/Edge MV3](https://img.shields.io/badge/Chrome%2FEdge-MV3%20Extension-blue.svg)
![Userscript](https://img.shields.io/badge/Tampermonkey%2FViolentmonkey-Userscript-orange.svg)
![Local-First](https://img.shields.io/badge/Storage-100%25%20Local%2C%20Zero%20Upload-success.svg)

- 🌐 官网 / 完整版介绍：[https://yingmian.zmtgo.cn/](https://yingmian.zmtgo.cn/)
- 📦 仓库内已含：Chrome/Edge 扩展（`extension/`）、油猴脚本（`userscript/`）、离线演示页（`demo/`）

---

## ✨ 核心亮点

| 亮点 | 说明 |
| --- | --- |
| 🧩 **15+ 字段智能匹配** | 姓名、手机、邮箱、城市、学校、学历下拉、专业、毕业年份、期望岗位、期望薪资、到岗时间、GitHub、作品集、自我介绍、核心优势、工作/实习经历、备注等，按标签 / 占位符 / name / id / 表格布局多路识别 |
| ⚛️ **React / Vue 兼容** | 用原生 setter + 派发 `input` / `change` 事件写入，受控组件也能正确同步，不会「填了却显示空」 |
| 💬 **Boss 开场白快捷插入** | 沟通页一键把打招呼话术插入聊天框（只插入、不发送） |
| 🔒 **100% 本地存储，零上传** | 档案只保存在浏览器本地（GM 存储，localStorage 兜底），无后端、无账号、无密钥，代码逐行可审查 |
| 📦 **JSON 备份一键导入导出** | 档案随时导出为 JSON 文件，换电脑、换浏览器秒恢复 |
| 🛡️ **安全三不原则** | 绝不自动提交、绝不绕过验证码、绝不碰密码/验证码/身份证等敏感字段 |

---

## 🚀 快速安装

### 方式一：Chrome / Edge 浏览器扩展（3 步）

1. 浏览器地址栏打开 `chrome://extensions`（Edge 为 `edge://extensions`），右上角打开右上角的 **开发者模式** 开关；
2. 点击 **「加载已解压的扩展程序」**，选择本仓库的 **`extension/`** 文件夹；
3. 打开任意招聘网页，点击工具栏里的扩展图标，配置档案后点 **一键填入** 即可。

### 方式二：油猴脚本（2 步）

1. 安装 [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/) 浏览器扩展；
2. 新建脚本，把 **`userscript/yingmian-job-autofill.user.js`** 的完整内容粘贴进去并保存（或直接把该文件拖进浏览器触发安装）。

> 装好后任意页面右下角会出现「赢面填表」悬浮胶囊：点开可配置档案、开场白、导入导出；胶囊支持拖动位置、折叠成小圆点。

---

## 🧪 离线测试（零风险，不碰真实网站）

- **直接打开演示页**：双击 `demo/mock-ats.html`，这是一个零依赖、可离线的模拟校招/社招网申表单（含下拉框、隐藏字段、密码字段），装上脚本或扩展后点「一键填入」即可验证效果；
- **跑字段匹配单元测试**：

```bash
node tests/test_matcher.js
```

无需安装任何依赖，Node 直接运行即可。

---

## 🎁 在线免费配套工具

求职不只有填表，这些免费小工具配合使用效率更高：

- 🛠️ **工具合集**：[https://yingmian.zmtgo.cn/tools/](https://yingmian.zmtgo.cn/tools/)
  - 📋 [JD 匹配度检查器](https://yingmian.zmtgo.cn/tools/jd-match-checker.html)：投前算一算你和岗位有多配
  - ⭐ [简历亮点生成器](https://yingmian.zmtgo.cn/tools/star-generator.html)：把经历写成 STAR 亮点句
  - 💬 [Boss 打招呼生成器](https://yingmian.zmtgo.cn/tools/boss-greeting.html)：开场白不再干巴巴（配合本工具的「插入开场白」使用）
- ❓ **面试题库**：[https://yingmian.zmtgo.cn/questions/](https://yingmian.zmtgo.cn/questions/)
- 📖 **求职博客**：[https://yingmian.zmtgo.cn/blog/](https://yingmian.zmtgo.cn/blog/)

---

## ⚖️ 开源轻量版 vs 赢面 AI 助手完整版

开源轻量版解决「**填表重复劳动**」；完整版是一个桌面端的求职全流程助手。两者按需选择：

| 能力 | 开源轻量版（本仓库） | 赢面 AI 助手（完整版） |
| --- | --- | --- |
| 定位 | 浏览器内一键填表小工具 | Windows 桌面求职全流程助手 |
| 安装体积 | 脚本/扩展，零依赖 | Windows 10/11 约 6.1 MB（v0.7.0） |
| 浏览器环境 | 需自备 Chrome/Edge 或油猴 | 内置 WebView2，免配置浏览器 |
| 网申自动填表 | ✅ 15+ 字段、React/Vue 兼容 | ✅ 且更深度的页面适配 |
| 自动搜岗与岗位打分 | — | ✅ |
| 批量代投队列 | — | ✅ |
| 按 JD 定制简历导出 PDF | — | ✅ |
| 多轮模拟面试（六维评分） | — | ✅ |
| 笔试与实时面试辅助 | — | ✅ |
| 价格 | 免费、开源（MIT） | 注册即送 30 分钟通用时长 + 1 次模拟面试 + 10 家免费试投；时长包 ¥28 / ¥88 / ¥198，分别赠 30 / 100 / 300 家代投 |

> 完整版介绍与下载入口：[https://yingmian.zmtgo.cn/](https://yingmian.zmtgo.cn/)

---

## 🔐 隐私与合规声明

- **用途限定**：本工具仅限企业招聘求职场景，用于填写**本人真实信息**，不得用于任何欺诈、代填他人信息或批量灌水场景；
- **绝不自动提交**：工具只在用户点击后填入字段，提交动作永远由用户亲手完成；
- **绝不绕过验证码**：不识别、不填写、不绕过任何验证码与人机验证；
- **敏感字段一律跳过**：密码、短信验证码、身份证、银行卡等字段自动排除；
- **零上传**：所有数据仅保存在用户本地浏览器，无服务器、无统计、无密钥；
- **严禁用于国家统一组织正式考试**（公务员、事业单位及各类执业资格考试等报名），此类场景请一律走官方渠道人工填报。

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。

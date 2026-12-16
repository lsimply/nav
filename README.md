# 简屿 Navi

[English README](README.en.md)

在线体验：[nav.lyhub.de](https://nav.lyhub.de)

简屿（Navi）是一个面向开发者和互联网用户的个人导航页。它把常用网站、搜索入口、收藏、日历和每日短句放在一个轻量首页里，支持桌面端键盘操作，也适合手机访问。

![简屿首页](public/share.png)

[![GitHub stars](https://img.shields.io/github/stars/lsimply/nav?style=flat-square)](https://github.com/lsimply/nav/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/lsimply/nav?style=flat-square)](https://github.com/lsimply/nav/network/members)

如果这个项目对你有帮助，欢迎在 GitHub 点一个 Star、关注作者并分享给需要的人。项目会继续维护，并持续更新功能、修复问题和改进使用体验。

线上版本可以直接打开使用：**[nav.lyhub.de](https://nav.lyhub.de)**。如果你要部署自己的版本，请按照下文 Fork、配置 Supabase/Notion 并重新发布。

[![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)](https://astro.build/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

如果这个项目对你有帮助，欢迎在 GitHub 点个 Star、关注仓库，并把使用体验或改进建议提交到 Issues。项目会继续更新功能、修复已知问题。

## 从 GitHub 复制并运行

推荐先 Fork 本仓库，再克隆你自己的副本：

```bash
git clone https://github.com/你的用户名/nav.git
cd nav
npm ci
npm run dev
```

也可以直接克隆原仓库进行体验：

```bash
git clone https://github.com/lsimply/nav.git
```

如果你准备修改代码，请从自己的 Fork 创建分支：

```bash
git checkout -b feat/your-change
```

提交前运行检查命令，并通过 Pull Request 提交修改。请不要提交 `.env`、`node_modules/`、`dist/` 或 `video/` 目录中的本地素材。

## 项目特点

- 以网站目录为核心，支持搜索、分类、标签、精选和失效链接反馈。
- 游客可以直接使用，收藏保存在浏览器 IndexedDB 中，并支持 JSON 导入和导出。
- 接入 Supabase 后可以使用 GitHub 或邮箱验证码登录，收藏会跨设备同步。
- 接入 Notion 后，网站目录、网站投稿和反馈可以由后台维护。
- 首页包含月历、中国大陆节假日、每日短句和浅色/深色主题。
- 没有后端配置时仍能使用内置演示数据，不影响本地预览。

## 快速开始

项目需要 Node.js 24。首次运行：

```bash
npm ci
npm run dev
```

打开终端显示的本地地址即可访问。常用命令：

```bash
npm run dev       # 开发模式
npm run check     # Astro 类型检查
npm test          # 运行测试
npm run build     # 构建生产文件
npm run preview   # 预览生产构建
```

不配置环境变量时，项目使用内置演示网站；收藏只保存在当前浏览器中。按 `/` 可以聚焦搜索框，方向键可以选择结果，回车打开网站。

## 从 GitHub 复刻并部署

如果你想运行自己的版本，建议先 Fork 本仓库，再克隆你自己的仓库。这样你可以独立配置数据源、登录方式和部署地址，也能自由修改代码。

```bash
git clone https://github.com/你的用户名/nav.git
cd nav
npm ci
npm run dev
```

本项目的前端代码、数据库迁移和 Edge Functions 都在仓库中。你不需要复制作者的线上环境；按照下面的步骤创建自己的 Supabase 项目、Notion 数据源和部署环境即可。

如果只想体验界面，也可以直接克隆后运行 `npm run dev`，不配置 Notion 和 Supabase 仍然可以使用演示数据。

## 如何使用

点击网站卡片或搜索结果可以打开网站，点击星标可以收藏。进入“我的收藏”后，可以修改分类、调整顺序或设置自定义图标。桌面端支持拖动排序，手机端在编辑模式中调整首页前七项。

收藏数据可以在设置中导出为 JSON，也可以在另一台设备导入。游客清除浏览器站点数据或使用无痕窗口后，本地收藏可能消失。

## 连接 Notion 管理网站目录

Notion 用来保存公共网站目录、投稿和反馈。自动初始化方式如下：

1. 在 Notion 中创建内部集成，开启读取和插入内容权限。
2. 创建一个私有父页面，并将该页面连接到集成。
3. 复制环境变量模板：

   ```bash
   cp .env.example .env
   ```

4. 在 `.env` 中填写 `NOTION_TOKEN` 和 `NOTION_PARENT_PAGE`。
5. 初始化数据源和示例网站：

   ```bash
   npm run notion:setup
   ```

只想创建空表或修复视图时使用：

```bash
npm run notion:empty
```

检查数据源结构和有效网址：

```bash
npm run notion:check
```

`.env` 只保存在本地，不能提交到 GitHub。Notion 中网站的 `Status` 为“已发布”时，才会展示在公共目录中；用户投稿默认进入“待审核”。

## Supabase：登录与跨设备收藏

Supabase 负责用户登录、个人收藏、Realtime 同步和 Edge Functions。Notion 负责公共网站目录，两者分工如下：

```text
Supabase：登录、用户收藏、跨设备同步、接口限流
Notion：网站目录、投稿、反馈内容
```

在 Supabase SQL 编辑器中执行一次：

```text
supabase/migrations/20261215000000_navi.sql
```

前端环境变量：

```env
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_KEY=
```

`PUBLIC_SUPABASE_KEY` 可以是 publishable/anon key，绝不能填写 `service_role` key。然后在 Supabase Authentication 中启用 GitHub Provider，或配置邮箱验证码登录。

三个 Edge Functions 位于 `supabase/functions/`：

```bash
supabase functions deploy sites
supabase functions deploy submit
supabase functions deploy feedback
```

它们分别负责读取已发布网站、接收网站投稿和接收用户反馈。网站投稿会写入 Notion 网站目录，并以“待审核”状态保存；它不会发送到 Telegram。Telegram 只用于反馈通知，只有配置 `TELEGRAM_BOT_TOKEN` 和 `TELEGRAM_CHAT_ID` 时才会收到反馈消息和截图。

完整部署顺序如下：

1. 在 Supabase SQL Editor 执行 `supabase/migrations/20261215000000_navi.sql`。
2. 在 Supabase Secrets 中设置 `SITE_ORIGINS`、`NOTION_TOKEN`、`NOTION_DATA_SOURCE_ID`，以及可选的 Telegram、飞书或 Turnstile 配置。多个来源用英文逗号分隔，例如 `https://nav.lyhub.de,https://lsimply.github.io`；GitHub Pages 的 `/nav/` 路径不要写入来源值。
3. 在项目根目录运行上面的三个 `npx supabase functions deploy ...` 命令。
4. 在网站部署环境中设置 `PUBLIC_SUPABASE_URL` 和 `PUBLIC_SUPABASE_KEY`，然后重新构建前端。

修改 Edge Function 代码后需要重新部署对应函数；只修改 Supabase Secrets 时通常不需要重新部署。完整变量说明见 [PROJECT.md](PROJECT.md)。

## 发布方式

### GitHub Pages

仓库已经包含 GitHub Actions 工作流。配置仓库变量后，推送 `main` 即可构建发布：

- Secrets：`NOTION_TOKEN`、`NOTION_DATA_SOURCE_ID`
- Variables：`PUBLIC_SUPABASE_URL`、`PUBLIC_SUPABASE_KEY`、`PUBLIC_CONTACT_EMAIL`
- 可选：`PUBLIC_TURNSTILE_KEY`

### Docker / Nginx

如果使用自己的服务器，可以使用仓库中的 `Dockerfile`、`docker-compose.yml` 和 `nginx.conf` 构建静态站点，再由 Caddy 或其他网关提供 HTTPS。部署 Supabase Edge Functions 仍需单独完成。

## 参与改进

欢迎提出建议、报告问题和提交改进。提交前请先搜索已有 Issue，避免重复反馈。

- 功能建议：提交 GitHub Issue，说明使用场景、期望行为和可能的界面方案。
- Bug 反馈：请附上复现步骤、浏览器和系统、控制台错误，以及是否配置了 Supabase/Notion。
- 代码改进：从自己的 Fork 创建分支，完成修改后提交 Pull Request，并说明改动原因和验证方式。
- 内容与目录：网站收录、失效链接和简介修正可以通过站内反馈或 Issue 提出。

项目会优先处理影响登录、收藏同步、网站目录和投稿反馈的稳定性问题。后续计划包括继续完善移动端体验、后台维护流程、错误提示和部署文档。

## 许可证、原创与第三方资源

本仓库中的 Navi 代码、页面结构、交互设计、文案和原创视觉资源由作者创作。除仓库明确标注的第三方依赖、品牌图标、网站名称和外部内容外，未经作者许可，不应将本项目整体复制、重新发布或用于商业产品。

本项目按 [GNU GPL-3.0-only](LICENSE) 发布。你可以使用、学习、修改和分发本项目，但分发修改后的版本时，需要继续使用 GPL-3.0、提供相应源代码并保留版权和许可证信息。第三方依赖和品牌资源仍以各自的许可证及权利人的要求为准。

如果你发现代码、图片、文案或第三方资源存在版权、归属或授权问题，请通过 GitHub Issue 联系作者，我们会核实并及时处理。

## 项目结构

```text
src/                         页面、React 组件和样式
public/                      Logo、分享图和静态资源
scripts/                     Notion 初始化、导入和图片生成脚本
supabase/functions/          Edge Functions
supabase/migrations/         数据库表、RLS 和 RPC
tests/                       导航、节假日和 Notion 测试
PROJECT.md                   完整的配置、架构和部署说明
```

视频制作素材不属于网站运行所需内容，项目已将 `video/` 加入 `.gitignore`。本地生成的视频不应提交到仓库。

## 检查与测试

提交前建议运行：

```bash
npm run check
npm test
npm run build
```

如果修改了 Supabase Functions，还可以运行：

```bash
npx deno check supabase/functions/*/index.ts
```

## 参与贡献

欢迎提交问题、文档改进和代码贡献。

### 提交 Issue

提交前请先搜索已有 Issue，避免重复反馈。新建 Issue 时请尽量提供：

- 使用的系统、浏览器和 Node.js 版本；
- 能稳定复现问题的操作步骤；
- 期望结果和实际结果；
- 必要的错误信息或截图。请遮盖 Token、邮箱和其他个人信息。

### 提交 Pull Request

1. Fork 仓库并创建独立分支。
2. 保持一次 Pull Request 只解决一个主题。
3. 更新与改动相关的文档或测试。
4. 在提交前运行 `npm run check`、`npm test` 和 `npm run build`。
5. 在 Pull Request 中说明改动内容、测试方式和可能影响。

网站目录内容请确认来源可靠、链接有效，并尊重原网站的版权和服务条款。

## 后续计划

项目会持续完善以下方向：

- 改进移动端导航和收藏编辑体验；
- 增强目录审核、失效链接处理和反馈通知；
- 修复使用过程中发现的兼容性和交互问题；
- 根据社区 Issue 和 Pull Request 增加实用功能。

欢迎通过 GitHub Issues 提交建议，也欢迎在使用后给项目点 Star，帮助项目被更多人看到。

## 许可证与使用

这是一个原创项目。页面结构、交互设计、项目代码和自制视觉资源由本项目维护者创作；第三方品牌图标、网站名称和网站内容仍归各自权利人所有。

本项目按 [GNU GPL-3.0-only](LICENSE) 发布。你可以使用、学习、修改和分发本项目；分发修改后的版本时，需要继续使用 GPL-3.0、提供相应源代码，并保留版权和许可证信息。第三方依赖和品牌资源仍以各自的许可证及权利人的要求为准。

## 相关文档

- [完整项目文档](PROJECT.md)
- [Cloudflare 部署说明](CLOUDFLARE.md)
- [Supabase 数据库迁移](supabase/migrations/20261215000000_navi.sql)

## 资源说明

首页山景和分享图由 `scripts/art.mjs` 生成。品牌图标来自 `@lobehub/icons-static-svg` 和 `react-icons`，界面图标使用 Lucide。各品牌标志和名称归其权利人所有。


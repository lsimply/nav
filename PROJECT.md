# 简屿 Navi 项目说明

简屿 Navi 是一个以搜索、网站发现和个人收藏为核心的浏览器起始页。界面采用山景背景，支持桌面和手机、浅色和深色主题。公共网站目录由 Notion 管理，账号和私人收藏由 Supabase 提供；未配置云服务时，也可以使用演示目录和本机游客收藏。

本文描述当前代码中的功能与配置，不代表线上服务已部署或所有外部账号已配置完成。

## 1. 当前功能

| 模块     | 功能                                                 |
| -------- | ---------------------------------------------------- |
| 起始页   | 时分时钟、日期、折叠月历、每日短句、搜索、快速访问   |
| 搜索     | Google、Bing、百度、DuckDuckGo；支持直接输入网址     |
| 探索     | 按名称、网址、标签搜索；分类与标签筛选；收藏网站     |
| 个人收藏 | 添加、编辑、删除、分类、排序、图标自定义             |
| 账号     | GitHub 授权、邮箱验证码、退出登录                    |
| 数据同步 | 登录后跨设备同步；游客收藏可确认合并至账号           |
| 数据备份 | JSON 导入、导出                                      |
| 日历     | 阳历数字，下方显示农历日；节假日名称及休假、调休标记 |
| 内容维护 | Notion 网站目录、投稿审核、目录刷新                  |
| 反馈     | 文字与截图，可选择 Telegram、飞书或 Notion 接收      |

时钟不显示秒。日历农历日显示“初七、十五”等，不显示农历月份；节假日期间，下面的小字优先显示节日名称。支持点击外部关闭和按 Esc 收起，Esc 收起后焦点返回日期入口。节假日数据收录中国大陆 2026、2027 年安排，未收录年份显示提示，不推算放假和补班。

短句为自建文案，按打开页面时的本地日期选取，点击可切换，不依赖网络接口。游客收藏保存在当前浏览器的 IndexedDB，清除站点数据可能造成丢失。

## 2. 技术与数据流

- **Astro + React + TypeScript**：静态页面生成与前端交互。
- **CSS / Tailwind CSS**：布局、主题和响应式样式。
- **Notion**：公共网站内容、审核状态及可选反馈数据源。
- **Supabase Auth**：GitHub 与邮箱验证码登录。
- **Supabase Postgres / Realtime**：账号收藏、访问权限、并发版本检查和实时更新。
- **Supabase Edge Functions**：公共目录、投稿、反馈接口。
- **GitHub Pages 或 Docker / Nginx**：静态站点托管。

构建时从 Notion 读取已发布网站，写入静态页面。浏览器在初始化或手动刷新时请求公共目录，网络失败时保留缓存或构建快照。私人收藏通过 Supabase 身份认证访问数据库，使用 RLS 隔离账号；并发写入冲突会提示重新读取后重试。

开发模式可以通过本地代理直接访问 Notion；线上静态网站的动态目录、投稿与反馈需要部署 Edge Functions。

## 3. 目录结构

```text
src/
  App.tsx                页面、搜索、收藏与登录交互
  library.ts             收藏存储、云端同步与公共接口调用
  Calendar.tsx           折叠月历
  holidays.ts            农历日格式及年度节假日数据
  daily-lines.ts         自建短句
  Logo.tsx               品牌图标与资源根路径
  style.css              全站样式与主题
  sample.ts              无配置时的演示网站
  pages/                 首页、robots.txt、sitemap.xml
scripts/
  notion.mjs             Notion 初始化与结构检查
  local-notion.mjs        开发环境 Notion 代理
  art.mjs                山景与分享图生成
supabase/
  migrations/            数据表、RLS、收藏 RPC 与限流结构
  functions/             sites、submit、feedback 及共享逻辑
tests/                   数据、权限、Notion、函数和日历测试
.github/workflows/       GitHub Pages 检查、构建与部署
```

## 4. 本地运行

使用 Node.js 24，在项目根目录执行：

```sh
npm ci
npm run dev
```

访问命令输出的地址，默认端口为 4321。未设置 Notion 和 Supabase 时，可以使用 60 个演示网站及游客收藏。需要连接服务时，将 `.env.example` 复制为 `.env`，再填写相应变量。修改前端环境变量后需重启开发服务；线上修改后需重新构建部署。

| 命令                   | 用途                           |
| ---------------------- | ------------------------------ |
| `npm run dev`          | 启动本地开发服务               |
| `npm run check`        | Astro 和 TypeScript 检查       |
| `npm test`             | 运行 Node 测试                 |
| `npm run build`        | 生成 `dist/` 静态产物          |
| `npm run preview`      | 预览构建结果                   |
| `npm run notion:setup` | 创建 Notion 表并补入示例网站   |
| `npm run notion:empty` | 创建空表或修复视图，不补入示例 |
| `npm run notion:check` | 只读检查 Notion 数据结构       |

已配置 Notion 时，构建需要能访问 Notion API；接口不可达会导致构建失败。

## 5. 环境变量

### 前端与构建

| 变量                    | 用途                                    |
| ----------------------- | --------------------------------------- |
| `PUBLIC_SITE_URL`       | 网站完整根地址，包含子路径，以 `/` 结尾 |
| `PUBLIC_SUPABASE_URL`   | Supabase Project URL，无末尾 `/`        |
| `PUBLIC_SUPABASE_KEY`   | Supabase publishable 或 anon 公钥       |
| `PUBLIC_CONTACT_EMAIL`  | 网站联系邮箱                            |
| `PUBLIC_TURNSTILE_KEY`  | 可选的 Turnstile 站点公钥               |
| `NOTION_TOKEN`          | Notion 内部集成密钥                     |
| `NOTION_PARENT_PAGE`    | 初始化时使用的私有父页面链接或 ID       |
| `NOTION_DATA_SOURCE_ID` | 网站目录的数据源 ID                     |

`PUBLIC_` 变量会进入浏览器，不能放入 Client Secret、SMTP 密码、Notion Token 或 Supabase service_role 密钥。`.env` 不应提交到仓库。

### Edge Functions

在 Supabase 的函数 Secrets 中配置，不是仅填写本地 `.env`：

| 变量                                      | 用途                                                         |
| ----------------------------------------- | ------------------------------------------------------------ |
| `SITE_ORIGINS`                            | 允许的网站来源，逗号分隔；只写协议和域名，不含路径 |
| `NOTION_TOKEN` / `NOTION_DATA_SOURCE_ID`  | 读取目录及接收投稿                                           |
| `TURNSTILE_SECRET`                        | 可选的 Turnstile 服务端密钥                                  |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Telegram 反馈接收配置                                        |
| `FEISHU_WEBHOOK`                          | 飞书反馈接收地址                                             |
| `FEISHU_APP_ID` / `FEISHU_APP_SECRET`     | 飞书截图上传所需配置，另需授予权限                           |
| `NOTION_FEEDBACK_ID`                      | 独立私有反馈数据源 ID                                        |

平台提供函数的 `SUPABASE_URL` 与 `SUPABASE_SERVICE_ROLE_KEY`。反馈渠道配置多个时按 Telegram、飞书、Notion 的顺序选择首个。

## 6. 登录与收藏配置

先在 Supabase SQL 编辑器执行 `supabase/migrations/20261215000000_navi.sql`，创建收藏与权限结构。然后配置项目公钥及 URL。前端同时提供两种登录入口。

### GitHub 登录

1. 在 Supabase 的 GitHub Provider 中复制 Callback URL。
2. 在 GitHub 的 Settings → Developer settings → OAuth Apps 中创建应用，Homepage URL 填网站地址，Authorization callback URL 填上述 Supabase 地址。
3. 将 GitHub 应用的 Client ID 与 Client Secret 填入 Supabase 的 GitHub Provider，启用并保存。
4. 在 Supabase URL Configuration 设置 Site URL，并将网站完整地址加入 Redirect URLs。本地默认地址为 `http://localhost:4321/`；有子路径时必须包含子路径。

### 邮箱验证码

1. 在 Supabase 中启用 Email Provider，并配置 SMTP。
2. 在 Magic Link 与 Confirm signup 邮件正文中加入 `{{ .Token }}`。
3. 用户在网站选择“邮箱验证码”，输入邮箱，再输入收到的验证码。

两种方式均需真实联调；不同登录方式能否进入同一账号取决于 Supabase 的身份关联结果，应核对后再依赖同一份收藏数据。

## 7. Notion 内容管理

推荐使用私有父页面及内部集成，运行初始化脚本自动建表。已有表的字段要求、权限和手动配置流程见 [README.md](README.md)。

投稿默认等待审核。管理员检查网址、简介、分类、版权与联系方式后，将 `Status` 改为“已发布”；只有已发布内容对外提供。不要公开整个 Notion 表。

内容下架后，除刷新动态目录外，也需要重新构建静态站点，移除构建快照中的条目。私人收藏独立于公共目录维护。

## 8. 部署

### Cloudflare Pages

支持 Astro 静态构建，构建命令为 `npm run build`，输出目录为 `dist`，使用 Node.js 24。完整环境变量、域名、认证回跳与动态接口配置见 [Cloudflare Pages 部署说明](CLOUDFLARE.md)。

### GitHub Pages

1. 将项目上传至 GitHub 仓库，在 Pages 中选择 GitHub Actions。
2. 在仓库 Secrets 中设置 `NOTION_TOKEN`、`NOTION_DATA_SOURCE_ID`；无 Notion 配置时使用演示目录。
3. 在仓库 Variables 中设置 Supabase URL、公钥、联系邮箱，以及可选的 Turnstile 公钥。
4. 推送 `main` 或手动运行 Navi Pages 工作流。工作流自动计算站点路径，检查后构建并发布。
5. 核对 Supabase Redirect URLs 包含完整站点地址，并在函数 Secrets 的 `SITE_ORIGINS` 中配置允许的前端来源。GitHub Pages 项目站点的 Origin 不含 `/nav/` 路径。

### Docker

填写 `.env` 中的完整站点地址与构建配置，然后运行：

```sh
docker compose build --no-cache
docker compose up -d
```

默认绑定本机 `127.0.0.1:8080`。如使用宿主机 Caddy，修改 `Caddyfile` 的示例域名并配置代理。构建变量变更后需重新构建。

### 动态接口

两种托管方式都需要单独配置 Supabase Secrets 并部署函数：

```sh
supabase functions deploy sites
supabase functions deploy submit
supabase functions deploy feedback
```

## 9. 维护与验收

- 修改短句：编辑 `src/daily-lines.ts`，保持短句简短，避免与搜索框争夺注意力。
- 更新节假日：核对官方年度通知后编辑 `src/holidays.ts`，同步测试休假首尾日期、补班日和普通日期。
- 修改外观：以 `src/style.css` 中的主题变量和响应式规则为入口，同时检查深色及手机布局。
- 定期导出个人收藏；上线前确认联系邮箱、隐私说明及正式域名。
- 验证 GitHub 授权、取消与重试，邮箱投递及验证码过期，跨设备收藏同步、退出与游客合并。
- 测试目录审核与下架、投稿、带截图反馈、断网回退及子路径部署。

常用检查：

```sh
npm run check
npm test
npx deno check supabase/functions/*/index.ts
npx deno test --allow-env tests/functions.test.ts
npm run build
```

当前这轮修改已完成类型检查、9 项 Node 测试和示例数据构建；桌面与手机浏览器已检查登录切换、模拟验证码发送及重试、短句切换、月历导航和探索页布局。真实 SMTP 投递、GitHub 授权、Notion 生产构建及跨设备云同步仍需在配置好的环境中验收。

## 10. 后续打算

1. **先打通上线闭环**：完成真实双登录、收藏同步、Notion 构建、投稿与反馈，优先解决配置和错误提示。
2. **完善登录体验**：验证码重发倒计时、过期提示、清晰的授权取消提示；核对两种登录身份关联后的收藏行为。
3. **维护日历数据**：依据后续年度官方通知补充节假日，核对连休首尾日期与补班日期。
4. **提供首页个性化设置**：独立开关短句和日历，选择温柔、幽默等短句类型；继续保留不依赖接口的默认体验。
5. **保护内容和数据**：定期导出收藏，记录节假日数据来源，增加有价值的失效链接巡检。

暂时不建议继续堆叠天气、新闻和多个信息组件。先保证搜索、收藏与打开网站足够顺手，再根据实际使用增加功能。

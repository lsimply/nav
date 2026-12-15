# 简屿 Navi

完整的功能、架构、配置、部署和维护说明见 [项目文档](PROJECT.md)。
Cloudflare Pages 部署步骤与常见问题见 [Cloudflare 部署说明](CLOUDFLARE.md)。

使用 Node 24，运行以下命令即可在本地体验。无配置时使用 60 个演示站点，游客收藏保存在 IndexedDB。关闭无痕窗口或清除站点数据可能导致收藏丢失，设置中提供 JSON 导入与导出。

    npm ci
    npm run dev

生产预览使用 npm run build 和 npm run preview。桌面按 / 搜索，方向键选择，回车打开。首页显示前七个收藏，无收藏时显示精选。点击星标加入收藏，点击「我的收藏」中的铅笔修改分类或用表情自定义图标。分类由网址所属分组自动生成，空分类自动消失。桌面拖动调整顺序，手机可在快速访问的编辑模式调整前七项。

## 自动连接 Notion

1. 在 Notion 的「设置 → 连接 → 开发或管理集成」新建工作区内部集成，启用读取与插入内容权限。创建一个空白私有页面，从该页面的「··· → 连接」添加集成。父页面及其子页面只授权给管理人员，切勿发布到网络。
2. 首次使用且没有 .env 时复制 .env.example 为 .env。填入 NOTION_TOKEN（内部集成密钥）和 NOTION_PARENT_PAGE（该私有页面的复制链接，或页面 ID）。不要把 .env 上传至仓库，也不要使用 PUBLIC_ 前缀保存密钥。
3. 运行 npm run notion:setup。脚本在该页面下建立「简屿 · 网站目录」与「简屿 · 私人反馈」，把两个数据源 ID 写回本机 .env，并添加 60 个已发布的示例网站与待审核、已发布、已下架、首页精选视图。若只需空表或修复视图，请使用 npm run notion:empty。已有数据库不会被清空。脚本按 URL 跳过已有条目，包括已下架和待审条目。再次运行带示例命令会补入已删除或改过 URL 的示例。新建或写入失败后可按需重试。若视图接口不可用，可手动按 Status 和 Featured 筛选。
4. 运行 npm run notion:check 只读检查表结构和有效网址数。运行 npm run dev 后用显示的本机地址测试。已配置 Notion 时，开发服务在回环地址提供 /__navi/sites、/__navi/submit 和 /__navi/feedback，按路由做单机限流。使用 npm run preview 查看的是静态构建结果。静态托管时请按后文配置 Supabase 才能使用实时刷新、投稿及反馈。

## 手动连接已有数据源

补入从猫猫导航筛选的 40 个网站可运行 `node --env-file=.env scripts/import-mao-sites.mjs`。脚本按网址去重，保留已有条目、审核状态和排序，并将新条目追加为已发布；重复运行不会重复添加。

1. 创建私有数据源，向内部集成授予读取与新增内容权限并连接该数据源。使用数据源 ID，勿填视图 ID。复制 .env.example 为 .env，填写 NOTION_TOKEN 与 NOTION_DATA_SOURCE_ID。构建使用 2025-09-03 版本接口分页读取。两个值都留空时使用演示数据。
2. 按下表配置列，列名区分大小写。Status 使用 Select 单选，创建「待审核」「已发布」「已下架」选项。不要公开整个 Notion 表。

|列名|Notion 类型|用途|
|---|---|---|
|Name|Title|名称|
|URL|URL|原始链接|
|Category|Select|管理员确认分类|
|Tags|Multi-select|标签|
|Description|Text|原创简介|
|Icon（可选）|Text 或 URL|表情或 HTTPS 图片链接；留空自动获取网站图标|
|Featured|Checkbox|首页优先展示|
|Order|Number|升序|
|Status|Select|仅已发布对外显示|
|Suggested、Contact|各一列 Text|私有投稿分类建议和联系方式|

3. 在 Notion 检查待审核条目的网址、推荐理由和版权，重写简介并选择分类，改为已发布。只在页面初始化、手动刷新或出错后点击重试时请求公共目录。已打开的页面不轮询。网络失败显示上次成功结果或静态快照。搜索引擎、禁用脚本的浏览器及静态资源保留构建时快照，下架时请同时手动重建，曾公开的信息无法从既有备份中撤回。

## Supabase

图标优先使用 Notion 的 `Icon`（也支持 `图标`）列，其次使用该行的表情或外部图片图标；没有设置时，使用内置品牌图标或按网站域名自动获取 favicon。自动获取会向 Google favicon 服务请求网站域名，不发送网址路径或查询参数；失败后尝试网站 `/favicon.ico`，再显示首字。Notion 上传图片的临时链接不适合长期保存，请使用稳定的 HTTPS 图片链接。个人收藏编辑框也支持表情或图片链接。修改后使用目录刷新；静态快照需重新构建，线上实时目录需更新 `sites` Edge Function。

1. 创建项目，在 SQL 编辑器执行 supabase/migrations/20261215000000_navi.sql 一次。按下方说明启用 GitHub 登录。设置 PUBLIC_SUPABASE_URL（无末尾斜线）和 PUBLIC_SUPABASE_KEY（publishable 或 anon），绝不能填 service_role。
2. 在 Edge Functions 的 Secrets 设置 SITE_ORIGIN（完整来源，例如 https://name.github.io，不带路径或末尾斜线），NOTION_TOKEN、NOTION_DATA_SOURCE_ID。开发时使用对应的本地来源。SUPABASE_URL 与 SUPABASE_SERVICE_ROLE_KEY 由平台提供。只向受信任的代理开放入口，确保平台覆盖客户端 IP 请求头。每个投稿或反馈接口对同一 IP 每分钟允许 4 次，公共目录 30 次。生产环境建议同时配置 PUBLIC_TURNSTILE_KEY 和 TURNSTILE_SECRET。
3. 反馈渠道任选其一。Telegram 使用 TELEGRAM_BOT_TOKEN 和 TELEGRAM_CHAT_ID。飞书使用 FEISHU_WEBHOOK，图片需要 FEISHU_APP_ID、FEISHU_APP_SECRET 和图片上传权限。Notion 使用 NOTION_FEEDBACK_ID，连接具有 Name 标题字段的独立私有数据源。多项配置时按上述顺序选第一个。截图限 3 MB，反馈内容直推，数据库仅保存短期限流计数与用户收藏。
4. 在已登录并关联项目的 Supabase CLI 中从仓库根目录运行下列命令。三条公开接口由函数校验来源、限额和参数，收藏读写走 Supabase 身份认证、RLS 和带版本检查的 RPC。跨设备并发冲突时保护先写入的版本，另一端需重试。Realtime 更新私人收藏，不会刷新公共目录。

    supabase functions deploy sites
    supabase functions deploy submit
    supabase functions deploy feedback

### GitHub 登录配置

网站同时提供 GitHub 和邮箱验证码登录。邮箱方式需在 Supabase 启用 Email Provider、配置 SMTP，并在 Magic Link 与 Confirm signup 邮件模板中包含 `{{ .Token }}`；前端输入邮件中的验证码完成登录。

首页时间显示时、分，点击日期可展开月历。日期下方的短句按本地日期轮换，点击可换一句；文案在 `src/daily-lines.ts` 中维护，无需网络接口。
月历显示公历及中国大陆节假日，标注休假与调休上班；点击外部或按 Esc 可收起。放假数据在 `src/holidays.ts` 中逐年维护，已收录 2026、2027 年；未收录年份会显示提示，不自动推算调休。

1. 在 Supabase 的 Authentication → Sign In / Providers → GitHub 中复制 Callback URL，通常为 `https://你的项目ID.supabase.co/auth/v1/callback`。
2. 打开 GitHub → Settings → Developer settings → OAuth Apps → New OAuth App。Application name 填网站名称，Homepage URL 填网站地址（本地可用 `http://localhost:4321/`），Authorization callback URL 填第 1 步复制的 Supabase Callback URL，然后注册应用。
3. 在该 GitHub OAuth App 页面复制 Client ID，点击 Generate a new client secret。将两者填入 Supabase 的 GitHub Provider 配置，启用并保存。Client Secret 只放在 Supabase 后台，不要放入 PUBLIC_ 环境变量或前端代码。
4. 在 Supabase → Authentication → URL Configuration 中，将 Site URL 设置为正式网站完整地址；在 Redirect URLs 中添加网站完整地址（包含子路径和末尾 `/`，例如 `https://name.github.io/nav/`），本地测试添加 `http://localhost:4321/`。若开发服务使用其他端口，添加对应地址。
5. 在本地 `.env` 或部署环境中设置 `PUBLIC_SUPABASE_URL` 和 `PUBLIC_SUPABASE_KEY`，重启开发服务或重新部署。打开网站点击「登录」→「使用 GitHub 登录」，完成授权后会返回本站并加载账号收藏。SMTP 不参与此登录流程。

参考：https://supabase.com/docs/guides/auth/social-login/auth-github

## 发布

- GitHub Pages 选择 GitHub Actions。配置仓库 Secrets 中的两个 NOTION_ 变量、Variables 中的 PUBLIC_SUPABASE_URL、PUBLIC_SUPABASE_KEY、PUBLIC_CONTACT_EMAIL 和可选 PUBLIC_TURNSTILE_KEY。推送 main 或手动触发 Navi Pages。工作流自动计算站点根路径，上传 dist。正式发布使用独立可信域名，避免与不可信项目共享浏览器存储源。
- Docker 在 .env 设置 PUBLIC_SITE_URL 为以 / 结尾的完整站点根地址和其余构建变量。运行 docker compose build --no-cache 和 docker compose up -d。Nginx 在本机 8080 提供静态文件，替换 Caddyfile 的示例域名后由宿主机 Caddy 代理。构建秘密通过 BuildKit 挂载，变更配置时重新构建。两种方案均需单独部署 Supabase 函数。
- 在 Mac Safari 的设置中将正式网址设为主页，为新窗口和新标签页选择主页。iPhone 可将网址加入个人收藏或主屏幕。

## 验收清单

- 运行 npm run check、npm test、npx deno check supabase/functions/*/index.ts、npx deno test --allow-env tests/functions.test.ts、npm run build。测试使用内嵌 Postgres 及模拟外部接口。
- 上线前确认域名、联系邮箱、实际隐私说明、版权和赞助标记，验证手机及桌面布局、主题切换、导入导出、断网回退。
- 实际联调两台设备 GitHub 登录、授权取消后重试、合并与退出、审核前后可见性、截图转发、限流和 Turnstile。检查 Edge Functions 日志、认证日志和 Pages 构建状态。失败时重跑上一成功版本的发布流程。

## 资源

原创山景和分享图由 scripts/art.mjs 生成。品牌图标来自 @lobehub/icons-static-svg（MIT，Copyright LobeHub）和 react-icons 中的 Simple Icons，界面图标来自 Lucide。各品牌标志与名称归相应权利人所有。

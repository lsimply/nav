# Cloudflare Pages 部署说明

简屿 Navi 当前采用 Astro 静态构建，可以通过 Cloudflare Pages 部署。网页托管在 Cloudflare，账号、收藏和动态接口继续使用 Supabase，公共目录使用 Notion。无需添加 SSR 适配器。

## 1. 创建 Pages 项目

将代码推送至 Git 仓库，在 Cloudflare Pages 中连接仓库，使用以下构建配置：

| 设置                    | 值                                           |
| ----------------------- | -------------------------------------------- |
| 框架预设                | Astro                                        |
| 构建命令                | `npm run build`                              |
| 构建输出目录            | `dist`                                       |
| 根目录                  | 项目根目录；如果项目在子目录中，填写对应目录 |
| 生产分支                | 通常为 `main`，按仓库实际情况选择            |
| 环境变量 `NODE_VERSION` | `24`                                         |

## 2. 配置构建环境变量

在 Pages 项目的设置中添加生产环境变量：

```dotenv
NODE_VERSION=24
PUBLIC_SITE_URL=https://nav.example.com/
PUBLIC_SUPABASE_URL=https://你的项目ID.supabase.co
PUBLIC_SUPABASE_KEY=你的publishable或anon公钥
PUBLIC_CONTACT_EMAIL=你的联系邮箱
```

使用 Notion 目录时，将下面两项作为构建密钥配置：

```dotenv
NOTION_TOKEN=你的内部集成密钥
NOTION_DATA_SOURCE_ID=网站目录的数据源ID
```

使用 Turnstile 时，再设置：

```dotenv
PUBLIC_TURNSTILE_KEY=你的Turnstile站点公钥
```

- `PUBLIC_SITE_URL` 填完整正式站点地址，以 `/` 结尾。使用根域名部署时不要保留此前 GitHub Pages 的仓库子路径。
- `PUBLIC_` 变量会进入浏览器，只能填写允许公开的配置。不能填写 SMTP 密码、GitHub Client Secret、Notion Token 或 Supabase service_role 密钥。
- Notion Token 和数据源 ID 必须同时配置，全部留空时使用演示目录。Pages 构建不需要 `NOTION_PARENT_PAGE`，它用于本地初始化。
- 前端变量在构建时写入。修改后需要重新部署。
- 生产与预览环境分别配置，不应假设预览会自动继承生产配置。
- 本地 `.env` 不要上传至仓库。

## 3. 绑定正式域名

在 Pages 的自定义域名设置中添加域名，并按后台提示完成 DNS 配置。确认 HTTPS 可用，然后让 `PUBLIC_SITE_URL` 与正式地址一致，重新部署。

建议统一使用一个正式域名访问，避免在 `pages.dev`、带 `www` 和不带 `www` 的地址之间混用。

## 4. 配置 Supabase 登录

在 Supabase → Authentication → URL Configuration 中设置：

| 设置          | 示例                            |
| ------------- | ------------------------------- |
| Site URL      | `https://nav.example.com/`      |
| Redirect URLs | 添加 `https://nav.example.com/` |

GitHub OAuth App 的 Authorization callback URL 继续使用 Supabase GitHub Provider 中提供的地址，通常是：

```text
https://你的项目ID.supabase.co/auth/v1/callback
```

不要将 GitHub 的回调地址替换为 Pages 首页。GitHub Client ID 和 Client Secret 填在 Supabase Provider 后台。邮箱登录继续使用 Supabase SMTP，邮件模板需包含 `{{ .Token }}`。

首次接入还需执行项目数据库迁移，详见 [项目说明](PROJECT.md) 的登录与收藏配置。

## 5. 配置动态接口

Cloudflare Pages 不会自动部署本项目的 Supabase Edge Functions。在 Supabase 函数 Secrets 中配置：

```dotenv
SITE_ORIGINS=https://nav.example.com,https://username.github.io
NOTION_TOKEN=你的内部集成密钥
NOTION_DATA_SOURCE_ID=网站目录的数据源ID
```

`SITE_ORIGINS` 是逗号分隔的来源白名单，只写协议、域名和可选端口，不带路径或末尾斜线。GitHub Pages 项目站点的来源不包含仓库路径，例如网页地址为 `https://username.github.io/project/` 时，Origin 填 `https://username.github.io`。函数精确匹配请求来源，并为匹配来源返回对应的 CORS 响应；其他来源返回 `403`。

使用 Turnstile 时，在函数 Secrets 中配置 `TURNSTILE_SECRET`，并在 Turnstile 后台允许正式站点域名。反馈渠道密钥也要在 Supabase 配置，详见 [README](README.md) 的 Supabase 部分。

在已登录并关联项目的 Supabase CLI 中执行：

```sh
supabase functions deploy sites
supabase functions deploy submit
supabase functions deploy feedback
```

仅在 Cloudflare 填写 Notion 密钥，不会让 Supabase 函数获得同样的密钥。两边需要分别配置。

## 6. 预览部署注意事项

Pages 预览域名与正式域名不同，可能导致登录回跳至正式站点，或因 `SITE_ORIGINS` 不匹配而无法请求动态接口。

当前版本建议使用正式域名验收完整功能。若要让预览环境完整可用，应使用独立测试 Supabase 项目与配置，并添加对应认证回跳地址。不要为方便测试移除接口的来源校验。

## 7. 发布前检查

- Pages 构建成功，图标、背景和样式均正常加载。
- 网站完整地址、站点地图和认证回跳均使用正式域名。
- GitHub 授权登录、取消后重试、邮箱验证码投递与验证正常。
- 两台设备的个人收藏同步正常，退出和游客收藏合并符合预期。
- 公共目录、投稿和反馈接口正常；配置截图反馈时验证图片投递。
- 手机布局、深色主题、日历与搜索引擎切换正常。
- Notion 下架条目后重新构建，更新静态快照。

## 8. 常见问题

| 现象                           | 优先检查                                                     |
| ------------------------------ | ------------------------------------------------------------ |
| 构建时 Notion 请求失败         | Token、数据源 ID、集成权限，以及 Notion API 是否可达         |
| 图标、背景或页面路径错误       | `PUBLIC_SITE_URL` 是否仍保留旧站点子路径；修改后是否重新构建 |
| 登录后跳错地址                 | Supabase Site URL、Redirect URLs 和构建时的站点地址          |
| 动态目录、投稿或反馈返回 `403` | Supabase `SITE_ORIGINS` 是否包含浏览器来源（不含路径）        |
| 登录按钮提示云端未配置         | Pages 中 Supabase URL、公钥是否填写，并已重新构建            |
| 只显示演示网站                 | Notion 构建变量是否缺失；动态目录接口是否已配置              |
| 修改环境变量后没有生效         | 是否修改了正确环境，并触发了新的部署                         |

## 参考

- [Cloudflare：部署 Astro 网站](https://developers.cloudflare.com/pages/framework-guides/deploy-an-astro-site/)
- [Cloudflare：构建配置](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Cloudflare：构建环境](https://developers.cloudflare.com/pages/configuration/build-image/)

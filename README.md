# Lateron 官网

`/` 是产品首页，`/download` 是全平台客户端下载页，`/pricing` 是定价与方案页，`/support` 是支持与联系页，`/account` 是账号中心。项目基于 TanStack Start、React、TypeScript、文件路由、TanStack Query 和 Tailwind CSS 4，并采用静态预渲染部署。

## 开发和构建

使用 Node.js 24 和 Bun 1.4.4。在本目录执行以下命令。

```sh
bun install --frozen-lockfile
bun run dev
bun test
bun run build
```

构建生成路由树，再执行类型检查。首次运行独立 `bun run typecheck` 前需要生成路由树。开发服务器把 `/api` 请求代理至本机 8098 端口的 Caddy；没有配置本地网关时，静态页面仍可正常预览。不要在浏览器内配置管理账号或正式同步的凭据。

向官网静态目录（与相邻 `lateron-server` 的 `deploy/Caddyfile` 中站点 `root` 一致）发布 `dist/client/` 的内容，确保 `index.html`、`download/index.html`、`pricing/index.html`、`support/index.html`、`robots.txt`、`sitemap.xml` 以及各语言前缀目录（如 `zh/`、`en/`）同时存在。不要上传 `dist/server`。发布与后端版本独立，配套使用相邻 `lateron-server` 的 Caddyfile 与 API。

正式上线前请在 `src/lib/site.ts` 中核对 `SITE_CONFIG.origin`（线上域名）与 `SITE_CONFIG.supportEmail`（官方支持邮箱），并同步更新 `public/robots.txt` 与 `public/sitemap.xml` 的域名。

## 多语言（Paraglide JS）

站点使用 `@inlang/paraglide-js` 实现带语言前缀的静态预渲染（当前支持 `/zh/...`、`/en/...`，访问无前缀路径如 `/` 或 `/download` 时会按用户偏好或浏览器语言自动跳转）。

新增语言只需 4 步：
1. 在 `project.inlang/settings.json` 的 `locales` 中加入语言代码，并在 `project.inlang/paraglide.config.ts` 的 `urlPatterns` 中添加对应前缀；
2. 复制 `messages/en.json` 为 `messages/<locale>.json` 并完成翻译；
3. 在 `src/lib/i18n.ts` 的 `LOCALE_META` 与 `vite.config.ts` 的 `LOCALES` 中登记该语言；
4. 运行 `bun run test && bun run build` 校验翻译完整性并预渲染对应语言页面。

## 截图插槽与官网接口

`src/lib/slots.ts` 的 `SITE_SLOTS` 集中管理截图和同源接口。下载与定价在浏览器端匿名读取，未配置或请求失败时保留页面默认内容。超级管理员可在配套后台「官网配置」发布，刷新页面即可查看新值。

- `SITE_SLOTS.productPreview`：填写真实桌面/移动端浅色与暗黑截图路径（`lightImage` / `darkImage` / `mobileLightImage` / `mobileDarkImage`）后，首页首屏自动替换为真实双端截图；
- `SITE_SLOTS.featurePreviews`：为首页功能舞台区（`parse` / `read` / `organize` / `sync`）分别填入浅深截图路径后，切换胶囊 Tab 自动展示对应宽幅真实截图；
- `SITE_SLOTS.endpoints.releases`：`/download` 从 `GET /api/v1/releases/latest` 获取版本号、更新日志与各平台直链；
- `SITE_SLOTS.endpoints.pricing`：`/pricing` 从 `GET /api/v1/pricing` 获取价格、早鸟状态和固定购买链接。各语言共用覆盖值，留空的文案沿用本地翻译；
- `SITE_SLOTS.endpoints.notice`：预留全站顶部通知横幅插槽（默认 `null` 不发请求；填入如 `/api/v1/site/notice` 后，返回有效通知时自动在全站顶部展示，支持 `info` / `promo` / `warning` 样式、可选徽标与跳转链接、生效时间窗 `startsAt` / `endsAt` 及按 `id` 记忆关闭状态）。

## 官网账号接口

登录、注册及验证码重发、找回密码已接入后端现有接口；注册验证成功后自动进入 `/account`，密码重置成功后需要重新登录。账号中心读取本人会话、会员状态和 AI 点数，支持会员兑换码、更换邮箱、修改密码及退出登录，不再展示示例账户或示例余额。读取请求并行进行，失败可手动重试；写入请求不自动重试。更换邮箱需要最近 15 分钟内登录，密码与邮箱变更后的会话处理遵循后端规则。

所有请求都使用同源 `/api/`，默认开发代理仍为 `http://127.0.0.1:8098`。已有 API 在其他本机端口时，可以只在开发服务器进程设置代理目标，例如：

```sh
WEBSITE_API_PROXY=http://127.0.0.1:8787 bun run dev
```

线上继续使用相邻后端项目的 Caddy 同源代理，无需在前端配置 API 密钥或跨域凭据。网页登录保存 Better Auth `set-auth-token` 响应头的签名 Bearer，而不是原生登录 JSON 中的原始 token；会话保存在浏览器 `localStorage`（跨标签页与刷新保持登录，顶栏自动展示当前登录邮箱并可进入 `/account`），存储被禁用时回退至内存。密码和邮箱验证码不会持久化，退出或会话失效后清除本人查询缓存。

本地开发代理仅将来自当前 Vite 站点的 HTTP Origin 映射为 API 来源，外部来源保持原样以供后端拒绝。配套后端需包含本轮 `auth/options.ts` 的官网来源配置，并正常更新 API；只发布官网不会更新服务器的鉴权配置。若本机 `localhost` 的 IPv6 连接导致预渲染失败，可使用 `NODE_OPTIONS=--dns-result-order=ipv4first bun run build` 验证，不需要关闭来源校验。

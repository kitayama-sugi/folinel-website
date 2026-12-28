# Lateron 官网

`https://whispera.ink` 提供产品首页、下载、定价、支持和法律条款。登录、注册、内容库、阅读器、插件授权、账号中心与购买入口由相邻的 `../lateron-web` 独立提供。官网只通过保留语言前缀的链接打开 `https://read.whispera.ink`，不读取或保存登录状态。官网支持与政策联系邮箱统一为 `support@whispera.ink`。

## 开发和构建

使用 Node.js 24 和 Bun 1.4.4。在本目录执行以下命令。

```sh
bun install --frozen-lockfile
bun run dev
bun run test
bun run build
```

开发时官网使用 `http://localhost:3000`，Web 客户端使用 `http://localhost:3001`。Vite 将三个公开 GET 接口代理至 `http://127.0.0.1:8787`，可通过 `WEBSITE_API_PROXY` 调整；必须是 HTTPS origin，开发允许回环 HTTP，不接受路径、查询参数、凭据或空值。代理剥离访客 Cookie、Authorization 和查询参数，非 GET 不转发。没有本地网关时下载页显示不可用状态，不生成示例链接。构建生成路由、24 个预渲染页面并检查类型；普通构建不需要 Chromium。

中英文 OG 分享封面是已提交的 `public/images/og-cover-zh.png` / `og-cover-en.png`。普通构建只校验 PNG 文件头、1200×630 尺寸及语言图片不重复，不重绘封面；缺图会明确报错，不下载或自动启动浏览器。修改 Logo、封面文案或语言后，在本地执行以下命令并将更新后的 PNG 一起提交到 Git：

```sh
bunx playwright install chromium
bun run og:generate
```

`bun run check:seo` 是完整的浏览器 SEO/404 检查，需要 Chromium；它仍包含在 `bun run verify` 和现有 GitHub 质量 CI 中，不在 Cloudflare 普通构建中启动。构建本身保留类型检查、静态封面校验、sitemap/robots 一致性和 404 生成检查。

普通生产构建的 Web 入口默认为 `https://read.whispera.ink`，开发默认指向 `http://localhost:3001`。可使用 `WEBSITE_APP_ORIGIN` 指定其他测试应用；该变量仅改变行动链接和 404 页应用入口，不改变 canonical、sitemap 与结构化数据中的官网域名 `https://whispera.ink`。测试 Caddy 配置设有 noindex，不用于绕过正式发布门禁。四项目构建和部署见相邻服务端 README 与 `deploy/build-stack.sh`。

## Cloudflare Workers

### whispera.ink 测试部署

当前测试站使用独立的 `wrangler.preview.jsonc`，不修改默认正式发布门禁。它沿用现有 Worker 名称 `lateron-website`，绑定 `whispera.ink`，内置构建命令为 `bun run build:preview`：使用 `https://read.whispera.ink` 作为 Web 入口，并将公开 API 上游固定为 `https://api.whispera.ink`。本文中的部署配置共用同一个 Worker，每次只能选择一种；相互切换会覆盖该 Worker 的配置，不会同时创建多个 Worker。

Cloudflare Workers Builds 从 Git 拉取部署时，选择包含本次修改的分支（当前开发分支为 `refactor/prelaunch-cleanup`），独立官网仓库的根目录使用 `/`，固定 Node.js 24 / Bun 1.4.4：

| 控制台项目 | 配置                                                   |
| ---------- | ------------------------------------------------------ |
| 构建命令   | `bun install --frozen-lockfile`                        |
| 部署命令   | `bunx wrangler deploy --config wrangler.preview.jsonc` |

构建命令只确保锁定依赖安装；实际预览构建由 Wrangler 执行一次，Web 入口已由 `build:preview` 固定，无需额外设置。Cloudflare 不需要 `playwright install` 或 Chromium 的系统依赖。仅修改本地文件不会更新 Git 自动部署，需要先提交并推送到控制台所选分支。

预览配置显式设置 `WEBSITE_PREVIEW=true`：所有响应带 `X-Robots-Tag: noindex, nofollow, noarchive`，`robots.txt` 返回 `Disallow: /`，`sitemap.xml` 返回 404。法律文档仍显示草稿提示，不伪造审核状态，也不开放账号、同步或写 API。禁止索引只是爬虫指令，不是访问控制；测试站仍公开可访问，不应放入秘密信息。

预览部署不执行正式内容审批检查；仍执行类型、静态 OG、sitemap/robots 一致性和 404 生成检查。本地可先运行 `bun run build:preview`，以及 `bunx wrangler deploy --config wrangler.preview.jsonc --dry-run` 验证打包。不要随后运行不带 `--config` 的部署命令覆盖测试配置。

### 本次公开上线：保留法律草稿

运营者已明确选择将当前内容按正式域名公开上线，并允许本次不执行内容审批检查。使用独立的 `wrangler.public-draft.jsonc`，不修改默认 `wrangler.jsonc`、`check:release` 或法律审核状态。此配置发布相同的 `lateron-website` Worker 与 `whispera.ink` 自定义域名，执行 `bun run build`（包含类型及静态资源检查），并显式设置 `WEBSITE_PREVIEW=false`、`WEBSITE_API_ORIGIN=https://api.whispera.ink`。

此模式不施加预览环境的全站 noindex、不拦截正式 robots 或 sitemap；各法律页面仍显示草稿提示并保持自身的 noindex。未确认的商业信息仍不开放购买。公开上线不等于通过法律审查或 Pancake 审核，也不代表其余 Web、API、客户端或邮箱已部署。

通过 Cloudflare Workers Builds 的 Git 自动部署时，在控制台的**生产部署命令**中明确选择本次配置：

| 控制台项目 | 配置                                                                |
| ---------- | ------------------------------------------------------------------- |
| 根目录     | 独立官网仓库使用 `/`                                                |
| 工具版本   | Node.js 24、Bun 1.4.4                                               |
| 构建命令   | `bun install --frozen-lockfile`                                     |
| 部署命令   | `bunx wrangler@4.177.0 deploy --config wrangler.public-draft.jsonc` |

将本次代码（包括新配置及此前法律页面、翻译和资源）提交并推送至 Cloudflare 配置的**生产分支**，然后查看构建与部署日志。本机无需 Wrangler 登录；Cloudflare 端仍须具备 Git 仓库、Worker 和域名权限。仅 push 不会改变控制台已保存的部署命令：继续使用预览配置仍是预览，使用默认配置仍会被内容检查阻止。

该选择不会自动在一次部署后恢复；控制台保持此命令时，后续自动部署也会继续选择此配置。为遵守“本次跳过”的范围，本次上线后将部署命令恢复为 `bunx wrangler deploy`；在完成真实内容审核前，默认配置会再次阻止发布。不得修改法律审核状态或填造日期来代替审核。

本地只验证打包、不上传：`bunx wrangler@4.177.0 deploy --config wrangler.public-draft.jsonc --dry-run`。

### 默认正式发布：执行内容审核检查

默认 `wrangler.jsonc` 和 `bun run build:release` 仍执行 `check:release`。部署路由与官网 SEO 域名现已统一为 `whispera.ink`；域名统一不代表真实内容审核、账号权限或域名绑定已验证。正式部署前必须完成质量 CI 和真实内容审核。通过后先执行 `bunx wrangler deploy --dry-run`，再在具备相应域名权限的账号下执行 `bunx wrangler deploy`，两个命令都会先执行内置发布构建。

各模式都发布完整的 `dist/client/`（包含已提交的双语言 OG PNG、本次生成的 `404.html`、robots、sitemap 与 hash 资源）和 `worker.ts`，无需运行 `dist/server`。不要只复制 Vite 的中间产物或跳过 postbuild；预览 Worker 不向外提供构建产物中的正式 sitemap。

Worker 仅转发 `GET /api/v1/releases/latest`、`GET /api/v1/pricing` 和 `GET /api/v1/site-notice`，默认上游为 `https://api.whispera.ink`。可在 Wrangler 的 `vars.WEBSITE_API_ORIGIN` 设置不同的 HTTPS origin；它是 Worker 运行时变量，不是 Vite 的 `WEBSITE_API_PROXY` 或 `VITE_*` 浏览器变量。非法配置使 API 返回不缓存的 503，不回落到默认上游。访客不能通过 Host、查询参数、Cookie 或 Authorization 选择上游或携带登录态，上游重定向不跟随。其他 API 和已移出的页面返回 404；账号和同步由 Web 同源访问。

当前商业方案未确认，定价页不展示价格、促销或购买按钮，也不发起定价查询。`src/lib/publication.ts` 中四份法律文档仍为草稿，双语言消息各剩 3 个待核实字段：DeepSeek API 账户规则、ServerPoint 政策链接、跨境处理手续。**默认正式发布检查仍会阻止部署**。上述本次公开部署是运营者明确选择的独立路径，不代表内容审核通过；不得伪造审批日期、运营主体、法律条款或改写检查结果。预览或公开部署构建通过都不代表法律文档已正式审核生效。

官网与 Web 入口集中在 `src/lib/siteConfig.ts` 的 `SITE_ORIGIN` / `APP_ORIGIN`，默认公开 API 上游在 `src/lib/publicApiConfig.ts`，支持邮箱在 `src/lib/site.ts` 的 `SITE_CONFIG.supportEmail`。本仓库统一使用 `whispera.ink`、`read.whispera.ink`、`api.whispera.ink` 和 `support@whispera.ink`；本次不修改相邻仓库，也不代表 DNS 或邮箱已开通。变更后重新构建；robots 与 sitemap 由构建生成，不应手工维护另一份域名。

## 多语言（Paraglide JS）

站点使用 `@inlang/paraglide-js` 实现带语言前缀的静态预渲染（当前支持 `/zh/...`、`/en/...`，访问无前缀路径如 `/` 或 `/download` 时会按用户偏好或浏览器语言自动跳转）。

新增语言需在 `project.inlang/settings.json` 的 `locales` 中登记、在 `src/lib/siteConfig.ts` 的 `LOCALE_METADATA` 中补充元数据，并复制 `messages/en.json` 完成翻译。路由、URL patterns、预渲染列表与 SEO 资源共用该配置；运行 `bun run test && bun run build` 验证完整性。

## 截图插槽与官网接口

`src/lib/slots.ts` 的 `SITE_SLOTS` 集中管理截图和同源接口；三个公开路径由 `src/lib/publicApiConfig.ts` 同时提供给浏览器、Vite 与 Worker，避免白名单漂移。

- `SITE_SLOTS.productPreview`：填写真实桌面/移动端浅色与暗黑截图路径（`lightImage` / `darkImage` / `mobileLightImage` / `mobileDarkImage`）后，首页首屏自动替换为真实双端截图；
- `SITE_SLOTS.featurePreviews`：为首页功能舞台区（`parse` / `read` / `organize` / `sync`）分别填入浅深截图路径后，切换胶囊 Tab 自动展示对应宽幅真实截图；
- `SITE_SLOTS.endpoints.releases`：`/download` 匿名获取 `{ data: { version, publishedAt?, releaseNotesUrl?, artifacts } }`；九种平台 artifact 支持 `url`、`fileName`、`size`、`sha256`。空服务器默认 `version: null`、`artifacts: {}`，对应禁用下载按钮。仅超级管理员在后台「官网配置」发布真实安装包或商店链接后才提供下载；不会推测客户端地址。
- `SITE_SLOTS.endpoints.pricing`：服务端已提供 `{ data: { free?, pro?, packs? } }` 的显示覆盖及支付链接。官网保留解析与代理契约，但当前定价页处于商业待确认状态，不消费这些值，不恢复历史示例价格，也不直接打开支付链接。
- `SITE_SLOTS.endpoints.notice`：默认 `/api/v1/site-notice`，读取 `{ data: 公告或null }`。服务端超管通过 `site-settings.notice` 与下载/定价一起发布或撤回，`0022_site_notice` 为增量迁移。公告起止时间由服务端过滤，客户端也检查边界；返回 null 正常隐藏，错误不显示伪造公告。设置 endpoint 为 null 可在不加载查询运行时的情况下禁用。

下载查询的内存新鲜期与前台刷新间隔均为 60 秒，后台不轮询；错误不自动重试，页面提供刷新按钮，并标明旧数据状态。公告也是 60 秒；定价 hook 为 30 秒，但当前页面没有挂载。Worker 对价格、公告和所有错误使用 `no-store`；下载若上游声明 `no-store`、`no-cache` 或 `private` 则同样不缓存，否则最多使用 60 秒 HTTP 新鲜期。当前服务端三个公开路由均 `no-store`。这不是 Cloudflare edge cache 实现。HTML/非 hash 资源要求重验证，只有 hash JS/CSS 可长期 immutable。Tailwind 只扫描 UI 目录，下载/支持专用图标样式按页面加载，不放宽原性能预算。

全站公告使用原生 fetch 与小型 React effect 管理取消、60 秒前台刷新和生效时窗；该单个匿名读取不加载 React Query。下载/定价仍复用既有查询库。这样开启公告后首页仍满足全部 JS <480 KB、gzip <160 KB 的既有门槛，不因新增功能放宽预算。

## 历史优化记录

以下为此前阶段的实现与实测记录，**不是本次运行结果或当前发布状态**。其中“五分钟缓存”“定价默认值/购买入口”和部分旧文件职责已被上面的当前行为取代。

## P1 性能优化与回归验证

- 生产环境使用 Paraglide `message-modules`，开发环境保留 `locale-modules`，让翻译随路由一起裁剪。
- React Query 仅由下载、定价和已启用的通知模块加载。浏览器复用查询客户端与五分钟公开接口缓存，服务器每次渲染使用独立客户端；首页和静态页面不初始化查询运行时。
- 公共 CSS 与页面 CSS 分离，页面通过路由 `head.links` 引入构建后的 CSS，预渲染 HTML 可直接获得样式。所有 CSS 入口先引入 `styles/layers.css` 的相同层级顺序，避免预渲染时页面样式先加载而被 Tailwind 重置覆盖，也保证移动端规则的优先级。新增页面时应在路由 head 中添加对应的 `styles/pages/*.css?url` 链接。
- 主题图片使用单个可访问的 CSS 图像，按主题和屏幕/DPR 选择资源，并预留纵横比。内置桌面截图有 768/1280/1600 三档；Logo 使用 WebP。自定义路径不推导不存在的资源，单主题图片可作为另一主题的回退。桌面/功能截图使用 16:9，移动截图使用 390:844。

原始截图与 PNG Logo 保留在 `public/images/`。替换原图后，安装 Chromium 并运行 `bun run images:generate` 重新生成衍生资源。

所有命令**串行执行**，构建预渲染默认并发为 1，Playwright 固定为 1 个 worker：

```sh
bun run test
bun run typecheck
RAYON_NUM_THREADS=1 UV_THREADPOOL_SIZE=1 bun run build
bun run test:performance
```

首次运行浏览器验证需 `bunx playwright install chromium`。测试使用生产预渲染文件和本地模拟公开 API，不访问真实后端；覆盖主题/持久化偏好、无 JavaScript、响应式图像、慢图布局、直达及 SPA 页面样式、查询缓存和失败回退。浏览器测试放在 `e2e/*.pw.ts`，与 Bun 单元测试隔离。

`scripts/check-performance.mjs` 检查构建预算及 14 个带语言前缀页面的 CSS 链接；浏览器测试检查冷启动实际请求集合。当前预算为：主 JS <410 KB（gzip <135 KB），首页全部 JS <480 KB（gzip <160 KB），首页 CSS <47 KB（gzip <11 KB），桌面 1× 首页截图与 Logo <85 KB。KB 按 1000 字节计，gzip 为本地资源压缩计算值，不代表线上 CDN 实际传输大小。修改预算前应先检查请求集合和路由依赖，不能只放宽阈值。

### 本轮实测

Chromium、英文首页、1280×820、DPR 1、冷缓存，优化前后使用同一套本地生产文件测试。统计页面实际请求的全部 JS/CSS，以及截图和 Logo，不只统计主 chunk：

| 项目         |    优化前 |    优化后 |  降幅 |
| ------------ | --------: | --------: | ----: |
| 首页全部 JS  | 554.74 KB | 454.85 KB | 18.0% |
| 首页 JS gzip | 180.80 KB | 150.14 KB | 17.0% |
| 首页 CSS     |  59.36 KB |  45.86 KB | 22.7% |
| 截图与 Logo  | 309.58 KB |  81.51 KB | 73.7% |

慢截图测试检查加载前后的图框高度不变；跨页测试从下载页稳定后开始计时，单独检查页面 CSS 与截图加载。下载页接口返回后版本提示出现造成的既有布局变化不包含在该窗口内，也不在本轮调整其业务展示。上述数据不是线上 Core Web Vitals 或 CDN 传输实测。

## P1 代码架构与质量优化（审查第四节 10–14）

本轮以性能优化完成后的源码和生产构建为基线，只调整代码职责，不更换技术栈或重新设计页面。

- **公共布局**：`components/layout/` 统一 Header、Footer、导航、移动菜单和页面壳。导航选中状态来自路由；法律页保留简洁 Header，404 保留不显示移动菜单按钮的原有变体。
- **页面职责**：路由保留 SEO、样式链接、查询 Provider 和页面编排。首页拆出 Hero、预览、功能展示与来源；功能展示的键盘/测量逻辑放在 `useFeatureTabs`，模拟场景放在 `FeatureVisualFallback`。定价拆出方案、比较表、积分包、规则和 FAQ；支持页拆出联系渠道、邮箱卡片和 FAQ。
- **公共 UI**：`components/ui/` 提供 `FaqList`、`SectionHeading` 和 `CopyButton`。FAQ 仍使用原生 `details`/`summary`，无需 JavaScript 即可展开；复制反馈保留原样，重复复制会重启重置计时器，卸载时清理计时器。
- **下载复用**：`features/download/platforms.ts` 在渲染时读取翻译，桌面与移动平台共用 `PlatformSection`、`PlatformCard` 和 `DownloadActionButton`，保留九个下载目标及文件名、大小、外链属性。
- **数据归属**：下载、定价和公告分别拥有 `model.ts`、`normalize.ts`、`api.ts`、`queries.ts`。`lib/slots.ts` 只保留静态截图与接口配置，`lib/actionUrls.ts` 和 `lib/payload.ts` 只提供小型公共工具。查询键、五分钟缓存、SSR 禁用、默认值、匿名请求和调用方取消/十秒超时语义不变；未为这些接口新增重型校验库或多层 Repository/Service。
- **样式职责**：`navigation.css`、`pricing.css`、`home/features.css` 保留为有序导入入口，规则分别归入布局/公告/品牌/导航控件、方案/表格/积分包/规则、Tab/通用场景/场景覆写模块。页面 CSS 链接、统一 layer 顺序和响应式优先级保持不变。
- **拆分残留**：`NavAuthActions` 更名为 `WebAppActions`，相关 class 使用应用入口语义；移除无调用的 i18n 包装函数、未被按钮消费的定价 `checkoutUrl` 解析字段，以及无引用的 auth/danger/chart 样式声明。购买入口仍打开 Web 客户端，由 Web 决定实际结账链接。

### 回归验证范围

单元测试覆盖组件渲染、平台目标、字段覆盖、原始/`data` 包装接口契约、公告时间边界、匿名请求和取消传播；浏览器回归覆盖双语言页面壳、移动跨页菜单关闭、下载链接、定价覆盖、无 JavaScript FAQ、首页键盘 Tab/来源展开和复制反馈。仍使用上面的串行命令，Playwright 固定一个 worker，生产预渲染默认并发为 1。

本轮已通过 **42 项单元测试（12 个文件）**、**26 项 Chromium 浏览器测试（18 项性能 + 8 项架构）**、TypeScript 类型检查、生产构建和既有性能预算；构建生成 **21 个预渲染页面**。导航/定价/功能展示 CSS 拆分前后的按序拼接源码校验通过，仅删除确认无引用的声明。慢资源跨页测试在页面稳定后的测量窗口内 CLS 为 0。

另以本轮开始前保留的源码和 `dist/client` 为基线，串行比较了 **32 组场景**：中英文七类页面、1280/390px，以及两种宽度的暗色首页。关键计算样式、可见页面文字和链接列表均无差异，未出现运行时或 hydration 错误。

相同本地 Chromium、英文首页、1280×820、DPR 1、冷缓存的资源统计如下；本轮保留了上一阶段的性能收益：

| 项目         | 架构优化前 | 架构优化后 |
| ------------ | ---------: | ---------: |
| 首页全部 JS  |  454.85 KB |  452.16 KB |
| 首页 JS gzip |  150.14 KB |  148.75 KB |
| 首页 CSS     |   45.86 KB |   45.30 KB |
| 截图与 Logo  |   81.51 KB |   81.51 KB |

以上仍为本地生产文件的资源体积/gzip 计算，不是线上 CDN 传输或 Core Web Vitals 实测。

### 本轮边界

未调整会员权益或默认价格、法律草稿、缺少下载文件时的按钮回退、版本提示的既有布局变化、线上 404 策略，以及移动菜单焦点/Escape 和 Tab 面板关联等独立可访问性问题。历史审查原文保存在 `docs/reviews/lateron-website-完整审查原文-2026-12-26.md`，不把实施结果写入原文。

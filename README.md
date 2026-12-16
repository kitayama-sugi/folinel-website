# Folinel 官网

`/` 是产品首页，`/status` 是同一站点内的服务状态与网络诊断页。TanStack Start 使用 React、TypeScript、文件路由、TanStack Query 和 Tailwind CSS 4。基础按钮采用 shadcn/ui 的组合方式。Recharts 在出现测量样本后按需加载。

## 开发和构建

使用 Node.js 24 和 Bun 1.4.4。在本目录执行以下命令。

```sh
bun install --frozen-lockfile
bun run dev
bun test
bun run build
```

构建生成路由树，再执行类型检查。首次运行独立 `bun run typecheck` 前需要生成路由树。开发服务器把 `/api` 请求代理至本机 8098 端口的 Caddy。没有配置本地网关时，首页仍可预览，状态页显示配置不可达。不要在浏览器内配置管理账号或正式同步的凭据。

向官网静态目录 `/srv/folinel/site` 发布 `dist/client/` 的内容，确保 `index.html` 和 `status/index.html` 同时存在。不要上传 `dist/server`。发布与后端版本独立，配套使用相邻 folinel-server 的 Caddyfile 与新 API。直接使用静态服务器只能预览界面，状态页访问开关由 Caddy 负责。

## Linux 本地联调

在相邻后端项目安装 Bun 依赖，在其 `apps/crdt_sync` 目录运行 `dart build cli`。需要 Bash、Python 3 和 Caddy，若 Caddy 不在 PATH 可用 `CADDY_BIN` 指定。确认 8790、18078、8098 三个本地端口空闲后，在官网目录运行 `bun run build && bun run preview:local`。打开 `http://127.0.0.1:8098/status`，临时诊断窗口持续一小时。Ctrl+C 停止本次启动的服务并释放临时库。页面底部复制的是线上目标地址，本地测试请使用页面内置控件。

## 测试方法

超级管理员在后台「网络诊断」开启限时窗口。浏览器通过同源 `/api/v1/diagnostics/` 访问服务。页面底部的地址供第三方工具从公网访问 `api.whispera.ink`。两者的 DNS 和网络路径可能不同。

- 默认执行 100 次同步进程健康检查，可选 10、50 次或持续模式。每次请求读完后等待 1、5、10 或 30 秒。手动停止不会把取消的请求计为失败。429 会结束本轮。
- 平均耗时和 P95 只统计有效响应。失败率按失败请求数除以已完成请求数计算。图表展示最近 100 个样本，导出 JSON 包含本轮所有 HTTP 样本和 SSE 汇总。更换选项或重新开始前可先导出报告。
- 点击「建立测试连接」后可发送测试通知，显示从浏览器发起 POST 到收到对应 SSE 事件的往返时间。仅测试独立的 Bun 诊断流。正式 Dart 通知、数据库提交和两端内容一致性需另行验证。
- 测试期间建议让页面保持前台。浏览器后台节流和休眠会影响计时。下载 512 KiB 连测 100 次约消耗 50 MiB，每个外部节点均会产生独立流量。

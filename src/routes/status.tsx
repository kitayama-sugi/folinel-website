import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Copy, RefreshCw } from "lucide-react";
import { useState } from "react";
import {
  useConfig,
  useHealth,
  base,
  targets,
  keys,
  type Target,
} from "../features/status/probes";
import { Network } from "../features/status/Network";
import { Stream, initial } from "../features/status/Stream";
import { BrandLogo } from "../components/BrandLogo";
import { Button } from "../components/button";
import { ThemeToggle } from "../components/ThemeToggle";
export const Route = createFileRoute("/status")({
  head: () => ({ meta: [{ title: "服务状态与网络诊断 · Lateron" }] }),
  component: StatusPage,
});
const url = (key: Target) => `https://api.whispera.ink${base}/${key}`;
function StatusPage() {
  const config = useConfig(),
    health = useHealth(Boolean(config.data?.page));
  const [stream, setStream] = useState(initial);
  const [copied, setCopied] = useState("");
  const visible = config.data?.page !== false;
  // 短时断网也要保留失败样本，已有的测试窗口以最后确认的截止时间为准。
  const enabled = Boolean(
    config.data?.enabled &&
    config.data.activeUntil &&
    Date.parse(config.data.activeUntil) > Date.now(),
  );
  const current = health.error ? undefined : health.data;
  async function copy(key: Target) {
    try {
      await navigator.clipboard.writeText(url(key));
      setCopied(key);
    } catch {
      setCopied("error");
    }
  }
  return (
    <main className="dashboard">
      <header className="status-header">
        <BrandLogo size="status" />
        <div className="nav-actions">
          <ThemeToggle />
          <Link to="/" className="back-home">
            <ArrowLeft size={16} />
            回到首页
          </Link>
        </div>
      </header>
      {!visible ? (
        <h1>服务状态页已关闭</h1>
      ) : (
        <>
          <section className="diagnostic">
            <div className="heading">
              <h1>服务状态</h1>
              <Button
                variant="outline"
                disabled={config.isFetching || health.isFetching}
                onClick={() => {
                  void config.refetch();
                  void health.refetch();
                }}
              >
                <RefreshCw size={15} />
                刷新
              </Button>
            </div>
            <p>
              页面每 30
              秒更新一次进程检查结果。下方测速反映当前浏览器的网络体验。
            </p>
            <div className="services">
              {(["api", "sync"] as const).map((key) => (
                <div key={key}>
                  <b>{key === "api" ? "账号服务" : "内容同步服务"}</b>
                  <span className={current?.[key] ? "good" : ""}>
                    {!current
                      ? health.error || config.error
                        ? "无法确认"
                        : "检查中…"
                      : current[key]
                        ? "运行正常"
                        : "暂不可达"}
                  </span>
                </div>
              ))}
            </div>
            <div className="banner" role="status">
              {config.error
                ? "暂时无法更新诊断设置，已有测试沿用上次确认的截止时间。"
                : !config.data
                  ? "正在获取诊断设置…"
                  : enabled
                    ? `本次测试开放至 ${new Date(config.data.activeUntil!).toLocaleString("zh-CN")}（本地时间）`
                    : "主动测试暂未开放。管理员可在后台开启限时测试。"}
            </div>
          </section>
          <Network enabled={enabled} stream={stream} />
          <Stream
            enabled={enabled && Boolean(config.data?.sse)}
            stats={stream}
            update={setStream}
          />
          <section className="diagnostic">
            <h2>第三方测速地址</h2>
            <p>
              复制到 ITDOG 等工具进行 HTTP GET
              测试。建议优先使用小响应，高频下载会消耗额外流量。网关和同步请求都包含诊断权限检查耗时。
            </p>
            {keys
              .filter((key) => key !== "upload")
              .map((key) => (
                <div className="endpoint" key={key}>
                  <b>{targets[key]}</b>
                  <code>{url(key)}</code>
                  <Button
                    variant="outline"
                    onClick={() => copy(key)}
                    aria-label={`复制${targets[key]}地址`}
                  >
                    <Copy size={15} />
                    {copied === key ? "已复制" : "复制"}
                  </Button>
                </div>
              ))}
            {copied === "error" && <p role="alert">请选中地址手动复制。</p>}
          </section>
        </>
      )}
    </main>
  );
}

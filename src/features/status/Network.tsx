import { lazy, Suspense, useState, useEffect, useRef, useMemo } from "react";
import { Play, Square, Download } from "lucide-react";
import { Button } from "../../components/button";
import {
  keys,
  targets,
  measure,
  delay,
  summarize,
  type Target,
  type Sample,
} from "./probes";
import type { StreamStats } from "./Stream";
const LatencyChart = lazy(() => import("./LatencyChart"));
export function Network({
  enabled,
  stream,
}: {
  enabled: boolean;
  stream: StreamStats;
}) {
  const [target, setTarget] = useState<Target>("sync"),
    [count, setCount] = useState(100),
    [interval, setIntervalSeconds] = useState(1);
  const [running, setRunning] = useState(false);
  const [samples, setSamples] = useState<Sample[]>([]);
  const current = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!enabled) current.current?.abort();
    return () => current.current?.abort();
  }, [enabled]);
  async function start() {
    if (!enabled || current.current) return;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setRunning(true);
    setSamples([]);
    try {
      for (let i = 1; !signal.aborted; i++) {
        const sample = await measure(target, signal);
        if (signal.aborted) break;
        setSamples((previous) => [...previous, sample]);
        if (i === count || sample.error === "HTTP 429") break;
        await delay(interval * 1000, signal);
      }
    } finally {
      current.current = null;
      setRunning(false);
    }
  }
  const stats = useMemo(() => summarize(samples), [samples]),
    last = samples.at(-1);
  function exportReport() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              generatedAt: new Date().toISOString(),
              target,
              intervalSeconds: interval,
              stats,
              samples,
              stream,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `folinel-${Date.now()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="diagnostic" id="network">
      <div className="heading">
        <h2>持续测速</h2>
        <Button
          variant="outline"
          onClick={exportReport}
          disabled={!samples.length && !stream.started}
        >
          <Download size={16} />
          导出报告
        </Button>
      </div>
      <p>
        从发出请求到读完响应计为一次，按所选间隔继续。请求超时为 10
        秒，失败率不等同于网络丢包率。
      </p>
      <div className="controls">
        <fieldset disabled={running} className="contents">
          <label>
            检测目标
            <select
              value={target}
              onChange={(e) => {
                setTarget(e.target.value as Target);
                setSamples([]);
              }}
            >
              {keys.map((k) => (
                <option key={k} value={k}>
                  {targets[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            请求次数
            <select
              value={count}
              onChange={(e) => {
                setCount(Number(e.target.value));
                setSamples([]);
              }}
            >
              {[10, 50, 100, 0].map((n) => (
                <option key={n} value={n}>
                  {n ? `${n} 次` : "持续"}
                </option>
              ))}
            </select>
          </label>
          <label>
            请求间隔
            <select
              value={interval}
              onChange={(e) => {
                setIntervalSeconds(Number(e.target.value));
                setSamples([]);
              }}
            >
              {[1, 5, 10, 30].map((n) => (
                <option key={n} value={n}>
                  {n} 秒
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        {running ? (
          <Button variant="stop" onClick={() => current.current?.abort()}>
            <Square size={15} />
            停止测试
          </Button>
        ) : (
          <Button onClick={start} disabled={!enabled}>
            <Play size={15} />
            开始测试
          </Button>
        )}
      </div>
      <div className="readings">
        {[
          ["已测次数", `${samples.length}${count ? " / " + count : ""}`],
          ["平均耗时", stats.average === null ? "—" : stats.average + " ms"],
          ["P95 耗时", stats.p95 === null ? "—" : stats.p95 + " ms"],
          [
            "请求失败率",
            stats.failureRate === null ? "—" : stats.failureRate + "%",
          ],
        ].map(([label, value]) => (
          <div key={label}>
            {label}
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="chart">
        <div className="heading">
          <b>{targets[target]} · 最近 100 次</b>
          <span>{last?.error ?? (last ? `${last.ms} ms` : "等待测试")}</span>
        </div>
        {last?.error === "HTTP 429" && (
          <p>请求已达上限，测试已停止，请稍后再试。</p>
        )}
        {samples.length ? (
          <Suspense fallback={<div className="h-56">正在加载图表…</div>}>
            <LatencyChart samples={samples} />
          </Suspense>
        ) : (
          <div className="empty-chart">开始测试后显示响应时间曲线</div>
        )}
      </div>
    </section>
  );
}

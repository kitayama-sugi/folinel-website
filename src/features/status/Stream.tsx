import {
  useRef,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { createParser } from "eventsource-parser";
import { Radio } from "lucide-react";
import { Button } from "../../components/button";
import { base, requestOptions, delay, post } from "./probes";
export const initial = {
  started: 0,
  seconds: 0,
  heartbeats: 0,
  received: 0,
  sent: 0,
  interruptions: 0,
  reconnections: 0,
  maxGap: 0,
  roundTrip: null as number | null,
};
export type StreamStats = typeof initial;
export function Stream({
  enabled,
  stats,
  update,
}: {
  enabled: boolean;
  stats: StreamStats;
  update: Dispatch<SetStateAction<StreamStats>>;
}) {
  const [status, setStatus] = useState("未连接"),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [notice, setNotice] = useState("");
  const root = useRef<AbortController | null>(null);
  const key = useRef(""),
    pending = useRef("");
  const sentAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function clearPending() {
    pending.current = "";
    clearTimeout(timer.current);
  }
  useEffect(() => {
    if (!enabled) root.current?.abort();
    return () => {
      root.current?.abort();
      clearPending();
    };
  }, [enabled]);
  async function connect() {
    if (!enabled || root.current) return;
    const session = new AbortController();
    root.current = session;
    setBusy(true);
    setNotice("");
    update({ ...initial, started: Date.now() });
    const start = performance.now();
    const clock = setInterval(
      () =>
        update((s) => ({
          ...s,
          seconds: Math.floor((performance.now() - start) / 1000),
        })),
      1000,
    );
    let attempts = 0,
      opened = false,
      final = "已停止";
    try {
      while (!session.signal.aborted) {
        const connection = new AbortController(),
          signal = AbortSignal.any([session.signal, connection.signal]);
        let last = performance.now();
        let watchdog = setTimeout(() => connection.abort(), 15000);
        setStatus(attempts ? "正在重连" : "正在连接");
        try {
          const res = await fetch(`${base}/events`, {
            ...requestOptions,
            signal,
            headers: { Accept: "text/event-stream" },
          });
          if (res.status === 503 || res.status === 429) {
            final = res.status === 429 ? "连接已达上限" : "测试已关闭";
            break;
          }
          if (
            !res.ok ||
            !res.body ||
            !res.headers.get("content-type")?.startsWith("text/event-stream")
          )
            throw Error();
          const parser = createParser({
            maxBufferSize: 4096,
            onComment(value) {
              if (value.trim() === "keepalive")
                update((s) => ({ ...s, heartbeats: s.heartbeats + 1 }));
            },
            onEvent({ event, data }) {
              if (event === "connected") {
                key.current = data;
                setReady(true);
                setStatus("已连接");
                attempts = 0;
                if (opened)
                  update((s) => ({ ...s, reconnections: s.reconnections + 1 }));
                opened = true;
              } else if (event === "probe" && data === pending.current) {
                const roundTrip = Math.round(
                  performance.now() - sentAt.current,
                );
                clearPending();
                setNotice(`通知已收到，往返 ${roundTrip} ms`);
                update((s) => ({ ...s, received: s.received + 1, roundTrip }));
              }
            },
          });
          const reader = res.body.getReader(),
            decoder = new TextDecoder();
          while (!signal.aborted) {
            const { done, value } = await reader.read();
            if (done) break;
            const now = performance.now(),
              gap = now - last;
            last = now;
            clearTimeout(watchdog);
            watchdog = setTimeout(() => {
              update((s) => ({
                ...s,
                maxGap: Math.max(
                  s.maxGap,
                  Math.round(performance.now() - last),
                ),
              }));
              connection.abort();
            }, 90000);
            update((s) => ({
              ...s,
              maxGap: Math.max(s.maxGap, Math.round(gap)),
            }));
            parser.feed(decoder.decode(value, { stream: true }));
          }
        } catch {
          if (session.signal.aborted) break;
        } finally {
          connection.abort();
          clearTimeout(watchdog);
          key.current = "";
          setReady(false);
          if (pending.current) setNotice("未收到回执，连接已断开");
          clearPending();
        }
        if (session.signal.aborted) break;
        update((s) => ({ ...s, interruptions: s.interruptions + 1 }));
        setStatus("连接中断，等待重试");
        await delay(Math.min(30000, 1000 * 2 ** attempts++), session.signal);
      }
    } finally {
      clearInterval(clock);
      root.current = null;
      setStatus(final);
      setBusy(false);
    }
  }
  async function send() {
    const session = root.current;
    if (!session || !key.current || pending.current) return;
    const id = crypto.randomUUID();
    pending.current = id;
    sentAt.current = performance.now();
    update((s) => ({ ...s, sent: s.sent + 1 }));
    setNotice("等待回执…");
    timer.current = setTimeout(() => {
      clearPending();
      setNotice("10 秒内未收到回执");
    }, 10000);
    try {
      const response = await fetch(`${base}/notify`, {
        ...requestOptions,
        ...post({ key: key.current, id }),
        signal: AbortSignal.any([session.signal, AbortSignal.timeout(10000)]),
      });
      if (!response.ok) throw Error();
    } catch {
      if (pending.current === id) {
        clearPending();
        setNotice("发送失败");
      }
    }
  }
  return (
    <section className="diagnostic">
      <div className="heading">
        <h2>SSE 实时通知</h2>
        <span role="status">{enabled ? status : "未开放"}</span>
      </div>
      <p>
        独立诊断流每 25 秒发送心跳，静默 90
        秒后自动重连。可以向当前连接发送一条测试通知，测量往返时间。
      </p>
      <div className="flex flex-wrap gap-3 my-6">
        <Button
          disabled={!enabled}
          onClick={busy ? () => root.current?.abort() : connect}
          variant={busy ? "stop" : "primary"}
        >
          <Radio size={17} />
          {busy ? "断开连接" : "建立测试连接"}
        </Button>
        <Button
          variant="outline"
          disabled={!ready || !enabled || notice === "等待回执…"}
          onClick={send}
        >
          发送测试通知
        </Button>
        <span className="self-center" role="status">
          {notice}
        </span>
      </div>
      <div className="readings">
        {[
          ["测试时长", `${stats.seconds} 秒`],
          ["收到心跳", stats.heartbeats],
          ["通知收到 / 发出", `${stats.received} / ${stats.sent}`],
          ["中断 / 重连", `${stats.interruptions} / ${stats.reconnections}`],
        ].map(([key, value]) => (
          <div key={key}>
            {key}
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <p>
        最长数据间隔 {stats.maxGap ? `${stats.maxGap / 1000} 秒` : "—"}
        。测试不读写账号内容，结果不代表文章已同步。
      </p>
    </section>
  );
}

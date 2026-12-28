import { useEffect, useState } from "react";
import { SITE_SLOTS } from "../../lib/slots";
import { fetchSiteNotice } from "./api";
import { isSiteNoticeActive, type SiteNotice } from "./model";
import { nextNoticeBoundaryDelay } from "./timing";

export function useSiteNotice(
  endpoint: string | null = SITE_SLOTS.endpoints.notice,
) {
  // 公共布局只挂载一份公告；这一个只读请求不应让所有静态页面加载查询库。
  const [result, setResult] = useState<{
    endpoint: string;
    data: SiteNotice | null;
  }>();
  const data = result?.endpoint === endpoint ? result.data : undefined;
  useEffect(() => {
    if (!endpoint) return;
    let disposed = false;
    let controller: AbortController | undefined;
    const refresh = async () => {
      if (disposed || controller || document.visibilityState === "hidden")
        return;
      const pending = new AbortController();
      controller = pending;
      try {
        const notice = await fetchSiteNotice(endpoint, pending.signal);
        if (!disposed) setResult({ endpoint, data: notice });
      } catch {
        // 传输层只记录脱敏错误；保留上一份公告并继续遵守结束时间，不伪造内容。
      } finally {
        controller = undefined;
      }
    };
    const visible = () => {
      void refresh();
    };
    void refresh();
    const poll = setInterval(visible, 60_000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      disposed = true;
      clearInterval(poll);
      document.removeEventListener("visibilitychange", visible);
      controller?.abort();
    };
  }, [endpoint]);

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update() {
      if (timer !== undefined) clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const delay = nextNoticeBoundaryDelay(data, time);
      if (delay !== null) timer = setTimeout(update, delay);
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [data]);
  return {
    data,
    isPending: Boolean(endpoint) && data === undefined,
    activeNotice: endpoint && isSiteNoticeActive(data, now) ? data : null,
  };
}

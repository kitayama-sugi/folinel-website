import type { ReleaseState } from "./presentation";
import * as m from "../../paraglide/messages.js";

export function DownloadStatus({
  state,
  fetching,
  onRefresh,
}: {
  state: ReleaseState;
  fetching: boolean;
  onRefresh: () => void;
}) {
  const messages = {
    loading: m.download_loading(),
    error: m.download_failed(),
    stale: m.download_stale(),
    refreshing: m.download_refreshing(),
    empty: m.download_empty(),
    unconfigured: m.download_unconfigured(),
    ready: m.download_choose_platform(),
  };
  return (
    <div className="container download-status" data-state={state}>
      <p>
        <output aria-live="polite" aria-atomic="true">
          {messages[state]}
        </output>
      </p>
      {state !== "unconfigured" && (
        <button
          type="button"
          className="cta-secondary cta-sm"
          disabled={fetching || state === "loading"}
          onClick={onRefresh}
        >
          {state === "error" || state === "stale"
            ? m.download_retry()
            : m.download_refresh()}
        </button>
      )}
    </div>
  );
}

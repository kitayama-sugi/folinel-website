import { Check, Copy } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import * as m from "../../paraglide/messages.js";

export function CopyButton({
  value,
  label,
  copiedLabel,
  className,
}: {
  value: string;
  label: string;
  copiedLabel: string;
  className: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const lifecycle = useRef({
    mounted: true,
    generation: 0,
    timer: null as ReturnType<typeof setTimeout> | null,
  });
  const messageId = useId();
  useEffect(() => {
    const state = lifecycle.current;
    state.mounted = true;
    return () => {
      state.mounted = false;
      state.generation++;
      if (state.timer !== null) clearTimeout(state.timer);
    };
  }, []);
  async function copy() {
    const state = lifecycle.current;
    const id = ++state.generation;
    if (state.timer !== null) clearTimeout(state.timer);
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      if (!state.mounted || id !== state.generation) return;
      setStatus("copied");
      state.timer = setTimeout(() => setStatus("idle"), 2000);
    } catch {
      if (state.mounted && id === state.generation) setStatus("failed");
    }
  }
  return (
    <span className="copy-control">
      <button
        type="button"
        className={className}
        aria-describedby={messageId}
        onClick={() => void copy()}
      >
        {status === "copied" ? (
          <Check size={13} aria-hidden="true" />
        ) : (
          <Copy size={13} aria-hidden="true" />
        )}
        <span>{status === "copied" ? copiedLabel : label}</span>
      </button>
      <output
        id={messageId}
        aria-live="polite"
        aria-atomic="true"
        className={status === "failed" ? "copy-feedback" : "sr-only"}
      >
        {status === "failed"
          ? m.copy_failure()
          : status === "copied"
            ? copiedLabel
            : ""}
      </output>
    </span>
  );
}

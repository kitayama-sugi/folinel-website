import { PanelLeft, X } from "lucide-react";
import { useEffect, useRef } from "react";
import * as m from "../../paraglide/messages.js";
import { AiSidebar } from "./workspace/AiSidebar";
import { AiThread } from "./workspace/AiThread";
import { AiComposer } from "./workspace/AiComposer";
import { useAiConversation } from "./workspace/useAiConversation";
import { useAiViewport } from "./workspace/useAiViewport";
import { useModalFocus } from "./useModalFocus";

export {
  resolveAiViewportState,
  type AiViewportMetrics,
  type AiViewportSnapshot,
  type AiViewportState,
} from "./workspace/useAiViewport";

export interface ReaderAiWorkspaceProps {
  articleId: string;
  articleTitle: string;
  articleMarkdown: string;
  initialQuote?: string;
  onCopyText: (text: string) => Promise<boolean>;
  onClose: () => void;
}

export function ReaderAiWorkspace({
  articleId,
  articleTitle,
  articleMarkdown,
  initialQuote = "",
  onCopyText,
  onClose,
}: ReaderAiWorkspaceProps) {
  const { sidebar, thread, composer } = useAiConversation({
    articleId,
    articleTitle,
    articleMarkdown,
    initialQuote,
  });
  const { sidebarOpen, setSidebarOpen } = sidebar;
  const { currentMessages, isStreaming, updatedAt } = thread;
  const { input } = composer;
  const { workspaceRef, frameRef, threadScrollRef } = useAiViewport();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useModalFocus(onClose, workspaceRef);

  // Scroll only the internal thread container (never scrollIntoView on the window).
  useEffect(() => {
    const container = threadScrollRef.current;
    if (!container || currentMessages.length === 0) return;
    container.scrollTop = container.scrollHeight;
  }, [currentMessages.length, isStreaming, updatedAt, threadScrollRef]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!input) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [input]);

  return (
    <div
      ref={workspaceRef}
      className="ai-workspace"
      role="dialog"
      tabIndex={-1}
      aria-modal="true"
      aria-label={m.reader_ai_panel_title()}
      onContextMenu={(event) => event.stopPropagation()}
    >
      <div ref={frameRef} className="ai-workspace-frame">
        <AiSidebar {...sidebar} />

        <section className="ai-stage">
          <header className="ai-topbar">
            <div className="ai-topbar-left">
              {!sidebarOpen && (
                <button
                  type="button"
                  className="ai-icon-btn"
                  onClick={() => setSidebarOpen(true)}
                  title={m.reader_ai_history()}
                  aria-label={m.reader_ai_history()}
                >
                  <PanelLeft size={17} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="ai-topbar-right">
              <button
                type="button"
                className="ai-icon-btn"
                onClick={onClose}
                title={m.reader_ai_close()}
                aria-label={m.reader_ai_close()}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </header>

          <AiThread
            {...thread}
            threadScrollRef={threadScrollRef}
            onCopyText={onCopyText}
          />
          <AiComposer {...composer} textareaRef={textareaRef} />
        </section>
      </div>
    </div>
  );
}

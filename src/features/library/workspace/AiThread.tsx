import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  RotateCw,
  Sparkles,
} from "lucide-react";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type RefObject,
} from "react";
import * as m from "../../../paraglide/messages.js";
import { renderAiMarkdown } from "../ai/markdown";
import type { AiConversationState } from "./useAiConversation";

const MessageMarkdown = memo(function MessageMarkdown({
  content,
  streaming,
}: {
  content: string;
  streaming: boolean;
}) {
  const html = useMemo(
    () => ({ __html: renderAiMarkdown(content) }),
    [content],
  );
  return (
    <div
      className={`ai-md ${streaming ? "is-streaming" : ""}`}
      dangerouslySetInnerHTML={html}
    />
  );
});

export function AiThread({
  currentMessages,
  currentQuote,
  currentArticleTitle,
  isStreaming,
  sendPrompt,
  handleRegenerate,
  onCopyText,
  threadScrollRef,
}: Omit<AiConversationState["thread"], "updatedAt"> & {
  onCopyText: (text: string) => Promise<boolean>;
  threadScrollRef: RefObject<HTMLDivElement | null>;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quoteExpanded, setQuoteExpanded] = useState(true);
  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 1400);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const handleCopy = useCallback(
    async (id: string, text: string) => {
      const ok = await onCopyText(text);
      if (ok) setCopiedId(id);
    },
    [onCopyText],
  );

  const quickActions = useMemo(
    () => [
      {
        id: "explain",
        title: m.reader_ai_explain(),
        prompt: currentQuote
          ? `${m.reader_ai_explain()}，结合文章上下文讲清楚核心含义与背景。`
          : `请帮我梳理《${currentArticleTitle}》的核心论点与背景脉络。`,
      },
      {
        id: "translate",
        title: m.reader_ai_translate(),
        prompt: currentQuote
          ? `请将这段引用准确流畅地翻译成中文（如果原本是中文，则翻译成地道英文）。`
          : `请用简洁流畅的语言概括《${currentArticleTitle}》的关键内容。`,
      },
      {
        id: "summarize",
        title: m.reader_ai_summarize(),
        prompt: currentQuote
          ? `请把这段内容提炼成 3 条清晰的核心要点。`
          : `请将《${currentArticleTitle}》提炼成 3 条核心要点。`,
      },
      {
        id: "extend",
        title: m.reader_ai_extend(),
        prompt: currentQuote
          ? `请对这段观点给出批判性视角与 2 个延伸思考问题。`
          : `请分析《${currentArticleTitle}》观点的潜在局限并提出 2 个延伸思考问题。`,
      },
    ],
    [currentArticleTitle, currentQuote],
  );

  return (
    <div className="ai-thread-scroll" ref={threadScrollRef}>
      <div className="ai-thread-inner">
        {currentQuote && (
          <div className="ai-quote-card">
            <button
              type="button"
              className="ai-quote-toggle"
              aria-expanded={quoteExpanded}
              onClick={() => setQuoteExpanded((open) => !open)}
            >
              {quoteExpanded ? (
                <ChevronDown size={14} aria-hidden="true" />
              ) : (
                <ChevronRight size={14} aria-hidden="true" />
              )}
              <span>{m.reader_ai_quote_label()}</span>
            </button>
            {quoteExpanded && (
              <blockquote className="ai-quote-card-body">
                {currentQuote}
              </blockquote>
            )}
          </div>
        )}

        {currentMessages.length === 0 ? (
          <div className="ai-welcome">
            <h2>{m.reader_ai_welcome_title()}</h2>
            <div className="ai-quick-chips">
              {quickActions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="ai-quick-chip"
                  onClick={() => void sendPrompt(item.prompt)}
                >
                  {item.title}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="ai-messages">
            {currentMessages.map((msg, index) => {
              const isLast = index === currentMessages.length - 1;
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="ai-msg ai-msg-user">
                    <div className="ai-user-bubble">{msg.content}</div>
                  </div>
                );
              }
              const streamingThis = isStreaming && isLast;
              return (
                <article
                  key={msg.id}
                  className={`ai-msg ai-msg-assistant ${msg.error ? "is-error" : ""}`}
                >
                  {msg.reasoning && (
                    <details className="ai-reasoning-box" open={streamingThis}>
                      <summary>
                        <Sparkles size={12} aria-hidden="true" />
                        <span>{m.reader_ai_thinking()}</span>
                      </summary>
                      <div className="ai-reasoning-body">{msg.reasoning}</div>
                    </details>
                  )}

                  {msg.error ? (
                    <div className="ai-error-callout">
                      <AlertCircle size={15} aria-hidden="true" />
                      <div className="ai-error-callout-body">
                        <p>{msg.content}</p>
                        <button
                          type="button"
                          className="ai-mini-btn"
                          onClick={() => void handleRegenerate()}
                        >
                          <RotateCw size={12} aria-hidden="true" />
                          <span>{m.reader_ai_regenerate()}</span>
                        </button>
                      </div>
                    </div>
                  ) : msg.content ? (
                    <MessageMarkdown
                      content={msg.content}
                      streaming={streamingThis}
                    />
                  ) : (
                    <div
                      className="ai-typing-dots"
                      aria-label={m.reader_ai_generating()}
                    >
                      <span />
                      <span />
                      <span />
                    </div>
                  )}

                  {!streamingThis && !msg.error && msg.content && (
                    <div className="ai-msg-actions">
                      <button
                        type="button"
                        className="ai-mini-btn"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                      >
                        {copiedId === msg.id ? (
                          <Check size={12} aria-hidden="true" />
                        ) : (
                          <Copy size={12} aria-hidden="true" />
                        )}
                        <span>
                          {copiedId === msg.id
                            ? m.reader_ai_copied()
                            : m.reader_ai_copy_message()}
                        </span>
                      </button>
                      {isLast && (
                        <button
                          type="button"
                          className="ai-mini-btn"
                          onClick={() => void handleRegenerate()}
                        >
                          <RotateCw size={12} aria-hidden="true" />
                          <span>{m.reader_ai_regenerate()}</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

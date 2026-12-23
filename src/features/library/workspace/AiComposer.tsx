import { ArrowUp, Square } from "lucide-react";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import * as m from "../../../paraglide/messages.js";
import type { AiConversationState } from "./useAiConversation";

export function AiComposer({
  historyFailed,
  input,
  setInput,
  unconfiguredNotice,
  setUnconfiguredNotice,
  configReady,
  currentQuote,
  isStreaming,
  stopGeneration,
  sendPrompt,
  textareaRef,
}: AiConversationState["composer"] & {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const handleComposerKeyDown = (
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendPrompt(input);
    }
  };

  return (
    <footer className="ai-composer-dock">
      {historyFailed && (
        <p role="alert" className="ai-composer-notice">
          {m.reader_ai_history_failed()}
        </p>
      )}
      {unconfiguredNotice && !configReady && (
        <p className="ai-composer-notice" role="status">
          {m.reader_ai_config_in_settings()}
        </p>
      )}
      <div className="ai-composer-shell">
        <textarea
          ref={textareaRef}
          aria-label={m.reader_ai_input_placeholder()}
          rows={1}
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            if (unconfiguredNotice) setUnconfiguredNotice(false);
          }}
          onKeyDown={handleComposerKeyDown}
          placeholder={
            currentQuote
              ? m.reader_ai_input_placeholder()
              : m.reader_ai_input_placeholder_article()
          }
        />
        {isStreaming ? (
          <button
            type="button"
            className="ai-send-btn is-stop"
            onClick={stopGeneration}
            title={m.reader_ai_stop()}
            aria-label={m.reader_ai_stop()}
          >
            <Square size={13} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="ai-send-btn"
            disabled={!input.trim()}
            onClick={() => void sendPrompt(input)}
            title={m.reader_ai_send()}
            aria-label={m.reader_ai_send()}
          >
            <ArrowUp size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </footer>
  );
}

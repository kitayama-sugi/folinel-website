import { PanelLeft, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import * as m from "../../../paraglide/messages.js";
import type { AiConversationState } from "./useAiConversation";

function formatRelativeTime(timestamp: number): string {
  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return m.reader_ai_just_now();
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}-${day}`;
}

export function AiSidebar({
  history,
  activeId,
  sidebarOpen,
  setSidebarOpen,
  startNewChat,
  selectHistoryItem,
  handleDeleteConversation,
  handleClearHistory,
}: AiConversationState["sidebar"]) {
  const [historySearch, setHistorySearch] = useState("");
  const filteredHistory = useMemo(() => {
    const keyword = historySearch.trim().toLowerCase();
    if (!keyword) return history;
    return history.filter(
      (item) =>
        item.title.toLowerCase().includes(keyword) ||
        item.quote.toLowerCase().includes(keyword) ||
        item.articleTitle.toLowerCase().includes(keyword),
    );
  }, [history, historySearch]);

  return (
    <>
      {sidebarOpen && (
        <div
          className="ai-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        inert={!sidebarOpen}
        className={`ai-sidebar ${sidebarOpen ? "is-open" : ""}`}
      >
        <div className="ai-sidebar-head">
          <button
            type="button"
            className="ai-icon-btn"
            onClick={() => setSidebarOpen(false)}
            title={m.reader_ai_history()}
            aria-label={m.reader_ai_history()}
          >
            <PanelLeft size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="ai-sidebar-actions">
          <button
            type="button"
            className="ai-new-chat-btn"
            onClick={() => startNewChat(false)}
          >
            <Plus size={15} aria-hidden="true" />
            <span>{m.reader_ai_new_chat()}</span>
          </button>

          {history.length > 3 && (
            <div className="ai-history-search">
              <Search size={13} aria-hidden="true" />
              <input
                type="search"
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                placeholder={m.reader_ai_history_search()}
                aria-label={m.reader_ai_history_search()}
              />
            </div>
          )}
        </div>

        <div className="ai-history-list">
          {filteredHistory.length === 0 ? (
            <div className="ai-history-empty">
              <span>{m.reader_ai_history_empty()}</span>
            </div>
          ) : (
            filteredHistory.map((item) => {
              const active = item.id === activeId;
              return (
                <div
                  key={item.id}
                  className={`ai-history-item ${active ? "is-active" : ""}`}
                >
                  <button
                    type="button"
                    className="ai-history-item-btn"
                    onClick={() => selectHistoryItem(item.id)}
                  >
                    <span className="ai-history-item-title">
                      {item.title || m.reader_ai_new_chat()}
                    </span>
                    <span className="ai-history-item-time">
                      {formatRelativeTime(item.updatedAt)}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="ai-history-delete"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleDeleteConversation(item.id);
                    }}
                    title={m.reader_ai_history_delete()}
                    aria-label={m.reader_ai_history_delete()}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {history.length > 0 && (
          <div className="ai-sidebar-foot">
            <button
              type="button"
              className="ai-history-clear-btn"
              onClick={handleClearHistory}
            >
              <span>{m.reader_ai_history_clear()}</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

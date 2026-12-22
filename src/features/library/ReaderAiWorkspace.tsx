import {
  AlertCircle,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  PanelLeft,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import * as m from "../../paraglide/messages.js";
import {
  buildReaderSystemPrompt,
  createAiId,
  deleteAiConversation,
  deriveConversationTitle,
  isAiConfigReady,
  readAiConfig,
  readAiHistory,
  renderAiMarkdown,
  streamAiCompletion,
  upsertAiConversation,
  writeAiHistory,
  type AiChatMessage,
  type AiConfig,
  type AiConversation,
} from "./ai";

export interface ReaderAiWorkspaceProps {
  articleId: string;
  articleTitle: string;
  articleMarkdown: string;
  initialQuote?: string;
  onCopyText: (text: string) => Promise<boolean>;
  onClose: () => void;
}
export interface AiViewportMetrics {
  layoutHeight: number;
  viewportHeight: number;
  offsetTop: number;
  viewportWidth: number;
}

export interface AiViewportSnapshot {
  layoutHeight: number;
  frameHeight: number;
  width: number;
  baseHeight: number;
  isKeyboardOpen: boolean;
}

export interface AiViewportState {
  height: number;
  offsetTop: number;
  isKeyboardOpen: boolean;
  shouldAnimate: boolean;
  shouldAnimateKeyboardClose: boolean;
  shouldAnimateComposerRise: boolean;
  isTransientCollapse: boolean;
  snapshot: AiViewportSnapshot;
}

const KEYBOARD_HEIGHT_THRESHOLD = 100;
const KEYBOARD_TRANSITION_THRESHOLD = 80;
const KEYBOARD_ANIMATION_MS = 280;
const COMPOSER_RISE_ANIMATION_MS = 300;
const TRANSIENT_COLLAPSE_SETTLE_MS = 120;

export function resolveAiViewportState(
  metrics: AiViewportMetrics,
  prev: AiViewportSnapshot | null,
): AiViewportState {
  const layoutHeight = Math.max(0, Math.round(metrics.layoutHeight));
  const viewportHeight = Math.max(0, Math.round(metrics.viewportHeight));
  const offsetTop = Math.max(0, Math.round(metrics.offsetTop));
  const width = Math.max(0, Math.round(metrics.viewportWidth));
  const height = viewportHeight > 0 ? viewportHeight : layoutHeight;

  const sameOrientation = prev !== null && Math.abs(width - prev.width) < 2;
  const baseHeight = sameOrientation
    ? Math.max(prev.baseHeight, layoutHeight, height)
    : Math.max(layoutHeight, height);

  // Some Android WebViews + third-party IMEs emit a 1-2 frame transient bogus
  // height (e.g. 656 -> 108 -> 406) on the first onComputeInsets pass before
  // settling on the true keyboard height. Deferring it keeps the composer from
  // flashing to the top of the screen.
  const minPlausibleHeight = Math.min(220, Math.round(baseHeight * 0.38));
  const isTransientCollapse =
    sameOrientation &&
    prev !== null &&
    prev.frameHeight > minPlausibleHeight &&
    height < minPlausibleHeight;

  const visualInset = Math.max(0, layoutHeight - height);
  const totalInset = Math.max(0, baseHeight - height);
  const isKeyboardOpen =
    visualInset >= KEYBOARD_HEIGHT_THRESHOLD ||
    totalInset >= KEYBOARD_HEIGHT_THRESHOLD + 20;

  const heightDelta = prev ? Math.abs(height - prev.frameHeight) : 0;
  const layoutDelta = prev ? Math.abs(layoutHeight - prev.layoutHeight) : 0;
  const layoutShrunk =
    sameOrientation &&
    prev !== null &&
    prev.layoutHeight - layoutHeight >= KEYBOARD_TRANSITION_THRESHOLD;
  const layoutGrew =
    sameOrientation &&
    prev !== null &&
    layoutHeight - prev.layoutHeight >= KEYBOARD_TRANSITION_THRESHOLD;

  // When Android adjustResize expands the WebView back to full height before
  // the native IME starts sliding down, animate frame height downward so the
  // composer rides down with the keyboard instead of vanishing behind it.
  const shouldAnimateKeyboardClose =
    sameOrientation &&
    !isTransientCollapse &&
    layoutGrew &&
    !isKeyboardOpen &&
    (prev?.isKeyboardOpen ?? false) &&
    (prev ? prev.frameHeight <= layoutHeight + 2 : false);

  // Animate frame height when visualViewport changes without layout resize
  // (iOS Safari / resizes-visual Chrome), or when adjustResize dismisses IME.
  const shouldAnimate =
    shouldAnimateKeyboardClose ||
    (sameOrientation &&
      !isTransientCollapse &&
      heightDelta >= KEYBOARD_TRANSITION_THRESHOLD &&
      layoutDelta < KEYBOARD_TRANSITION_THRESHOLD &&
      (prev ? prev.frameHeight <= layoutHeight + 2 : false));

  // When Android adjustResize shrinks the WebView window itself before the
  // native IME slide-in begins, hold the composer hidden until the keyboard
  // nears its resting height, then rise it gently into place.
  const shouldAnimateComposerRise =
    sameOrientation &&
    !isTransientCollapse &&
    layoutShrunk &&
    isKeyboardOpen &&
    !(prev?.isKeyboardOpen ?? false);

  return {
    height,
    offsetTop,
    isKeyboardOpen,
    shouldAnimate,
    shouldAnimateKeyboardClose,
    shouldAnimateComposerRise,
    isTransientCollapse,
    snapshot: {
      layoutHeight,
      frameHeight: height,
      width,
      baseHeight,
      isKeyboardOpen,
    },
  };
}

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

export function ReaderAiWorkspace({
  articleId,
  articleTitle,
  articleMarkdown,
  initialQuote = "",
  onCopyText,
  onClose,
}: ReaderAiWorkspaceProps) {
  const [config, setConfig] = useState<AiConfig>(() => readAiConfig());
  const [history, setHistory] = useState<AiConversation[]>(() =>
    readAiHistory(),
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftQuote, setDraftQuote] = useState<string>(initialQuote.trim());
  const [input, setInput] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 960 : true,
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quoteExpanded, setQuoteExpanded] = useState(true);
  const [unconfiguredNotice, setUnconfiguredNotice] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const historyRef = useRef(history);
  historyRef.current = history;

  const configReady = isAiConfigReady(config);

  const activeConversation = useMemo(
    () =>
      activeId ? (history.find((item) => item.id === activeId) ?? null) : null,
    [activeId, history],
  );

  const currentQuote = activeConversation
    ? activeConversation.quote
    : draftQuote;
  const currentArticleTitle = activeConversation
    ? activeConversation.articleTitle || articleTitle
    : articleTitle;
  const currentMessages = activeConversation?.messages ?? [];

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

  useEffect(() => {
    const syncConfig = () => {
      const latest = readAiConfig();
      setConfig(latest);
      if (isAiConfigReady(latest)) setUnconfiguredNotice(false);
    };
    window.addEventListener("lateron-ai-config-change", syncConfig);
    window.addEventListener("storage", syncConfig);
    return () => {
      window.removeEventListener("lateron-ai-config-change", syncConfig);
      window.removeEventListener("storage", syncConfig);
    };
  }, []);

  // Lock background scroll and disable smooth root scrolling so mobile input
  // focus does not trigger animated document scroll jumps behind the overlay.
  useEffect(() => {
    const htmlStyle = document.documentElement.style;
    const bodyStyle = document.body.style;
    const previousHtmlOverflow = htmlStyle.overflow;
    const previousHtmlScrollBehavior = htmlStyle.scrollBehavior;
    const previousBodyOverflow = bodyStyle.overflow;
    htmlStyle.overflow = "hidden";
    htmlStyle.scrollBehavior = "auto";
    bodyStyle.overflow = "hidden";
    return () => {
      htmlStyle.overflow = previousHtmlOverflow;
      htmlStyle.scrollBehavior = previousHtmlScrollBehavior;
      bodyStyle.overflow = previousBodyOverflow;
      abortRef.current?.abort();
    };
  }, []);

  // Keep the inner workspace frame synced with the visual viewport without
  // shrinking the full-screen backdrop or flashing ahead of the mobile keyboard.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const workspace = workspaceRef.current;
    const frame = frameRef.current;
    if (!workspace || !frame) return;

    let snapshot: AiViewportSnapshot | null = null;
    let rafId: number | null = null;
    let animTimer: number | null = null;
    let composerRiseTimer: number | null = null;
    let settleTimer: number | null = null;

    const clearAnimation = () => {
      if (animTimer !== null) {
        window.clearTimeout(animTimer);
        animTimer = null;
      }
      frame.classList.remove("is-viewport-animating", "is-viewport-closing");
    };

    const clearComposerRise = () => {
      if (composerRiseTimer !== null) {
        window.clearTimeout(composerRiseTimer);
        composerRiseTimer = null;
      }
      workspace.classList.remove("is-keyboard-entering");
    };

    const clearSettleTimer = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
    };

    const syncNow = (allowTransient = false) => {
      const vv = window.visualViewport;
      const metrics: AiViewportMetrics = {
        layoutHeight: window.innerHeight,
        viewportHeight: vv ? vv.height : window.innerHeight,
        offsetTop: vv ? vv.offsetTop : 0,
        viewportWidth: vv ? vv.width : window.innerWidth,
      };

      const prevSnapshot = snapshot;
      const next = resolveAiViewportState(metrics, prevSnapshot);

      if (next.isTransientCollapse && !allowTransient) {
        clearSettleTimer();
        settleTimer = window.setTimeout(() => {
          settleTimer = null;
          syncNow(true);
        }, TRANSIENT_COLLAPSE_SETTLE_MS);
        return;
      }

      clearSettleTimer();
      snapshot = next.snapshot;

      const thread = threadScrollRef.current;
      const wasNearBottom =
        thread !== null &&
        thread.scrollHeight - thread.scrollTop - thread.clientHeight < 48;

      const orientationChanged =
        prevSnapshot !== null &&
        Math.abs(next.snapshot.width - prevSnapshot.width) >= 2;
      const layoutShrunk =
        prevSnapshot !== null &&
        prevSnapshot.layoutHeight - next.snapshot.layoutHeight >=
          KEYBOARD_TRANSITION_THRESHOLD;

      if (orientationChanged || layoutShrunk) {
        clearAnimation();
      } else if (next.shouldAnimate) {
        frame.classList.add("is-viewport-animating");
        frame.classList.toggle(
          "is-viewport-closing",
          next.shouldAnimateKeyboardClose,
        );
        if (animTimer !== null) window.clearTimeout(animTimer);
        const keepBottom = wasNearBottom && next.isKeyboardOpen;
        animTimer = window.setTimeout(() => {
          animTimer = null;
          frame.classList.remove(
            "is-viewport-animating",
            "is-viewport-closing",
          );
          if (keepBottom && threadScrollRef.current) {
            threadScrollRef.current.scrollTop =
              threadScrollRef.current.scrollHeight;
          }
        }, KEYBOARD_ANIMATION_MS);
      } else if (animTimer === null) {
        frame.classList.remove("is-viewport-animating", "is-viewport-closing");
      }

      if (next.shouldAnimateComposerRise) {
        clearComposerRise();
        workspace.classList.add("is-keyboard-entering");
        composerRiseTimer = window.setTimeout(() => {
          composerRiseTimer = null;
          workspace.classList.remove("is-keyboard-entering");
        }, COMPOSER_RISE_ANIMATION_MS);
      } else if (!next.isKeyboardOpen || orientationChanged) {
        clearComposerRise();
      }

      workspace.style.setProperty(
        "--ai-backdrop-height",
        `${next.snapshot.baseHeight}px`,
      );
      frame.style.setProperty("--ai-vv-height", `${next.height}px`);
      frame.style.setProperty("--ai-vv-top", `${next.offsetTop}px`);
      workspace.classList.toggle("is-keyboard-open", next.isKeyboardOpen);

      if (
        wasNearBottom &&
        thread &&
        next.isKeyboardOpen &&
        !next.shouldAnimate
      ) {
        thread.scrollTop = thread.scrollHeight;
      }
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncNow();
      });
    };

    syncNow();

    const vv = window.visualViewport;
    vv?.addEventListener("resize", scheduleSync);
    vv?.addEventListener("scroll", scheduleSync);
    window.addEventListener("resize", scheduleSync);
    window.addEventListener("orientationchange", scheduleSync);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearAnimation();
      clearComposerRise();
      clearSettleTimer();
      vv?.removeEventListener("resize", scheduleSync);
      vv?.removeEventListener("scroll", scheduleSync);
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("orientationchange", scheduleSync);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 1400);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  // Scroll only the internal thread container (never scrollIntoView on the window).
  useEffect(() => {
    const container = threadScrollRef.current;
    if (!container || currentMessages.length === 0) return;
    container.scrollTop = container.scrollHeight;
  }, [currentMessages.length, isStreaming, activeConversation?.updatedAt]);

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

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const startNewChat = useCallback(
    (preserveQuote = false) => {
      stopGeneration();
      setActiveId(null);
      setDraftQuote(preserveQuote ? initialQuote.trim() : "");
      setInput("");
      setUnconfiguredNotice(false);
      if (typeof window !== "undefined" && window.innerWidth <= 960) {
        setSidebarOpen(false);
      }
    },
    [initialQuote, stopGeneration],
  );

  const selectHistoryItem = useCallback(
    (conversationId: string) => {
      stopGeneration();
      setActiveId(conversationId);
      setUnconfiguredNotice(false);
      if (typeof window !== "undefined" && window.innerWidth <= 960) {
        setSidebarOpen(false);
      }
    },
    [stopGeneration],
  );

  const handleDeleteConversation = useCallback(
    (conversationId: string) => {
      if (activeId === conversationId) {
        stopGeneration();
        setActiveId(null);
      }
      setHistory((prev) => deleteAiConversation(prev, conversationId));
    },
    [activeId, stopGeneration],
  );

  const handleClearHistory = useCallback(() => {
    stopGeneration();
    setActiveId(null);
    setHistory(writeAiHistory([]));
  }, [stopGeneration]);

  const runCompletion = useCallback(
    async (
      baseConversation: AiConversation,
      historyMessagesForApi: Array<{
        role: "user" | "assistant";
        content: string;
      }>,
    ) => {
      const assistantId = createAiId("msg");
      const now = Date.now();
      const placeholderAssistant: AiChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: now,
        model: config.model,
      };

      let workingConv: AiConversation = {
        ...baseConversation,
        messages: [...baseConversation.messages, placeholderAssistant],
        updatedAt: now,
      };
      setActiveId(workingConv.id);
      setHistory((prev) => upsertAiConversation(prev, workingConv));

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const systemPrompt = buildReaderSystemPrompt({
        articleTitle: workingConv.articleTitle || articleTitle,
        articleMarkdown:
          workingConv.articleId === articleId ? articleMarkdown : "",
        quote: workingConv.quote,
        customSystemPrompt: config.systemPrompt,
      });

      let accContent = "";
      let accReasoning = "";

      try {
        await streamAiCompletion({
          config,
          systemPrompt,
          messages: historyMessagesForApi,
          signal: controller.signal,
          onDelta: (delta) => {
            if (delta.content) accContent += delta.content;
            if (delta.reasoning) accReasoning += delta.reasoning;
            workingConv = {
              ...workingConv,
              messages: workingConv.messages.map((msg) =>
                msg.id === assistantId
                  ? {
                      ...msg,
                      content: accContent,
                      reasoning: accReasoning || undefined,
                    }
                  : msg,
              ),
              updatedAt: Date.now(),
            };
            setHistory((prev) => upsertAiConversation(prev, workingConv));
          },
        });
        if (!accContent && !accReasoning) {
          workingConv = {
            ...workingConv,
            messages: workingConv.messages.map((msg) =>
              msg.id === assistantId
                ? {
                    ...msg,
                    content: "(Empty response)",
                    error: true,
                  }
                : msg,
            ),
            updatedAt: Date.now(),
          };
          setHistory((prev) => upsertAiConversation(prev, workingConv));
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          const message =
            failure instanceof Error && failure.message
              ? failure.message
              : "Unknown error";
          workingConv = {
            ...workingConv,
            messages: workingConv.messages.map((msg) =>
              msg.id === assistantId
                ? {
                    ...msg,
                    content: accContent
                      ? `${accContent}\n\n---\n${m.reader_ai_error_prefix()}: ${message}`
                      : `${m.reader_ai_error_prefix()}: ${message}`,
                    reasoning: accReasoning || undefined,
                    error: true,
                  }
                : msg,
            ),
            updatedAt: Date.now(),
          };
          setHistory((prev) => upsertAiConversation(prev, workingConv));
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [articleId, articleMarkdown, articleTitle, config],
  );

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const prompt = rawText.trim();
      if (!prompt || isStreaming) return;

      const latestConfig = readAiConfig();
      setConfig(latestConfig);
      if (!isAiConfigReady(latestConfig)) {
        setInput(prompt);
        setUnconfiguredNotice(true);
        return;
      }

      setUnconfiguredNotice(false);
      setInput("");
      const now = Date.now();
      const userMessage: AiChatMessage = {
        id: createAiId("msg"),
        role: "user",
        content: prompt,
        createdAt: now,
      };

      const existing = activeId
        ? (historyRef.current.find((item) => item.id === activeId) ?? null)
        : null;

      const baseConversation: AiConversation = existing
        ? {
            ...existing,
            title:
              existing.messages.length === 0
                ? deriveConversationTitle(
                    prompt,
                    existing.quote,
                    existing.articleTitle,
                  )
                : existing.title,
            messages: [...existing.messages, userMessage],
            updatedAt: now,
          }
        : {
            id: createAiId("conv"),
            articleId,
            articleTitle,
            quote: draftQuote,
            title: deriveConversationTitle(prompt, draftQuote, articleTitle),
            messages: [userMessage],
            createdAt: now,
            updatedAt: now,
          };

      const apiMessages = baseConversation.messages
        .filter((msg) => !msg.error && msg.content.trim())
        .map((msg) => ({ role: msg.role, content: msg.content }));

      await runCompletion(baseConversation, apiMessages);
    },
    [activeId, articleId, articleTitle, draftQuote, isStreaming, runCompletion],
  );

  const handleRegenerate = useCallback(async () => {
    if (!activeConversation || isStreaming) return;
    const latestConfig = readAiConfig();
    setConfig(latestConfig);
    if (!isAiConfigReady(latestConfig)) {
      setUnconfiguredNotice(true);
      return;
    }
    const messages = [...activeConversation.messages];
    while (
      messages.length > 0 &&
      messages[messages.length - 1]?.role === "assistant"
    ) {
      messages.pop();
    }
    if (!messages.length) return;
    const baseConversation: AiConversation = {
      ...activeConversation,
      messages,
      updatedAt: Date.now(),
    };
    const apiMessages = messages
      .filter((msg) => !msg.error && msg.content.trim())
      .map((msg) => ({ role: msg.role, content: msg.content }));
    await runCompletion(baseConversation, apiMessages);
  }, [activeConversation, isStreaming, runCompletion]);

  const handleCopy = useCallback(
    async (id: string, text: string) => {
      const ok = await onCopyText(text);
      if (ok) setCopiedId(id);
    },
    [onCopyText],
  );

  const handleComposerKeyDown = (
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendPrompt(input);
    }
  };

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
    <div
      ref={workspaceRef}
      className="ai-workspace"
      role="dialog"
      aria-modal="true"
      aria-label={m.reader_ai_panel_title()}
      onContextMenu={(event) => event.stopPropagation()}
    >
      <div ref={frameRef} className="ai-workspace-frame">
        {sidebarOpen && (
          <div
            className="ai-sidebar-backdrop"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`ai-sidebar ${sidebarOpen ? "is-open" : ""}`}>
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

          <div className="ai-thread-scroll" ref={threadScrollRef}>
            <div className="ai-thread-inner">
              {currentQuote && (
                <div className="ai-quote-card">
                  <button
                    type="button"
                    className="ai-quote-toggle"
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
                          <details
                            className="ai-reasoning-box"
                            open={streamingThis}
                          >
                            <summary>
                              <Sparkles size={12} aria-hidden="true" />
                              <span>{m.reader_ai_thinking()}</span>
                            </summary>
                            <div className="ai-reasoning-body">
                              {msg.reasoning}
                            </div>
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
                          <div
                            className={`ai-md ${streamingThis ? "is-streaming" : ""}`}
                            dangerouslySetInnerHTML={{
                              __html: renderAiMarkdown(msg.content),
                            }}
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
                              onClick={() =>
                                void handleCopy(msg.id, msg.content)
                              }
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

          <footer className="ai-composer-dock">
            {unconfiguredNotice && !configReady && (
              <p className="ai-composer-notice" role="status">
                {m.reader_ai_config_in_settings()}
              </p>
            )}
            <div className="ai-composer-shell">
              <textarea
                ref={textareaRef}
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
        </section>
      </div>
    </div>
  );
}

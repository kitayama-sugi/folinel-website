import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as m from "../../../paraglide/messages.js";
import {
  AI_CONFIG_CHANGE_EVENT,
  buildReaderSystemPrompt,
  createAiId,
  deriveConversationTitle,
  isAiConfigReady,
  readAiConfig,
  streamAiCompletion,
  type AiChatMessage,
  type AiConfig,
  type AiConversation,
} from "../ai";
import { getVerifiedUserId } from "../../auth/session";
import { loadAiHistory, saveAiHistory } from "../ai/history";

export function useAiConversation({
  articleId,
  articleTitle,
  articleMarkdown,
  initialQuote = "",
}: {
  articleId: string;
  articleTitle: string;
  articleMarkdown: string;
  initialQuote?: string;
}) {
  const [owner] = useState(getVerifiedUserId);
  const [config, setConfig] = useState<AiConfig>(() => readAiConfig(owner));
  const historyReadable = useRef(true);
  const [history, setHistory] = useState<AiConversation[]>(() => {
    const result = loadAiHistory(owner);
    historyReadable.current = result.ok;
    return result.history;
  });
  const [historyFailed, setHistoryFailed] = useState(!historyReadable.current);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftQuote, setDraftQuote] = useState<string>(initialQuote.trim());
  const [input, setInput] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 960 : true,
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [unconfiguredNotice, setUnconfiguredNotice] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef(history);
  const historyTimer = useRef<number | null>(null);
  const updateHistory = useCallback((next: AiConversation[]) => {
    historyRef.current = next;
    setHistory(next);
  }, []);

  const persist = useCallback(
    (items: AiConversation[]) => {
      // Never overwrite an unreadable history with an empty snapshot.
      if (!historyReadable.current) return items;
      const { saved, next } = saveAiHistory(items, owner);
      setHistoryFailed(!saved);
      return next;
    },
    [owner],
  );

  // Render every delta, but group synchronous storage writes during a stream.
  const flushHistory = useCallback(() => {
    if (historyTimer.current === null) return;
    window.clearTimeout(historyTimer.current);
    historyTimer.current = null;
    persist(historyRef.current);
  }, [persist]);

  useEffect(() => {
    window.addEventListener("pagehide", flushHistory);
    return () => {
      window.removeEventListener("pagehide", flushHistory);
      flushHistory();
    };
  }, [flushHistory]);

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

  useEffect(() => {
    const syncConfig = () => {
      const latest = readAiConfig(owner);
      setConfig(latest);
      if (isAiConfigReady(latest)) setUnconfiguredNotice(false);
    };
    window.addEventListener(AI_CONFIG_CHANGE_EVENT, syncConfig);
    window.addEventListener("storage", syncConfig);
    return () => {
      window.removeEventListener(AI_CONFIG_CHANGE_EVENT, syncConfig);
      window.removeEventListener("storage", syncConfig);
    };
  }, [owner]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    flushHistory();
    setIsStreaming(false);
  }, [flushHistory]);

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
      updateHistory(
        persist(
          historyRef.current.filter((item) => item.id !== conversationId),
        ),
      );
    },
    [activeId, stopGeneration, updateHistory, persist],
  );

  const handleClearHistory = useCallback(() => {
    stopGeneration();
    setActiveId(null);
    updateHistory(persist([]));
  }, [stopGeneration, updateHistory, persist]);

  const runCompletion = useCallback(
    async (
      requestConfig: AiConfig,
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
        model: requestConfig.model,
      };

      const workingConv: AiConversation = {
        ...baseConversation,
        messages: [...baseConversation.messages, placeholderAssistant],
        updatedAt: now,
      };
      setActiveId(workingConv.id);
      updateHistory(
        persist([
          workingConv,
          ...historyRef.current.filter((item) => item.id !== workingConv.id),
        ]),
      );

      const updateAnswer = (
        answer: Pick<AiChatMessage, "content" | "reasoning" | "error">,
      ) => {
        const updated = {
          ...workingConv,
          messages: [
            ...baseConversation.messages,
            { ...placeholderAssistant, ...answer },
          ],
          updatedAt: Date.now(),
        };
        updateHistory(
          historyRef.current.map((item) =>
            item.id === updated.id ? updated : item,
          ),
        );
        historyTimer.current ??= window.setTimeout(flushHistory, 200);
      };

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const systemPrompt = buildReaderSystemPrompt({
        articleTitle: workingConv.articleTitle || articleTitle,
        articleMarkdown:
          workingConv.articleId === articleId ? articleMarkdown : "",
        quote: workingConv.quote,
        customSystemPrompt: requestConfig.systemPrompt,
      });

      let accContent = "";
      let accReasoning = "";

      try {
        await streamAiCompletion({
          config: requestConfig,
          systemPrompt,
          messages: historyMessagesForApi,
          signal: controller.signal,
          onDelta: (delta) => {
            if (controller.signal.aborted || abortRef.current !== controller)
              return;
            if (delta.content) accContent += delta.content;
            if (delta.reasoning) accReasoning += delta.reasoning;
            updateAnswer({
              content: accContent,
              reasoning: accReasoning || undefined,
            });
          },
        });
        if (controller.signal.aborted || abortRef.current !== controller)
          return;
        if (!accContent && !accReasoning) {
          updateAnswer({ content: "(Empty response)", error: true });
        }
      } catch (failure) {
        if (!controller.signal.aborted && abortRef.current === controller) {
          const message =
            failure instanceof Error && failure.message
              ? failure.message
              : "Unknown error";
          updateAnswer({
            content: accContent
              ? `${accContent}\n\n---\n${m.reader_ai_error_prefix()}: ${message}`
              : `${m.reader_ai_error_prefix()}: ${message}`,
            reasoning: accReasoning || undefined,
            error: true,
          });
        }
      } finally {
        if (abortRef.current === controller) {
          flushHistory();
          abortRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [
      articleId,
      articleMarkdown,
      articleTitle,
      flushHistory,
      updateHistory,
      persist,
    ],
  );

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const prompt = rawText.trim();
      if (!prompt || isStreaming || abortRef.current) return;

      const latestConfig = readAiConfig(owner);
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

      await runCompletion(latestConfig, baseConversation, apiMessages);
    },
    [
      activeId,
      articleId,
      articleTitle,
      draftQuote,
      isStreaming,
      runCompletion,
      owner,
    ],
  );

  const handleRegenerate = useCallback(async () => {
    if (!activeConversation || isStreaming || abortRef.current) return;
    const latestConfig = readAiConfig(owner);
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
    await runCompletion(latestConfig, baseConversation, apiMessages);
  }, [activeConversation, isStreaming, runCompletion, owner]);

  return {
    sidebar: {
      history,
      activeId,
      sidebarOpen,
      setSidebarOpen,
      startNewChat,
      selectHistoryItem,
      handleDeleteConversation,
      handleClearHistory,
    },
    thread: {
      currentMessages,
      currentQuote,
      currentArticleTitle,
      isStreaming,
      sendPrompt,
      handleRegenerate,
      updatedAt: activeConversation?.updatedAt,
    },
    composer: {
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
    },
  };
}
export type AiConversationState = ReturnType<typeof useAiConversation>;

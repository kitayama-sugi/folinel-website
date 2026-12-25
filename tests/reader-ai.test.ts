import { describe, expect, it } from "vitest";
import {
  setSessionToken,
  verifySessionUser,
} from "../src/features/auth/session";
import {
  AI_CONFIG_CHANGE_EVENT,
  applyPresetToConfig,
  buildChatRequestBody,
  buildReaderSystemPrompt,
  buildTranslationPrompt,
  DEFAULT_AI_CONFIG,
  deleteAiConversation,
  deriveConversationTitle,
  fetchAiModels,
  isAiConfigReady,
  normalizeAiConfig,
  parseAnthropicSseChunk,
  parseOpenAiSseChunk,
  resolveChatEndpoint,
  resolveModelsEndpoint,
  streamAiCompletion,
  upsertAiConversation,
  writeAiConfig,
  type AiConversation,
} from "../src/features/library/ai";
import {
  normalizeTranslationLanguage,
  resolveTranslationLanguage,
  TRANSLATION_LANGUAGE_OPTIONS,
} from "../src/features/library/preferences";
import { resolveAiViewportState } from "../src/features/library/ReaderAiWorkspace";

describe("reader AI endpoint resolution", () => {
  it("normalizes OpenAI-compatible base URLs", () => {
    expect(resolveChatEndpoint("https://api.deepseek.com", "openai")).toBe(
      "https://api.deepseek.com/v1/chat/completions",
    );
    expect(resolveChatEndpoint("https://api.deepseek.com/v1/", "openai")).toBe(
      "https://api.deepseek.com/v1/chat/completions",
    );
    expect(resolveChatEndpoint("https://openrouter.ai/api/v1", "openai")).toBe(
      "https://openrouter.ai/api/v1/chat/completions",
    );
    expect(
      resolveChatEndpoint(
        "https://proxy.example.com/v1/chat/completions",
        "openai",
      ),
    ).toBe("https://proxy.example.com/v1/chat/completions");
  });

  it("normalizes Anthropic base URLs", () => {
    expect(resolveChatEndpoint("https://api.anthropic.com", "anthropic")).toBe(
      "https://api.anthropic.com/v1/messages",
    );
    expect(
      resolveChatEndpoint("https://api.anthropic.com/v1/", "anthropic"),
    ).toBe("https://api.anthropic.com/v1/messages");
    expect(
      resolveChatEndpoint("https://api.anthropic.com/v1/messages", "anthropic"),
    ).toBe("https://api.anthropic.com/v1/messages");
  });

  it("resolves models endpoints cleanly from base or full chat URLs", () => {
    expect(resolveModelsEndpoint("https://api.deepseek.com")).toBe(
      "https://api.deepseek.com/v1/models",
    );
    expect(resolveModelsEndpoint("https://api.deepseek.com/v1/")).toBe(
      "https://api.deepseek.com/v1/models",
    );
    expect(
      resolveModelsEndpoint("https://api.openai.com/v1/chat/completions"),
    ).toBe("https://api.openai.com/v1/models");
    expect(resolveModelsEndpoint("https://api.anthropic.com/v1/messages")).toBe(
      "https://api.anthropic.com/v1/models",
    );
  });

  it("rejects empty or non-HTTP base URLs", () => {
    expect(() => resolveChatEndpoint("", "openai")).toThrow();
    expect(() => resolveChatEndpoint("ftp://example.com", "openai")).toThrow();
    expect(() => resolveModelsEndpoint("")).toThrow();
  });
});

describe("reader AI config, presets, and parameters", () => {
  it("normalizes config and clamps numeric parameters", () => {
    const config = normalizeAiConfig({
      baseUrl: " https://api.openai.com/v1 ",
      apiKey: " sk-test ",
      model: " gpt-4o-mini ",
      temperature: 3.4,
      topP: 1.5,
      maxTokens: 4096.6,
      presencePenalty: -5,
      frequencyPenalty: 4,
      contextMessages: 120,
      stream: false,
    });
    expect(config.baseUrl).toBe("https://api.openai.com/v1");
    expect(config.apiKey).toBe("sk-test");
    expect(config.model).toBe("gpt-4o-mini");
    expect(config.temperature).toBe(2);
    expect(config.topP).toBe(1);
    expect(config.maxTokens).toBe(4097);
    expect(config.presencePenalty).toBe(-2);
    expect(config.frequencyPenalty).toBe(2);
    expect(config.contextMessages).toBe(100);
    expect(config.stream).toBe(false);
    expect(isAiConfigReady(config)).toBe(true);
  });

  it("builds request payloads with configured parameters and context trimming", () => {
    const config = normalizeAiConfig({
      ...DEFAULT_AI_CONFIG,
      apiKey: "sk-test",
      model: "gpt-4o",
      temperature: 0.4,
      topP: 0.9,
      maxTokens: 2048,
      presencePenalty: 0.2,
      frequencyPenalty: 0.3,
      contextMessages: 2,
      stream: true,
    });
    const body = buildChatRequestBody(config, "System prompt", [
      { role: "user", content: "m1" },
      { role: "assistant", content: "m2" },
      { role: "user", content: "m3" },
    ]);
    expect(body.temperature).toBe(0.4);
    expect(body.top_p).toBe(0.9);
    expect(body.max_tokens).toBe(2048);
    expect(body.presence_penalty).toBe(0.2);
    expect(body.frequency_penalty).toBe(0.3);
    expect(body.stream).toBe(true);
    expect(
      (body.messages as Array<{ content: string }>).map((m) => m.content),
    ).toEqual(["System prompt", "m2", "m3"]);

    const anthropicBody = buildChatRequestBody(
      { ...config, protocol: "anthropic", maxTokens: null },
      "System prompt",
      [{ role: "user", content: "hi" }],
    );
    expect(anthropicBody.max_tokens).toBe(4096);
    expect(anthropicBody.top_p).toBe(0.9);
    expect(anthropicBody.presence_penalty).toBeUndefined();
  });

  it("fetches, deduplicates, and sorts models from provider endpoint", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          data: [
            { id: "gpt-4o-mini" },
            { id: "deepseek-chat" },
            { id: "gpt-4o-mini" },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      )) as unknown as typeof fetch;
    try {
      const models = await fetchAiModels({
        baseUrl: "https://api.example.com/v1",
        apiKey: "sk-test",
        protocol: "openai",
      });
      expect(models).toEqual(["deepseek-chat", "gpt-4o-mini"]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("applies provider presets while preserving custom API key", () => {
    const base = { ...DEFAULT_AI_CONFIG, apiKey: "sk-my-key" };
    const claude = applyPresetToConfig(base, "anthropic");
    expect(claude.protocol).toBe("anthropic");
    expect(claude.baseUrl).toBe("https://api.anthropic.com/v1");
    expect(claude.apiKey).toBe("sk-my-key");

    const custom = applyPresetToConfig(claude, "custom");
    expect(custom.presetId).toBe("custom");
    expect(custom.baseUrl).toBe("https://api.anthropic.com/v1");
  });
});

describe("reader AI history management", () => {
  function makeConversation(id: string, updatedAt: number): AiConversation {
    return {
      id,
      articleId: "art-1",
      articleTitle: "Sample Article",
      quote: "Focused passage",
      title: `Chat ${id}`,
      messages: [],
      createdAt: updatedAt - 1000,
      updatedAt,
    };
  }

  it("upserts, sorts newest first, enforces max limit, and deletes conversations", () => {
    let list: AiConversation[] = [];
    for (let i = 0; i < 65; i += 1) {
      list = upsertAiConversation(list, makeConversation(`c${i}`, 1000 + i));
    }
    expect(list).toHaveLength(60);
    expect(list[0]?.id).toBe("c64");
    expect(list[list.length - 1]?.id).toBe("c5");

    const promoted = upsertAiConversation(list, makeConversation("c10", 9999));
    expect(promoted[0]?.id).toBe("c10");

    const afterDelete = deleteAiConversation(promoted, "c10");
    expect(afterDelete.some((item) => item.id === "c10")).toBe(false);
  });

  it("derives compact conversation titles", () => {
    expect(deriveConversationTitle("Explain this paragraph", "", "Title")).toBe(
      "Explain this paragraph",
    );
    expect(
      deriveConversationTitle(
        "",
        "A quoted sentence from the article",
        "Fallback Title",
      ),
    ).toBe("A quoted sentence from the artic…");
  });
});

describe("reader AI prompt & SSE parsing", () => {
  it("only notifies listeners when the AI config was stored", () => {
    const originalWindow = Object.getOwnPropertyDescriptor(
      globalThis,
      "window",
    );
    const events: string[] = [];
    let blocked = false;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          setItem() {
            if (blocked) throw new Error("storage unavailable");
          },
        },
        dispatchEvent: (event: Event) => events.push(event.type),
      },
    });
    try {
      setSessionToken("test-session");
      verifySessionUser("test-session", "user");
      writeAiConfig(DEFAULT_AI_CONFIG);
      expect(events).toEqual([AI_CONFIG_CHANGE_EVENT]);
      blocked = true;
      writeAiConfig(DEFAULT_AI_CONFIG);
      expect(events).toEqual([AI_CONFIG_CHANGE_EVENT]);
    } finally {
      setSessionToken(null);
      if (originalWindow)
        Object.defineProperty(globalThis, "window", originalWindow);
      else Reflect.deleteProperty(globalThis, "window");
    }
  });

  async function readStream(
    protocol: "openai" | "anthropic",
    chunks: string[],
    onDelta: (delta: { content?: string }) => void,
  ) {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const chunk of chunks) {
              controller.enqueue(new TextEncoder().encode(chunk));
            }
            controller.close();
          },
        }),
        { headers: { "Content-Type": "text/event-stream" } },
      )) as typeof fetch;
    try {
      return await streamAiCompletion({
        config: { ...DEFAULT_AI_CONFIG, protocol, apiKey: "mock" },
        systemPrompt: "",
        messages: [],
        onDelta,
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  }

  for (const protocol of ["openai", "anthropic"] as const) {
    const delta =
      protocol === "openai"
        ? { choices: [{ delta: { content: "partial" } }] }
        : {
            type: "content_block_delta",
            delta: { type: "text_delta", text: "partial" },
          };
    it(`rejects explicit ${protocol} errors even after a partial answer`, async () => {
      const seen: string[] = [];
      await expect(
        readStream(
          protocol,
          [
            `data: ${JSON.stringify(delta)}\n\n`,
            protocol === "openai" ? 'data: {"er' : 'data: {"type":"error","er',
            'ror":{"message":"provider overloaded"}}',
          ],
          (value) => seen.push(value.content!),
        ),
      ).rejects.toThrow("provider overloaded");
      expect(seen).toEqual(["partial"]);
    });
    it(`keeps ${protocol} extension and completion events compatible`, async () => {
      const result = await readStream(
        protocol,
        [
          'data: {"type":"ping"}\r\n\r\n',
          `data: ${JSON.stringify(delta)}\n\n`,
          protocol === "openai"
            ? "data: [DONE]"
            : 'data: {"type":"message_stop"}',
        ],
        () => {},
      );
      expect(result.content).toBe("partial");
    });
  }

  it("builds system prompt with article title, focused quote, and excerpt", () => {
    const prompt = buildReaderSystemPrompt({
      articleTitle: "Design Systems",
      articleMarkdown: "Body text about editorial typography.",
      quote: "Editorial typography",
    });
    expect(prompt).toContain("Article title: Design Systems");
    expect(prompt).toContain("Editorial typography");
    expect(prompt).toContain("Body text about editorial typography.");
  });

  it("parses OpenAI content and reasoning SSE chunks", () => {
    expect(parseOpenAiSseChunk("[DONE]")).toBeNull();
    expect(
      parseOpenAiSseChunk(
        JSON.stringify({
          choices: [
            { delta: { content: "Hello ", reasoning_content: "Think" } },
          ],
        }),
      ),
    ).toEqual({ content: "Hello ", reasoning: "Think" });
  });

  it("parses Anthropic text and thinking SSE chunks", () => {
    expect(
      parseAnthropicSseChunk(
        JSON.stringify({
          type: "content_block_delta",
          delta: { type: "text_delta", text: "Answer" },
        }),
      ),
    ).toEqual({ content: "Answer" });
    expect(
      parseAnthropicSseChunk(
        JSON.stringify({
          type: "content_block_delta",
          delta: { type: "thinking_delta", thinking: "Step 1" },
        }),
      ),
    ).toEqual({ reasoning: "Step 1" });
    expect(
      parseAnthropicSseChunk(JSON.stringify({ type: "message_stop" })),
    ).toBeNull();
  });
});

describe("reader AI mobile viewport state", () => {
  it("animates keyboard open/close smoothly when only visualViewport resizes", () => {
    const initial = resolveAiViewportState(
      {
        layoutHeight: 844,
        viewportHeight: 844,
        offsetTop: 0,
        viewportWidth: 390,
      },
      null,
    );
    expect(initial.height).toBe(844);
    expect(initial.isKeyboardOpen).toBe(false);
    expect(initial.shouldAnimate).toBe(false);

    const keyboardOpen = resolveAiViewportState(
      {
        layoutHeight: 844,
        viewportHeight: 508,
        offsetTop: 0,
        viewportWidth: 390,
      },
      initial.snapshot,
    );
    expect(keyboardOpen.height).toBe(508);
    expect(keyboardOpen.isKeyboardOpen).toBe(true);
    expect(keyboardOpen.shouldAnimate).toBe(true);

    const scrolledWhileOpen = resolveAiViewportState(
      {
        layoutHeight: 844,
        viewportHeight: 508,
        offsetTop: 120,
        viewportWidth: 390,
      },
      keyboardOpen.snapshot,
    );
    expect(scrolledWhileOpen.offsetTop).toBe(120);
    expect(scrolledWhileOpen.isKeyboardOpen).toBe(true);
    expect(scrolledWhileOpen.shouldAnimate).toBe(false);

    const keyboardClosed = resolveAiViewportState(
      {
        layoutHeight: 844,
        viewportHeight: 844,
        offsetTop: 0,
        viewportWidth: 390,
      },
      scrolledWhileOpen.snapshot,
    );
    expect(keyboardClosed.height).toBe(844);
    expect(keyboardClosed.isKeyboardOpen).toBe(false);
    expect(keyboardClosed.shouldAnimate).toBe(true);
  });

  it("uses composer rise on adjustResize open and animates downward on close", () => {
    const initial = resolveAiViewportState(
      {
        layoutHeight: 697,
        viewportHeight: 697,
        offsetTop: 0,
        viewportWidth: 393,
      },
      null,
    );

    const layoutResizeKeyboard = resolveAiViewportState(
      {
        layoutHeight: 399,
        viewportHeight: 399,
        offsetTop: 0,
        viewportWidth: 393,
      },
      initial.snapshot,
    );
    expect(layoutResizeKeyboard.isKeyboardOpen).toBe(true);
    expect(layoutResizeKeyboard.shouldAnimate).toBe(false);
    expect(layoutResizeKeyboard.shouldAnimateKeyboardClose).toBe(false);
    expect(layoutResizeKeyboard.shouldAnimateComposerRise).toBe(true);
    expect(layoutResizeKeyboard.isTransientCollapse).toBe(false);

    // Minor IME bar height change while already open should not re-trigger rise
    const imeSuggestionBarToggle = resolveAiViewportState(
      {
        layoutHeight: 375,
        viewportHeight: 375,
        offsetTop: 0,
        viewportWidth: 393,
      },
      layoutResizeKeyboard.snapshot,
    );
    expect(imeSuggestionBarToggle.isKeyboardOpen).toBe(true);
    expect(imeSuggestionBarToggle.shouldAnimateComposerRise).toBe(false);

    // Closing keyboard expands layout back to full height: animate frame downward
    const layoutKeyboardClosed = resolveAiViewportState(
      {
        layoutHeight: 697,
        viewportHeight: 697,
        offsetTop: 0,
        viewportWidth: 393,
      },
      imeSuggestionBarToggle.snapshot,
    );
    expect(layoutKeyboardClosed.isKeyboardOpen).toBe(false);
    expect(layoutKeyboardClosed.shouldAnimate).toBe(true);
    expect(layoutKeyboardClosed.shouldAnimateKeyboardClose).toBe(true);
    expect(layoutKeyboardClosed.shouldAnimateComposerRise).toBe(false);

    const rotated = resolveAiViewportState(
      {
        layoutHeight: 393,
        viewportHeight: 393,
        offsetTop: 0,
        viewportWidth: 697,
      },
      initial.snapshot,
    );
    expect(rotated.isKeyboardOpen).toBe(false);
    expect(rotated.shouldAnimate).toBe(false);
    expect(rotated.shouldAnimateKeyboardClose).toBe(false);
    expect(rotated.shouldAnimateComposerRise).toBe(false);
  });

  it("flags transient bogus WebView collapse (656 -> 108 -> 406) so the composer never flashes to the top", () => {
    const initial = resolveAiViewportState(
      {
        layoutHeight: 656,
        viewportHeight: 656,
        offsetTop: 0,
        viewportWidth: 393,
      },
      null,
    );

    const transientBogus = resolveAiViewportState(
      {
        layoutHeight: 108,
        viewportHeight: 108,
        offsetTop: 0,
        viewportWidth: 393,
      },
      initial.snapshot,
    );
    expect(transientBogus.isTransientCollapse).toBe(true);
    expect(transientBogus.shouldAnimate).toBe(false);
    expect(transientBogus.shouldAnimateComposerRise).toBe(false);

    // Once real keyboard height arrives, resolve from initial snapshot (since transient was deferred)
    const settledKeyboard = resolveAiViewportState(
      {
        layoutHeight: 406,
        viewportHeight: 406,
        offsetTop: 0,
        viewportWidth: 393,
      },
      initial.snapshot,
    );
    expect(settledKeyboard.isTransientCollapse).toBe(false);
    expect(settledKeyboard.isKeyboardOpen).toBe(true);
    expect(settledKeyboard.shouldAnimateComposerRise).toBe(true);
  });
});

describe("selection translation preferences and prompt", () => {
  it("normalizes stored translation target languages safely", () => {
    expect(normalizeTranslationLanguage("auto")).toBe("auto");
    expect(normalizeTranslationLanguage("zh-CN")).toBe("zh-CN");
    expect(normalizeTranslationLanguage("ja")).toBe("ja");
    expect(normalizeTranslationLanguage("invalid")).toBe("auto");
    expect(normalizeTranslationLanguage(null)).toBe("auto");
    expect(normalizeTranslationLanguage(123)).toBe("auto");
  });

  it("resolves auto target language from app locale and respects explicit choices", () => {
    expect(resolveTranslationLanguage("auto", "zh").code).toBe("zh-CN");
    expect(resolveTranslationLanguage("auto", "en").code).toBe("en");
    expect(resolveTranslationLanguage("auto", "en-US").code).toBe("en");
    expect(resolveTranslationLanguage("ja", "zh")).toEqual(
      TRANSLATION_LANGUAGE_OPTIONS.find((item) => item.code === "ja"),
    );
    expect(resolveTranslationLanguage("zh-TW", "en").nativeLabel).toBe(
      "繁體中文",
    );
  });

  it("builds a concise translation prompt with optional article context", () => {
    const withTitle = buildTranslationPrompt({
      text: "  Hello world  ",
      targetLanguageName: "Simplified Chinese",
      articleTitle: "Distributed Systems",
    });
    expect(withTitle.userPrompt).toBe("Hello world");
    expect(withTitle.systemPrompt).toContain("Simplified Chinese");
    expect(withTitle.systemPrompt).toContain("Output only the translation");
    expect(withTitle.systemPrompt).toContain(
      "Article title for context: Distributed Systems",
    );

    const withoutTitle = buildTranslationPrompt({
      text: "Bonjour",
      targetLanguageName: "English",
    });
    expect(withoutTitle.systemPrompt).toContain("English");
    expect(withoutTitle.systemPrompt).not.toContain(
      "Article title for context:",
    );
  });
});

describe("reader AI stream lifecycle", () => {
  async function complete(
    protocol: "openai" | "anthropic",
    chunks: Uint8Array[],
    options: {
      open?: boolean;
      signal?: AbortSignal;
      onDelta?: (delta: { content?: string; reasoning?: string }) => void;
    } = {},
  ) {
    const originalFetch = globalThis.fetch;
    let controller: ReadableStreamDefaultController<Uint8Array>;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      start(current) {
        controller = current;
        for (const chunk of chunks) current.enqueue(chunk);
        if (!options.open) current.close();
      },
      cancel() {
        cancelled = true;
      },
    });
    const abort = () => controller.error(options.signal?.reason);
    options.signal?.addEventListener("abort", abort, { once: true });
    const deadline = options.open
      ? setTimeout(
          () => controller.error(new Error("Stream did not finish")),
          100,
        )
      : undefined;
    globalThis.fetch = (async () =>
      new Response(stream, {
        headers: { "Content-Type": "text/event-stream" },
      })) as typeof fetch;
    try {
      const result = await streamAiCompletion({
        config: { ...DEFAULT_AI_CONFIG, protocol, apiKey: "mock" },
        systemPrompt: "",
        messages: [],
        signal: options.signal,
        onDelta: options.onDelta ?? (() => {}),
      });
      return { result, cancelled, locked: stream.locked };
    } finally {
      clearTimeout(deadline);
      options.signal?.removeEventListener("abort", abort);
      globalThis.fetch = originalFetch;
      expect(stream.locked).toBe(false);
    }
  }

  const encoder = new TextEncoder();
  for (const protocol of ["openai", "anthropic"] as const) {
    const delta =
      protocol === "openai"
        ? {
            choices: [
              { delta: { content: "你好", reasoning_content: "思考" } },
            ],
          }
        : {
            type: "content_block_delta",
            delta: { type: "text_delta", text: "你好" },
          };
    const terminal =
      protocol === "openai"
        ? "[DONE]"
        : JSON.stringify({ type: "message_stop" });

    it(`finishes and cancels an open ${protocol} stream at the terminal event`, async () => {
      const seen: string[] = [];
      const { result, cancelled, locked } = await complete(
        protocol,
        [
          encoder.encode(
            `data: ${JSON.stringify(delta)}\n\ndata: ${terminal}\n\ndata: {"error":"too late"}\n\n`,
          ),
        ],
        { open: true, onDelta: (value) => seen.push(value.content!) },
      );
      expect(result.content).toBe("你好");
      expect(result.reasoning).toBe(protocol === "openai" ? "思考" : "");
      expect(seen).toEqual(["你好"]);
      expect(cancelled).toBe(true);
      expect(locked).toBe(false);
    });

    for (const newline of ["\n", "\r", "\r\n"]) {
      it(`handles ${protocol} ${JSON.stringify(newline)} lines split at every byte`, async () => {
        const bytes = encoder.encode(
          `: keepalive${newline}data: ${JSON.stringify(delta)}${newline}${newline}data: ${terminal}`,
        );
        const { result } = await complete(
          protocol,
          Array.from(bytes, (byte) => new Uint8Array([byte])),
        );
        expect(result.content).toBe("你好");
      });
    }
  }

  it("keeps normal EOF compatible without a completion marker", async () => {
    const { result } = await complete("openai", [
      encoder.encode('data: {"choices":[{"delta":{"content":"EOF"}}]}'),
    ]);
    expect(result).toEqual({ content: "EOF", reasoning: "" });
  });

  it("propagates cancellation after a partial answer and releases the reader", async () => {
    const controller = new AbortController();
    const reason = new DOMException("Stopped", "AbortError");
    await expect(
      complete(
        "openai",
        [
          encoder.encode(
            'data: {"choices":[{"delta":{"content":"partial"}}]}\n\n',
          ),
        ],
        {
          open: true,
          signal: controller.signal,
          onDelta: () => controller.abort(reason),
        },
      ),
    ).rejects.toBe(reason);
  });
});

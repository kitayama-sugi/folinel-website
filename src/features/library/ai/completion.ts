import type { AiConfig } from "./config";
import { resolveChatEndpoint, extractProviderError } from "./provider";

export interface AiStreamDelta {
  content?: string;
  reasoning?: string;
}

interface AiStreamEvent {
  type?: string;
  error?: { message?: string } | string;
  message?: string;
  choices?: Array<{
    delta?: {
      content?: string;
      reasoning_content?: string;
      reasoning?: string;
    };
    message?: { content?: string; reasoning_content?: string };
  }>;
  delta?: { type?: string; text?: string; thinking?: string };
}

function parseStreamEvent(dataLine: string): AiStreamEvent | null {
  const payload = dataLine.trim();
  if (!payload || payload === "[DONE]") return null;
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

function openAiDelta(event: AiStreamEvent | null): AiStreamDelta | null {
  const choice = event?.choices?.[0];
  if (!choice) return null;
  const content = choice.delta?.content ?? choice.message?.content;
  const reasoning =
    choice.delta?.reasoning_content ??
    choice.delta?.reasoning ??
    choice.message?.reasoning_content;
  if (!content && !reasoning) return null;
  return {
    ...(content ? { content } : {}),
    ...(reasoning ? { reasoning } : {}),
  };
}

function anthropicDelta(event: AiStreamEvent | null): AiStreamDelta | null {
  if (event?.type !== "content_block_delta" || !event.delta) {
    return null;
  }
  const { type, text, thinking } = event.delta;
  if (type === "text_delta" && text) return { content: text };
  if (type === "thinking_delta" && thinking) return { reasoning: thinking };
  return null;
}

export function parseOpenAiSseChunk(dataLine: string): AiStreamDelta | null {
  return openAiDelta(parseStreamEvent(dataLine));
}

export function parseAnthropicSseChunk(dataLine: string): AiStreamDelta | null {
  return anthropicDelta(parseStreamEvent(dataLine));
}

export function buildChatRequestBody(
  config: AiConfig,
  systemPrompt: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): Record<string, unknown> {
  const trimmedMessages =
    config.contextMessages > 0
      ? messages.slice(-config.contextMessages)
      : messages;

  if (config.protocol === "anthropic") {
    const body: Record<string, unknown> = {
      model: config.model.trim(),
      max_tokens: config.maxTokens ?? 4096,
      temperature: config.temperature,
      system: systemPrompt,
      stream: config.stream,
      messages: trimmedMessages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    };
    if (config.topP !== null) body.top_p = config.topP;
    return body;
  }

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    temperature: config.temperature,
    stream: config.stream,
    messages: [
      { role: "system", content: systemPrompt },
      ...trimmedMessages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    ],
  };
  if (config.topP !== null) body.top_p = config.topP;
  if (config.maxTokens !== null) body.max_tokens = config.maxTokens;
  if (config.presencePenalty !== null) {
    body.presence_penalty = config.presencePenalty;
  }
  if (config.frequencyPenalty !== null) {
    body.frequency_penalty = config.frequencyPenalty;
  }
  return body;
}

export async function streamAiCompletion(options: {
  config: AiConfig;
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  signal?: AbortSignal;
  onDelta: (delta: AiStreamDelta) => void;
}): Promise<{ content: string; reasoning: string }> {
  const { config, systemPrompt, messages, signal, onDelta } = options;
  if (!config.apiKey.trim()) {
    throw new Error("API Key is required.");
  }
  if (!config.model.trim()) {
    throw new Error("Model name is required.");
  }

  const endpoint = resolveChatEndpoint(config.baseUrl, config.protocol);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: config.stream
      ? "text/event-stream, application/json"
      : "application/json",
  };

  if (config.protocol === "anthropic") {
    headers["x-api-key"] = config.apiKey.trim();
    headers["anthropic-version"] = "2023-06-01";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  const body = buildChatRequestBody(config, systemPrompt, messages);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal,
    });
  } catch (failure) {
    if (signal?.aborted) throw failure;
    const message =
      failure instanceof Error && failure.message
        ? failure.message
        : "Network or CORS error";
    throw new Error(message);
  }

  if (!response.ok) {
    throw new Error(await extractProviderError(response));
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.body || contentType.includes("application/json")) {
    const json = (await response.json()) as Record<string, unknown>;
    if (config.protocol === "anthropic") {
      const blocks = Array.isArray(json.content)
        ? (json.content as Array<{
            type?: string;
            text?: string;
            thinking?: string;
          }>)
        : [];
      const content = blocks
        .filter(
          (block) => block.type === "text" && typeof block.text === "string",
        )
        .map((block) => block.text!)
        .join("");
      const reasoning = blocks
        .filter(
          (block) =>
            block.type === "thinking" && typeof block.thinking === "string",
        )
        .map((block) => block.thinking!)
        .join("");
      if (content || reasoning) onDelta({ content, reasoning });
      return { content, reasoning };
    }
    const choices = Array.isArray(json.choices)
      ? (json.choices as Array<{
          message?: { content?: string; reasoning_content?: string };
        }>)
      : [];
    const content = choices[0]?.message?.content ?? "";
    const reasoning = choices[0]?.message?.reasoning_content ?? "";
    if (content || reasoning) onDelta({ content, reasoning });
    return { content, reasoning };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullContent = "";
  let fullReasoning = "";
  let completed = false;
  let skipLeadingLf = false;

  const readDelta =
    config.protocol === "anthropic" ? anthropicDelta : openAiDelta;
  const consumeLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line.startsWith("data:")) return;
    const payload = line.slice(5).trim();
    if (config.protocol === "openai" && payload === "[DONE]") {
      completed = true;
      return;
    }
    const event = parseStreamEvent(payload);
    if (!event) return;
    if (event.type === "error" || event.error) {
      const message =
        typeof event.error === "string"
          ? event.error
          : event.error?.message || event.message;
      throw new Error(message || "AI stream failed");
    }
    if (config.protocol === "anthropic" && event.type === "message_stop") {
      completed = true;
      return;
    }
    const delta = readDelta(event);
    if (!delta) return;
    if (delta.content) fullContent += delta.content;
    if (delta.reasoning) fullReasoning += delta.reasoning;
    onDelta(delta);
  };

  const consumeText = (text: string) => {
    if (text.length && skipLeadingLf) {
      if (text.startsWith("\n")) text = text.slice(1);
      skipLeadingLf = false;
    }
    buffer += text;
    let separator: RegExpExecArray | null;
    while (!completed && (separator = /\r\n|\r|\n/.exec(buffer))) {
      skipLeadingLf =
        separator[0] === "\r" && separator.index === buffer.length - 1;
      const line = buffer.slice(0, separator.index);
      buffer = buffer.slice(separator.index + separator[0].length);
      consumeLine(line);
    }
  };

  try {
    while (!completed) {
      signal?.throwIfAborted();
      const chunk = await reader.read();
      signal?.throwIfAborted();
      if (chunk.done) {
        consumeText(decoder.decode());
        if (!completed) consumeLine(buffer);
        break;
      }
      consumeText(decoder.decode(chunk.value, { stream: true }));
    }
    signal?.throwIfAborted();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }

  return { content: fullContent, reasoning: fullReasoning };
}

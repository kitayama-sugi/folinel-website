import { useEffect, useRef, useState } from "react";
import * as m from "../../../paraglide/messages.js";
import {
  AI_PROVIDER_PRESETS,
  DEFAULT_AI_CONFIG,
  readAiConfig,
  saveAiConfig,
  type AiConfig,
} from "../ai/config";
import { getVerifiedUserId } from "../../auth/session";
import { fetchAiModels, testAiConnection } from "../ai/provider";

function hasCustomAiParams(config: AiConfig): boolean {
  return (
    config.temperature !== DEFAULT_AI_CONFIG.temperature ||
    config.topP !== DEFAULT_AI_CONFIG.topP ||
    config.maxTokens !== DEFAULT_AI_CONFIG.maxTokens ||
    config.presencePenalty !== DEFAULT_AI_CONFIG.presencePenalty ||
    config.frequencyPenalty !== DEFAULT_AI_CONFIG.frequencyPenalty ||
    config.contextMessages !== DEFAULT_AI_CONFIG.contextMessages ||
    config.stream !== DEFAULT_AI_CONFIG.stream ||
    Boolean(config.systemPrompt.trim())
  );
}

export function useAiSettings() {
  const [owner] = useState(getVerifiedUserId);
  const [draft, setDraft] = useState<AiConfig>(() => readAiConfig(owner));
  const [saveFailed, setSaveFailed] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(() =>
    hasCustomAiParams(draft),
  );
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelFetchState, setModelFetchState] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);
  const [testing, setTesting] = useState(false);
  const modelRequest = useRef<AbortController | null>(null);
  const testRequest = useRef<AbortController | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [testState, setTestState] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!savedNotice) return;
    const timer = window.setTimeout(() => setSavedNotice(false), 1800);
    return () => window.clearTimeout(timer);
  }, [savedNotice]);

  useEffect(() => {
    return () => {
      modelRequest.current?.abort();
      testRequest.current?.abort();
    };
  }, []);

  const resetTest = () => {
    testRequest.current?.abort();
    setTesting(false);
    setTestState(null);
  };

  const resetProvider = () => {
    resetTest();
    modelRequest.current?.abort();
    setFetchingModels(false);
    setModelFetchState(null);
    setFetchedModels([]);
  };

  const selectedPreset =
    AI_PROVIDER_PRESETS.find((item) => item.id === draft.presetId) ??
    AI_PROVIDER_PRESETS[AI_PROVIDER_PRESETS.length - 1]!;

  const paramsModified = hasCustomAiParams(draft);

  const handleSave = () => {
    const { saved, normalized } = saveAiConfig(draft, owner);
    if (saved) setDraft(normalized);
    setSavedNotice(saved);
    setSaveFailed(!saved);
  };

  const handleFetchModels = async () => {
    const controller = new AbortController();
    modelRequest.current = controller;
    setFetchingModels(true);
    setModelFetchState(null);
    try {
      const models = await fetchAiModels(draft, controller.signal);
      if (controller.signal.aborted) return;
      setFetchedModels(models);
      if (models.length === 0) {
        setModelFetchState({
          kind: "error",
          message: m.reader_ai_models_empty(),
        });
      } else {
        setModelFetchState({
          kind: "ok",
          message: m.reader_ai_models_loaded({ count: String(models.length) }),
        });
        if (!draft.model.trim()) {
          setDraft((prev) =>
            prev.model.trim() ? prev : { ...prev, model: models[0]! },
          );
        }
      }
    } catch (failure) {
      if (controller.signal.aborted) return;
      setModelFetchState({
        kind: "error",
        message:
          failure instanceof Error && failure.message
            ? failure.message
            : m.reader_ai_error_prefix(),
      });
    } finally {
      if (!controller.signal.aborted) setFetchingModels(false);
    }
  };

  const handleResetParams = () => {
    setDraft((prev) => ({
      ...prev,
      temperature: DEFAULT_AI_CONFIG.temperature,
      topP: DEFAULT_AI_CONFIG.topP,
      maxTokens: DEFAULT_AI_CONFIG.maxTokens,
      presencePenalty: DEFAULT_AI_CONFIG.presencePenalty,
      frequencyPenalty: DEFAULT_AI_CONFIG.frequencyPenalty,
      contextMessages: DEFAULT_AI_CONFIG.contextMessages,
      stream: DEFAULT_AI_CONFIG.stream,
      systemPrompt: DEFAULT_AI_CONFIG.systemPrompt,
    }));
  };

  const handleTest = async () => {
    const controller = new AbortController();
    testRequest.current = controller;
    setTesting(true);
    setTestState(null);
    try {
      await testAiConnection(draft, controller.signal);
      if (controller.signal.aborted) return;
      setTestState({ kind: "ok", message: m.reader_ai_test_ok() });
    } catch (failure) {
      if (controller.signal.aborted) return;
      setTestState({
        kind: "error",
        message:
          failure instanceof Error && failure.message
            ? failure.message
            : m.reader_ai_error_prefix(),
      });
    } finally {
      if (!controller.signal.aborted) setTesting(false);
    }
  };

  return {
    draft,
    setDraft,
    advancedOpen,
    setAdvancedOpen,
    fetchingModels,
    fetchedModels,
    modelFetchState,
    testing,
    savedNotice,
    saveFailed,
    testState,
    resetTest,
    resetProvider,
    selectedPreset,
    paramsModified,
    handleSave,
    handleFetchModels,
    handleResetParams,
    handleTest,
  };
}

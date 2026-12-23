import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../../../lib/api";
import { getLocale } from "../../../lib/i18n";
import {
  readStoredTranslationLanguage,
  resolveTranslationLanguage,
  TRANSLATION_LANGUAGE_CHANGE_EVENT,
  TRANSLATION_LANGUAGE_OPTIONS,
  type ResolvedTranslationLanguage,
  type TranslationTargetLanguage,
} from "../preferences";
import type { CustomSelectionPayload } from "../useReaderSelection";
import {
  AI_CONFIG_CHANGE_EVENT,
  isAiConfigReady,
  readAiConfig,
} from "../ai/config";
import { buildTranslationPrompt } from "../ai/prompts";
import { streamAiCompletion } from "../ai/completion";
import * as m from "../../../paraglide/messages.js";

interface SelectionTranslationState {
  open: boolean;
  targetLang: ResolvedTranslationLanguage;
  status: "idle" | "streaming" | "done" | "error" | "unconfigured";
  text: string;
  error: string;
  copied: boolean;
}

export function useSelectionTranslation(
  selection: CustomSelectionPayload | undefined,
  selectionKey: string,
  articleTitle: string,
  writeClipboardText: (text: string) => Promise<boolean>,
) {
  const [translationPref, setTranslationPref] =
    useState<TranslationTargetLanguage>(() => readStoredTranslationLanguage());
  const [translation, setTranslation] = useState<SelectionTranslationState>(
    () => ({
      open: false,
      targetLang: resolveTranslationLanguage(
        readStoredTranslationLanguage(),
        getLocale(),
      ).code,
      status: "idle",
      text: "",
      error: "",
      copied: false,
    }),
  );
  const mounted = useRef(true);
  const translationAbortRef = useRef<AbortController | null>(null);
  const translationReqIdRef = useRef(0);

  const abortTranslation = useCallback(() => {
    translationReqIdRef.current += 1;
    translationAbortRef.current?.abort();
    translationAbortRef.current = null;
  }, []);

  const stopTranslation = useCallback(() => {
    abortTranslation();
    setTranslation((prev) => {
      if (!prev.open) return prev;
      if (!prev.text.trim()) {
        return { ...prev, open: false, status: "idle", copied: false };
      }
      return { ...prev, status: "done" };
    });
  }, [abortTranslation]);

  const closeTranslation = useCallback(() => {
    abortTranslation();
    setTranslation((prev) =>
      prev.open
        ? { ...prev, open: false, status: "idle", copied: false }
        : prev,
    );
  }, [abortTranslation]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortTranslation();
    };
  }, [abortTranslation]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncTranslationPref = () => {
      setTranslationPref(readStoredTranslationLanguage());
    };
    window.addEventListener(
      TRANSLATION_LANGUAGE_CHANGE_EVENT,
      syncTranslationPref,
    );
    window.addEventListener("storage", syncTranslationPref);
    return () => {
      window.removeEventListener(
        TRANSLATION_LANGUAGE_CHANGE_EVENT,
        syncTranslationPref,
      );
      window.removeEventListener("storage", syncTranslationPref);
    };
  }, []);

  useEffect(() => {
    if (!translation.copied) return;
    const timer = window.setTimeout(() => {
      setTranslation((prev) =>
        prev.copied ? { ...prev, copied: false } : prev,
      );
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [translation.copied]);

  const prevSelectionKeyRef = useRef(selectionKey);
  useEffect(() => {
    if (prevSelectionKeyRef.current !== selectionKey) {
      prevSelectionKeyRef.current = selectionKey;
      closeTranslation();
    }
  }, [closeTranslation, selectionKey]);

  const startTranslation = useCallback(
    async (quote: string, targetCode?: ResolvedTranslationLanguage) => {
      const trimmed = quote.trim();
      if (!trimmed) return;
      abortTranslation();
      const defaultOption = resolveTranslationLanguage(
        translationPref,
        getLocale(),
      );
      const resolved =
        (targetCode
          ? TRANSLATION_LANGUAGE_OPTIONS.find(
              (item) => item.code === targetCode,
            )
          : undefined) ?? defaultOption;
      const config = readAiConfig();
      if (!isAiConfigReady(config)) {
        setTranslation({
          open: true,
          targetLang: resolved.code,
          status: "unconfigured",
          text: "",
          error: "",
          copied: false,
        });
        return;
      }

      const reqId = ++translationReqIdRef.current;
      const controller = new AbortController();
      translationAbortRef.current = controller;

      setTranslation({
        open: true,
        targetLang: resolved.code,
        status: "streaming",
        text: "",
        error: "",
        copied: false,
      });

      const { systemPrompt, userPrompt } = buildTranslationPrompt({
        text: trimmed,
        targetLanguageName: resolved.promptName,
        articleTitle: articleTitle || undefined,
      });

      let accumulated = "";
      try {
        const result = await streamAiCompletion({
          config,
          systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
          signal: controller.signal,
          onDelta: (delta) => {
            if (!mounted.current || translationReqIdRef.current !== reqId) {
              return;
            }
            if (delta.content) {
              accumulated += delta.content;
              setTranslation((prev) =>
                prev.open ? { ...prev, text: accumulated } : prev,
              );
            }
          },
        });
        if (!mounted.current || translationReqIdRef.current !== reqId) return;
        const finalText = (result.content || accumulated).trim();
        if (!finalText) {
          setTranslation((prev) => ({
            ...prev,
            status: "error",
            error: m.reader_translate_empty_error(),
          }));
          return;
        }
        setTranslation((prev) => ({
          ...prev,
          status: "done",
          text: finalText,
          error: "",
        }));
      } catch (failure) {
        if (!mounted.current || translationReqIdRef.current !== reqId) return;
        if (controller.signal.aborted) {
          setTranslation((prev) => ({
            ...prev,
            status: prev.text.trim() ? "done" : "idle",
          }));
          return;
        }
        setTranslation((prev) => ({
          ...prev,
          status: "error",
          text: "",
          error: errorMessage(failure),
        }));
      } finally {
        if (translationAbortRef.current === controller) {
          translationAbortRef.current = null;
        }
      }
    },
    [abortTranslation, articleTitle, translationPref],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onAiConfigChange = () => {
      if (
        translation.open &&
        translation.status === "unconfigured" &&
        selection &&
        isAiConfigReady(readAiConfig())
      ) {
        void startTranslation(selection.quote, translation.targetLang);
      }
    };
    window.addEventListener(AI_CONFIG_CHANGE_EVENT, onAiConfigChange);
    return () => {
      window.removeEventListener(AI_CONFIG_CHANGE_EVENT, onAiConfigChange);
    };
  }, [
    selection,
    startTranslation,
    translation.open,
    translation.status,
    translation.targetLang,
  ]);

  function toggleTranslationCard() {
    if (!selection) return;
    if (translation.open) {
      closeTranslation();
      return;
    }
    void startTranslation(selection.quote);
  }

  function copyTranslationText() {
    const content = translation.text.trim();
    if (!content) return;
    void writeClipboardText(content).then((ok) => {
      if (ok && mounted.current) {
        setTranslation((prev) => ({ ...prev, copied: true }));
      }
    });
  }

  return {
    translation,
    startTranslation,
    stopTranslation,
    closeTranslation,
    toggleTranslationCard,
    copyTranslationText,
  };
}

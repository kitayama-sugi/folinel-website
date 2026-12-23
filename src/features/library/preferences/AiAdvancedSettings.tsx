import { ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import * as m from "../../../paraglide/messages.js";
import type { useAiSettings } from "./useAiSettings";

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function AiAdvancedSettings({
  draft,
  setDraft,
  advancedOpen,
  setAdvancedOpen,
  paramsModified,
  handleResetParams,
}: Pick<
  ReturnType<typeof useAiSettings>,
  | "draft"
  | "setDraft"
  | "advancedOpen"
  | "setAdvancedOpen"
  | "paramsModified"
  | "handleResetParams"
>) {
  return (
    <div className="ai-advanced-section">
      <button
        type="button"
        className="ai-advanced-toggle"
        onClick={() => setAdvancedOpen((open) => !open)}
      >
        <span>{m.reader_ai_advanced()}</span>
        {advancedOpen ? (
          <ChevronDown size={14} aria-hidden="true" />
        ) : (
          <ChevronRight size={14} aria-hidden="true" />
        )}
      </button>
      {advancedOpen && (
        <div className="ai-advanced-body">
          <label className="ai-field">
            <div className="ai-field-row">
              <span className="ai-field-label">
                {m.reader_ai_temperature()}
              </span>
              <span className="ai-temp-value">
                {draft.temperature.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={draft.temperature}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  temperature: Number(event.target.value),
                }))
              }
            />
          </label>

          <div className="ai-param-grid">
            <label className="ai-field">
              <span className="ai-field-label">{m.reader_ai_top_p()}</span>
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={draft.topP ?? ""}
                placeholder={m.reader_ai_param_auto()}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    topP: parseOptionalNumber(event.target.value),
                  }))
                }
              />
            </label>

            <label className="ai-field">
              <span className="ai-field-label">{m.reader_ai_max_tokens()}</span>
              <input
                type="number"
                min={1}
                max={200000}
                step={256}
                value={draft.maxTokens ?? ""}
                placeholder={m.reader_ai_param_auto()}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    maxTokens: parseOptionalNumber(event.target.value),
                  }))
                }
              />
            </label>

            <label className="ai-field">
              <span className="ai-field-label">
                {m.reader_ai_context_messages()}
              </span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={draft.contextMessages}
                placeholder={m.reader_ai_param_unlimited()}
                onChange={(event) => {
                  const parsed = parseOptionalNumber(event.target.value);
                  setDraft((prev) => ({
                    ...prev,
                    contextMessages:
                      parsed === null
                        ? 0
                        : Math.max(0, Math.min(100, Math.round(parsed))),
                  }));
                }}
              />
            </label>

            {draft.protocol === "openai" && (
              <>
                <label className="ai-field">
                  <span className="ai-field-label">
                    {m.reader_ai_presence_penalty()}
                  </span>
                  <input
                    type="number"
                    min={-2}
                    max={2}
                    step={0.1}
                    value={draft.presencePenalty ?? ""}
                    placeholder={m.reader_ai_param_auto()}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        presencePenalty: parseOptionalNumber(
                          event.target.value,
                        ),
                      }))
                    }
                  />
                </label>

                <label className="ai-field">
                  <span className="ai-field-label">
                    {m.reader_ai_frequency_penalty()}
                  </span>
                  <input
                    type="number"
                    min={-2}
                    max={2}
                    step={0.1}
                    value={draft.frequencyPenalty ?? ""}
                    placeholder={m.reader_ai_param_auto()}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        frequencyPenalty: parseOptionalNumber(
                          event.target.value,
                        ),
                      }))
                    }
                  />
                </label>
              </>
            )}
          </div>

          <div className="ai-switch-row">
            <span className="ai-field-label">{m.reader_ai_stream()}</span>
            <button
              type="button"
              role="switch"
              aria-checked={draft.stream}
              className={`ai-switch ${draft.stream ? "is-on" : ""}`}
              onClick={() =>
                setDraft((prev) => ({ ...prev, stream: !prev.stream }))
              }
            >
              <span className="ai-switch-thumb" />
            </button>
          </div>

          <label className="ai-field">
            <span className="ai-field-label">
              {m.reader_ai_system_prompt()}
            </span>
            <textarea
              rows={3}
              value={draft.systemPrompt}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  systemPrompt: event.target.value,
                }))
              }
              placeholder={m.reader_ai_system_prompt_placeholder()}
            />
          </label>

          {paramsModified && (
            <div className="ai-param-reset-row">
              <button
                type="button"
                className="reader-appearance-reset"
                onClick={handleResetParams}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>{m.reader_ai_reset_params()}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

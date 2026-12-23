import { AlertCircle, Check, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useState } from "react";
import * as m from "../../../paraglide/messages.js";
import { AI_PROVIDER_PRESETS, applyPresetToConfig } from "../ai/config";
import { useAiSettings } from "./useAiSettings";
import { AiAdvancedSettings } from "./AiAdvancedSettings";

export function AiPreferencesSection() {
  const [showKey, setShowKey] = useState(false);
  const settings = useAiSettings();
  const {
    draft,
    setDraft,
    fetchingModels,
    fetchedModels,
    modelFetchState,
    testing,
    savedNotice,
    testState,
    resetTest,
    resetProvider,
    selectedPreset,
    handleSave,
    handleFetchModels,
    handleTest,
  } = settings;
  return (
    <div className="preferences-ai">
      <div className="ai-field">
        <span className="ai-field-label">{m.reader_ai_preset()}</span>
        <div className="ai-preset-row">
          {AI_PROVIDER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`ai-preset-chip ${draft.presetId === preset.id ? "is-active" : ""}`}
              onClick={() => {
                resetProvider();
                setDraft((prev) => applyPresetToConfig(prev, preset.id));
              }}
            >
              {preset.id === "custom"
                ? m.reader_ai_preset_custom()
                : preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="ai-field">
        <span className="ai-field-label">{m.reader_ai_protocol()}</span>
        <div className="ai-protocol-row">
          <button
            type="button"
            className={`ai-protocol-btn ${draft.protocol === "openai" ? "is-active" : ""}`}
            onClick={() => {
              if (draft.protocol === "openai") return;
              resetProvider();
              setDraft((prev) => ({ ...prev, protocol: "openai" }));
            }}
          >
            {m.reader_ai_protocol_openai()}
          </button>
          <button
            type="button"
            className={`ai-protocol-btn ${draft.protocol === "anthropic" ? "is-active" : ""}`}
            onClick={() => {
              if (draft.protocol === "anthropic") return;
              resetProvider();
              setDraft((prev) => ({ ...prev, protocol: "anthropic" }));
            }}
          >
            {m.reader_ai_protocol_anthropic()}
          </button>
        </div>
      </div>

      <label className="ai-field">
        <span className="ai-field-label">{m.reader_ai_base_url()}</span>
        <input
          type="url"
          value={draft.baseUrl}
          onChange={(event) => {
            resetProvider();
            setDraft((prev) => ({ ...prev, baseUrl: event.target.value }));
          }}
          placeholder="https://api.deepseek.com/v1"
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      <label className="ai-field">
        <span className="ai-field-label">{m.reader_ai_api_key()}</span>
        <div className="ai-key-input">
          <input
            type={showKey ? "text" : "password"}
            value={draft.apiKey}
            onChange={(event) => {
              resetProvider();
              setDraft((prev) => ({ ...prev, apiKey: event.target.value }));
            }}
            placeholder="sk-..."
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="ai-key-toggle"
            onClick={() => setShowKey((visible) => !visible)}
            aria-label={
              showKey ? m.reader_ai_hide_key() : m.reader_ai_show_key()
            }
          >
            {showKey ? (
              <EyeOff size={15} aria-hidden="true" />
            ) : (
              <Eye size={15} aria-hidden="true" />
            )}
          </button>
        </div>
      </label>

      <div className="ai-field">
        <div className="ai-field-row">
          <span className="ai-field-label">{m.reader_ai_model()}</span>
          <button
            type="button"
            className="ai-fetch-models-btn"
            disabled={fetchingModels || !draft.baseUrl.trim()}
            onClick={() => void handleFetchModels()}
          >
            <RefreshCw
              size={12}
              aria-hidden="true"
              className={fetchingModels ? "is-spinning" : ""}
            />
            <span>
              {fetchingModels
                ? m.reader_ai_fetching_models()
                : m.reader_ai_fetch_models()}
            </span>
          </button>
        </div>
        <input
          type="text"
          value={draft.model}
          onChange={(event) => {
            resetTest();
            setDraft((prev) => ({ ...prev, model: event.target.value }));
          }}
          placeholder={selectedPreset.placeholderModel}
          aria-label={m.reader_ai_model()}
          autoComplete="off"
          spellCheck={false}
        />
        {fetchedModels.length > 0 && (
          <select
            className="ai-model-select"
            value={fetchedModels.includes(draft.model) ? draft.model : ""}
            onChange={(event) => {
              if (!event.target.value) return;
              resetTest();
              setDraft((prev) => ({ ...prev, model: event.target.value }));
            }}
            aria-label={m.reader_ai_select_model()}
          >
            <option value="">{m.reader_ai_select_model()}</option>
            {fetchedModels.map((modelId) => (
              <option key={modelId} value={modelId}>
                {modelId}
              </option>
            ))}
          </select>
        )}
        {modelFetchState && (
          <p
            className={`ai-model-status ${modelFetchState.kind === "ok" ? "is-ok" : "is-error"}`}
          >
            {modelFetchState.message}
          </p>
        )}
      </div>

      <AiAdvancedSettings
        draft={draft}
        setDraft={setDraft}
        advancedOpen={settings.advancedOpen}
        setAdvancedOpen={settings.setAdvancedOpen}
        paramsModified={settings.paramsModified}
        handleResetParams={settings.handleResetParams}
      />

      <p className="preferences-ai-note">{m.reader_ai_privacy_note()}</p>

      {testState && (
        <div
          className={`ai-test-feedback ${testState.kind === "ok" ? "is-ok" : "is-error"}`}
        >
          {testState.kind === "ok" ? (
            <Check size={14} aria-hidden="true" />
          ) : (
            <AlertCircle size={14} aria-hidden="true" />
          )}
          <span>{testState.message}</span>
        </div>
      )}

      {settings.saveFailed && (
        <p className="ai-test-feedback is-error" role="alert">
          {m.reader_ai_config_failed()}
        </p>
      )}
      <div className="preferences-ai-actions">
        <button
          type="button"
          className="cta-secondary cta-sm"
          disabled={
            testing ||
            !draft.baseUrl.trim() ||
            !draft.apiKey.trim() ||
            !draft.model.trim()
          }
          onClick={() => void handleTest()}
        >
          {testing ? m.reader_ai_testing() : m.reader_ai_test()}
        </button>
        <button
          type="button"
          className="cta-primary cta-sm"
          onClick={handleSave}
        >
          {savedNotice ? (
            <>
              <Check size={14} aria-hidden="true" />
              {m.reader_ai_config_saved()}
            </>
          ) : (
            m.reader_ai_save_config()
          )}
        </button>
      </div>
    </div>
  );
}

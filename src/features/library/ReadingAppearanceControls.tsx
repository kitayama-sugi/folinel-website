import { Minus, Plus } from "lucide-react";
import { useState, useCallback, type ReactNode } from "react";
import * as m from "../../paraglide/messages.js";
import {
  MIN_FONT_SIZE,
  MAX_FONT_SIZE,
  readStoredAppearance,
  writeStoredAppearance,
  type ReaderAppearance,
} from "./preferences";

export function useReadingAppearance() {
  const [appearance, setAppearance] = useState(readStoredAppearance);
  const updateAppearance = useCallback(
    (updater: (prev: ReaderAppearance) => ReaderAppearance) => {
      const next = updater(appearance);
      writeStoredAppearance(next);
      setAppearance(next);
    },
    [appearance],
  );
  return { appearance, updateAppearance };
}

function Row({
  label,
  preferences,
  children,
}: {
  label: string;
  preferences: boolean;
  children: ReactNode;
}) {
  if (preferences)
    return (
      <div className="preferences-row">
        <div className="preferences-row-copy">
          <span className="preferences-row-label">{label}</span>
        </div>
        <div className="preferences-control">{children}</div>
      </div>
    );
  return (
    <div className="reader-appearance-row">
      <span className="reader-appearance-label">{label}</span>
      {children}
    </div>
  );
}

export function ReadingAppearanceControls({
  appearance,
  updateAppearance,
  preferences = false,
}: {
  appearance: ReaderAppearance;
  updateAppearance: (
    updater: (prev: ReaderAppearance) => ReaderAppearance,
  ) => void;
  preferences?: boolean;
}) {
  return (
    <>
      <Row label={m.reader_font_family()} preferences={preferences}>
        <div
          className="reader-segmented"
          role="group"
          aria-label={m.reader_font_family()}
        >
          {(
            [
              ["sans", m.reader_font_sans()],
              ["serif", m.reader_font_serif()],
              ["mono", m.reader_font_mono()],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={appearance.font === value ? "is-active" : ""}
              aria-pressed={appearance.font === value}
              onClick={() =>
                updateAppearance((prev) => ({ ...prev, font: value }))
              }
            >
              {label}
            </button>
          ))}
        </div>
      </Row>
      <Row label={m.reader_font_size()} preferences={preferences}>
        <div
          className="reader-stepper"
          role="group"
          aria-label={m.reader_font_size()}
        >
          <button
            type="button"
            disabled={appearance.size <= MIN_FONT_SIZE}
            onClick={() =>
              updateAppearance((prev) => ({
                ...prev,
                size: Math.max(MIN_FONT_SIZE, prev.size - 1),
              }))
            }
            aria-label={m.reader_font_decrease()}
          >
            <Minus size={14} aria-hidden="true" />
          </button>
          <span className="reader-stepper-value">{appearance.size}px</span>
          <button
            type="button"
            disabled={appearance.size >= MAX_FONT_SIZE}
            onClick={() =>
              updateAppearance((prev) => ({
                ...prev,
                size: Math.min(MAX_FONT_SIZE, prev.size + 1),
              }))
            }
            aria-label={m.reader_font_increase()}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
      </Row>
      <Row label={m.reader_line_height()} preferences={preferences}>
        <div
          className="reader-segmented"
          role="group"
          aria-label={m.reader_line_height()}
        >
          {(
            [
              ["compact", m.reader_line_compact()],
              ["standard", m.reader_line_standard()],
              ["relaxed", m.reader_line_relaxed()],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={appearance.lineHeight === value ? "is-active" : ""}
              aria-pressed={appearance.lineHeight === value}
              onClick={() =>
                updateAppearance((prev) => ({
                  ...prev,
                  lineHeight: value,
                }))
              }
            >
              {label}
            </button>
          ))}
        </div>
      </Row>
      <Row label={m.reader_width()} preferences={preferences}>
        <div
          className="reader-segmented"
          role="group"
          aria-label={m.reader_width()}
        >
          {(
            [
              ["narrow", m.reader_width_narrow()],
              ["standard", m.reader_width_standard()],
              ["wide", m.reader_width_wide()],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={appearance.width === value ? "is-active" : ""}
              aria-pressed={appearance.width === value}
              onClick={() =>
                updateAppearance((prev) => ({
                  ...prev,
                  width: value,
                }))
              }
            >
              {label}
            </button>
          ))}
        </div>
      </Row>
    </>
  );
}

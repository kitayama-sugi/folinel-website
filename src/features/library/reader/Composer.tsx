import { X } from "lucide-react";
import { useModalFocus } from "../useModalFocus";
import { errorMessage } from "../../../lib/api";
import * as m from "../../../paraglide/messages.js";

export function Composer({
  title,
  value,
  onChange,
  onClose,
  onSubmit,
  busy,
  error,
}: {
  title: string;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
  busy: boolean;
  error: unknown;
  onSubmit: () => void;
}) {
  const dialog = useModalFocus(() => {
    if (!busy) onClose();
  });
  return (
    <div
      className="composer-backdrop"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        className="composer"
        role="dialog"
        ref={dialog}
        tabIndex={-1}
        aria-label={title}
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="composer-head">
          <strong>{title}</strong>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label={m.library_close()}
          >
            <X size={16} />
          </button>
        </div>
        <textarea
          data-initial-focus
          aria-label={title}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={m.reader_note_placeholder()}
        />
        {error != null && (
          <p className="form-notice" role="alert">
            {errorMessage(error)}
          </p>
        )}
        <div className="composer-actions">
          <button type="button" className="cta-secondary" onClick={onClose}>
            {m.library_cancel()}
          </button>
          <button
            type="button"
            className="cta-primary"
            onClick={onSubmit}
            disabled={busy}
          >
            {m.library_save()}
          </button>
        </div>
      </div>
    </div>
  );
}

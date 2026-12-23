import { LogOut, X } from "lucide-react";
import { useModalFocus } from "../useModalFocus";
import { errorMessage } from "../../../lib/api";
import * as m from "../../../paraglide/messages.js";

export function SignOutConfirmModal({
  busy,
  error,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialog = useModalFocus(() => {
    if (!busy) onClose();
  });

  return (
    <div
      className="composer-backdrop"
      role="presentation"
      onMouseDown={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="composer taxonomy-modal"
        role="alertdialog"
        ref={dialog}
        tabIndex={-1}
        aria-modal="true"
        aria-label={m.library_logout_confirm_title()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="composer-head">
          <strong>{m.library_logout_confirm_title()}</strong>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label={m.library_close()}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="taxonomy-modal-body">
          <p className="taxonomy-delete-copy">
            {m.library_logout_confirm_body()}
          </p>
          {error != null && (
            <p className="form-notice" role="alert">
              {errorMessage(error)}
            </p>
          )}
        </div>

        <div className="composer-actions">
          <button
            type="button"
            className="cta-secondary"
            onClick={onClose}
            disabled={busy}
          >
            {m.library_cancel()}
          </button>
          <button
            type="button"
            className="cta-danger"
            onClick={onConfirm}
            disabled={busy}
          >
            <LogOut size={15} aria-hidden="true" />
            <span>
              {busy
                ? m.account_logout_pending()
                : m.library_logout_confirm_action()}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

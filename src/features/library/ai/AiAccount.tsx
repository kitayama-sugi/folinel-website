import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { getAccountSession } from "../../auth/api";
import { sessionRevision, useVerifiedUserId } from "../../auth/session";
import * as m from "../../../paraglide/messages.js";
import { useModalFocus } from "../useModalFocus";

export function AiPendingDialog({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useModalFocus(onClose);
  return (
    <div className="composer-backdrop">
      <div
        className="composer"
        role="dialog"
        aria-modal="true"
        aria-label={m.reader_ai_panel_title()}
        ref={dialog}
        tabIndex={-1}
      >
        {children}
        <button type="button" className="cta-secondary" onClick={onClose}>
          {m.library_close()}
        </button>
      </div>
    </div>
  );
}

export function AiAccount({
  children,
  onClose,
}: {
  children: ReactNode;
  onClose?: () => void;
}) {
  const owner = useVerifiedUserId();
  const session = useQuery({
    queryKey: ["account", "session", sessionRevision()],
    queryFn: ({ signal }) => getAccountSession(signal),
    enabled: !owner,
    retry: false,
    staleTime: 30_000,
  });
  if (owner) return children;
  const status = (
    <div className="preferences-group" role="status">
      {session.isFetching ? (
        m.account_loading()
      ) : (
        <>
          <p>{m.reader_ai_verify()}</p>
          <button
            type="button"
            className="cta-secondary"
            onClick={() => void session.refetch()}
          >
            {m.account_reload()}
          </button>
        </>
      )}
    </div>
  );
  return onClose ? (
    <AiPendingDialog onClose={onClose}>{status}</AiPendingDialog>
  ) : (
    status
  );
}

import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import * as m from "../../../paraglide/messages.js";
import { formatAccountDate } from "../../account/api";
import type { LibraryPreferencesModalProps } from "./types";

export function AccountPreferences({
  email,
  planLabel,
  planIsPaid,
  planExpiresAt,
  onClose,
}: Pick<
  LibraryPreferencesModalProps,
  "email" | "planLabel" | "planIsPaid" | "planExpiresAt" | "onClose"
>) {
  return (
    <div className="preferences-group">
      <div className="preferences-row">
        <div className="preferences-row-copy">
          <span className="preferences-row-label">
            {m.library_preferences_account_email()}
          </span>
        </div>
        <span className="preferences-row-value">{email ?? "—"}</span>
      </div>

      <div className="preferences-row">
        <div className="preferences-row-copy">
          <span className="preferences-row-label">
            {m.library_preferences_account_plan()}
          </span>
          {planExpiresAt && (
            <span className="preferences-row-desc">
              {m.library_preferences_account_expires({
                date: formatAccountDate(planExpiresAt),
              })}
            </span>
          )}
        </div>
        <span className={`library-plan-badge ${planIsPaid ? "is-paid" : ""}`}>
          {planLabel}
        </span>
      </div>

      <div className="preferences-row">
        <div className="preferences-row-copy">
          <span className="preferences-row-label">
            {m.library_preferences_account_manage()}
          </span>
          <span className="preferences-row-desc">
            {m.library_preferences_account_manage_desc()}
          </span>
        </div>
        <div className="preferences-control">
          <Link
            to="/account"
            className="preferences-link-btn"
            onClick={onClose}
          >
            <span>{m.nav_account()}</span>
            <ExternalLink size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

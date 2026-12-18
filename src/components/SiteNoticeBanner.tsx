import { ArrowUpRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { isExternalActionUrl, useSiteNotice } from "../lib/slots";
import * as m from "../paraglide/messages.js";

const DISMISSED_STORAGE_KEY = "lateron_dismissed_notice_id";

function readDismissedNoticeId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(DISMISSED_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeDismissedNoticeId(id: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISMISSED_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function SiteNoticeBanner() {
  const notice = useSiteNotice();
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  useEffect(() => {
    setDismissedId(readDismissedNoticeId());
  }, []);

  if (!notice) return null;
  if (notice.dismissible && dismissedId === notice.id) return null;

  const external = notice.actionUrl
    ? isExternalActionUrl(notice.actionUrl)
    : false;

  const handleDismiss = () => {
    setDismissedId(notice.id);
    writeDismissedNoticeId(notice.id);
  };

  return (
    <div
      className={`site-notice-bar site-notice-${notice.tone}`}
      role="region"
      aria-label={m.site_notice_aria()}
    >
      <div className="site-notice-inner">
        <div className="site-notice-copy">
          {notice.badge && (
            <span className="site-notice-badge">{notice.badge}</span>
          )}
          <span className="site-notice-message">{notice.message}</span>
          {notice.actionUrl && notice.actionLabel && (
            <a
              href={notice.actionUrl}
              className="site-notice-link"
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
            >
              <span>{notice.actionLabel}</span>
              {external && <ArrowUpRight size={13} aria-hidden="true" />}
            </a>
          )}
        </div>

        {notice.dismissible && (
          <button
            type="button"
            className="site-notice-close"
            aria-label={m.site_notice_dismiss_aria()}
            onClick={handleDismiss}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

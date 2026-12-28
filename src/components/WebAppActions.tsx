import { getAppUrl } from "../lib/site";
import * as m from "../paraglide/messages.js";

interface WebAppActionsProps {
  className: string;
  onNavigate?: () => void;
}

export function WebAppActions({ className, onNavigate }: WebAppActionsProps) {
  return (
    <div className={className}>
      <a
        href={getAppUrl("/login")}
        className="nav-login-btn"
        onClick={onNavigate}
      >
        {m.nav_login()}
      </a>
      <a
        href={getAppUrl("/")}
        className="nav-open-web-btn"
        onClick={onNavigate}
      >
        {m.nav_open_web()}
      </a>
    </div>
  );
}

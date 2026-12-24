import { Link } from "@tanstack/react-router";
import { useNavAccount } from "../features/auth/hooks";
import * as m from "../paraglide/messages.js";

interface NavAuthActionsProps {
  className: string;
  onNavigate?: () => void;
}

export function NavAuthActions({ className, onNavigate }: NavAuthActionsProps) {
  const { signedIn, email } = useNavAccount();

  if (signedIn) {
    const label = email ?? m.nav_account();
    return (
      <div className={className}>
        <Link
          to="/library"
          search={{ read: undefined }}
          className="nav-login-btn"
          onClick={onNavigate}
        >
          {m.library_open()}
        </Link>
        <Link
          to="/account"
          className="nav-account-btn"
          title={label}
          onClick={onNavigate}
        >
          <span className="nav-account-avatar" aria-hidden="true">
            {(email?.[0] ?? "L").toUpperCase()}
          </span>
          <span className="nav-account-email">{label}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className={className}>
      {import.meta.env.DEV && (
        <Link
          to="/library"
          search={{ read: undefined }}
          className="nav-login-btn"
          onClick={onNavigate}
        >
          {m.library_open()}
        </Link>
      )}
      <Link to="/login" className="nav-login-btn" onClick={onNavigate}>
        {m.nav_login()}
      </Link>
      <Link to="/register" className="nav-signup-btn" onClick={onNavigate}>
        {m.nav_register()}
      </Link>
    </div>
  );
}

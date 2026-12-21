import { Check, ChevronDown, Globe } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  getLocale,
  getLocaleOption,
  LOCALE_OPTIONS,
  switchLocale,
  type Locale,
} from "../lib/i18n";
import * as m from "../paraglide/messages.js";

export function LanguageSwitcher({
  placement = "down",
}: {
  placement?: "down" | "up";
} = {}) {
  const currentLocale = getLocale();
  const current = getLocaleOption(currentLocale);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleSelect(locale: Locale) {
    setOpen(false);
    switchLocale(locale);
  }

  return (
    <div
      className={`lang-switcher ${placement === "up" ? "lang-switcher-up" : ""}`}
      ref={containerRef}
    >
      <button
        type="button"
        className="lang-toggle"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={m.language_switch_aria({ language: current.nativeLabel })}
        title={m.language_switch_title()}
        onClick={() => setOpen((value) => !value)}
      >
        <Globe size={15} aria-hidden="true" />
        <span className="lang-toggle-code">{current.shortLabel}</span>
        <ChevronDown
          size={13}
          aria-hidden="true"
          className={`lang-toggle-chevron ${open ? "is-open" : ""}`}
        />
      </button>

      {open && (
        <div
          id={menuId}
          className={`lang-menu ${placement === "up" ? "lang-menu-up" : ""}`}
          role="menu"
          aria-label={m.language_menu_aria()}
        >
          {LOCALE_OPTIONS.map((option) => {
            const active = option.code === currentLocale;
            return (
              <button
                key={option.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                className={`lang-menu-item ${active ? "is-active" : ""}`}
                onClick={() => handleSelect(option.code)}
              >
                <span className="lang-menu-label">{option.nativeLabel}</span>
                {active && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { Check, ChevronDown, Globe } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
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
  open: controlledOpen,
  onOpenChange,
}: {
  placement?: "down" | "up";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} = {}) {
  const currentLocale = getLocale();
  const current = getLocaleOption(currentLocale);
  const selectedIndex = Math.max(
    0,
    LOCALE_OPTIONS.findIndex((item) => item.code === currentLocale),
  );
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = useCallback(
    (value: boolean) => {
      if (controlledOpen === undefined) setInternalOpen(value);
      onOpenChange?.(value);
    },
    [controlledOpen, onOpenChange],
  );
  const [focusedIndex, setFocusedIndex] = useState(selectedIndex);
  const containerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();
  const toggleId = `${menuId}-toggle`;

  useEffect(() => {
    if (!open) return;
    itemRefs.current[selectedIndex]?.focus();
  }, [open, selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, setOpen]);

  function handleSelect(locale: Locale) {
    setOpen(false);
    toggleRef.current?.focus();
    switchLocale(locale);
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let nextIndex: number;
    if (event.key === "ArrowDown")
      nextIndex = (focusedIndex + 1) % LOCALE_OPTIONS.length;
    else if (event.key === "ArrowUp")
      nextIndex =
        (focusedIndex - 1 + LOCALE_OPTIONS.length) % LOCALE_OPTIONS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = LOCALE_OPTIONS.length - 1;
    else return; // Native buttons activate with Enter / Space; Tab is not trapped.
    event.preventDefault();
    setFocusedIndex(nextIndex);
    itemRefs.current[nextIndex]?.focus();
  }

  return (
    <div
      className={`lang-switcher ${placement === "up" ? "lang-switcher-up" : ""}`}
      ref={containerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={toggleRef}
        id={toggleId}
        type="button"
        className="lang-toggle"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={m.language_switch_aria({ language: current.nativeLabel })}
        title={m.language_switch_title()}
        onClick={() => {
          setOpen(!open);
          if (open) toggleRef.current?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (open) itemRefs.current[focusedIndex]?.focus();
          }
        }}
      >
        <Globe size={15} aria-hidden="true" />
        <span className="lang-toggle-code">{current.shortLabel}</span>
        <ChevronDown
          size={13}
          aria-hidden="true"
          className={`lang-toggle-chevron ${open ? "is-open" : ""}`}
        />
      </button>

      <div
        id={menuId}
        hidden={!open}
        className={`lang-menu ${placement === "up" ? "lang-menu-up" : ""}`}
        role="menu"
        tabIndex={-1}
        aria-labelledby={toggleId}
        onKeyDown={handleMenuKeyDown}
      >
        {LOCALE_OPTIONS.map((option, index) => {
          const active = option.code === currentLocale;
          return (
            <button
              key={option.code}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              tabIndex={open && index === focusedIndex ? 0 : -1}
              className={`lang-menu-item ${active ? "is-active" : ""}`}
              onFocus={() => setFocusedIndex(index)}
              onClick={() => handleSelect(option.code)}
            >
              <span className="lang-menu-label">{option.nativeLabel}</span>
              {active && <Check size={14} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

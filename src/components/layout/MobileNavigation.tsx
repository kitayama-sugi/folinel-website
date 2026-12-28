import { Menu, X } from "lucide-react";
import type { Ref } from "react";
import * as m from "../../paraglide/messages.js";

export function MobileNavigation({
  controls,
  toggleRef,
  open,
  onToggle,
}: {
  controls: string;
  toggleRef: Ref<HTMLButtonElement>;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      ref={toggleRef}
      type="button"
      className="nav-toggle"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={open ? m.nav_close_aria() : m.nav_open_aria()}
      onClick={onToggle}
    >
      {open ? (
        <X size={19} aria-hidden="true" />
      ) : (
        <Menu size={19} aria-hidden="true" />
      )}
    </button>
  );
}

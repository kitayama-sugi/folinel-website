import { useLayoutEffect, useRef, type RefObject } from "react";

const dialogs: HTMLElement[] = [];
const tabbable =
  "button, input, textarea, select, a[href], summary, [tabindex]";

function visible(element: HTMLElement) {
  return (
    element.tabIndex >= 0 &&
    !element.matches(":disabled") &&
    !element.closest("[inert]") &&
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === "visible"
  );
}

export function useModalFocus<T extends HTMLElement = HTMLDivElement>(
  onClose: () => void,
  suppliedRef?: RefObject<T | null>,
) {
  const localRef = useRef<T>(null);
  const ref = suppliedRef ?? localRef;
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialogs.push(dialog);
    const controls = () =>
      Array.from(dialog.querySelectorAll<HTMLElement>(tabbable)).filter(
        visible,
      );
    const initial = dialog.querySelector<HTMLElement>(
      '[data-initial-focus], [aria-selected="true"]',
    );
    (initial && visible(initial) ? initial : (controls()[0] ?? dialog)).focus({
      preventScroll: true,
    });
    function handleKey(event: KeyboardEvent) {
      if (
        !dialog ||
        dialogs.at(-1) !== dialog ||
        event.isComposing ||
        event.defaultPrevented
      )
        return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        close.current();
      } else if (event.key === "Tab") {
        const items = controls();
        const first = items[0] ?? dialog;
        const last = items.at(-1) ?? dialog;
        const active = document.activeElement;
        if (
          !items.includes(active as HTMLElement) ||
          active === (event.shiftKey ? first : last)
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus({ preventScroll: true });
        }
      }
    }
    window.addEventListener("keydown", handleKey, true);
    return () => {
      window.removeEventListener("keydown", handleKey, true);
      const top = dialogs.at(-1) === dialog;
      dialogs.splice(dialogs.indexOf(dialog), 1);
      if (!top) return;
      if (trigger instanceof HTMLElement && visible(trigger))
        trigger.focus({ preventScroll: true });
      else {
        const fallback = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".library-mobile-open, .library-account-card, .reader-toolbar-left button",
          ),
        ).find(visible);
        fallback?.focus({ preventScroll: true });
      }
    };
  }, [ref]);
  return ref;
}

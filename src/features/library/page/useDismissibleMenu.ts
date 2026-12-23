import { useEffect, useState } from "react";

export function useDismissibleMenu<T>(selector: string, closed: T) {
  const [menu, setMenu] = useState<T>(closed);
  useEffect(() => {
    if (menu === closed) return;
    const handlePointerDown = (event: globalThis.MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(selector)) return;
      setMenu(closed);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(closed);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menu, closed, selector]);

  return [menu, setMenu] as const;
}

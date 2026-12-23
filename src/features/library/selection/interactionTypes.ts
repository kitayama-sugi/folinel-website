import type { Anchor } from "../api";
import type { CaretRange } from "../selection";

export type SelectionSource = "gesture" | "mark";

export interface CustomSelectionPayload {
  quote: string;
  anchors: Anchor[];
  source: SelectionSource;
}

export type ApplyCaretRange = (
  nextRange: CaretRange | null,
  options?: { keepPreviousOnEmpty?: boolean; source?: SelectionSource },
) => boolean;

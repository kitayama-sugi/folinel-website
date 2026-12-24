import type { LibrarySort, LibraryViewMode } from "../model";
import type { LibraryCardDisplay } from "../preferences";

export type PreferencesTab =
  "general" | "library" | "reading" | "ai" | "account";

export interface LibraryPreferencesModalProps {
  initialTab?: PreferencesTab;
  email: string | null;
  planLabel: string;
  planIsPaid: boolean;
  planExpiresAt: string | null;
  viewMode: LibraryViewMode;
  sort: LibrarySort;
  cardDisplay: LibraryCardDisplay;
  onChangeViewMode: (next: LibraryViewMode) => void;
  onChangeSort: (next: LibrarySort) => void;
  onChangeCardDisplay: (patch: Partial<LibraryCardDisplay>) => void;
  onClose: () => void;
}

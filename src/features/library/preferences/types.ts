import type { LibrarySort, LibraryViewMode } from "../model";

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
  onChangeViewMode: (next: LibraryViewMode) => void;
  onChangeSort: (next: LibrarySort) => void;
  onClose: () => void;
}

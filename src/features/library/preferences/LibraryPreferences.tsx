import { Columns2, List as ListIcon } from "lucide-react";
import * as m from "../../../paraglide/messages.js";
import type { LibrarySort } from "../model";
import type { LibraryPreferencesModalProps } from "./types";

export function LibraryPreferences({
  viewMode,
  sort,
  onChangeViewMode,
  onChangeSort,
}: Pick<
  LibraryPreferencesModalProps,
  "viewMode" | "sort" | "onChangeViewMode" | "onChangeSort"
>) {
  return (
    <div className="preferences-group">
      <div className="preferences-row">
        <div className="preferences-row-copy">
          <span className="preferences-row-label">
            {m.library_preferences_view()}
          </span>
          <span className="preferences-row-desc">
            {m.library_preferences_view_desc()}
          </span>
        </div>
        <div className="preferences-control">
          <div className="reader-segmented" role="group">
            <button
              type="button"
              className={viewMode === "grid" ? "is-active" : ""}
              aria-pressed={viewMode === "grid"}
              onClick={() => onChangeViewMode("grid")}
            >
              <Columns2 size={13} aria-hidden="true" />
              {m.library_view_grid()}
            </button>
            <button
              type="button"
              className={viewMode === "list" ? "is-active" : ""}
              aria-pressed={viewMode === "list"}
              onClick={() => onChangeViewMode("list")}
            >
              <ListIcon size={13} aria-hidden="true" />
              {m.library_view_list()}
            </button>
          </div>
        </div>
      </div>

      <div className="preferences-row">
        <div className="preferences-row-copy">
          <span className="preferences-row-label">
            {m.library_preferences_sort()}
          </span>
          <span className="preferences-row-desc">
            {m.library_preferences_sort_desc()}
          </span>
        </div>
        <div className="preferences-control">
          <select
            className="preferences-select"
            value={sort}
            onChange={(event) =>
              onChangeSort(event.target.value as LibrarySort)
            }
            aria-label={m.library_preferences_sort()}
          >
            <option value="newest">{m.library_sort_newest()}</option>
            <option value="oldest">{m.library_sort_oldest()}</option>
            <option value="title">{m.library_sort_title()}</option>
          </select>
        </div>
      </div>
    </div>
  );
}

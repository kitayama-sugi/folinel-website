import { Columns2, List as ListIcon } from "lucide-react";
import * as m from "../../../paraglide/messages.js";
import type { LibrarySort } from "../model";
import type { LibraryCardDisplay } from "../preferences";
import type { LibraryPreferencesModalProps } from "./types";

export function LibraryPreferences({
  viewMode,
  sort,
  cardDisplay,
  onChangeViewMode,
  onChangeSort,
  onChangeCardDisplay,
}: Pick<
  LibraryPreferencesModalProps,
  | "viewMode"
  | "sort"
  | "cardDisplay"
  | "onChangeViewMode"
  | "onChangeSort"
  | "onChangeCardDisplay"
>) {
  const cardDisplayItems: Array<{
    key: keyof LibraryCardDisplay;
    label: string;
    desc: string;
  }> = [
    {
      key: "showTags",
      label: m.library_preferences_card_tags(),
      desc: m.library_preferences_card_tags_desc(),
    },
    {
      key: "showFolder",
      label: m.library_preferences_card_folder(),
      desc: m.library_preferences_card_folder_desc(),
    },
    {
      key: "showProgress",
      label: m.library_preferences_card_progress(),
      desc: m.library_preferences_card_progress_desc(),
    },
    {
      key: "showHighlights",
      label: m.library_preferences_card_highlights(),
      desc: m.library_preferences_card_highlights_desc(),
    },
    {
      key: "showFloatingActions",
      label: m.library_preferences_card_floating_actions(),
      desc: m.library_preferences_card_floating_actions_desc(),
    },
  ];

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

      <div className="preferences-subheading">
        <strong>{m.library_preferences_card_display()}</strong>
        <span>{m.library_preferences_card_display_desc()}</span>
      </div>

      {cardDisplayItems.map(({ key, label, desc }) => {
        const checked = cardDisplay[key];
        return (
          <div key={key} className="preferences-row preferences-row-toggle">
            <div className="preferences-row-copy">
              <span className="preferences-row-label">{label}</span>
              <span className="preferences-row-desc">{desc}</span>
            </div>
            <div className="preferences-control preferences-control-switch">
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={label}
                className={`preferences-switch ${checked ? "is-checked" : ""}`}
                onClick={() => onChangeCardDisplay({ [key]: !checked })}
              >
                <span className="preferences-switch-thumb" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

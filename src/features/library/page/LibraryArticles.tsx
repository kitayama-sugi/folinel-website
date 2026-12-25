import { Library as LibraryIcon } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";
import type { LibraryArticle } from "../api";
import { LibraryItemCard, type LibraryItemCardProps } from "../LibraryItemCard";
import {
  computeMasonryColumnCount,
  distributeMasonryColumns,
  estimateCardWeight,
  type LibraryIndex,
} from "../model";
import * as m from "../../../paraglide/messages.js";
import type { LibraryFilters } from "./useLibraryFilters";

type ToggleFlag = (
  id: string,
  ...args: Parameters<LibraryItemCardProps["onToggleFlag"]>
) => void;

const ArticleCard = memo(function ArticleCard({
  onRead,
  handleToggleFlag,
  ...props
}: Omit<LibraryItemCardProps, "onOpen" | "onToggleFlag"> & {
  onRead: (id: string) => void;
  handleToggleFlag: ToggleFlag;
}) {
  const { id } = props.article.entry;
  return (
    <LibraryItemCard
      {...props}
      onOpen={() => onRead(id)}
      onToggleFlag={(field, value) => handleToggleFlag(id, field, value)}
    />
  );
});

const emptyFolders: LibraryItemCardProps["folders"] = [];
const emptyTags: LibraryItemCardProps["tags"] = [];

function useMasonryColumnCount(
  enabled: boolean,
): [(node: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [columns, setColumns] = useState(2);
  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !element) return;

    const measure = (explicitWidth?: number) => {
      let width = explicitWidth;
      if (width == null) {
        const style = window.getComputedStyle(element);
        const padX =
          (parseFloat(style.paddingLeft) || 0) +
          (parseFloat(style.paddingRight) || 0);
        width = Math.max(0, element.clientWidth - padX);
      }
      const next = computeMasonryColumnCount(width);
      setColumns((current) => (current === next ? current : next));
    };

    measure();

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          measure(entry.contentRect.width);
        } else {
          measure();
        }
      });
      observer.observe(element);
      return () => observer.disconnect();
    }

    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [element, enabled]);
  return [setElement, columns];
}

export function useMasonryLayout(articles: LibraryArticle[], enabled = true) {
  const [setContentWrapEl, masonryColumnCount] = useMasonryColumnCount(enabled);
  const masonryColumns = useMemo(
    () =>
      enabled
        ? distributeMasonryColumns(
            articles,
            masonryColumnCount,
            estimateCardWeight,
          )
        : [],
    [articles, masonryColumnCount, enabled],
  );

  return { setContentWrapEl, masonryColumns };
}

export function LibraryArticles({
  articles,
  index,
  filters,
  layout,
  mutatingId,
  handleToggleFlag,
  onRead,
}: {
  articles: LibraryArticle[];
  index: LibraryIndex;
  filters: Pick<
    LibraryFilters,
    | "viewMode"
    | "cardDisplay"
    | "setFolder"
    | "setTag"
    | "hasActiveFilters"
    | "clearAllFilters"
  >;
  layout: ReturnType<typeof useMasonryLayout>;
  mutatingId: string | null;
  handleToggleFlag: ToggleFlag;
  onRead: (id: string) => void;
}) {
  const {
    viewMode,
    cardDisplay,
    setFolder,
    setTag,
    hasActiveFilters,
    clearAllFilters,
  } = filters;
  const { setContentWrapEl, masonryColumns } = layout;

  function renderArticleCard(article: LibraryArticle) {
    const { id } = article.entry;
    return (
      <ArticleCard
        key={id}
        article={article}
        viewMode={viewMode}
        cardDisplay={cardDisplay}
        folders={index.articleFolders.get(id) ?? emptyFolders}
        tags={index.articleTags.get(id) ?? emptyTags}
        busy={mutatingId === id}
        onRead={onRead}
        handleToggleFlag={handleToggleFlag}
        onSelectFolder={setFolder}
        onSelectTag={setTag}
      />
    );
  }

  return (
    <section className="library-content-wrap" ref={setContentWrapEl}>
      {articles.length > 0 ? (
        viewMode === "grid" ? (
          <div className="library-masonry">
            {masonryColumns.map((column, colIndex) => (
              <div className="library-masonry-col" key={colIndex}>
                {column.map(renderArticleCard)}
              </div>
            ))}
          </div>
        ) : (
          <div className="library-list">{articles.map(renderArticleCard)}</div>
        )
      ) : (
        <div className="library-empty">
          <div className="library-empty-icon">
            <LibraryIcon size={24} aria-hidden="true" />
          </div>
          <h2>
            {hasActiveFilters
              ? m.library_filtered_empty_title()
              : m.library_empty_title()}
          </h2>
          <p>
            {hasActiveFilters
              ? m.library_filtered_empty_description()
              : m.library_empty_description()}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              className="cta-secondary cta-sm"
              onClick={clearAllFilters}
            >
              {m.library_clear_filters()}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

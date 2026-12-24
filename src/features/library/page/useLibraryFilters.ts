import { useCallback, useEffect, useMemo, useState } from "react";
import type { LibrarySnapshot } from "../api";
import {
  buildLibraryIndex,
  filterArticles,
  type LibraryFilter,
  type LibrarySort,
  type LibraryViewMode,
} from "../model";
import {
  DEFAULT_CARD_DISPLAY,
  readStoredCardDisplay,
  readStoredSort,
  readStoredViewMode,
  writeStoredCardDisplay,
  writeStoredSort,
  writeStoredViewMode,
  type LibraryCardDisplay,
} from "../preferences";
import * as m from "../../../paraglide/messages.js";

export function useLibraryFilters(
  snapshot: LibrarySnapshot | undefined,
  read?: string,
) {
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<LibrarySort>("newest");
  const [viewMode, setViewMode] = useState<LibraryViewMode>("grid");
  const [cardDisplay, setCardDisplay] =
    useState<LibraryCardDisplay>(DEFAULT_CARD_DISPLAY);
  const [folder, setFolder] = useState<string>();
  const [tag, setTag] = useState<string>();

  useEffect(() => {
    setViewMode(readStoredViewMode());
    setSort(readStoredSort());
    setCardDisplay(readStoredCardDisplay());
  }, []);

  const updateViewMode = useCallback((next: LibraryViewMode) => {
    setViewMode(next);
    writeStoredViewMode(next);
  }, []);

  const updateSort = useCallback((next: LibrarySort) => {
    setSort(next);
    writeStoredSort(next);
  }, []);

  const updateCardDisplay = useCallback(
    (patch: Partial<LibraryCardDisplay>) => {
      setCardDisplay((current) =>
        writeStoredCardDisplay({ ...current, ...patch }),
      );
    },
    [],
  );
  const index = useMemo(() => buildLibraryIndex(snapshot), [snapshot]);

  const activeFolder = folder ? index.folderById.get(folder) : undefined;
  const activeTag = tag ? index.tagById.get(tag) : undefined;

  const selected = useMemo(
    () => snapshot?.articles.find((article) => article.entry.id === read),
    [snapshot?.articles, read],
  );

  const articles = useMemo(
    () =>
      filterArticles(snapshot?.articles ?? [], index, {
        filter,
        folder: activeFolder?.id,
        tag: activeTag?.id,
        search,
        sort,
      }),
    [
      snapshot?.articles,
      index,
      filter,
      activeFolder?.id,
      activeTag?.id,
      search,
      sort,
    ],
  );

  const { prevArticle, nextArticle } = useMemo(() => {
    if (!selected) return { prevArticle: undefined, nextArticle: undefined };
    const list = articles.some((item) => item.entry.id === selected.entry.id)
      ? articles
      : (snapshot?.articles ?? []);
    const idx = list.findIndex((item) => item.entry.id === selected.entry.id);
    if (idx < 0) return { prevArticle: undefined, nextArticle: undefined };
    const prev = idx > 0 ? list[idx - 1] : undefined;
    const next = idx < list.length - 1 ? list[idx + 1] : undefined;
    return {
      prevArticle: prev
        ? { id: prev.entry.id, title: prev.entry.title || m.library_untitled() }
        : undefined,
      nextArticle: next
        ? { id: next.entry.id, title: next.entry.title || m.library_untitled() }
        : undefined,
    };
  }, [articles, snapshot?.articles, selected]);

  const clearAllFilters = useCallback(() => {
    setFilter("all");
    setFolder(undefined);
    setTag(undefined);
    setSearch("");
  }, []);

  const filterLabel =
    filter === "all"
      ? m.library_all()
      : filter === "unread"
        ? m.library_unread()
        : filter === "starred"
          ? m.library_starred()
          : m.library_archived();

  const headingTitle = activeFolder
    ? activeFolder.name
    : activeTag
      ? `#${activeTag.name}`
      : filterLabel;

  const hasActiveFilters = Boolean(
    filter !== "all" || activeFolder || activeTag || search.trim(),
  );

  return {
    index,
    articles,
    selected,
    prevArticle,
    nextArticle,
    filters: {
      filter,
      setFilter,
      folder,
      setFolder,
      tag,
      setTag,
      search,
      setSearch,
      sort,
      updateSort,
      viewMode,
      updateViewMode,
      cardDisplay,
      updateCardDisplay,
      activeFolder,
      activeTag,
      clearAllFilters,
      filterLabel,
      headingTitle,
      hasActiveFilters,
    },
  };
}

export type LibraryFilters = ReturnType<typeof useLibraryFilters>["filters"];

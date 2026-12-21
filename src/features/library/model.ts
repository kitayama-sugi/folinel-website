import type { LibraryArticle, LibrarySnapshot } from "./api";

export type LibraryFilter = "all" | "unread" | "starred" | "archived";
export type LibrarySort = "newest" | "oldest" | "title";
export type LibraryViewMode = "grid" | "list";

export interface NormalizedFolder {
  id: string;
  name: string;
  parentId?: string;
  color?: string;
  depth: number;
  count: number;
  order: number;
}

export interface NormalizedTag {
  id: string;
  name: string;
  color?: string;
  count: number;
  order: number;
}

export interface LibraryCounts {
  all: number;
  unread: number;
  starred: number;
  archived: number;
}

export interface LibraryIndex {
  folders: NormalizedFolder[];
  tags: NormalizedTag[];
  folderById: Map<string, NormalizedFolder>;
  tagById: Map<string, NormalizedTag>;
  articleFolders: Map<string, NormalizedFolder[]>;
  articleTags: Map<string, NormalizedTag[]>;
  counts: LibraryCounts;
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const NAMED_COLORS: Record<string, string> = {
  red: "#d95c5c",
  pink: "#df6b8f",
  orange: "#d98236",
  yellow: "#c9972c",
  green: "#479361",
  teal: "#2f8f8b",
  blue: "#3b76d8",
  purple: "#8464d6",
  indigo: "#5966d6",
  gray: "#7b7b75",
};

function rowString(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) return trimmed;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }
  return "";
}

function rowNumber(
  row: Record<string, unknown>,
  fallback: number,
  ...keys: string[]
): number {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return fallback;
}

function isRowDeleted(row: Record<string, unknown>): boolean {
  if (row.is_deleted === true || row.is_deleted === 1) return true;
  if (row.deleted === true || row.deleted === 1) return true;
  const deletedAt = row.deleted_at;
  if (typeof deletedAt === "number" && deletedAt > 0) return true;
  if (typeof deletedAt === "string" && deletedAt.trim().length > 0) return true;
  return false;
}

export function sanitizeColor(raw: string): string | undefined {
  if (!raw) return undefined;
  const value = raw.trim();
  if (HEX_COLOR_RE.test(value)) return value;
  const named = NAMED_COLORS[value.toLowerCase()];
  return named;
}

export function articleHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~`|-]/g, " ");
}

export function estimateWordCount(markdown: string): number {
  const plain = stripMarkdown(markdown);
  const cjkCount = (
    plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) ?? []
  ).length;
  const latinWords = (
    plain
      .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
      .match(/[a-zA-Z0-9]+/g) ?? []
  ).length;
  return cjkCount + latinWords;
}

export function estimateReadingMinutes(markdown: string): number {
  const plain = stripMarkdown(markdown);
  const cjkCount = (
    plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) ?? []
  ).length;
  const latinWords = (
    plain
      .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ")
      .match(/[a-zA-Z0-9]+/g) ?? []
  ).length;
  const minutes = cjkCount / 380 + latinWords / 220;
  return Math.max(1, Math.round(minutes));
}

export function domainToneIndex(hostname: string): number {
  let hash = 0;
  for (let i = 0; i < hostname.length; i += 1) {
    hash = (hash * 31 + hostname.charCodeAt(i)) >>> 0;
  }
  return hash % 6;
}

export function buildLibraryIndex(snapshot?: LibrarySnapshot): LibraryIndex {
  const articles = snapshot?.articles ?? [];
  const existingEntryIds = new Set(articles.map((article) => article.entry.id));

  const counts: LibraryCounts = {
    all: articles.length,
    unread: 0,
    starred: 0,
    archived: 0,
  };
  for (const article of articles) {
    const entry = article.entry;
    if (!entry.is_read && !entry.is_archived) counts.unread += 1;
    if (entry.is_starred) counts.starred += 1;
    if (entry.is_archived) counts.archived += 1;
  }

  // Normalize folders
  const rawFolderMap = new Map<string, NormalizedFolder>();
  for (const [idx, row] of (snapshot?.folders ?? []).entries()) {
    if (isRowDeleted(row)) continue;
    const id = rowString(row, "id", "folder_id");
    const name = rowString(row, "name", "title");
    if (!id || !name) continue;
    const parentId = rowString(row, "parent_id", "parentId") || undefined;
    rawFolderMap.set(id, {
      id,
      name,
      parentId: parentId && parentId !== id ? parentId : undefined,
      color: sanitizeColor(rowString(row, "color")),
      depth: 0,
      count: 0,
      order: rowNumber(row, idx, "sort_order", "position", "order"),
    });
  }

  // Normalize tags
  const rawTagMap = new Map<string, NormalizedTag>();
  for (const [idx, row] of (snapshot?.tags ?? []).entries()) {
    if (isRowDeleted(row)) continue;
    const id = rowString(row, "id", "tag_id");
    const name = rowString(row, "name", "title");
    if (!id || !name) continue;
    rawTagMap.set(id, {
      id,
      name,
      color: sanitizeColor(rowString(row, "color")),
      count: 0,
      order: rowNumber(row, idx, "sort_order", "position", "order"),
    });
  }

  // Build entry <-> folder mapping (deduplicated)
  const folderEntrySets = new Map<string, Set<string>>();
  const articleFolderIds = new Map<string, Set<string>>();
  for (const row of snapshot?.entry_folders ?? []) {
    if (isRowDeleted(row)) continue;
    const entryId = rowString(row, "entry_id", "entryId");
    const folderId = rowString(row, "folder_id", "folderId");
    if (!entryId || !folderId) continue;
    if (!existingEntryIds.has(entryId) || !rawFolderMap.has(folderId)) continue;
    let entrySet = folderEntrySets.get(folderId);
    if (!entrySet) {
      entrySet = new Set();
      folderEntrySets.set(folderId, entrySet);
    }
    entrySet.add(entryId);

    let fIds = articleFolderIds.get(entryId);
    if (!fIds) {
      fIds = new Set();
      articleFolderIds.set(entryId, fIds);
    }
    fIds.add(folderId);
  }
  for (const [folderId, folder] of rawFolderMap) {
    folder.count = folderEntrySets.get(folderId)?.size ?? 0;
  }

  // Build entry <-> tag mapping (deduplicated)
  const tagEntrySets = new Map<string, Set<string>>();
  const articleTagIds = new Map<string, Set<string>>();
  for (const row of snapshot?.entry_tags ?? []) {
    if (isRowDeleted(row)) continue;
    const entryId = rowString(row, "entry_id", "entryId");
    const tagId = rowString(row, "tag_id", "tagId");
    if (!entryId || !tagId) continue;
    if (!existingEntryIds.has(entryId) || !rawTagMap.has(tagId)) continue;
    let entrySet = tagEntrySets.get(tagId);
    if (!entrySet) {
      entrySet = new Set();
      tagEntrySets.set(tagId, entrySet);
    }
    entrySet.add(entryId);

    let tIds = articleTagIds.get(entryId);
    if (!tIds) {
      tIds = new Set();
      articleTagIds.set(entryId, tIds);
    }
    tIds.add(tagId);
  }
  for (const [tagId, tag] of rawTagMap) {
    tag.count = tagEntrySets.get(tagId)?.size ?? 0;
  }

  // Tree-sort folders safely (handles missing parents & prevents cycles)
  const childrenByParent = new Map<string, NormalizedFolder[]>();
  const roots: NormalizedFolder[] = [];
  for (const folder of rawFolderMap.values()) {
    if (folder.parentId && rawFolderMap.has(folder.parentId)) {
      const siblings = childrenByParent.get(folder.parentId) ?? [];
      siblings.push(folder);
      childrenByParent.set(folder.parentId, siblings);
    } else {
      roots.push(folder);
    }
  }
  const sortFolders = (list: NormalizedFolder[]) =>
    list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  sortFolders(roots);
  for (const list of childrenByParent.values()) sortFolders(list);

  const folders: NormalizedFolder[] = [];
  const visited = new Set<string>();
  const visit = (item: NormalizedFolder, depth: number) => {
    if (visited.has(item.id)) return;
    visited.add(item.id);
    item.depth = Math.min(depth, 3);
    folders.push(item);
    for (const child of childrenByParent.get(item.id) ?? []) {
      visit(child, depth + 1);
    }
  };
  for (const root of roots) visit(root, 0);
  // Any cyclic leftover folders still appear cleanly at root depth
  for (const folder of sortFolders([...rawFolderMap.values()])) {
    if (!visited.has(folder.id)) visit(folder, 0);
  }

  const tags = [...rawTagMap.values()].sort(
    (a, b) =>
      b.count - a.count || a.order - b.order || a.name.localeCompare(b.name),
  );

  const articleFolders = new Map<string, NormalizedFolder[]>();
  for (const [entryId, ids] of articleFolderIds) {
    articleFolders.set(
      entryId,
      [...ids]
        .map((id) => rawFolderMap.get(id))
        .filter((item): item is NormalizedFolder => Boolean(item)),
    );
  }

  const articleTags = new Map<string, NormalizedTag[]>();
  for (const [entryId, ids] of articleTagIds) {
    articleTags.set(
      entryId,
      [...ids]
        .map((id) => rawTagMap.get(id))
        .filter((item): item is NormalizedTag => Boolean(item)),
    );
  }

  return {
    folders,
    tags,
    folderById: rawFolderMap,
    tagById: rawTagMap,
    articleFolders,
    articleTags,
    counts,
  };
}

export function filterArticles(
  articles: LibraryArticle[],
  index: LibraryIndex,
  options: {
    filter: LibraryFilter;
    folder?: string;
    tag?: string;
    search: string;
    sort: LibrarySort;
  },
): LibraryArticle[] {
  const { filter, folder, tag, search, sort } = options;
  const text = search.trim().toLowerCase();

  const filtered = articles.filter((article) => {
    const entry = article.entry;
    if (filter === "unread" && (entry.is_read || entry.is_archived))
      return false;
    if (filter === "starred" && !entry.is_starred) return false;
    if (filter === "archived" && !entry.is_archived) return false;

    const foldersForArticle = index.articleFolders.get(entry.id) ?? [];
    const tagsForArticle = index.articleTags.get(entry.id) ?? [];
    if (folder && !foldersForArticle.some((item) => item.id === folder))
      return false;
    if (tag && !tagsForArticle.some((item) => item.id === tag)) return false;

    if (!text) return true;
    const haystack = [
      entry.title,
      entry.author,
      entry.summary,
      articleHostname(entry.canonical_url),
      article.markdown,
      article.note?.body ?? "",
      ...article.marks.map((mark) => `${mark.quote} ${mark.note ?? ""}`),
      ...foldersForArticle.map((item) => item.name),
      ...tagsForArticle.map((item) => item.name),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(text);
  });

  return filtered.sort((a, b) =>
    sort === "title"
      ? a.entry.title.localeCompare(b.entry.title)
      : sort === "oldest"
        ? a.entry.saved_at - b.entry.saved_at
        : b.entry.saved_at - a.entry.saved_at,
  );
}

export function descendantFolderIds(
  folders: NormalizedFolder[],
  rootId: string,
): Set<string> {
  const result = new Set<string>([rootId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const folder of folders) {
      if (
        folder.parentId &&
        result.has(folder.parentId) &&
        !result.has(folder.id)
      ) {
        result.add(folder.id);
        expanded = true;
      }
    }
  }
  return result;
}

export function estimateCardWeight(article: LibraryArticle): number {
  const entry = article.entry;
  let weight = 1;
  if (entry.cover_url) weight += 1.45;
  if (entry.title) weight += Math.min(0.7, (entry.title.length / 42) * 0.35);
  if (entry.summary) {
    weight += Math.min(1.15, (entry.summary.length / 95) * 0.55);
  }
  if (article.marks.length > 0) weight += 0.15;
  if (article.note?.body?.trim()) weight += 0.15;
  return weight;
}

export function distributeMasonryColumns<T>(
  items: T[],
  columnCount: number,
  estimateWeight: (item: T) => number = () => 1,
): T[][] {
  const safeCols = Math.max(1, Math.floor(columnCount));
  if (safeCols === 1) return [items];
  const columns: T[][] = Array.from({ length: safeCols }, () => []);
  const heights = Array.from({ length: safeCols }, () => 0);
  for (const item of items) {
    let shortest = 0;
    for (let i = 1; i < safeCols; i += 1) {
      if (heights[i]! < heights[shortest]!) {
        shortest = i;
      }
    }
    columns[shortest]!.push(item);
    heights[shortest]! += Math.max(0.1, estimateWeight(item));
  }
  return columns;
}

export function computeMasonryColumnCount(
  containerWidth: number,
  minColumnWidth = 285,
  gap = 20,
  maxColumns = 6,
): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 2;
  const computed = Math.floor((containerWidth + gap) / (minColumnWidth + gap));
  return Math.max(2, Math.min(maxColumns, computed));
}

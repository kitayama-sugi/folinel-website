import { describe, expect, it } from "bun:test";
import type {
  LibraryArticle,
  LibrarySnapshot,
} from "../src/features/library/api";
import {
  articleHostname,
  buildLibraryIndex,
  computeMasonryColumnCount,
  descendantFolderIds,
  distributeMasonryColumns,
  domainToneIndex,
  estimateCardWeight,
  estimateReadingMinutes,
  estimateWordCount,
  filterArticles,
  sanitizeColor,
} from "../src/features/library/model";

function makeArticle(
  id: string,
  overrides: Partial<LibraryArticle["entry"]> = {},
  extra: Partial<Omit<LibraryArticle, "entry">> = {},
): LibraryArticle {
  return {
    entry: {
      id,
      canonical_url: `https://www.example.com/${id}`,
      title: `Article ${id}`,
      saved_at: 1_700_000_000,
      ...overrides,
    },
    markdown: extra.markdown ?? "Default body text for reading.",
    metadata: extra.metadata ?? {},
    marks: extra.marks ?? [],
    note: extra.note,
    position: extra.position,
  };
}

describe("library model helpers", () => {
  it("sanitizes hex and named colors while rejecting unsafe values", () => {
    expect(sanitizeColor("#3a7")).toBe("#3a7");
    expect(sanitizeColor(" #2554c7 ")).toBe("#2554c7");
    expect(sanitizeColor("blue")).toBe("#3b76d8");
    expect(sanitizeColor("GREEN")).toBe("#479361");
    expect(sanitizeColor("")).toBeUndefined();
    expect(sanitizeColor("red; background:url(x)")).toBeUndefined();
    expect(sanitizeColor("rgb(1,2,3)")).toBeUndefined();
  });

  it("extracts hostnames safely", () => {
    expect(articleHostname("https://www.lateron.app/articles/1")).toBe(
      "lateron.app",
    );
    expect(articleHostname("https://blog.example.org/post")).toBe(
      "blog.example.org",
    );
    expect(articleHostname("not-a-url")).toBe("");
  });

  it("estimates reading minutes for Latin, CJK, and mixed content", () => {
    expect(estimateReadingMinutes("")).toBe(1);
    expect(estimateReadingMinutes("word ".repeat(440))).toBe(2);
    expect(estimateReadingMinutes("阅读".repeat(570))).toBe(3);
  });

  it("produces deterministic tone indices within 0..5", () => {
    const first = domainToneIndex("lateron.app");
    expect(first).toBe(domainToneIndex("lateron.app"));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThanOrEqual(5);
  });
});

describe("buildLibraryIndex", () => {
  it("computes counts, nested folder hierarchy, cycle safety, and deduplicated links", () => {
    const snapshot: LibrarySnapshot = {
      articles: [
        makeArticle("a1", {
          is_read: false,
          is_starred: true,
          is_archived: false,
        }),
        makeArticle("a2", {
          is_read: true,
          is_starred: false,
          is_archived: false,
        }),
        makeArticle("a3", {
          is_read: false,
          is_starred: true,
          is_archived: true,
        }),
      ],
      folders: [
        { id: "f-root", name: "Reading", sort_order: 1, color: "blue" },
        {
          id: "f-child",
          name: "Essays",
          parent_id: "f-root",
          sort_order: 2,
          color: "#479361",
        },
        { id: "f-deleted", name: "Trash", is_deleted: 1 },
        {
          id: "f-cycle-a",
          name: "Cycle A",
          parent_id: "f-cycle-b",
          sort_order: 3,
        },
        {
          id: "f-cycle-b",
          name: "Cycle B",
          parent_id: "f-cycle-a",
          sort_order: 4,
        },
      ],
      tags: [
        { id: "t-design", name: "Design", color: "purple" },
        { id: "t-systems", name: "Systems", color: "#d98236" },
        { id: "t-removed", name: "Old", deleted_at: 1_700_000_100 },
      ],
      entry_folders: [
        { entry_id: "a1", folder_id: "f-root" },
        { entry_id: "a1", folder_id: "f-root" }, // duplicate should be deduped
        { entry_id: "a2", folder_id: "f-child" },
        { entry_id: "a3", folder_id: "f-child", is_deleted: true },
        { entry_id: "missing", folder_id: "f-root" },
      ],
      entry_tags: [
        { entry_id: "a1", tag_id: "t-systems" },
        { entry_id: "a2", tag_id: "t-systems" },
        { entry_id: "a2", tag_id: "t-design" },
        { entry_id: "a1", tag_id: "t-removed" },
      ],
    };

    const index = buildLibraryIndex(snapshot);

    expect(index.counts).toEqual({
      all: 3,
      unread: 1, // a3 is archived so not unread
      starred: 2,
      archived: 1,
    });

    expect(index.folders.map((f) => [f.id, f.depth, f.count])).toEqual([
      ["f-root", 0, 1],
      ["f-child", 1, 1],
      ["f-cycle-a", 0, 0],
      ["f-cycle-b", 1, 0],
    ]);
    expect(index.folderById.has("f-deleted")).toBe(false);
    expect(index.folderById.get("f-root")?.color).toBe("#3b76d8");

    expect(index.tags.map((t) => [t.id, t.count])).toEqual([
      ["t-systems", 2],
      ["t-design", 1],
    ]);
    expect(index.tagById.has("t-removed")).toBe(false);

    expect(index.articleFolders.get("a1")?.map((f) => f.id)).toEqual([
      "f-root",
    ]);
    expect(index.articleTags.get("a2")?.map((t) => t.id)).toEqual([
      "t-systems",
      "t-design",
    ]);
  });
});

describe("filterArticles", () => {
  const snapshot: LibrarySnapshot = {
    articles: [
      makeArticle(
        "a1",
        {
          title: "Quiet Interfaces",
          author: "Ada",
          canonical_url: "https://craft.example.com/quiet",
          saved_at: 100,
          is_read: false,
          is_starred: true,
          is_archived: false,
        },
        {
          markdown: "Notes on typography and paper.",
          note: {
            entry_id: "a1",
            body: "Remember margin rhythm",
            updated_at: 110,
          },
        },
      ),
      makeArticle(
        "a2",
        {
          title: "Distributed Logs",
          author: "Lin",
          canonical_url: "https://systems.example.org/logs",
          saved_at: 300,
          is_read: true,
          is_starred: false,
          is_archived: false,
        },
        {
          marks: [
            {
              id: "m1",
              quote: "Append-only storage is durable",
              color: "blue",
              style: "highlight",
              has_highlight: true,
              anchors: [],
            },
          ],
        },
      ),
      makeArticle("a3", {
        title: "Archived Essay",
        saved_at: 200,
        is_read: true,
        is_starred: false,
        is_archived: true,
      }),
    ],
    folders: [{ id: "f1", name: "Craft" }],
    tags: [{ id: "t1", name: "Typography" }],
    entry_folders: [{ entry_id: "a1", folder_id: "f1" }],
    entry_tags: [{ entry_id: "a1", tag_id: "t1" }],
  };

  const index = buildLibraryIndex(snapshot);

  it("filters by status, folder, and tag", () => {
    expect(
      filterArticles(snapshot.articles, index, {
        filter: "unread",
        search: "",
        sort: "newest",
      }).map((a) => a.entry.id),
    ).toEqual(["a1"]);

    expect(
      filterArticles(snapshot.articles, index, {
        filter: "archived",
        search: "",
        sort: "newest",
      }).map((a) => a.entry.id),
    ).toEqual(["a3"]);

    expect(
      filterArticles(snapshot.articles, index, {
        filter: "all",
        folder: "f1",
        tag: "t1",
        search: "",
        sort: "newest",
      }).map((a) => a.entry.id),
    ).toEqual(["a1"]);
  });

  it("searches across notes, highlights, folders, tags, and sorts properly", () => {
    expect(
      filterArticles(snapshot.articles, index, {
        filter: "all",
        search: "margin rhythm",
        sort: "newest",
      }).map((a) => a.entry.id),
    ).toEqual(["a1"]);

    expect(
      filterArticles(snapshot.articles, index, {
        filter: "all",
        search: "durable",
        sort: "newest",
      }).map((a) => a.entry.id),
    ).toEqual(["a2"]);

    expect(
      filterArticles(snapshot.articles, index, {
        filter: "all",
        search: "typography",
        sort: "newest",
      }).map((a) => a.entry.id),
    ).toEqual(["a1"]);

    expect(
      filterArticles(snapshot.articles, index, {
        filter: "all",
        search: "",
        sort: "newest",
      }).map((a) => a.entry.id),
    ).toEqual(["a2", "a3", "a1"]);

    expect(
      filterArticles(snapshot.articles, index, {
        filter: "all",
        search: "",
        sort: "oldest",
      }).map((a) => a.entry.id),
    ).toEqual(["a1", "a3", "a2"]);

    expect(
      filterArticles(snapshot.articles, index, {
        filter: "all",
        search: "",
        sort: "title",
      }).map((a) => a.entry.id),
    ).toEqual(["a3", "a2", "a1"]);
  });
});

describe("descendantFolderIds", () => {
  it("collects self and nested descendants while guarding against cycles", () => {
    const folders = [
      { id: "root", name: "Root", depth: 0, count: 0 },
      { id: "child", name: "Child", parentId: "root", depth: 1, count: 0 },
      { id: "grand", name: "Grand", parentId: "child", depth: 2, count: 0 },
      { id: "other", name: "Other", depth: 0, count: 0 },
      { id: "cyc-a", name: "A", parentId: "cyc-b", depth: 0, count: 0 },
      { id: "cyc-b", name: "B", parentId: "cyc-a", depth: 1, count: 0 },
    ];

    expect([...descendantFolderIds(folders, "root")].sort()).toEqual([
      "child",
      "grand",
      "root",
    ]);
    expect([...descendantFolderIds(folders, "other")]).toEqual(["other"]);
    expect([...descendantFolderIds(folders, "cyc-a")].sort()).toEqual([
      "cyc-a",
      "cyc-b",
    ]);
  });
});

describe("word count & masonry distribution", () => {
  it("estimates word counts for CJK, Latin, and mixed markdown while stripping code blocks", () => {
    expect(estimateWordCount("")).toBe(0);
    expect(estimateWordCount("# Heading\n\nHello **world** from [Lateron](https://example.com)")).toBe(5);
    expect(estimateWordCount("这是一段中文测试文本")).toBe(10);
    expect(
      estimateWordCount("中文 and English ```const x = 1; const y = 2;```"),
    ).toBe(4);
  });

  it("weights cover cards heavier than short text-only cards and balances masonry columns", () => {
    const tall = makeArticle("tall", {
      title: "Visual Essay With Cover",
      cover_url: "https://example.com/cover.jpg",
      summary: "A".repeat(180),
    });
    const compactA = makeArticle("compact-a", { title: "Short A", summary: "" });
    const compactB = makeArticle("compact-b", { title: "Short B", summary: "" });
    const compactC = makeArticle("compact-c", { title: "Short C", summary: "" });

    expect(estimateCardWeight(tall)).toBeGreaterThan(
      estimateCardWeight(compactA),
    );

    const cols = distributeMasonryColumns(
      [tall, compactA, compactB, compactC],
      2,
      estimateCardWeight,
    );
    expect(cols).toHaveLength(2);
    expect(cols[0]?.[0]?.entry.id).toBe("tall");
    expect(cols[1]?.length).toBeGreaterThanOrEqual(2);
    expect(cols.flat().map((item) => item.entry.id).sort()).toEqual([
      "compact-a",
      "compact-b",
      "compact-c",
      "tall",
    ]);

    const singleCol = distributeMasonryColumns([tall, compactA], 1, estimateCardWeight);
    expect(singleCol).toHaveLength(1);
    expect(singleCol[0]?.map((item) => item.entry.id)).toEqual([
      "tall",
      "compact-a",
    ]);
  });

  it("uses at least 2 masonry columns on mobile and scales up with width", () => {
    expect(computeMasonryColumnCount(0)).toBe(2);
    expect(computeMasonryColumnCount(360)).toBe(2);
    expect(computeMasonryColumnCount(640)).toBe(2);
    expect(computeMasonryColumnCount(960)).toBe(3);
    expect(computeMasonryColumnCount(1280)).toBe(4);
    expect(computeMasonryColumnCount(1600)).toBe(5);
    expect(computeMasonryColumnCount(3000)).toBe(6);
  });
});

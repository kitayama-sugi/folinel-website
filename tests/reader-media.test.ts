import { afterEach, describe, expect, it } from "bun:test";
import {
  collectInlineMediaUrls,
  tokenBlocks,
} from "../src/features/library/reader/markdown";
import {
  audioBelongsToVideo,
  createReaderMediaIndex,
  formatDurationMs,
  isReaderVideoAnimation,
  normalizeMediaUrl,
  resolvePlatformEmbed,
} from "../src/features/library/reader/media";
import {
  LIVE_AUTOPLAY_STORAGE_KEY,
  readLiveAutoplay,
  writeLiveAutoplay,
} from "../src/features/library/reader/mediaPreferences";
import {
  collectReaderLightboxItems,
  findLightboxItemIndex,
} from "../src/features/library/reader/ReaderImageLightbox";
import {
  pickDirectVideoOpenUrl,
  resolveDirectVideoOpenUrl,
} from "../src/features/library/reader/ReaderVideo";
describe("reader media protocol index", () => {
  it("normalizes safe media URLs and rejects unsafe schemes or credentials", () => {
    expect(
      normalizeMediaUrl("/media/clip.mp4", "https://example.com/post/1"),
    ).toBe("https://example.com/media/clip.mp4");
    expect(normalizeMediaUrl("javascript:alert(1)")).toBeUndefined();
    expect(normalizeMediaUrl("https://user:pass@example.com/a.mp4")).toBeUndefined();
    expect(normalizeMediaUrl("data:video/mp4;base64,AAAA")).toBe(
      "data:video/mp4;base64,AAAA",
    );
    expect(normalizeMediaUrl("data:text/html,<script>1</script>")).toBeUndefined();
  });

  it("ranks muxed/linked-audio H.264 MP4 above HLS and strips sensitive headers", () => {
    const index = createReaderMediaIndex(
      {
        platformId: "bilibili",
        kind: "video",
        media: [
          {
            kind: "video",
            thumbnail: "https://cdn.example.com/thumb.jpg",
            variants: [
              {
                url: "https://cdn.example.com/stream.m3u8",
                protocol: "hls",
                mimeType: "application/vnd.apple.mpegurl",
                hasVideo: true,
                hasAudio: true,
              },
              {
                url: "http://cdn.example.com/h264.mp4",
                backupUrls: ["https://cdn.example.com/h264-https.mp4"],
                protocol: "http",
                mimeType: "video/mp4",
                codecs: "avc1.64001f",
                width: 1920,
                height: 1080,
                durationMs: 125_000,
                hasVideo: true,
                hasAudio: false,
                audioGroupId: "dash-a1",
                headers: {
                  Referer: "https://www.bilibili.com/",
                  Cookie: "SESSDATA=secret",
                  Authorization: "Bearer secret",
                },
              },
            ],
          },
          {
            kind: "audio",
            variants: [
              {
                url: "https://cdn.example.com/audio-opus.m4a",
                protocol: "http",
                mimeType: "audio/webm",
                codecs: "opus",
                bitrate: 160_000,
                hasVideo: false,
                hasAudio: true,
                audioGroupId: "dash-a1",
              },
              {
                url: "https://cdn.example.com/audio-aac.m4a",
                protocol: "http",
                mimeType: "audio/mp4",
                codecs: "mp4a.40.2",
                bitrate: 128_000,
                hasVideo: false,
                hasAudio: true,
                audioGroupId: "dash-a1",
              },
            ],
          },
        ],
      },
      "https://www.bilibili.com/video/BV1xx411c7mD",
    );

    expect(index.resources).toHaveLength(2);
    const video = index.resources[0]!;
    const audio = index.resources[1]!;

    expect(audioBelongsToVideo(audio, index.resources)).toBe(true);
    expect(index.trailingMedia(new Set())).toEqual([video]);

    const sources = index.resolveVideoSources(video, Date.now());
    expect(sources.length).toBeGreaterThanOrEqual(3);

    // HTTPS backup of H.264 MP4 + AAC split audio should rank first.
    expect(sources[0]?.url).toBe("https://cdn.example.com/h264-https.mp4");
    expect(sources[0]?.hasSplitAudio).toBe(true);
    expect(sources[0]?.audio?.url).toBe("https://cdn.example.com/audio-aac.m4a");
    expect(sources[0]?.variant.headers).toEqual({
      Referer: "https://www.bilibili.com/",
    });
    expect(sources[0]?.hasCustomHeaders).toBe(true);
  });

  it("flags expired video variants and resolves Live Photo with companion video", () => {
    const now = Date.UTC(2026, 3, 18, 12, 0, 0);
    const index = createReaderMediaIndex(
      {
        platformId: "xiaohongshu",
        kind: "note",
        media: [
          {
            kind: "livePhoto",
            variants: [
              {
                url: "https://sns-img.example.com/photo1.jpg",
                backupUrls: ["https://sns-img-bak.example.com/photo1.jpg"],
                width: 1080,
                height: 1440,
                hasVideo: false,
                hasAudio: false,
              },
            ],
            companionVideo: {
              kind: "video",
              variants: [
                {
                  url: "https://sns-video.example.com/live1-expired.mp4",
                  mimeType: "video/mp4",
                  durationMs: 2800,
                  hasVideo: true,
                  hasAudio: true,
                  expiresAt: now - 60_000,
                },
                {
                  url: "https://sns-video.example.com/live1-fresh.mp4",
                  mimeType: "video/mp4",
                  durationMs: 2800,
                  hasVideo: true,
                  hasAudio: true,
                  expiresAt: now + 3600_000,
                },
              ],
            },
          },
          {
            kind: "animation",
            variants: [
              {
                url: "https://cdn.example.com/loop.mp4",
                mimeType: "video/mp4",
                hasVideo: true,
                hasAudio: false,
              },
            ],
          },
        ],
      },
      "https://www.xiaohongshu.com/explore/abc123",
    );

    const live = index.resourceFor("https://sns-img.example.com/photo1.jpg");
    expect(live?.kind).toBe("livePhoto");
    expect(
      index.resourceFor("https://sns-video.example.com/live1-fresh.mp4"),
    ).toBe(live);

    const liveData = index.resolveLivePhoto(live!, now);
    expect(liveData).toBeDefined();
    expect(liveData?.stillUrl).toBe("https://sns-img.example.com/photo1.jpg");
    expect(liveData?.stillBackupUrls).toEqual([
      "https://sns-img-bak.example.com/photo1.jpg",
    ]);
    expect(liveData?.aspectRatio).toBeCloseTo(1080 / 1440, 4);
    expect(liveData?.videoSources).toHaveLength(2);
    expect(liveData?.videoSources.filter((s) => !s.isExpired)).toHaveLength(1);
    expect(liveData?.videoSources.find((s) => !s.isExpired)?.url).toBe(
      "https://sns-video.example.com/live1-fresh.mp4",
    );

    expect(isReaderVideoAnimation(index.resources[1]!)).toBe(true);
    expect(
      index.trailingMedia(new Set(["https://sns-img.example.com/photo1.jpg"])),
    ).toEqual([index.resources[1]!]);
  });

  it("resolves allowlisted platform embeds and rejects untrusted URLs", () => {
    const yt = resolvePlatformEmbed("https://youtu.be/dQw4w9WgXcQ");
    expect(yt?.provider).toBe("youtube");
    expect(yt?.embedUrl).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1",
    );

    const bili = resolvePlatformEmbed(
      "https://www.bilibili.com/video/BV1xx411c7mD?p=2",
    );
    expect(bili?.provider).toBe("bilibili");
    expect(bili?.embedUrl).toContain("bvid=BV1xx411c7mD");
    expect(bili?.embedUrl).toContain("page=2");

    const vimeo = resolvePlatformEmbed("https://vimeo.com/123456789");
    expect(vimeo?.provider).toBe("vimeo");
    expect(vimeo?.embedUrl).toBe(
      "https://player.vimeo.com/video/123456789?dnt=1",
    );

    expect(
      resolvePlatformEmbed("https://evil.example.com/watch?v=dQw4w9WgXcQ"),
    ).toBeUndefined();
    expect(formatDurationMs(65_000)).toBe("1:05");
    expect(formatDurationMs(3_665_000)).toBe("1:01:05");
  });
});

describe("reader markdown inline media extraction", () => {
  it("extracts standalone images, video links, and HTML video blocks without shifting block indices", () => {
    const md = [
      "# Title",
      "",
      "Intro paragraph before media.",
      "",
      "![Live Photo Still](/images/live-1.jpg)",
      "",
      "[![Video Poster](/images/poster.jpg)](https://cdn.example.com/demo.mp4)",
      "",
      '<figure><video poster="/images/html-poster.jpg"><source src="/videos/clip.mp4" type="video/mp4" /></video><figcaption>Demo clip</figcaption></figure>',
      "",
      "Inline mixed text with ![small icon](/images/inline.png) should stay prose.",
      "",
      "Final paragraph for anchor verification.",
    ].join("\n");

    const blocks = tokenBlocks(md, "https://example.com/posts/1");

    // Find key text blocks and verify media detection
    const headingBlock = blocks.find((b) => b.heading?.title === "Title");
    expect(headingBlock?.heading).toEqual({ level: 1, title: "Title" });

    const liveBlock = blocks.find(
      (b) => b.media?.url === "https://example.com/images/live-1.jpg",
    );
    expect(liveBlock?.media).toEqual({
      url: "https://example.com/images/live-1.jpg",
      alt: "Live Photo Still",
      caption: undefined,
      kindHint: "image",
    });

    const linkedVideoBlock = blocks.find(
      (b) => b.media?.url === "https://cdn.example.com/demo.mp4",
    );
    expect(linkedVideoBlock?.media).toEqual({
      url: "https://cdn.example.com/demo.mp4",
      poster: "https://example.com/images/poster.jpg",
      alt: "Video Poster",
      caption: undefined,
      kindHint: "video",
    });

    const htmlVideoBlock = blocks.find(
      (b) => b.media?.url === "https://example.com/videos/clip.mp4",
    );
    expect(htmlVideoBlock?.media).toEqual({
      url: "https://example.com/videos/clip.mp4",
      sourceUrls: ["https://example.com/videos/clip.mp4"],
      poster: "https://example.com/images/html-poster.jpg",
      caption: "Demo clip",
      kindHint: "video",
    });

    // Mixed paragraph must NOT be turned into a standalone media block,
    // so prose highlight anchors remain intact.
    const mixedBlock = blocks.find((b) => b.text.includes("Inline mixed text"));
    expect(mixedBlock?.media).toBeUndefined();

    // Yet all inline URLs (including mixed paragraph images) are collected for trailing deduplication.
    const inlineUrls = collectInlineMediaUrls(blocks);
    expect(inlineUrls.has("https://example.com/images/live-1.jpg")).toBe(true);
    expect(inlineUrls.has("https://cdn.example.com/demo.mp4")).toBe(true);
    expect(inlineUrls.has("https://example.com/videos/clip.mp4")).toBe(true);
    expect(inlineUrls.has("https://example.com/images/inline.png")).toBe(true);
  });
});

describe("reader live photo autoplay preferences", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: originalWindow,
    });
  });

  it("defaults to true and persists updates via localStorage", () => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
        },
      },
    });

    expect(readLiveAutoplay()).toBe(true);

    writeLiveAutoplay(false);
    expect(store.get(LIVE_AUTOPLAY_STORAGE_KEY)).toBe("false");
    expect(readLiveAutoplay()).toBe(false);

    writeLiveAutoplay(true);
    expect(store.get(LIVE_AUTOPLAY_STORAGE_KEY)).toBe("true");
    expect(readLiveAutoplay()).toBe(true);

    store.set(LIVE_AUTOPLAY_STORAGE_KEY, "0");
    expect(readLiveAutoplay()).toBe(false);
    store.set(LIVE_AUTOPLAY_STORAGE_KEY, "1");
    expect(readLiveAutoplay()).toBe(true);
  });
});

describe("reader lightbox item collection", () => {
  it("collects inline images, live photos, and trailing gallery items while skipping videos and deduplicating", () => {
    const canonicalUrl = "https://example.com/posts/gallery";
    const md = [
      "![Live Photo Still](/images/live-1.jpg)",
      "",
      "[![Poster](/images/poster.jpg)](https://cdn.example.com/video.mp4)",
      "",
      "Inline prose with ![Inline Photo](/images/inline-photo.png) inside text.",
      "",
      "![Duplicate Live](/images/live-1.jpg)",
    ].join("\n");

    const blocks = tokenBlocks(md, canonicalUrl);
    const inlineUrls = collectInlineMediaUrls(blocks);
    const mediaIndex = createReaderMediaIndex(
      {
        platformId: "xiaohongshu",
        kind: "note",
        media: [
          {
            kind: "livePhoto",
            variants: [
              {
                url: "https://example.com/images/live-1.jpg",
                backupUrls: ["https://backup.example.com/images/live-1.jpg"],
                width: 1080,
                height: 1440,
              },
            ],
            companionVideo: {
              kind: "video",
              variants: [
                {
                  url: "https://cdn.example.com/live-1.mp4",
                  mimeType: "video/mp4",
                  hasVideo: true,
                  hasAudio: true,
                },
              ],
            },
          },
          {
            kind: "video",
            thumbnail: "https://example.com/images/poster.jpg",
            variants: [
              {
                url: "https://cdn.example.com/video.mp4",
                mimeType: "video/mp4",
                hasVideo: true,
                hasAudio: true,
              },
            ],
          },
          {
            kind: "image",
            variants: [
              {
                url: "https://cdn.example.com/trailing-photo.jpg",
                backupUrls: ["https://backup.example.com/trailing-photo.jpg"],
              },
            ],
          },
          {
            kind: "animation",
            variants: [
              {
                url: "https://cdn.example.com/loop.mp4",
                mimeType: "video/mp4",
                hasVideo: true,
                hasAudio: false,
              },
            ],
          },
        ],
      },
      canonicalUrl,
    );

    const items = collectReaderLightboxItems(blocks, mediaIndex, inlineUrls);

    expect(items.map((item) => item.src)).toEqual([
      "https://example.com/images/live-1.jpg",
      "https://example.com/images/inline-photo.png",
      "https://cdn.example.com/trailing-photo.jpg",
    ]);
    expect(items[0]?.livePhoto?.stillUrl).toBe(
      "https://example.com/images/live-1.jpg",
    );
    expect(items[1]?.alt).toBe("Inline Photo");
    expect(items[1]?.livePhoto).toBeUndefined();

    expect(
      findLightboxItemIndex(items, "/images/live-1.jpg", canonicalUrl),
    ).toBe(0);
    expect(
      findLightboxItemIndex(
        items,
        "https://backup.example.com/images/live-1.jpg",
        canonicalUrl,
      ),
    ).toBe(0);
    expect(
      findLightboxItemIndex(
        items,
        "https://backup.example.com/trailing-photo.jpg",
        canonicalUrl,
      ),
    ).toBe(2);
    expect(
      findLightboxItemIndex(items, "https://cdn.example.com/missing.jpg"),
    ).toBe(-1);
  });

  it("resolves direct video links for opening in a new tab and skips HLS, split-audio, data, and expired sources", () => {
    expect(resolveDirectVideoOpenUrl("https://cdn.example.com/clip.mp4")).toBe(
      "https://cdn.example.com/clip.mp4",
    );
    expect(resolveDirectVideoOpenUrl("http://cdn.example.com/clip.mp4")).toBe(
      "http://cdn.example.com/clip.mp4",
    );
    expect(
      resolveDirectVideoOpenUrl("data:video/mp4;base64,AAAA"),
    ).toBeUndefined();
    expect(resolveDirectVideoOpenUrl("javascript:alert(1)")).toBeUndefined();

    const now = Date.UTC(2026, 3, 18, 12, 0, 0);
    const index = createReaderMediaIndex(
      {
        media: [
          {
            kind: "video",
            variants: [
              {
                url: "https://cdn.example.com/expired.mp4",
                mimeType: "video/mp4",
                hasVideo: true,
                hasAudio: true,
                expiresAt: now - 1_000,
              },
              {
                url: "https://cdn.example.com/dash-video.mp4",
                mimeType: "video/mp4",
                hasVideo: true,
                hasAudio: false,
                audioGroupId: "g1",
              },
              {
                url: "https://cdn.example.com/playable.mp4",
                mimeType: "video/mp4",
                hasVideo: true,
                hasAudio: true,
              },
              {
                url: "https://cdn.example.com/stream.m3u8",
                protocol: "hls",
                mimeType: "application/vnd.apple.mpegurl",
                hasVideo: true,
                hasAudio: true,
              },
            ],
          },
          {
            kind: "audio",
            variants: [
              {
                url: "https://cdn.example.com/dash-audio.m4a",
                mimeType: "audio/mp4",
                hasVideo: false,
                hasAudio: true,
                audioGroupId: "g1",
              },
            ],
          },
        ],
      },
      "https://example.com/post/1",
    );

    const sources = index.resolveVideoSources(index.resources[0]!, now);
    const hlsSource = sources.find((source) =>
      source.url.endsWith("/stream.m3u8"),
    );
    expect(hlsSource).toBeDefined();
    expect(pickDirectVideoOpenUrl(sources, hlsSource)).toBe(
      "https://cdn.example.com/playable.mp4",
    );
    expect(pickDirectVideoOpenUrl(hlsSource ? [hlsSource] : [])).toBeUndefined();
  });

  it("configures no-referrer on /library while keeping a default referrer policy in root", async () => {
    const rootDir = new URL("../", import.meta.url);
    const libraryRoute = await Bun.file(
      new URL("src/routes/library.tsx", rootDir),
    ).text();
    const rootRoute = await Bun.file(
      new URL("src/routes/__root.tsx", rootDir),
    ).text();
    expect(libraryRoute).toContain('name: "referrer"');
    expect(libraryRoute).toContain('content: "no-referrer"');
    expect(rootRoute).toContain('name: "referrer"');
    expect(rootRoute).toContain('content: "strict-origin-when-cross-origin"');
  });
});

describe("reader markdown table text", () => {
  it("preserves table text, row order and surrounding block indices", () => {
    const blocks = tokenBlocks(
      "# Before\n\n| Name | Value |\n| --- | --- |\n| **First** | `1` |\n| Second | 2 |\n\nAfter.\n",
    );
    expect(blocks.map((block) => block.text)).toEqual([
      "Before ",
      " ",
      "NameValue First1 Second2",
      " ",
      "After. ",
    ]);
    expect(blocks[0]?.heading).toEqual({ level: 1, title: "Before" });
    expect(blocks[2]?.heading).toBeUndefined();
  });

  it("keeps header-only and large tables compatible", () => {
    expect(tokenBlocks("| Name | Value |\n| --- | --- |\n")[0]?.text).toBe(
      "NameValue",
    );
    const rows = Array.from({ length: 1000 }, (_, i) => `| R${i} | V${i} |`);
    const blocks = tokenBlocks(
      ["| Name | Value |", "| --- | --- |", ...rows].join("\n"),
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.text).toBe(
      ["NameValue", ...rows.map((_, i) => `R${i}V${i}`)].join(" "),
    );
  });
});

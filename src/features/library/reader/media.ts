export type ReaderMediaKind =
  | "image"
  | "video"
  | "audio"
  | "animation"
  | "livePhoto";

export type ReaderMediaProtocol = "http" | "hls" | "dash";

export interface ReaderMediaVariant {
  url: string;
  protocol: ReaderMediaProtocol;
  mimeType?: string;
  width?: number;
  height?: number;
  durationMs?: number;
  bitrate?: number;
  codecs?: string;
  hasVideo: boolean;
  hasAudio: boolean;
  audioGroupId?: string;
  headers: Record<string, string>;
  backupUrls: string[];
  expiresAt?: number;
}

export interface ReaderMediaResource {
  kind: ReaderMediaKind;
  thumbnail?: string;
  variants: ReaderMediaVariant[];
  companionVideo?: ReaderMediaResource;
}

export interface ReaderMediaSource {
  url: string;
  variant: ReaderMediaVariant;
  isExpired: boolean;
}

export interface ReaderVideoSource extends ReaderMediaSource {
  audio?: ReaderMediaSource;
  hasCustomHeaders: boolean;
  hasSplitAudio: boolean;
}

export interface ReaderLivePhotoData {
  stillUrl: string;
  stillBackupUrls: string[];
  videoSources: ReaderVideoSource[];
  aspectRatio: number;
  width?: number;
  height?: number;
  durationMs?: number;
}

export type ReaderEmbedProvider = "youtube" | "bilibili" | "vimeo";

export interface ReaderEmbedSource {
  provider: ReaderEmbedProvider;
  providerLabel: string;
  embedUrl: string;
  canonicalUrl: string;
}

export interface ReaderMediaIndex {
  platformId?: string;
  articleKind?: string;
  canonicalUrl: string;
  coverUrl?: string;
  resources: ReaderMediaResource[];
  resourceFor(url: string): ReaderMediaResource | undefined;
  variantFor(url: string): ReaderMediaVariant | undefined;
  resolveVideoSources(
    media: ReaderMediaResource,
    now?: number,
  ): ReaderVideoSource[];
  resolveLivePhoto(
    media: ReaderMediaResource,
    now?: number,
  ): ReaderLivePhotoData | undefined;
  resolvePosterUrl(media: ReaderMediaResource): string | undefined;
  trailingMedia(inlineUrls: ReadonlySet<string>): ReaderMediaResource[];
}

const VALID_KINDS = new Set<ReaderMediaKind>([
  "image",
  "video",
  "audio",
  "animation",
  "livePhoto",
]);

const VALID_PROTOCOLS = new Set<ReaderMediaProtocol>(["http", "hls", "dash"]);

const SAFE_DATA_URI_RE =
  /^data:(?:image\/(?:svg\+xml|png|jpeg|jpg|webp|gif)|video\/(?:mp4|webm))(?:;charset=[^;,]+)?(?:;base64)?,/i;

const DIRECT_VIDEO_EXT_RE = /\.(?:mp4|webm|mov|m4v|m3u8)(?:$|\?)/i;
const HLS_EXT_RE = /\.m3u8(?:$|\?)/i;

const DEFAULT_VIDEO_ASPECT = 16 / 9;
const DEFAULT_LIVE_PHOTO_ASPECT = 4 / 3;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function asPositiveInt(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded > 0 ? rounded : undefined;
}

function asTimestampMs(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value > 1e12 ? value : value * 1000;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Date.parse(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function normalizeMediaUrl(
  raw: unknown,
  baseUrl?: string,
): string | undefined {
  const input = asString(raw);
  if (!input) return undefined;
  if (SAFE_DATA_URI_RE.test(input)) return input;
  try {
    const parsed = baseUrl ? new URL(input, baseUrl) : new URL(input);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function isDirectVideoUrl(url: string): boolean {
  if (/^data:video\/(?:mp4|webm)/i.test(url)) return true;
  try {
    const parsed = new URL(url);
    return DIRECT_VIDEO_EXT_RE.test(parsed.pathname);
  } catch {
    return DIRECT_VIDEO_EXT_RE.test(url);
  }
}

function isHlsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return HLS_EXT_RE.test(parsed.pathname);
  } catch {
    return HLS_EXT_RE.test(url);
  }
}

export function isHlsSource(source: ReaderMediaSource): boolean {
  return (
    source.variant.protocol === "hls" ||
    source.variant.mimeType?.toLowerCase() === "application/vnd.apple.mpegurl" ||
    source.variant.mimeType?.toLowerCase() === "application/x-mpegurl" ||
    isHlsUrl(source.url)
  );
}

function isDirectVideoVariant(variant: ReaderMediaVariant): boolean {
  if (variant.mimeType?.toLowerCase().startsWith("video/")) return true;
  if (variant.protocol === "hls") return true;
  return isDirectVideoUrl(variant.url);
}

export function isReaderVideoAnimation(media: ReaderMediaResource): boolean {
  return (
    media.kind === "animation" && media.variants.some(isDirectVideoVariant)
  );
}

function normalizeHeaders(raw: unknown): Record<string, string> {
  if (!isRecord(raw)) return {};
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    const lower = key.toLowerCase();
    if (lower === "cookie" || lower === "authorization") continue;
    const stringVal = asString(value);
    if (stringVal) headers[key] = stringVal;
  }
  return headers;
}

function parseVariant(
  raw: unknown,
  baseUrl?: string,
  defaultHasVideo = true,
  defaultHasAudio = true,
): ReaderMediaVariant | undefined {
  if (!isRecord(raw)) return undefined;
  const url = normalizeMediaUrl(raw.url ?? raw.src, baseUrl);
  if (!url) return undefined;

  const rawProtocol = (asString(raw.protocol) ?? "http").toLowerCase();
  const protocol: ReaderMediaProtocol = VALID_PROTOCOLS.has(
    rawProtocol as ReaderMediaProtocol,
  )
    ? (rawProtocol as ReaderMediaProtocol)
    : isHlsUrl(url)
      ? "hls"
      : "http";

  const backupRaw = Array.isArray(raw.backupUrls)
    ? raw.backupUrls
    : Array.isArray(raw.backup_urls)
      ? raw.backup_urls
      : [];
  const backupUrls = backupRaw
    .map((item) => normalizeMediaUrl(item, baseUrl))
    .filter((item): item is string => Boolean(item && item !== url));

  const hasVideo =
    typeof raw.hasVideo === "boolean"
      ? raw.hasVideo
      : typeof raw.has_video === "boolean"
        ? raw.has_video
        : defaultHasVideo;
  const hasAudio =
    typeof raw.hasAudio === "boolean"
      ? raw.hasAudio
      : typeof raw.has_audio === "boolean"
        ? raw.has_audio
        : defaultHasAudio;

  return {
    url,
    protocol,
    mimeType: asString(raw.mimeType ?? raw.mime_type),
    width: asPositiveInt(raw.width),
    height: asPositiveInt(raw.height),
    durationMs: asPositiveInt(raw.durationMs ?? raw.duration_ms),
    bitrate: asPositiveInt(raw.bitrate),
    codecs: asString(raw.codecs),
    hasVideo,
    hasAudio,
    audioGroupId: asString(raw.audioGroupId ?? raw.audio_group_id),
    headers: normalizeHeaders(raw.headers),
    backupUrls,
    expiresAt: asTimestampMs(raw.expiresAt ?? raw.expires_at),
  };
}

function normalizeKind(raw: unknown): ReaderMediaKind | undefined {
  const value = asString(raw);
  if (!value) return undefined;
  if (value === "live_photo" || value.toLowerCase() === "livephoto") {
    return "livePhoto";
  }
  const lower = value.toLowerCase();
  if (VALID_KINDS.has(lower as ReaderMediaKind)) {
    return lower as ReaderMediaKind;
  }
  return undefined;
}

function parseResource(
  raw: unknown,
  baseUrl?: string,
): ReaderMediaResource | undefined {
  if (!isRecord(raw)) return undefined;
  const kind = normalizeKind(raw.kind ?? raw.type);
  if (!kind) return undefined;

  const defaultHasVideo = kind === "video";
  const defaultHasAudio = kind === "video" || kind === "audio";

  const variantsRaw = Array.isArray(raw.variants) ? raw.variants : [];
  const variants = variantsRaw
    .map((item) =>
      parseVariant(item, baseUrl, defaultHasVideo, defaultHasAudio),
    )
    .filter((item): item is ReaderMediaVariant => Boolean(item));

  // Fallback for simplified non-cliproot payloads that provide a top-level url.
  if (variants.length === 0) {
    const direct = parseVariant(raw, baseUrl, defaultHasVideo, defaultHasAudio);
    if (direct) variants.push(direct);
  }
  if (variants.length === 0) return undefined;

  const thumbnail = normalizeMediaUrl(
    raw.thumbnail ?? raw.poster ?? raw.cover,
    baseUrl,
  );

  let companionVideo = parseResource(
    raw.companionVideo ?? raw.companion_video,
    baseUrl,
  );
  if (!companionVideo && kind === "livePhoto") {
    const fallbackVideoUrl = normalizeMediaUrl(
      raw.videoUrl ?? raw.video_url ?? raw.liveVideoUrl ?? raw.live_video_url,
      baseUrl,
    );
    if (fallbackVideoUrl) {
      companionVideo = {
        kind: "video",
        thumbnail: thumbnail ?? variants[0]?.url,
        variants: [
          {
            url: fallbackVideoUrl,
            protocol: isHlsUrl(fallbackVideoUrl) ? "hls" : "http",
            hasVideo: true,
            hasAudio: true,
            headers: {},
            backupUrls: [],
          },
        ],
      };
    }
  }

  return {
    kind,
    thumbnail,
    variants,
    companionVideo,
  };
}

function allVariants(resources: readonly ReaderMediaResource[]) {
  const list: ReaderMediaVariant[] = [];
  for (const media of resources) {
    list.push(...media.variants);
    if (media.companionVideo) {
      list.push(...media.companionVideo.variants);
    }
  }
  return list;
}

function orderedUrls(variant: ReaderMediaVariant): string[] {
  const raw = [variant.url, ...variant.backupUrls];
  const https: string[] = [];
  const other: string[] = [];
  const seen = new Set<string>();
  for (const url of raw) {
    if (seen.has(url)) continue;
    seen.add(url);
    if (url.startsWith("https://")) https.push(url);
    else other.push(url);
  }
  return [...https, ...other];
}

function videoPreference(
  variant: ReaderMediaVariant,
  linkedAudio: boolean,
): number {
  const audioScore = variant.hasAudio || linkedAudio ? 0 : 3;
  const codec = variant.codecs?.toLowerCase();
  const isMp4 =
    variant.mimeType?.toLowerCase().startsWith("video/mp4") ||
    /\.mp4(?:$|\?)/i.test(variant.url);
  if (isMp4 && (!codec || codec.includes("avc") || codec.includes("h264"))) {
    return audioScore;
  }
  return audioScore + (variant.protocol === "hls" ? 1 : 2);
}

function audioPreference(variant: ReaderMediaVariant): number {
  const codec = variant.codecs?.toLowerCase();
  if (
    codec?.includes("mp4a") ||
    codec?.includes("aac") ||
    (!codec && variant.mimeType?.toLowerCase() === "audio/mp4")
  ) {
    return 0;
  }
  if (
    codec?.includes("opus") ||
    variant.mimeType?.toLowerCase() === "audio/mpeg"
  ) {
    return 1;
  }
  return 2;
}

export function audioBelongsToVideo(
  media: ReaderMediaResource,
  resources: readonly ReaderMediaResource[],
): boolean {
  if (media.kind !== "audio") return false;
  const videoGroups = new Set<string>();
  for (const variant of allVariants(resources)) {
    if (variant.hasVideo && !variant.hasAudio && variant.audioGroupId) {
      videoGroups.add(variant.audioGroupId);
    }
  }
  if (videoGroups.size === 0) return false;
  return media.variants.every(
    (variant) =>
      variant.hasAudio &&
      !variant.hasVideo &&
      Boolean(variant.audioGroupId && videoGroups.has(variant.audioGroupId)),
  );
}

export function resolveVideoSourcesForResources(
  media: ReaderMediaResource,
  resources: readonly ReaderMediaResource[],
  now = Date.now(),
): ReaderVideoSource[] {
  const animation = isReaderVideoAnimation(media);
  const candidates = media.variants.filter(
    (variant) => variant.hasVideo || (animation && isDirectVideoVariant(variant)),
  );
  const audioGroups = new Map<string, ReaderMediaVariant[]>();
  for (const variant of allVariants(resources)) {
    if (variant.audioGroupId && variant.hasAudio && !variant.hasVideo) {
      const group = audioGroups.get(variant.audioGroupId) ?? [];
      group.push(variant);
      audioGroups.set(variant.audioGroupId, group);
    }
  }
  for (const group of audioGroups.values()) {
    group.sort((a, b) => {
      const codecCmp = audioPreference(a) - audioPreference(b);
      if (codecCmp !== 0) return codecCmp;
      return (b.bitrate ?? 0) - (a.bitrate ?? 0);
    });
  }

  const sources: ReaderVideoSource[] = [];
  const seen = new Set<string>();

  for (let pref = 0; pref < 6; pref += 1) {
    for (const variant of candidates) {
      const linkedAudio =
        !variant.hasAudio && variant.audioGroupId
          ? (audioGroups.get(variant.audioGroupId) ?? [])
          : [];
      if (videoPreference(variant, linkedAudio.length > 0) !== pref) continue;

      const variantExpired = Boolean(
        variant.expiresAt != null && variant.expiresAt <= now,
      );
      const hasCustomHeaders = Object.keys(variant.headers).length > 0;

      for (const url of orderedUrls(variant)) {
        if (linkedAudio.length === 0) {
          const key = `${url}\0`;
          if (seen.has(key)) continue;
          seen.add(key);
          sources.push({
            url,
            variant,
            isExpired: variantExpired,
            hasCustomHeaders,
            hasSplitAudio: false,
          });
          continue;
        }

        for (const audioTrack of linkedAudio) {
          const audioExpired = Boolean(
            audioTrack.expiresAt != null && audioTrack.expiresAt <= now,
          );
          for (const audioUrl of orderedUrls(audioTrack)) {
            const key = `${url}\0${audioUrl}`;
            if (seen.has(key)) continue;
            seen.add(key);
            sources.push({
              url,
              variant,
              audio: {
                url: audioUrl,
                variant: audioTrack,
                isExpired: audioExpired,
              },
              isExpired: variantExpired || audioExpired,
              hasCustomHeaders:
                hasCustomHeaders || Object.keys(audioTrack.headers).length > 0,
              hasSplitAudio: true,
            });
          }
        }
      }
    }
  }

  return sources;
}

export function resolveAspectRatio(
  media: ReaderMediaResource,
  fallback = DEFAULT_VIDEO_ASPECT,
): number {
  const primary = media.variants[0];
  if (primary?.width && primary.height) {
    return clampAspectRatio(primary.width / primary.height);
  }
  const companion = media.companionVideo?.variants[0];
  if (companion?.width && companion.height) {
    return clampAspectRatio(companion.width / companion.height);
  }
  return fallback;
}

function clampAspectRatio(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return DEFAULT_VIDEO_ASPECT;
  return Math.min(2.6, Math.max(0.45, ratio));
}

export function formatDurationMs(durationMs?: number): string | undefined {
  if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) {
    return undefined;
  }
  const totalSeconds = Math.max(1, Math.round(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function resolvePlatformEmbed(
  rawUrl?: string,
  platformId?: string,
): ReaderEmbedSource | undefined {
  const urlString = normalizeMediaUrl(rawUrl);
  if (!urlString || urlString.startsWith("data:")) return undefined;

  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return undefined;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const normalizedPlatform = platformId?.toLowerCase();

  // YouTube
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com" ||
    host === "youtu.be" ||
    normalizedPlatform === "youtube"
  ) {
    let videoId: string | undefined;
    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0];
    } else if (parsed.pathname === "/watch") {
      videoId = parsed.searchParams.get("v") ?? undefined;
    } else {
      const match = parsed.pathname.match(
        /^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,20})/,
      );
      videoId = match?.[1];
    }
    if (videoId && /^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return {
        provider: "youtube",
        providerLabel: "YouTube",
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`,
        canonicalUrl: urlString,
      };
    }
  }

  // Bilibili
  if (
    host === "bilibili.com" ||
    host === "m.bilibili.com" ||
    normalizedPlatform === "bilibili"
  ) {
    const bvMatch = parsed.pathname.match(/\/video\/(BV[0-9A-Za-z]+)/i);
    const avMatch = parsed.pathname.match(/\/video\/av(\d+)/i);
    const pageRaw = Number(parsed.searchParams.get("p") ?? "1");
    const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    if (bvMatch?.[1]) {
      return {
        provider: "bilibili",
        providerLabel: "Bilibili",
        embedUrl: `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bvMatch[1])}&page=${page}&high_quality=1&danmaku=0`,
        canonicalUrl: urlString,
      };
    }
    if (avMatch?.[1]) {
      return {
        provider: "bilibili",
        providerLabel: "Bilibili",
        embedUrl: `https://player.bilibili.com/player.html?aid=${encodeURIComponent(avMatch[1])}&page=${page}&high_quality=1&danmaku=0`,
        canonicalUrl: urlString,
      };
    }
  }

  // Vimeo
  if (
    host === "vimeo.com" ||
    host === "player.vimeo.com" ||
    normalizedPlatform === "vimeo"
  ) {
    const vimeoMatch = parsed.pathname.match(/\/(?:video\/)?(\d{4,15})(?:\/|$)/);
    if (vimeoMatch?.[1]) {
      return {
        provider: "vimeo",
        providerLabel: "Vimeo",
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?dnt=1`,
        canonicalUrl: urlString,
      };
    }
  }

  return undefined;
}

export function createDirectVideoResource(
  url: string,
  poster?: string,
): ReaderMediaResource {
  return {
    kind: "video",
    thumbnail: poster,
    variants: [
      {
        url,
        protocol: isHlsUrl(url) ? "hls" : "http",
        hasVideo: true,
        hasAudio: true,
        headers: {},
        backupUrls: [],
      },
    ],
  };
}

function resourceHasInlineUrl(
  media: ReaderMediaResource,
  inlineUrls: ReadonlySet<string>,
): boolean {
  const candidates = [media, ...(media.companionVideo ? [media.companionVideo] : [])];
  for (const resource of candidates) {
    for (const variant of resource.variants) {
      if (inlineUrls.has(variant.url)) return true;
      for (const backup of variant.backupUrls) {
        if (inlineUrls.has(backup)) return true;
      }
    }
  }
  return false;
}

export function createReaderMediaIndex(
  metadata: Record<string, unknown> | undefined,
  canonicalUrl: string,
  savedCoverUrl?: string | null,
): ReaderMediaIndex {
  const meta = isRecord(metadata) ? metadata : {};
  const baseUrl =
    normalizeMediaUrl(meta.canonicalUrl ?? meta.resolvedUrl, canonicalUrl) ??
    canonicalUrl;
  const platformId = asString(meta.platformId ?? meta.platform_id);
  const articleKind = asString(meta.kind);
  const coverUrl =
    normalizeMediaUrl(savedCoverUrl, baseUrl) ??
    normalizeMediaUrl(meta.cover ?? meta.coverImage ?? meta.cover_image, baseUrl);

  const rawMedia = Array.isArray(meta.media) ? meta.media : [];
  const resources = rawMedia
    .map((item) => parseResource(item, baseUrl))
    .filter((item): item is ReaderMediaResource => Boolean(item));

  const resourceByUrl = new Map<string, ReaderMediaResource>();
  const variantByUrl = new Map<string, ReaderMediaVariant>();

  for (const media of resources) {
    // Preserve primary resource mapping (e.g. livePhoto maps both still and companion URLs to the livePhoto resource).
    for (const sub of [media, ...(media.companionVideo ? [media.companionVideo] : [])]) {
      for (const variant of sub.variants) {
        for (const url of [variant.url, ...variant.backupUrls]) {
          if (!resourceByUrl.has(url)) {
            resourceByUrl.set(url, media);
          }
          if (!variantByUrl.has(url)) {
            variantByUrl.set(url, variant);
          }
        }
      }
    }
  }

  return {
    platformId,
    articleKind,
    canonicalUrl: baseUrl,
    coverUrl,
    resources,
    resourceFor(url: string) {
      const normalized = normalizeMediaUrl(url, baseUrl) ?? url;
      return resourceByUrl.get(normalized) ?? resourceByUrl.get(url);
    },
    variantFor(url: string) {
      const normalized = normalizeMediaUrl(url, baseUrl) ?? url;
      return variantByUrl.get(normalized) ?? variantByUrl.get(url);
    },
    resolveVideoSources(media: ReaderMediaResource, now?: number) {
      return resolveVideoSourcesForResources(media, resources, now);
    },
    resolveLivePhoto(
      media: ReaderMediaResource,
      now?: number,
    ): ReaderLivePhotoData | undefined {
      if (media.kind !== "livePhoto") return undefined;
      const primaryVariant = media.variants[0];
      const urls = primaryVariant ? orderedUrls(primaryVariant) : [];
      const stillUrl = urls[0] ?? media.thumbnail;
      if (!stillUrl) return undefined;
      const stillBackupUrls = urls.slice(1);
      const videoSources = media.companionVideo
        ? resolveVideoSourcesForResources(media.companionVideo, resources, now)
        : [];
      const aspectRatio = resolveAspectRatio(media, DEFAULT_LIVE_PHOTO_ASPECT);
      return {
        stillUrl,
        stillBackupUrls,
        videoSources,
        aspectRatio,
        width: primaryVariant?.width,
        height: primaryVariant?.height,
        durationMs: media.companionVideo?.variants[0]?.durationMs,
      };
    },
    resolvePosterUrl(media: ReaderMediaResource): string | undefined {
      if (media.thumbnail) return media.thumbnail;
      if (media.kind === "livePhoto" && media.variants[0]) {
        return orderedUrls(media.variants[0])[0];
      }
      return coverUrl;
    },
    trailingMedia(inlineUrls: ReadonlySet<string>): ReaderMediaResource[] {
      return resources.filter((media) => {
        if (audioBelongsToVideo(media, resources)) return false;
        return !resourceHasInlineUrl(media, inlineUrls);
      });
    },
  };
}

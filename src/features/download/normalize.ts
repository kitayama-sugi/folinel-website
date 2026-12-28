import { sanitizeActionUrl } from "../../lib/actionUrls";
import { readOptionalString, unwrapPayload } from "../../lib/payload";
import type {
  DownloadTargetKey,
  ReleaseArtifact,
  ReleaseManifest,
} from "./model";

const DOWNLOAD_TARGET_KEYS = new Set<DownloadTargetKey>([
  "macos-arm64",
  "macos-x64",
  "windows-x64",
  "windows-arm64",
  "linux-appimage",
  "linux-deb",
  "ios-app-store",
  "android-apk",
  "android-google-play",
]);

export function normalizeReleaseManifest(raw: unknown): ReleaseManifest {
  const payload = unwrapPayload(raw);
  const rawArtifacts =
    payload.artifacts && typeof payload.artifacts === "object"
      ? (payload.artifacts as Record<string, unknown>)
      : {};
  const artifacts: Partial<Record<DownloadTargetKey, ReleaseArtifact>> = {};
  for (const [key, entry] of Object.entries(rawArtifacts)) {
    if (!DOWNLOAD_TARGET_KEYS.has(key as DownloadTargetKey)) continue;
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const url = sanitizeActionUrl(record.url);
    if (!url) continue;
    artifacts[key as DownloadTargetKey] = {
      url,
      fileName: readOptionalString(record.fileName),
      sizeLabel: readOptionalString(record.size),
      sha256: readOptionalString(record.sha256),
    };
  }
  return {
    version: readOptionalString(payload.version) ?? null,
    publishedAt: readOptionalString(payload.publishedAt) ?? null,
    releaseNotesUrl: sanitizeActionUrl(payload.releaseNotesUrl),
    artifacts,
  };
}

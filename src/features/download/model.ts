export type DownloadTargetKey =
  | "macos-arm64"
  | "macos-x64"
  | "windows-x64"
  | "windows-arm64"
  | "linux-appimage"
  | "linux-deb"
  | "ios-app-store"
  | "android-apk"
  | "android-google-play";

export interface ReleaseArtifact {
  url: string;
  fileName?: string;
  /** 后台提供的大小展示文案，不是字节数。 */
  sizeLabel?: string;
  sha256?: string;
}

export interface ReleaseManifest {
  version: string | null;
  /** ISO 8601 时间字符串，不是数值时间戳。 */
  publishedAt?: string | null;
  releaseNotesUrl?: string | null;
  artifacts: Partial<Record<DownloadTargetKey, ReleaseArtifact>>;
}

export const DEFAULT_RELEASE_MANIFEST: ReleaseManifest = {
  version: null,
  publishedAt: null,
  releaseNotesUrl: null,
  artifacts: {},
};

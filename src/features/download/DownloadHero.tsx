import { isExternalActionUrl } from "../../lib/actionUrls";
import { getLocale } from "../../lib/i18n";
import { formatReleaseDate, formatReleaseVersion } from "./presentation";
import type { ReleaseManifest } from "./model";
import * as m from "../../paraglide/messages.js";

export function DownloadHero({ manifest }: { manifest: ReleaseManifest }) {
  const published = formatReleaseDate(manifest.publishedAt, getLocale());
  return (
    <section className="download-hero">
      <div className="container">
        <div className="download-release-meta">
          {manifest.version && (
            <div className="download-release-pill">
              <span>
                {m.download_version_badge({
                  version: formatReleaseVersion(manifest.version),
                })}
              </span>
              {manifest.releaseNotesUrl && (
                <a
                  href={manifest.releaseNotesUrl}
                  target={
                    isExternalActionUrl(manifest.releaseNotesUrl)
                      ? "_blank"
                      : undefined
                  }
                  rel={
                    isExternalActionUrl(manifest.releaseNotesUrl)
                      ? "noopener noreferrer"
                      : undefined
                  }
                >
                  {m.download_release_notes()}
                </a>
              )}
            </div>
          )}
          {published && (
            <p className="download-published">
              <time dateTime={manifest.publishedAt!}>
                {m.download_published({ date: published })}
              </time>
            </p>
          )}
        </div>
        <h1>{m.download_hero_title()}</h1>
        <p>{m.download_hero_desc()}</p>
      </div>
    </section>
  );
}

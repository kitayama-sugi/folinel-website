import { Download } from "lucide-react";
import { isExternalActionUrl } from "../../lib/actionUrls";
import { CopyButton } from "../../components/ui/CopyButton";
import type { ReleaseArtifact, ReleaseManifest } from "./model";
import type { DownloadPlatform, PlatformAction } from "./platforms";
import { validChecksum, type ReleaseState } from "./presentation";
import * as m from "../../paraglide/messages.js";

export function DownloadActionButton({
  action,
  artifact,
  state = "ready",
}: {
  action: PlatformAction;
  artifact?: ReleaseArtifact;
  state?: ReleaseState;
}) {
  const className = action.primary
    ? "cta-primary download-btn"
    : "cta-secondary download-btn";
  if (artifact?.url) {
    const external = isExternalActionUrl(artifact.url);
    const store =
      action.key === "ios-app-store" || action.key === "android-google-play";
    const checksum = !store ? validChecksum(artifact.sha256) : null;
    return (
      <div className="download-artifact">
        <a
          href={artifact.url}
          className={className}
          download={!store ? artifact.fileName : undefined}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
        >
          <Download size={14} aria-hidden="true" />
          <span>{action.label}</span>
          {artifact.sizeLabel && (
            <small className="download-btn-meta">{artifact.sizeLabel}</small>
          )}
        </a>
        {checksum && (
          <details className="download-checksum">
            <summary>{m.download_checksum()}</summary>
            <code>{checksum}</code>
            <CopyButton
              value={checksum}
              label={m.download_copy_checksum()}
              copiedLabel={m.copy_success()}
              className="cta-secondary cta-sm"
            />
          </details>
        )}
      </div>
    );
  }
  const message =
    state === "loading" || state === "refreshing"
      ? m.download_loading()
      : state === "error" || state === "stale"
        ? m.download_failed()
        : m.download_unavailable();
  return (
    <button type="button" className={className} disabled>
      <Download size={14} aria-hidden="true" />
      <span>
        {action.label}
        <small className="download-unavailable">{message}</small>
      </span>
    </button>
  );
}

export function PlatformCard({
  platform,
  manifest,
  state = "ready",
  recommended = false,
}: {
  platform: DownloadPlatform;
  manifest: ReleaseManifest;
  state?: ReleaseState;
  recommended?: boolean;
}) {
  const Icon = platform.icon;
  return (
    <article className="download-card" data-platform={platform.key}>
      <div className="download-card-head">
        <span className="capability-icon" aria-hidden="true">
          <Icon size={17} />
        </span>
        <div>
          <h3>{platform.name}</h3>
          <p>{platform.requirement}</p>
        </div>
      </div>
      <p className="download-recommendation">
        {recommended ? m.download_recommended() : ""}
      </p>
      <div className="download-actions">
        {platform.actions.map((action) => (
          <DownloadActionButton
            key={action.key}
            action={action}
            artifact={manifest.artifacts[action.key]}
            state={state}
          />
        ))}
      </div>
    </article>
  );
}

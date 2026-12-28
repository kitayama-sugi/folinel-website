import { SectionHeading } from "../../components/ui/SectionHeading";
import type { ReleaseManifest } from "./model";
import { PlatformCard } from "./PlatformCard";
import type { DownloadPlatform } from "./platforms";
import type { ReleaseState } from "./presentation";

export function PlatformSection({
  title,
  description,
  platforms,
  columns,
  manifest,
  state = "ready",
  recommended = null,
  className = "download-section",
}: {
  title: string;
  description: string;
  platforms: readonly DownloadPlatform[];
  columns: 2 | 3;
  manifest: ReleaseManifest;
  className?: string;
  state?: ReleaseState;
  recommended?: string | null;
}) {
  return (
    <section className={className} aria-label={title}>
      <div className="container">
        <SectionHeading
          className="download-section-head"
          title={title}
          description={description}
        />
        <div className={`download-grid download-grid-${columns}`}>
          {platforms.map((platform) => (
            <PlatformCard
              key={platform.key}
              platform={platform}
              manifest={manifest}
              state={state}
              recommended={recommended === platform.key}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

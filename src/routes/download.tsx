import { createFileRoute } from "@tanstack/react-router";
import { useHydrated } from "../lib/useHydrated";
import { PublicQueryProvider } from "../components/PublicQueryProvider";
import { SiteLayout } from "../components/layout/SiteLayout";
import { DownloadHero } from "../features/download/DownloadHero";
import { PlatformSection } from "../features/download/PlatformSection";
import { getDownloadPlatforms } from "../features/download/platforms";
import { useReleaseManifest } from "../features/download/queries";
import { DownloadStatus } from "../features/download/DownloadStatus";
import { DEFAULT_RELEASE_MANIFEST } from "../features/download/model";
import {
  detectPlatform,
  getReleaseState,
} from "../features/download/presentation";
import { buildSocialMeta } from "../lib/site";
import * as m from "../paraglide/messages.js";
import pageStyles from "../styles/pages/download.css?url";

export const Route = createFileRoute("/download")({
  head: () => ({
    links: [{ rel: "stylesheet", href: pageStyles }],
    meta: buildSocialMeta({
      title: m.download_meta_title(),
      description: m.download_meta_description(),
      pathname: "/download",
    }),
  }),
  component: DownloadRoute,
});

function DownloadRoute() {
  return (
    <PublicQueryProvider>
      <DownloadPage />
    </PublicQueryProvider>
  );
}

function DownloadPage() {
  const query = useReleaseManifest();
  const manifest = query.data ?? DEFAULT_RELEASE_MANIFEST;
  const state = getReleaseState(query);
  const hydrated = useHydrated();
  const recommended = hydrated
    ? detectPlatform(navigator.userAgent, navigator.maxTouchPoints)
    : null;
  const platforms = getDownloadPlatforms();
  return (
    <SiteLayout className="download-shell" mainClassName="download-main">
      <DownloadHero manifest={manifest} />
      <DownloadStatus
        state={state}
        fetching={query.isFetching}
        onRefresh={() => void query.refetch()}
      />
      <PlatformSection
        title={m.download_desktop_title()}
        description={m.download_desktop_desc()}
        platforms={platforms.desktop}
        columns={3}
        manifest={manifest}
        state={state}
        recommended={recommended}
      />
      <PlatformSection
        title={m.download_mobile_title()}
        description={m.download_mobile_desc()}
        platforms={platforms.mobile}
        columns={2}
        manifest={manifest}
        state={state}
        recommended={recommended}
        className="download-section download-section-mobile"
      />
    </SiteLayout>
  );
}

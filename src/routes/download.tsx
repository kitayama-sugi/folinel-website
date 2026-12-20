import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Download,
  Laptop,
  Menu,
  Monitor,
  Smartphone,
  Terminal,
  X,
} from "lucide-react";
import { useState } from "react";
import { BrandLogo } from "../components/BrandLogo";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { NavAuthActions } from "../components/NavAuthActions";
import { ThemeToggle } from "../components/ThemeToggle";
import { buildSocialMeta } from "../lib/site";
import {
  isExternalActionUrl,
  useReleaseManifest,
  type DownloadTargetKey,
  type ReleaseArtifact,
} from "../lib/slots";
import * as m from "../paraglide/messages.js";

export const Route = createFileRoute("/download")({
  head: () => ({
    meta: buildSocialMeta({
      title: m.download_meta_title(),
      description: m.download_meta_description(),
      pathname: "/download",
    }),
  }),
  component: DownloadPage,
});

interface PlatformAction {
  key: DownloadTargetKey;
  label: string;
  primary: boolean;
}

interface PlatformCard {
  key: string;
  name: string;
  icon: typeof Laptop;
  requirement: string;
  actions: PlatformAction[];
}

function DownloadActionButton({
  action,
  artifact,
}: {
  action: PlatformAction;
  artifact?: ReleaseArtifact;
}) {
  const className = action.primary
    ? "cta-primary download-btn"
    : "cta-secondary download-btn";

  if (artifact?.url) {
    const external = isExternalActionUrl(artifact.url);
    return (
      <a
        href={artifact.url}
        className={className}
        download={artifact.fileName}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
      >
        <Download size={14} aria-hidden="true" />
        <span>{action.label}</span>
        {artifact.size && (
          <small className="download-btn-meta">{artifact.size}</small>
        )}
      </a>
    );
  }

  return (
    <button type="button" className={className} onClick={() => {}}>
      <Download size={14} aria-hidden="true" />
      <span>{action.label}</span>
    </button>
  );
}

function DownloadPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const manifest = useReleaseManifest();

  const desktopPlatforms: PlatformCard[] = [
    {
      key: "macos",
      name: "macOS",
      icon: Laptop,
      requirement: m.download_macos_req(),
      actions: [
        { key: "macos-arm64", label: m.download_macos_arm(), primary: true },
        { key: "macos-x64", label: m.download_macos_intel(), primary: false },
      ],
    },
    {
      key: "windows",
      name: "Windows",
      icon: Monitor,
      requirement: m.download_windows_req(),
      actions: [
        { key: "windows-x64", label: m.download_windows_x64(), primary: true },
        {
          key: "windows-arm64",
          label: m.download_windows_arm(),
          primary: false,
        },
      ],
    },
    {
      key: "linux",
      name: "Linux",
      icon: Terminal,
      requirement: m.download_linux_req(),
      actions: [
        {
          key: "linux-appimage",
          label: m.download_linux_appimage(),
          primary: true,
        },
        { key: "linux-deb", label: m.download_linux_deb(), primary: false },
      ],
    },
  ];

  const mobilePlatforms: PlatformCard[] = [
    {
      key: "ios",
      name: "iOS",
      icon: Smartphone,
      requirement: m.download_ios_req(),
      actions: [
        { key: "ios-app-store", label: m.download_ios_store(), primary: true },
      ],
    },
    {
      key: "android",
      name: "Android",
      icon: Smartphone,
      requirement: m.download_android_req(),
      actions: [
        { key: "android-apk", label: m.download_android_apk(), primary: true },
        {
          key: "android-google-play",
          label: m.download_android_play(),
          primary: false,
        },
      ],
    },
  ];

  return (
    <div className="download-shell">
      <header className="nav-bar">
        <div className="nav-inner">
          <div className="nav-left">
            <BrandLogo />

            <nav
              className={`nav-links ${menuOpen ? "is-open" : ""}`}
              aria-label={m.nav_main_aria()}
            >
              <Link to="/" hash="features" onClick={() => setMenuOpen(false)}>
                {m.nav_features()}
              </Link>
              <Link
                to="/download"
                className="nav-active"
                onClick={() => setMenuOpen(false)}
              >
                {m.nav_download()}
              </Link>
              <Link to="/pricing" onClick={() => setMenuOpen(false)}>
                {m.nav_pricing()}
              </Link>

              <NavAuthActions
                className="nav-mobile-auth"
                onNavigate={() => setMenuOpen(false)}
              />
            </nav>
          </div>

          <div className="nav-right">
            <div className="nav-utilities">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>

            <NavAuthActions className="nav-auth" />

            <button
              type="button"
              className="nav-toggle"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? m.nav_close_aria() : m.nav_open_aria()}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
      </header>

      <main className="download-main">
        <section className="download-hero">
          <div className="container">
            {manifest.version && (
              <div className="download-release-pill">
                <span>
                  {m.download_version_badge({ version: manifest.version })}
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
            <h1>{m.download_hero_title()}</h1>
            <p>{m.download_hero_desc()}</p>
          </div>
        </section>

        <section
          className="download-section"
          aria-label={m.download_desktop_title()}
        >
          <div className="container">
            <header className="download-section-head">
              <h2>{m.download_desktop_title()}</h2>
              <p>{m.download_desktop_desc()}</p>
            </header>

            <div className="download-grid download-grid-3">
              {desktopPlatforms.map((platform) => {
                const Icon = platform.icon;
                return (
                  <article key={platform.key} className="download-card">
                    <div className="download-card-head">
                      <span className="capability-icon" aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <div>
                        <h3>{platform.name}</h3>
                        <p>{platform.requirement}</p>
                      </div>
                    </div>

                    <div className="download-actions">
                      {platform.actions.map((action) => (
                        <DownloadActionButton
                          key={action.key}
                          action={action}
                          artifact={manifest.artifacts[action.key]}
                        />
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          className="download-section download-section-mobile"
          aria-label={m.download_mobile_title()}
        >
          <div className="container">
            <header className="download-section-head">
              <h2>{m.download_mobile_title()}</h2>
              <p>{m.download_mobile_desc()}</p>
            </header>

            <div className="download-grid download-grid-2">
              {mobilePlatforms.map((platform) => {
                const Icon = platform.icon;
                return (
                  <article key={platform.key} className="download-card">
                    <div className="download-card-head">
                      <span className="capability-icon" aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <div>
                        <h3>{platform.name}</h3>
                        <p>{platform.requirement}</p>
                      </div>
                    </div>

                    <div className="download-actions">
                      {platform.actions.map((action) => (
                        <DownloadActionButton
                          key={action.key}
                          action={action}
                          artifact={manifest.artifacts[action.key]}
                        />
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="footer-bar">
        <div className="container footer-inner">
          <div className="footer-left">
            <BrandLogo size="footer" />
            <span className="footer-copy">© 2026 Lateron</span>
          </div>

          <nav className="footer-links" aria-label={m.footer_links_aria()}>
            <Link to="/terms">{m.footer_terms()}</Link>
            <Link to="/privacy">{m.footer_privacy()}</Link>
            <Link to="/refund">{m.footer_refund()}</Link>
            <Link to="/support">{m.footer_contact()}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

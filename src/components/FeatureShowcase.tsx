import {
  BookOpen,
  Check,
  FileText,
  FolderKanban,
  Laptop,
  Link2,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
} from "lucide-react";
import type { CSSProperties } from "react";
import { SITE_SLOTS, type FeatureShowcaseKey } from "../lib/slots";
import * as m from "../paraglide/messages.js";

function FeatureVisualFallback({ kind }: { kind: FeatureShowcaseKey }) {
  if (kind === "parse") {
    return (
      <div className="fscene fscene-parse" aria-hidden="true">
        <div className="fscene-url-bar">
          <Link2 size={13} />
          <span>https://x.com/lateron/status/1982741029</span>
          <span className="fscene-pill-ok">
            <Check size={11} />
            {m.home_showcase_parse_badge()}
          </span>
        </div>

        <div className="fscene-parse-result">
          <div className="fscene-parse-head">
            <span className="fscene-tag">Markdown</span>
            <span className="fscene-meta">{m.home_showcase_parse_meta()}</span>
          </div>
          <h4>{m.home_preview_card1_title()}</h4>
          <p>{m.home_preview_reader_p1()}</p>
          <div className="fscene-media-strip">
            <div className="fscene-media-tile" />
            <div className="fscene-media-tile" />
            <div className="fscene-media-tile" />
          </div>
        </div>
      </div>
    );
  }

  if (kind === "read") {
    return (
      <div className="fscene fscene-read" aria-hidden="true">
        <div className="fscene-read-article">
          <span className="fscene-tag">{m.home_preview_reader_kicker()}</span>
          <h4>{m.home_preview_card1_title()}</h4>
          <p className="fscene-read-hl">{m.home_preview_reader_highlight()}</p>
          <div className="fscene-lines">
            <span style={{ width: "92%" }} />
            <span style={{ width: "74%" }} />
          </div>
        </div>

        <div className="fscene-ai-card">
          <div className="fscene-ai-head">
            <Sparkles size={13} />
            <span>{m.home_showcase_read_ai_title()}</span>
          </div>
          <ul>
            <li>{m.home_showcase_read_ai_point1()}</li>
            <li>{m.home_showcase_read_ai_point2()}</li>
          </ul>
        </div>
      </div>
    );
  }

  if (kind === "organize") {
    return (
      <div className="fscene fscene-organize" aria-hidden="true">
        <div className="fscene-search-row">
          <Search size={13} />
          <span>{m.home_showcase_organize_query()}</span>
          <span className="fscene-tag">FTS5</span>
        </div>

        <div className="fscene-masonry">
          <div className="fscene-mcard">
            <div className="fscene-mcover fscene-mcover-a" />
            <strong>{m.home_preview_card1_title()}</strong>
            <div className="fscene-mtags">
              <span>#design</span>
              <span>#reading</span>
            </div>
          </div>
          <div className="fscene-mcard">
            <div className="fscene-mcover fscene-mcover-b" />
            <strong>{m.home_preview_card2_title()}</strong>
            <div className="fscene-mtags">
              <span>#local-first</span>
            </div>
          </div>
          <div className="fscene-mcard">
            <div className="fscene-mcover fscene-mcover-c" />
            <strong>{m.home_preview_card3_title()}</strong>
            <div className="fscene-mtags">
              <span>#workflow</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fscene fscene-sync" aria-hidden="true">
      <div className="fscene-sync-row">
        <div className="fscene-device">
          <span className="fscene-device-icon">
            <Laptop size={15} />
          </span>
          <div>
            <strong>macOS · Windows · Linux</strong>
            <small>{m.home_showcase_sync_local()}</small>
          </div>
          <span className="fscene-pill-ok">
            <Check size={11} />
            {m.home_preview_mobile_synced()}
          </span>
        </div>

        <div className="fscene-device">
          <span className="fscene-device-icon">
            <Smartphone size={15} />
          </span>
          <div>
            <strong>iOS · Android</strong>
            <small>{m.home_showcase_sync_progress()}</small>
          </div>
          <span className="fscene-pill-ok">
            <Check size={11} />
            {m.home_preview_mobile_synced()}
          </span>
        </div>
      </div>

      <div className="fscene-export-bar">
        <FileText size={14} />
        <span>{m.home_showcase_sync_export()}</span>
        <span className="fscene-tag">.md / .json</span>
      </div>
    </div>
  );
}

export function FeatureShowcase() {
  const items: Array<{
    key: FeatureShowcaseKey;
    icon: typeof Link2;
    title: string;
    description: string;
    span: "wide" | "narrow";
  }> = [
    {
      key: "parse",
      icon: Link2,
      title: m.home_capability_parse_title(),
      description: m.home_capability_parse_desc(),
      span: "wide",
    },
    {
      key: "read",
      icon: BookOpen,
      title: m.home_capability_read_title(),
      description: m.home_capability_read_desc(),
      span: "narrow",
    },
    {
      key: "sync",
      icon: RefreshCw,
      title: m.home_capability_sync_title(),
      description: m.home_capability_sync_desc(),
      span: "narrow",
    },
    {
      key: "organize",
      icon: FolderKanban,
      title: m.home_capability_organize_title(),
      description: m.home_capability_organize_desc(),
      span: "wide",
    },
  ];

  return (
    <section
      className="capabilities-section"
      id="features"
      aria-label={m.home_capabilities_aria()}
    >
      <div className="container container-showcase">
        <header className="section-header-center">
          <h2>{m.home_features_title()}</h2>
          <p>{m.home_features_desc()}</p>
        </header>

        <div className="bento-grid">
          {items.map((item, index) => {
            const Icon = item.icon;
            const slot = SITE_SLOTS.featurePreviews[item.key];
            const hasImage = Boolean(slot.lightImage || slot.darkImage);

            return (
              <article
                key={item.key}
                className={`bento-card bento-card-${item.span} bento-card-${item.key}`}
                style={{ "--bento-index": index } as CSSProperties}
              >
                <div className="bento-card-head">
                  <span className="bento-card-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <div className="bento-card-copy">
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                </div>

                <div className="bento-visual">
                  {hasImage ? (
                    <div className="bento-image-frame">
                      <img
                        src={slot.lightImage ?? slot.darkImage!}
                        alt={item.title}
                        className="preview-image preview-image-light"
                      />
                      <img
                        src={slot.darkImage ?? slot.lightImage!}
                        alt=""
                        aria-hidden="true"
                        className="preview-image preview-image-dark"
                      />
                    </div>
                  ) : (
                    <FeatureVisualFallback kind={item.key} />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

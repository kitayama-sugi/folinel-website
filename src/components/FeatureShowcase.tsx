import {
  ArrowLeftRight,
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
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { SITE_SLOTS, type FeatureShowcaseKey } from "../lib/slots";
import * as m from "../paraglide/messages.js";

function FeatureVisualFallback({ kind }: { kind: FeatureShowcaseKey }) {
  if (kind === "parse") {
    return (
      <div className="fstage-scene fstage-parse" aria-hidden="true">
        <div className="fstage-parse-input">
          <div className="fscene-url-bar">
            <Link2 size={14} />
            <span>https://x.com/lateron/status/1982741029</span>
            <span className="fscene-pill-ok">
              <Check size={11} />
              {m.home_showcase_parse_badge()}
            </span>
          </div>

          <div className="fstage-parse-media-card">
            <div className="fscene-parse-head">
              <span className="fscene-tag">Markdown</span>
              <span className="fscene-meta">
                {m.home_showcase_parse_meta()}
              </span>
            </div>
            <div className="fscene-media-strip fstage-media-strip">
              <div className="fscene-media-tile fstage-media-a" />
              <div className="fscene-media-tile fstage-media-b" />
              <div className="fscene-media-tile fstage-media-c" />
            </div>
            <div className="fscene-mtags">
              <span>#design</span>
              <span>#reading</span>
              <span>#markdown</span>
            </div>
          </div>
        </div>

        <div className="fscene-parse-result fstage-parse-doc">
          <div className="fscene-parse-head">
            <span className="fscene-tag">{m.home_preview_card1_source()}</span>
            <span className="fscene-meta">· 6m</span>
          </div>
          <h4>{m.home_preview_card1_title()}</h4>
          <p>{m.home_preview_reader_p1()}</p>
          <p className="fscene-read-hl">{m.home_preview_reader_highlight()}</p>
          <div className="fscene-lines">
            <span style={{ width: "95%" }} />
            <span style={{ width: "86%" }} />
            <span style={{ width: "68%" }} />
          </div>
        </div>
      </div>
    );
  }

  if (kind === "read") {
    return (
      <div className="fstage-scene fstage-read" aria-hidden="true">
        <div className="fscene-read-article fstage-read-article">
          <div className="fscene-parse-head">
            <span className="fscene-tag">{m.home_preview_reader_kicker()}</span>
            <span className="fscene-meta">Markdown</span>
          </div>
          <h4>{m.home_preview_card1_title()}</h4>
          <p className="fstage-read-body">{m.home_preview_reader_p1()}</p>
          <p className="fscene-read-hl">{m.home_preview_reader_highlight()}</p>
          <div className="fscene-lines">
            <span style={{ width: "96%" }} />
            <span style={{ width: "88%" }} />
            <span style={{ width: "74%" }} />
          </div>
        </div>

        <div className="fscene-ai-card fstage-ai-panel">
          <div className="fscene-ai-head">
            <Sparkles size={14} />
            <span>{m.home_showcase_read_ai_title()}</span>
          </div>
          <ul>
            <li>{m.home_showcase_read_ai_point1()}</li>
            <li>{m.home_showcase_read_ai_point2()}</li>
          </ul>
          <div className="fstage-ai-outline">
            <span className="fscene-tag">
              {m.home_preview_nav_highlights()}
            </span>
            <div className="fscene-lines">
              <span style={{ width: "90%" }} />
              <span style={{ width: "76%" }} />
              <span style={{ width: "62%" }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "organize") {
    return (
      <div className="fstage-scene fstage-organize" aria-hidden="true">
        <div className="fstage-organize-toolbar">
          <div className="fscene-search-row">
            <Search size={14} />
            <span>{m.home_showcase_organize_query()}</span>
            <span className="fscene-tag">FTS5</span>
          </div>
          <div className="fstage-filter-pills">
            <span className="is-active">{m.home_preview_nav_inbox()}</span>
            <span>{m.home_preview_nav_reading()}</span>
            <span>{m.home_preview_nav_highlights()}</span>
          </div>
        </div>

        <div className="fscene-masonry fstage-masonry">
          <div className="fscene-mcard fstage-mcard">
            <div className="fscene-mcover fscene-mcover-a fstage-mcover" />
            <span className="fscene-meta">{m.home_preview_card1_source()}</span>
            <strong>{m.home_preview_card1_title()}</strong>
            <p>{m.home_preview_card1_excerpt()}</p>
            <div className="fscene-mtags">
              <span>#design</span>
              <span>#reading</span>
            </div>
          </div>

          <div className="fscene-mcard fstage-mcard">
            <div className="fscene-mcover fscene-mcover-b fstage-mcover" />
            <span className="fscene-meta">{m.home_preview_card2_source()}</span>
            <strong>{m.home_preview_card2_title()}</strong>
            <div className="fscene-lines">
              <span style={{ width: "92%" }} />
              <span style={{ width: "70%" }} />
            </div>
            <div className="fscene-mtags">
              <span>#local-first</span>
              <span>#sync</span>
            </div>
          </div>

          <div className="fscene-mcard fstage-mcard">
            <div className="fscene-mcover fscene-mcover-c fstage-mcover" />
            <span className="fscene-meta">{m.home_preview_card3_source()}</span>
            <strong>{m.home_preview_card3_title()}</strong>
            <div className="fscene-lines">
              <span style={{ width: "88%" }} />
              <span style={{ width: "64%" }} />
            </div>
            <div className="fscene-mtags">
              <span>#workflow</span>
              <span>#notes</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fstage-scene fstage-sync" aria-hidden="true">
      <div className="fstage-sync-hub">
        <div className="fscene-device fstage-device">
          <div className="fstage-device-top">
            <span className="fscene-device-icon">
              <Laptop size={16} />
            </span>
            <span className="fscene-pill-ok">
              <Check size={11} />
              {m.home_preview_mobile_synced()}
            </span>
          </div>
          <strong>macOS · Windows · Linux</strong>
          <small>{m.home_showcase_sync_local()}</small>
          <div className="fscene-lines">
            <span style={{ width: "92%" }} />
            <span style={{ width: "74%" }} />
          </div>
        </div>

        <div className="fstage-sync-bridge">
          <span className="fstage-sync-line" />
          <span className="fstage-sync-orb">
            <ArrowLeftRight size={15} />
          </span>
          <span className="fstage-sync-line" />
        </div>

        <div className="fscene-device fstage-device">
          <div className="fstage-device-top">
            <span className="fscene-device-icon">
              <Smartphone size={16} />
            </span>
            <span className="fscene-pill-ok">
              <Check size={11} />
              {m.home_preview_mobile_synced()}
            </span>
          </div>
          <strong>iOS · Android</strong>
          <small>{m.home_showcase_sync_progress()}</small>
          <div className="fscene-lines">
            <span style={{ width: "86%" }} />
            <span style={{ width: "66%" }} />
          </div>
        </div>
      </div>

      <div className="fscene-export-bar fstage-export-bar">
        <FileText size={15} />
        <span>{m.home_showcase_sync_export()}</span>
        <span className="fscene-tag">.md / .json</span>
      </div>
    </div>
  );
}

export function FeatureShowcase() {
  const [active, setActive] = useState<FeatureShowcaseKey>("parse");
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<
    Partial<Record<FeatureShowcaseKey, HTMLButtonElement | null>>
  >({});
  const [slider, setSlider] = useState<{ left: number; width: number } | null>(
    null,
  );

  const items: Array<{
    key: FeatureShowcaseKey;
    icon: typeof Link2;
    title: string;
    description: string;
  }> = [
    {
      key: "parse",
      icon: Link2,
      title: m.home_capability_parse_title(),
      description: m.home_capability_parse_desc(),
    },
    {
      key: "read",
      icon: BookOpen,
      title: m.home_capability_read_title(),
      description: m.home_capability_read_desc(),
    },
    {
      key: "organize",
      icon: FolderKanban,
      title: m.home_capability_organize_title(),
      description: m.home_capability_organize_desc(),
    },
    {
      key: "sync",
      icon: RefreshCw,
      title: m.home_capability_sync_title(),
      description: m.home_capability_sync_desc(),
    },
  ];

  const syncSlider = useCallback(() => {
    const track = trackRef.current;
    const activeButton = tabRefs.current[active];
    if (!track || !activeButton) return;

    // Disable the single-row sliding indicator when tabs wrap onto multiple rows.
    const firstButton = tabRefs.current[items[0].key];
    const lastButton = tabRefs.current[items[items.length - 1].key];
    if (
      firstButton &&
      lastButton &&
      Math.abs(firstButton.offsetTop - lastButton.offsetTop) > 4
    ) {
      setSlider(null);
      return;
    }

    setSlider({
      left: activeButton.offsetLeft,
      width: activeButton.offsetWidth,
    });
  }, [active]);

  useEffect(() => {
    syncSlider();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncSlider);
    observer.observe(track);
    return () => observer.disconnect();
  }, [syncSlider]);

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = items[nextIndex].key;
    setActive(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const current = items.find((item) => item.key === active) ?? items[0];
  const slot = SITE_SLOTS.featurePreviews[current.key];
  const hasImage = Boolean(slot.lightImage || slot.darkImage);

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

        <div className="feature-pills-wrap">
          <div
            ref={trackRef}
            className={`feature-pills ${slider ? "has-slider" : ""}`}
            role="tablist"
            aria-label={m.home_capabilities_aria()}
          >
            {slider && (
              <span
                className="feature-pills-slider"
                aria-hidden="true"
                style={{
                  width: `${slider.width}px`,
                  transform: `translateX(${slider.left}px)`,
                }}
              />
            )}

            {items.map((item, index) => {
              const Icon = item.icon;
              const selected = item.key === active;
              return (
                <button
                  key={item.key}
                  ref={(node) => {
                    tabRefs.current[item.key] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`feature-tab-${item.key}`}
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  aria-controls={`feature-panel-${item.key}`}
                  className={`feature-pill ${selected ? "is-active" : ""}`}
                  onClick={() => setActive(item.key)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{item.title}</span>
                </button>
              );
            })}
          </div>

          <p key={current.key} className="feature-stage-caption">
            {current.description}
          </p>
        </div>

        <div
          className="feature-stage-frame"
          role="tabpanel"
          id={`feature-panel-${current.key}`}
          aria-labelledby={`feature-tab-${current.key}`}
        >
          <div key={current.key} className="feature-stage-inner">
            {hasImage ? (
              <div className="feature-stage-image">
                <img
                  src={slot.lightImage ?? slot.darkImage!}
                  alt={current.title}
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
              <FeatureVisualFallback kind={current.key} />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

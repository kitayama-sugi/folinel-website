import { BookOpen, FolderKanban, Link2, RefreshCw } from "lucide-react";
import { ThemedImage } from "../../components/ThemedImage";
import { SectionHeading } from "../../components/ui/SectionHeading";
import { SITE_SLOTS, type FeatureShowcaseKey } from "../../lib/slots";
import { FeatureVisualFallback } from "./FeatureVisualFallback";
import { useFeatureTabs } from "./useFeatureTabs";
import * as m from "../../paraglide/messages.js";

export function FeatureShowcase() {
  const { active, setActive, trackRef, tabRefs, slider, handleTabKeyDown } =
    useFeatureTabs();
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
        <SectionHeading
          className="section-header-center"
          title={m.home_features_title()}
          description={m.home_features_desc()}
        />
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
                  aria-controls="feature-panel"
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
          <p
            id="feature-caption"
            key={current.key}
            className="feature-stage-caption"
          >
            {current.description}
          </p>
        </div>
        <div
          className="feature-stage-frame"
          role="tabpanel"
          id="feature-panel"
          tabIndex={0}
          aria-describedby="feature-caption"
          aria-labelledby={`feature-tab-${current.key}`}
        >
          <div key={current.key} className="feature-stage-inner">
            {hasImage ? (
              <div className="feature-stage-image">
                <ThemedImage
                  light={slot.lightImage}
                  dark={slot.darkImage}
                  alt={current.title}
                  width={1600}
                  height={900}
                  className="preview-image"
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

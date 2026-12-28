import { ChevronDown, Globe } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import * as m from "../../paraglide/messages.js";
import {
  PLATFORM_ICONS,
  type PlatformIconId,
} from "../../components/platformIcons";

type PlatformKey =
  | "x"
  | "instagram"
  | "youtube"
  | "facebook"
  | "threads"
  | "bilibili"
  | "douyin"
  | "tiktok"
  | "weibo"
  | "xiaohongshu"
  | "tieba"
  | "wechat_oa"
  | "wechat_channels"
  | "kuaishou"
  | "coolapk"
  | "pipixia"
  | "zuiyou"
  | "xiaoheihe"
  | "snapchat"
  | "zhihu"
  | "douban"
  | "bangumi"
  | "toutiao"
  | "medium"
  | "jandan";

interface FeaturedPlatform {
  key: PlatformKey;
  icon: PlatformIconId;
}

const FEATURED_PLATFORMS: readonly FeaturedPlatform[] = [
  { key: "x", icon: "x" },
  { key: "wechat_oa", icon: "wechat" },
  { key: "xiaohongshu", icon: "xiaohongshu" },
  { key: "zhihu", icon: "zhihu" },
  { key: "bilibili", icon: "bilibili" },
  { key: "youtube", icon: "youtube" },
  { key: "instagram", icon: "instagram" },
  { key: "threads", icon: "threads" },
  { key: "douyin", icon: "tiktok" },
  { key: "tiktok", icon: "tiktok" },
  { key: "weibo", icon: "sinaweibo" },
  { key: "douban", icon: "douban" },
  { key: "medium", icon: "medium" },
  { key: "toutiao", icon: "toutiao" },
  { key: "facebook", icon: "facebook" },
  { key: "kuaishou", icon: "kuaishou" },
];

interface ExtraPlatform {
  key: PlatformKey;
  icon?: PlatformIconId;
}

const EXTRA_PLATFORMS: readonly ExtraPlatform[] = [
  { key: "wechat_channels", icon: "wechat" },
  { key: "snapchat", icon: "snapchat" },
  { key: "tieba", icon: "baidu" },
  { key: "xiaoheihe" },
  { key: "coolapk" },
  { key: "bangumi" },
  { key: "pipixia" },
  { key: "zuiyou" },
  { key: "jandan" },
];

function platformLabel(key: PlatformKey): string {
  switch (key) {
    case "x":
      return "Twitter / X";
    case "instagram":
      return "Instagram";
    case "youtube":
      return "YouTube";
    case "facebook":
      return "Facebook";
    case "threads":
      return "Threads";
    case "bilibili":
      return "Bilibili";
    case "douyin":
      return m.platform_douyin();
    case "tiktok":
      return "TikTok";
    case "weibo":
      return m.platform_weibo();
    case "xiaohongshu":
      return m.platform_xiaohongshu();
    case "tieba":
      return m.platform_tieba();
    case "wechat_oa":
      return m.platform_wechat_oa();
    case "wechat_channels":
      return m.platform_wechat_channels();
    case "kuaishou":
      return m.platform_kuaishou();
    case "coolapk":
      return m.platform_coolapk();
    case "pipixia":
      return m.platform_pipixia();
    case "zuiyou":
      return m.platform_zuiyou();
    case "xiaoheihe":
      return m.platform_xiaoheihe();
    case "snapchat":
      return "Snapchat";
    case "zhihu":
      return m.platform_zhihu();
    case "douban":
      return m.platform_douban();
    case "bangumi":
      return "Bangumi";
    case "toutiao":
      return m.platform_toutiao();
    case "medium":
      return "Medium";
    case "jandan":
      return m.platform_jandan();
  }
}

function BrandGlyph({
  icon,
  size = 20,
}: {
  icon: PlatformIconId;
  size?: number;
}) {
  const def = PLATFORM_ICONS[icon];
  const gradientId = useId();
  const hasIgGradient = "gradient" in def && def.gradient === "instagram";

  return (
    <svg
      viewBox={def.viewBox}
      width={size}
      height={size}
      aria-hidden="true"
      className="source-brand-svg"
    >
      {hasIgGradient && (
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFDC80" />
            <stop offset="35%" stopColor="#F56040" />
            <stop offset="68%" stopColor="#E1306C" />
            <stop offset="100%" stopColor="#833AB4" />
          </linearGradient>
        </defs>
      )}
      {def.paths.map((path, index) => (
        <path
          key={index}
          d={path.d}
          fill={hasIgGradient ? `url(#${gradientId})` : path.fill}
          fillRule={"fillRule" in path ? path.fillRule : undefined}
        />
      ))}
    </svg>
  );
}

export function SupportedSources() {
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      className="sources-section"
      id="sources"
      aria-label={m.home_sources_aria()}
    >
      <div className="container container-showcase">
        <header className="sources-header">
          <h2>{m.home_sources_title()}</h2>
          <p>{m.home_sources_desc()}</p>
        </header>

        <ul className="sources-grid">
          {FEATURED_PLATFORMS.map((item, index) => (
            <li
              key={item.key}
              className="source-tile"
              style={
                {
                  "--tile-index": index,
                } as CSSProperties
              }
            >
              <span className="source-tile-badge">
                <BrandGlyph icon={item.icon} size={20} />
              </span>
              <span className="source-tile-name">
                {platformLabel(item.key)}
              </span>
            </li>
          ))}
        </ul>

        <div className="sources-footer">
          <span className="sources-web-note">
            <Globe size={14} aria-hidden="true" />
            <span>{m.platform_public_web()}</span>
          </span>

          <button
            type="button"
            className="sources-toggle"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            <span>
              {expanded
                ? m.home_sources_collapse()
                : m.home_sources_expand({ count: EXTRA_PLATFORMS.length })}
            </span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`sources-toggle-icon ${expanded ? "is-open" : ""}`}
            />
          </button>
        </div>

        {expanded && (
          <ul className="sources-extra-list">
            {EXTRA_PLATFORMS.map((item) => (
              <li key={item.key} className="source-extra-chip">
                {item.icon && <BrandGlyph icon={item.icon} size={14} />}
                <span>{platformLabel(item.key)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

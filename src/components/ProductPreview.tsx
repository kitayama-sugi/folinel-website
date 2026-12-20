import {
  Bookmark,
  Check,
  Folder,
  Highlighter,
  Search,
  Sparkles,
} from "lucide-react";
import { SITE_SLOTS } from "../lib/slots";
import * as m from "../paraglide/messages.js";

export interface ProductPreviewProps {
  lightImage?: string | null;
  darkImage?: string | null;
  mobileLightImage?: string | null;
  mobileDarkImage?: string | null;
}

export function ProductPreview({
  lightImage = SITE_SLOTS.productPreview.lightImage,
  darkImage = SITE_SLOTS.productPreview.darkImage,
  mobileLightImage = SITE_SLOTS.productPreview.mobileLightImage,
  mobileDarkImage = SITE_SLOTS.productPreview.mobileDarkImage,
}: ProductPreviewProps) {
  const hasDesktopImage = Boolean(lightImage || darkImage);
  const hasMobileImage = Boolean(mobileLightImage || mobileDarkImage);

  return (
    <div
      className={`preview-stage${hasDesktopImage && !hasMobileImage ? " preview-stage-desktop-only" : ""}`}
      role={hasDesktopImage ? undefined : "img"}
      aria-label={hasDesktopImage ? undefined : m.home_preview_aria()}
    >
      {hasDesktopImage ? (
        <div className="preview-image-frame">
          <img
            src={lightImage ?? darkImage!}
            alt={m.home_preview_aria()}
            className="preview-image preview-image-light"
          />
          <img
            src={darkImage ?? lightImage!}
            alt=""
            aria-hidden="true"
            className="preview-image preview-image-dark"
          />
        </div>
      ) : (
        <div className="preview-window" aria-hidden="true">
          <div className="preview-chrome">
            <div className="preview-dots">
              <span />
              <span />
              <span />
            </div>
            <div className="preview-search">
              <Search size={12} />
              <span>{m.home_preview_search()}</span>
            </div>
            <div className="preview-chrome-badge">
              <Sparkles size={11} />
              <span>AI</span>
            </div>
          </div>

          <div className="preview-body">
            <aside className="preview-sidebar">
              <div className="preview-nav-item is-active">
                <Bookmark size={12} />
                <span>{m.home_preview_nav_inbox()}</span>
                <small>18</small>
              </div>
              <div className="preview-nav-item">
                <Folder size={12} />
                <span>{m.home_preview_nav_reading()}</span>
                <small>6</small>
              </div>
              <div className="preview-nav-item">
                <Highlighter size={12} />
                <span>{m.home_preview_nav_highlights()}</span>
                <small>42</small>
              </div>
              <div className="preview-sidebar-tags">
                <span>#design</span>
                <span>#ai</span>
                <span>#essay</span>
              </div>
            </aside>

            <div className="preview-list">
              <div className="preview-card is-active">
                <div className="preview-card-meta">
                  <span className="preview-source-dot" />
                  <span>{m.home_preview_card1_source()}</span>
                  <span>· 6m</span>
                </div>
                <strong>{m.home_preview_card1_title()}</strong>
                <p>{m.home_preview_card1_excerpt()}</p>
              </div>

              <div className="preview-card">
                <div className="preview-card-meta">
                  <span>{m.home_preview_card2_source()}</span>
                  <span>· 4m</span>
                </div>
                <strong>{m.home_preview_card2_title()}</strong>
                <div className="preview-card-bars">
                  <span style={{ width: "86%" }} />
                  <span style={{ width: "62%" }} />
                </div>
              </div>

              <div className="preview-card">
                <div className="preview-card-meta">
                  <span>{m.home_preview_card3_source()}</span>
                  <span>· 9m</span>
                </div>
                <strong>{m.home_preview_card3_title()}</strong>
                <div className="preview-card-bars">
                  <span style={{ width: "78%" }} />
                  <span style={{ width: "54%" }} />
                </div>
              </div>
            </div>

            <article className="preview-reader">
              <div className="preview-reader-kicker">
                <span>{m.home_preview_reader_kicker()}</span>
                <span>Markdown</span>
              </div>
              <h3>{m.home_preview_card1_title()}</h3>
              <p className="preview-reader-para">
                {m.home_preview_reader_p1()}
              </p>
              <p className="preview-reader-highlight">
                {m.home_preview_reader_highlight()}
              </p>
              <div className="preview-reader-lines">
                <span style={{ width: "96%" }} />
                <span style={{ width: "90%" }} />
                <span style={{ width: "84%" }} />
                <span style={{ width: "68%" }} />
              </div>
            </article>
          </div>
        </div>
      )}

      {hasMobileImage ? (
        <div className="preview-phone preview-phone-image" aria-hidden="true">
          <img
            src={mobileLightImage ?? mobileDarkImage!}
            alt=""
            className="preview-image preview-image-light"
          />
          <img
            src={mobileDarkImage ?? mobileLightImage!}
            alt=""
            className="preview-image preview-image-dark"
          />
        </div>
      ) : hasDesktopImage ? null : (
        <div className="preview-phone" aria-hidden="true">
          <div className="preview-phone-notch" />
          <div className="preview-phone-head">
            <span className="preview-phone-brand">Lateron</span>
            <span className="preview-phone-sync">
              <Check size={10} />
              <span>{m.home_preview_mobile_synced()}</span>
            </span>
          </div>
          <div className="preview-phone-card is-active">
            <span className="preview-phone-tag">
              {m.home_preview_card1_source()}
            </span>
            <strong>{m.home_preview_card1_title()}</strong>
            <div className="preview-phone-progress">
              <span style={{ width: "68%" }} />
            </div>
          </div>
          <div className="preview-phone-card">
            <span className="preview-phone-tag">
              {m.home_preview_card2_source()}
            </span>
            <strong>{m.home_preview_card2_title()}</strong>
            <div className="preview-card-bars">
              <span style={{ width: "80%" }} />
              <span style={{ width: "52%" }} />
            </div>
          </div>
          <div className="preview-phone-bar">
            <span className="is-active" />
            <span />
            <span />
          </div>
        </div>
      )}
    </div>
  );
}

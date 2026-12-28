import {
  ArrowLeftRight,
  Check,
  FileText,
  Laptop,
  Link2,
  Search,
  Smartphone,
  Sparkles,
} from "lucide-react";
import type { FeatureShowcaseKey } from "../../lib/slots";
import * as m from "../../paraglide/messages.js";

export function FeatureVisualFallback({ kind }: { kind: FeatureShowcaseKey }) {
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

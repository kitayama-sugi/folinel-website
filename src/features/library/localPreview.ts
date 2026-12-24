import type { LibrarySnapshot, Mark, MarkColor, MarkStyle } from "./api";

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function makeSiteLogo(bg: string, fg: string, glyph: string): string {
  return svgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="${bg}"/>
      <text x="16" y="21.5" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="15" font-weight="700" fill="${fg}">${glyph}</text>
    </svg>
  `);
}

function makeMediaCover(options: {
  width: number;
  height: number;
  bgA: string;
  bgB: string;
  accentA: string;
  accentB: string;
  label: string;
  caption: string;
}): string {
  const { width, height, bgA, bgB, accentA, accentB, label, caption } = options;
  return svgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgA}"/>
          <stop offset="100%" stop-color="${bgB}"/>
        </linearGradient>
        <radialGradient id="r1" cx="78%" cy="22%" r="55%">
          <stop offset="0%" stop-color="${accentA}" stop-opacity="0.58"/>
          <stop offset="100%" stop-color="${accentA}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="r2" cx="18%" cy="84%" r="50%">
          <stop offset="0%" stop-color="${accentB}" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="${accentB}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#g)"/>
      <rect width="${width}" height="${height}" fill="url(#r1)"/>
      <rect width="${width}" height="${height}" fill="url(#r2)"/>
      <rect x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.14)}" width="${Math.round(width * 0.42)}" height="${Math.round(height * 0.032)}" rx="6" fill="rgba(255,255,255,0.28)"/>
      <rect x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.21)}" width="${Math.round(width * 0.26)}" height="${Math.round(height * 0.024)}" rx="5" fill="rgba(255,255,255,0.18)"/>
      <circle cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.56)}" r="${Math.round(Math.min(width, height) * 0.24)}" fill="rgba(255,255,255,0.12)"/>
      <circle cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.56)}" r="${Math.round(Math.min(width, height) * 0.14)}" fill="rgba(255,255,255,0.18)"/>
      <text x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.76)}" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="${Math.round(width * 0.044)}" font-weight="600" letter-spacing="1.2" fill="rgba(255,255,255,0.78)">${label}</text>
      <text x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.87)}" font-family="-apple-system,BlinkMacSystemFont,sans-serif" font-size="${Math.round(width * 0.06)}" font-weight="700" fill="#ffffff">${caption}</text>
    </svg>
  `);
}

// Tiny 2.4s H.264 baseline MP4 gradient wave for offline dev preview of video & Live Photo.
const PREVIEW_SAMPLE_MP4 =
  "data:video/mp4;base64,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";

function makeMark(
  id: string,
  quote: string,
  createdAt: number,
  options?: {
    color?: MarkColor;
    style?: MarkStyle;
    hasHighlight?: boolean;
    note?: string;
    paragraph?: string;
  },
): Mark {
  const paragraph = options?.paragraph ?? quote;
  const foundIndex = paragraph.indexOf(quote);
  const start = foundIndex >= 0 ? foundIndex : 0;
  const end = foundIndex >= 0 ? foundIndex + quote.length : paragraph.length;
  return {
    id,
    quote,
    color: options?.color ?? "yellow",
    style: options?.style ?? "background",
    has_highlight: options?.hasHighlight ?? true,
    note: options?.note,
    anchors: [{ block: 0, text: paragraph, start, end }],
    created_at: createdAt,
  };
}

export function createLocalPreviewSnapshot(): LibrarySnapshot {
  const now = Math.floor(Date.UTC(2026, 3, 18, 10, 0, 0) / 1000);
  const day = 86_400;

  return {
    version: "local-preview-1",
    folders: [
      { id: "folder-design", name: "设计随笔", color: "#3b76d8", sort_order: 1 },
      { id: "folder-eng", name: "架构与工程", color: "#479361", sort_order: 2 },
      { id: "folder-video", name: "精选视频", color: "#d95c5c", sort_order: 3 },
      { id: "folder-notes", name: "日常灵感", color: "#8464d6", sort_order: 4 },
    ],
    tags: [
      { id: "tag-ui", name: "界面设计", color: "#3b76d8", sort_order: 1 },
      { id: "tag-local-first", name: "Local-First", color: "#2f8f8b", sort_order: 2 },
      { id: "tag-typography", name: "排版", color: "#8464d6", sort_order: 3 },
      { id: "tag-ai", name: "AI 工作流", color: "#d98236", sort_order: 4 },
      { id: "tag-video", name: "演讲", color: "#d95c5c", sort_order: 5 },
      { id: "tag-reading", name: "深度阅读", color: "#479361", sort_order: 6 },
    ],
    entry_folders: [
      { entry_id: "preview-11", folder_id: "folder-notes" },
      { entry_id: "preview-10", folder_id: "folder-design" },
      { entry_id: "preview-1", folder_id: "folder-design" },
      { entry_id: "preview-2", folder_id: "folder-video" },
      { entry_id: "preview-3", folder_id: "folder-eng" },
      { entry_id: "preview-4", folder_id: "folder-notes" },
      { entry_id: "preview-5", folder_id: "folder-design" },
      { entry_id: "preview-6", folder_id: "folder-video" },
      { entry_id: "preview-7", folder_id: "folder-eng" },
      { entry_id: "preview-9", folder_id: "folder-notes" },
    ],
    entry_tags: [
      { entry_id: "preview-11", tag_id: "tag-ui" },
      { entry_id: "preview-11", tag_id: "tag-reading" },
      { entry_id: "preview-10", tag_id: "tag-typography" },
      { entry_id: "preview-10", tag_id: "tag-reading" },
      { entry_id: "preview-1", tag_id: "tag-ui" },
      { entry_id: "preview-1", tag_id: "tag-typography" },
      { entry_id: "preview-2", tag_id: "tag-video" },
      { entry_id: "preview-2", tag_id: "tag-local-first" },
      { entry_id: "preview-3", tag_id: "tag-local-first" },
      { entry_id: "preview-3", tag_id: "tag-reading" },
      { entry_id: "preview-4", tag_id: "tag-ai" },
      { entry_id: "preview-5", tag_id: "tag-ui" },
      { entry_id: "preview-5", tag_id: "tag-typography" },
      { entry_id: "preview-5", tag_id: "tag-reading" },
      { entry_id: "preview-6", tag_id: "tag-video" },
      { entry_id: "preview-6", tag_id: "tag-ai" },
      { entry_id: "preview-7", tag_id: "tag-local-first" },
      { entry_id: "preview-8", tag_id: "tag-reading" },
      { entry_id: "preview-8", tag_id: "tag-ai" },
    ],
    articles: [
      {
        entry: {
          id: "preview-11",
          canonical_url: "https://www.xiaohongshu.com/explore/coast-mountain-live-gallery",
          title: "海风、山雾与公路黄昏：真实静照与 Live Photo 混合图集",
          author: "慢门旅人",
          summary:
            "一路沿着海岸线开往雪山脚下，用静态照片留住构图，把风声与云影交给穿插其中的 Live Photo。",
          cover_url:
            "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
          kind: "article",
          saved_at: now - 15 * 60,
          updated_at: now - 15 * 60,
          is_read: false,
          is_starred: true,
          is_archived: false,
        },
        content: { body_key: "preview-body-11", result_json: "{}" },
        position: { position_json: "{}", progress: 0 },
        marks: [
          makeMark(
            "m17",
            "把 Live Photo 穿插在静态照片之间，整篇游记就像有了呼吸的节奏。",
            now - 10 * 60,
            {
              color: "blue",
              style: "background",
              note: "滑到实况图位置时会自动轻播一次，点击图片即可全屏切换浏览。",
            },
          ),
        ],
        markdown: [
          "# 海风、山雾与公路黄昏",
          "",
          "把 Live Photo 穿插在静态照片之间，整篇游记就像有了呼吸的节奏。先从午后的海岸线开始，浪花退去后沙滩像一面浅色的镜子。",
          "",
          "![午后海岸与轻柔浪花](https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80)",
          "",
          "离开海边往内陆山谷开，清晨的湖面还留着一层薄雾。这一张拍成了实况，用来留住水面微微起伏的瞬间。",
          "",
          "![山谷湖面晨雾实况](https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80)",
          "",
          "再往前一段，云层散开，峡湾和远山在静水里倒映出清晰的层次，适合用安静的静态照片慢慢端详细节。",
          "",
          "![峡湾湖畔与远山倒影](https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80)",
          "",
          "傍晚驶上笔直的落日公路，光线斜切过路面。这里又穿插了一张实况，顺手记下暮色落下来前的三秒。",
          "",
          "![落日公路黄昏实况](https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80)",
          "",
          "入夜之后停在山脚，星空与雪山轮廓清晰得像一幅版画，下面也附上这一程整理好的三张混合附图。",
          "",
          "![星空下的雪山轮廓](https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80)",
        ].join("\n"),
        metadata: {
          platformId: "xiaohongshu",
          kind: "note",
          siteName: "小红书",
          siteIcon: makeSiteLogo("#ff2442", "#ffffff", "红"),
          media: [
            {
              kind: "livePhoto",
              variants: [
                {
                  url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
                  protocol: "http",
                  mimeType: "image/jpeg",
                  width: 1200,
                  height: 800,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
              companionVideo: {
                kind: "video",
                variants: [
                  {
                    url: PREVIEW_SAMPLE_MP4,
                    protocol: "http",
                    mimeType: "video/mp4",
                    width: 1200,
                    height: 800,
                    durationMs: 2400,
                    hasVideo: true,
                    hasAudio: false,
                  },
                ],
              },
            },
            {
              kind: "livePhoto",
              variants: [
                {
                  url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80",
                  protocol: "http",
                  mimeType: "image/jpeg",
                  width: 1200,
                  height: 800,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
              companionVideo: {
                kind: "video",
                variants: [
                  {
                    url: PREVIEW_SAMPLE_MP4,
                    protocol: "http",
                    mimeType: "video/mp4",
                    width: 1200,
                    height: 800,
                    durationMs: 2400,
                    hasVideo: true,
                    hasAudio: false,
                  },
                ],
              },
            },
            {
              kind: "image",
              variants: [
                {
                  url: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
                  protocol: "http",
                  mimeType: "image/jpeg",
                  width: 1200,
                  height: 800,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
            },
            {
              kind: "livePhoto",
              variants: [
                {
                  url: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1200&q=80",
                  protocol: "http",
                  mimeType: "image/jpeg",
                  width: 1200,
                  height: 800,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
              companionVideo: {
                kind: "video",
                variants: [
                  {
                    url: PREVIEW_SAMPLE_MP4,
                    protocol: "http",
                    mimeType: "video/mp4",
                    width: 1200,
                    height: 800,
                    durationMs: 2400,
                    hasVideo: true,
                    hasAudio: false,
                  },
                ],
              },
            },
            {
              kind: "image",
              variants: [
                {
                  url: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1200&q=80",
                  protocol: "http",
                  mimeType: "image/jpeg",
                  width: 1200,
                  height: 800,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
            },
          ],
        },
      },
      {
        entry: {
          id: "preview-10",
          canonical_url: "https://sspai.com/post/kyoto-autumn-light-walk",
          title: "京都秋日散步：从古街暮色到都市天际线的光影摄影笔记",
          author: "北山旅摄",
          summary:
            "用四张不同时间段拍下的真实街景与山湖照片，记录清晨、午后、傍晚与入夜的光线色温变化。",
          cover_url:
            "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80",
          kind: "article",
          saved_at: now - 40 * 60,
          updated_at: now - 40 * 60,
          is_read: false,
          is_starred: false,
          is_archived: false,
        },
        content: { body_key: "preview-body-10", result_json: "{}" },
        position: { position_json: "{}", progress: 0 },
        marks: [
          makeMark(
            "m18",
            "清晨与蓝调时刻之间的色温反差，是最容易被忽略的城市表情。",
            now - 30 * 60,
            {
              color: "yellow",
              style: "background",
            },
          ),
        ],
        markdown: [
          "# 京都秋日散步：从古街暮色到都市天际线",
          "",
          "清晨与蓝调时刻之间的色温反差，是最容易被忽略的城市表情。傍晚沿着石板坡道往里走，木构屋檐与远处的塔影在暖黄街灯里层层叠开。",
          "",
          "![京都古街与五重塔暮色](https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80)",
          "",
          "隔天一大早搭车去看山与湖。空气还很通透，远处的雪顶在薄云里露出干净的轮廓，湖面几乎没有风纹。",
          "",
          "![富士山与清晨静湖](https://images.unsplash.com/photo-1528164344705-47542687000d?auto=format&fit=crop&w=1200&q=80)",
          "",
          "午后的阳光斜斜穿过朱红回廊，重复的几何线条自然把视线引向画面深处，不需要过多后期修饰就有很强的纵深感。",
          "",
          "![朱红鸟居与林间步道](https://images.unsplash.com/photo-1492571350019-22de08371fd3?auto=format&fit=crop&w=1200&q=80)",
          "",
          "回到东京时刚好赶上入夜。站上观景层俯瞰整片城市灯海，冷暖交错的街区光点为这一趟步行收了个安静的尾声。",
          "",
          "![东京入夜后的都市天际线](https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&q=80)",
        ].join("\n"),
        metadata: {
          siteName: "少数派",
          siteIcon: makeSiteLogo("#d71a1b", "#ffffff", "派"),
          publishedAt: "2026-04-18",
        },
      },
      {
        entry: {
          id: "preview-1",
          canonical_url: "https://sspai.com/post/quiet-card-density",
          title: "为安静阅读设计信息密度：卡片流如何克制地呈现元数据",
          author: "林知白",
          summary:
            "当卡片信息层次清楚时，封面、标题、标签与来源各司其职，用户在一瞥之间就能判断要不要点开深读。",
          cover_url: makeMediaCover({
            width: 800,
            height: 520,
            bgA: "#273b59",
            bgB: "#182233",
            accentA: "#6fa3ff",
            accentB: "#c8a96e",
            label: "DESIGN ESSAY",
            caption: "Quiet Card Rhythm",
          }),
          kind: "article",
          saved_at: now - 3 * 3600,
          updated_at: now - 3 * 3600,
          is_read: false,
          is_starred: true,
          is_archived: false,
        },
        content: { body_key: "preview-body-1", result_json: "{}" },
        position: { position_json: "{}", progress: 0.34 },
        marks: [
          makeMark("m1", "封面负责建立第一视觉记忆，标题负责给出语义锚点。", now - 2 * 3600),
          makeMark("m2", "元信息应当退居底部，不与标题争夺注意力。", now - 2 * 3600),
          makeMark("m3", "克制不是删掉信息，而是让每项信息待在最自然的位置。", now - 1800),
        ],
        markdown:
          "# 为安静阅读设计信息密度\n\n封面负责建立第一视觉记忆，标题负责给出语义锚点。好的稍后读卡片列表应该像书桌上的索引卡一样干净。\n\n元信息应当退居底部，不与标题争夺注意力。把来源站点、文件夹、划线数与收藏时间放进一条规整的底栏，视觉重心就能牢牢留在内容本身。",
        metadata: {
          siteName: "少数派",
          siteIcon: makeSiteLogo("#d71a1b", "#ffffff", "派"),
          publishedAt: "2026-04-12",
        },
      },
      {
        entry: {
          id: "preview-2",
          canonical_url: "https://www.youtube.com/watch?v=localfirst2026",
          title: "Local-First Software in Practice: CRDT Sync Without Surprises",
          author: "Martin Kleppmann",
          summary:
            "A walkthrough of conflict-free state replication, offline-first persistence, and responsive web readers.",
          cover_url: null,
          kind: "video",
          saved_at: now - 1 * day,
          updated_at: now - 1 * day,
          is_read: false,
          is_starred: false,
          is_archived: false,
        },
        content: { body_key: "preview-body-2", result_json: "{}" },
        marks: [
          makeMark("m4", "Local writes must complete immediately without waiting for network round-trips.", now - 20 * 3600),
          makeMark("m5", "Sync is a background property, not a blocking user interaction.", now - 18 * 3600),
        ],
        markdown:
          "# Local-First Software in Practice\n\nLocal writes must complete immediately without waiting for network round-trips.\n\nSync is a background property, not a blocking user interaction. Designing for offline durability makes every interaction calmer.",
        metadata: {
          platformId: "youtube",
          kind: "video",
          siteName: "YouTube",
          siteIcon: makeSiteLogo("#e62117", "#ffffff", "▶"),
          videoDuration: "28:14",
          cover: makeMediaCover({
            width: 800,
            height: 450,
            bgA: "#3d2224",
            bgB: "#1e1619",
            accentA: "#f06a5c",
            accentB: "#f2b866",
            label: "VIDEO · 28:14",
            caption: "Local-First CRDT Sync",
          }),
          videoPoster: makeMediaCover({
            width: 800,
            height: 450,
            bgA: "#3d2224",
            bgB: "#1e1619",
            accentA: "#f06a5c",
            accentB: "#f2b866",
            label: "VIDEO · 28:14",
            caption: "Local-First CRDT Sync",
          }),
        },
      },
      {
        entry: {
          id: "preview-3",
          canonical_url: "https://newsletter.substack.com/p/plain-text-longevity",
          title: "为什么纯文本与 Markdown 依然是个人知识库最可靠的归宿",
          author: "陈默",
          summary:
            "真正能陪伴十年以上的笔记和收藏，往往不是功能最花哨的私有格式，而是任何编辑器都能打开的纯文本与开放数据结构。当你不再担心迁移成本，阅读和积累才会真正沉下来。",
          cover_url: null,
          kind: "article",
          saved_at: now - 2 * day,
          updated_at: now - 2 * day,
          is_read: false,
          is_starred: true,
          is_archived: false,
        },
        content: { body_key: "preview-body-3", result_json: "{}" },
        marks: [
          makeMark(
            "m6",
            "开放格式带来的安全感，会直接提高你做长期整理的意愿。",
            now - 1 * day - 7200,
            {
              color: "yellow",
              style: "background",
              note: "回头把本地导出格式也统一成带 frontmatter 的 Markdown。",
            },
          ),
          makeMark(
            "m7",
            "工具应当服务于阅读流，而不是把内容锁死在孤岛里。",
            now - 1 * day - 3600,
            { color: "blue", style: "underline" },
          ),
          makeMark(
            "m8",
            "每一次划线都是在给未来的自己留下一盏路标",
            now - 1 * day - 1800,
            {
              color: "purple",
              style: "wavy",
              paragraph:
                "在持续多年的信息输入里，单靠收藏很快就会变成数字仓库。真正让知识留存下来的，是每一次划线都是在给未来的自己留下一盏路标，而批注则记录了当时为什么被打动。",
              note: "这也是无图卡片优先展示划线和一行批注的核心价值。",
            },
          ),
          makeMark(
            "m9",
            "纯文本的可组合性让检索、备份和 AI 辅助都变得轻而易举。",
            now - 1 * day,
            { color: "green", style: "background" },
          ),
        ],
        markdown:
          "# 为什么纯文本与 Markdown 依然是个人知识库最可靠的归宿\n\n开放格式带来的安全感，会直接提高你做长期整理的意愿。工具应当服务于阅读流，而不是把内容锁死在孤岛里。\n\n在持续多年的信息输入里，单靠收藏很快就会变成数字仓库。真正让知识留存下来的，是每一次划线都是在给未来的自己留下一盏路标，而批注则记录了当时为什么被打动。",
        metadata: {
          siteName: "Substack",
          siteIcon: makeSiteLogo("#ff6719", "#ffffff", "S"),
        },
      },
      {
        entry: {
          id: "preview-4",
          canonical_url: "https://x.com/designnotes/status/189999001",
          title: "关于 AI 阅读助手的边界：帮我厘清上下文，而不是替我读完一篇文章",
          author: "@designnotes",
          summary:
            "这条帖子只有作者头像而没有媒体配图。卡片应当自动屏蔽头像图标，切换为专门的无图卡片布局，让文字观点成为主角，而不是在顶部放大一张模糊的用户头像。",
          // Intentionally uses a Twitter profile avatar URL to verify avatar filtering.
          cover_url: "https://pbs.twimg.com/profile_images/182001/author_400x400.jpg",
          kind: "social",
          saved_at: now - 3 * day,
          updated_at: now - 3 * day,
          is_read: true,
          is_starred: false,
          is_archived: false,
        },
        content: { body_key: "preview-body-4", result_json: "{}" },
        marks: [
          makeMark(
            "m10",
            "帮我厘清上下文，而不是替我读完一篇文章",
            now - 2 * day,
            {
              color: "blue",
              style: "underline",
              paragraph:
                "好的 AI 阅读助手应该站在旁边，帮我厘清上下文，而不是替我读完一篇文章。保留思考阻力，才会有真正的理解。",
              note: "产品设计上 AI 侧栏始终作为辅助，不替代原文阅读。",
            },
          ),
        ],
        markdown:
          "好的 AI 阅读助手应该站在旁边，帮我厘清上下文，而不是替我读完一篇文章。保留思考阻力，才会有真正的理解。",
        metadata: {
          siteName: "X",
          siteIcon: makeSiteLogo("#181817", "#ffffff", "𝕏"),
          authorAvatar: "https://pbs.twimg.com/profile_images/182001/author_400x400.jpg",
        },
      },
      {
        entry: {
          id: "preview-5",
          canonical_url: "https://www.xiaohongshu.com/explore/editorial-grid-notes",
          title: "日本杂志版面里的留白比例与网格呼吸感拆解",
          author: "松风设计志",
          summary: "拆解 12 本经典纸质刊物的图片裁切与字体层级。",
          cover_url: makeMediaCover({
            width: 640,
            height: 760,
            bgA: "#405246",
            bgB: "#253029",
            accentA: "#a8ccb0",
            accentB: "#e8cfa2",
            label: "EDITORIAL NOTES",
            caption: "Grid & Margin",
          }),
          kind: "article",
          saved_at: now - 5 * day,
          updated_at: now - 5 * day,
          is_read: true,
          is_starred: false,
          is_archived: false,
        },
        content: { body_key: "preview-body-5", result_json: "{}" },
        position: { position_json: "{}", progress: 1 },
        marks: [
          makeMark("m11", "留白不是剩余空间，而是有意识设计的节奏停顿。", now - 4 * day),
        ],
        markdown:
          `# 日本杂志版面里的留白比例与网格呼吸感拆解\n\n留白不是剩余空间，而是有意识设计的节奏停顿。\n\n![杂志网格实况示例](${makeMediaCover({
            width: 640,
            height: 760,
            bgA: "#405246",
            bgB: "#253029",
            accentA: "#a8ccb0",
            accentB: "#e8cfa2",
            label: "LIVE PHOTO · 01",
            caption: "Grid & Margin",
          })})\n\n当图文笔记里包含实况图时，静止画面负责排版秩序，点击或长按角标即可唤醒动态细节。`,
        metadata: {
          platformId: "xiaohongshu",
          kind: "note",
          siteName: "小红书",
          siteIcon: makeSiteLogo("#ff2442", "#ffffff", "红"),
          media: [
            {
              kind: "livePhoto",
              variants: [
                {
                  url: makeMediaCover({
                    width: 640,
                    height: 760,
                    bgA: "#405246",
                    bgB: "#253029",
                    accentA: "#a8ccb0",
                    accentB: "#e8cfa2",
                    label: "LIVE PHOTO · 01",
                    caption: "Grid & Margin",
                  }),
                  protocol: "http",
                  mimeType: "image/svg+xml",
                  width: 640,
                  height: 760,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
              companionVideo: {
                kind: "video",
                variants: [
                  {
                    url: PREVIEW_SAMPLE_MP4,
                    protocol: "http",
                    mimeType: "video/mp4",
                    width: 160,
                    height: 100,
                    durationMs: 2400,
                    hasVideo: true,
                    hasAudio: false,
                  },
                ],
              },
            },
            {
              kind: "livePhoto",
              variants: [
                {
                  url: makeMediaCover({
                    width: 640,
                    height: 480,
                    bgA: "#3c4b5e",
                    bgB: "#202833",
                    accentA: "#8ec5fc",
                    accentB: "#f6d365",
                    label: "LIVE PHOTO · 02",
                    caption: "Paper & Light",
                  }),
                  protocol: "http",
                  mimeType: "image/svg+xml",
                  width: 640,
                  height: 480,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
              companionVideo: {
                kind: "video",
                variants: [
                  {
                    url: PREVIEW_SAMPLE_MP4,
                    protocol: "http",
                    mimeType: "video/mp4",
                    width: 160,
                    height: 100,
                    durationMs: 2400,
                    hasVideo: true,
                    hasAudio: false,
                  },
                ],
              },
            },
            {
              kind: "livePhoto",
              variants: [
                {
                  url: makeMediaCover({
                    width: 640,
                    height: 480,
                    bgA: "#5a3d49",
                    bgB: "#2d1d24",
                    accentA: "#f5a7b8",
                    accentB: "#f6d365",
                    label: "LIVE PHOTO · 03",
                    caption: "Spine & Fold",
                  }),
                  protocol: "http",
                  mimeType: "image/svg+xml",
                  width: 640,
                  height: 480,
                  hasVideo: false,
                  hasAudio: false,
                },
              ],
              companionVideo: {
                kind: "video",
                variants: [
                  {
                    url: PREVIEW_SAMPLE_MP4,
                    protocol: "http",
                    mimeType: "video/mp4",
                    width: 160,
                    height: 100,
                    durationMs: 2400,
                    hasVideo: true,
                    hasAudio: false,
                  },
                ],
              },
            },
          ],
        },
      },
      {
        entry: {
          id: "preview-6",
          canonical_url: "https://www.bilibili.com/video/BV1LateronDemo",
          title: "从零构建跨平台阅读器：排版引擎、划线锚点与离线同步架构全解析",
          author: "工程漫谈",
          summary: "完整拆解阅读器正文渲染和划词锚点如何在多端稳定复原。",
          cover_url: makeMediaCover({
            width: 800,
            height: 480,
            bgA: "#2a4457",
            bgB: "#182633",
            accentA: "#58b6e8",
            accentB: "#f285a2",
            label: "BILIBILI · 42:08",
            caption: "Reader Architecture",
          }),
          kind: "video",
          saved_at: now - 7 * day,
          updated_at: now - 7 * day,
          is_read: true,
          is_starred: true,
          is_archived: false,
        },
        content: { body_key: "preview-body-6", result_json: "{}" },
        marks: [
          makeMark("m12", "块索引加文本偏移量的双锚点能优雅抵抗微小排版变化。", now - 6 * day),
          makeMark("m13", "视频封面图配合角标能一眼与图文文章区分开来。", now - 6 * day),
        ],
        markdown:
          "# 从零构建跨平台阅读器\n\n块索引加文本偏移量的双锚点能优雅抵抗微小排版变化。",
        metadata: {
          platformId: "bilibili",
          kind: "video",
          siteName: "哔哩哔哩",
          siteIcon: makeSiteLogo("#00a1d6", "#ffffff", "B"),
          videoDuration: "42:08",
          media: [
            {
              kind: "video",
              thumbnail: makeMediaCover({
                width: 800,
                height: 480,
                bgA: "#2a4457",
                bgB: "#182633",
                accentA: "#58b6e8",
                accentB: "#f285a2",
                label: "BILIBILI · 42:08",
                caption: "Reader Architecture",
              }),
              variants: [
                {
                  url: PREVIEW_SAMPLE_MP4,
                  protocol: "http",
                  mimeType: "video/mp4",
                  codecs: "avc1.42E01E",
                  width: 800,
                  height: 480,
                  durationMs: 2_528_000,
                  hasVideo: true,
                  hasAudio: true,
                },
              ],
            },
          ],
        },
      },
      {
        entry: {
          id: "preview-7",
          canonical_url: "https://github.com/lateron/local-sync-spec",
          title: "RFC: 面向内容收藏工具的增量快照与内容寻址正文存储设计",
          author: "lateron-team",
          summary:
            "通过内容哈希寻址正文 Markdown，使多次增量刷新之间只需拉取真正发生变更的文章正文，显著降低移动端与网页端流量消耗。",
          // Intentionally uses GitHub avatar URL to verify avatar exclusion.
          cover_url: "https://avatars.githubusercontent.com/u/9919?v=4",
          kind: "article",
          saved_at: now - 9 * day,
          updated_at: now - 9 * day,
          is_read: false,
          is_starred: false,
          is_archived: false,
        },
        content: { body_key: "preview-body-7", result_json: "{}" },
        marks: [],
        markdown:
          "# RFC: 增量快照与内容寻址正文存储\n\n通过内容哈希寻址正文 Markdown，让客户端无需重复拉取未变更的正文内容。",
        metadata: {
          siteName: "GitHub",
          siteIcon: makeSiteLogo("#24292f", "#ffffff", "G"),
        },
      },
      {
        entry: {
          id: "preview-8",
          canonical_url: "https://mp.weixin.qq.com/s/reading-rituals-2026",
          title: "把碎片信息流改造成每周一次的深读仪式",
          author: "书页之外",
          summary: "建立收件箱、整理和回顾的三步习惯，让收藏不再吃灰。",
          cover_url: makeMediaCover({
            width: 800,
            height: 500,
            bgA: "#4a3b5c",
            bgB: "#261e30",
            accentA: "#b896f2",
            accentB: "#78c4b4",
            label: "WEEKLY READING",
            caption: "Deep Reading Ritual",
          }),
          kind: "article",
          saved_at: now - 12 * day,
          updated_at: now - 12 * day,
          is_read: false,
          is_starred: false,
          is_archived: false,
        },
        content: { body_key: "preview-body-8", result_json: "{}" },
        marks: [
          makeMark("m14", "收藏动作和阅读动作分开，反而能让人在当下更专注。", now - 10 * day),
          makeMark("m15", "每周清空一次未读收件箱是最轻松的负重管理。", now - 10 * day),
        ],
        markdown:
          "# 把碎片信息流改造成每周一次的深读仪式\n\n收藏动作和阅读动作分开，反而能让人在当下更专注。",
        metadata: {
          siteName: "微信公众号",
          siteIcon: makeSiteLogo("#07c160", "#ffffff", "微"),
        },
      },
      {
        entry: {
          id: "preview-9",
          canonical_url: "https://zhuanlan.zhihu.com/p/reading-notes-method",
          title: "无配图长文的卡片阅读体验：如何一眼分辨高价值文字笔记",
          author: "知乎专栏",
          summary:
            "没有封面图并不意味着低信息量。通过恰当的顶部色调锚点、舒展的标题字重与三行精选摘录，纯文字文章也能在瀑布流中脱颖而出，与图文卡片形成自然的高低错落。",
          cover_url: null,
          kind: "article",
          saved_at: now - 16 * day,
          updated_at: now - 16 * day,
          is_read: true,
          is_starred: false,
          is_archived: false,
        },
        content: { body_key: "preview-body-9", result_json: "{}" },
        marks: [
          makeMark(
            "m16",
            "纯文字卡片的核心竞争力在于标题和摘录的清晰度",
            now - 15 * day,
            {
              color: "green",
              style: "background",
              paragraph:
                "没有封面图并不意味着信息量低。纯文字卡片的核心竞争力在于标题和摘录的清晰度，让读者扫一眼就能唤醒记忆。",
            },
          ),
        ],
        markdown:
          "# 无配图长文的卡片阅读体验\n\n没有封面图并不意味着信息量低。纯文字卡片的核心竞争力在于标题和摘录的清晰度，让读者扫一眼就能唤醒记忆。",
        metadata: {
          siteName: "知乎",
          siteIcon: makeSiteLogo("#0066ff", "#ffffff", "知"),
        },
      },
    ],
  };
}

export function applyLocalPreviewFlag(
  snapshot: LibrarySnapshot,
  entryId: string,
  field: "is_read" | "is_starred" | "is_archived",
  nextValue: boolean,
): LibrarySnapshot {
  return {
    ...snapshot,
    articles: snapshot.articles.map((article) =>
      article.entry.id === entryId
        ? {
            ...article,
            entry: {
              ...article.entry,
              [field]: nextValue,
              updated_at: Math.floor(Date.now() / 1000),
            },
          }
        : article,
    ),
  };
}

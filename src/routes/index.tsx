import { useConfig } from "../features/status/probes";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  Check,
  Crown,
  Download,
  FolderKanban,
  Link2,
  Menu,
  RefreshCw,
  X,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/")({ component: HomePage });

const CAPABILITIES = [
  {
    icon: Link2,
    title: "社交媒体与网页解析",
    description: "粘贴链接或分享文本，提取正文、图片与视频。",
  },
  {
    icon: BookOpen,
    title: "专注阅读与批注",
    description: "浅深双色排版，支持划线、笔记、目录与 AI 助手。",
  },
  {
    icon: FolderKanban,
    title: "瀑布流整理检索",
    description: "封面卡片浏览，配合文件夹、标签与全文检索。",
  },
  {
    icon: RefreshCw,
    title: "本地优先跨端同步",
    description: "内容存在本机、离线可用，多端实时同步进度。",
  },
];

const MEMBERSHIP_HIGHLIGHTS = [
  "Free 永久免费，每月赠送 30 点 AI 额度",
  "Pro 年付 ¥68/年（早鸟 ¥48/年），每月 800 点",
  "支持按需加购 AI 点数包，有效期 12 个月",
];

const PLATFORMS = ["macOS", "Windows", "Linux", "iOS", "Android"];

function HomePage() {
  const showStatus = useConfig().data?.page !== false;
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="home-page">
      <header className="nav-bar">
        <div className="nav-inner">
          <Link to="/" className="brand-mark" aria-label="Folinel 首页">
            <img src="/images/folinel-mark.svg" alt="" width={22} height={22} />
            <span>folinel</span>
          </Link>

          <nav
            className={`nav-links ${menuOpen ? "is-open" : ""}`}
            aria-label="主导航"
          >
            <a href="#features" onClick={() => setMenuOpen(false)}>
              功能
            </a>
            <Link to="/pricing" onClick={() => setMenuOpen(false)}>
              定价
            </Link>
            {showStatus && (
              <Link to="/status" onClick={() => setMenuOpen(false)}>
                服务状态
              </Link>
            )}

            <div className="nav-auth">
              <Link
                to="/login"
                className="nav-login-btn"
                onClick={() => setMenuOpen(false)}
              >
                登录
              </Link>
              <Link
                to="/register"
                className="nav-signup-btn"
                onClick={() => setMenuOpen(false)}
              >
                注册
              </Link>
            </div>
          </nav>

          <button
            type="button"
            className="nav-toggle"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "关闭导航" : "打开导航"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </header>

      <main className="home-main">
        <section className="hero-section">
          <div className="container">
            <img
              src="/images/folinel-app-icon.png"
              alt="Folinel"
              className="hero-icon"
              width={64}
              height={64}
            />

            <h1 className="hero-title">
              把散落各处的内容
              <br />
              <span>收进安静的阅读库</span>
            </h1>

            <p className="hero-subtitle">
              社交媒体解析与网页收藏，专注阅读与跨端同步。
            </p>

            <div className="hero-release">
              <a href="#platforms" className="cta-primary">
                <Download size={15} aria-hidden="true" />
                <span>客户端即将发布</span>
              </a>
              <p className="hero-platforms">
                macOS · Windows · Linux · iOS · Android
              </p>
            </div>
          </div>
        </section>

        <section
          className="capabilities-section"
          id="features"
          aria-label="核心功能"
        >
          <div className="container">
            <div className="capability-grid">
              {CAPABILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="capability-cell">
                    <span className="capability-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <h2>{item.title}</h2>
                    <p>{item.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          className="membership-section"
          id="membership"
          aria-label="会员方案"
        >
          <div className="container">
            <div className="membership-card">
              <div className="membership-head">
                <div className="membership-badge">
                  <Crown size={14} aria-hidden="true" />
                  <span>会员方案</span>
                </div>
                <h2>免费起步，按需升级 Pro</h2>
                <p>
                  基础本地收藏、离线阅读与元数据同步永久免费；升级 Pro
                  解锁全文云端备份、跨端全文检索与回访整理，也可按需加购 AI
                  点数包。
                </p>
              </div>

              <div className="membership-side">
                <ul>
                  {MEMBERSHIP_HIGHLIGHTS.map((item) => (
                    <li key={item}>
                      <Check size={15} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="membership-actions">
                  <Link to="/pricing" className="cta-secondary cta-sm">
                    <span>查看完整定价</span>
                  </Link>
                  <Link to="/refund" className="membership-link">
                    查看退款政策
                  </Link>
                </div>
              </div>
            </div>

            <div className="platform-bar" id="platforms">
              <div className="platform-list" aria-label="计划支持平台">
                {PLATFORMS.map((platform) => (
                  <span key={platform} className="platform-chip">
                    {platform}
                  </span>
                ))}
              </div>
              <div className="dev-status">
                <span className="dev-dot" aria-hidden="true" />
                <span>客户端开发中 · 网页端规划中</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer-bar">
        <div className="container footer-inner">
          <div className="footer-left">
            <Link to="/" className="brand-mark brand-mark-sm">
              <img
                src="/images/folinel-mark.svg"
                alt=""
                width={18}
                height={18}
              />
              <span>folinel</span>
            </Link>
            <span className="footer-copy">© 2026 Folinel</span>
          </div>

          <nav className="footer-links" aria-label="页脚链接">
            <Link to="/terms">服务条款</Link>
            <Link to="/privacy">隐私政策</Link>
            <Link to="/refund">退款政策</Link>
            {showStatus && <Link to="/status">服务状态</Link>}
            <button type="button" className="footer-contact-btn">
              联系我们
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}

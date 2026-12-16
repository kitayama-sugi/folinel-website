import { useConfig } from "../features/status/probes";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  CirclePlay,
  Layers3,
  Menu,
  Quote,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
export const Route = createFileRoute("/")({ component: HomePage });
function HomePage() {
  const showStatus = useConfig().data?.page !== false;
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <main className="site-shell">
      <header className="site-header">
        <a className="brand-lockup" href="/">
          <img src="/images/folinel-mark.png" alt="" />
          <span>folinel</span>
        </a>
        <nav className={menuOpen ? "nav-open" : ""}>
          <a href="#why" onClick={() => setMenuOpen(false)}>
            为什么 Folinel
          </a>
          <a href="#how" onClick={() => setMenuOpen(false)}>
            如何使用
          </a>
          {showStatus && <a href="/status">服务状态</a>}
          <a
            href="#download"
            className="nav-download"
            onClick={() => setMenuOpen(false)}
          >
            支持平台 <ArrowUpRight size={15} />
          </a>
        </nav>
        <button
          className="mobile-menu"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "关闭导航" : "打开导航"}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <Menu />
        </button>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" /> YOUR QUIET CORNER OF THE INTERNET
          </div>
          <h1>
            好文章，
            <br />
            <em>值得慢慢读。</em>
          </h1>
          <p>
            把散落各处的文章带回自己的阅读空间。
            <br />
            收藏、整理、标记想法，然后安心读完。
          </p>
          <div className="hero-actions">
            <a href="#download" className="button button-dark">
              支持平台 <ArrowRight size={17} />
            </a>
            <a href="#why" className="text-link">
              认识 Folinel <ChevronRight size={15} />
            </a>
          </div>
          <div className="hero-proof">
            <div className="proof-avatars">
              <span>读</span>
              <span>阅</span>
              <span>想</span>
              <span>·</span>
            </div>
            <span>为认真阅读的人而做</span>
            <span className="proof-line" />
            <span>跨设备，始终相伴</span>
          </div>
        </div>
        <div className="hero-art" aria-label="Folinel 阅读空间预览">
          <div className="art-sun" />
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-label label-top">
            A PLACE TO RETURN TO <span>✳</span>
          </div>
          <div className="reader-card">
            <div className="reader-top">
              <span>FOLINEL READER</span>
              <span>•••</span>
            </div>
            <div className="reader-image">
              <span className="sun-shape" />
              <span className="horizon-shape" />
              <span className="image-caption">
                FIELD NOTES&nbsp; · &nbsp;NO. 08
              </span>
            </div>
            <div className="reader-meta">
              FOLINEL NOTES&nbsp;&nbsp; · &nbsp;&nbsp;7 MIN READ
            </div>
            <h3>
              An evening
              <br />
              without a plan
            </h3>
            <div className="reader-quote">
              <Quote size={16} />
              <span>
                At dusk the room fills
                <br />
                with the sound of pages.
              </span>
            </div>
            <div className="reader-footer">
              <span>01 — 06</span>
              <span>← &nbsp;→</span>
            </div>
          </div>
          <div className="floating-note">
            <span className="note-icon">
              <Bookmark size={15} />
            </span>
            <span>
              留住这一句
              <br />
              <small>在读完之后回来看</small>
            </span>
            <Check size={15} />
          </div>
          <span className="art-side-note">
            COLLECT &nbsp;·&nbsp; KEEP &nbsp;·&nbsp; RETURN
          </span>
          <div className="art-label label-bottom">
            MADE FOR THE WAY YOU READ
          </div>
        </div>
      </section>
      <section className="ticker">
        <span>READ WITH INTENTION</span>
        <i>✳</i>
        <span>KEEP WHAT MATTERS</span>
        <i>✳</i>
        <span>MAKE SPACE TO THINK</span>
        <i>✳</i>
        <span>READ WITH INTENTION</span>
        <i>✳</i>
      </section>
      <section className="intro-section" id="why">
        <div className="section-index">
          01 <span>—</span> A LITTLE MORE ROOM
        </div>
        <div className="intro-content">
          <h2>
            互联网很大。
            <br />
            <em>你的阅读空间，可以很安静。</em>
          </h2>
          <p>
            值得收藏的文章，往往在某个忙碌时刻被匆匆划过。Folinel
            把它们安顿好，让你回到自己的节奏。
          </p>
          <div className="feature-grid">
            <article>
              <span className="feature-number">01 / COLLECT</span>
              <div className="feature-icon icon-lilac">
                <Bookmark />
              </div>
              <h3>随手收藏，稍后认真读</h3>
              <p>把文章带离信息流，放进属于自己的阅读列表。</p>
            </article>
            <article>
              <span className="feature-number">02 / ORGANIZE</span>
              <div className="feature-icon icon-sand">
                <Layers3 />
              </div>
              <h3>用自己的方式整理</h3>
              <p>文件夹、标签与星标，让每段阅读都有归处。</p>
            </article>
            <article>
              <span className="feature-number">03 / REMEMBER</span>
              <div className="feature-icon icon-sage">
                <Sparkles />
              </div>
              <h3>留下读过的痕迹</h3>
              <p>划线与想法和文章一起保存，灵感不再转瞬即逝。</p>
            </article>
          </div>
        </div>
      </section>
      <section className="reading-section" id="how">
        <div className="reading-visual">
          <div className="book-shadow" />
          <div className="reading-page">
            <span className="reading-kicker">
              THE LONG READS CLUB&nbsp; / &nbsp;ESSAY 014
            </span>
            <div className="reading-art">
              <span className="reading-circle" />
              <span className="reading-figure" />
              <span className="reading-wave" />
            </div>
            <h3>
              The gentle art
              <br />
              of noticing
            </h3>
            <p>
              There is a particular kind of attention that changes the way a day
              feels. It begins with looking, but it does not end there.
            </p>
            <div className="highlight">
              To notice is to make a small home for the world inside yourself.
            </div>
            <div className="page-bottom">
              <span>4 MIN LEFT</span>
              <span>FOLINEL&nbsp; · &nbsp;READING ROOM</span>
            </div>
          </div>
          <div className="margin-note">
            <span>YOUR NOTE</span>
            <p>
              慢一点，才能看见
              <br />
              那些一直都在的东西。
            </p>
            <span>JUST NOW&nbsp; · &nbsp;↗</span>
          </div>
        </div>
        <div className="reading-copy">
          <div className="section-index">
            02 <span>—</span> THE READING ROOM
          </div>
          <h2>
            给好文章，
            <br />
            <em>一段完整的时间。</em>
          </h2>
          <p>
            清爽的阅读界面，不被打断的注意力。读到喜欢的句子，轻轻划过；想到什么，就顺手记下。
          </p>
          <ul>
            <li>
              <Check />
              去掉干扰，保留内容本身
            </li>
            <li>
              <Check />
              标记句子，写下自己的想法
            </li>
            <li>
              <Check />
              阅读进度自动随你同步
            </li>
          </ul>
          <a className="underlined-link" href="#download">
            查看支持平台 <ArrowRight size={16} />
          </a>
        </div>
      </section>
      <section className="collection-section">
        <div>
          <div className="section-index">
            03 <span>—</span> YOUR OWN LITTLE LIBRARY
          </div>
          <h2>
            收进来的东西，
            <br />
            <em>慢慢成为你的。</em>
          </h2>
          <p>每一次收藏、每一条笔记，都在悄悄组成一个更了解自己的地方。</p>
          <a className="underlined-link" href="#download">
            查看支持平台 <ArrowRight size={16} />
          </a>
        </div>
        <div className="library-stack">
          <div className="stack-top">
            <span>YOUR LIBRARY</span>
            <span>WEDNESDAY, SOMEWHERE</span>
          </div>
          <div className="library-row">
            <span className="row-mark mark-blue">字</span>
            <div>
              <small>ESSAY&nbsp; · &nbsp;9 MIN</small>
              <b>Why we keep returning to old stories</b>
            </div>
            <span>◦</span>
          </div>
          <div className="library-row">
            <span className="row-mark mark-rose">光</span>
            <div>
              <small>ART&nbsp; · &nbsp;6 MIN</small>
              <b>The color of a quiet afternoon</b>
            </div>
            <span>✳</span>
          </div>
          <div className="library-row">
            <span className="row-mark mark-green">慢</span>
            <div>
              <small>FOLINEL NOTES&nbsp; · &nbsp;12 MIN</small>
              <b>On finding the shape of a day</b>
            </div>
            <span>◦</span>
          </div>
          <div className="library-row">
            <span className="row-mark mark-yellow">想</span>
            <div>
              <small>JOURNAL&nbsp; · &nbsp;4 MIN</small>
              <b>Collecting as a way of thinking</b>
            </div>
            <span>◦</span>
          </div>
          <div className="library-bottom">
            <span>ALL STORIES&nbsp; · &nbsp;128</span>
            <span>01 / 08</span>
          </div>
        </div>
      </section>
      <section className="quote-section">
        <div className="quote-mark">“</div>
        <blockquote>
          阅读，是给自己的生活
          <br />
          <em>留一块不被催促的地方。</em>
        </blockquote>
        <span>FOLINEL — A QUIET PLACE TO READ</span>
      </section>
      <section className="download-section" id="download">
        <div className="section-index">
          04 <span>—</span> YOUR NEXT CHAPTER
        </div>
        <h2>
          留一点时间，
          <br />
          <em>给自己读完。</em>
        </h2>
        <p>从收藏一篇文章开始，把阅读慢慢带回生活。</p>
        <p>客户端正在开发中，暂未开放下载。</p>
        <div className="platforms">
          <span>计划支持</span>
          <span>MACOS&nbsp; · &nbsp;WINDOWS&nbsp; · &nbsp;LINUX</span>
          <span>ANDROID · iOS</span>
        </div>
        <div className="download-flower">✳</div>
      </section>
      <footer className="site-footer">
        <a className="brand-lockup" href="/">
          <img src="/images/folinel-mark.png" alt="" />
          <span>folinel</span>
        </a>
        <span className="footer-note">让值得阅读的内容，回到你身边。</span>
        <nav>
          <a href="#why">关于</a>
          {showStatus && (
            <a href="/status">
              <CirclePlay size={14} />
              服务状态
            </a>
          )}
          <span>© 2026 FOLINEL</span>
        </nav>
      </footer>
    </main>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Clock, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import DefinableArticle from '../define/DefinableArticle';
import ArticleProse from './ArticleProse';
import AgentAttribution, { AgentBadge } from './AgentAttribution';
import { formatDate } from '../../utils/blogUtils';
import { extractH2 } from '../../utils/headings';
import AGENT_SECTION from '../../data/agentSection.json';

export const postAuthorName = (post) =>
  post.isAgent ? AGENT_SECTION.postAuthor : 'Abdhi';

// Fallback description when a post has no excerpt.
export const postMetaDescription = (post) => {
  if (post.excerpt) return post.excerpt;
  return post.isAgent
    ? `${post.title} — written by an AI agent, curated by Abdhi.`
    : `${post.title} — by Abdhi, iOS Engineer.`;
};

const TableOfContents = ({ headings, activeId }) => {
  if (headings.length === 0) return null;
  return (
    <nav className="toc" aria-label="On this page">
      <p className="toc-title">On this page</p>
      <ul>
        {headings.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              aria-current={activeId === heading.id ? 'true' : undefined}
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};

const MoreList = ({ posts, basePath }) => (
  <ul className="more-list">
    {posts.map((post) => (
      <li key={post.id}>
        <Link to={`${basePath}/${post.slug}`}>
          <span>
            <span className="more-title">{post.title}</span>
            <span className="more-meta">
              {formatDate(post.date, { month: 'short', day: 'numeric', year: 'numeric' })}
              {' · '}
              {post.readTime}
            </span>
          </span>
          <ChevronRight className="chev" aria-hidden="true" />
        </Link>
      </li>
    ))}
  </ul>
);

/**
 * Shared article view for /blog/:slug and /reads/:slug.
 * 680px reading column; contents rail at >=1200px; end matter per section.
 */
const ArticleView = ({ post, config, allPosts = [] }) => {
  const isReads = config.section === AGENT_SECTION.slug;
  const headings = useMemo(() => extractH2(post.content), [post.content]);
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    if (headings.length === 0) return undefined;
    const currentTargets = () => headings
      .map((heading) => document.getElementById(heading.id))
      .filter(Boolean);
    const initialTargets = currentTargets();
    if (initialTargets.length === 0) return undefined;

    let frame = null;
    const update = () => {
      frame = null;
      const offset = 120; // just below the sticky bar
      let current = null;
      currentTargets().forEach((target) => {
        if (target.getBoundingClientRect().top <= offset) current = target.id;
      });
      setActiveId(current);
    };
    const onScroll = () => {
      if (frame === null) frame = window.requestAnimationFrame(update);
    };

    let observer = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(update, { rootMargin: '-80px 0px -55% 0px', threshold: [0, 1] });
      initialTargets.forEach((target) => observer.observe(target));
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    update();
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      if (observer) observer.disconnect();
    };
  }, [headings]);

  const metaDescription = postMetaDescription(post);
  const author = postAuthorName(post);
  const pageTitle = `${post.title}${config.titleSuffix}`;
  const otherPosts = allPosts.filter((item) => item.slug !== post.slug).slice(0, 3);
  const backLabel = `Back to ${config.heading}`;

  return (
    <>
      <Helmet titleTemplate="%s">
        <title>{pageTitle}</title>
        <meta name="description" content={metaDescription} />
        <meta name="author" content={author} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={metaDescription} />
      </Helmet>

      <div className="container article-layout">
        <article className="article-main">
          <Link className="kicker" to={config.basePath}>
            <ChevronLeft className="chev" aria-hidden="true" />
            {config.heading}
          </Link>

          <DefinableArticle key={post.slug}>
            <header>
              <h1 className="t-title-1">{post.title}</h1>
              {post.excerpt && <p className="article-deck t-subhead">{post.excerpt}</p>}
              <div className="article-meta" data-define-ignore="">
                <time dateTime={post.date}>{formatDate(post.date)}</time>
                <span className="dot" aria-hidden="true" />
                <span className="meta-read">
                  <Clock className="i16" aria-hidden="true" />
                  {post.readTime}
                </span>
                {!isReads && (
                  <>
                    <span className="dot" aria-hidden="true" />
                    <span>By Abdhi</span>
                  </>
                )}
              </div>
              {isReads ? (
                <div className="reading-tip-row" data-define-ignore="">
                  <AgentAttribution post={post} />
                  <p className="reading-tip">
                    <Info className="i16" aria-hidden="true" />
                    Select a word to look it up in context.
                  </p>
                </div>
              ) : (
                <p className="reading-tip" data-define-ignore="">
                  <Info className="i16" aria-hidden="true" />
                  Select a word to look it up in context.
                </p>
              )}
            </header>

            <ArticleProse content={post.content} />
          </DefinableArticle>

          <footer className="article-end">
            {isReads && (
              <>
                <p className="t-label section-label">About this piece</p>
                <p className="t-footnote muted about-copy">
                  Written by an AI agent and curated by Abdhi.
                  {post.sourceAuthor
                    ? ` Original thread by ${post.sourceAuthor} on X; the link is in the piece above.`
                    : ''}
                </p>
                <div className="badge-row"><AgentBadge /></div>
              </>
            )}

            {otherPosts.length > 0 && (
              <>
                <p className={`t-label section-label${isReads ? ' more-label' : ''}`}>
                  More in {config.heading}
                </p>
                <MoreList posts={otherPosts} basePath={config.basePath} />
              </>
            )}

            <p className="article-back">
              <Link className="link-arrow link-arrow--back" to={config.basePath}>
                <ChevronLeft className="chev" aria-hidden="true" />
                {backLabel}
              </Link>
            </p>
          </footer>
        </article>

        <TableOfContents headings={headings} activeId={activeId} />
      </div>
    </>
  );
};

export default ArticleView;

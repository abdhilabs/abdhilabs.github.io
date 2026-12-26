import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { slugifyHeading } from '../../utils/headings';

const textFromChildren = (children) => {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(textFromChildren).join('');
  if (children && typeof children === 'object' && children.props) {
    return textFromChildren(children.props.children);
  }
  return '';
};

const headingId = (children) => slugifyHeading(textFromChildren(children));

// Defined at module scope so component identity is stable across renders;
// inline component functions would remount the prose on every parent render.
const MARKDOWN_COMPONENTS = {
  h2: ({ node, children, ...props }) => (
    <h2 id={headingId(children)} {...props}>{children}</h2>
  ),
  h3: ({ node, children, ...props }) => (
    <h3 id={headingId(children)} {...props}>{children}</h3>
  ),
  a: ({ node, href, children, ...props }) => {
    const external = /^https?:\/\//i.test(href || '');
    if (!external) {
      return <a href={href} {...props}>{children}</a>;
    }
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  },
  table: ({ node, children, ...props }) => (
    <div className="prose-table" tabIndex={0} role="region" aria-label="Table">
      <table {...props}>{children}</table>
    </div>
  ),
  pre: ({ node, children, ...props }) => (
    <pre tabIndex={0} {...props}>{children}</pre>
  ),
};

/**
 * Markdown body rendered inside the serif reading column.
 * Adds stable h2/h3 ids for the contents rail, external-link semantics and a
 * horizontally scrollable (keyboard-focusable) wrapper for wide tables/pre.
 */
const ArticleProse = React.memo(function ArticleProse({ content }) {
  return (
    <div className="prose" id="article-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
        {content}
      </ReactMarkdown>
    </div>
  );
});

export default ArticleProse;

import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, ChevronRight } from 'lucide-react';
import { formatDate } from '../../utils/blogUtils';
import AgentAttribution from './AgentAttribution';

/**
 * One row in the Writing / Reads indexes and the home "Recent writing" list.
 * Whole row is a single link; hairline-separated by the parent list.
 */
const PostRow = ({ post, to }) => (
  <li>
    <Link className="row" to={to}>
      <time className="row-date" dateTime={post.date}>
        {formatDate(post.date, { month: 'short', day: 'numeric', year: 'numeric' })}
      </time>
      <span className="row-body">
        <span className="row-title">{post.title}</span>
        {post.excerpt && <span className="row-excerpt">{post.excerpt}</span>}
        <span className="row-meta">
          <span className="row-readtime">
            <Clock className="i16" aria-hidden="true" />
            {post.readTime}
          </span>
          {post.isAgent && <AgentAttribution post={post} />}
        </span>
      </span>
      <span className="row-arrow" aria-hidden="true">
        <ChevronRight className="chev" />
      </span>
    </Link>
  </li>
);

export default PostRow;

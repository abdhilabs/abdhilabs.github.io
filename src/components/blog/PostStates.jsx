import React from 'react';
import { Link } from 'react-router-dom';

// Shared list/article states: skeleton, error notice, empty panel.

export const PostListSkeleton = ({ label = 'Loading posts' }) => (
  <>
    <p className="sr-only" role="status">{label}</p>
    <div className="skeleton-list" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div className="skeleton-row" key={index}>
          <span className="skel-bar w60" />
          <span>
            <span className="skel-bar w90" />
            <span className="skel-bar w60" />
          </span>
        </div>
      ))}
    </div>
  </>
);

export const ArticleSkeleton = () => (
  <div className="container article-skel">
    <p className="sr-only" role="status">Loading post</p>
    <div className="article-main" aria-hidden="true">
      <span className="skel-bar w40" />
      <span className="skel-line skel-title" />
      <span className="skel-line w60" />
      <span className="skel-line w90" />
      <span className="skel-line w90" />
      <span className="skel-line w60" />
    </div>
  </div>
);

export const PostErrorNotice = ({ isReads = false, onRetry }) => (
  <div className="notice notice--error" role="alert">
    <div>
      <strong>{isReads ? 'Couldn’t load reads.' : 'Couldn’t load posts.'}</strong>
      Check your connection and try again.
      <div className="notice-actions">
        <button className="btn" type="button" onClick={onRetry}>Try again</button>
      </div>
    </div>
  </div>
);

export const PostEmptyState = ({ isReads = false }) => (
  <div className="empty">
    <h2>{isReads ? 'No reads yet' : 'No posts yet'}</h2>
    {isReads ? (
      <p>
        New reads will show up here. In the meantime, browse{' '}
        <Link className="text-link" to="/blog">Writing</Link>.
      </p>
    ) : (
      <p>
        New writing will show up here. In the meantime, take a look at{' '}
        <Link className="text-link" to="/projects">projects</Link>.
      </p>
    )}
  </div>
);

export const PostNotFound = ({ config }) => {
  const isReads = config.section !== 'blog';
  return (
    <div className="empty">
      <h2>Post not found</h2>
      <p>
        This post doesn’t exist or has been moved.{' '}
        <Link className="text-link" to={config.basePath}>
          {isReads ? 'Browse Reads' : 'Browse Writing'}
        </Link>.
      </p>
    </div>
  );
};

import React from 'react';
import { useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import useBlogPosts from '../../hooks/useBlogPosts';
import PostIndex, { PostIndexHead } from './PostIndex';
import ArticleView, { postAuthorName, postMetaDescription } from './ArticleView';
import {
  ArticleSkeleton,
  PostEmptyState,
  PostErrorNotice,
  PostListSkeleton,
  PostNotFound,
} from './PostStates';
import AGENT_SECTION from '../../data/agentSection.json';

export { postAuthorName, postMetaDescription };

const SITE_BASE = 'https://abdhilabs.com';

/**
 * Writing (/blog) and Reads (/reads) share this container: it loads the
 * section's posts and renders either the index or one article, with explicit
 * loading, error, empty and not-found states.
 */
const PostsSection = ({ config }) => {
  const { slug } = useParams();
  const { posts, loading, error, reload } = useBlogPosts(config.section);
  const selectedPost = slug ? posts.find((post) => post.slug === slug) : null;
  const isReads = config.section === AGENT_SECTION.slug;

  if (slug) {
    return (
      <>
        {!loading && !error && !selectedPost && (
          <Helmet titleTemplate="%s | Abdhi">
            <title>Post not found</title>
            <meta name="description" content="The post you’re looking for doesn’t exist or has been moved." />
            <meta name="robots" content="noindex" />
            <link rel="canonical" href={`${SITE_BASE}${config.basePath}`} />
          </Helmet>
        )}
        {loading && <ArticleSkeleton />}
        {!loading && error && (
          <div className="container container--narrow page-status">
            <PostErrorNotice isReads={isReads} onRetry={reload} />
          </div>
        )}
        {!loading && !error && !selectedPost && (
          <div className="container container--narrow page-status">
            <PostNotFound config={config} />
          </div>
        )}
        {!loading && !error && selectedPost && (
          <ArticleView post={selectedPost} config={config} allPosts={posts} />
        )}
      </>
    );
  }

  let body;
  if (loading) {
    body = (
      <div className="container container--narrow list-body">
        <PostListSkeleton label={isReads ? 'Loading reads' : 'Loading posts'} />
      </div>
    );
  } else if (error) {
    body = (
      <div className="container container--narrow page-status">
        <PostErrorNotice isReads={isReads} onRetry={reload} />
      </div>
    );
  } else if (posts.length === 0) {
    body = (
      <div className="container container--narrow page-status">
        <PostEmptyState isReads={isReads} />
      </div>
    );
  } else {
    body = <PostIndex config={config} posts={posts} />;
  }

  const showHead = loading || Boolean(error) || posts.length === 0;

  return (
    <>
      <Helmet titleTemplate="%s | Abdhi">
        <title>{config.heading}</title>
        <meta name="description" content={config.description} />
        {config.listAuthor && <meta name="author" content={config.listAuthor} />}
      </Helmet>
      {showHead && <PostIndexHead config={config} isReads={isReads} />}
      {body}
    </>
  );
};

export default PostsSection;

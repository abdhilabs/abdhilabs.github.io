import { useState, useEffect, useCallback } from 'react';
import { loadSectionPosts } from '../utils/contentPosts';

// Loads a section's posts from the content API (`/api/content`) and falls back
// to the repo markdown listed in `/<section>/posts.json` when the API is
// unreachable. `section` is "blog" for Abdhi's own writing and "reads" (see
// src/data/agentSection.json) for agent-written posts.
const useBlogPosts = (section = 'blog') => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const fetchPosts = async () => {
      setLoading(true);
      setError(null);
      try {
        const { posts: loaded, source } = await loadSectionPosts(section, {
          onFallback: (apiError) => {
            console.info('content API unavailable, using repo posts:', apiError.message);
          },
        });
        if (source === 'repo') {
          console.info(`Loaded ${section} posts from repo markdown`);
        }
        if (!cancelled) setPosts(loaded);
      } catch (err) {
        if (!cancelled) setError(err.message);
        console.error('Error fetching blog posts:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchPosts();
    return () => {
      cancelled = true;
    };
  }, [section, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  return { posts, loading, error, reload };
};

export default useBlogPosts;

import React from 'react';
import { AgentBadge } from './AgentAttribution';
import PostRow from './PostRow';
import AGENT_SECTION from '../../data/agentSection.json';

const groupByYear = (posts) => {
  const byYear = posts.reduce((acc, post) => {
    if (!acc[post.year]) acc[post.year] = [];
    acc[post.year].push(post);
    return acc;
  }, {});
  return Object.keys(byYear)
    .sort((a, b) => Number(b) - Number(a))
    .map((year) => [year, byYear[year]]);
};

export const PostIndexHead = ({ config, isReads }) => (
  <div className="page-head">
    <div className="container container--narrow">
      <h1 className="t-title-1">{config.heading}</h1>
      <p className="subhead t-subhead">{config.intro || config.description}</p>
      {isReads && (
        <div className="badge-row"><AgentBadge /></div>
      )}
    </div>
  </div>
);

/**
 * Writing / Reads index: page head + year-grouped rows in a 760px column.
 * No split view, no "Select a post to read" pane.
 */
const PostIndex = ({ config, posts }) => {
  const isReads = config.section === AGENT_SECTION.slug;
  const groups = groupByYear(posts);

  return (
    <>
      <PostIndexHead config={config} isReads={isReads} />
      <div className="container container--narrow list-body">
        {groups.map(([year, yearPosts]) => (
          <section className="year-group" key={year} aria-labelledby={`year-${year}`}>
            <div className="year-head">
              <h2 id={`year-${year}`}>{year}</h2>
            </div>
            <ul className="row-list">
              {yearPosts.map((post) => (
                <PostRow
                  key={post.id}
                  post={post}
                  to={`${config.basePath}/${post.slug}`}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
};

export default PostIndex;

import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowUpRight } from 'lucide-react';
import { profileData, projectsData } from '../data/mock';
import AGENT_SECTION from '../data/agentSection.json';
import useBlogPosts from '../hooks/useBlogPosts';
import { projectStackLine } from '../utils/projectStack';
import PostRow from '../components/blog/PostRow';
import { PostEmptyState, PostErrorNotice, PostListSkeleton } from '../components/blog/PostStates';
import NewTabNote from '../components/common/NewTabNote';
import { SOCIAL_LINKS } from '../data/navigation';

const SPEC_CELLS = [
  ['4 years', 'Shipping iOS in production'],
  ['NBS', 'Mobile Engineer, iOS · since 2021'],
  ['5 domains', 'Banking, e-commerce, fintech, media, news'],
  ['Swift · SwiftUI', 'Daily stack, with TCA and SwiftData'],
];

const HomePage = () => {
  const { posts, loading, error, reload } = useBlogPosts();
  const recentPosts = posts.slice(0, 4);
  const featuredProjects = projectsData.filter((project) => project.featured);
  const email = profileData.social.email;

  let writingBody;
  if (loading) {
    writingBody = <PostListSkeleton />;
  } else if (error) {
    writingBody = <PostErrorNotice onRetry={reload} />;
  } else if (recentPosts.length === 0) {
    writingBody = <PostEmptyState />;
  } else {
    writingBody = (
      <ul className="row-list">
        {recentPosts.map((post) => (
          <PostRow key={post.id} post={post} to={`/blog/${post.slug}`} />
        ))}
      </ul>
    );
  }

  return (
    <>
      {/* Hero */}
      <section className="hero" aria-labelledby="hero-heading">
        <div className="container">
          <div className="identity">
            <img className="avatar" src={profileData.avatar} width="44" height="44" alt="Abdhi" />
            <div>
              <p className="identity-name">{profileData.name}</p>
              <p className="identity-meta">{profileData.title} · {profileData.location}</p>
            </div>
          </div>
          <h1 className="t-display" id="hero-heading">
            I build iOS apps that feel like they belong on the device.
          </h1>
          <p className="hero-sub t-subhead">
            iOS Engineer at NBS. Four years building Swift and SwiftUI apps for
            banking, e-commerce, fintech, media, and news.
          </p>
          <div className="hero-actions">
            <Link className="btn" to="/projects">See selected work</Link>
            <Link className="link-arrow" to="/blog">
              Read the writing
              <ChevronRight className="chev" aria-hidden="true" />
            </Link>
          </div>
          <div className="spec-strip">
            {SPEC_CELLS.map(([value, label]) => (
              <div className="spec" key={value}>
                <p className="spec-value">{value}</p>
                <p className="spec-label">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Selected work */}
      <section className="band band--alt" aria-labelledby="work-heading">
        <div className="container">
          <div className="section-head">
            <h2 className="t-title-2" id="work-heading">Selected work</h2>
            <Link className="link-arrow" to="/projects">
              All projects
              <ChevronRight className="chev" aria-hidden="true" />
            </Link>
          </div>
          <div className="work-grid">
            {featuredProjects.map((project) => (
              <article className="pcard" key={project.id}>
                <span className="app-icon" role="img" aria-label={project.name}>{project.icon}</span>
                <div>
                  <h3>
                    <a href={project.link} target="_blank" rel="noopener noreferrer">
                      {project.name}
                      <NewTabNote />
                    </a>
                  </h3>
                  <p className="tagline">{project.tagline}</p>
                </div>
                <p className="stack">{projectStackLine(project)}</p>
                <div className="card-foot">
                  <span className="card-go">
                    View project
                    <ChevronRight className="chev" aria-hidden="true" />
                  </span>
                  {project.github && (
                    <a
                      className="source-link"
                      href={project.github}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GitHub
                      <ArrowUpRight className="i12" aria-hidden="true" />
                      <NewTabNote />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Recent writing */}
      <section className="band" aria-labelledby="writing-heading">
        <div className="container container--narrow">
          <div className="section-head">
            <h2 className="t-title-2" id="writing-heading">Recent writing</h2>
            <Link className="link-arrow" to="/blog">
              All writing
              <ChevronRight className="chev" aria-hidden="true" />
            </Link>
          </div>
          {writingBody}
          <p className="cross-link">
            Longer pieces, written by an AI agent and curated by Abdhi:{' '}
            <Link className="text-link" to={`/${AGENT_SECTION.slug}`}>{AGENT_SECTION.name}</Link>.
          </p>
        </div>
      </section>

      {/* Get in touch */}
      <section className="contact-band" aria-labelledby="contact-heading">
        <div className="container">
          <h2 className="t-title-2" id="contact-heading">Get in touch</h2>
          <p className="t-subhead contact-sub">The fastest way to reach me is email.</p>
          <a className="email text-link" href={`mailto:${email}`}>{email}</a>
          <div className="contact-links">
            {SOCIAL_LINKS.filter((link) => link.external).map((link) => (
              <a
                key={link.label}
                className="text-link"
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {link.label}
                <NewTabNote />
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};

export default HomePage;

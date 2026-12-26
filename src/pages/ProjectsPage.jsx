import React from 'react';
import { Helmet } from 'react-helmet-async';
import { ArrowUpRight } from 'lucide-react';
import { projectsData } from '../data/mock';
import NewTabNote from '../components/common/NewTabNote';

const ProjectFeature = ({ project }) => {
  const hasSeparateSource = project.github && project.github !== project.link;
  return (
    <article className="project-feature">
      <span className="app-icon" role="img" aria-label={project.name}>{project.icon}</span>
      <div className="pf-body">
        <h2>{project.name}</h2>
        <p className="tagline t-subhead">{project.tagline}</p>
        <p className="desc">{project.description}</p>
        <div className="chip-row">
          {project.tech.map((tech) => (
            <span className="chip" key={tech}>{tech}</span>
          ))}
        </div>
        <div className="pf-actions">
          <a className="btn" href={project.link} target="_blank" rel="noopener noreferrer">
            Open project
            <ArrowUpRight className="i12" aria-hidden="true" />
            <NewTabNote />
          </a>
          {hasSeparateSource && (
            <a className="link-arrow" href={project.github} target="_blank" rel="noopener noreferrer">
              Source on GitHub
              <ArrowUpRight className="i12" aria-hidden="true" />
              <NewTabNote />
            </a>
          )}
        </div>
      </div>
    </article>
  );
};

const ProjectsPage = () => {
  const featuredProjects = projectsData.filter((project) => project.featured);
  const otherProjects = projectsData.filter((project) => !project.featured);

  return (
    <>
      <Helmet titleTemplate="%s | Abdhi">
        <title>Projects</title>
        <meta name="description" content="Projects by Abdhi — iOS Engineer. Apps and open source projects built with Swift, SwiftUI, and more." />
      </Helmet>

      <div className="page-head">
        <div className="container">
          <h1 className="t-title-1">Projects</h1>
          <p className="subhead t-subhead">
            A collection of apps and open source projects I have built over the years.
          </p>
        </div>
      </div>

      <div className="container projects-list">
        <p className="t-label section-label">Featured</p>
        {featuredProjects.map((project) => (
          <ProjectFeature key={project.id} project={project} />
        ))}

        {otherProjects.length > 0 && (
          <>
            <p className="t-label section-label section-label--spaced">Other projects</p>
            {otherProjects.map((project) => (
              <ProjectFeature key={project.id} project={project} />
            ))}
          </>
        )}
      </div>
    </>
  );
};

export default ProjectsPage;

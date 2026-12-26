import React from 'react';
import { Helmet } from 'react-helmet-async';
import { ArrowUpRight } from 'lucide-react';
import { resumeData, profileData } from '../data/mock';
import NewTabNote from '../components/common/NewTabNote';

const contactRows = [
  { label: 'Email', href: `mailto:${profileData.social.email}`, external: false },
  { label: 'GitHub', href: profileData.social.github, external: true },
  { label: 'LinkedIn', href: profileData.social.linkedin, external: true },
  { label: 'X', href: profileData.social.twitter, external: true },
];

const ExperienceEntry = ({ experience }) => (
  <article className="entry">
    <div className="entry-head">
      <div>
        <h3>{experience.role}</h3>
        <p className="org">{experience.company}</p>
      </div>
      <p className="period">{experience.period}</p>
    </div>
    <p className="desc">{experience.description}</p>
    {experience.highlights && experience.highlights.length > 0 && (
      <ul>
        {experience.highlights.map((highlight, index) => (
          <li key={index}>{highlight}</li>
        ))}
      </ul>
    )}
  </article>
);

const EducationEntry = ({ education }) => (
  <article className="entry">
    <div className="entry-head">
      <div>
        <h3>{education.degree}</h3>
        <p className="org">{education.school}</p>
      </div>
      <p className="period">{education.period}</p>
    </div>
    {education.description && <p className="desc">{education.description}</p>}
  </article>
);

const ResumePage = () => {
  const email = profileData.social.email;

  return (
    <>
      <Helmet titleTemplate="%s | Abdhi">
        <title>Resume</title>
        <meta name="description" content="Resume of Abdhi — iOS Engineer. Experience, education, and skills in Swift, SwiftUI, and mobile development." />
      </Helmet>

      <div className="container resume-layout">
        <aside className="resume-aside" aria-label="Contact">
          <p className="name">{profileData.name}</p>
          <p className="role">{profileData.title}</p>
          <p className="loc">{profileData.location}</p>
          <a className="btn" href={`mailto:${email}`}>Get in touch</a>
          <ul className="resume-contacts">
            {contactRows.map((row) => (
              <li key={row.label}>
                <a
                  href={row.href}
                  {...(row.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  {row.label}
                  <ArrowUpRight className="i12" aria-hidden="true" />
                  {row.external && <NewTabNote />}
                </a>
              </li>
            ))}
          </ul>
        </aside>

        <div className="resume-main">
          <h1 className="t-title-1">Resume</h1>
          <p className="subhead t-subhead">A summary of my professional experience and education.</p>

          <section className="resume-section" aria-labelledby="exp-h">
            <h2 className="t-label section-label" id="exp-h">Experience</h2>
            {resumeData.experience.map((experience) => (
              <ExperienceEntry key={experience.id} experience={experience} />
            ))}
          </section>

          <section className="resume-section" aria-labelledby="edu-h">
            <h2 className="t-label section-label" id="edu-h">Education</h2>
            {resumeData.education.map((education) => (
              <EducationEntry key={education.id} education={education} />
            ))}
          </section>

          <section className="resume-section" aria-labelledby="skills-h">
            <h2 className="t-label section-label" id="skills-h">Skills</h2>
            <div className="chip-row">
              {resumeData.skills.map((skill) => (
                <span className="chip" key={skill}>{skill}</span>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
};

export default ResumePage;

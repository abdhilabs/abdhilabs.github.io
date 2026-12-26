import AGENT_SECTION from './agentSection.json';
import { profileData } from './mock';

// Primary destinations. The visible label for /blog is "Writing"; the URL stays /blog.
export const NAV_ITEMS = [
  { label: 'Writing', path: '/blog' },
  { label: AGENT_SECTION.name, path: `/${AGENT_SECTION.slug}` },
  { label: 'Projects', path: '/projects' },
  { label: 'Resume', path: '/resume' },
];

export const MOBILE_NAV_ITEMS = [
  { label: 'Home', path: '/' },
  ...NAV_ITEMS,
];

export const SOCIAL_LINKS = [
  { label: 'GitHub', href: profileData.social.github, external: true },
  { label: 'X', href: profileData.social.twitter, external: true },
  { label: 'LinkedIn', href: profileData.social.linkedin, external: true },
  { label: 'Email', href: `mailto:${profileData.social.email}`, external: false },
];

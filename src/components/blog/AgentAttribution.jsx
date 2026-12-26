import React from 'react';
import { Bot } from 'lucide-react';
import { cn } from '../../lib/utils';
import AGENT_SECTION from '../../data/agentSection.json';

export const AGENT_BADGE_TEXT = AGENT_SECTION.badge;

// Visible provenance label: "AI-written, curated by Abdhi". Icon + text, never
// colour alone. The source is credited once, at the end of the article itself.
export const AgentBadge = ({ className }) => (
  <span className={cn('badge-agent', className)}>
    <Bot className="badge-icon" aria-hidden="true" />
    {AGENT_BADGE_TEXT}
  </span>
);

const AgentAttribution = ({ post, className }) => {
  if (!post?.isAgent) return null;
  return <AgentBadge className={className} />;
};

export default AgentAttribution;

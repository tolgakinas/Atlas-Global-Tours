/**
 * ARD (Agentic Resource Discovery) manifest: lists the agentic resources this
 * site publishes so registries and agents can find them by search
 * (https://agenticresourcediscovery.org/spec/).
 *
 * The same document is served at /.well-known/ard.json (the current spec's
 * path) and /.well-known/ai-catalog.json (the predecessor path, which some
 * consumers and scanners still read). Entries are built from the MCP server
 * card and the published Agent Skills, so they stay in step with both.
 */
import { SITE_NAME, absoluteUrl } from '../src/seo/siteConfig.ts';
import { loadAgentSkills, type AgentSkill } from './agentSkills.ts';
import { MCP_SERVER_CARD_PATH, buildMcpServerCard } from './mcpServer.ts';

export const ARD_MANIFEST_PATHS = ['/.well-known/ard.json', '/.well-known/ai-catalog.json'] as const;

const PUBLISHER = new URL(absoluteUrl('/')).hostname;

/**
 * Sample questions each resource answers (2-5 per entry), which registries
 * use to build their search index. Keyed by skill name for skills.
 */
const MCP_QUERIES = [
  'find a small group tour of Cappadocia',
  'which Atlas Global Tours departures have seats for 2 people next spring',
  'show the day-by-day itinerary of a guided tour in Türkiye',
  'what countries does Atlas Global Tours run tours in',
  'how do I contact Atlas Global Tours to book',
];
const SKILL_QUERIES: Record<string, string[]> = {
  'atlas-tour-finder': [
    'plan a small group trip to Türkiye with a local guide',
    'compare guided tours in Egypt under USD 3,000 per person',
    'find a tour with departures in May for a family of four',
    'help me book an Atlas Global Tours trip',
  ],
};

/** An ARD entry (spec §4.2): identifier, displayName, type and exactly one of url/data. */
export interface ArdEntry {
  identifier: string;
  displayName: string;
  type: string;
  url: string;
  description?: string;
  capabilities?: string[];
  tags?: string[];
  representativeQueries?: string[];
}

function skillEntry(skill: AgentSkill): ArdEntry {
  const queries = SKILL_QUERIES[skill.name];
  return {
    identifier: `urn:air:${PUBLISHER}:${skill.name}:skill`,
    displayName: skill.name,
    type: 'application/agent-skills+md',
    url: absoluteUrl(skill.path),
    description: skill.description,
    tags: ['travel', 'tours', 'agent-skill'],
    ...(queries ? { representativeQueries: queries } : {}),
  };
}

export function buildArdManifest(skills: AgentSkill[] = loadAgentSkills()) {
  const card = buildMcpServerCard();
  const mcpEntry: ArdEntry = {
    identifier: `urn:air:${PUBLISHER}:tour-search:mcp-server`,
    displayName: `${SITE_NAME} tour search (MCP)`,
    type: 'application/mcp-server-card+json',
    url: absoluteUrl(MCP_SERVER_CARD_PATH),
    description:
      'Read-only MCP server: search small-group tours, read itineraries, check departures with seats left, ' +
      'list destinations and get booking contacts.',
    capabilities: card.tools.map((tool) => tool.name),
    tags: ['travel', 'tours', 'small-group', 'mcp'],
    representativeQueries: MCP_QUERIES,
  };
  return {
    specVersion: '1.0',
    host: {
      displayName: SITE_NAME,
      identifier: PUBLISHER,
      url: absoluteUrl('/'),
    },
    entries: [mcpEntry, ...skills.map(skillEntry)],
  };
}

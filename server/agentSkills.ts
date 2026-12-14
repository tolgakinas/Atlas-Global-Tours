/**
 * Agent Skills discovery (Agent Skills Discovery RFC v0.2.0,
 * https://github.com/cloudflare/agent-skills-discovery-rfc).
 *
 * Skills live in server/agentSkills/<name>/SKILL.md. They are published at
 * /.well-known/agent-skills/<name>/SKILL.md, and the index at
 * /.well-known/agent-skills/index.json lists each one with the SHA-256 of its
 * exact bytes, so the digest always matches the file served. The Vite build
 * writes both into dist/ for the static deployment; the Express server answers
 * the same paths (server/seo.ts).
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AGENT_SKILLS_BASE_PATH = '/.well-known/agent-skills';
export const AGENT_SKILLS_INDEX_PATH = `${AGENT_SKILLS_BASE_PATH}/index.json`;
export const AGENT_SKILLS_SCHEMA = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';

const SKILLS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'agentSkills');
/** Skill names per the Agent Skills spec: 1-64 chars, a-z 0-9 and single hyphens inside. */
const SKILL_NAME = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface AgentSkill {
  name: string;
  description: string;
  /** Served path of the skill's SKILL.md. */
  path: string;
  /** The SKILL.md bytes, exactly as served. */
  content: Buffer;
}

/** Read `name` and `description` from SKILL.md YAML frontmatter (single-line values). */
function frontmatter(text: string): Record<string, string> {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!match) return {};
  const fields: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([a-z_-]+):\s*(.*)$/i.exec(line);
    if (kv) fields[kv[1]] = kv[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return fields;
}

/** Every skill under server/agentSkills, sorted by name. Throws on an invalid skill. */
export function loadAgentSkills(): AgentSkill[] {
  if (!fs.existsSync(SKILLS_DIR)) return [];
  return fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((dir) => {
      const content = fs.readFileSync(path.join(SKILLS_DIR, dir, 'SKILL.md'));
      const { name, description } = frontmatter(content.toString('utf8'));
      if (name !== dir || !SKILL_NAME.test(name)) {
        throw new Error(`Agent skill ${dir}/SKILL.md: frontmatter name must equal the folder name and be a valid skill name`);
      }
      if (!description || description.length > 1024) {
        throw new Error(`Agent skill ${dir}/SKILL.md: description is required and must be at most 1024 characters`);
      }
      return { name, description, path: `${AGENT_SKILLS_BASE_PATH}/${name}/SKILL.md`, content };
    });
}

/** The discovery index (v0.2.0) for the given skills. */
export function buildAgentSkillsIndex(skills: AgentSkill[]) {
  return {
    $schema: AGENT_SKILLS_SCHEMA,
    skills: skills.map((skill) => ({
      name: skill.name,
      type: 'skill-md',
      description: skill.description,
      url: skill.path,
      digest: `sha256:${createHash('sha256').update(skill.content).digest('hex')}`,
    })),
  };
}

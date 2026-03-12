import type {
  AgentSkillCategory,
  AgentSkillSource,
} from "../constants.js";

export interface AgentSkill {
  id: string;
  companyId: string;
  slug: string;
  name: string;
  description: string | null;
  category: AgentSkillCategory;
  source: AgentSkillSource;
  body: string;
  runtimeHints: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentSkillAssignment {
  id: string;
  companyId: string;
  agentId: string;
  skillId: string;
  enabled: boolean;
  position: number;
  config: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentSkillWithAssignment extends AgentSkill {
  assignmentId: string | null;
  enabled: boolean;
  position: number | null;
  assignmentConfig: Record<string, unknown> | null;
}

export interface AgentSkillMarkdownFile {
  slug: string;
  name: string;
  filename: string;
  body: string;
}

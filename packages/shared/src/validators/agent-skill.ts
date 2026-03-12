import { z } from "zod";
import {
  AGENT_SKILL_CATEGORIES,
  AGENT_SKILL_SOURCES,
} from "../constants.js";

export const createAgentSkillSchema = z.object({
  slug: z.string().trim().min(1),
  name: z.string().trim().min(1),
  description: z.string().optional().nullable(),
  category: z.enum(AGENT_SKILL_CATEGORIES),
  source: z.enum(AGENT_SKILL_SOURCES).optional().default("custom"),
  body: z.string().trim().min(1),
  runtimeHints: z.record(z.unknown()).optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export type CreateAgentSkill = z.infer<typeof createAgentSkillSchema>;

export const updateAgentSkillSchema = createAgentSkillSchema.partial().extend({
  slug: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).optional(),
  body: z.string().trim().min(1).optional(),
});

export type UpdateAgentSkill = z.infer<typeof updateAgentSkillSchema>;

export const importAgentSkillsSchema = z.object({
  files: z.array(
    z.object({
      slug: z.string().trim().min(1).optional(),
      name: z.string().trim().min(1).optional(),
      body: z.string().trim().min(1),
      category: z.enum(AGENT_SKILL_CATEGORIES).optional(),
      source: z.enum(AGENT_SKILL_SOURCES).optional(),
      runtimeHints: z.record(z.unknown()).optional().nullable(),
      metadata: z.record(z.unknown()).optional().nullable(),
    }),
  ).min(1),
});

export type ImportAgentSkills = z.infer<typeof importAgentSkillsSchema>;

export const exportAgentSkillsSchema = z.object({
  skillIds: z.array(z.string().uuid()).optional(),
});

export type ExportAgentSkills = z.infer<typeof exportAgentSkillsSchema>;

export const replaceAgentSkillAssignmentsSchema = z.object({
  assignments: z.array(
    z.object({
      skillId: z.string().uuid(),
      enabled: z.boolean().optional().default(true),
      position: z.number().int().nonnegative().optional(),
      config: z.record(z.unknown()).optional().nullable(),
    }),
  ),
});

export type ReplaceAgentSkillAssignments = z.infer<typeof replaceAgentSkillAssignmentsSchema>;

import { pgTable, uuid, timestamp, integer, boolean, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { agents } from "./agents.js";
import { agentSkills } from "./agent_skills.js";

export const agentSkillAssignments = pgTable(
  "agent_skill_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    agentId: uuid("agent_id").notNull().references(() => agents.id),
    skillId: uuid("skill_id").notNull().references(() => agentSkills.id),
    enabled: boolean("enabled").notNull().default(true),
    position: integer("position").notNull().default(0),
    config: jsonb("config").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyAgentIdx: index("agent_skill_assignments_company_agent_idx").on(table.companyId, table.agentId),
    skillIdx: index("agent_skill_assignments_skill_idx").on(table.skillId),
    agentSkillUq: uniqueIndex("agent_skill_assignments_agent_skill_uq").on(table.agentId, table.skillId),
  }),
);

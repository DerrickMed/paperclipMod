import { pgTable, uuid, text, timestamp, jsonb, index, integer, date } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { projects } from "./projects.js";
import { goals } from "./goals.js";
import { agents } from "./agents.js";

export const marketingCampaigns = pgTable(
  "marketing_campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    goalId: uuid("goal_id").references(() => goals.id, { onDelete: "set null" }),
    leadAgentId: uuid("lead_agent_id").references(() => agents.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    brief: text("brief"),
    objective: text("objective").notNull(),
    status: text("status").notNull().default("draft"),
    cadence: text("cadence"),
    primaryMetric: text("primary_metric"),
    targetValue: integer("target_value"),
    budgetCents: integer("budget_cents"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    channelIds: jsonb("channel_ids").$type<string[]>().notNull().default([]),
    segmentIds: jsonb("segment_ids").$type<string[]>().notNull().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyStatusIdx: index("marketing_campaigns_company_status_idx").on(table.companyId, table.status),
    companyLeadIdx: index("marketing_campaigns_company_lead_idx").on(table.companyId, table.leadAgentId),
    companyProjectIdx: index("marketing_campaigns_company_project_idx").on(table.companyId, table.projectId),
  }),
);

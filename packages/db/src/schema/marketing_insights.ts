import { pgTable, uuid, text, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { agents } from "./agents.js";
import { marketingCampaigns } from "./marketing_campaigns.js";
import { marketingExperiments } from "./marketing_experiments.js";

export const marketingInsights = pgTable(
  "marketing_insights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    campaignId: uuid("campaign_id").references(() => marketingCampaigns.id, { onDelete: "set null" }),
    experimentId: uuid("experiment_id").references(() => marketingExperiments.id, {
      onDelete: "set null",
    }),
    sourceAgentId: uuid("source_agent_id").references(() => agents.id, { onDelete: "set null" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyTypeIdx: index("marketing_insights_company_type_idx").on(table.companyId, table.type),
    companyCampaignIdx: index("marketing_insights_company_campaign_idx").on(table.companyId, table.campaignId),
  }),
);

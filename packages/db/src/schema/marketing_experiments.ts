import { pgTable, uuid, text, timestamp, jsonb, index, doublePrecision } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { agents } from "./agents.js";
import { marketingCampaigns } from "./marketing_campaigns.js";
import { marketingChannels } from "./marketing_channels.js";
import { marketingAudienceSegments } from "./marketing_audience_segments.js";

export const marketingExperiments = pgTable(
  "marketing_experiments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    campaignId: uuid("campaign_id").references(() => marketingCampaigns.id, { onDelete: "set null" }),
    channelId: uuid("channel_id").references(() => marketingChannels.id, { onDelete: "set null" }),
    segmentId: uuid("segment_id").references(() => marketingAudienceSegments.id, { onDelete: "set null" }),
    ownerAgentId: uuid("owner_agent_id").references(() => agents.id, { onDelete: "set null" }),
    hypothesis: text("hypothesis").notNull(),
    status: text("status").notNull().default("draft"),
    successMetric: text("success_metric").notNull(),
    baselineValue: doublePrecision("baseline_value"),
    targetValue: doublePrecision("target_value"),
    summary: text("summary"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyStatusIdx: index("marketing_experiments_company_status_idx").on(table.companyId, table.status),
    companyCampaignIdx: index("marketing_experiments_company_campaign_idx").on(table.companyId, table.campaignId),
  }),
);

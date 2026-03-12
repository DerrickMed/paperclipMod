import { pgTable, uuid, text, timestamp, jsonb, index, doublePrecision } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { marketingCampaigns } from "./marketing_campaigns.js";
import { marketingChannels } from "./marketing_channels.js";
import { marketingAudienceSegments } from "./marketing_audience_segments.js";
import { marketingExperiments } from "./marketing_experiments.js";

export const marketingConversionMetrics = pgTable(
  "marketing_conversion_metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    campaignId: uuid("campaign_id").references(() => marketingCampaigns.id, { onDelete: "set null" }),
    channelId: uuid("channel_id").references(() => marketingChannels.id, { onDelete: "set null" }),
    segmentId: uuid("segment_id").references(() => marketingAudienceSegments.id, { onDelete: "set null" }),
    experimentId: uuid("experiment_id").references(() => marketingExperiments.id, { onDelete: "set null" }),
    metricType: text("metric_type").notNull(),
    metricValue: doublePrecision("metric_value").notNull(),
    source: text("source"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyOccurredIdx: index("marketing_metrics_company_occurred_idx").on(table.companyId, table.occurredAt),
    companyCampaignIdx: index("marketing_metrics_company_campaign_idx").on(table.companyId, table.campaignId),
    companyTypeIdx: index("marketing_metrics_company_type_idx").on(table.companyId, table.metricType),
  }),
);

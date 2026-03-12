import { pgTable, uuid, text, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { assets } from "./assets.js";
import { issues } from "./issues.js";
import { agents } from "./agents.js";
import { marketingCampaigns } from "./marketing_campaigns.js";
import { marketingChannels } from "./marketing_channels.js";

export const marketingContentAssets = pgTable(
  "marketing_content_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    campaignId: uuid("campaign_id").references(() => marketingCampaigns.id, { onDelete: "set null" }),
    channelId: uuid("channel_id").references(() => marketingChannels.id, { onDelete: "set null" }),
    assetId: uuid("asset_id").references(() => assets.id, { onDelete: "set null" }),
    sourceIssueId: uuid("source_issue_id").references(() => issues.id, { onDelete: "set null" }),
    ownerAgentId: uuid("owner_agent_id").references(() => agents.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    summary: text("summary"),
    contentType: text("content_type").notNull(),
    status: text("status").notNull().default("draft"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    externalUrl: text("external_url"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyStatusIdx: index("marketing_content_assets_company_status_idx").on(table.companyId, table.status),
    companyCampaignIdx: index("marketing_content_assets_company_campaign_idx").on(table.companyId, table.campaignId),
    companyScheduleIdx: index("marketing_content_assets_company_schedule_idx").on(table.companyId, table.scheduledFor),
  }),
);

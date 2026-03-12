import { pgTable, uuid, text, timestamp, jsonb, index, integer } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { marketingCampaigns } from "./marketing_campaigns.js";
import { marketingChannels } from "./marketing_channels.js";
import { agents } from "./agents.js";

export const marketingAdSpendEvents = pgTable(
  "marketing_ad_spend_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    campaignId: uuid("campaign_id").references(() => marketingCampaigns.id, { onDelete: "set null" }),
    channelId: uuid("channel_id").references(() => marketingChannels.id, { onDelete: "set null" }),
    agentId: uuid("agent_id").references(() => agents.id, { onDelete: "set null" }),
    platform: text("platform").notNull(),
    externalCampaignId: text("external_campaign_id"),
    spendCents: integer("spend_cents").notNull(),
    impressions: integer("impressions").notNull().default(0),
    clicks: integer("clicks").notNull().default(0),
    conversions: integer("conversions").notNull().default(0),
    revenueAttrCents: integer("revenue_attr_cents").notNull().default(0),
    currency: text("currency").notNull().default("USD"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyOccurredIdx: index("ad_spend_company_occurred_idx").on(table.companyId, table.occurredAt),
    companyPlatformIdx: index("ad_spend_company_platform_idx").on(table.companyId, table.platform),
    companyCampaignIdx: index("ad_spend_company_campaign_idx").on(table.companyId, table.campaignId),
  }),
);

import { eq, and, gte, lte, desc, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import type { CreateMarketingAdSpendEvent } from "@paperclipai/shared";
import { marketingAdSpendEvents } from "@paperclipai/db";

export function marketingAdSpendService(db: Db) {
  async function list(
    companyId: string,
    opts?: { platform?: string; campaignId?: string; from?: string; to?: string; limit?: number },
  ) {
    const conditions = [eq(marketingAdSpendEvents.companyId, companyId)];
    if (opts?.platform) conditions.push(eq(marketingAdSpendEvents.platform, opts.platform));
    if (opts?.campaignId) conditions.push(eq(marketingAdSpendEvents.campaignId, opts.campaignId));
    if (opts?.from) conditions.push(gte(marketingAdSpendEvents.occurredAt, new Date(opts.from)));
    if (opts?.to) conditions.push(lte(marketingAdSpendEvents.occurredAt, new Date(opts.to)));

    return db
      .select()
      .from(marketingAdSpendEvents)
      .where(and(...conditions))
      .orderBy(desc(marketingAdSpendEvents.occurredAt))
      .limit(opts?.limit ?? 100);
  }

  async function ingest(companyId: string, input: CreateMarketingAdSpendEvent) {
    const [row] = await db
      .insert(marketingAdSpendEvents)
      .values({
        companyId,
        campaignId: input.campaignId ?? null,
        channelId: input.channelId ?? null,
        agentId: input.agentId ?? null,
        platform: input.platform,
        externalCampaignId: input.externalCampaignId ?? null,
        spendCents: input.spendCents,
        impressions: input.impressions ?? 0,
        clicks: input.clicks ?? 0,
        conversions: input.conversions ?? 0,
        revenueAttrCents: input.revenueAttrCents ?? 0,
        currency: input.currency ?? "USD",
        occurredAt: new Date(input.occurredAt),
        metadata: input.metadata ?? null,
      })
      .returning();
    return row;
  }

  async function summary(
    companyId: string,
    opts?: { from?: string; to?: string; campaignId?: string },
  ) {
    const conditions = [eq(marketingAdSpendEvents.companyId, companyId)];
    if (opts?.from) conditions.push(gte(marketingAdSpendEvents.occurredAt, new Date(opts.from)));
    if (opts?.to) conditions.push(lte(marketingAdSpendEvents.occurredAt, new Date(opts.to)));
    if (opts?.campaignId) conditions.push(eq(marketingAdSpendEvents.campaignId, opts.campaignId));

    const totals = await db
      .select({
        totalSpendCents: sql<number>`coalesce(sum(${marketingAdSpendEvents.spendCents}), 0)::int`,
        totalImpressions: sql<number>`coalesce(sum(${marketingAdSpendEvents.impressions}), 0)::int`,
        totalClicks: sql<number>`coalesce(sum(${marketingAdSpendEvents.clicks}), 0)::int`,
        totalConversions: sql<number>`coalesce(sum(${marketingAdSpendEvents.conversions}), 0)::int`,
        totalRevenueAttrCents: sql<number>`coalesce(sum(${marketingAdSpendEvents.revenueAttrCents}), 0)::int`,
      })
      .from(marketingAdSpendEvents)
      .where(and(...conditions));

    const t = totals[0] ?? {
      totalSpendCents: 0,
      totalImpressions: 0,
      totalClicks: 0,
      totalConversions: 0,
      totalRevenueAttrCents: 0,
    };

    const byPlatform = await db
      .select({
        platform: marketingAdSpendEvents.platform,
        spendCents: sql<number>`coalesce(sum(${marketingAdSpendEvents.spendCents}), 0)::int`,
        impressions: sql<number>`coalesce(sum(${marketingAdSpendEvents.impressions}), 0)::int`,
        clicks: sql<number>`coalesce(sum(${marketingAdSpendEvents.clicks}), 0)::int`,
        conversions: sql<number>`coalesce(sum(${marketingAdSpendEvents.conversions}), 0)::int`,
      })
      .from(marketingAdSpendEvents)
      .where(and(...conditions))
      .groupBy(marketingAdSpendEvents.platform)
      .orderBy(sql`sum(${marketingAdSpendEvents.spendCents}) desc`);

    return {
      ...t,
      roas: t.totalSpendCents > 0 ? t.totalRevenueAttrCents / t.totalSpendCents : null,
      cpc: t.totalClicks > 0 ? t.totalSpendCents / t.totalClicks : null,
      cpm: t.totalImpressions > 0 ? (t.totalSpendCents / t.totalImpressions) * 1000 : null,
      ctr: t.totalImpressions > 0 ? (t.totalClicks / t.totalImpressions) * 100 : null,
      byPlatform,
    };
  }

  return { list, ingest, summary };
}

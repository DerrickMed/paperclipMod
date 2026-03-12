import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import {
  marketingCampaigns,
  marketingContentAssets,
  marketingConversionMetrics,
  marketingExperiments,
  marketingInsights,
} from "@paperclipai/db";
import {
  MARKETING_METRIC_TYPES,
  type MarketingContentAsset,
  type MarketingInsight,
  type MarketingMetricType,
  type MarketingOverview,
} from "@paperclipai/shared";

export function marketingMetricsService(db: Db) {
  return {
    list: async (companyId: string) =>
      db
        .select()
        .from(marketingConversionMetrics)
        .where(eq(marketingConversionMetrics.companyId, companyId))
        .orderBy(desc(marketingConversionMetrics.occurredAt))
        .limit(250),

    ingest: async (
      companyId: string,
      data: Omit<typeof marketingConversionMetrics.$inferInsert, "companyId">,
    ) =>
      db
        .insert(marketingConversionMetrics)
        .values({
          ...data,
          companyId,
          updatedAt: new Date(),
        })
        .returning()
        .then((rows) => rows[0]!),

    summary: async (companyId: string): Promise<MarketingOverview> => {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [campaignRows, assetRows, experimentRows, metricRows, insights, upcomingCalendar] = await Promise.all([
        db
          .select({ status: marketingCampaigns.status, count: sql<number>`count(*)` })
          .from(marketingCampaigns)
          .where(eq(marketingCampaigns.companyId, companyId))
          .groupBy(marketingCampaigns.status),
        db
          .select({ status: marketingContentAssets.status, count: sql<number>`count(*)` })
          .from(marketingContentAssets)
          .where(eq(marketingContentAssets.companyId, companyId))
          .groupBy(marketingContentAssets.status),
        db
          .select({ status: marketingExperiments.status, count: sql<number>`count(*)` })
          .from(marketingExperiments)
          .where(eq(marketingExperiments.companyId, companyId))
          .groupBy(marketingExperiments.status),
        db
          .select({
            metricType: marketingConversionMetrics.metricType,
            total: sql<number>`coalesce(sum(${marketingConversionMetrics.metricValue}), 0)::float`,
          })
          .from(marketingConversionMetrics)
          .where(
            and(
              eq(marketingConversionMetrics.companyId, companyId),
              gte(marketingConversionMetrics.occurredAt, thirtyDaysAgo),
            ),
          )
          .groupBy(marketingConversionMetrics.metricType),
        db
          .select()
          .from(marketingInsights)
          .where(eq(marketingInsights.companyId, companyId))
          .orderBy(desc(marketingInsights.createdAt))
          .limit(5),
        db
          .select()
          .from(marketingContentAssets)
          .where(eq(marketingContentAssets.companyId, companyId))
          .orderBy(marketingContentAssets.scheduledFor, desc(marketingContentAssets.createdAt))
          .limit(10),
      ]);

      const campaignCounts = { total: 0, active: 0, planned: 0, completed: 0 };
      for (const row of campaignRows) {
        const count = Number(row.count);
        campaignCounts.total += count;
        if (row.status === "active") campaignCounts.active += count;
        if (row.status === "planned") campaignCounts.planned += count;
        if (row.status === "completed") campaignCounts.completed += count;
      }

      const assetCounts = { scheduled: 0, published: 0, drafts: 0 };
      for (const row of assetRows) {
        const count = Number(row.count);
        if (row.status === "scheduled") assetCounts.scheduled += count;
        if (row.status === "published") assetCounts.published += count;
        if (row.status === "draft") assetCounts.drafts += count;
      }

      const experimentCounts = { running: 0, planned: 0, completed: 0 };
      for (const row of experimentRows) {
        const count = Number(row.count);
        if (row.status === "running") experimentCounts.running += count;
        if (row.status === "planned") experimentCounts.planned += count;
        if (row.status === "completed" || row.status === "won" || row.status === "lost" || row.status === "inconclusive") {
          experimentCounts.completed += count;
        }
      }

      const metrics = Object.fromEntries(
        MARKETING_METRIC_TYPES.map((metricType) => [metricType, 0]),
      ) as Record<MarketingMetricType, number>;
      for (const row of metricRows) {
        if (row.metricType in metrics) {
          metrics[row.metricType as MarketingMetricType] = Number(row.total ?? 0);
        }
      }

      return {
        companyId,
        campaigns: campaignCounts,
        assets: assetCounts,
        experiments: experimentCounts,
        metrics,
        recentInsights: insights as MarketingInsight[],
        upcomingCalendar: upcomingCalendar as MarketingContentAsset[],
      };
    },
  };
}

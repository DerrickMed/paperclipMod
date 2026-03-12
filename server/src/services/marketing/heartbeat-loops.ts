import { and, desc, eq, inArray, lte, ne, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { issues, marketingCampaigns, marketingContentAssets, marketingConversionMetrics } from "@paperclipai/db";
import { issueService } from "../issues.js";
import { logActivity } from "../activity-log.js";
import { logger } from "../../middleware/logger.js";
import type { heartbeatService } from "../heartbeat.js";
import { marketingActivationService } from "../marketing-activation.js";

type HeartbeatApi = ReturnType<typeof heartbeatService>;

const OPEN_STATUSES = ["backlog", "todo", "in_progress", "in_review", "blocked"] as const;

export function marketingHeartbeatLoopService(db: Db) {
  const work = issueService(db);
  const activation = marketingActivationService(db);

  async function hasOpenIssue(companyId: string, filters: { campaignId?: string | null; channelId?: string | null; workType: string }) {
    const conditions = [
      eq(issues.companyId, companyId),
      eq(issues.marketingWorkType, filters.workType),
      inArray(issues.status, [...OPEN_STATUSES]),
    ];
    if (filters.campaignId) conditions.push(eq(issues.marketingCampaignId, filters.campaignId));
    if (filters.channelId) conditions.push(eq(issues.marketingChannelId, filters.channelId));

    const row = await db
      .select({ count: sql<number>`count(*)` })
      .from(issues)
      .where(and(...conditions))
      .then((rows) => Number(rows[0]?.count ?? 0));
    return row > 0;
  }

  async function wakeAgent(heartbeat: HeartbeatApi, agentId: string, contextSnapshot: Record<string, unknown>) {
    try {
      await heartbeat.wakeup(agentId, {
        source: "automation",
        triggerDetail: "system",
        reason: "marketing_loop",
        requestedByActorType: "system",
        requestedByActorId: "marketing-heartbeat-loop",
        contextSnapshot,
      });
    } catch (err) {
      logger.warn({ err, agentId, contextSnapshot }, "failed to wake marketing agent");
    }
  }

  return {
    runDueMarketingAutomation: async (heartbeat: HeartbeatApi, now = new Date()) => {
      let createdIssues = 0;
      const activationCache = new Map<string, boolean>();
      const isActive = async (companyId: string) => {
        if (!activationCache.has(companyId)) {
          activationCache.set(companyId, await activation.isActive(companyId));
        }
        return activationCache.get(companyId) ?? false;
      };

      const activeCampaigns = await db
        .select()
        .from(marketingCampaigns)
        .where(and(ne(marketingCampaigns.status, "completed"), ne(marketingCampaigns.status, "cancelled")));

      for (const campaign of activeCampaigns) {
        if (!(await isActive(campaign.companyId))) continue;
        if (!campaign.leadAgentId) continue;
        const planningOpen = await hasOpenIssue(campaign.companyId, {
          campaignId: campaign.id,
          workType: "campaign_planning",
        });
        if (!planningOpen) {
          const issue = await work.create(campaign.companyId, {
            projectId: campaign.projectId,
            goalId: campaign.goalId,
            title: `Refresh marketing plan for ${campaign.name}`,
            description: `Review recent performance and reprioritize campaign work for ${campaign.objective}.`,
            status: "todo",
            assigneeAgentId: campaign.leadAgentId,
            marketingCampaignId: campaign.id,
            marketingWorkType: "campaign_planning",
          });
          createdIssues += 1;
          await logActivity(db, {
            companyId: campaign.companyId,
            actorType: "system",
            actorId: "marketing-heartbeat-loop",
            action: "marketing.loop_issue_created",
            entityType: "issue",
            entityId: issue.id,
            details: { campaignId: campaign.id, marketingWorkType: "campaign_planning" },
          });
          await wakeAgent(heartbeat, campaign.leadAgentId, {
            marketingCampaignId: campaign.id,
            marketingWorkType: "campaign_planning",
            source: "marketing.loop.plan_refresh",
          });
        }
      }

      const dueAssets = await db
        .select()
        .from(marketingContentAssets)
        .where(
          and(
            inArray(marketingContentAssets.status, ["approved", "scheduled"]),
            lte(marketingContentAssets.scheduledFor, now),
          ),
        )
        .orderBy(marketingContentAssets.scheduledFor);

      for (const asset of dueAssets) {
        if (!(await isActive(asset.companyId))) continue;
        if (!asset.ownerAgentId) continue;
        const distributionOpen = await hasOpenIssue(asset.companyId, {
          campaignId: asset.campaignId,
          channelId: asset.channelId,
          workType: "distribution",
        });
        if (distributionOpen) continue;
        const issue = await work.create(asset.companyId, {
          title: `Distribute content asset: ${asset.title}`,
          description: `Publish the scheduled asset and record the destination URL or post ID.`,
          status: "todo",
          assigneeAgentId: asset.ownerAgentId,
          marketingCampaignId: asset.campaignId,
          marketingChannelId: asset.channelId,
          marketingWorkType: "distribution",
        });
        createdIssues += 1;
        await logActivity(db, {
          companyId: asset.companyId,
          actorType: "system",
          actorId: "marketing-heartbeat-loop",
          action: "marketing.loop_issue_created",
          entityType: "issue",
          entityId: issue.id,
          details: { assetId: asset.id, marketingWorkType: "distribution" },
        });
        await wakeAgent(heartbeat, asset.ownerAgentId, {
          marketingCampaignId: asset.campaignId,
          marketingChannelId: asset.channelId,
          marketingWorkType: "distribution",
          source: "marketing.loop.distribution",
        });
      }

      const weakMetrics = await db
        .select()
        .from(marketingConversionMetrics)
        .where(
          and(
            inArray(marketingConversionMetrics.metricType, ["ctr", "cvr"]),
            lte(marketingConversionMetrics.metricValue, 1),
          ),
        )
        .orderBy(desc(marketingConversionMetrics.occurredAt))
        .limit(20);

      for (const metric of weakMetrics) {
        if (!(await isActive(metric.companyId))) continue;
        if (!metric.campaignId) continue;
        const campaign = activeCampaigns.find((row) => row.id === metric.campaignId);
        if (!campaign?.leadAgentId) continue;
        const experimentOpen = await hasOpenIssue(metric.companyId, {
          campaignId: metric.campaignId,
          workType: "experiment_design",
        });
        if (experimentOpen) continue;
        const issue = await work.create(metric.companyId, {
          projectId: campaign.projectId,
          goalId: campaign.goalId,
          title: `Design experiment for weak ${metric.metricType.toUpperCase()} in ${campaign.name}`,
          description: `The latest ${metric.metricType} reading was ${metric.metricValue}. Create a test plan to improve it.`,
          status: "todo",
          assigneeAgentId: campaign.leadAgentId,
          marketingCampaignId: campaign.id,
          marketingChannelId: metric.channelId,
          marketingExperimentId: metric.experimentId,
          marketingWorkType: "experiment_design",
        });
        createdIssues += 1;
        await logActivity(db, {
          companyId: metric.companyId,
          actorType: "system",
          actorId: "marketing-heartbeat-loop",
          action: "marketing.loop_issue_created",
          entityType: "issue",
          entityId: issue.id,
          details: { campaignId: campaign.id, marketingWorkType: "experiment_design" },
        });
        await wakeAgent(heartbeat, campaign.leadAgentId, {
          marketingCampaignId: campaign.id,
          marketingChannelId: metric.channelId,
          marketingExperimentId: metric.experimentId,
          marketingWorkType: "experiment_design",
          source: "marketing.loop.experiment",
        });
      }

      return { createdIssues };
    },
  };
}

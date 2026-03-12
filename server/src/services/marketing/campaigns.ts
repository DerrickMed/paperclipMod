import { asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { issues, marketingCampaigns, marketingChannels, marketingContentAssets } from "@paperclipai/db";
import { projectService } from "../projects.js";
import { issueService } from "../issues.js";
import { marketingContentService } from "./content.js";

function contentTypeForChannel(channelType: string) {
  switch (channelType) {
    case "blog":
    case "seo":
      return "blog_post" as const;
    case "newsletter":
      return "newsletter" as const;
    case "x":
    case "linkedin":
    case "reddit":
      return "social_post" as const;
    default:
      return "social_post" as const;
  }
}

export function marketingCampaignService(db: Db) {
  const projects = projectService(db);
  const work = issueService(db);
  const content = marketingContentService(db);

  return {
    list: async (companyId: string) => {
      const campaigns = await db
        .select()
        .from(marketingCampaigns)
        .where(eq(marketingCampaigns.companyId, companyId))
        .orderBy(asc(marketingCampaigns.name));

      if (campaigns.length === 0) return [];

      const campaignIds = campaigns.map((campaign) => campaign.id);
      const [taskCounts, assetCounts] = await Promise.all([
        db
          .select({
            campaignId: issues.marketingCampaignId,
            count: sql<number>`count(*)`,
          })
          .from(issues)
          .where(inArray(issues.marketingCampaignId, campaignIds))
          .groupBy(issues.marketingCampaignId),
        db
          .select({
            campaignId: marketingContentAssets.campaignId,
            count: sql<number>`count(*) FILTER (WHERE ${marketingContentAssets.status} = 'published')`,
          })
          .from(marketingContentAssets)
          .where(inArray(marketingContentAssets.campaignId, campaignIds))
          .groupBy(marketingContentAssets.campaignId),
      ]);

      const taskCountMap = new Map(taskCounts.map((row) => [row.campaignId, Number(row.count)]));
      const assetCountMap = new Map(assetCounts.map((row) => [row.campaignId, Number(row.count)]));

      return campaigns.map((campaign) => ({
        ...campaign,
        openTasks: taskCountMap.get(campaign.id) ?? 0,
        publishedAssets: assetCountMap.get(campaign.id) ?? 0,
      }));
    },

    getById: async (id: string) =>
      db
        .select()
        .from(marketingCampaigns)
        .where(eq(marketingCampaigns.id, id))
        .then((rows) => rows[0] ?? null),

    create: async (
      companyId: string,
      data: Omit<typeof marketingCampaigns.$inferInsert, "companyId"> & { createWorkflow?: boolean },
    ) => {
      const createWorkflow = data.createWorkflow !== false;
      let projectId = data.projectId ?? null;

      if (createWorkflow && !projectId) {
        const project = await projects.create(companyId, {
          goalId: data.goalId ?? null,
          name: data.name,
          description: data.brief ?? data.objective,
          status: "planned",
          leadAgentId: data.leadAgentId ?? null,
          targetDate: data.endDate ?? null,
        });
        projectId = project.id;
      }

      const campaign = await db
        .insert(marketingCampaigns)
        .values({
          ...data,
          companyId,
          projectId,
          updatedAt: new Date(),
        })
        .returning()
        .then((rows) => rows[0]!);

      if (!createWorkflow) {
        return campaign;
      }

      const selectedChannels =
        campaign.channelIds.length > 0
          ? await db
              .select()
              .from(marketingChannels)
              .where(inArray(marketingChannels.id, campaign.channelIds))
          : [];

      await work.create(companyId, {
        projectId: campaign.projectId,
        goalId: campaign.goalId,
        title: `Plan marketing campaign: ${campaign.name}`,
        description: [campaign.objective, campaign.brief].filter(Boolean).join("\n\n") || campaign.objective,
        status: campaign.leadAgentId ? "todo" : "backlog",
        assigneeAgentId: campaign.leadAgentId,
        marketingCampaignId: campaign.id,
        marketingWorkType: "campaign_planning",
      });

      await work.create(companyId, {
        projectId: campaign.projectId,
        goalId: campaign.goalId,
        title: `Define analytics baseline for ${campaign.name}`,
        description: `Establish baseline metrics and success criteria for ${campaign.objective}.`,
        status: campaign.leadAgentId ? "todo" : "backlog",
        assigneeAgentId: campaign.leadAgentId,
        marketingCampaignId: campaign.id,
        marketingWorkType: "analytics_review",
      });

      for (const [index, channel] of selectedChannels.entries()) {
        const scheduledFor = campaign.startDate
          ? new Date(`${campaign.startDate}T09:00:00.000Z`)
          : null;
        await content.create(companyId, {
          campaignId: campaign.id,
          channelId: channel.id,
          ownerAgentId: campaign.leadAgentId ?? null,
          title: `${campaign.name} / ${channel.name}`,
          summary: `Seed content slot for ${channel.name}.`,
          contentType: contentTypeForChannel(channel.type),
          status: "draft",
          scheduledFor: scheduledFor ? new Date(scheduledFor.getTime() + index * 24 * 60 * 60 * 1000) : null,
          metadata: { seededBy: "campaign.create" },
        });

        await work.create(companyId, {
          projectId: campaign.projectId,
          goalId: campaign.goalId,
          title: `Create ${channel.name} content for ${campaign.name}`,
          description: `Draft and tailor a ${channel.type} asset aligned to the campaign objective.`,
          status: "backlog",
          marketingCampaignId: campaign.id,
          marketingChannelId: channel.id,
          marketingWorkType: "content_brief",
        });
      }

      return campaign;
    },

    update: async (id: string, data: Partial<typeof marketingCampaigns.$inferInsert>) =>
      db
        .update(marketingCampaigns)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(marketingCampaigns.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),

    remove: async (id: string) =>
      db
        .delete(marketingCampaigns)
        .where(eq(marketingCampaigns.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),
  };
}

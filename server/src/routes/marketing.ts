import { Router, type Request } from "express";
import { desc, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import {
  marketingAudienceSegments,
  marketingCampaigns,
  marketingChannels,
  marketingContentAssets,
  marketingExperiments,
  marketingInsights,
} from "@paperclipai/db";
import {
  createAgentSkillSchema,
  createAgentHireSchema,
  exportAgentSkillsSchema,
  importAgentSkillsSchema,
  createMarketingAgentTemplateHireDraftSchema,
  createMarketingAudienceSegmentSchema,
  createMarketingCampaignSchema,
  createMarketingChannelSchema,
  createMarketingContentAssetSchema,
  createMarketingExperimentSchema,
  createMarketingInsightSchema,
  createMarketingMemoryDocumentSchema,
  createMarketingMetricSchema,
  executeMarketingToolSchema,
  createCustomApiDefinitionSchema,
  updateCustomApiDefinitionSchema,
  marketingMemorySearchSchema,
  replaceAgentSkillAssignmentsSchema,
  updateMarketingAudienceSegmentSchema,
  updateAgentSkillSchema,
  updateMarketingCampaignSchema,
  updateMarketingChannelSchema,
  updateMarketingContentAssetSchema,
  updateMarketingExperimentSchema,
} from "@paperclipai/shared";
import { validate } from "../middleware/validate.js";
import { logger } from "../middleware/logger.js";
import { forbidden } from "../errors.js";
import { assertCompanyAccess, getActorInfo } from "./authz.js";
import { heartbeatService } from "../services/heartbeat.js";
import { logActivity } from "../services/activity-log.js";
import { accessService, agentService, agentSkillService, createAgentHire as createAgentHireFlow } from "../services/index.js";
import { marketingAgentTemplateService } from "../services/marketing/agent-templates.js";
import { marketingAudienceSegmentService } from "../services/marketing/segments.js";
import { marketingCampaignService } from "../services/marketing/campaigns.js";
import { marketingChannelService } from "../services/marketing/channels.js";
import { marketingContentService } from "../services/marketing/content.js";
import { marketingExperimentService } from "../services/marketing/experiments.js";
import { marketingMemoryService } from "../services/marketing/memory.js";
import { marketingMetricsService } from "../services/marketing/metrics.js";
import { apiManagementService } from "../services/marketing/api-management.js";
import { customApiDefinitionsService } from "../services/marketing/custom-api-definitions.js";
import { MARKETING_TOOLS } from "../services/marketing/tools/index.js";
import { marketingAdSpendService } from "../services/marketing/ad-spend.js";
import { createMarketingAdSpendEventSchema } from "@paperclipai/shared";

export function marketingRoutes(db: Db) {
  const router = Router();
  const access = accessService(db);
  const agents = agentService(db);
  const skills = agentSkillService(db);
  const heartbeat = heartbeatService(db);
  const templates = marketingAgentTemplateService();
  const channels = marketingChannelService(db);
  const segments = marketingAudienceSegmentService(db);
  const campaigns = marketingCampaignService(db);
  const content = marketingContentService(db);
  const experiments = marketingExperimentService(db);
  const memory = marketingMemoryService(db);
  const metrics = marketingMetricsService(db);
  const apiManagement = apiManagementService(db);
  const customApis = customApiDefinitionsService(db);

  function canCreateAgents(agent: { role: string; permissions: Record<string, unknown> | null | undefined }) {
    if (!agent.permissions || typeof agent.permissions !== "object") return false;
    return agent.role === "ceo" || Boolean((agent.permissions as Record<string, unknown>).canCreateAgents);
  }

  async function assertCanReadTemplateHireDraft(req: Request, companyId: string) {
    assertCompanyAccess(req, companyId);
    if (req.actor.type === "board") {
      if (req.actor.source === "local_implicit" || req.actor.isInstanceAdmin) return;
      const allowed = await access.canUser(companyId, req.actor.userId, "agents:create");
      if (!allowed) {
        throw forbidden("Missing permission: agents:create");
      }
      return;
    }
    if (!req.actor.agentId) {
      throw forbidden("Agent authentication required");
    }
    const actorAgent = await agents.getById(req.actor.agentId);
    if (!actorAgent || actorAgent.companyId !== companyId) {
      throw forbidden("Agent key cannot access another company");
    }
    const allowedByGrant = await access.hasPermission(companyId, "agent", actorAgent.id, "agents:create");
    if (!allowedByGrant && !canCreateAgents(actorAgent)) {
      throw forbidden("Missing permission: can create agents");
    }
  }

  router.get("/companies/:companyId/marketing/overview", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await metrics.summary(companyId));
  });

  router.get("/companies/:companyId/marketing/agent-templates", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(templates.list());
  });

  router.get("/companies/:companyId/marketing/pods", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(templates.listPods());
  });

  router.post(
    "/companies/:companyId/marketing/agent-templates/:templateId/hire-draft",
    validate(createMarketingAgentTemplateHireDraftSchema),
    async (req, res) => {
      const companyId = req.params.companyId as string;
      const templateId = req.params.templateId as Parameters<typeof templates.createHireDraft>[0];
      await assertCanReadTemplateHireDraft(req, companyId);
      const companyAgents = await agents.list(companyId, { includeTerminated: true });
      const draft = templates.createHireDraft(templateId, {
        existingAgents: companyAgents.map((agent) => ({
          id: agent.id,
          name: agent.name,
          role: agent.role,
          status: agent.status,
          adapterType: agent.adapterType,
          adapterConfig:
            typeof agent.adapterConfig === "object" && agent.adapterConfig !== null && !Array.isArray(agent.adapterConfig)
              ? (agent.adapterConfig as Record<string, unknown>)
              : {},
          runtimeConfig:
            typeof agent.runtimeConfig === "object" && agent.runtimeConfig !== null && !Array.isArray(agent.runtimeConfig)
              ? (agent.runtimeConfig as Record<string, unknown>)
              : {},
        })),
        ...req.body,
      });
      if (!draft) {
        res.status(404).json({ error: "Marketing agent template not found" });
        return;
      }
      res.json(draft);
    },
  );

  router.post(
    "/companies/:companyId/marketing/pods/:podId/hire",
    validate(createMarketingAgentTemplateHireDraftSchema),
    async (req, res) => {
      const companyId = req.params.companyId as string;
      const podId = req.params.podId as Parameters<typeof templates.createPodHireDrafts>[0];
      await assertCanReadTemplateHireDraft(req, companyId);
      const actor = getActorInfo(req);
      const companyAgents = await agents.list(companyId, { includeTerminated: true });
      const drafts = templates.createPodHireDrafts(podId, {
        existingAgents: companyAgents.map((agent) => ({
          id: agent.id,
          name: agent.name,
          role: agent.role,
          status: agent.status,
          adapterType: agent.adapterType,
          adapterConfig:
            typeof agent.adapterConfig === "object" && agent.adapterConfig !== null && !Array.isArray(agent.adapterConfig)
              ? (agent.adapterConfig as Record<string, unknown>)
              : {},
          runtimeConfig:
            typeof agent.runtimeConfig === "object" && agent.runtimeConfig !== null && !Array.isArray(agent.runtimeConfig)
              ? (agent.runtimeConfig as Record<string, unknown>)
              : {},
        })),
        ...req.body,
      });
      if (!drafts) {
        res.status(404).json({ error: "Marketing pod not found" });
        return;
      }
      const results = [];
      for (const draft of drafts) {
        results.push(
          await createAgentHireFlow(db, {
            companyId,
            actor,
            hire: draft,
            strictSecretsMode: process.env.PAPERCLIP_SECRETS_STRICT_MODE === "true",
          }),
        );
      }
      res.status(201).json({
        podId,
        results,
      });
    },
  );

  router.get("/companies/:companyId/marketing/skills", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await skills.list(companyId));
  });

  router.post("/companies/:companyId/marketing/skills", validate(createAgentSkillSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    await assertCanReadTemplateHireDraft(req, companyId);
    const skill = await skills.create(companyId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "agent_skill.created",
      entityType: "agent_skill",
      entityId: skill.id,
      details: { slug: skill.slug, category: skill.category, source: skill.source },
    });
    res.status(201).json(skill);
  });

  router.post("/companies/:companyId/marketing/skills/import", validate(importAgentSkillsSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    await assertCanReadTemplateHireDraft(req, companyId);
    const imported = await skills.importMany(companyId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "agent_skill.imported",
      entityType: "company",
      entityId: companyId,
      details: { count: imported.length, skillIds: imported.map((skill) => skill.id) },
    });
    res.status(201).json(imported);
  });

  router.post("/companies/:companyId/marketing/skills/export", validate(exportAgentSkillsSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json({ files: await skills.exportMarkdown(companyId, req.body.skillIds) });
  });

  router.get("/agents/:agentId/skills", async (req, res) => {
    const agentId = req.params.agentId as string;
    const agent = await agents.getById(agentId);
    if (!agent) {
      res.status(404).json({ error: "Agent not found" });
      return;
    }
    assertCompanyAccess(req, agent.companyId);
    res.json(await skills.listAssignments(agent.companyId, agentId));
  });

  router.put("/agents/:agentId/skills", validate(replaceAgentSkillAssignmentsSchema), async (req, res) => {
    const agentId = req.params.agentId as string;
    const agent = await agents.getById(agentId);
    if (!agent) {
      res.status(404).json({ error: "Agent not found" });
      return;
    }
    await assertCanReadTemplateHireDraft(req, agent.companyId);
    const assignments = await skills.replaceAssignments(agent.companyId, agentId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: agent.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "agent_skill.assignments_updated",
      entityType: "agent",
      entityId: agentId,
      details: {
        enabledSkillIds: assignments.filter((skill) => skill.enabled).map((skill) => skill.id),
      },
    });
    res.json(assignments);
  });

  router.patch("/marketing/skills/:skillId", validate(updateAgentSkillSchema), async (req, res) => {
    const skillId = req.params.skillId as string;
    const existing = await skills.getById(skillId);
    if (!existing) {
      res.status(404).json({ error: "Agent skill not found" });
      return;
    }
    await assertCanReadTemplateHireDraft(req, existing.companyId);
    const skill = await skills.update(skillId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "agent_skill.updated",
      entityType: "agent_skill",
      entityId: skillId,
      details: req.body,
    });
    res.json(skill);
  });

  router.delete("/marketing/skills/:skillId", async (req, res) => {
    const skillId = req.params.skillId as string;
    const existing = await skills.getById(skillId);
    if (!existing) {
      res.status(404).json({ error: "Agent skill not found" });
      return;
    }
    await assertCanReadTemplateHireDraft(req, existing.companyId);
    await skills.remove(skillId);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "agent_skill.deleted",
      entityType: "agent_skill",
      entityId: skillId,
      details: { slug: existing.slug },
    });
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/marketing/channels", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await channels.list(companyId));
  });

  router.post("/companies/:companyId/marketing/channels", validate(createMarketingChannelSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const channel = await channels.create(companyId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.channel.created",
      entityType: "marketing_channel",
      entityId: channel.id,
      details: { name: channel.name, type: channel.type },
    });
    res.status(201).json(channel);
  });

  router.patch("/marketing/channels/:channelId", validate(updateMarketingChannelSchema), async (req, res) => {
    const channelId = req.params.channelId as string;
    const existing = await db
      .select()
      .from(marketingChannels)
      .where(eq(marketingChannels.id, channelId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing channel not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    const channel = await channels.update(channelId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.channel.updated",
      entityType: "marketing_channel",
      entityId: channelId,
      details: req.body,
    });
    res.json(channel);
  });

  router.delete("/marketing/channels/:channelId", async (req, res) => {
    const channelId = req.params.channelId as string;
    const existing = await db
      .select()
      .from(marketingChannels)
      .where(eq(marketingChannels.id, channelId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing channel not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    await channels.remove(channelId);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.channel.deleted",
      entityType: "marketing_channel",
      entityId: channelId,
      details: { name: existing.name },
    });
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/marketing/segments", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await segments.list(companyId));
  });

  router.post("/companies/:companyId/marketing/segments", validate(createMarketingAudienceSegmentSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const segment = await segments.create(companyId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.segment.created",
      entityType: "marketing_segment",
      entityId: segment.id,
      details: { name: segment.name },
    });
    res.status(201).json(segment);
  });

  router.patch("/marketing/segments/:segmentId", validate(updateMarketingAudienceSegmentSchema), async (req, res) => {
    const segmentId = req.params.segmentId as string;
    const existing = await db
      .select()
      .from(marketingAudienceSegments)
      .where(eq(marketingAudienceSegments.id, segmentId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing segment not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    const segment = await segments.update(segmentId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.segment.updated",
      entityType: "marketing_segment",
      entityId: segmentId,
      details: req.body,
    });
    res.json(segment);
  });

  router.delete("/marketing/segments/:segmentId", async (req, res) => {
    const segmentId = req.params.segmentId as string;
    const existing = await db
      .select()
      .from(marketingAudienceSegments)
      .where(eq(marketingAudienceSegments.id, segmentId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing segment not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    await segments.remove(segmentId);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.segment.deleted",
      entityType: "marketing_segment",
      entityId: segmentId,
      details: { name: existing.name },
    });
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/marketing/campaigns", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await campaigns.list(companyId));
  });

  router.get("/companies/:companyId/marketing/campaigns/:campaignId", async (req, res) => {
    const companyId = req.params.companyId as string;
    const campaignId = req.params.campaignId as string;
    assertCompanyAccess(req, companyId);
    const campaign = await campaigns.getById(campaignId);
    if (!campaign || campaign.companyId !== companyId) {
      res.status(404).json({ error: "Campaign not found" });
      return;
    }
    const list = await campaigns.list(companyId);
    const withCounts = list.find((c) => c.id === campaignId);
    res.json({
      ...campaign,
      openTasks: withCounts?.openTasks ?? 0,
      publishedAssets: withCounts?.publishedAssets ?? 0,
    });
  });

  router.post("/companies/:companyId/marketing/campaigns", validate(createMarketingCampaignSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const campaign = await campaigns.create(companyId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.campaign.created",
      entityType: "marketing_campaign",
      entityId: campaign.id,
      details: { name: campaign.name, objective: campaign.objective, status: campaign.status },
    });
    if (campaign.leadAgentId) {
      void heartbeat.wakeup(campaign.leadAgentId, {
        source: "automation",
        triggerDetail: "system",
        reason: "marketing_campaign_created",
        requestedByActorType: actor.actorType,
        requestedByActorId: actor.actorId,
        contextSnapshot: {
          marketingCampaignId: campaign.id,
          marketingWorkType: "campaign_planning",
          source: "marketing.campaign.create",
        },
      }).catch((err) => {
        logger.warn({ err, companyId, campaignId: campaign.id }, "failed to wake campaign lead after campaign creation");
      });
    }
    res.status(201).json(campaign);
  });

  router.patch("/marketing/campaigns/:campaignId", validate(updateMarketingCampaignSchema), async (req, res) => {
    const campaignId = req.params.campaignId as string;
    const existing = await db
      .select()
      .from(marketingCampaigns)
      .where(eq(marketingCampaigns.id, campaignId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing campaign not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    const campaign = await campaigns.update(campaignId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.campaign.updated",
      entityType: "marketing_campaign",
      entityId: campaignId,
      details: req.body,
    });
    res.json(campaign);
  });

  router.delete("/marketing/campaigns/:campaignId", async (req, res) => {
    const campaignId = req.params.campaignId as string;
    const existing = await db
      .select()
      .from(marketingCampaigns)
      .where(eq(marketingCampaigns.id, campaignId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing campaign not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    await campaigns.remove(campaignId);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.campaign.deleted",
      entityType: "marketing_campaign",
      entityId: campaignId,
      details: { name: existing.name },
    });
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/marketing/content-assets", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await content.list(companyId));
  });

  router.post("/companies/:companyId/marketing/content-assets", validate(createMarketingContentAssetSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);

    // Gate: agents cannot create content directly as approved/published
    const createStatus = req.body.status as string | undefined;
    if ((createStatus === "approved" || createStatus === "published") && req.actor.type !== "board") {
      res.status(403).json({
        error: "Agents cannot create content as approved or published. Create as draft and submit for board review.",
      });
      return;
    }

    // Gate: validate social post length — only block if creating as published/scheduled
    if (
      (createStatus === "published" || createStatus === "scheduled") &&
      req.body.contentType === "social_post" &&
      req.body.summary &&
      req.body.summary.length > 280
    ) {
      res.status(422).json({
        error: `Social post exceeds 280 characters (${req.body.summary.length} chars). Trim the content.`,
      });
      return;
    }

    const asset = await content.create(companyId, {
      ...req.body,
      scheduledFor: req.body.scheduledFor ? new Date(req.body.scheduledFor) : null,
      publishedAt: req.body.publishedAt ? new Date(req.body.publishedAt) : null,
    });
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.content_asset.created",
      entityType: "marketing_content_asset",
      entityId: asset.id,
      details: { title: asset.title, status: asset.status },
    });
    res.status(201).json(asset);
  });

  router.patch("/marketing/content-assets/:assetId", validate(updateMarketingContentAssetSchema), async (req, res) => {
    const assetId = req.params.assetId as string;
    const existing = await db
      .select()
      .from(marketingContentAssets)
      .where(eq(marketingContentAssets.id, assetId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing content asset not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    const newStatus = req.body.status as string | undefined;

    // Gate: only board can move to "approved"
    if (newStatus === "approved" && req.actor.type !== "board") {
      res.status(403).json({
        error: "Only the board can approve content. Submit for review (status: in_review) and wait for board approval.",
      });
      return;
    }

    // Gate: "published" requires prior "approved" status
    if (newStatus === "published" && existing.status !== "approved") {
      res.status(409).json({
        error: `Cannot publish: content must be approved first (current status: ${existing.status}). ` +
          "Flow: draft → in_review → approved (board only) → published.",
      });
      return;
    }

    // Gate: cannot publish before scheduled date
    if (newStatus === "published" && existing.scheduledFor) {
      const now = new Date();
      if (existing.scheduledFor > now) {
        res.status(409).json({
          error: `Cannot publish before scheduled date (${existing.scheduledFor.toISOString()}). ` +
            `Current time: ${now.toISOString()}.`,
        });
        return;
      }
    }

    // Gate: validate social post length — only block actual publishing, not approvals
    if (newStatus === "published" || newStatus === "scheduled") {
      const summaryUpdate = req.body.summary as string | undefined;
      const effectiveSummary = summaryUpdate ?? existing.summary;
      const effectiveType = (req.body.contentType as string | undefined) ?? existing.contentType;
      if (effectiveType === "social_post" && effectiveSummary && effectiveSummary.length > 280) {
        res.status(422).json({
          error: `Social post exceeds 280 characters (${effectiveSummary.length} chars). Trim the content before publishing.`,
        });
        return;
      }
    }

    const asset = await content.update(assetId, {
      ...req.body,
      scheduledFor: req.body.scheduledFor ? new Date(req.body.scheduledFor) : req.body.scheduledFor,
      publishedAt: req.body.publishedAt ? new Date(req.body.publishedAt) : req.body.publishedAt,
    });
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.content_asset.updated",
      entityType: "marketing_content_asset",
      entityId: assetId,
      details: req.body,
    });
    res.json(asset);
  });

  router.delete("/marketing/content-assets/:assetId", async (req, res) => {
    const assetId = req.params.assetId as string;
    const existing = await db
      .select()
      .from(marketingContentAssets)
      .where(eq(marketingContentAssets.id, assetId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing content asset not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    await content.remove(assetId);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.content_asset.deleted",
      entityType: "marketing_content_asset",
      entityId: assetId,
      details: { title: existing.title },
    });
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/marketing/calendar", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await content.upcoming(companyId));
  });

  router.get("/companies/:companyId/marketing/experiments", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await experiments.list(companyId));
  });

  router.post("/companies/:companyId/marketing/experiments", validate(createMarketingExperimentSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const experiment = await experiments.create(companyId, {
      ...req.body,
      startedAt: req.body.startedAt ? new Date(req.body.startedAt) : null,
      endedAt: req.body.endedAt ? new Date(req.body.endedAt) : null,
    });
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.experiment.created",
      entityType: "marketing_experiment",
      entityId: experiment.id,
      details: { successMetric: experiment.successMetric, status: experiment.status },
    });
    res.status(201).json(experiment);
  });

  router.patch("/marketing/experiments/:experimentId", validate(updateMarketingExperimentSchema), async (req, res) => {
    const experimentId = req.params.experimentId as string;
    const existing = await db
      .select()
      .from(marketingExperiments)
      .where(eq(marketingExperiments.id, experimentId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing experiment not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    const experiment = await experiments.update(experimentId, {
      ...req.body,
      startedAt: req.body.startedAt ? new Date(req.body.startedAt) : req.body.startedAt,
      endedAt: req.body.endedAt ? new Date(req.body.endedAt) : req.body.endedAt,
    });
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.experiment.updated",
      entityType: "marketing_experiment",
      entityId: experimentId,
      details: req.body,
    });
    res.json(experiment);
  });

  router.delete("/marketing/experiments/:experimentId", async (req, res) => {
    const experimentId = req.params.experimentId as string;
    const existing = await db
      .select()
      .from(marketingExperiments)
      .where(eq(marketingExperiments.id, experimentId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing experiment not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    await experiments.remove(experimentId);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.experiment.deleted",
      entityType: "marketing_experiment",
      entityId: experimentId,
      details: { hypothesis: existing.hypothesis },
    });
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/marketing/metrics", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await metrics.list(companyId));
  });

  router.post("/companies/:companyId/marketing/metrics", validate(createMarketingMetricSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const metric = await metrics.ingest(companyId, {
      ...req.body,
      occurredAt: new Date(req.body.occurredAt),
    });
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.metric.ingested",
      entityType: "marketing_metric",
      entityId: metric.id,
      details: { metricType: metric.metricType, metricValue: metric.metricValue },
    });
    res.status(201).json(metric);
  });

  router.get("/companies/:companyId/marketing/insights", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const rows = await db
      .select()
      .from(marketingInsights)
      .where(eq(marketingInsights.companyId, companyId))
      .orderBy(desc(marketingInsights.createdAt));
    res.json(rows);
  });

  router.post("/companies/:companyId/marketing/insights", validate(createMarketingInsightSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const insight = await db
      .insert(marketingInsights)
      .values({
        ...req.body,
        companyId,
        updatedAt: new Date(),
      })
      .returning()
      .then((rows) => rows[0]!);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.insight.created",
      entityType: "marketing_insight",
      entityId: insight.id,
      details: { type: insight.type, title: insight.title },
    });
    res.status(201).json(insight);
  });

  router.delete("/marketing/insights/:insightId", async (req, res) => {
    const insightId = req.params.insightId as string;
    const existing = await db
      .select()
      .from(marketingInsights)
      .where(eq(marketingInsights.id, insightId))
      .then((rows) => rows[0] ?? null);
    if (!existing) {
      res.status(404).json({ error: "Marketing insight not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    await db.delete(marketingInsights).where(eq(marketingInsights.id, insightId));
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.insight.deleted",
      entityType: "marketing_insight",
      entityId: insightId,
      details: { title: existing.title },
    });
    res.json({ ok: true });
  });

  router.get("/companies/:companyId/marketing/memory/documents", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await memory.list(companyId));
  });

  router.post("/companies/:companyId/marketing/memory/documents", validate(createMarketingMemoryDocumentSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const document = await memory.ingest(companyId, req.body);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.memory_document.created",
      entityType: "marketing_memory_document",
      entityId: document.id,
      details: { sourceType: document.sourceType, title: document.title },
    });
    res.status(201).json(document);
  });

  router.post("/companies/:companyId/marketing/memory/search", validate(marketingMemorySearchSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await memory.search(companyId, req.body));
  });

  router.delete("/marketing/memory/documents/:documentId", async (req, res) => {
    const documentId = req.params.documentId as string;
    const existing = await memory.getById(documentId);
    if (!existing) {
      res.status(404).json({ error: "Marketing memory document not found" });
      return;
    }
    assertCompanyAccess(req, existing.companyId);
    await memory.remove(documentId);
    const actor = getActorInfo(req);
    await logActivity(db, {
      companyId: existing.companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "marketing.memory_document.deleted",
      entityType: "marketing_memory_document",
      entityId: documentId,
      details: { title: existing.title },
    });
    res.json({ ok: true });
  });

  // API Management — configure external APIs for agent tools
  router.get("/companies/:companyId/marketing/apis", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await apiManagement.listApiStatus(companyId));
  });

  router.get("/companies/:companyId/marketing/tools", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    const statuses = await apiManagement.listApiStatus(companyId);
    const byApiId = new Map(statuses.map((s) => [s.api.id, s]));
    const tools = MARKETING_TOOLS.map((t) => ({
      id: t.id,
      label: t.label,
      configured: byApiId.get(t.id)?.configured ?? false,
    }));
    const customList = await customApis.list(companyId);
    for (const def of customList) {
      const apiId = `custom:${def.id}`;
      tools.push({
        id: apiId,
        label: def.label,
        configured: byApiId.get(apiId)?.configured ?? false,
      });
    }
    res.json(tools);
  });

  // Custom API definitions CRUD
  router.get("/companies/:companyId/marketing/custom-apis", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertCompanyAccess(req, companyId);
    res.json(await customApis.list(companyId));
  });

  router.post(
    "/companies/:companyId/marketing/custom-apis",
    validate(createCustomApiDefinitionSchema),
    async (req, res) => {
      const companyId = req.params.companyId as string;
      assertCompanyAccess(req, companyId);
      const actor = getActorInfo(req);
      const created = await customApis.create(companyId, req.body);
      await logActivity(db, {
        companyId,
        actorType: actor.actorType,
        actorId: actor.actorId,
        agentId: actor.agentId,
        action: "custom_api.created",
        entityType: "company_api_definition",
        entityId: created.id,
        details: { name: created.name, label: created.label },
      });
      res.status(201).json(created);
    }
  );

  router.patch(
    "/companies/:companyId/marketing/custom-apis/:id",
    validate(updateCustomApiDefinitionSchema),
    async (req, res) => {
      const companyId = req.params.companyId as string;
      const id = req.params.id as string;
      assertCompanyAccess(req, companyId);
      const actor = getActorInfo(req);
      const existing = await customApis.getById(id);
      if (!existing || existing.companyId !== companyId) {
        res.status(404).json({ error: "Custom API not found" });
        return;
      }
      const updated = await customApis.update(id, req.body);
      if (!updated) {
        res.status(404).json({ error: "Custom API not found" });
        return;
      }
      await logActivity(db, {
        companyId,
        actorType: actor.actorType,
        actorId: actor.actorId,
        agentId: actor.agentId,
        action: "custom_api.updated",
        entityType: "company_api_definition",
        entityId: id,
        details: { label: updated.label },
      });
      res.json(updated);
    }
  );

  router.delete("/companies/:companyId/marketing/custom-apis/:id", async (req, res) => {
    const companyId = req.params.companyId as string;
    const id = req.params.id as string;
    assertCompanyAccess(req, companyId);
    const actor = getActorInfo(req);
    const existing = await customApis.getById(id);
    if (!existing || existing.companyId !== companyId) {
      res.status(404).json({ error: "Custom API not found" });
      return;
    }
    await customApis.remove(id);
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      action: "custom_api.deleted",
      entityType: "company_api_definition",
      entityId: id,
      details: { name: existing.name },
    });
    res.json({ ok: true });
  });

  const PUBLISHING_TOOL_IDS = new Set([
    "twitter_x", "linkedin", "reddit", "youtube",
    "instagram", "tiktok", "pinterest", "sendgrid",
  ]);

  function isPublishAction(toolId: string, input: Record<string, unknown>): boolean {
    if (!PUBLISHING_TOOL_IDS.has(toolId)) return false;
    return "text" in input || "subject" in input || "title" in input || "message" in input;
  }

  router.post(
    "/companies/:companyId/marketing/tools/:toolId/execute",
    validate(executeMarketingToolSchema),
    async (req, res) => {
      const companyId = req.params.companyId as string;
      let toolId = req.params.toolId as string;
      let input = req.body.input as Record<string, unknown>;
      if (toolId.startsWith("custom:")) {
        const customApiId = toolId.slice(7);
        toolId = "custom_api";
        input = { ...input, customApiId };
      }
      assertCompanyAccess(req, companyId);
      const actor = getActorInfo(req);

      // Publishing gate: agents must link an approved content asset
      if (isPublishAction(toolId, input) && req.actor.type !== "board") {
        const contentAssetId = req.body.contentAssetId as string | undefined;
        if (!contentAssetId) {
          res.status(403).json({
            error: "Publishing requires a contentAssetId. Create a content asset, " +
              "submit it for review (status: in_review), and wait for board approval before publishing.",
          });
          return;
        }
        const asset = await db
          .select()
          .from(marketingContentAssets)
          .where(eq(marketingContentAssets.id, contentAssetId))
          .then((rows) => rows[0] ?? null);
        if (!asset || asset.companyId !== companyId) {
          res.status(404).json({ error: "Content asset not found" });
          return;
        }
        if (asset.status !== "approved") {
          res.status(403).json({
            error: `Content asset must be approved before publishing (current status: ${asset.status}). ` +
              "Submit for board review first.",
          });
          return;
        }
        if (asset.scheduledFor && asset.scheduledFor > new Date()) {
          res.status(409).json({
            error: `Cannot publish before scheduled date (${asset.scheduledFor.toISOString()}). ` +
              "Wait until the scheduled time.",
          });
          return;
        }
        // Validate social post length
        if (toolId === "twitter_x" && typeof input.text === "string" && input.text.length > 280) {
          res.status(422).json({
            error: `Tweet exceeds 280 characters (${input.text.length} chars). Trim the content.`,
          });
          return;
        }
      }

      try {
        const result = await apiManagement.executeTool(
          companyId,
          toolId,
          actor.agentId,
          input,
          {
            campaignId: req.body.campaignId ?? null,
            budgetCentsRemaining: req.body.budgetCentsRemaining ?? null,
          }
        );
        res.json(result);
      } catch (err) {
        logger.warn({ companyId, toolId, err }, "Marketing tool execution failed");
        res.status(422).json({
          error: err instanceof Error ? err.message : "Tool execution failed",
        });
      }
    }
  );

  // ── Ad Spend ──────────────────────────────────────────────────────
  const adSpend = marketingAdSpendService(db);

  router.get(
    "/companies/:companyId/marketing/ad-spend",
    async (req, res, next) => {
      try {
        const { companyId } = req.params;
        assertCompanyAccess(req, companyId);
        const rows = await adSpend.list(companyId, {
          platform: typeof req.query.platform === "string" ? req.query.platform : undefined,
          campaignId: typeof req.query.campaignId === "string" ? req.query.campaignId : undefined,
          from: typeof req.query.from === "string" ? req.query.from : undefined,
          to: typeof req.query.to === "string" ? req.query.to : undefined,
          limit: typeof req.query.limit === "string" ? Number(req.query.limit) : undefined,
        });
        res.json(rows);
      } catch (err) { next(err); }
    },
  );

  router.post(
    "/companies/:companyId/marketing/ad-spend",
    validate(createMarketingAdSpendEventSchema),
    async (req: Request<{ companyId: string }>, res, next) => {
      try {
        const { companyId } = req.params;
        assertCompanyAccess(req, companyId);
        const row = await adSpend.ingest(companyId, req.body);
        const actor = getActorInfo(req);
        await logActivity(db, {
          companyId,
          actorType: actor.actorType,
          actorId: actor.actorId,
          action: "marketing.ad_spend.ingest",
          entityType: "marketing_ad_spend_event",
          entityId: row.id,
          details: { platform: req.body.platform, spendCents: req.body.spendCents },
        });
        res.status(201).json(row);
      } catch (err) { next(err); }
    },
  );

  router.get(
    "/companies/:companyId/marketing/ad-spend/summary",
    async (req, res, next) => {
      try {
        const { companyId } = req.params;
        assertCompanyAccess(req, companyId);
        const result = await adSpend.summary(companyId, {
          from: typeof req.query.from === "string" ? req.query.from : undefined,
          to: typeof req.query.to === "string" ? req.query.to : undefined,
          campaignId: typeof req.query.campaignId === "string" ? req.query.campaignId : undefined,
        });
        res.json(result);
      } catch (err) { next(err); }
    },
  );

  return router;
}

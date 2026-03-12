import { z } from "zod";
import {
  AGENT_ICON_NAMES,
  AGENT_ROLES,
  MARKETING_AGENT_TEMPLATE_TYPES,
  MARKETING_POD_TEMPLATE_TYPES,
  MARKETING_CAMPAIGN_STATUSES,
  MARKETING_CHANNEL_TYPES,
  MARKETING_CONTENT_STATUSES,
  MARKETING_CONTENT_TYPES,
  MARKETING_EXPERIMENT_STATUSES,
  MARKETING_INSIGHT_TYPES,
  MARKETING_MEMORY_SOURCE_TYPES,
  MARKETING_METRIC_TYPES,
  MARKETING_WORK_TYPES,
} from "../constants.js";

export const createMarketingChannelSchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(MARKETING_CHANNEL_TYPES),
  description: z.string().optional().nullable(),
  config: z.record(z.unknown()).optional().default({}),
});

export const updateMarketingChannelSchema = createMarketingChannelSchema.partial();

export type CreateMarketingChannel = z.infer<typeof createMarketingChannelSchema>;
export type UpdateMarketingChannel = z.infer<typeof updateMarketingChannelSchema>;

export const createMarketingAudienceSegmentSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().optional().nullable(),
  persona: z.string().optional().nullable(),
  pains: z.array(z.string().trim().min(1)).optional().default([]),
  keywords: z.array(z.string().trim().min(1)).optional().default([]),
  channelPreferences: z.array(z.string().uuid()).optional().default([]),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export const updateMarketingAudienceSegmentSchema = createMarketingAudienceSegmentSchema.partial();

export type CreateMarketingAudienceSegment = z.infer<typeof createMarketingAudienceSegmentSchema>;
export type UpdateMarketingAudienceSegment = z.infer<typeof updateMarketingAudienceSegmentSchema>;

export const createMarketingCampaignSchema = z.object({
  projectId: z.string().uuid().optional().nullable(),
  goalId: z.string().uuid().optional().nullable(),
  leadAgentId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1),
  brief: z.string().optional().nullable(),
  objective: z.string().trim().min(1),
  status: z.enum(MARKETING_CAMPAIGN_STATUSES).optional().default("draft"),
  cadence: z.string().optional().nullable(),
  primaryMetric: z.enum(MARKETING_METRIC_TYPES).optional().nullable(),
  targetValue: z.number().optional().nullable(),
  budgetCents: z.number().int().nonnegative().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  channelIds: z.array(z.string().uuid()).optional().default([]),
  segmentIds: z.array(z.string().uuid()).optional().default([]),
  metadata: z.record(z.unknown()).optional().nullable(),
  createWorkflow: z.boolean().optional().default(true),
});

export const updateMarketingCampaignSchema = z.object({
  projectId: z.string().uuid().nullable(),
  goalId: z.string().uuid().nullable(),
  leadAgentId: z.string().uuid().nullable(),
  name: z.string().trim().min(1),
  brief: z.string().nullable(),
  objective: z.string().trim().min(1),
  status: z.enum(MARKETING_CAMPAIGN_STATUSES),
  cadence: z.string().nullable(),
  primaryMetric: z.enum(MARKETING_METRIC_TYPES).nullable(),
  targetValue: z.number().nullable(),
  budgetCents: z.number().int().nonnegative().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  channelIds: z.array(z.string().uuid()),
  segmentIds: z.array(z.string().uuid()),
  metadata: z.record(z.unknown()).nullable(),
}).partial();

export type CreateMarketingCampaign = z.infer<typeof createMarketingCampaignSchema>;
export type UpdateMarketingCampaign = z.infer<typeof updateMarketingCampaignSchema>;

function normalizeContentAssetInput(val: unknown) {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    const obj = { ...(val as Record<string, unknown>) };
    if ("body" in obj && !("summary" in obj)) {
      obj.summary = obj.body;
      delete obj.body;
    }
    if ("content" in obj && !("summary" in obj)) {
      obj.summary = obj.content;
      delete obj.content;
    }
    return obj;
  }
  return val;
}

const contentAssetBaseSchema = z.object({
  campaignId: z.string().uuid().optional().nullable(),
  channelId: z.string().uuid().optional().nullable(),
  assetId: z.string().uuid().optional().nullable(),
  sourceIssueId: z.string().uuid().optional().nullable(),
  ownerAgentId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(1),
  summary: z.string().optional().nullable(),
  contentType: z.enum(MARKETING_CONTENT_TYPES),
  status: z.enum(MARKETING_CONTENT_STATUSES).optional().default("draft"),
  scheduledFor: z.string().datetime().optional().nullable(),
  publishedAt: z.string().datetime().optional().nullable(),
  externalUrl: z.string().url().optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export const createMarketingContentAssetSchema = z.preprocess(
  normalizeContentAssetInput,
  contentAssetBaseSchema,
);

export const updateMarketingContentAssetSchema = z.preprocess(
  normalizeContentAssetInput,
  contentAssetBaseSchema.partial(),
);

export type CreateMarketingContentAsset = z.infer<typeof createMarketingContentAssetSchema>;
export type UpdateMarketingContentAsset = z.infer<typeof updateMarketingContentAssetSchema>;

export const createMarketingExperimentSchema = z.object({
  campaignId: z.string().uuid().optional().nullable(),
  channelId: z.string().uuid().optional().nullable(),
  segmentId: z.string().uuid().optional().nullable(),
  ownerAgentId: z.string().uuid().optional().nullable(),
  hypothesis: z.string().trim().min(1),
  status: z.enum(MARKETING_EXPERIMENT_STATUSES).optional().default("draft"),
  successMetric: z.enum(MARKETING_METRIC_TYPES),
  baselineValue: z.number().optional().nullable(),
  targetValue: z.number().optional().nullable(),
  summary: z.string().optional().nullable(),
  startedAt: z.string().datetime().optional().nullable(),
  endedAt: z.string().datetime().optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export const updateMarketingExperimentSchema = createMarketingExperimentSchema.partial();

export type CreateMarketingExperiment = z.infer<typeof createMarketingExperimentSchema>;
export type UpdateMarketingExperiment = z.infer<typeof updateMarketingExperimentSchema>;

export const createMarketingExperimentVariantSchema = z.object({
  experimentId: z.string().uuid(),
  name: z.string().trim().min(1),
  description: z.string().optional().nullable(),
  config: z.record(z.unknown()).optional().nullable(),
});

export type CreateMarketingExperimentVariant = z.infer<typeof createMarketingExperimentVariantSchema>;

export const createMarketingMetricSchema = z.object({
  campaignId: z.string().uuid().optional().nullable(),
  channelId: z.string().uuid().optional().nullable(),
  segmentId: z.string().uuid().optional().nullable(),
  experimentId: z.string().uuid().optional().nullable(),
  metricType: z.enum(MARKETING_METRIC_TYPES),
  metricValue: z.number(),
  source: z.string().optional().nullable(),
  occurredAt: z.string().datetime(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export type CreateMarketingMetric = z.infer<typeof createMarketingMetricSchema>;

function normalizeInsightInput(val: unknown) {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    const obj = { ...(val as Record<string, unknown>) };
    if ("insightType" in obj && !("type" in obj)) {
      obj.type = obj.insightType;
      delete obj.insightType;
    }
    return obj;
  }
  return val;
}

export const createMarketingInsightSchema = z.preprocess(
  normalizeInsightInput,
  z.object({
    campaignId: z.string().uuid().optional().nullable(),
    experimentId: z.string().uuid().optional().nullable(),
    sourceAgentId: z.string().uuid().optional().nullable(),
    type: z.enum(MARKETING_INSIGHT_TYPES),
    title: z.string().trim().min(1),
    summary: z.string().trim().min(1),
    metadata: z.record(z.unknown()).optional().nullable(),
  }),
);

export type CreateMarketingInsight = z.infer<typeof createMarketingInsightSchema>;

export const createMarketingMemoryDocumentSchema = z.object({
  sourceType: z.enum(MARKETING_MEMORY_SOURCE_TYPES),
  sourceId: z.string().optional().nullable(),
  title: z.string().trim().min(1),
  body: z.string().trim().min(1),
  metadata: z.record(z.unknown()).optional().nullable(),
  embedding: z.array(z.number()).optional(),
  model: z.string().optional().default("manual"),
});

export const marketingMemorySearchSchema = z.object({
  query: z.string().trim().min(1),
  sourceTypes: z.array(z.enum(MARKETING_MEMORY_SOURCE_TYPES)).optional(),
  limit: z.number().int().positive().max(25).optional().default(5),
  embedding: z.array(z.number()).optional(),
});

export type CreateMarketingMemoryDocument = z.infer<typeof createMarketingMemoryDocumentSchema>;
export type MarketingMemorySearch = z.infer<typeof marketingMemorySearchSchema>;

export const executeMarketingToolSchema = z.object({
  input: z.record(z.unknown()),
  campaignId: z.string().uuid().optional().nullable(),
  budgetCentsRemaining: z.number().int().min(0).optional().nullable(),
  contentAssetId: z.string().uuid().optional().nullable(),
});
export type ExecuteMarketingTool = z.infer<typeof executeMarketingToolSchema>;

export const createCustomApiDefinitionSchema = z.object({
  name: z.string().trim().min(1).max(64).regex(/^[a-z0-9_]+$/, "Use lowercase letters, numbers, underscores"),
  label: z.string().trim().min(1).max(128),
  description: z.string().trim().max(512).optional().nullable(),
  requiredSecretNames: z.array(z.string().trim().min(1).max(128)).min(1).max(20),
  baseUrl: z.string().url().optional().nullable(),
});
export type CreateCustomApiDefinition = z.infer<typeof createCustomApiDefinitionSchema>;

export const updateCustomApiDefinitionSchema = z.object({
  label: z.string().trim().min(1).max(128).optional(),
  description: z.string().trim().max(512).optional().nullable(),
  requiredSecretNames: z.array(z.string().trim().min(1).max(128)).min(1).max(20).optional(),
  baseUrl: z.string().url().optional().nullable(),
});
export type UpdateCustomApiDefinition = z.infer<typeof updateCustomApiDefinitionSchema>;

export const createMarketingAdSpendEventSchema = z.object({
  campaignId: z.string().uuid().optional().nullable(),
  channelId: z.string().uuid().optional().nullable(),
  agentId: z.string().uuid().optional().nullable(),
  platform: z.string().trim().min(1),
  externalCampaignId: z.string().optional().nullable(),
  spendCents: z.number().int().nonnegative(),
  impressions: z.number().int().nonnegative().optional().default(0),
  clicks: z.number().int().nonnegative().optional().default(0),
  conversions: z.number().int().nonnegative().optional().default(0),
  revenueAttrCents: z.number().int().nonnegative().optional().default(0),
  currency: z.string().length(3).optional().default("USD"),
  occurredAt: z.string().datetime(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export type CreateMarketingAdSpendEvent = z.infer<typeof createMarketingAdSpendEventSchema>;

export const marketingAgentTemplateSchema = z.object({
  id: z.enum(MARKETING_AGENT_TEMPLATE_TYPES),
  name: z.string(),
  responsibilities: z.array(z.string()),
  inputs: z.array(z.string()),
  outputs: z.array(z.string()),
  typicalTools: z.array(z.string()),
  delegationRules: z.array(z.string()),
  hireDefaults: z.object({
    suggestedName: z.string().trim().min(1),
    role: z.enum(AGENT_ROLES),
    title: z.string().trim().min(1),
    icon: z.enum(AGENT_ICON_NAMES).nullable(),
    reportsToRole: z.enum(AGENT_ROLES).nullable(),
    capabilities: z.string().trim().min(1),
    defaultSkillSlugs: z.array(z.string().trim().min(1)),
  }),
});

export const marketingPodTemplateSchema = z.object({
  id: z.enum(MARKETING_POD_TEMPLATE_TYPES),
  name: z.string(),
  description: z.string(),
  templateIds: z.array(z.enum(MARKETING_AGENT_TEMPLATE_TYPES)).min(1),
});

export const createMarketingAgentTemplateHireDraftSchema = z.object({
  name: z.string().trim().min(1).optional(),
  reportsTo: z.string().uuid().optional().nullable(),
  budgetMonthlyCents: z.number().int().nonnegative().optional(),
  sourceIssueId: z.string().uuid().optional().nullable(),
  sourceIssueIds: z.array(z.string().uuid()).optional(),
});

export const marketingTaskContextSchema = z.object({
  marketingCampaignId: z.string().uuid().optional().nullable(),
  marketingChannelId: z.string().uuid().optional().nullable(),
  marketingAudienceSegmentId: z.string().uuid().optional().nullable(),
  marketingExperimentId: z.string().uuid().optional().nullable(),
  marketingWorkType: z.enum(MARKETING_WORK_TYPES).optional().nullable(),
});

export type MarketingTaskContextInput = z.infer<typeof marketingTaskContextSchema>;
export type CreateMarketingAgentTemplateHireDraft = z.infer<typeof createMarketingAgentTemplateHireDraftSchema>;

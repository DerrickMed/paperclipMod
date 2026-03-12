import type {
  AgentIconName,
  AgentRole,
  MarketingAgentTemplateType,
  MarketingPodTemplateType,
  MarketingCampaignStatus,
  MarketingChannelType,
  MarketingContentStatus,
  MarketingContentType,
  MarketingExperimentStatus,
  MarketingInsightType,
  MarketingMemorySourceType,
  MarketingMetricType,
  MarketingWorkType,
} from "../constants.js";

export interface CompanyApiDefinition {
  id: string;
  companyId: string;
  name: string;
  label: string;
  description: string | null;
  requiredSecretNames: string[];
  baseUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingChannel {
  id: string;
  companyId: string;
  name: string;
  type: MarketingChannelType;
  description: string | null;
  config: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingAudienceSegment {
  id: string;
  companyId: string;
  name: string;
  description: string | null;
  persona: string | null;
  pains: string[];
  keywords: string[];
  channelPreferences: string[];
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingCampaign {
  id: string;
  companyId: string;
  projectId: string | null;
  goalId: string | null;
  leadAgentId: string | null;
  name: string;
  brief: string | null;
  objective: string;
  status: MarketingCampaignStatus;
  cadence: string | null;
  primaryMetric: MarketingMetricType | null;
  targetValue: number | null;
  budgetCents: number | null;
  startDate: string | null;
  endDate: string | null;
  channelIds: string[];
  segmentIds: string[];
  metadata: Record<string, unknown> | null;
  openTasks?: number;
  publishedAssets?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingContentAsset {
  id: string;
  companyId: string;
  campaignId: string | null;
  channelId: string | null;
  assetId: string | null;
  sourceIssueId: string | null;
  ownerAgentId: string | null;
  title: string;
  summary: string | null;
  contentType: MarketingContentType;
  status: MarketingContentStatus;
  scheduledFor: Date | null;
  publishedAt: Date | null;
  externalUrl: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingExperiment {
  id: string;
  companyId: string;
  campaignId: string | null;
  channelId: string | null;
  segmentId: string | null;
  ownerAgentId: string | null;
  hypothesis: string;
  status: MarketingExperimentStatus;
  successMetric: MarketingMetricType;
  baselineValue: number | null;
  targetValue: number | null;
  summary: string | null;
  startedAt: Date | null;
  endedAt: Date | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingExperimentVariant {
  id: string;
  companyId: string;
  experimentId: string;
  name: string;
  description: string | null;
  config: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingConversionMetric {
  id: string;
  companyId: string;
  campaignId: string | null;
  channelId: string | null;
  segmentId: string | null;
  experimentId: string | null;
  metricType: MarketingMetricType;
  metricValue: number;
  source: string | null;
  occurredAt: Date;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingInsight {
  id: string;
  companyId: string;
  campaignId: string | null;
  experimentId: string | null;
  sourceAgentId: string | null;
  type: MarketingInsightType;
  title: string;
  summary: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingMemoryDocument {
  id: string;
  companyId: string;
  sourceType: MarketingMemorySourceType;
  sourceId: string | null;
  title: string;
  body: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingMemoryEmbedding {
  id: string;
  companyId: string;
  documentId: string;
  model: string;
  dimensions: number;
  embedding: number[];
  createdAt: Date;
}

export interface MarketingMemorySearchResult {
  document: MarketingMemoryDocument;
  score: number;
}

export interface MarketingAgentTemplateHireDefaults {
  suggestedName: string;
  role: AgentRole;
  title: string;
  icon: AgentIconName | null;
  reportsToRole: AgentRole | null;
  capabilities: string;
  defaultSkillSlugs: string[];
}

export type MarketingModelTier = "heavy" | "medium" | "light";

export interface MarketingAgentTemplate {
  id: MarketingAgentTemplateType;
  name: string;
  responsibilities: string[];
  inputs: string[];
  outputs: string[];
  typicalTools: string[];
  delegationRules: string[];
  hireDefaults: MarketingAgentTemplateHireDefaults;
  recommendedModelTier: MarketingModelTier;
  preferredAdapterType: string | null;
}

export interface MarketingPodTemplate {
  id: MarketingPodTemplateType;
  name: string;
  description: string;
  templateIds: MarketingAgentTemplateType[];
}

export interface MarketingOverview {
  companyId: string;
  campaigns: {
    total: number;
    active: number;
    planned: number;
    completed: number;
  };
  assets: {
    scheduled: number;
    published: number;
    drafts: number;
  };
  experiments: {
    running: number;
    planned: number;
    completed: number;
  };
  metrics: Record<MarketingMetricType, number>;
  recentInsights: MarketingInsight[];
  upcomingCalendar: MarketingContentAsset[];
}

export interface MarketingAdSpendEvent {
  id: string;
  companyId: string;
  campaignId: string | null;
  channelId: string | null;
  agentId: string | null;
  platform: string;
  externalCampaignId: string | null;
  spendCents: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenueAttrCents: number;
  currency: string;
  occurredAt: Date;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MarketingAdSpendSummary {
  totalSpendCents: number;
  totalImpressions: number;
  totalClicks: number;
  totalConversions: number;
  totalRevenueAttrCents: number;
  roas: number | null;
  cpc: number | null;
  cpm: number | null;
  ctr: number | null;
  byPlatform: Array<{
    platform: string;
    spendCents: number;
    impressions: number;
    clicks: number;
    conversions: number;
  }>;
}

export interface MarketingCalendarEntry extends MarketingContentAsset {
  channel?: MarketingChannel | null;
  campaign?: MarketingCampaign | null;
}

export interface MarketingTaskContext {
  marketingCampaignId: string | null;
  marketingChannelId: string | null;
  marketingAudienceSegmentId: string | null;
  marketingExperimentId: string | null;
  marketingWorkType: MarketingWorkType | null;
}

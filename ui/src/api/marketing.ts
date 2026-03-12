import type {
  Agent,
  AgentSkill,
  AgentSkillMarkdownFile,
  AgentSkillWithAssignment,
  Approval,
  CreateAgentHire,
  CreateAgentSkill,
  CreateMarketingAgentTemplateHireDraft,
  CreateMarketingCampaign,
  CreateMarketingContentAsset,
  CreateMarketingExperiment,
  CreateMarketingMetric,
  ExportAgentSkills,
  ImportAgentSkills,
  MarketingAgentTemplate,
  MarketingAudienceSegment,
  MarketingCampaign,
  MarketingContentAsset,
  MarketingConversionMetric,
  MarketingExperiment,
  MarketingInsight,
  MarketingMemoryDocument,
  MarketingOverview,
  MarketingPodTemplate,
  ReplaceAgentSkillAssignments,
  UpdateAgentSkill,
  UpdateMarketingCampaign,
} from "@paperclipai/shared";
import { api } from "./client";

export interface MarketingPodHireResult {
  podId: string;
  results: Array<{
    agent: Agent;
    approval: Approval | null;
  }>;
}

export const marketingApi = {
  overview: (companyId: string) => api.get<MarketingOverview>(`/companies/${companyId}/marketing/overview`),
  agentTemplates: (companyId: string) =>
    api.get<MarketingAgentTemplate[]>(`/companies/${companyId}/marketing/agent-templates`),
  pods: (companyId: string) => api.get<MarketingPodTemplate[]>(`/companies/${companyId}/marketing/pods`),
  createTemplateHireDraft: (
    companyId: string,
    templateId: string,
    data: CreateMarketingAgentTemplateHireDraft = {},
  ) =>
    api.post<CreateAgentHire>(
      `/companies/${companyId}/marketing/agent-templates/${encodeURIComponent(templateId)}/hire-draft`,
      data,
    ),
  hirePod: (companyId: string, podId: string, data: CreateMarketingAgentTemplateHireDraft = {}) =>
    api.post<MarketingPodHireResult>(
      `/companies/${companyId}/marketing/pods/${encodeURIComponent(podId)}/hire`,
      data,
    ),
  skills: (companyId: string) => api.get<AgentSkill[]>(`/companies/${companyId}/marketing/skills`),
  createSkill: (companyId: string, data: CreateAgentSkill) =>
    api.post<AgentSkill>(`/companies/${companyId}/marketing/skills`, data),
  updateSkill: (skillId: string, data: UpdateAgentSkill) =>
    api.patch<AgentSkill>(`/marketing/skills/${encodeURIComponent(skillId)}`, data),
  deleteSkill: (skillId: string) =>
    api.delete<{ ok: true }>(`/marketing/skills/${encodeURIComponent(skillId)}`),
  importSkills: (companyId: string, data: ImportAgentSkills) =>
    api.post<AgentSkill[]>(`/companies/${companyId}/marketing/skills/import`, data),
  exportSkills: (companyId: string, data: ExportAgentSkills = {}) =>
    api.post<{ files: AgentSkillMarkdownFile[] }>(`/companies/${companyId}/marketing/skills/export`, data),
  agentSkills: (agentId: string) => api.get<AgentSkillWithAssignment[]>(`/agents/${encodeURIComponent(agentId)}/skills`),
  replaceAgentSkills: (agentId: string, data: ReplaceAgentSkillAssignments) =>
    api.put<AgentSkillWithAssignment[]>(`/agents/${encodeURIComponent(agentId)}/skills`, data),
  campaigns: (companyId: string) =>
    api.get<MarketingCampaign[]>(`/companies/${companyId}/marketing/campaigns`),
  campaign: (companyId: string, campaignId: string) =>
    api.get<MarketingCampaign>(`/companies/${companyId}/marketing/campaigns/${encodeURIComponent(campaignId)}`),
  createCampaign: (companyId: string, data: CreateMarketingCampaign) =>
    api.post<MarketingCampaign>(`/companies/${companyId}/marketing/campaigns`, data),
  updateCampaign: (campaignId: string, data: UpdateMarketingCampaign) =>
    api.patch<MarketingCampaign>(`/marketing/campaigns/${encodeURIComponent(campaignId)}`, data),
  deleteCampaign: (campaignId: string) =>
    api.delete<{ ok: true }>(`/marketing/campaigns/${encodeURIComponent(campaignId)}`),
  channels: (companyId: string) =>
    api.get<Array<{ id: string; name: string; type: string }>>(`/companies/${companyId}/marketing/channels`),
  deleteChannel: (channelId: string) =>
    api.delete<{ ok: true }>(`/marketing/channels/${encodeURIComponent(channelId)}`),
  segments: (companyId: string) =>
    api.get<MarketingAudienceSegment[]>(`/companies/${companyId}/marketing/segments`),
  deleteSegment: (segmentId: string) =>
    api.delete<{ ok: true }>(`/marketing/segments/${encodeURIComponent(segmentId)}`),
  contentAssets: (companyId: string) =>
    api.get<MarketingContentAsset[]>(`/companies/${companyId}/marketing/content-assets`),
  createContentAsset: (companyId: string, data: CreateMarketingContentAsset) =>
    api.post<MarketingContentAsset>(`/companies/${companyId}/marketing/content-assets`, data),
  updateContentAsset: (assetId: string, data: Record<string, unknown>) =>
    api.patch<MarketingContentAsset>(`/marketing/content-assets/${encodeURIComponent(assetId)}`, data),
  deleteContentAsset: (assetId: string) =>
    api.delete<{ ok: true }>(`/marketing/content-assets/${encodeURIComponent(assetId)}`),
  calendar: (companyId: string) =>
    api.get<MarketingContentAsset[]>(`/companies/${companyId}/marketing/calendar`),
  experiments: (companyId: string) =>
    api.get<MarketingExperiment[]>(`/companies/${companyId}/marketing/experiments`),
  createExperiment: (companyId: string, data: CreateMarketingExperiment) =>
    api.post<MarketingExperiment>(`/companies/${companyId}/marketing/experiments`, data),
  deleteExperiment: (experimentId: string) =>
    api.delete<{ ok: true }>(`/marketing/experiments/${encodeURIComponent(experimentId)}`),
  metrics: (companyId: string) =>
    api.get<MarketingConversionMetric[]>(`/companies/${companyId}/marketing/metrics`),
  createMetric: (companyId: string, data: CreateMarketingMetric) =>
    api.post<MarketingConversionMetric>(`/companies/${companyId}/marketing/metrics`, data),

  insights: (companyId: string) =>
    api.get<MarketingInsight[]>(`/companies/${companyId}/marketing/insights`),
  deleteInsight: (insightId: string) =>
    api.delete<{ ok: true }>(`/marketing/insights/${encodeURIComponent(insightId)}`),

  memoryDocuments: (companyId: string) =>
    api.get<MarketingMemoryDocument[]>(`/companies/${companyId}/marketing/memory/documents`),
  deleteMemoryDocument: (documentId: string) =>
    api.delete<{ ok: true }>(`/marketing/memory/documents/${encodeURIComponent(documentId)}`),

  // API Management — external APIs for agent tools
  apis: (companyId: string) =>
    api.get<MarketingApiStatus[]>(`/companies/${companyId}/marketing/apis`),
  tools: (companyId: string) =>
    api.get<MarketingToolStatus[]>(`/companies/${companyId}/marketing/tools`),
  customApis: (companyId: string) =>
    api.get<CompanyApiDefinition[]>(`/companies/${companyId}/marketing/custom-apis`),
  createCustomApi: (companyId: string, data: CreateCustomApiDefinition) =>
    api.post<CompanyApiDefinition>(`/companies/${companyId}/marketing/custom-apis`, data),
  updateCustomApi: (companyId: string, id: string, data: UpdateCustomApiDefinition) =>
    api.patch<CompanyApiDefinition>(`/companies/${companyId}/marketing/custom-apis/${encodeURIComponent(id)}`, data),
  deleteCustomApi: (companyId: string, id: string) =>
    api.delete<{ ok: true }>(`/companies/${companyId}/marketing/custom-apis/${encodeURIComponent(id)}`),
  executeTool: (
    companyId: string,
    toolId: string,
    data: {
      input: Record<string, unknown>;
      campaignId?: string | null;
      budgetCentsRemaining?: number | null;
      contentAssetId?: string | null;
    },
  ) =>
    api.post<unknown>(
      `/companies/${companyId}/marketing/tools/${encodeURIComponent(toolId)}/execute`,
      data,
    ),
};

export interface MarketingApiDefinition {
  id: string;
  label: string;
  description: string;
  requiredSecretNames: string[];
  docsUrl?: string;
  baseUrl?: string | null;
  isCustom?: boolean;
}

export interface CompanyApiDefinition {
  id: string;
  companyId: string;
  name: string;
  label: string;
  description: string | null;
  requiredSecretNames: string[];
  baseUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomApiDefinition {
  name: string;
  label: string;
  description?: string | null;
  requiredSecretNames: string[];
  baseUrl?: string | null;
}

export interface UpdateCustomApiDefinition {
  label?: string;
  description?: string | null;
  requiredSecretNames?: string[];
  baseUrl?: string | null;
}

export interface MarketingApiStatus {
  api: MarketingApiDefinition;
  configured: boolean;
  missingSecrets: string[];
  secretIds: Record<string, string>;
}

export interface MarketingToolStatus {
  id: string;
  label: string;
  configured: boolean;
}

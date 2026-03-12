import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const BASE_URL = "https://googleads.googleapis.com/v18";

export interface GoogleAdsListCampaignsInput {
  action: "list_campaigns";
  customerId: string;
  status?: "ENABLED" | "PAUSED" | "REMOVED" | null;
  limit?: number;
}

export interface GoogleAdsGetCampaignStatsInput {
  action: "campaign_stats";
  customerId: string;
  campaignId: string;
  dateRangeStart: string;
  dateRangeEnd: string;
}

export interface GoogleAdsCreateCampaignInput {
  action: "create_campaign";
  customerId: string;
  name: string;
  advertisingChannelType: "SEARCH" | "DISPLAY" | "VIDEO" | "SHOPPING" | "PERFORMANCE_MAX";
  budgetAmountMicros: number;
  biddingStrategy: "MAXIMIZE_CONVERSIONS" | "MAXIMIZE_CLICKS" | "TARGET_CPA" | "TARGET_ROAS" | "MANUAL_CPC";
  targetCpaMicros?: number | null;
  targetRoas?: number | null;
  startDate?: string | null;
  endDate?: string | null;
}

export interface GoogleAdsPauseCampaignInput {
  action: "pause_campaign" | "enable_campaign";
  customerId: string;
  campaignId: string;
}

export interface GoogleAdsSearchKeywordsInput {
  action: "keyword_ideas";
  customerId: string;
  keywords: string[];
  language?: string;
  locationIds?: string[];
  limit?: number;
}

export interface GoogleAdsCreateAdGroupInput {
  action: "create_ad_group";
  customerId: string;
  campaignId: string;
  name: string;
  cpcBidMicros?: number | null;
}

export interface GoogleAdsCreateAdInput {
  action: "create_responsive_search_ad";
  customerId: string;
  adGroupId: string;
  headlines: string[];
  descriptions: string[];
  finalUrls: string[];
  path1?: string | null;
  path2?: string | null;
}

export interface GoogleAdsAccountSummaryInput {
  action: "account_summary";
  customerId: string;
  dateRangeStart: string;
  dateRangeEnd: string;
}

type GoogleAdsInput =
  | GoogleAdsListCampaignsInput
  | GoogleAdsGetCampaignStatsInput
  | GoogleAdsCreateCampaignInput
  | GoogleAdsPauseCampaignInput
  | GoogleAdsSearchKeywordsInput
  | GoogleAdsCreateAdGroupInput
  | GoogleAdsCreateAdInput
  | GoogleAdsAccountSummaryInput;

function authHeaders(token: string, developerToken?: string, managerCustomerId?: string) {
  const h: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
  if (developerToken) h["developer-token"] = developerToken;
  if (managerCustomerId) h["login-customer-id"] = managerCustomerId.replace(/-/g, "");
  return h;
}

interface GoogleAdsAuth {
  token: string;
  developerToken?: string;
  managerCustomerId?: string;
}

function gaqlQuery(customerId: string, auth: GoogleAdsAuth, query: string) {
  const cleanId = customerId.replace(/-/g, "");
  return fetchJson<{ results?: unknown[] }>(
    `${BASE_URL}/customers/${cleanId}/googleAds:searchStream`,
    {
      method: "POST",
      headers: authHeaders(auth.token, auth.developerToken, auth.managerCustomerId),
      body: JSON.stringify({ query }),
    },
  );
}

async function listCampaigns(auth: GoogleAdsAuth, input: GoogleAdsListCampaignsInput) {
  const statusFilter = input.status ? `AND campaign.status = '${input.status}'` : "";
  const limit = Math.min(input.limit ?? 50, 200);
  const query = `
    SELECT campaign.id, campaign.name, campaign.status,
           campaign.advertising_channel_type, campaign_budget.amount_micros,
           metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions
    FROM campaign
    WHERE campaign.status != 'REMOVED' ${statusFilter}
    ORDER BY metrics.impressions DESC
    LIMIT ${limit}
  `;
  const data = await gaqlQuery(input.customerId, auth, query);
  return { campaigns: data.results ?? [] };
}

async function campaignStats(auth: GoogleAdsAuth, input: GoogleAdsGetCampaignStatsInput) {
  const query = `
    SELECT campaign.id, campaign.name,
           metrics.impressions, metrics.clicks, metrics.cost_micros,
           metrics.conversions, metrics.conversions_value,
           metrics.average_cpc, metrics.ctr, metrics.average_cpm,
           segments.date
    FROM campaign
    WHERE campaign.id = ${input.campaignId}
      AND segments.date BETWEEN '${input.dateRangeStart}' AND '${input.dateRangeEnd}'
    ORDER BY segments.date DESC
  `;
  const data = await gaqlQuery(input.customerId, auth, query);
  return { stats: data.results ?? [] };
}

async function createCampaign(auth: GoogleAdsAuth, input: GoogleAdsCreateCampaignInput) {
  const cleanId = input.customerId.replace(/-/g, "");
  const budgetRes = await fetchJson<{ results?: Array<{ resourceName?: string }> }>(
    `${BASE_URL}/customers/${cleanId}/campaignBudgets:mutate`,
    {
      method: "POST",
      headers: authHeaders(auth.token, auth.developerToken, auth.managerCustomerId),
      body: JSON.stringify({
        operations: [{
          create: {
            name: `${input.name} Budget`,
            amountMicros: String(input.budgetAmountMicros),
            deliveryMethod: "STANDARD",
          },
        }],
      }),
    },
  );
  const budgetResourceName = budgetRes.results?.[0]?.resourceName;
  if (!budgetResourceName) throw new Error("Failed to create campaign budget");

  const biddingConfig: Record<string, unknown> = {};
  switch (input.biddingStrategy) {
    case "MAXIMIZE_CONVERSIONS":
      biddingConfig.maximizeConversions = input.targetCpaMicros
        ? { targetCpaMicros: String(input.targetCpaMicros) } : {};
      break;
    case "MAXIMIZE_CLICKS":
      biddingConfig.maximizeClicks = {};
      break;
    case "TARGET_CPA":
      biddingConfig.targetCpa = { targetCpaMicros: String(input.targetCpaMicros ?? 0) };
      break;
    case "TARGET_ROAS":
      biddingConfig.targetRoas = { targetRoas: input.targetRoas ?? 1.0 };
      break;
    case "MANUAL_CPC":
      biddingConfig.manualCpc = { enhancedCpcEnabled: true };
      break;
  }

  const campaignRes = await fetchJson<{ results?: Array<{ resourceName?: string }> }>(
    `${BASE_URL}/customers/${cleanId}/campaigns:mutate`,
    {
      method: "POST",
      headers: authHeaders(auth.token, auth.developerToken, auth.managerCustomerId),
      body: JSON.stringify({
        operations: [{
          create: {
            name: input.name,
            advertisingChannelType: input.advertisingChannelType,
            status: "PAUSED",
            campaignBudget: budgetResourceName,
            startDate: input.startDate ?? undefined,
            endDate: input.endDate ?? undefined,
            ...biddingConfig,
          },
        }],
      }),
    },
  );

  return {
    created: true,
    campaignResourceName: campaignRes.results?.[0]?.resourceName ?? null,
    budgetResourceName,
  };
}

async function toggleCampaign(auth: GoogleAdsAuth, input: GoogleAdsPauseCampaignInput) {
  const cleanId = input.customerId.replace(/-/g, "");
  const status = input.action === "pause_campaign" ? "PAUSED" : "ENABLED";
  const resourceName = `customers/${cleanId}/campaigns/${input.campaignId}`;
  await fetchJson(
    `${BASE_URL}/customers/${cleanId}/campaigns:mutate`,
    {
      method: "POST",
      headers: authHeaders(auth.token, auth.developerToken, auth.managerCustomerId),
      body: JSON.stringify({
        operations: [{
          update: { resourceName, status },
          updateMask: "status",
        }],
      }),
    },
  );
  return { campaignId: input.campaignId, status };
}

async function keywordIdeas(auth: GoogleAdsAuth, input: GoogleAdsSearchKeywordsInput) {
  const cleanId = input.customerId.replace(/-/g, "");
  const limit = Math.min(input.limit ?? 20, 100);
  const body: Record<string, unknown> = {
    keywordSeed: { keywords: input.keywords },
    language: input.language ? `languageConstants/${input.language}` : "languageConstants/1000",
    pageSize: limit,
  };
  if (input.locationIds?.length) {
    body.geoTargetConstants = input.locationIds.map((id) => `geoTargetConstants/${id}`);
  }
  const data = await fetchJson<{ results?: unknown[] }>(
    `${BASE_URL}/customers/${cleanId}:generateKeywordIdeas`,
    { method: "POST", headers: authHeaders(auth.token, auth.developerToken, auth.managerCustomerId), body: JSON.stringify(body) },
  );
  return { keywords: data.results ?? [] };
}

async function createAdGroup(auth: GoogleAdsAuth, input: GoogleAdsCreateAdGroupInput) {
  const cleanId = input.customerId.replace(/-/g, "");
  const res = await fetchJson<{ results?: Array<{ resourceName?: string }> }>(
    `${BASE_URL}/customers/${cleanId}/adGroups:mutate`,
    {
      method: "POST",
      headers: authHeaders(auth.token, auth.developerToken, auth.managerCustomerId),
      body: JSON.stringify({
        operations: [{
          create: {
            name: input.name,
            campaign: `customers/${cleanId}/campaigns/${input.campaignId}`,
            status: "ENABLED",
            cpcBidMicros: input.cpcBidMicros ? String(input.cpcBidMicros) : undefined,
          },
        }],
      }),
    },
  );
  return { adGroupResourceName: res.results?.[0]?.resourceName ?? null };
}

async function createResponsiveSearchAd(auth: GoogleAdsAuth, input: GoogleAdsCreateAdInput) {
  const cleanId = input.customerId.replace(/-/g, "");
  const headlines = input.headlines.slice(0, 15).map((text) => ({ text }));
  const descriptions = input.descriptions.slice(0, 4).map((text) => ({ text }));
  const res = await fetchJson<{ results?: Array<{ resourceName?: string }> }>(
    `${BASE_URL}/customers/${cleanId}/adGroupAds:mutate`,
    {
      method: "POST",
      headers: authHeaders(auth.token, auth.developerToken, auth.managerCustomerId),
      body: JSON.stringify({
        operations: [{
          create: {
            adGroup: `customers/${cleanId}/adGroups/${input.adGroupId}`,
            status: "ENABLED",
            ad: {
              responsiveSearchAd: { headlines, descriptions, path1: input.path1, path2: input.path2 },
              finalUrls: input.finalUrls,
            },
          },
        }],
      }),
    },
  );
  return { adResourceName: res.results?.[0]?.resourceName ?? null };
}

async function accountSummary(auth: GoogleAdsAuth, input: GoogleAdsAccountSummaryInput) {
  const query = `
    SELECT metrics.impressions, metrics.clicks, metrics.cost_micros,
           metrics.conversions, metrics.conversions_value,
           metrics.average_cpc, metrics.ctr,
           segments.date
    FROM customer
    WHERE segments.date BETWEEN '${input.dateRangeStart}' AND '${input.dateRangeEnd}'
    ORDER BY segments.date DESC
  `;
  const data = await gaqlQuery(input.customerId, auth, query);
  return { summary: data.results ?? [] };
}

export const googleAdsTool: MarketingToolProvider<GoogleAdsInput> = {
  id: "google_ads",
  label: "Google Ads",
  async execute(context: MarketingToolContext, input: GoogleAdsInput) {
    const token = context.secrets?.["GOOGLE_ADS_ACCESS_TOKEN"];
    if (!token) {
      throw new Error("GOOGLE_ADS_ACCESS_TOKEN required. Add in Marketing → API Management.");
    }
    const auth: GoogleAdsAuth = {
      token,
      developerToken: context.secrets?.["GOOGLE_ADS_DEVELOPER_TOKEN"],
      managerCustomerId: context.secrets?.["GOOGLE_ADS_MANAGER_CUSTOMER_ID"],
    };

    switch (input.action) {
      case "list_campaigns":
        return listCampaigns(auth, input);
      case "campaign_stats":
        return campaignStats(auth, input);
      case "create_campaign":
        return createCampaign(auth, input);
      case "pause_campaign":
      case "enable_campaign":
        return toggleCampaign(auth, input);
      case "keyword_ideas":
        return keywordIdeas(auth, input);
      case "create_ad_group":
        return createAdGroup(auth, input);
      case "create_responsive_search_ad":
        return createResponsiveSearchAd(auth, input);
      case "account_summary":
        return accountSummary(auth, input);
      default:
        throw new Error(`Unknown Google Ads action: ${(input as { action: string }).action}`);
    }
  },
};

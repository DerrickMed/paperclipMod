import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const ADS_URL = "https://api.linkedin.com/rest";

export interface LinkedInAdsListCampaignsInput {
  action: "list_campaigns";
  adAccountId: string;
  status?: "ACTIVE" | "PAUSED" | "ARCHIVED" | "DRAFT";
  limit?: number;
}

export interface LinkedInAdsCreateCampaignInput {
  action: "create_campaign";
  adAccountId: string;
  name: string;
  objectiveType: "BRAND_AWARENESS" | "WEBSITE_VISITS" | "ENGAGEMENT" | "VIDEO_VIEWS" | "LEAD_GENERATION" | "WEBSITE_CONVERSIONS" | "JOB_APPLICANTS";
  type: "SPONSORED_UPDATES" | "SPONSORED_INMAILS" | "TEXT_AD" | "DYNAMIC";
  costType: "CPC" | "CPM" | "CPV";
  dailyBudgetCents: number;
  totalBudgetCents?: number;
  unitCostCents?: number;
  locale?: { country: string; language: string };
  runSchedule?: { start: number; end?: number };
}

export interface LinkedInAdsCampaignAnalyticsInput {
  action: "campaign_analytics";
  adAccountId: string;
  campaignIds: string[];
  dateRangeStart: string;
  dateRangeEnd: string;
  granularity?: "DAILY" | "MONTHLY" | "ALL";
}

export interface LinkedInAdsListCreativesInput {
  action: "list_creatives";
  campaignId: string;
  limit?: number;
}

export interface LinkedInAdsCreateLeadGenFormInput {
  action: "create_lead_gen_form";
  adAccountId: string;
  name: string;
  headline: string;
  description: string;
  privacyPolicyUrl: string;
  thankYouMessage: string;
  questions: Array<{
    predefinedField: string;
    required?: boolean;
  }>;
}

export interface LinkedInAdsListAudiencesInput {
  action: "list_audiences";
  adAccountId: string;
  limit?: number;
}

export interface LinkedInAdsToggleCampaignInput {
  action: "pause_campaign" | "enable_campaign";
  campaignId: string;
}

type LinkedInAdsInput =
  | LinkedInAdsListCampaignsInput
  | LinkedInAdsCreateCampaignInput
  | LinkedInAdsCampaignAnalyticsInput
  | LinkedInAdsListCreativesInput
  | LinkedInAdsCreateLeadGenFormInput
  | LinkedInAdsListAudiencesInput
  | LinkedInAdsToggleCampaignInput;

function headers(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "LinkedIn-Version": "202401",
    "X-Restli-Protocol-Version": "2.0.0",
  };
}

export const linkedInAdsTool: MarketingToolProvider<LinkedInAdsInput> = {
  id: "linkedin_ads",
  label: "LinkedIn Ads (Campaign Manager)",
  async execute(context: MarketingToolContext, input: LinkedInAdsInput) {
    const token = context.secrets?.["LINKEDIN_ADS_ACCESS_TOKEN"] ?? context.secrets?.["LINKEDIN_ACCESS_TOKEN"];
    if (!token) {
      throw new Error("LINKEDIN_ADS_ACCESS_TOKEN required. OAuth 2.0 token with rw_ads, r_ads_reporting scopes.");
    }

    switch (input.action) {
      case "list_campaigns": {
        const limit = Math.min(input.limit ?? 25, 100);
        const params = new URLSearchParams({
          q: "search",
          "search.account.values[0]": `urn:li:sponsoredAccount:${input.adAccountId}`,
          count: String(limit),
        });
        if (input.status) params.set("search.status.values[0]", input.status);
        return fetchJson(`${ADS_URL}/adCampaigns?${params}`, { headers: headers(token) });
      }

      case "create_campaign": {
        const body: Record<string, unknown> = {
          account: `urn:li:sponsoredAccount:${input.adAccountId}`,
          name: input.name,
          objectiveType: input.objectiveType,
          type: input.type,
          costType: input.costType,
          dailyBudget: { currencyCode: "USD", amount: String(input.dailyBudgetCents / 100) },
          status: "DRAFT",
        };
        if (input.totalBudgetCents) {
          body.totalBudget = { currencyCode: "USD", amount: String(input.totalBudgetCents / 100) };
        }
        if (input.unitCostCents) {
          body.unitCost = { currencyCode: "USD", amount: String(input.unitCostCents / 100) };
        }
        if (input.locale) body.locale = input.locale;
        if (input.runSchedule) body.runSchedule = input.runSchedule;
        return fetchJson(`${ADS_URL}/adCampaigns`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify(body),
        });
      }

      case "campaign_analytics": {
        const granularity = input.granularity ?? "DAILY";
        const campaignUrns = input.campaignIds.map((id) => `urn:li:sponsoredCampaign:${id}`);
        const params = new URLSearchParams({
          q: "analytics",
          dateRange: `(start:(year:${input.dateRangeStart.slice(0, 4)},month:${parseInt(input.dateRangeStart.slice(5, 7))},day:${parseInt(input.dateRangeStart.slice(8, 10))}),end:(year:${input.dateRangeEnd.slice(0, 4)},month:${parseInt(input.dateRangeEnd.slice(5, 7))},day:${parseInt(input.dateRangeEnd.slice(8, 10))}))`,
          timeGranularity: granularity,
          pivot: "CAMPAIGN",
        });
        campaignUrns.forEach((urn, i) => params.set(`campaigns[${i}]`, urn));
        return fetchJson(`${ADS_URL}/adAnalytics?${params}`, { headers: headers(token) });
      }

      case "list_creatives": {
        const limit = Math.min(input.limit ?? 25, 100);
        return fetchJson(
          `${ADS_URL}/adCreatives?q=search&search.campaign.values[0]=urn:li:sponsoredCampaign:${input.campaignId}&count=${limit}`,
          { headers: headers(token) },
        );
      }

      case "create_lead_gen_form": {
        const body: Record<string, unknown> = {
          account: `urn:li:sponsoredAccount:${input.adAccountId}`,
          name: input.name,
          headline: input.headline,
          description: input.description,
          privacyPolicyUrl: input.privacyPolicyUrl,
          thankYouMessage: { message: input.thankYouMessage },
          questions: input.questions.map((q) => ({
            predefinedField: q.predefinedField,
            required: q.required ?? true,
          })),
        };
        return fetchJson(`${ADS_URL}/leadForms`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify(body),
        });
      }

      case "list_audiences": {
        const limit = Math.min(input.limit ?? 25, 100);
        return fetchJson(
          `${ADS_URL}/dmpSegments?q=account&account=urn:li:sponsoredAccount:${input.adAccountId}&count=${limit}`,
          { headers: headers(token) },
        );
      }

      case "pause_campaign":
      case "enable_campaign": {
        const status = input.action === "pause_campaign" ? "PAUSED" : "ACTIVE";
        return fetchJson(`${ADS_URL}/adCampaigns/${input.campaignId}`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify({ patch: { $set: { status } } }),
        });
      }

      default:
        throw new Error(`Unknown LinkedIn Ads action: ${(input as { action: string }).action}`);
    }
  },
};

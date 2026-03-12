import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const GRAPH_URL = "https://graph.facebook.com/v21.0";

export interface MetaAdsListCampaignsInput {
  action: "list_campaigns";
  adAccountId: string;
  status?: "ACTIVE" | "PAUSED" | "ARCHIVED" | null;
  limit?: number;
}

export interface MetaAdsCampaignInsightsInput {
  action: "campaign_insights";
  campaignId: string;
  datePreset?: string;
  timeRangeStart?: string;
  timeRangeEnd?: string;
}

export interface MetaAdsCreateCampaignInput {
  action: "create_campaign";
  adAccountId: string;
  name: string;
  objective: "OUTCOME_TRAFFIC" | "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES" | "OUTCOME_AWARENESS";
  status?: "PAUSED" | "ACTIVE";
  dailyBudgetCents?: number;
  lifetimeBudgetCents?: number;
  specialAdCategories?: string[];
}

export interface MetaAdsCreateAdSetInput {
  action: "create_ad_set";
  adAccountId: string;
  campaignId: string;
  name: string;
  dailyBudgetCents?: number;
  billingEvent: "IMPRESSIONS" | "LINK_CLICKS" | "APP_INSTALLS";
  optimizationGoal: "LINK_CLICKS" | "IMPRESSIONS" | "REACH" | "LANDING_PAGE_VIEWS" | "CONVERSIONS" | "LEAD_GENERATION";
  bidAmountCents?: number | null;
  targeting: {
    ageMin?: number;
    ageMax?: number;
    genders?: number[];
    locales?: string[];
    geoLocations?: { countries?: string[]; cities?: Array<{ key: string }> };
    interests?: Array<{ id: string; name: string }>;
    customAudiences?: Array<{ id: string }>;
    lookalikeSpec?: { originId: string; ratio: number; country: string };
  };
  startTime?: string;
  endTime?: string;
}

export interface MetaAdsCreateAdInput {
  action: "create_ad";
  adAccountId: string;
  adSetId: string;
  name: string;
  creativeId?: string;
  creative?: {
    title: string;
    body: string;
    imageUrl?: string;
    videoId?: string;
    linkUrl: string;
    callToAction?: string;
    pageId: string;
  };
}

export interface MetaAdsPauseCampaignInput {
  action: "pause_campaign" | "enable_campaign";
  campaignId: string;
}

export interface MetaAdsListAudiencesInput {
  action: "list_custom_audiences";
  adAccountId: string;
  limit?: number;
}

export interface MetaAdsAccountInsightsInput {
  action: "account_insights";
  adAccountId: string;
  datePreset?: string;
  timeRangeStart?: string;
  timeRangeEnd?: string;
}

type MetaAdsInput =
  | MetaAdsListCampaignsInput
  | MetaAdsCampaignInsightsInput
  | MetaAdsCreateCampaignInput
  | MetaAdsCreateAdSetInput
  | MetaAdsCreateAdInput
  | MetaAdsPauseCampaignInput
  | MetaAdsListAudiencesInput
  | MetaAdsAccountInsightsInput;

function buildTimeRange(start?: string, end?: string) {
  if (start && end) return { time_range: { since: start, until: end } };
  return {};
}

export const metaAdsTool: MarketingToolProvider<MetaAdsInput> = {
  id: "meta_ads",
  label: "Meta Ads (Facebook + Instagram)",
  async execute(context: MarketingToolContext, input: MetaAdsInput) {
    const token = context.secrets?.["META_ADS_ACCESS_TOKEN"];
    if (!token) {
      throw new Error("META_ADS_ACCESS_TOKEN required. Add in Marketing → API Management.");
    }

    switch (input.action) {
      case "list_campaigns": {
        const acct = input.adAccountId.startsWith("act_") ? input.adAccountId : `act_${input.adAccountId}`;
        const limit = Math.min(input.limit ?? 25, 100);
        const fields = "id,name,status,objective,daily_budget,lifetime_budget,created_time";
        let url = `${GRAPH_URL}/${acct}/campaigns?fields=${fields}&limit=${limit}&access_token=${token}`;
        if (input.status) url += `&effective_status=["${input.status}"]`;
        return fetchJson(url);
      }

      case "campaign_insights": {
        const fields = "impressions,clicks,spend,reach,frequency,cpc,cpm,ctr,actions,cost_per_action_type,conversions";
        const params = new URLSearchParams({
          fields,
          access_token: token,
          ...(input.datePreset ? { date_preset: input.datePreset } : {}),
        });
        const tr = buildTimeRange(input.timeRangeStart, input.timeRangeEnd);
        if (tr.time_range) params.set("time_range", JSON.stringify(tr.time_range));
        return fetchJson(`${GRAPH_URL}/${input.campaignId}/insights?${params}`);
      }

      case "create_campaign": {
        const acct = input.adAccountId.startsWith("act_") ? input.adAccountId : `act_${input.adAccountId}`;
        const body: Record<string, unknown> = {
          name: input.name,
          objective: input.objective,
          status: input.status ?? "PAUSED",
          special_ad_categories: input.specialAdCategories ?? [],
          access_token: token,
        };
        if (input.dailyBudgetCents) body.daily_budget = input.dailyBudgetCents;
        if (input.lifetimeBudgetCents) body.lifetime_budget = input.lifetimeBudgetCents;
        return fetchJson(`${GRAPH_URL}/${acct}/campaigns`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }

      case "create_ad_set": {
        const acct = input.adAccountId.startsWith("act_") ? input.adAccountId : `act_${input.adAccountId}`;
        const targeting: Record<string, unknown> = {};
        if (input.targeting.ageMin) targeting.age_min = input.targeting.ageMin;
        if (input.targeting.ageMax) targeting.age_max = input.targeting.ageMax;
        if (input.targeting.genders) targeting.genders = input.targeting.genders;
        if (input.targeting.geoLocations) targeting.geo_locations = input.targeting.geoLocations;
        if (input.targeting.interests) targeting.flexible_spec = [{ interests: input.targeting.interests }];
        if (input.targeting.customAudiences) targeting.custom_audiences = input.targeting.customAudiences;
        if (input.targeting.locales) targeting.locales = input.targeting.locales;

        const body: Record<string, unknown> = {
          name: input.name,
          campaign_id: input.campaignId,
          billing_event: input.billingEvent,
          optimization_goal: input.optimizationGoal,
          targeting,
          status: "PAUSED",
          access_token: token,
        };
        if (input.dailyBudgetCents) body.daily_budget = input.dailyBudgetCents;
        if (input.bidAmountCents) body.bid_amount = input.bidAmountCents;
        if (input.startTime) body.start_time = input.startTime;
        if (input.endTime) body.end_time = input.endTime;
        return fetchJson(`${GRAPH_URL}/${acct}/adsets`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }

      case "create_ad": {
        const acct = input.adAccountId.startsWith("act_") ? input.adAccountId : `act_${input.adAccountId}`;
        const body: Record<string, unknown> = {
          name: input.name,
          adset_id: input.adSetId,
          status: "PAUSED",
          access_token: token,
        };
        if (input.creativeId) {
          body.creative = { creative_id: input.creativeId };
        } else if (input.creative) {
          body.creative = {
            object_story_spec: {
              page_id: input.creative.pageId,
              link_data: {
                message: input.creative.body,
                name: input.creative.title,
                link: input.creative.linkUrl,
                image_url: input.creative.imageUrl,
                video_id: input.creative.videoId,
                call_to_action: input.creative.callToAction
                  ? { type: input.creative.callToAction }
                  : undefined,
              },
            },
          };
        }
        return fetchJson(`${GRAPH_URL}/${acct}/ads`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }

      case "pause_campaign":
      case "enable_campaign": {
        const status = input.action === "pause_campaign" ? "PAUSED" : "ACTIVE";
        return fetchJson(`${GRAPH_URL}/${input.campaignId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, access_token: token }),
        });
      }

      case "list_custom_audiences": {
        const acct = input.adAccountId.startsWith("act_") ? input.adAccountId : `act_${input.adAccountId}`;
        const limit = Math.min(input.limit ?? 25, 100);
        return fetchJson(
          `${GRAPH_URL}/${acct}/customaudiences?fields=id,name,approximate_count,subtype&limit=${limit}&access_token=${token}`,
        );
      }

      case "account_insights": {
        const acct = input.adAccountId.startsWith("act_") ? input.adAccountId : `act_${input.adAccountId}`;
        const fields = "impressions,clicks,spend,reach,frequency,cpc,cpm,ctr,actions,cost_per_action_type";
        const params = new URLSearchParams({
          fields,
          access_token: token,
          ...(input.datePreset ? { date_preset: input.datePreset } : {}),
        });
        const tr = buildTimeRange(input.timeRangeStart, input.timeRangeEnd);
        if (tr.time_range) params.set("time_range", JSON.stringify(tr.time_range));
        return fetchJson(`${GRAPH_URL}/${acct}/insights?${params}`);
      }

      default:
        throw new Error(`Unknown Meta Ads action: ${(input as { action: string }).action}`);
    }
  },
};

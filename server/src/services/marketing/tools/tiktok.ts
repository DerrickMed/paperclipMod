import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const CONTENT_URL = "https://open.tiktokapis.com/v2";
const ADS_URL = "https://business-api.tiktok.com/open_api/v1.3";

export interface TikTokPublishVideoInput {
  action: "publish_video";
  videoUrl: string;
  title: string;
  privacyLevel?: "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "SELF_ONLY";
  disableComment?: boolean;
  disableDuet?: boolean;
  disableStitch?: boolean;
}

export interface TikTokGetVideoInsightsInput {
  action: "video_insights";
  videoIds: string[];
}

export interface TikTokGetAccountInfoInput {
  action: "account_info";
}

export interface TikTokAdsListCampaignsInput {
  action: "ads_list_campaigns";
  advertiserId: string;
  status?: string;
  limit?: number;
}

export interface TikTokAdsCreateCampaignInput {
  action: "ads_create_campaign";
  advertiserId: string;
  campaignName: string;
  objectiveType: "TRAFFIC" | "CONVERSIONS" | "APP_INSTALL" | "REACH" | "VIDEO_VIEWS" | "LEAD_GENERATION";
  budgetMode: "BUDGET_MODE_TOTAL" | "BUDGET_MODE_DAY" | "BUDGET_MODE_INFINITE";
  budget?: number;
}

export interface TikTokAdsCampaignStatsInput {
  action: "ads_campaign_stats";
  advertiserId: string;
  campaignIds: string[];
  startDate: string;
  endDate: string;
  metrics: string[];
}

export interface TikTokAdsCreateAdGroupInput {
  action: "ads_create_adgroup";
  advertiserId: string;
  campaignId: string;
  adgroupName: string;
  placements: string[];
  budgetMode: "BUDGET_MODE_TOTAL" | "BUDGET_MODE_DAY";
  budget: number;
  billingEvent: "CPC" | "CPM" | "CPV" | "OCPM";
  bidPrice?: number;
  schedule: { startTime: string; endTime?: string };
  targeting?: {
    ageGroups?: string[];
    genders?: string[];
    locations?: string[];
    languages?: string[];
    interests?: string[];
    operatingSystems?: string[];
  };
}

type TikTokInput =
  | TikTokPublishVideoInput
  | TikTokGetVideoInsightsInput
  | TikTokGetAccountInfoInput
  | TikTokAdsListCampaignsInput
  | TikTokAdsCreateCampaignInput
  | TikTokAdsCampaignStatsInput
  | TikTokAdsCreateAdGroupInput;

export const tiktokTool: MarketingToolProvider<TikTokInput> = {
  id: "tiktok",
  label: "TikTok (Content + Ads)",
  async execute(context: MarketingToolContext, input: TikTokInput) {
    const contentToken = context.secrets?.["TIKTOK_ACCESS_TOKEN"];
    const adsToken = context.secrets?.["TIKTOK_ADS_ACCESS_TOKEN"];

    switch (input.action) {
      case "publish_video": {
        if (!contentToken) throw new Error("TIKTOK_ACCESS_TOKEN required for content publishing.");
        const initRes = await fetchJson<{ data?: { publish_id?: string } }>(
          `${CONTENT_URL}/post/publish/video/init/`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${contentToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              post_info: {
                title: input.title,
                privacy_level: input.privacyLevel ?? "PUBLIC_TO_EVERYONE",
                disable_comment: input.disableComment ?? false,
                disable_duet: input.disableDuet ?? false,
                disable_stitch: input.disableStitch ?? false,
              },
              source_info: {
                source: "PULL_FROM_URL",
                video_url: input.videoUrl,
              },
            }),
          },
        );
        return { published: true, publishId: initRes.data?.publish_id ?? null };
      }

      case "video_insights": {
        if (!contentToken) throw new Error("TIKTOK_ACCESS_TOKEN required for video insights.");
        return fetchJson(`${CONTENT_URL}/video/query/`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${contentToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            filters: { video_ids: input.videoIds },
            fields: [
              "id", "title", "video_description", "duration",
              "like_count", "comment_count", "share_count", "view_count",
              "create_time",
            ],
          }),
        });
      }

      case "account_info": {
        if (!contentToken) throw new Error("TIKTOK_ACCESS_TOKEN required.");
        return fetchJson(`${CONTENT_URL}/user/info/`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${contentToken}`,
            "Content-Type": "application/json",
          },
        });
      }

      case "ads_list_campaigns": {
        if (!adsToken) throw new Error("TIKTOK_ADS_ACCESS_TOKEN required for ads management.");
        const listParams = new URLSearchParams({
          advertiser_id: input.advertiserId,
          page_size: String(Math.min(input.limit ?? 20, 100)),
        });
        if (input.status) listParams.set("primary_status", input.status);
        return fetchJson(`${ADS_URL}/campaign/get/?${listParams}`, {
          method: "GET",
          headers: { "Access-Token": adsToken, "Content-Type": "application/json" },
        });
      }

      case "ads_create_campaign": {
        if (!adsToken) throw new Error("TIKTOK_ADS_ACCESS_TOKEN required for ads management.");
        return fetchJson(`${ADS_URL}/campaign/create/`, {
          method: "POST",
          headers: { "Access-Token": adsToken, "Content-Type": "application/json" },
          body: JSON.stringify({
            advertiser_id: input.advertiserId,
            campaign_name: input.campaignName,
            objective_type: input.objectiveType,
            budget_mode: input.budgetMode,
            budget: input.budget,
          }),
        });
      }

      case "ads_campaign_stats": {
        if (!adsToken) throw new Error("TIKTOK_ADS_ACCESS_TOKEN required for ads management.");
        return fetchJson(`${ADS_URL}/report/integrated/get/`, {
          method: "POST",
          headers: { "Access-Token": adsToken, "Content-Type": "application/json" },
          body: JSON.stringify({
            advertiser_id: input.advertiserId,
            report_type: "BASIC",
            data_level: "AUCTION_CAMPAIGN",
            dimensions: ["campaign_id"],
            metrics: input.metrics,
            start_date: input.startDate,
            end_date: input.endDate,
            filters: [{
              field_name: "campaign_ids",
              filter_type: "IN",
              filter_value: JSON.stringify(input.campaignIds),
            }],
            page_size: 100,
          }),
        });
      }

      case "ads_create_adgroup": {
        if (!adsToken) throw new Error("TIKTOK_ADS_ACCESS_TOKEN required for ads management.");
        const body: Record<string, unknown> = {
          advertiser_id: input.advertiserId,
          campaign_id: input.campaignId,
          adgroup_name: input.adgroupName,
          placement_type: "PLACEMENT_TYPE_MANUAL",
          placements: input.placements,
          budget_mode: input.budgetMode,
          budget: input.budget,
          billing_event: input.billingEvent,
          schedule_type: "SCHEDULE_START_END",
          schedule_start_time: input.schedule.startTime,
        };
        if (input.schedule.endTime) body.schedule_end_time = input.schedule.endTime;
        if (input.bidPrice) body.bid_price = input.bidPrice;
        if (input.targeting) {
          const t = input.targeting;
          if (t.ageGroups) body.age_groups = t.ageGroups;
          if (t.genders) body.gender = t.genders;
          if (t.locations) body.location_ids = t.locations;
          if (t.languages) body.languages = t.languages;
          if (t.interests) body.interest_category_ids = t.interests;
          if (t.operatingSystems) body.operating_systems = t.operatingSystems;
        }
        return fetchJson(`${ADS_URL}/adgroup/create/`, {
          method: "POST",
          headers: { "Access-Token": adsToken, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }

      default:
        throw new Error(`Unknown TikTok action: ${(input as { action: string }).action}`);
    }
  },
};

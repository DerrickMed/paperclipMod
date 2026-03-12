import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const BASE_URL = "https://api.pinterest.com/v5";

export interface PinterestCreatePinInput {
  action: "create_pin";
  boardId: string;
  title?: string;
  description?: string;
  link?: string;
  mediaSource: {
    sourceType: "image_url" | "video_id";
    url?: string;
    videoId?: string;
    coverImageUrl?: string;
  };
  altText?: string;
}

export interface PinterestListBoardsInput {
  action: "list_boards";
  limit?: number;
}

export interface PinterestCreateBoardInput {
  action: "create_board";
  name: string;
  description?: string;
  privacy?: "PUBLIC" | "SECRET";
}

export interface PinterestSearchPinsInput {
  action: "search_pins";
  query: string;
  limit?: number;
}

export interface PinterestGetPinAnalyticsInput {
  action: "pin_analytics";
  pinId: string;
  startDate: string;
  endDate: string;
  metricTypes?: string[];
}

export interface PinterestGetAccountAnalyticsInput {
  action: "account_analytics";
  startDate: string;
  endDate: string;
  metricTypes?: string[];
}

export interface PinterestAdsListCampaignsInput {
  action: "ads_list_campaigns";
  adAccountId: string;
  limit?: number;
}

export interface PinterestAdsCreateCampaignInput {
  action: "ads_create_campaign";
  adAccountId: string;
  name: string;
  objectiveType: "AWARENESS" | "CONSIDERATION" | "VIDEO_VIEW" | "WEB_CONVERSION" | "CATALOG_SALES" | "SHOPPING";
  status: "ACTIVE" | "PAUSED";
  dailySpendCapMicro?: number;
  lifetimeSpendCapMicro?: number;
  startTime?: number;
  endTime?: number;
}

type PinterestInput =
  | PinterestCreatePinInput
  | PinterestListBoardsInput
  | PinterestCreateBoardInput
  | PinterestSearchPinsInput
  | PinterestGetPinAnalyticsInput
  | PinterestGetAccountAnalyticsInput
  | PinterestAdsListCampaignsInput
  | PinterestAdsCreateCampaignInput;

function headers(token: string) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

export const pinterestTool: MarketingToolProvider<PinterestInput> = {
  id: "pinterest",
  label: "Pinterest (Organic + Ads)",
  async execute(context: MarketingToolContext, input: PinterestInput) {
    const token = context.secrets?.["PINTEREST_ACCESS_TOKEN"];
    if (!token) {
      throw new Error("PINTEREST_ACCESS_TOKEN required. Add in Marketing → API Management.");
    }

    switch (input.action) {
      case "create_pin": {
        const body: Record<string, unknown> = { board_id: input.boardId };
        if (input.title) body.title = input.title;
        if (input.description) body.description = input.description;
        if (input.link) body.link = input.link;
        if (input.altText) body.alt_text = input.altText;
        if (input.mediaSource.sourceType === "image_url") {
          body.media_source = { source_type: "image_url", url: input.mediaSource.url };
        } else {
          body.media_source = {
            source_type: "video_id",
            video_id: input.mediaSource.videoId,
            cover_image_url: input.mediaSource.coverImageUrl,
          };
        }
        return fetchJson(`${BASE_URL}/pins`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify(body),
        });
      }

      case "list_boards": {
        const limit = Math.min(input.limit ?? 25, 250);
        return fetchJson(`${BASE_URL}/boards?page_size=${limit}`, { headers: headers(token) });
      }

      case "create_board": {
        return fetchJson(`${BASE_URL}/boards`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify({
            name: input.name,
            description: input.description,
            privacy: input.privacy ?? "PUBLIC",
          }),
        });
      }

      case "search_pins": {
        const limit = Math.min(input.limit ?? 25, 100);
        return fetchJson(
          `${BASE_URL}/search/pins?query=${encodeURIComponent(input.query)}&page_size=${limit}`,
          { headers: headers(token) },
        );
      }

      case "pin_analytics": {
        const metrics = (input.metricTypes ?? ["IMPRESSION", "SAVE", "PIN_CLICK", "OUTBOUND_CLICK"]).join(",");
        return fetchJson(
          `${BASE_URL}/pins/${input.pinId}/analytics?start_date=${input.startDate}&end_date=${input.endDate}&metric_types=${metrics}`,
          { headers: headers(token) },
        );
      }

      case "account_analytics": {
        const metrics = (input.metricTypes ?? [
          "IMPRESSION", "SAVE", "PIN_CLICK", "OUTBOUND_CLICK",
          "TOTAL_ENGAGEMENT", "ENGAGEMENT_RATE",
        ]).join(",");
        return fetchJson(
          `${BASE_URL}/user_account/analytics?start_date=${input.startDate}&end_date=${input.endDate}&metric_types=${metrics}`,
          { headers: headers(token) },
        );
      }

      case "ads_list_campaigns": {
        const limit = Math.min(input.limit ?? 25, 250);
        return fetchJson(
          `${BASE_URL}/ad_accounts/${input.adAccountId}/campaigns?page_size=${limit}`,
          { headers: headers(token) },
        );
      }

      case "ads_create_campaign": {
        const body: Record<string, unknown> = {
          ad_account_id: input.adAccountId,
          name: input.name,
          objective_type: input.objectiveType,
          status: input.status,
        };
        if (input.dailySpendCapMicro) body.daily_spend_cap = input.dailySpendCapMicro;
        if (input.lifetimeSpendCapMicro) body.lifetime_spend_cap = input.lifetimeSpendCapMicro;
        if (input.startTime) body.start_time = input.startTime;
        if (input.endTime) body.end_time = input.endTime;
        return fetchJson(`${BASE_URL}/ad_accounts/${input.adAccountId}/campaigns`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify(body),
        });
      }

      default:
        throw new Error(`Unknown Pinterest action: ${(input as { action: string }).action}`);
    }
  },
};

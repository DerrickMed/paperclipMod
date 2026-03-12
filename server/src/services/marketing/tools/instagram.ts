import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const GRAPH_URL = "https://graph.facebook.com/v21.0";

export interface InstagramPublishImageInput {
  action: "publish_image";
  igUserId: string;
  imageUrl: string;
  caption?: string;
  locationId?: string;
}

export interface InstagramPublishCarouselInput {
  action: "publish_carousel";
  igUserId: string;
  mediaItems: Array<{ imageUrl?: string; videoUrl?: string }>;
  caption?: string;
}

export interface InstagramPublishReelInput {
  action: "publish_reel";
  igUserId: string;
  videoUrl: string;
  caption?: string;
  coverUrl?: string;
  shareToFeed?: boolean;
}

export interface InstagramGetMediaInsightsInput {
  action: "media_insights";
  mediaId: string;
  metrics?: string[];
}

export interface InstagramGetAccountInsightsInput {
  action: "account_insights";
  igUserId: string;
  metrics?: string[];
  period?: "day" | "week" | "days_28" | "lifetime";
  since?: string;
  until?: string;
}

export interface InstagramSearchHashtagsInput {
  action: "search_hashtags";
  igUserId: string;
  query: string;
}

export interface InstagramGetRecentMediaInput {
  action: "recent_media";
  igUserId: string;
  limit?: number;
}

type InstagramInput =
  | InstagramPublishImageInput
  | InstagramPublishCarouselInput
  | InstagramPublishReelInput
  | InstagramGetMediaInsightsInput
  | InstagramGetAccountInsightsInput
  | InstagramSearchHashtagsInput
  | InstagramGetRecentMediaInput;

async function waitForContainer(token: string, containerId: string, maxWaitMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const res = await fetchJson<{ status_code?: string }>(
      `${GRAPH_URL}/${containerId}?fields=status_code&access_token=${token}`,
    );
    if (res.status_code === "FINISHED") return;
    if (res.status_code === "ERROR") throw new Error("Instagram media container processing failed");
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("Instagram media container processing timed out");
}

export const instagramTool: MarketingToolProvider<InstagramInput> = {
  id: "instagram",
  label: "Instagram (via Meta Graph API)",
  async execute(context: MarketingToolContext, input: InstagramInput) {
    const token = context.secrets?.["INSTAGRAM_ACCESS_TOKEN"] ?? context.secrets?.["META_ADS_ACCESS_TOKEN"];
    if (!token) {
      throw new Error("INSTAGRAM_ACCESS_TOKEN (or META_ADS_ACCESS_TOKEN) required. Add in Marketing → API Management.");
    }

    switch (input.action) {
      case "publish_image": {
        const container = await fetchJson<{ id?: string }>(
          `${GRAPH_URL}/${input.igUserId}/media`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image_url: input.imageUrl,
              caption: input.caption,
              location_id: input.locationId,
              access_token: token,
            }),
          },
        );
        if (!container.id) throw new Error("Failed to create Instagram media container");
        const pub = await fetchJson<{ id?: string }>(
          `${GRAPH_URL}/${input.igUserId}/media_publish`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ creation_id: container.id, access_token: token }),
          },
        );
        return { published: true, mediaId: pub.id ?? null };
      }

      case "publish_carousel": {
        const childIds: string[] = [];
        for (const item of input.mediaItems) {
          const body: Record<string, unknown> = {
            is_carousel_item: true,
            access_token: token,
          };
          if (item.imageUrl) body.image_url = item.imageUrl;
          if (item.videoUrl) {
            body.video_url = item.videoUrl;
            body.media_type = "VIDEO";
          }
          const child = await fetchJson<{ id?: string }>(
            `${GRAPH_URL}/${input.igUserId}/media`,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
          );
          if (!child.id) throw new Error("Failed to create carousel child container");
          if (item.videoUrl) await waitForContainer(token, child.id);
          childIds.push(child.id);
        }
        const container = await fetchJson<{ id?: string }>(
          `${GRAPH_URL}/${input.igUserId}/media`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              media_type: "CAROUSEL",
              children: childIds,
              caption: input.caption,
              access_token: token,
            }),
          },
        );
        if (!container.id) throw new Error("Failed to create carousel container");
        const pub = await fetchJson<{ id?: string }>(
          `${GRAPH_URL}/${input.igUserId}/media_publish`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ creation_id: container.id, access_token: token }),
          },
        );
        return { published: true, mediaId: pub.id ?? null };
      }

      case "publish_reel": {
        const container = await fetchJson<{ id?: string }>(
          `${GRAPH_URL}/${input.igUserId}/media`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              media_type: "REELS",
              video_url: input.videoUrl,
              caption: input.caption,
              cover_url: input.coverUrl,
              share_to_feed: input.shareToFeed ?? true,
              access_token: token,
            }),
          },
        );
        if (!container.id) throw new Error("Failed to create reel container");
        await waitForContainer(token, container.id);
        const pub = await fetchJson<{ id?: string }>(
          `${GRAPH_URL}/${input.igUserId}/media_publish`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ creation_id: container.id, access_token: token }),
          },
        );
        return { published: true, mediaId: pub.id ?? null };
      }

      case "media_insights": {
        const metrics = (input.metrics ?? ["impressions", "reach", "engagement", "saved", "video_views"]).join(",");
        return fetchJson(
          `${GRAPH_URL}/${input.mediaId}/insights?metric=${metrics}&access_token=${token}`,
        );
      }

      case "account_insights": {
        const metrics = (input.metrics ?? [
          "impressions", "reach", "follower_count", "profile_views",
          "website_clicks", "email_contacts",
        ]).join(",");
        const params = new URLSearchParams({
          metric: metrics,
          period: input.period ?? "day",
          access_token: token,
        });
        if (input.since) params.set("since", input.since);
        if (input.until) params.set("until", input.until);
        return fetchJson(`${GRAPH_URL}/${input.igUserId}/insights?${params}`);
      }

      case "search_hashtags": {
        const search = await fetchJson<{ data?: Array<{ id: string }> }>(
          `${GRAPH_URL}/ig_hashtag_search?q=${encodeURIComponent(input.query)}&user_id=${input.igUserId}&access_token=${token}`,
        );
        return { hashtags: search.data ?? [] };
      }

      case "recent_media": {
        const limit = Math.min(input.limit ?? 25, 100);
        const fields = "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count";
        return fetchJson(
          `${GRAPH_URL}/${input.igUserId}/media?fields=${fields}&limit=${limit}&access_token=${token}`,
        );
      }

      default:
        throw new Error(`Unknown Instagram action: ${(input as { action: string }).action}`);
    }
  },
};

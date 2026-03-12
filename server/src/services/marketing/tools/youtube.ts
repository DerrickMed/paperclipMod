import type { MarketingToolContext, MarketingToolProvider } from "./types.js";

export interface YouTubeSearchInput {
  query: string;
  maxResults?: number;
  channelId?: string | null;
}

export interface YouTubeSearchResult {
  query: string;
  videos: Array<{
    id: string;
    title: string;
    url: string;
    channelTitle: string;
    publishedAt: string;
    viewCount?: number;
  }>;
}

export const youtubeTool: MarketingToolProvider<
  YouTubeSearchInput,
  YouTubeSearchResult
> = {
  id: "youtube",
  label: "YouTube Data API",
  async execute(context: MarketingToolContext, input: YouTubeSearchInput) {
    const apiKey = context.secrets?.["YOUTUBE_API_KEY"];
    if (!apiKey) {
      throw new Error("YOUTUBE_API_KEY not configured. Add it in Marketing → API Management.");
    }

    const maxResults = Math.min(input.maxResults ?? 10, 50);
    const params = new URLSearchParams({
      part: "snippet",
      q: input.query,
      type: "video",
      maxResults: String(maxResults),
      key: apiKey,
    });
    if (input.channelId) params.set("channelId", input.channelId);

    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`YouTube API error (${res.status}): ${err}`);
    }

    const data = (await res.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          publishedAt?: string;
        };
      }>;
    };

    const videos = (data.items ?? []).map((item) => {
      const videoId = item.id?.videoId ?? "";
      return {
        id: videoId,
        title: item.snippet?.title ?? "",
        url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : "",
        channelTitle: item.snippet?.channelTitle ?? "",
        publishedAt: item.snippet?.publishedAt ?? "",
      };
    });

    return {
      query: input.query,
      videos,
    };
  },
};

import type { MarketingToolProvider } from "./types.js";
import { customApiTool } from "./custom-api.js";
import { googleAdsTool } from "./google-ads.js";
import { googleAnalyticsTool } from "./google-analytics.js";
import { googleSearchConsoleTool } from "./google-search-console.js";
import { instagramTool } from "./instagram.js";
import { linkedInTool } from "./linkedin.js";
import { linkedInAdsTool } from "./linkedin-ads.js";
import { metaAdsTool } from "./meta-ads.js";
import { nanobananaTool } from "./nanobanana.js";
import { pinterestTool } from "./pinterest.js";
import { redditTool } from "./reddit.js";
import { sendgridTool } from "./sendgrid.js";
import { tiktokTool } from "./tiktok.js";
import { twitterXTool } from "./twitter-x.js";
import { youtubeTool } from "./youtube.js";

export const MARKETING_TOOLS = [
  redditTool,
  youtubeTool,
  twitterXTool,
  linkedInTool,
  linkedInAdsTool,
  nanobananaTool,
  googleAdsTool,
  metaAdsTool,
  googleAnalyticsTool,
  googleSearchConsoleTool,
  sendgridTool,
  instagramTool,
  tiktokTool,
  pinterestTool,
  customApiTool,
] as unknown as MarketingToolProvider[];

export function getToolById(id: string): MarketingToolProvider | undefined {
  return MARKETING_TOOLS.find((t) => t.id === id);
}

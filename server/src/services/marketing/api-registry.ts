/**
 * Registry of external APIs that agents can use via marketing tools.
 * Each API defines required secret names; when all are configured, the tool is available.
 */
export interface ApiDefinition {
  id: string;
  label: string;
  description: string;
  /** Secret names required for this API. All must be configured to enable the tool. */
  requiredSecretNames: string[];
  /** Optional secret names for extended features (e.g. Reddit post needs username/password) */
  optionalSecretNames?: string[];
  /** Optional docs URL for getting API keys */
  docsUrl?: string;
}

export const MARKETING_API_REGISTRY: ApiDefinition[] = [
  {
    id: "reddit",
    label: "Reddit API",
    description: "Search posts, post to subreddits. For posting: add REDDIT_USERNAME, REDDIT_PASSWORD (script app).",
    requiredSecretNames: ["REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET"],
    optionalSecretNames: ["REDDIT_USERNAME", "REDDIT_PASSWORD"],
    docsUrl: "https://www.reddit.com/dev/api/",
  },
  {
    id: "youtube",
    label: "YouTube Data API",
    description: "Search videos, get channel stats, manage playlists.",
    requiredSecretNames: ["YOUTUBE_API_KEY"],
    docsUrl: "https://developers.google.com/youtube/v3",
  },
  {
    id: "twitter_x",
    label: "Twitter/X (via GetXAPI)",
    description: "Post tweets and search via GetXAPI proxy ($0.002/post, $0.001/search). Sign up at getxapi.com for free $0.10 credits. Auth token = your Twitter session cookie.",
    requiredSecretNames: ["GETXAPI_API_KEY", "GETXAPI_AUTH_TOKEN"],
    optionalSecretNames: ["TWITTER_CONSUMER_KEY", "TWITTER_CONSUMER_SECRET", "TWITTER_ACCESS_TOKEN", "TWITTER_ACCESS_SECRET", "TWITTER_BEARER_TOKEN"],
    docsUrl: "https://docs.getxapi.com/",
  },
  {
    id: "linkedin",
    label: "LinkedIn API",
    description: "Post updates to your LinkedIn profile. OAuth 2.0 token with w_member_social scope.",
    requiredSecretNames: ["LINKEDIN_ACCESS_TOKEN"],
    docsUrl: "https://developer.linkedin.com/",
  },
  {
    id: "nanobanana",
    label: "Nano Banana (Image & Video)",
    description:
      "Generate images (NanoBanana 2) and videos from text. Image: banana2api.com. Video: nanobananavideo.com. Add NANOBANANA_VIDEO_API_KEY for video.",
    requiredSecretNames: ["NANOBANANA_IMAGE_API_KEY"],
    optionalSecretNames: ["NANOBANANA_VIDEO_API_KEY"],
    docsUrl: "https://banana2api.com/docs",
  },
  {
    id: "google_ads",
    label: "Google Ads",
    description:
      "Manage Search, Display, Video, Shopping, and Performance Max campaigns. Create ad groups, responsive search ads, keyword targeting, bidding strategies. Pull campaign performance metrics and keyword ideas.",
    requiredSecretNames: ["GOOGLE_ADS_ACCESS_TOKEN"],
    optionalSecretNames: ["GOOGLE_ADS_DEVELOPER_TOKEN", "GOOGLE_ADS_MANAGER_CUSTOMER_ID"],
    docsUrl: "https://developers.google.com/google-ads/api/docs/start",
  },
  {
    id: "meta_ads",
    label: "Meta Ads (Facebook + Instagram)",
    description:
      "Create and manage Facebook/Instagram ad campaigns, ad sets, and ads. Audience targeting including custom audiences and lookalikes. Pull campaign insights, account-level metrics, and conversion data.",
    requiredSecretNames: ["META_ADS_ACCESS_TOKEN"],
    optionalSecretNames: ["META_ADS_APP_ID", "META_ADS_APP_SECRET"],
    docsUrl: "https://developers.facebook.com/docs/marketing-apis",
  },
  {
    id: "google_analytics",
    label: "Google Analytics 4",
    description:
      "Pull GA4 reports: sessions, traffic sources, top pages, audience demographics, conversions, real-time data. Use for measuring website performance and campaign attribution.",
    requiredSecretNames: ["GOOGLE_ANALYTICS_ACCESS_TOKEN"],
    optionalSecretNames: ["GOOGLE_ANALYTICS_PROPERTY_ID"],
    docsUrl: "https://developers.google.com/analytics/devguides/reporting/data/v1",
  },
  {
    id: "google_search_console",
    label: "Google Search Console",
    description:
      "Query search analytics: impressions, clicks, CTR, average position by query and page. List sites, inspect URLs, track SEO performance over time.",
    requiredSecretNames: ["GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN"],
    docsUrl: "https://developers.google.com/webmaster-tools/v1/api_reference_index",
  },
  {
    id: "sendgrid",
    label: "SendGrid (Email Marketing)",
    description:
      "Send transactional and marketing emails. Create single-send campaigns, manage contact lists, add subscribers. Pull delivery stats (opens, clicks, bounces, unsubscribes) and global email analytics.",
    requiredSecretNames: ["SENDGRID_API_KEY"],
    docsUrl: "https://docs.sendgrid.com/api-reference",
  },
  {
    id: "instagram",
    label: "Instagram (via Meta Graph API)",
    description:
      "Publish images, carousels, and Reels to Instagram Business accounts. Pull media insights (impressions, reach, engagement, saves) and account analytics. Search hashtags.",
    requiredSecretNames: ["INSTAGRAM_ACCESS_TOKEN"],
    optionalSecretNames: ["INSTAGRAM_BUSINESS_ACCOUNT_ID"],
    docsUrl: "https://developers.facebook.com/docs/instagram-platform",
  },
  {
    id: "tiktok",
    label: "TikTok (Content + Ads)",
    description:
      "Publish videos, get video insights and account info. TikTok Ads: create campaigns, ad groups with targeting (age, gender, location, interests), pull campaign stats. Requires separate tokens for content and ads.",
    requiredSecretNames: ["TIKTOK_ACCESS_TOKEN"],
    optionalSecretNames: ["TIKTOK_ADS_ACCESS_TOKEN", "TIKTOK_ADVERTISER_ID"],
    docsUrl: "https://developers.tiktok.com/doc/overview",
  },
  {
    id: "linkedin_ads",
    label: "LinkedIn Ads (Campaign Manager)",
    description:
      "Create Sponsored Content, InMail, Text, and Dynamic ad campaigns. Manage lead gen forms, audience segments, creatives. Pull campaign analytics with daily/monthly granularity. Requires ads-specific OAuth scopes.",
    requiredSecretNames: ["LINKEDIN_ADS_ACCESS_TOKEN"],
    optionalSecretNames: ["LINKEDIN_AD_ACCOUNT_ID"],
    docsUrl: "https://learn.microsoft.com/en-us/linkedin/marketing/",
  },
  {
    id: "pinterest",
    label: "Pinterest (Organic + Ads)",
    description:
      "Create pins and boards, search pins. Pull pin and account analytics. Pinterest Ads: create ad campaigns with objective targeting. Manage organic and paid presence on Pinterest.",
    requiredSecretNames: ["PINTEREST_ACCESS_TOKEN"],
    optionalSecretNames: ["PINTEREST_AD_ACCOUNT_ID"],
    docsUrl: "https://developers.pinterest.com/docs/api/v5/",
  },
];

export function getApiById(id: string): ApiDefinition | undefined {
  return MARKETING_API_REGISTRY.find((a) => a.id === id);
}

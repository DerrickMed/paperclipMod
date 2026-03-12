import { createHmac, randomBytes } from "node:crypto";
import type { MarketingToolContext, MarketingToolProvider } from "./types.js";

export interface TwitterXSearchInput {
  query: string;
  maxResults?: number;
}

export interface TwitterXPublishInput {
  text: string;
  mediaUrls?: string[];
  replyToTweetId?: string;
}

// ── GetXAPI (primary, cheap proxy) ──────────────────────────────────

async function postViaGetXAPI(
  apiKey: string,
  authToken: string,
  input: TwitterXPublishInput,
): Promise<{ accepted: boolean; tweetId: string | null; provider: "getxapi" }> {
  const body: Record<string, unknown> = {
    auth_token: authToken,
    text: input.text.slice(0, 280),
  };
  if (input.replyToTweetId) body.reply_to_tweet_id = input.replyToTweetId;
  if (input.mediaUrls?.length) body.media_urls = input.mediaUrls;

  const res = await fetch("https://api.getxapi.com/twitter/tweet/create", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GetXAPI tweet failed (${res.status}): ${err}`);
  }

  const data = (await res.json()) as { data?: { id?: string } };
  return { accepted: true, tweetId: data.data?.id ?? null, provider: "getxapi" };
}

async function searchViaGetXAPI(
  apiKey: string,
  query: string,
  maxResults: number,
): Promise<{ query: string; tweets: Array<{ id: string; text: string; authorId: string; createdAt: string }>; provider: "getxapi" }> {
  const params = new URLSearchParams({
    query,
    count: String(Math.min(maxResults, 20)),
  });

  const res = await fetch(
    `https://api.getxapi.com/twitter/tweet/advanced-search?${params.toString()}`,
    { headers: { Authorization: `Bearer ${apiKey}` } },
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GetXAPI search failed (${res.status}): ${err}`);
  }

  const data = (await res.json()) as {
    data?: {
      tweets?: Array<{
        id?: string;
        text?: string;
        author?: { id?: string; userName?: string };
        createdAt?: string;
      }>;
    };
  };

  const tweets = (data.data?.tweets ?? []).map((t) => ({
    id: t.id ?? "",
    text: t.text ?? "",
    authorId: t.author?.id ?? t.author?.userName ?? "",
    createdAt: t.createdAt ?? "",
  }));

  return { query, tweets, provider: "getxapi" };
}

// ── Official Twitter API v2 (fallback, OAuth 1.0a) ─────────────────

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function buildOAuthSignature(
  method: string,
  url: string,
  params: Record<string, string>,
  consumerSecret: string,
  tokenSecret: string,
): string {
  const sortedKeys = Object.keys(params).sort();
  const paramString = sortedKeys.map((k) => `${percentEncode(k)}=${percentEncode(params[k])}`).join("&");
  const baseString = `${method.toUpperCase()}&${percentEncode(url)}&${percentEncode(paramString)}`;
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  return createHmac("sha1", signingKey).update(baseString).digest("base64");
}

function buildOAuth1Header(
  method: string,
  url: string,
  apiKey: string,
  apiSecret: string,
  accessToken: string,
  accessSecret: string,
  extraParams: Record<string, string> = {},
): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: apiKey,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: accessToken,
    oauth_version: "1.0",
    ...extraParams,
  };

  const signature = buildOAuthSignature(method, url, oauthParams, apiSecret, accessSecret);
  oauthParams.oauth_signature = signature;

  const headerParts = Object.keys(oauthParams)
    .filter((k) => k.startsWith("oauth_"))
    .sort()
    .map((k) => `${percentEncode(k)}="${percentEncode(oauthParams[k])}"`)
    .join(", ");

  return `OAuth ${headerParts}`;
}

async function postViaOfficialAPI(
  consumerKey: string,
  consumerSecret: string,
  accessToken: string,
  accessSecret: string,
  text: string,
): Promise<{ accepted: boolean; tweetId: string | null; provider: "official" }> {
  const url = "https://api.twitter.com/2/tweets";
  const authHeader = buildOAuth1Header("POST", url, consumerKey, consumerSecret, accessToken, accessSecret);

  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: authHeader, "Content-Type": "application/json" },
    body: JSON.stringify({ text: text.slice(0, 280) }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Twitter official API post failed (${res.status}): ${err}`);
  }

  const data = (await res.json()) as { data?: { id?: string } };
  return { accepted: true, tweetId: data.data?.id ?? null, provider: "official" };
}

async function searchViaOfficialAPI(
  bearerToken: string,
  query: string,
  maxResults: number,
): Promise<{ query: string; tweets: Array<{ id: string; text: string; authorId: string; createdAt: string }>; provider: "official" }> {
  const params = new URLSearchParams({
    query,
    max_results: String(Math.min(maxResults, 100)),
    "tweet.fields": "created_at,author_id",
  });

  const res = await fetch(
    `https://api.twitter.com/2/tweets/search/recent?${params.toString()}`,
    { headers: { Authorization: `Bearer ${bearerToken}` } },
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Twitter official search failed (${res.status}): ${err}`);
  }

  const data = (await res.json()) as {
    data?: Array<{ id?: string; text?: string; author_id?: string; created_at?: string }>;
  };

  const tweets = (data.data ?? []).map((t) => ({
    id: t.id ?? "",
    text: t.text ?? "",
    authorId: t.author_id ?? "",
    createdAt: t.created_at ?? "",
  }));

  return { query, tweets, provider: "official" };
}

// ── Combined tool ───────────────────────────────────────────────────

export const twitterXTool: MarketingToolProvider<
  TwitterXSearchInput | TwitterXPublishInput,
  | { query: string; tweets: Array<{ id: string; text: string; authorId: string; createdAt: string }>; provider: string }
  | { accepted: boolean; tweetId: string | null; provider: string }
> = {
  id: "twitter_x",
  label: "Twitter/X API",
  async execute(context: MarketingToolContext, input: TwitterXSearchInput | TwitterXPublishInput) {
    const secrets = context.secrets ?? {};
    const getxApiKey = secrets["GETXAPI_API_KEY"];
    const getxAuthToken = secrets["GETXAPI_AUTH_TOKEN"];
    const hasGetXAPI = !!getxApiKey && !!getxAuthToken;

    const consumerKey = secrets["TWITTER_CONSUMER_KEY"];
    const consumerSecret = secrets["TWITTER_CONSUMER_SECRET"];
    const accessToken = secrets["TWITTER_ACCESS_TOKEN"];
    const accessSecret = secrets["TWITTER_ACCESS_SECRET"];
    const bearerToken = secrets["TWITTER_BEARER_TOKEN"];
    const hasOfficialWrite = !!consumerKey && !!consumerSecret && !!accessToken && !!accessSecret;
    const hasOfficialRead = !!bearerToken;

    // ── PUBLISH ─────────────────────────────────────────────────────
    if ("text" in input && input.text) {
      const publishInput = input as TwitterXPublishInput;

      if (hasGetXAPI) {
        return postViaGetXAPI(getxApiKey, getxAuthToken, publishInput);
      }

      if (hasOfficialWrite) {
        try {
          return await postViaOfficialAPI(consumerKey, consumerSecret, accessToken, accessSecret, publishInput.text);
        } catch (err) {
          if (err instanceof Error && err.message.includes("402")) {
            throw new Error(
              "Twitter official API returned 402 (credits depleted). " +
              "Configure GETXAPI_API_KEY + GETXAPI_AUTH_TOKEN for cheap posting via GetXAPI ($0.002/post). " +
              "Sign up at getxapi.com for free $0.10 credits.",
            );
          }
          throw err;
        }
      }

      throw new Error(
        "No Twitter posting credentials configured. Add GETXAPI_API_KEY + GETXAPI_AUTH_TOKEN (recommended, $0.002/post) " +
        "or TWITTER_CONSUMER_KEY/SECRET + ACCESS_TOKEN/SECRET (official API, $0.01/post). " +
        "GetXAPI: sign up at getxapi.com, free $0.10 credits.",
      );
    }

    // ── SEARCH ──────────────────────────────────────────────────────
    const searchInput = input as TwitterXSearchInput;
    const maxResults = Math.min(searchInput.maxResults ?? 10, 100);

    if (hasGetXAPI) {
      return searchViaGetXAPI(getxApiKey, searchInput.query, maxResults);
    }

    if (hasOfficialRead) {
      return searchViaOfficialAPI(bearerToken, searchInput.query, maxResults);
    }

    throw new Error(
      "No Twitter search credentials configured. Add GETXAPI_API_KEY + GETXAPI_AUTH_TOKEN (recommended, $0.001/search) " +
      "or TWITTER_BEARER_TOKEN (official API). GetXAPI: sign up at getxapi.com.",
    );
  },
};

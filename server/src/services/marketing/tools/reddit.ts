import type { MarketingToolContext, MarketingToolProvider } from "./types.js";

export interface RedditSearchInput {
  query: string;
  subreddit?: string | null;
  limit?: number;
}

export interface RedditPostInput {
  kind: "link" | "self";
  subreddit: string;
  title: string;
  url?: string | null;
  text?: string | null;
}

async function getRedditToken(
  clientId: string,
  clientSecret: string,
  username?: string,
  password?: string
): Promise<string> {
  const body =
    username && password
      ? `grant_type=password&username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`
      : "grant_type=client_credentials";

  const res = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "User-Agent": "PaperclipMarketing/1.0",
    },
    body,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Reddit OAuth failed (${res.status}): ${err}`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Reddit OAuth: no access_token in response");
  }
  return data.access_token;
}

type RedditOutput =
  | { query: string; posts: Array<{ title: string; url: string; subreddit: string; score: number }> }
  | { accepted: boolean; postId: string | null; permalink: string | null };

export const redditTool: MarketingToolProvider<RedditSearchInput | RedditPostInput, RedditOutput> = {
  id: "reddit",
  label: "Reddit API",
  async execute(context: MarketingToolContext, input: RedditSearchInput | RedditPostInput) {
    const clientId = context.secrets?.["REDDIT_CLIENT_ID"];
    const clientSecret = context.secrets?.["REDDIT_CLIENT_SECRET"];
    if (!clientId || !clientSecret) {
      throw new Error("REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET required. Add in Marketing → API Management.");
    }

    const token = await getRedditToken(
      clientId,
      clientSecret,
      context.secrets?.["REDDIT_USERNAME"],
      context.secrets?.["REDDIT_PASSWORD"]
    );

    const headers = {
      Authorization: `Bearer ${token}`,
      "User-Agent": "PaperclipMarketing/1.0",
    };

    if ("kind" in input && input.kind) {
      const postInput = input as RedditPostInput;
      const username = context.secrets?.["REDDIT_USERNAME"];
      const password = context.secrets?.["REDDIT_PASSWORD"];
      if (!username || !password) {
        throw new Error("REDDIT_USERNAME and REDDIT_PASSWORD required for posting. Use a script-type app.");
      }

      const form = new URLSearchParams({
        kind: postInput.kind,
        sr: postInput.subreddit.replace(/^r\//, "").replace(/\/$/, ""),
        title: postInput.title,
      });
      if (postInput.kind === "link" && postInput.url) {
        form.set("url", postInput.url);
      }
      if (postInput.kind === "self" && postInput.text) {
        form.set("text", postInput.text);
      }

      const res = await fetch("https://oauth.reddit.com/api/submit", {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Reddit submit failed (${res.status}): ${err}`);
      }

      const data = (await res.json()) as { json?: { data?: { id?: string; url?: string } }; errors?: unknown[] };
      if (data.errors && data.errors.length > 0) {
        throw new Error(`Reddit submit error: ${JSON.stringify(data.errors)}`);
      }
      const id = data.json?.data?.id;
      const url = data.json?.data?.url;
      return { accepted: true, postId: id ?? null, permalink: url ?? null };
    }

    const searchInput = input as RedditSearchInput;
    const sub = searchInput.subreddit?.replace(/^r\//, "").replace(/\/$/, "") ?? "all";
    const limit = Math.min(searchInput.limit ?? 25, 100);
    const params = new URLSearchParams({
      q: searchInput.query,
      limit: String(limit),
      sort: "relevance",
      restrict_sr: sub === "all" ? "false" : "true",
    });

    const res = await fetch(`https://oauth.reddit.com/r/${sub}/search?${params.toString()}`, { headers });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Reddit search failed (${res.status}): ${err}`);
    }

    const data = (await res.json()) as {
      data?: {
        children?: Array<{
          data?: { title?: string; permalink?: string; subreddit?: string; score?: number };
        }>;
      };
    };

    const posts = (data.data?.children ?? []).map((c) => {
      const d = c.data ?? {};
      return {
        title: d.title ?? "",
        url: d.permalink ? `https://reddit.com${d.permalink}` : "",
        subreddit: d.subreddit ?? sub,
        score: d.score ?? 0,
      };
    });

    return { query: searchInput.query, posts };
  },
};

import type { MarketingToolContext, MarketingToolProvider } from "./types.js";

export interface LinkedInPublishInput {
  text: string;
}

export const linkedInTool: MarketingToolProvider<
  LinkedInPublishInput,
  { accepted: boolean; shareUrn: string | null }
> = {
  id: "linkedin",
  label: "LinkedIn API",
  async execute(context: MarketingToolContext, input: LinkedInPublishInput) {
    const accessToken = context.secrets?.["LINKEDIN_ACCESS_TOKEN"];
    if (!accessToken) {
      throw new Error("LINKEDIN_ACCESS_TOKEN required. Add in Marketing → API Management. OAuth 2.0 token with w_member_social scope.");
    }

    const meRes = await fetch("https://api.linkedin.com/v2/me", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "X-Restli-Protocol-Version": "2.0.0",
      },
    });

    if (!meRes.ok) {
      const err = await meRes.text();
      throw new Error(`LinkedIn me failed (${meRes.status}): ${err}`);
    }

    const meData = (await meRes.json()) as { id?: string };
    const authorUrn = meData.id ? `urn:li:person:${meData.id}` : null;
    if (!authorUrn) {
      throw new Error("LinkedIn: could not resolve author URN");
    }

    const body = {
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: {
            text: input.text,
          },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    };

    const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`LinkedIn post failed (${res.status}): ${err}`);
    }

    const data = (await res.json()) as { id?: string };
    return {
      accepted: true,
      shareUrn: data.id ?? null,
    };
  },
};

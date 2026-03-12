import { describe, expect, it } from "vitest";
import { googleAdsTool } from "../services/marketing/tools/google-ads.js";
import { metaAdsTool } from "../services/marketing/tools/meta-ads.js";
import { googleAnalyticsTool } from "../services/marketing/tools/google-analytics.js";
import { googleSearchConsoleTool } from "../services/marketing/tools/google-search-console.js";
import { sendgridTool } from "../services/marketing/tools/sendgrid.js";
import { instagramTool } from "../services/marketing/tools/instagram.js";
import { tiktokTool } from "../services/marketing/tools/tiktok.js";
import { pinterestTool } from "../services/marketing/tools/pinterest.js";
import { linkedInAdsTool } from "../services/marketing/tools/linkedin-ads.js";
import type { MarketingToolContext } from "../services/marketing/tools/types.js";

const emptyContext: MarketingToolContext = {
  companyId: "test-company",
  agentId: null,
  secrets: {},
};

describe("marketing tools throw when secrets are missing", () => {
  it("google_ads throws without GOOGLE_ADS_ACCESS_TOKEN", async () => {
    await expect(
      googleAdsTool.execute(emptyContext, { action: "list_campaigns", customerId: "123" } as never),
    ).rejects.toThrow("GOOGLE_ADS_ACCESS_TOKEN required");
  });

  it("meta_ads throws without META_ADS_ACCESS_TOKEN", async () => {
    await expect(
      metaAdsTool.execute(emptyContext, { action: "list_campaigns", adAccountId: "123" } as never),
    ).rejects.toThrow("META_ADS_ACCESS_TOKEN required");
  });

  it("google_analytics throws without GOOGLE_ANALYTICS_ACCESS_TOKEN", async () => {
    await expect(
      googleAnalyticsTool.execute(emptyContext, {
        action: "run_report",
        propertyId: "123",
        dateRangeStart: "2026-01-01",
        dateRangeEnd: "2026-01-31",
        metrics: ["sessions"],
      } as never),
    ).rejects.toThrow("GOOGLE_ANALYTICS_ACCESS_TOKEN required");
  });

  it("google_search_console throws without GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN", async () => {
    await expect(
      googleSearchConsoleTool.execute(emptyContext, { action: "list_sites" } as never),
    ).rejects.toThrow("GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN required");
  });

  it("sendgrid throws without SENDGRID_API_KEY", async () => {
    await expect(
      sendgridTool.execute(emptyContext, { action: "list_lists" } as never),
    ).rejects.toThrow("SENDGRID_API_KEY required");
  });

  it("instagram throws without INSTAGRAM_ACCESS_TOKEN", async () => {
    await expect(
      instagramTool.execute(emptyContext, {
        action: "recent_media",
        igUserId: "123",
      } as never),
    ).rejects.toThrow("INSTAGRAM_ACCESS_TOKEN");
  });

  it("tiktok content actions throw without TIKTOK_ACCESS_TOKEN", async () => {
    await expect(
      tiktokTool.execute(emptyContext, { action: "account_info" } as never),
    ).rejects.toThrow("TIKTOK_ACCESS_TOKEN required");
  });

  it("tiktok ads actions throw without TIKTOK_ADS_ACCESS_TOKEN", async () => {
    const ctx: MarketingToolContext = {
      ...emptyContext,
      secrets: { TIKTOK_ACCESS_TOKEN: "content-token" },
    };
    await expect(
      tiktokTool.execute(ctx, {
        action: "ads_list_campaigns",
        advertiserId: "123",
      } as never),
    ).rejects.toThrow("TIKTOK_ADS_ACCESS_TOKEN required");
  });

  it("pinterest throws without PINTEREST_ACCESS_TOKEN", async () => {
    await expect(
      pinterestTool.execute(emptyContext, { action: "list_boards" } as never),
    ).rejects.toThrow("PINTEREST_ACCESS_TOKEN required");
  });

  it("linkedin_ads throws without LINKEDIN_ADS_ACCESS_TOKEN", async () => {
    await expect(
      linkedInAdsTool.execute(emptyContext, {
        action: "list_campaigns",
        adAccountId: "123",
      } as never),
    ).rejects.toThrow("LINKEDIN_ADS_ACCESS_TOKEN required");
  });
});

describe("marketing tools reject unknown actions", () => {
  const ctxWithSecrets = (secrets: Record<string, string>): MarketingToolContext => ({
    companyId: "test-company",
    agentId: null,
    secrets,
  });

  it("google_ads rejects unknown action", async () => {
    await expect(
      googleAdsTool.execute(
        ctxWithSecrets({ GOOGLE_ADS_ACCESS_TOKEN: "tok" }),
        { action: "nonexistent" } as never,
      ),
    ).rejects.toThrow("Unknown Google Ads action");
  });

  it("meta_ads rejects unknown action", async () => {
    await expect(
      metaAdsTool.execute(
        ctxWithSecrets({ META_ADS_ACCESS_TOKEN: "tok" }),
        { action: "nonexistent" } as never,
      ),
    ).rejects.toThrow("Unknown Meta Ads action");
  });

  it("google_analytics rejects unknown action", async () => {
    await expect(
      googleAnalyticsTool.execute(
        ctxWithSecrets({ GOOGLE_ANALYTICS_ACCESS_TOKEN: "tok" }),
        { action: "nonexistent" } as never,
      ),
    ).rejects.toThrow("Unknown GA4 action");
  });

  it("google_search_console rejects unknown action", async () => {
    await expect(
      googleSearchConsoleTool.execute(
        ctxWithSecrets({ GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN: "tok" }),
        { action: "nonexistent" } as never,
      ),
    ).rejects.toThrow("Unknown GSC action");
  });

  it("pinterest rejects unknown action", async () => {
    await expect(
      pinterestTool.execute(
        ctxWithSecrets({ PINTEREST_ACCESS_TOKEN: "tok" }),
        { action: "nonexistent" } as never,
      ),
    ).rejects.toThrow("Unknown Pinterest action");
  });
});

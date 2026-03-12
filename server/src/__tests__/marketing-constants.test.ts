import { describe, expect, it } from "vitest";
import {
  MARKETING_CHANNEL_TYPES,
  MARKETING_CONTENT_TYPES,
  MARKETING_METRIC_TYPES,
  MARKETING_INSIGHT_TYPES,
  MARKETING_WORK_TYPES,
  MARKETING_MEMORY_SOURCE_TYPES,
  MARKETING_AGENT_TEMPLATE_TYPES,
  MARKETING_POD_TEMPLATE_TYPES,
} from "@paperclipai/shared";

describe("marketing constants completeness", () => {
  it("channel types include all paid advertising platforms", () => {
    const types = MARKETING_CHANNEL_TYPES;
    expect(types).toContain("google_ads");
    expect(types).toContain("meta_ads");
    expect(types).toContain("linkedin_ads");
    expect(types).toContain("tiktok_ads");
    expect(types).toContain("pinterest_ads");
  });

  it("channel types include organic social channels", () => {
    const types = MARKETING_CHANNEL_TYPES;
    expect(types).toContain("instagram");
    expect(types).toContain("tiktok");
    expect(types).toContain("pinterest");
    expect(types).toContain("youtube");
  });

  it("channel types include email", () => {
    expect(MARKETING_CHANNEL_TYPES).toContain("email");
  });

  it("content types include ad-specific formats", () => {
    expect(MARKETING_CONTENT_TYPES).toContain("ad_creative");
    expect(MARKETING_CONTENT_TYPES).toContain("video_ad");
    expect(MARKETING_CONTENT_TYPES).toContain("display_ad");
    expect(MARKETING_CONTENT_TYPES).toContain("carousel_ad");
    expect(MARKETING_CONTENT_TYPES).toContain("email_campaign");
  });

  it("metric types include paid media KPIs", () => {
    expect(MARKETING_METRIC_TYPES).toContain("roas");
    expect(MARKETING_METRIC_TYPES).toContain("cpc");
    expect(MARKETING_METRIC_TYPES).toContain("cpm");
    expect(MARKETING_METRIC_TYPES).toContain("ad_spend");
  });

  it("metric types include engagement KPIs", () => {
    expect(MARKETING_METRIC_TYPES).toContain("engagement_rate");
    expect(MARKETING_METRIC_TYPES).toContain("video_views");
    expect(MARKETING_METRIC_TYPES).toContain("watch_time");
  });

  it("metric types include email KPIs", () => {
    expect(MARKETING_METRIC_TYPES).toContain("open_rate");
    expect(MARKETING_METRIC_TYPES).toContain("click_to_open_rate");
    expect(MARKETING_METRIC_TYPES).toContain("unsubscribes");
    expect(MARKETING_METRIC_TYPES).toContain("deliverability");
  });

  it("insight types include ad and email performance", () => {
    expect(MARKETING_INSIGHT_TYPES).toContain("ad_performance");
    expect(MARKETING_INSIGHT_TYPES).toContain("email_performance");
    expect(MARKETING_INSIGHT_TYPES).toContain("channel_attribution");
    expect(MARKETING_INSIGHT_TYPES).toContain("budget_optimization");
  });

  it("work types include paid media and email tasks", () => {
    expect(MARKETING_WORK_TYPES).toContain("ad_campaign_management");
    expect(MARKETING_WORK_TYPES).toContain("bid_optimization");
    expect(MARKETING_WORK_TYPES).toContain("email_campaign");
    expect(MARKETING_WORK_TYPES).toContain("email_automation");
    expect(MARKETING_WORK_TYPES).toContain("keyword_research");
    expect(MARKETING_WORK_TYPES).toContain("attribution_analysis");
  });

  it("memory source types include new data types", () => {
    expect(MARKETING_MEMORY_SOURCE_TYPES).toContain("ad_performance_snapshot");
    expect(MARKETING_MEMORY_SOURCE_TYPES).toContain("email_campaign_result");
    expect(MARKETING_MEMORY_SOURCE_TYPES).toContain("seo_ranking_snapshot");
    expect(MARKETING_MEMORY_SOURCE_TYPES).toContain("attribution_report");
  });

  it("agent template types include new agents", () => {
    expect(MARKETING_AGENT_TEMPLATE_TYPES).toContain("paid_media_agent");
    expect(MARKETING_AGENT_TEMPLATE_TYPES).toContain("email_marketing_agent");
  });

  it("pod template types include full_marketing_pod", () => {
    expect(MARKETING_POD_TEMPLATE_TYPES).toContain("full_marketing_pod");
  });

  it("no duplicate values in any constant array", () => {
    const arrays = [
      MARKETING_CHANNEL_TYPES,
      MARKETING_CONTENT_TYPES,
      MARKETING_METRIC_TYPES,
      MARKETING_INSIGHT_TYPES,
      MARKETING_WORK_TYPES,
      MARKETING_MEMORY_SOURCE_TYPES,
      MARKETING_AGENT_TEMPLATE_TYPES,
      MARKETING_POD_TEMPLATE_TYPES,
    ];
    for (const arr of arrays) {
      expect(new Set(arr).size).toBe(arr.length);
    }
  });
});

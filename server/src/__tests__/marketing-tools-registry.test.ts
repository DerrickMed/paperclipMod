import { describe, expect, it } from "vitest";
import { MARKETING_TOOLS, getToolById } from "../services/marketing/tools/index.js";
import { MARKETING_API_REGISTRY, getApiById } from "../services/marketing/api-registry.js";

describe("marketing tools registry", () => {
  const expectedToolIds = [
    "reddit",
    "youtube",
    "twitter_x",
    "linkedin",
    "linkedin_ads",
    "nanobanana",
    "google_ads",
    "meta_ads",
    "google_analytics",
    "google_search_console",
    "sendgrid",
    "instagram",
    "tiktok",
    "pinterest",
    "custom_api",
  ];

  it("registers all expected tools", () => {
    const ids = MARKETING_TOOLS.map((t) => t.id);
    for (const expected of expectedToolIds) {
      expect(ids).toContain(expected);
    }
  });

  it("has no duplicate tool ids", () => {
    const ids = MARKETING_TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every tool has a non-empty label", () => {
    for (const tool of MARKETING_TOOLS) {
      expect(tool.label.length).toBeGreaterThan(0);
    }
  });

  it("getToolById returns correct tool", () => {
    for (const id of expectedToolIds) {
      const tool = getToolById(id);
      expect(tool).toBeDefined();
      expect(tool?.id).toBe(id);
    }
  });

  it("getToolById returns undefined for unknown id", () => {
    expect(getToolById("nonexistent_tool_99")).toBeUndefined();
  });
});

describe("marketing API registry", () => {
  const expectedApiIds = [
    "reddit",
    "youtube",
    "twitter_x",
    "linkedin",
    "nanobanana",
    "google_ads",
    "meta_ads",
    "google_analytics",
    "google_search_console",
    "sendgrid",
    "instagram",
    "tiktok",
    "linkedin_ads",
    "pinterest",
  ];

  it("registers all expected APIs", () => {
    const ids = MARKETING_API_REGISTRY.map((a) => a.id);
    for (const expected of expectedApiIds) {
      expect(ids).toContain(expected);
    }
  });

  it("has no duplicate API ids", () => {
    const ids = MARKETING_API_REGISTRY.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every API has required secret names", () => {
    for (const api of MARKETING_API_REGISTRY) {
      expect(api.requiredSecretNames.length).toBeGreaterThan(0);
    }
  });

  it("every API has a non-empty description and label", () => {
    for (const api of MARKETING_API_REGISTRY) {
      expect(api.label.length).toBeGreaterThan(0);
      expect(api.description.length).toBeGreaterThan(0);
    }
  });

  it("getApiById returns correct API", () => {
    for (const id of expectedApiIds) {
      const api = getApiById(id);
      expect(api).toBeDefined();
      expect(api?.id).toBe(id);
    }
  });

  it("every built-in tool has a corresponding API registry entry", () => {
    const apiIds = new Set(MARKETING_API_REGISTRY.map((a) => a.id));
    for (const tool of MARKETING_TOOLS) {
      if (tool.id === "custom_api") continue;
      expect(apiIds.has(tool.id)).toBe(true);
    }
  });

  it("google_ads requires GOOGLE_ADS_ACCESS_TOKEN and optionally developer token", () => {
    const api = getApiById("google_ads");
    expect(api?.requiredSecretNames).toContain("GOOGLE_ADS_ACCESS_TOKEN");
    expect(api?.optionalSecretNames).toContain("GOOGLE_ADS_DEVELOPER_TOKEN");
    expect(api?.optionalSecretNames).toContain("GOOGLE_ADS_MANAGER_CUSTOMER_ID");
  });

  it("meta_ads requires META_ADS_ACCESS_TOKEN", () => {
    const api = getApiById("meta_ads");
    expect(api?.requiredSecretNames).toContain("META_ADS_ACCESS_TOKEN");
  });

  it("sendgrid requires SENDGRID_API_KEY", () => {
    const api = getApiById("sendgrid");
    expect(api?.requiredSecretNames).toContain("SENDGRID_API_KEY");
  });
});

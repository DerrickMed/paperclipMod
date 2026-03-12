import { describe, expect, it } from "vitest";
import { createMarketingAdSpendEventSchema } from "@paperclipai/shared";

describe("createMarketingAdSpendEventSchema", () => {
  const validInput = {
    platform: "google_ads",
    spendCents: 5000,
    occurredAt: "2026-03-01T00:00:00Z",
  };

  it("accepts minimal valid input", () => {
    const result = createMarketingAdSpendEventSchema.safeParse(validInput);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.platform).toBe("google_ads");
      expect(result.data.spendCents).toBe(5000);
      expect(result.data.impressions).toBe(0);
      expect(result.data.clicks).toBe(0);
      expect(result.data.conversions).toBe(0);
      expect(result.data.revenueAttrCents).toBe(0);
      expect(result.data.currency).toBe("USD");
    }
  });

  it("accepts full input with optional fields", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      ...validInput,
      campaignId: "550e8400-e29b-41d4-a716-446655440000",
      channelId: "550e8400-e29b-41d4-a716-446655440001",
      agentId: "550e8400-e29b-41d4-a716-446655440002",
      externalCampaignId: "ext-123",
      impressions: 10000,
      clicks: 250,
      conversions: 15,
      revenueAttrCents: 75000,
      currency: "EUR",
      metadata: { source: "sync" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.currency).toBe("EUR");
      expect(result.data.clicks).toBe(250);
    }
  });

  it("rejects missing platform", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      spendCents: 5000,
      occurredAt: "2026-03-01T00:00:00Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty platform", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      platform: "  ",
      spendCents: 5000,
      occurredAt: "2026-03-01T00:00:00Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative spendCents", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      ...validInput,
      spendCents: -100,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-integer spendCents", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      ...validInput,
      spendCents: 50.5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid occurredAt", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      ...validInput,
      occurredAt: "not-a-date",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid currency code", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      ...validInput,
      currency: "EURO",
    });
    expect(result.success).toBe(false);
  });

  it("accepts null for optional FK fields", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      ...validInput,
      campaignId: null,
      channelId: null,
      agentId: null,
      externalCampaignId: null,
      metadata: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid UUID for campaignId", () => {
    const result = createMarketingAdSpendEventSchema.safeParse({
      ...validInput,
      campaignId: "not-a-uuid",
    });
    expect(result.success).toBe(false);
  });
});

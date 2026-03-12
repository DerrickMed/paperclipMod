import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const ANALYTICS_URL = "https://analyticsdata.googleapis.com/v1beta";

export interface GA4RunReportInput {
  action: "run_report";
  propertyId: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  metrics: string[];
  dimensions?: string[];
  limit?: number;
  orderBy?: string;
  dimensionFilter?: {
    fieldName: string;
    stringFilter: { value: string; matchType?: string };
  };
}

export interface GA4RealtimeInput {
  action: "realtime";
  propertyId: string;
  metrics: string[];
  dimensions?: string[];
  limit?: number;
}

export interface GA4TrafficSourcesInput {
  action: "traffic_sources";
  propertyId: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  limit?: number;
}

export interface GA4TopPagesInput {
  action: "top_pages";
  propertyId: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  limit?: number;
}

export interface GA4ConversionsInput {
  action: "conversions";
  propertyId: string;
  dateRangeStart: string;
  dateRangeEnd: string;
}

export interface GA4AudienceOverviewInput {
  action: "audience_overview";
  propertyId: string;
  dateRangeStart: string;
  dateRangeEnd: string;
}

type GA4Input =
  | GA4RunReportInput
  | GA4RealtimeInput
  | GA4TrafficSourcesInput
  | GA4TopPagesInput
  | GA4ConversionsInput
  | GA4AudienceOverviewInput;

function headers(token: string) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

function propPath(propertyId: string) {
  const clean = propertyId.replace(/^properties\//, "");
  return `properties/${clean}`;
}

async function runReport(token: string, input: GA4RunReportInput) {
  const body: Record<string, unknown> = {
    dateRanges: [{ startDate: input.dateRangeStart, endDate: input.dateRangeEnd }],
    metrics: input.metrics.map((name) => ({ name })),
    limit: Math.min(input.limit ?? 100, 10000),
  };
  if (input.dimensions?.length) {
    body.dimensions = input.dimensions.map((name) => ({ name }));
  }
  if (input.orderBy) {
    body.orderBys = [{ metric: { metricName: input.orderBy }, desc: true }];
  }
  if (input.dimensionFilter) {
    body.dimensionFilter = {
      filter: {
        fieldName: input.dimensionFilter.fieldName,
        stringFilter: input.dimensionFilter.stringFilter,
      },
    };
  }
  return fetchJson(`${ANALYTICS_URL}/${propPath(input.propertyId)}:runReport`, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify(body),
  });
}

async function realtimeReport(token: string, input: GA4RealtimeInput) {
  const body: Record<string, unknown> = {
    metrics: input.metrics.map((name) => ({ name })),
    limit: Math.min(input.limit ?? 50, 1000),
  };
  if (input.dimensions?.length) {
    body.dimensions = input.dimensions.map((name) => ({ name }));
  }
  return fetchJson(`${ANALYTICS_URL}/${propPath(input.propertyId)}:runRealtimeReport`, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify(body),
  });
}

async function trafficSources(token: string, input: GA4TrafficSourcesInput) {
  return runReport(token, {
    action: "run_report",
    propertyId: input.propertyId,
    dateRangeStart: input.dateRangeStart,
    dateRangeEnd: input.dateRangeEnd,
    metrics: ["sessions", "totalUsers", "newUsers", "bounceRate", "averageSessionDuration", "conversions"],
    dimensions: ["sessionSource", "sessionMedium"],
    limit: input.limit ?? 25,
    orderBy: "sessions",
  });
}

async function topPages(token: string, input: GA4TopPagesInput) {
  return runReport(token, {
    action: "run_report",
    propertyId: input.propertyId,
    dateRangeStart: input.dateRangeStart,
    dateRangeEnd: input.dateRangeEnd,
    metrics: ["screenPageViews", "sessions", "averageSessionDuration", "bounceRate", "conversions"],
    dimensions: ["pagePath", "pageTitle"],
    limit: input.limit ?? 25,
    orderBy: "screenPageViews",
  });
}

async function conversions(token: string, input: GA4ConversionsInput) {
  return runReport(token, {
    action: "run_report",
    propertyId: input.propertyId,
    dateRangeStart: input.dateRangeStart,
    dateRangeEnd: input.dateRangeEnd,
    metrics: ["conversions", "totalRevenue"],
    dimensions: ["eventName", "date"],
    orderBy: "conversions",
  });
}

async function audienceOverview(token: string, input: GA4AudienceOverviewInput) {
  return runReport(token, {
    action: "run_report",
    propertyId: input.propertyId,
    dateRangeStart: input.dateRangeStart,
    dateRangeEnd: input.dateRangeEnd,
    metrics: ["totalUsers", "newUsers", "sessions", "bounceRate", "averageSessionDuration", "screenPageViews"],
    dimensions: ["date"],
    orderBy: "sessions",
  });
}

export const googleAnalyticsTool: MarketingToolProvider<GA4Input> = {
  id: "google_analytics",
  label: "Google Analytics 4",
  async execute(context: MarketingToolContext, input: GA4Input) {
    const token = context.secrets?.["GOOGLE_ANALYTICS_ACCESS_TOKEN"];
    if (!token) {
      throw new Error("GOOGLE_ANALYTICS_ACCESS_TOKEN required. Add in Marketing → API Management.");
    }

    switch (input.action) {
      case "run_report":
        return runReport(token, input);
      case "realtime":
        return realtimeReport(token, input);
      case "traffic_sources":
        return trafficSources(token, input);
      case "top_pages":
        return topPages(token, input);
      case "conversions":
        return conversions(token, input);
      case "audience_overview":
        return audienceOverview(token, input);
      default:
        throw new Error(`Unknown GA4 action: ${(input as { action: string }).action}`);
    }
  },
};

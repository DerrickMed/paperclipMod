import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const GSC_URL = "https://searchconsole.googleapis.com/webmasters/v3";
const GSC_URL_V1 = "https://searchconsole.googleapis.com/v1";

export interface GSCQueryAnalyticsInput {
  action: "query_analytics";
  siteUrl: string;
  startDate: string;
  endDate: string;
  dimensions?: ("query" | "page" | "country" | "device" | "date")[];
  rowLimit?: number;
  startRow?: number;
  dimensionFilterGroups?: Array<{
    filters: Array<{
      dimension: string;
      operator: "equals" | "contains" | "notContains";
      expression: string;
    }>;
  }>;
}

export interface GSCListSitesInput {
  action: "list_sites";
}

export interface GSCInspectUrlInput {
  action: "inspect_url";
  siteUrl: string;
  inspectionUrl: string;
}

export interface GSCTopQueriesInput {
  action: "top_queries";
  siteUrl: string;
  startDate: string;
  endDate: string;
  limit?: number;
}

export interface GSCTopPagesInput {
  action: "top_pages";
  siteUrl: string;
  startDate: string;
  endDate: string;
  limit?: number;
}

type GSCInput =
  | GSCQueryAnalyticsInput
  | GSCListSitesInput
  | GSCInspectUrlInput
  | GSCTopQueriesInput
  | GSCTopPagesInput;

function headers(token: string) {
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

export const googleSearchConsoleTool: MarketingToolProvider<GSCInput> = {
  id: "google_search_console",
  label: "Google Search Console",
  async execute(context: MarketingToolContext, input: GSCInput) {
    const token = context.secrets?.["GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN"];
    if (!token) {
      throw new Error("GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN required. Add in Marketing → API Management.");
    }

    switch (input.action) {
      case "query_analytics": {
        const body: Record<string, unknown> = {
          startDate: input.startDate,
          endDate: input.endDate,
          dimensions: input.dimensions ?? ["query"],
          rowLimit: Math.min(input.rowLimit ?? 100, 25000),
        };
        if (input.startRow) body.startRow = input.startRow;
        if (input.dimensionFilterGroups) body.dimensionFilterGroups = input.dimensionFilterGroups;
        return fetchJson(
          `${GSC_URL}/sites/${encodeURIComponent(input.siteUrl)}/searchAnalytics/query`,
          { method: "POST", headers: headers(token), body: JSON.stringify(body) },
        );
      }

      case "list_sites": {
        return fetchJson(`${GSC_URL}/sites`, { headers: headers(token) });
      }

      case "inspect_url": {
        return fetchJson(`${GSC_URL_V1}/urlInspection/index:inspect`, {
          method: "POST",
          headers: headers(token),
          body: JSON.stringify({
            inspectionUrl: input.inspectionUrl,
            siteUrl: input.siteUrl,
          }),
        });
      }

      case "top_queries": {
        const limit = Math.min(input.limit ?? 50, 1000);
        return fetchJson(
          `${GSC_URL}/sites/${encodeURIComponent(input.siteUrl)}/searchAnalytics/query`,
          {
            method: "POST",
            headers: headers(token),
            body: JSON.stringify({
              startDate: input.startDate,
              endDate: input.endDate,
              dimensions: ["query"],
              rowLimit: limit,
            }),
          },
        );
      }

      case "top_pages": {
        const limit = Math.min(input.limit ?? 50, 1000);
        return fetchJson(
          `${GSC_URL}/sites/${encodeURIComponent(input.siteUrl)}/searchAnalytics/query`,
          {
            method: "POST",
            headers: headers(token),
            body: JSON.stringify({
              startDate: input.startDate,
              endDate: input.endDate,
              dimensions: ["page"],
              rowLimit: limit,
            }),
          },
        );
      }

      default:
        throw new Error(`Unknown GSC action: ${(input as { action: string }).action}`);
    }
  },
};

import type { MarketingToolContext, MarketingToolProvider } from "./types.js";

/**
 * Generic HTTP tool for custom APIs.
 * Input: customApiId (required), url, method, headers (with {{SECRET_NAME}} interpolation), body
 */
export interface CustomApiInput {
  customApiId: string;
  url: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: unknown;
}

export interface CustomApiOutput {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: unknown;
}

function interpolateSecrets(
  template: string,
  secrets: Record<string, string | undefined>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return secrets[key] ?? "";
  });
}

export const customApiTool: MarketingToolProvider<CustomApiInput, CustomApiOutput> = {
  id: "custom_api",
  label: "Custom API (HTTP)",
  async execute(context: MarketingToolContext, input: CustomApiInput) {
    const secrets = context.secrets ?? {};
    const url = interpolateSecrets(input.url, secrets);
    const method = (input.method ?? "GET").toUpperCase();
    const headers: Record<string, string> = {};

    for (const [key, value] of Object.entries(input.headers ?? {})) {
      headers[key] = interpolateSecrets(String(value), secrets);
    }
    if (!headers["Content-Type"] && input.body != null) {
      headers["Content-Type"] = "application/json";
    }

    const init: RequestInit = {
      method,
      headers,
    };
    if (input.body != null && method !== "GET") {
      init.body =
        typeof input.body === "string"
          ? input.body
          : JSON.stringify(input.body);
    }

    const res = await fetch(url, init);
    const resHeaders: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      resHeaders[k] = v;
    });

    let body: unknown;
    const contentType = res.headers.get("Content-Type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        body = await res.json();
      } catch {
        body = await res.text();
      }
    } else {
      body = await res.text();
    }

    return {
      status: res.status,
      statusText: res.statusText,
      headers: resHeaders,
      body,
    };
  },
};

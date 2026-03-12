import type { MarketingToolContext, MarketingToolProvider } from "./types.js";
import { fetchJson } from "./types.js";

const BASE_URL = "https://api.sendgrid.com/v3";

export interface SendGridSendEmailInput {
  action: "send_email";
  to: Array<{ email: string; name?: string }>;
  from: { email: string; name?: string };
  subject: string;
  htmlContent?: string;
  textContent?: string;
  replyTo?: { email: string; name?: string };
  categories?: string[];
  sendAt?: number;
}

export interface SendGridCreateCampaignInput {
  action: "create_single_send";
  name: string;
  sendTo: { listIds?: string[]; segmentIds?: string[]; all?: boolean };
  emailConfig: {
    subject: string;
    htmlContent: string;
    senderEmail: string;
    senderName?: string;
  };
  sendAt?: string;
}

export interface SendGridListContactsInput {
  action: "list_contacts";
  limit?: number;
  offset?: number;
}

export interface SendGridAddContactsInput {
  action: "add_contacts";
  listIds?: string[];
  contacts: Array<{
    email: string;
    firstName?: string;
    lastName?: string;
    customFields?: Record<string, string>;
  }>;
}

export interface SendGridListListsInput {
  action: "list_lists";
  limit?: number;
}

export interface SendGridCreateListInput {
  action: "create_list";
  name: string;
}

export interface SendGridCampaignStatsInput {
  action: "campaign_stats";
  singleSendId?: string;
  startDate?: string;
  endDate?: string;
}

export interface SendGridGlobalStatsInput {
  action: "global_stats";
  startDate: string;
  endDate?: string;
  aggregatedBy?: "day" | "week" | "month";
}

export interface SendGridListSuppressionsInput {
  action: "list_suppressions";
  limit?: number;
  offset?: number;
}

type SendGridInput =
  | SendGridSendEmailInput
  | SendGridCreateCampaignInput
  | SendGridListContactsInput
  | SendGridAddContactsInput
  | SendGridListListsInput
  | SendGridCreateListInput
  | SendGridCampaignStatsInput
  | SendGridGlobalStatsInput
  | SendGridListSuppressionsInput;

function headers(apiKey: string) {
  return { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
}

export const sendgridTool: MarketingToolProvider<SendGridInput> = {
  id: "sendgrid",
  label: "SendGrid (Email Marketing)",
  async execute(context: MarketingToolContext, input: SendGridInput) {
    const apiKey = context.secrets?.["SENDGRID_API_KEY"];
    if (!apiKey) {
      throw new Error("SENDGRID_API_KEY required. Add in Marketing → API Management.");
    }

    switch (input.action) {
      case "send_email": {
        const body: Record<string, unknown> = {
          personalizations: [{ to: input.to }],
          from: input.from,
          subject: input.subject,
          content: [],
        };
        if (input.replyTo) (body as Record<string, unknown>).reply_to = input.replyTo;
        if (input.categories) (body as Record<string, unknown>).categories = input.categories;
        if (input.sendAt) (body as Record<string, unknown>).send_at = input.sendAt;
        const content = body.content as Array<{ type: string; value: string }>;
        if (input.textContent) content.push({ type: "text/plain", value: input.textContent });
        if (input.htmlContent) content.push({ type: "text/html", value: input.htmlContent });
        if (!content.length) throw new Error("Either htmlContent or textContent is required.");

        const res = await fetch(`${BASE_URL}/mail/send`, {
          method: "POST",
          headers: headers(apiKey),
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const err = await res.text();
          throw new Error(`SendGrid send failed (${res.status}): ${err}`);
        }
        return { sent: true, statusCode: res.status };
      }

      case "create_single_send": {
        const body: Record<string, unknown> = {
          name: input.name,
          send_to: input.sendTo.all ? { all: true } : {
            list_ids: input.sendTo.listIds ?? [],
            segment_ids: input.sendTo.segmentIds ?? [],
          },
          email_config: {
            subject: input.emailConfig.subject,
            html_content: input.emailConfig.htmlContent,
            sender_id: undefined,
            custom_unsubscribe_url: undefined,
          },
        };
        if (input.sendAt) (body as Record<string, unknown>).send_at = input.sendAt;
        return fetchJson(`${BASE_URL}/marketing/singlesends`, {
          method: "POST",
          headers: headers(apiKey),
          body: JSON.stringify(body),
        });
      }

      case "list_contacts": {
        const params = new URLSearchParams();
        if (input.limit) params.set("page_size", String(Math.min(input.limit, 1000)));
        if (input.offset) params.set("page_token", String(input.offset));
        return fetchJson(`${BASE_URL}/marketing/contacts?${params}`, { headers: headers(apiKey) });
      }

      case "add_contacts": {
        const body: Record<string, unknown> = {
          contacts: input.contacts.map((c) => ({
            email: c.email,
            first_name: c.firstName,
            last_name: c.lastName,
            custom_fields: c.customFields,
          })),
        };
        if (input.listIds?.length) body.list_ids = input.listIds;
        return fetchJson(`${BASE_URL}/marketing/contacts`, {
          method: "PUT",
          headers: headers(apiKey),
          body: JSON.stringify(body),
        });
      }

      case "list_lists": {
        const limit = Math.min(input.limit ?? 100, 1000);
        return fetchJson(`${BASE_URL}/marketing/lists?page_size=${limit}`, { headers: headers(apiKey) });
      }

      case "create_list": {
        return fetchJson(`${BASE_URL}/marketing/lists`, {
          method: "POST",
          headers: headers(apiKey),
          body: JSON.stringify({ name: input.name }),
        });
      }

      case "campaign_stats": {
        if (input.singleSendId) {
          return fetchJson(
            `${BASE_URL}/marketing/stats/singlesends/${input.singleSendId}`,
            { headers: headers(apiKey) },
          );
        }
        const params = new URLSearchParams();
        if (input.startDate) params.set("start_date", input.startDate);
        if (input.endDate) params.set("end_date", input.endDate);
        return fetchJson(`${BASE_URL}/marketing/stats/singlesends?${params}`, { headers: headers(apiKey) });
      }

      case "global_stats": {
        const params = new URLSearchParams({ start_date: input.startDate });
        if (input.endDate) params.set("end_date", input.endDate);
        if (input.aggregatedBy) params.set("aggregated_by", input.aggregatedBy);
        return fetchJson(`${BASE_URL}/stats?${params}`, { headers: headers(apiKey) });
      }

      case "list_suppressions": {
        const limit = Math.min(input.limit ?? 100, 500);
        const offset = input.offset ?? 0;
        return fetchJson(
          `${BASE_URL}/suppression/unsubscribes?limit=${limit}&offset=${offset}`,
          { headers: headers(apiKey) },
        );
      }

      default:
        throw new Error(`Unknown SendGrid action: ${(input as { action: string }).action}`);
    }
  },
};

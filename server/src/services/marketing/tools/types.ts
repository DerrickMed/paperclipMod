export interface MarketingToolContext {
  companyId: string;
  agentId: string | null;
  campaignId?: string | null;
  budgetCentsRemaining?: number | null;
  secrets?: Record<string, string | undefined>;
}

export interface MarketingToolProvider<Input = Record<string, unknown>, Output = unknown> {
  id: string;
  label: string;
  execute(context: MarketingToolContext, input: Input): Promise<Output>;
}

export async function fetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Marketing tool request failed (${response.status}): ${url}`);
  }
  return response.json() as Promise<T>;
}

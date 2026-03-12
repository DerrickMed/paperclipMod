import type { Db } from "@paperclipai/db";
import { secretService } from "../secrets.js";
import { getApiById, type ApiDefinition } from "./api-registry.js";
import { customApiDefinitionsService } from "./custom-api-definitions.js";
import { getToolById } from "./tools/index.js";
import type { MarketingToolContext } from "./tools/types.js";

export interface ApiDefinitionLike {
  id: string;
  label: string;
  description: string;
  requiredSecretNames: string[];
  docsUrl?: string;
  baseUrl?: string | null;
  isCustom?: boolean;
}

export interface ApiStatus {
  api: ApiDefinitionLike;
  configured: boolean;
  missingSecrets: string[];
  secretIds: Record<string, string>;
}

export function apiManagementService(db: Db) {
  const secrets = secretService(db);
  const customApis = customApiDefinitionsService(db);

  async function listApiStatus(companyId: string): Promise<ApiStatus[]> {
    const { MARKETING_API_REGISTRY } = await import("./api-registry.js");
    const allSecrets = await secrets.list(companyId);
    const byName = new Map(allSecrets.map((s) => [s.name, s]));
    const customList = await customApis.list(companyId);

    const builtIn: ApiStatus[] = MARKETING_API_REGISTRY.map((api) => {
      const missingSecrets: string[] = [];
      const secretIds: Record<string, string> = {};
      for (const name of api.requiredSecretNames) {
        const secret = byName.get(name);
        if (secret) {
          secretIds[name] = secret.id;
        } else {
          missingSecrets.push(name);
        }
      }
      return {
        api: { ...api },
        configured: missingSecrets.length === 0,
        missingSecrets,
        secretIds,
      };
    });

    const custom: ApiStatus[] = customList.map((def) => {
      const missingSecrets: string[] = [];
      const secretIds: Record<string, string> = {};
      for (const name of def.requiredSecretNames) {
        const secret = byName.get(name);
        if (secret) {
          secretIds[name] = secret.id;
        } else {
          missingSecrets.push(name);
        }
      }
      return {
        api: {
          id: `custom:${def.id}`,
          label: def.label,
          description: def.description ?? "Custom API",
          requiredSecretNames: def.requiredSecretNames,
          baseUrl: def.baseUrl,
          isCustom: true,
        },
        configured: missingSecrets.length === 0,
        missingSecrets,
        secretIds,
      };
    });

    return [...builtIn, ...custom];
  }

  async function resolveSecretsForApi(
    companyId: string,
    apiIdOrCustomId: string
  ): Promise<Record<string, string>> {
    const namesToResolve: string[] = [];
    if (apiIdOrCustomId.startsWith("custom:")) {
      const customId = apiIdOrCustomId.slice(7);
      const def = await customApis.getById(customId);
      if (!def || def.companyId !== companyId) return {};
      namesToResolve.push(...def.requiredSecretNames);
    } else {
      const api = getApiById(apiIdOrCustomId);
      if (!api) return {};
      namesToResolve.push(...api.requiredSecretNames, ...(api.optionalSecretNames ?? []));
    }

    const result: Record<string, string> = {};
    for (const name of namesToResolve) {
      const secret = await secrets.getByName(companyId, name);
      if (!secret) continue;
      try {
        const value = await secrets.resolveSecretValue(companyId, secret.id, "latest");
        result[name] = value;
      } catch {
        // Skip if resolution fails
      }
    }
    return result;
  }

  async function executeTool(
    companyId: string,
    toolId: string,
    agentId: string | null,
    input: Record<string, unknown>,
    opts?: { campaignId?: string | null; budgetCentsRemaining?: number | null }
  ): Promise<unknown> {
    let effectiveToolId = toolId;
    let secretsMap: Record<string, string> = {};
    let resolvedInput = input;

    if (toolId === "custom_api") {
      const customApiId = input.customApiId as string | undefined;
      if (!customApiId) {
        throw new Error("custom_api tool requires customApiId in input");
      }
      const def = await customApis.getById(customApiId);
      if (!def || def.companyId !== companyId) {
        throw new Error(`Custom API not found: ${customApiId}`);
      }
      secretsMap = await resolveSecretsForApi(companyId, `custom:${customApiId}`);
      resolvedInput = input;
    } else {
      const api = getApiById(toolId);
      secretsMap = api ? await resolveSecretsForApi(companyId, toolId) : {};
    }

    const tool = getToolById(effectiveToolId);
    if (!tool) {
      throw new Error(`Unknown marketing tool: ${toolId}`);
    }

    const context: MarketingToolContext = {
      companyId,
      agentId,
      campaignId: opts?.campaignId ?? null,
      budgetCentsRemaining: opts?.budgetCentsRemaining ?? null,
      secrets: secretsMap,
    };

    return tool.execute(context, resolvedInput as Record<string, unknown>);
  }

  return {
    listApiStatus,
    resolveSecretsForApi,
    executeTool,
  };
}

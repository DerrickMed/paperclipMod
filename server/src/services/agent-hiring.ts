import { generateKeyPairSync } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { agents, companies } from "@paperclipai/db";
import type { CreateAgentHire } from "@paperclipai/shared";
import { conflict, notFound, unprocessable } from "../errors.js";
import { redactEventPayload } from "../redaction.js";
import { listAdapterModels } from "../adapters/index.js";
import { agentService } from "./agents.js";
import { agentSkillService } from "./agent-skills.js";
import { approvalService } from "./approvals.js";
import { issueApprovalService } from "./issue-approvals.js";
import { issueService } from "./issues.js";
import { logActivity } from "./activity-log.js";
import { secretService } from "./secrets.js";
import { marketingAgentTemplateService, pickModelForTier } from "./marketing/agent-templates.js";
import { EXECUTIVE_ROLES } from "@paperclipai/shared";
import {
  DEFAULT_CODEX_LOCAL_BYPASS_APPROVALS_AND_SANDBOX,
  DEFAULT_CODEX_LOCAL_MODEL,
} from "@paperclipai/adapter-codex-local";
import { DEFAULT_CURSOR_LOCAL_MODEL } from "@paperclipai/adapter-cursor-local";
import { ensureOpenCodeModelConfiguredAndAvailable } from "@paperclipai/adapter-opencode-local/server";

type ActorInfo = {
  actorType: "user" | "agent";
  actorId: string;
  agentId: string | null;
  runId: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseBooleanLike(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (value === 1) return true;
    if (value === 0) return false;
    return null;
  }
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no" || normalized === "off") return false;
  return null;
}

function generateEd25519PrivateKeyPem(): string {
  const { privateKey } = generateKeyPairSync("ed25519");
  return privateKey.export({ type: "pkcs8", format: "pem" }).toString();
}

function ensureGatewayDeviceKey(
  adapterType: string | null | undefined,
  adapterConfig: Record<string, unknown>,
): Record<string, unknown> {
  if (adapterType !== "openclaw_gateway") return adapterConfig;
  const disableDeviceAuth = parseBooleanLike(adapterConfig.disableDeviceAuth) === true;
  if (disableDeviceAuth) return adapterConfig;
  if (asNonEmptyString(adapterConfig.devicePrivateKeyPem)) return adapterConfig;
  return { ...adapterConfig, devicePrivateKeyPem: generateEd25519PrivateKeyPem() };
}

export function applyCreateDefaultsByAdapterType(
  adapterType: string | null | undefined,
  adapterConfig: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...adapterConfig };
  if (adapterType === "codex_local") {
    if (!asNonEmptyString(next.model)) {
      next.model = DEFAULT_CODEX_LOCAL_MODEL;
    }
    const hasBypassFlag =
      typeof next.dangerouslyBypassApprovalsAndSandbox === "boolean" ||
      typeof next.dangerouslyBypassSandbox === "boolean";
    if (!hasBypassFlag) {
      next.dangerouslyBypassApprovalsAndSandbox = DEFAULT_CODEX_LOCAL_BYPASS_APPROVALS_AND_SANDBOX;
    }
    return ensureGatewayDeviceKey(adapterType, next);
  }
  if (adapterType === "cursor" && !asNonEmptyString(next.model)) {
    next.model = DEFAULT_CURSOR_LOCAL_MODEL;
  }
  return ensureGatewayDeviceKey(adapterType, next);
}

async function assertAdapterConfigConstraints(
  db: Db,
  companyId: string,
  adapterType: string | null | undefined,
  adapterConfig: Record<string, unknown>,
) {
  if (adapterType !== "opencode_local") return;
  const secretsSvc = secretService(db);
  const { config: runtimeConfig } = await secretsSvc.resolveAdapterConfigForRuntime(companyId, adapterConfig);
  const runtimeEnv = asRecord(runtimeConfig.env) ?? {};
  try {
    await ensureOpenCodeModelConfiguredAndAvailable({
      model: runtimeConfig.model,
      command: runtimeConfig.command,
      cwd: runtimeConfig.cwd,
      env: runtimeEnv,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw unprocessable(`Invalid opencode_local adapterConfig: ${reason}`);
  }
}

export async function assertExplicitAgentSelectedModelForHire(
  actorType: ActorInfo["actorType"],
  adapterType: string | null | undefined,
  adapterConfig: Record<string, unknown>,
) {
  if (actorType !== "agent") return;

  const selectedModel = asNonEmptyString(adapterConfig.model);
  const requiresExplicitModel =
    adapterType === "codex_local" || adapterType === "cursor" || adapterType === "opencode_local";

  if (!requiresExplicitModel) return;
  if (!selectedModel) {
    throw unprocessable(
      "Agent-created hires must set adapterConfig.model explicitly from the available models for that adapter",
    );
  }

  if (adapterType === "opencode_local") return;

  const discoveredModels = await listAdapterModels(adapterType ?? "");
  if (discoveredModels.length === 0) return;
  if (!discoveredModels.some((model) => model.id === selectedModel)) {
    throw unprocessable(
      `Agent-created hires must choose adapterConfig.model from the available ${adapterType} models`,
    );
  }
}

export function parseSourceIssueIds(input: {
  sourceIssueId?: string | null;
  sourceIssueIds?: string[];
}) {
  const values: string[] = [];
  if (Array.isArray(input.sourceIssueIds)) values.push(...input.sourceIssueIds);
  if (typeof input.sourceIssueId === "string" && input.sourceIssueId.length > 0) {
    values.push(input.sourceIssueId);
  }
  return Array.from(new Set(values));
}

async function findCeoAgent(db: Db, companyId: string) {
  const rows = await db
    .select({ id: agents.id })
    .from(agents)
    .where(and(eq(agents.companyId, companyId), eq(agents.role, "ceo")))
    .limit(1);
  return rows[0] ?? null;
}

function agentFolderSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "agent";
}

function buildDefaultAgentsMd(agent: { name: string; role: string; title?: string | null }) {
  return [
    `# ${agent.name}`,
    "",
    `Role: ${agent.title ?? agent.role}`,
    "",
    "## Mission",
    "",
    `Operate as ${agent.name} inside Paperclip and execute the responsibilities of the ${agent.title ?? agent.role} role.`,
    "",
    "## Responsibilities",
    "",
    "- Start from assigned issues and approval-related wakeups.",
    "- Use the Paperclip API as the system of record for work and coordination.",
    "- Leave concise comments when handing off, blocking, or completing work.",
    "",
    "## Operating Rules",
    "",
    "- Prefer concrete action over open-ended planning.",
    "- Do not invent API routes; use documented Paperclip endpoints only.",
    "- Stay within your assigned role and escalate when cross-functional approval is needed.",
    "",
  ].join("\n");
}

function buildDefaultHeartbeatMd(agent: { name: string }) {
  return [
    `# ${agent.name} Heartbeat`,
    "",
    "Record concise heartbeat notes here when needed.",
    "",
  ].join("\n");
}

async function ensureAgentWorkspaceBootstrap(input: {
  name: string;
  role: string;
  title?: string | null;
  adapterConfig: Record<string, unknown>;
}) {
  const instructionsFilePath = asNonEmptyString(input.adapterConfig.instructionsFilePath);
  if (!instructionsFilePath || !path.isAbsolute(instructionsFilePath)) {
    return { bootstrapped: false, reason: "instructions path missing or non-absolute" as const };
  }

  const folderPath = path.dirname(instructionsFilePath);
  const heartbeatPath = path.join(folderPath, "HEARTBEAT.md");

  await fs.mkdir(folderPath, { recursive: true });
  await fs.access(instructionsFilePath).catch(async () => {
    await fs.writeFile(
      instructionsFilePath,
      buildDefaultAgentsMd({ name: input.name, role: input.role, title: input.title }),
      "utf8",
    );
  });
  await fs.access(heartbeatPath).catch(async () => {
    await fs.writeFile(heartbeatPath, buildDefaultHeartbeatMd({ name: input.name }), "utf8");
  });

  return { bootstrapped: true as const, reason: null };
}

async function createAgentSetupTask(
  db: Db,
  companyId: string,
  agent: { id: string; name: string; role: string; title?: string | null },
) {
  const issues = issueService(db);
  const ceo = await findCeoAgent(db, companyId);
  const slug = agentFolderSlug(agent.name);
  const folderPath = `agents/${slug}`;

  await issues.create(companyId, {
    title: `Set up agent workspace for ${agent.name}`,
    description: [
      `Create the local folder and operating files for **${agent.name}** (${agent.title ?? agent.role}).`,
      "",
      "Required:",
      `1. Create folder \`${folderPath}/\``,
      `2. Create \`${folderPath}/AGENTS.md\` — role identity, mission, responsibilities, operating principles, team relationships`,
      `3. Create \`${folderPath}/HEARTBEAT.md\` — empty heartbeat template (agent will update it each run)`,
      "",
      "Use existing agent folders (e.g. `agents/ceo/`, `agents/cmo/`) as reference for format and structure.",
      `Then set the agent's instructions path: \`PATCH /api/agents/${agent.id}/instructions-path\` with \`{"path": "${folderPath}/AGENTS.md"}\``,
    ].join("\n"),
    status: ceo ? "todo" : "backlog",
    assigneeAgentId: ceo?.id ?? null,
    priority: "medium",
  });
}

export async function createAgentHire(db: Db, input: {
  companyId: string;
  actor: ActorInfo;
  hire: CreateAgentHire;
  strictSecretsMode?: boolean;
}) {
  const { companyId, actor, strictSecretsMode } = input;
  const hire = input.hire;
  const sourceIssueIds = parseSourceIssueIds(hire);
  const { sourceIssueId: _sourceIssueId, sourceIssueIds: _sourceIssueIds, skillSlugs: _skillSlugs = [], ...hireInput } = hire;
  const skillSlugs = [..._skillSlugs];

  const svc = agentService(db);
  const approvalsSvc = approvalService(db);
  const issueApprovalsSvc = issueApprovalService(db);
  const secretsSvc = secretService(db);
  const skillsSvc = agentSkillService(db);

  // When an agent hires another, inherit key config from the hiring agent
  // and auto-match marketing templates for skills, prompt, title, etc.
  if (actor.actorType === "agent" && actor.agentId) {
    const hiringAgent = await svc.getById(actor.agentId);
    if (hiringAgent) {
      const hiringConfig = asRecord(hiringAgent.adapterConfig) ?? {};
      const hiringRuntime = asRecord(hiringAgent.runtimeConfig) ?? {};
      const inputConfig = asRecord(hireInput.adapterConfig) ?? {};
      const inputRuntime = asRecord(hireInput.runtimeConfig) ?? {};

      if (!hireInput.adapterType) {
        hireInput.adapterType = hiringAgent.adapterType as CreateAgentHire["adapterType"];
      }
      if (!asNonEmptyString(inputConfig.cwd) && asNonEmptyString(hiringConfig.cwd)) {
        inputConfig.cwd = hiringConfig.cwd;
      }
      // Model is set later: marketing template tier takes priority, fallback to hiring agent's model
      const hiredRole = (hireInput.role ?? "general").toLowerCase();
      const isExecutiveHire = (EXECUTIVE_ROLES as readonly string[]).includes(hiredRole);
      if (isExecutiveHire && asNonEmptyString(hiringConfig.model)) {
        inputConfig.model = hiringConfig.model;
      } else if (!asNonEmptyString(inputConfig.model) && asNonEmptyString(hiringConfig.model)) {
        inputConfig.model = hiringConfig.model;
        inputConfig._modelInheritedFromHirer = true;
      }
      const slug = agentFolderSlug(hireInput.name ?? "agent");
      const effectiveCwd = asNonEmptyString(inputConfig.cwd) ?? asNonEmptyString(hiringConfig.cwd) ?? "";
      if (!asNonEmptyString(inputConfig.instructionsFilePath)) {
        const relative = `agents/${slug}/AGENTS.md`;
        inputConfig.instructionsFilePath = effectiveCwd
          ? path.resolve(effectiveCwd, relative)
          : relative;
      } else {
        const currentPath = asNonEmptyString(inputConfig.instructionsFilePath)!;
        if (!path.isAbsolute(currentPath) && effectiveCwd) {
          inputConfig.instructionsFilePath = path.resolve(effectiveCwd, currentPath);
        }
      }
      hireInput.adapterConfig = inputConfig;

      if (!inputRuntime.heartbeat && hiringRuntime.heartbeat) {
        inputRuntime.heartbeat = hiringRuntime.heartbeat;
        hireInput.runtimeConfig = inputRuntime;
      }

      if (!hireInput.reportsTo) {
        hireInput.reportsTo = actor.agentId;
      }

      // Auto-match marketing template by name to apply skills, title, icon, capabilities, prompt
      const hasTemplateAlready = !!(
        hireInput.metadata &&
        typeof hireInput.metadata === "object" &&
        "marketingTemplateId" in hireInput.metadata
      );
      if (!hasTemplateAlready) {
        const templateSvc = marketingAgentTemplateService();
        const allTemplates = templateSvc.list();
        const hireName = (hireInput.name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const matched = allTemplates.find((t) => {
          const templateName = t.hireDefaults.suggestedName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          const templateTitle = t.hireDefaults.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          return hireName === templateName || hireName === templateTitle || hireName.includes(templateName) || templateName.includes(hireName);
        });
        if (matched) {
          const existingAgents = await svc.list(companyId);
          const draft = templateSvc.createHireDraft(
            matched.id as import("@paperclipai/shared").MarketingAgentTemplateType,
            { existingAgents: existingAgents.map((a) => ({ id: a.id, name: a.name, role: a.role ?? "general", status: a.status, adapterType: a.adapterType ?? "cursor", adapterConfig: asRecord(a.adapterConfig), runtimeConfig: asRecord(a.runtimeConfig) })) },
          );
          if (draft) {
            if (!hireInput.title) hireInput.title = draft.title;
            if (!hireInput.icon) hireInput.icon = draft.icon;
            if (!hireInput.capabilities) hireInput.capabilities = draft.capabilities;
            if (!hireInput.role || hireInput.role === "general") hireInput.role = draft.role;
            if (skillSlugs.length === 0 && draft.skillSlugs && draft.skillSlugs.length > 0) {
              skillSlugs.push(...draft.skillSlugs);
            }
            const draftConfig = asRecord(draft.adapterConfig) ?? {};
            if (!asNonEmptyString(inputConfig.promptTemplate) && asNonEmptyString(draftConfig.promptTemplate)) {
              inputConfig.promptTemplate = draftConfig.promptTemplate;
              hireInput.adapterConfig = inputConfig;
            }
            if (!hireInput.metadata) hireInput.metadata = {};
            if (typeof hireInput.metadata === "object" && hireInput.metadata !== null) {
              (hireInput.metadata as Record<string, unknown>).marketingTemplateId = matched.id;
              (hireInput.metadata as Record<string, unknown>).marketingTemplateName = matched.name;
              (hireInput.metadata as Record<string, unknown>).autoMatchedFromHire = true;
            }

            // Apply preferred adapter if template specifies one and it's available
            if (matched.preferredAdapterType) {
              const preferredModels = await listAdapterModels(matched.preferredAdapterType);
              if (preferredModels.length > 0) {
                hireInput.adapterType = matched.preferredAdapterType as CreateAgentHire["adapterType"];
                (hireInput.metadata as Record<string, unknown>).adapterSelectedByTemplate = matched.preferredAdapterType;
              }
            }

            // Pick cost-appropriate model based on template tier instead of inheriting CEO's model
            if (matched.recommendedModelTier && inputConfig._modelInheritedFromHirer) {
              const effectiveAdapter = hireInput.adapterType ?? hiringAgent.adapterType ?? "cursor";
              const availableModels = await listAdapterModels(effectiveAdapter);
              const tierModel = pickModelForTier(effectiveAdapter, matched.recommendedModelTier, availableModels);
              if (tierModel) {
                inputConfig.model = tierModel;
                hireInput.adapterConfig = inputConfig;
                (hireInput.metadata as Record<string, unknown>).modelSelectedByTier = matched.recommendedModelTier;
              }
            }
            delete inputConfig._modelInheritedFromHirer;
            hireInput.adapterConfig = inputConfig;
          }
        }
      }

      // Clean up internal flag before persisting
      delete inputConfig._modelInheritedFromHirer;
      hireInput.adapterConfig = inputConfig;
    }
  }

  const requestedAdapterConfig = applyCreateDefaultsByAdapterType(
    hireInput.adapterType,
    ((hireInput.adapterConfig ?? {}) as Record<string, unknown>),
  );
  const normalizedAdapterConfig = await secretsSvc.normalizeAdapterConfigForPersistence(
    companyId,
    requestedAdapterConfig,
    { strictMode: strictSecretsMode === true },
  );
  await assertExplicitAgentSelectedModelForHire(actor.actorType, hireInput.adapterType, normalizedAdapterConfig);
  await assertAdapterConfigConstraints(db, companyId, hireInput.adapterType, normalizedAdapterConfig);

  const instrPath = asNonEmptyString(normalizedAdapterConfig.instructionsFilePath);
  if (instrPath && !path.isAbsolute(instrPath)) {
    const cwdForResolve =
      asNonEmptyString(normalizedAdapterConfig.cwd) || process.cwd();
    normalizedAdapterConfig.instructionsFilePath = path.resolve(cwdForResolve, instrPath);
  }

  const normalizedHireInput = {
    ...hireInput,
    adapterConfig: normalizedAdapterConfig,
  };

  const company = await db
    .select()
    .from(companies)
    .where(eq(companies.id, companyId))
    .then((rows) => rows[0] ?? null);
  if (!company) throw notFound("Company not found");

  const requiresApproval = company.requireBoardApprovalForNewAgents;
  const status = requiresApproval ? "pending_approval" : "idle";
  const agent = await svc.create(companyId, {
    ...normalizedHireInput,
    status,
    spentMonthlyCents: 0,
    lastHeartbeatAt: null,
  });

  if (skillSlugs.length > 0) {
    await skillsSvc.assignBySlugs(companyId, agent.id, skillSlugs);
  }

  if (!requiresApproval) {
    const hiredRole = (agent.role ?? "").toLowerCase();
    if ((EXECUTIVE_ROLES as readonly string[]).includes(hiredRole)) {
      const { executiveReviewService: execReviewSvc } = await import("./executive-review.js");
      const execReview = execReviewSvc(db);
      void execReview.onExecutiveActivated(agent.id, companyId).catch(() => {});
    }
  }

  const workspaceBootstrap = await ensureAgentWorkspaceBootstrap({
    name: agent.name,
    role: agent.role,
    title: agent.title,
    adapterConfig: (normalizedHireInput.adapterConfig ?? agent.adapterConfig) as Record<string, unknown>,
  }).catch(() => ({ bootstrapped: false as const, reason: "bootstrap_failed" as const }));

  const isMarketingTemplate = !!(
    hire.metadata &&
    typeof hire.metadata === "object" &&
    "marketingTemplateId" in hire.metadata
  );
  if (isMarketingTemplate && !workspaceBootstrap.bootstrapped) {
    await createAgentSetupTask(db, companyId, agent);
  }

  let approval: Awaited<ReturnType<typeof approvalsSvc.getById>> | null = null;
  if (requiresApproval) {
    const requestedAdapterType = normalizedHireInput.adapterType ?? agent.adapterType;
    const requestedAdapterConfig =
      redactEventPayload(
        (normalizedHireInput.adapterConfig ?? agent.adapterConfig) as Record<string, unknown>,
      ) ?? {};
    const requestedRuntimeConfig =
      redactEventPayload(
        (normalizedHireInput.runtimeConfig ?? agent.runtimeConfig) as Record<string, unknown>,
      ) ?? {};
    const requestedMetadata =
      redactEventPayload(
        ((normalizedHireInput.metadata ?? agent.metadata ?? {}) as Record<string, unknown>),
      ) ?? {};
    approval = await approvalsSvc.create(companyId, {
      type: "hire_agent",
      requestedByAgentId: actor.actorType === "agent" ? actor.actorId : null,
      requestedByUserId: actor.actorType === "user" ? actor.actorId : null,
      status: "pending",
      payload: {
        name: normalizedHireInput.name,
        role: normalizedHireInput.role,
        title: normalizedHireInput.title ?? null,
        icon: normalizedHireInput.icon ?? null,
        reportsTo: normalizedHireInput.reportsTo ?? null,
        capabilities: normalizedHireInput.capabilities ?? null,
        adapterType: requestedAdapterType,
        adapterConfig: requestedAdapterConfig,
        runtimeConfig: requestedRuntimeConfig,
        budgetMonthlyCents:
          typeof normalizedHireInput.budgetMonthlyCents === "number"
            ? normalizedHireInput.budgetMonthlyCents
            : agent.budgetMonthlyCents,
        metadata: requestedMetadata,
        agentId: agent.id,
        skillSlugs,
        requestedByAgentId: actor.actorType === "agent" ? actor.actorId : null,
        requestedConfigurationSnapshot: {
          adapterType: requestedAdapterType,
          adapterConfig: requestedAdapterConfig,
          runtimeConfig: requestedRuntimeConfig,
        },
      },
      decisionNote: null,
      decidedByUserId: null,
      decidedAt: null,
      updatedAt: new Date(),
    });

    if (sourceIssueIds.length > 0) {
      await issueApprovalsSvc.linkManyForApproval(approval.id, sourceIssueIds, {
        agentId: actor.actorType === "agent" ? actor.actorId : null,
        userId: actor.actorType === "user" ? actor.actorId : null,
      });
    }
  }

  await logActivity(db, {
    companyId,
    actorType: actor.actorType,
    actorId: actor.actorId,
    agentId: actor.agentId,
    runId: actor.runId,
    action: "agent.hire_created",
    entityType: "agent",
    entityId: agent.id,
    details: {
      name: agent.name,
      role: agent.role,
      requiresApproval,
      approvalId: approval?.id ?? null,
      issueIds: sourceIssueIds,
      skillSlugs,
      workspaceBootstrapped: workspaceBootstrap.bootstrapped,
      workspaceBootstrapReason: workspaceBootstrap.reason,
    },
  });

  if (approval) {
    await logActivity(db, {
      companyId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      agentId: actor.agentId,
      runId: actor.runId,
      action: "approval.created",
      entityType: "approval",
      entityId: approval.id,
      details: { type: approval.type, linkedAgentId: agent.id },
    });
  }

  return { agent, approval };
}

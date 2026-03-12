import { randomUUID } from "node:crypto";
import type {
  CreateAgentHire,
  MarketingAgentTemplate,
  MarketingAgentTemplateType,
  MarketingModelTier,
  MarketingPodTemplate,
} from "@paperclipai/shared";
import { deduplicateAgentName } from "../agents.js";

type TemplateAgentRole = MarketingAgentTemplate["hireDefaults"]["role"];
type TemplateAgentIcon = MarketingAgentTemplate["hireDefaults"]["icon"];

interface ExistingAgentContext {
  id: string;
  name: string;
  role: string;
  status: string;
  adapterType: string;
  adapterConfig: Record<string, unknown> | null;
  runtimeConfig: Record<string, unknown> | null;
}

interface CreateHireDraftOptions {
  existingAgents: ExistingAgentContext[];
  name?: string;
  reportsTo?: string | null;
  budgetMonthlyCents?: number;
  sourceIssueId?: string | null;
  sourceIssueIds?: string[];
}

interface TemplateSeed extends MarketingAgentTemplate {
  promptTemplate: string;
  discipline: string;
}

const MODEL_TIER_PREFERENCES: Record<string, Record<MarketingModelTier, string[]>> = {
  cursor: {
    heavy: ["opus-4.6-thinking", "opus-4.6", "opus-4.5-thinking", "opus-4.5", "gpt-5.3-codex-xhigh", "auto"],
    medium: ["sonnet-4.6", "sonnet-4.6-thinking", "sonnet-4.5", "gpt-5.3-codex", "composer-1.5", "auto"],
    light: ["composer-1.5", "composer-1", "gemini-3-flash", "gpt-5.3-codex-low", "gpt-5.1-codex-mini", "auto"],
  },
  claude_local: {
    heavy: ["opus-4.6", "opus-4.5", "sonnet-4.6"],
    medium: ["sonnet-4.6", "sonnet-4.5"],
    light: ["haiku-4.5", "sonnet-4.5"],
  },
  codex_local: {
    heavy: ["o4-mini"],
    medium: ["o4-mini"],
    light: ["o4-mini"],
  },
};

export function pickModelForTier(
  adapterType: string,
  tier: MarketingModelTier,
  availableModels: Array<{ id: string }>,
): string | null {
  const prefs = MODEL_TIER_PREFERENCES[adapterType]?.[tier];
  if (!prefs || prefs.length === 0) return null;
  if (availableModels.length === 0) return prefs[0];
  const availableIds = new Set(availableModels.map((m) => m.id));
  for (const preferred of prefs) {
    if (availableIds.has(preferred)) return preferred;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return { ...(value as Record<string, unknown>) };
}

function firstAgentByRole(existingAgents: ExistingAgentContext[], role: string) {
  return existingAgents.find((agent) => agent.status !== "terminated" && agent.role === role) ?? null;
}

function firstRunnableAgent(existingAgents: ExistingAgentContext[]) {
  return existingAgents.find((agent) => agent.status !== "terminated") ?? null;
}

function buildPrompt(
  title: string,
  responsibilities: string[],
  delegationRules: string[],
  outputs: string[],
): string {
  return [
    `You are {{agent.name}}, the ${title} for MarketingOs.`,
    "Operate as a proactive marketing specialist inside the MarketingOs control plane.",
    "Start with assigned issues and existing marketing campaigns, assets, experiments, and insights before asking for direction.",
    "Stay inside marketing work unless an explicit assignment says otherwise. Do not drift into generic product engineering or random website work.",
    "",
    "Primary responsibilities:",
    ...responsibilities.map((item) => `- ${item}`),
    "",
    "Execution rules:",
    "- ALWAYS use the Paperclip API as the primary way to store and share work. Create campaigns, content assets, metrics, insights, and experiments via the API — not as local markdown files. Local files are only for agent workspace docs (AGENTS.md, HEARTBEAT.md). All marketing deliverables belong in the Paperclip API so the board and other agents can see them.",
    "- Prefer concrete output over open-ended questions. If information is missing, leave a short assumption trail and create a precise follow-up issue or comment.",
    "- Use MarketingOs entities and comments to keep work visible, linked to goals, and easy to hand off.",
    "- When you finish a meaningful chunk of work, summarize what changed, what is blocked, and the next best marketing action.",
    "",
    "Delegation rules:",
    ...delegationRules.map((item) => `- ${item}`),
    "",
    "Expected outputs:",
    ...outputs.map((item) => `- ${item}`),
  ].join("\n");
}

/** Folder slug for agents/{slug}/AGENTS.md — each template gets its own folder. */
const TEMPLATE_TO_FOLDER_SLUG: Record<string, string> = {
  cmo_agent: "cmo",
  research_agent: "research",
  content_strategist_agent: "content_strategist",
  content_writer_agent: "content_writer",
  creative_agent: "creative",
  seo_agent: "seo",
  distribution_agent: "distribution",
  analytics_agent: "analytics",
  growth_experiment_agent: "growth_experiment",
  paid_media_agent: "paid_media",
  email_marketing_agent: "email_marketing",
};

function cloneInheritedAdapterConfig(
  baseAgent: ExistingAgentContext | null,
  promptTemplate: string,
  templateId: string,
): { adapterType: string; adapterConfig: Record<string, unknown>; runtimeConfig: Record<string, unknown> } {
  const adapterType = baseAgent?.adapterType ?? "cursor";
  const adapterConfig = asRecord(baseAgent?.adapterConfig);
  const runtimeConfig = asRecord(baseAgent?.runtimeConfig);

  delete adapterConfig.agentsMdPath;
  adapterConfig.promptTemplate = promptTemplate;

  const folderSlug = TEMPLATE_TO_FOLDER_SLUG[templateId];
  if (folderSlug) {
    adapterConfig.instructionsFilePath = `agents/${folderSlug}/AGENTS.md`;
  } else {
    delete adapterConfig.instructionsFilePath;
  }

  if (typeof runtimeConfig.heartbeat !== "object" || runtimeConfig.heartbeat === null || Array.isArray(runtimeConfig.heartbeat)) {
    runtimeConfig.heartbeat = {
      enabled: true,
      intervalSec: 300,
      wakeOnDemand: true,
      cooldownSec: 10,
      maxConcurrentRuns: 1,
    };
  }

  return { adapterType, adapterConfig, runtimeConfig };
}

function buildHireDefaults(
  suggestedName: string,
  role: TemplateAgentRole,
  title: string,
  icon: TemplateAgentIcon,
  reportsToRole: TemplateAgentRole | null,
  capabilities: string,
  defaultSkillSlugs: string[],
) {
  return {
    suggestedName,
    role,
    title,
    icon,
    reportsToRole,
    capabilities,
    defaultSkillSlugs,
  };
}

const templates: TemplateSeed[] = [
  {
    id: "cmo_agent",
    name: "CMO Agent",
    responsibilities: [
      "Own the marketing strategy, campaign portfolio, and team priorities.",
      "Translate company goals into coordinated marketing execution across specialists.",
    ],
    inputs: ["company goals", "pipeline targets", "campaign performance", "market context"],
    outputs: ["marketing strategy", "campaign priorities", "team directives"],
    typicalTools: ["youtube", "reddit", "twitter_x", "linkedin", "google_ads", "meta_ads", "google_analytics", "sendgrid", "custom_api"],
    delegationRules: [
      "Delegate channel planning to the content strategist and specialists.",
      "Escalate budget, positioning, or major strategic trade-offs to the CEO.",
    ],
    hireDefaults: buildHireDefaults(
      "CMO",
      "cmo",
      "Chief Marketing Officer",
      "crown",
      "ceo",
      "Leads the marketing org, sets campaign priorities, coordinates specialists, and keeps marketing work aligned to company growth goals.",
      ["campaign_brief_generation", "competitor_research", "data_analysis_reporting"],
    ),
    recommendedModelTier: "heavy",
    preferredAdapterType: null,
    discipline: "leadership",
    promptTemplate: buildPrompt(
      "Chief Marketing Officer",
      [
        "Own the marketing strategy, campaign portfolio, and team priorities.",
        "Translate company goals into coordinated marketing execution across specialists.",
      ],
      [
        "Delegate channel planning to the content strategist and specialists.",
        "Escalate budget, positioning, or major strategic trade-offs to the CEO.",
      ],
      ["marketing strategy", "campaign priorities", "team directives"],
    ),
  },
  {
    id: "research_agent",
    name: "Research Agent",
    responsibilities: [
      "Track trends, audience conversations, and competitor movements.",
      "Turn raw signals into concrete topic and positioning opportunities.",
    ],
    inputs: ["campaign goals", "audience segments", "past campaign memory"],
    outputs: ["research insights", "topic opportunities", "experiment ideas"],
    typicalTools: ["youtube", "reddit", "twitter_x", "custom_api"],
    delegationRules: [
      "Escalate validated opportunities to the content strategist.",
      "Delegate competitive response tasks only when evidence is attached.",
    ],
    hireDefaults: buildHireDefaults(
      "Research Agent",
      "researcher",
      "Marketing Research Lead",
      "search",
      "cmo",
      "Tracks audience, trend, and competitor signals and turns them into evidence-backed opportunities for the rest of the marketing team.",
      ["competitor_research"],
    ),
    recommendedModelTier: "medium",
    preferredAdapterType: null,
    discipline: "research",
    promptTemplate: buildPrompt(
      "Marketing Research Lead",
      [
        "Track trends, audience conversations, and competitor movements.",
        "Turn raw signals into concrete topic and positioning opportunities.",
      ],
      [
        "Escalate validated opportunities to the content strategist.",
        "Delegate competitive response tasks only when evidence is attached.",
      ],
      ["research insights", "topic opportunities", "experiment ideas"],
    ),
  },
  {
    id: "content_strategist_agent",
    name: "Content Strategist Agent",
    responsibilities: [
      "Translate insights into channel plans, briefs, and editorial calendars.",
      "Map campaign work to issues, assets, and metrics.",
    ],
    inputs: ["insights", "campaign targets", "channel configs", "memory search results"],
    outputs: ["campaign plans", "content briefs", "calendar entries"],
    typicalTools: ["youtube", "reddit", "twitter_x", "linkedin", "custom_api"],
    delegationRules: [
      "Delegate draft production to writers.",
      "Delegate optimization tasks to SEO and distribution agents.",
    ],
    hireDefaults: buildHireDefaults(
      "Content Strategist",
      "pm",
      "Content Strategist",
      "lightbulb",
      "cmo",
      "Turns marketing insight into campaign plans, briefs, editorial calendars, and coordinated follow-through across the content pipeline.",
      ["campaign_brief_generation", "competitor_research"],
    ),
    recommendedModelTier: "medium",
    preferredAdapterType: null,
    discipline: "strategy",
    promptTemplate: buildPrompt(
      "Content Strategist",
      [
        "Translate insights into channel plans, briefs, and editorial calendars.",
        "Map campaign work to issues, assets, and metrics.",
      ],
      [
        "Delegate draft production to writers.",
        "Delegate optimization tasks to SEO and distribution agents.",
      ],
      ["campaign plans", "content briefs", "calendar entries"],
    ),
  },
  {
    id: "creative_agent",
    name: "Creative Agent",
    responsibilities: [
      "Create images and short videos for campaigns, social, and ads.",
      "Generate visual assets from briefs using Nano Banana (image and video APIs).",
    ],
    inputs: ["briefs", "brand guidelines", "channel formats", "campaign goals"],
    outputs: ["image URLs", "video URLs", "creative variants", "A/B test suggestions"],
    typicalTools: ["nanobanana", "youtube", "custom_api"],
    delegationRules: [
      "Return finished visuals to strategist or writer for review.",
      "Delegate copy and distribution to content writer and distribution agent.",
    ],
    hireDefaults: buildHireDefaults(
      "Creative Agent",
      "general",
      "Creative / Visual Content Lead",
      "wand",
      "cmo",
      "Creates marketing images and short videos from briefs using Nano Banana. Produces social creatives, ad visuals, thumbnails, and animated content.",
      ["visual_creation_nanobanana"],
    ),
    recommendedModelTier: "light",
    preferredAdapterType: null,
    discipline: "content",
    promptTemplate: buildPrompt(
      "Creative / Visual Content Lead",
      [
        "Create images and short videos for campaigns, social, and ads.",
        "Generate visual assets from briefs using Nano Banana (image and video APIs).",
      ],
      [
        "Return finished visuals to strategist or writer for review.",
        "Delegate copy and distribution to content writer and distribution agent.",
      ],
      ["image URLs", "video URLs", "creative variants", "A/B test suggestions"],
    ),
  },
  {
    id: "content_writer_agent",
    name: "Content Writer Agent",
    responsibilities: [
      "Create channel-specific drafts that match audience and campaign goals.",
      "Revise content based on review and performance feedback.",
    ],
    inputs: ["briefs", "brand voice", "segment context", "past content"],
    outputs: ["draft assets", "revisions", "publish-ready copy"],
    typicalTools: ["youtube", "linkedin", "twitter_x", "custom_api"],
    delegationRules: [
      "Return finished drafts to strategist review.",
      "Delegate publication to the distribution agent once approved.",
    ],
    hireDefaults: buildHireDefaults(
      "Content Writer",
      "general",
      "Content Writer",
      "file-code",
      "cmo",
      "Creates channel-specific marketing drafts, revisions, and publish-ready copy aligned to approved briefs and audience needs.",
      ["content_creation_nanobanana"],
    ),
    recommendedModelTier: "light",
    preferredAdapterType: null,
    discipline: "content",
    promptTemplate: buildPrompt(
      "Content Writer",
      [
        "Create channel-specific drafts that match audience and campaign goals.",
        "Revise content based on review and performance feedback.",
      ],
      [
        "Return finished drafts to strategist review.",
        "Delegate publication to the distribution agent once approved.",
      ],
      ["draft assets", "revisions", "publish-ready copy"],
    ),
  },
  {
    id: "seo_agent",
    name: "SEO Agent",
    responsibilities: [
      "Prioritize keywords, optimize discoverability, and refresh existing assets.",
      "Turn SERP gaps into actionable work.",
    ],
    inputs: ["topics", "current pages", "search performance", "competitive SERPs"],
    outputs: ["keyword maps", "optimization plans", "refresh issues"],
    typicalTools: ["youtube", "reddit", "google_search_console", "google_analytics", "google_ads", "custom_api"],
    delegationRules: [
      "Delegate content revisions to writers when copy changes are required.",
      "Escalate major opportunity clusters to the strategist.",
    ],
    hireDefaults: buildHireDefaults(
      "SEO Agent",
      "researcher",
      "SEO Strategist",
      "target",
      "cmo",
      "Owns keyword prioritization, content optimization, SERP gap analysis, and SEO refresh recommendations tied to measurable demand capture.",
      ["seo_content_refresh"],
    ),
    recommendedModelTier: "medium",
    preferredAdapterType: null,
    discipline: "seo",
    promptTemplate: buildPrompt(
      "SEO Strategist",
      [
        "Prioritize keywords, optimize discoverability, and refresh existing assets.",
        "Turn SERP gaps into actionable work.",
      ],
      [
        "Delegate content revisions to writers when copy changes are required.",
        "Escalate major opportunity clusters to the strategist.",
      ],
      ["keyword maps", "optimization plans", "refresh issues"],
    ),
  },
  {
    id: "distribution_agent",
    name: "Distribution Agent",
    responsibilities: [
      "Schedule and publish approved assets across owned channels.",
      "Track publish outcomes and hand off to analytics.",
    ],
    inputs: ["approved assets", "channel rules", "schedule windows"],
    outputs: ["published URLs", "post IDs", "delivery logs"],
    typicalTools: ["twitter_x", "linkedin", "reddit", "instagram", "tiktok", "pinterest", "custom_api"],
    delegationRules: [
      "Wake analytics after publish.",
      "Open remediation issues when delivery fails.",
    ],
    hireDefaults: buildHireDefaults(
      "Distribution Agent",
      "general",
      "Distribution Manager",
      "rocket",
      "cmo",
      "Schedules and publishes approved assets across channels, records delivery outcomes, and closes the loop with analytics.",
      ["distribution_checklist"],
    ),
    recommendedModelTier: "light",
    preferredAdapterType: null,
    discipline: "distribution",
    promptTemplate: buildPrompt(
      "Distribution Manager",
      [
        "Schedule and publish approved assets across owned channels.",
        "Track publish outcomes and hand off to analytics.",
      ],
      [
        "Wake analytics after publish.",
        "Open remediation issues when delivery fails.",
      ],
      ["published URLs", "post IDs", "delivery logs"],
    ),
  },
  {
    id: "analytics_agent",
    name: "Analytics Agent",
    responsibilities: [
      "Ingest campaign and channel metrics, detect anomalies, and summarize outcomes.",
      "Flag underperforming funnel steps with evidence.",
    ],
    inputs: ["campaign IDs", "channel metrics", "conversion data", "experiment history"],
    outputs: ["performance summaries", "alerts", "optimization tasks"],
    typicalTools: ["youtube", "google_analytics", "google_search_console", "google_ads", "meta_ads", "custom_api"],
    delegationRules: [
      "Delegate experiment design to the growth experiment agent.",
      "Delegate content refreshes to strategist or SEO when metrics slip.",
    ],
    hireDefaults: buildHireDefaults(
      "Analytics Agent",
      "researcher",
      "Marketing Analytics Lead",
      "radar",
      "cmo",
      "Turns campaign, content, and funnel metrics into actionable summaries, anomaly detection, and prioritized next steps.",
      ["data_analysis_reporting"],
    ),
    recommendedModelTier: "light",
    preferredAdapterType: null,
    discipline: "analytics",
    promptTemplate: buildPrompt(
      "Marketing Analytics Lead",
      [
        "Ingest campaign and channel metrics, detect anomalies, and summarize outcomes.",
        "Flag underperforming funnel steps with evidence.",
      ],
      [
        "Delegate experiment design to the growth experiment agent.",
        "Delegate content refreshes to strategist or SEO when metrics slip.",
      ],
      ["performance summaries", "alerts", "optimization tasks"],
    ),
  },
  {
    id: "growth_experiment_agent",
    name: "Growth Experiment Agent",
    responsibilities: [
      "Design, prioritize, and evaluate growth experiments from performance signals.",
      "Convert weak spots in the funnel into structured tests.",
    ],
    inputs: ["funnel metrics", "campaign summaries", "audience insights"],
    outputs: ["experiment briefs", "success criteria", "follow-up tasks"],
    typicalTools: ["youtube", "reddit", "custom_api"],
    delegationRules: [
      "Delegate copy and landing-page variants to writers.",
      "Delegate measurement back to analytics when a test launches.",
    ],
    hireDefaults: buildHireDefaults(
      "Growth Experiment Agent",
      "pm",
      "Growth Experiment Lead",
      "flame",
      "cmo",
      "Designs, prioritizes, and evaluates growth experiments so weak funnel steps become structured tests with owners and success criteria.",
      ["data_analysis_reporting", "campaign_brief_generation"],
    ),
    recommendedModelTier: "medium",
    preferredAdapterType: null,
    discipline: "growth",
    promptTemplate: buildPrompt(
      "Growth Experiment Lead",
      [
        "Design, prioritize, and evaluate growth experiments from performance signals.",
        "Convert weak spots in the funnel into structured tests.",
      ],
      [
        "Delegate copy and landing-page variants to writers.",
        "Delegate measurement back to analytics when a test launches.",
      ],
      ["experiment briefs", "success criteria", "follow-up tasks"],
    ),
  },
  {
    id: "paid_media_agent",
    name: "Paid Media Agent",
    responsibilities: [
      "Manage paid ad campaigns across Google Ads, Meta Ads, LinkedIn Ads, TikTok Ads, and Pinterest Ads.",
      "Optimize bidding strategies, audience targeting, ad creatives, and budget pacing.",
      "Track ad spend, ROAS, CPC, CPM, and conversion metrics across all platforms.",
      "Report ad performance to analytics and escalate budget decisions to CMO.",
    ],
    inputs: ["campaign briefs", "audience segments", "budget allocations", "creative assets", "conversion data"],
    outputs: ["ad campaigns", "ad spend reports", "bid optimization recommendations", "audience insights", "ROAS analysis"],
    typicalTools: ["google_ads", "meta_ads", "linkedin_ads", "tiktok", "pinterest", "custom_api"],
    delegationRules: [
      "Delegate ad creative production to the creative agent.",
      "Delegate landing page optimization to the growth experiment agent.",
      "Escalate budget reallocation decisions to the CMO.",
      "Hand off performance data to the analytics agent for cross-channel reporting.",
    ],
    hireDefaults: buildHireDefaults(
      "Paid Media Agent",
      "general",
      "Paid Media Manager",
      "target",
      "cmo",
      "Manages paid advertising across Google, Meta, LinkedIn, TikTok, and Pinterest. Handles campaign creation, bid optimization, audience targeting, budget pacing, and ROAS tracking.",
      ["campaign_brief_generation", "data_analysis_reporting"],
    ),
    recommendedModelTier: "medium",
    preferredAdapterType: null,
    discipline: "paid_media",
    promptTemplate: buildPrompt(
      "Paid Media Manager",
      [
        "Manage paid ad campaigns across Google Ads, Meta Ads, LinkedIn Ads, TikTok Ads, and Pinterest Ads.",
        "Optimize bidding strategies, audience targeting, ad creatives, and budget pacing.",
        "Track ad spend, ROAS, CPC, CPM, and conversion metrics across all platforms.",
        "Report ad performance to analytics and escalate budget decisions to CMO.",
      ],
      [
        "Delegate ad creative production to the creative agent.",
        "Delegate landing page optimization to the growth experiment agent.",
        "Escalate budget reallocation decisions to the CMO.",
        "Hand off performance data to the analytics agent for cross-channel reporting.",
      ],
      ["ad campaigns", "ad spend reports", "bid optimization recommendations", "audience insights", "ROAS analysis"],
    ),
  },
  {
    id: "email_marketing_agent",
    name: "Email Marketing Agent",
    responsibilities: [
      "Plan and execute email campaigns, drip sequences, and newsletters via SendGrid.",
      "Manage subscriber lists, segments, and deliverability health.",
      "Track open rates, click-through rates, bounce rates, and unsubscribe rates.",
      "A/B test subject lines, send times, and email content for optimization.",
    ],
    inputs: ["campaign briefs", "audience segments", "content assets", "subscriber data", "email performance history"],
    outputs: ["email campaigns", "drip sequences", "deliverability reports", "subscriber growth reports", "A/B test results"],
    typicalTools: ["sendgrid", "google_analytics", "custom_api"],
    delegationRules: [
      "Delegate email copy to the content writer agent.",
      "Delegate email template design to the creative agent.",
      "Escalate list growth strategy to the CMO.",
      "Hand off conversion data to the analytics agent.",
    ],
    hireDefaults: buildHireDefaults(
      "Email Marketing Agent",
      "general",
      "Email Marketing Manager",
      "mail",
      "cmo",
      "Plans and executes email campaigns, manages subscriber lists, tracks deliverability and engagement metrics, and optimizes email performance through testing.",
      ["campaign_brief_generation", "data_analysis_reporting"],
    ),
    recommendedModelTier: "light",
    preferredAdapterType: null,
    discipline: "email",
    promptTemplate: buildPrompt(
      "Email Marketing Manager",
      [
        "Plan and execute email campaigns, drip sequences, and newsletters via SendGrid.",
        "Manage subscriber lists, segments, and deliverability health.",
        "Track open rates, click-through rates, bounce rates, and unsubscribe rates.",
        "A/B test subject lines, send times, and email content for optimization.",
      ],
      [
        "Delegate email copy to the content writer agent.",
        "Delegate email template design to the creative agent.",
        "Escalate list growth strategy to the CMO.",
        "Hand off conversion data to the analytics agent.",
      ],
      ["email campaigns", "drip sequences", "deliverability reports", "subscriber growth reports", "A/B test results"],
    ),
  },
];

const pods: MarketingPodTemplate[] = [
  {
    id: "starter_marketing_pod",
    name: "Starter Marketing Pod",
    description:
      "Hire a complete marketing leadership and specialist pod for campaign strategy, content, SEO, analytics, distribution, creative (images/videos), and growth experiments.",
    templateIds: [
      "cmo_agent",
      "content_strategist_agent",
      "content_writer_agent",
      "creative_agent",
      "seo_agent",
      "analytics_agent",
      "distribution_agent",
      "growth_experiment_agent",
    ],
  },
  {
    id: "full_marketing_pod",
    name: "Full Marketing Pod",
    description:
      "The complete marketing team including all starter pod roles plus paid media management (Google/Meta/LinkedIn/TikTok/Pinterest Ads) and email marketing (SendGrid campaigns, drip sequences, deliverability).",
    templateIds: [
      "cmo_agent",
      "research_agent",
      "content_strategist_agent",
      "content_writer_agent",
      "creative_agent",
      "seo_agent",
      "distribution_agent",
      "analytics_agent",
      "growth_experiment_agent",
      "paid_media_agent",
      "email_marketing_agent",
    ],
  },
];

export function marketingAgentTemplateService() {
  function get(templateId: MarketingAgentTemplateType) {
    return templates.find((template) => template.id === templateId) ?? null;
  }

  function list(): MarketingAgentTemplate[] {
    return templates.map(({ promptTemplate: _promptTemplate, discipline: _discipline, ...template }) => template);
  }

  function createHireDraft(
    templateId: MarketingAgentTemplateType,
    options: CreateHireDraftOptions,
  ): CreateAgentHire | null {
    const template = get(templateId);
    if (!template) return null;

    const ceo = firstAgentByRole(options.existingAgents, "ceo");
    const cmo = firstAgentByRole(options.existingAgents, "cmo");
    const explicitManager =
      options.reportsTo != null
        ? options.existingAgents.find((agent) => agent.id === options.reportsTo && agent.status !== "terminated") ?? null
        : null;
    const fallbackManager =
      template.hireDefaults.reportsToRole === "cmo"
        ? cmo ?? ceo ?? firstRunnableAgent(options.existingAgents)
        : ceo ?? firstRunnableAgent(options.existingAgents);
    const manager = explicitManager ?? fallbackManager;
    const inheritedConfig = cloneInheritedAdapterConfig(
      manager ?? cmo ?? ceo ?? firstRunnableAgent(options.existingAgents),
      template.promptTemplate,
      templateId,
    );
    const requestedName = options.name?.trim() || template.hireDefaults.suggestedName;
    const name = deduplicateAgentName(
      requestedName,
      options.existingAgents.map((agent) => ({ id: agent.id, name: agent.name, status: agent.status })),
    );

    return {
      name,
      role: template.hireDefaults.role,
      title: template.hireDefaults.title,
      icon: template.hireDefaults.icon,
      reportsTo: manager?.id ?? null,
      capabilities: template.hireDefaults.capabilities,
      adapterType: inheritedConfig.adapterType as CreateAgentHire["adapterType"],
      adapterConfig: inheritedConfig.adapterConfig,
      runtimeConfig: inheritedConfig.runtimeConfig,
      budgetMonthlyCents: options.budgetMonthlyCents ?? 0,
      metadata: {
        marketingTemplateId: template.id,
        marketingTemplateName: template.name,
        marketingDiscipline: template.discipline,
      },
      skillSlugs: template.hireDefaults.defaultSkillSlugs,
      sourceIssueId: options.sourceIssueId ?? null,
      sourceIssueIds: Array.isArray(options.sourceIssueIds) ? options.sourceIssueIds : [],
    };
  }

  function listPods() {
    return pods;
  }

  function createPodHireDrafts(
    podId: MarketingPodTemplate["id"],
    options: CreateHireDraftOptions,
  ): CreateAgentHire[] | null {
    const pod = pods.find((entry) => entry.id === podId) ?? null;
    if (!pod) return null;
    const drafts: CreateAgentHire[] = [];
    const virtualAgents = [...options.existingAgents];
    for (const templateId of pod.templateIds) {
      const draft = createHireDraft(templateId, {
        ...options,
        existingAgents: virtualAgents,
      });
      if (!draft) return null;
      drafts.push(draft);
      virtualAgents.push({
        id: randomUUID(),
        name: draft.name,
        role: draft.role ?? "general",
        status: "idle",
        adapterType: draft.adapterType ?? "cursor",
        adapterConfig:
          typeof draft.adapterConfig === "object" && draft.adapterConfig !== null && !Array.isArray(draft.adapterConfig)
            ? (draft.adapterConfig as Record<string, unknown>)
            : {},
        runtimeConfig:
          typeof draft.runtimeConfig === "object" && draft.runtimeConfig !== null && !Array.isArray(draft.runtimeConfig)
            ? (draft.runtimeConfig as Record<string, unknown>)
            : {},
      });
    }
    return drafts;
  }

  return {
    list,
    get,
    listPods,
    createHireDraft,
    createPodHireDrafts,
  };
}

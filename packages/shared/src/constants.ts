export const COMPANY_STATUSES = ["active", "paused", "archived"] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

export const DEPLOYMENT_MODES = ["local_trusted", "authenticated"] as const;
export type DeploymentMode = (typeof DEPLOYMENT_MODES)[number];

export const DEPLOYMENT_EXPOSURES = ["private", "public"] as const;
export type DeploymentExposure = (typeof DEPLOYMENT_EXPOSURES)[number];

export const AUTH_BASE_URL_MODES = ["auto", "explicit"] as const;
export type AuthBaseUrlMode = (typeof AUTH_BASE_URL_MODES)[number];

export const AGENT_STATUSES = [
  "active",
  "paused",
  "idle",
  "running",
  "error",
  "pending_approval",
  "terminated",
] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

export const AGENT_ADAPTER_TYPES = [
  "process",
  "http",
  "claude_local",
  "codex_local",
  "opencode_local",
  "pi_local",
  "cursor",
  "openclaw_gateway",
] as const;
export type AgentAdapterType = (typeof AGENT_ADAPTER_TYPES)[number];

export const AGENT_ROLES = [
  "ceo",
  "cto",
  "cmo",
  "cfo",
  "cco",
  "engineer",
  "designer",
  "pm",
  "qa",
  "devops",
  "researcher",
  "general",
] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

export const EXECUTIVE_ROLES = ["ceo", "cfo", "cco", "cmo"] as const;
export type ExecutiveRole = (typeof EXECUTIVE_ROLES)[number];

export const REVIEW_BOARD_ROLES: readonly AgentRole[] = EXECUTIVE_ROLES;

export const AGENT_ROLE_LABELS: Record<AgentRole, string> = {
  ceo: "CEO",
  cto: "CTO",
  cmo: "CMO",
  cfo: "CFO",
  cco: "CCO",
  engineer: "Engineer",
  designer: "Designer",
  pm: "PM",
  qa: "QA",
  devops: "DevOps",
  researcher: "Researcher",
  general: "General",
};

export const AGENT_ICON_NAMES = [
  "bot",
  "cpu",
  "brain",
  "zap",
  "rocket",
  "code",
  "terminal",
  "shield",
  "eye",
  "search",
  "wrench",
  "hammer",
  "lightbulb",
  "sparkles",
  "star",
  "heart",
  "flame",
  "bug",
  "cog",
  "database",
  "globe",
  "lock",
  "mail",
  "message-square",
  "file-code",
  "git-branch",
  "package",
  "puzzle",
  "target",
  "wand",
  "atom",
  "circuit-board",
  "radar",
  "swords",
  "telescope",
  "microscope",
  "crown",
  "gem",
  "hexagon",
  "pentagon",
  "fingerprint",
] as const;
export type AgentIconName = (typeof AGENT_ICON_NAMES)[number];

export const ISSUE_STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
  "blocked",
  "cancelled",
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const ISSUE_PRIORITIES = ["critical", "high", "medium", "low"] as const;
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export const GOAL_LEVELS = ["company", "team", "agent", "task"] as const;
export type GoalLevel = (typeof GOAL_LEVELS)[number];

export const GOAL_STATUSES = ["planned", "active", "achieved", "cancelled"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const PROJECT_STATUSES = [
  "backlog",
  "planned",
  "in_progress",
  "completed",
  "cancelled",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const MARKETING_CHANNEL_TYPES = [
  "blog",
  "x",
  "linkedin",
  "newsletter",
  "reddit",
  "seo",
  "analytics",
  "google_ads",
  "meta_ads",
  "instagram",
  "tiktok",
  "pinterest",
  "youtube",
  "email",
  "linkedin_ads",
  "tiktok_ads",
  "pinterest_ads",
] as const;
export type MarketingChannelType = (typeof MARKETING_CHANNEL_TYPES)[number];

export const MARKETING_CAMPAIGN_STATUSES = [
  "draft",
  "planned",
  "active",
  "paused",
  "completed",
  "cancelled",
] as const;
export type MarketingCampaignStatus = (typeof MARKETING_CAMPAIGN_STATUSES)[number];

export const MARKETING_CONTENT_TYPES = [
  "blog_post",
  "social_post",
  "newsletter",
  "landing_page",
  "seo_refresh",
  "ad_creative",
  "email_campaign",
  "video_ad",
  "display_ad",
  "carousel_ad",
  "reel",
  "pin",
] as const;
export type MarketingContentType = (typeof MARKETING_CONTENT_TYPES)[number];

export const MARKETING_CONTENT_STATUSES = [
  "draft",
  "planned",
  "in_review",
  "approved",
  "scheduled",
  "published",
  "failed",
  "archived",
] as const;
export type MarketingContentStatus = (typeof MARKETING_CONTENT_STATUSES)[number];

export const MARKETING_EXPERIMENT_STATUSES = [
  "draft",
  "planned",
  "running",
  "paused",
  "won",
  "lost",
  "inconclusive",
  "completed",
  "cancelled",
] as const;
export type MarketingExperimentStatus = (typeof MARKETING_EXPERIMENT_STATUSES)[number];

export const MARKETING_METRIC_TYPES = [
  "impressions",
  "clicks",
  "sessions",
  "signups",
  "mqls",
  "sqls",
  "conversions",
  "revenue",
  "ctr",
  "cvr",
  "cac",
  "roas",
  "cpc",
  "cpm",
  "cpv",
  "ad_spend",
  "reach",
  "frequency",
  "engagement_rate",
  "bounce_rate",
  "avg_position",
  "open_rate",
  "click_to_open_rate",
  "unsubscribes",
  "deliverability",
  "followers",
  "shares",
  "saves",
  "video_views",
  "watch_time",
] as const;
export type MarketingMetricType = (typeof MARKETING_METRIC_TYPES)[number];

export const MARKETING_INSIGHT_TYPES = [
  "trend",
  "competitor",
  "audience",
  "content_performance",
  "seo_opportunity",
  "experiment_result",
  "ad_performance",
  "email_performance",
  "channel_attribution",
  "keyword_opportunity",
  "budget_optimization",
] as const;
export type MarketingInsightType = (typeof MARKETING_INSIGHT_TYPES)[number];

export const MARKETING_MEMORY_SOURCE_TYPES = [
  "campaign_history",
  "content_asset",
  "audience_insight",
  "experiment_result",
  "research_note",
  "ad_performance_snapshot",
  "email_campaign_result",
  "seo_ranking_snapshot",
  "social_engagement_data",
  "attribution_report",
] as const;
export type MarketingMemorySourceType = (typeof MARKETING_MEMORY_SOURCE_TYPES)[number];

export const MARKETING_WORK_TYPES = [
  "campaign_planning",
  "trend_research",
  "competitor_research",
  "content_brief",
  "content_generation",
  "seo_optimization",
  "distribution",
  "analytics_review",
  "experiment_design",
  "experiment_analysis",
  "memory_ingest",
  "ad_campaign_management",
  "ad_creative_production",
  "bid_optimization",
  "audience_targeting",
  "email_campaign",
  "email_automation",
  "keyword_research",
  "rank_tracking",
  "social_listening",
  "influencer_outreach",
  "conversion_optimization",
  "attribution_analysis",
  "budget_pacing",
] as const;
export type MarketingWorkType = (typeof MARKETING_WORK_TYPES)[number];

export const MARKETING_AGENT_TEMPLATE_TYPES = [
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
] as const;
export type MarketingAgentTemplateType = (typeof MARKETING_AGENT_TEMPLATE_TYPES)[number];

export const MARKETING_POD_TEMPLATE_TYPES = ["starter_marketing_pod", "full_marketing_pod"] as const;
export type MarketingPodTemplateType = (typeof MARKETING_POD_TEMPLATE_TYPES)[number];

export const AGENT_SKILL_CATEGORIES = [
  "campaign_strategy",
  "content_creation",
  "data_analysis",
  "distribution",
  "research",
  "seo",
  "custom",
  "paid_media",
  "email_marketing",
  "social_media",
] as const;
export type AgentSkillCategory = (typeof AGENT_SKILL_CATEGORIES)[number];

export const AGENT_SKILL_SOURCES = ["built_in", "custom", "imported"] as const;
export type AgentSkillSource = (typeof AGENT_SKILL_SOURCES)[number];

export const PROJECT_COLORS = [
  "#6366f1", // indigo
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#ef4444", // red
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#14b8a6", // teal
  "#06b6d4", // cyan
  "#3b82f6", // blue
] as const;

export const APPROVAL_TYPES = ["hire_agent", "approve_ceo_strategy", "task_review"] as const;
export type ApprovalType = (typeof APPROVAL_TYPES)[number];

export const REVIEW_DECISIONS = [
  "pending",
  "approved",
  "changes_requested",
  "rework_required",
  "rejected",
] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const APPROVAL_STATUSES = [
  "pending",
  "revision_requested",
  "approved",
  "rejected",
  "cancelled",
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const SECRET_PROVIDERS = [
  "local_encrypted",
  "aws_secrets_manager",
  "gcp_secret_manager",
  "vault",
] as const;
export type SecretProvider = (typeof SECRET_PROVIDERS)[number];

export const STORAGE_PROVIDERS = ["local_disk", "s3"] as const;
export type StorageProvider = (typeof STORAGE_PROVIDERS)[number];

export const HEARTBEAT_INVOCATION_SOURCES = [
  "timer",
  "assignment",
  "on_demand",
  "automation",
] as const;
export type HeartbeatInvocationSource = (typeof HEARTBEAT_INVOCATION_SOURCES)[number];

export const WAKEUP_TRIGGER_DETAILS = ["manual", "ping", "callback", "system"] as const;
export type WakeupTriggerDetail = (typeof WAKEUP_TRIGGER_DETAILS)[number];

export const WAKEUP_REQUEST_STATUSES = [
  "queued",
  "deferred_issue_execution",
  "claimed",
  "coalesced",
  "skipped",
  "completed",
  "failed",
  "cancelled",
] as const;
export type WakeupRequestStatus = (typeof WAKEUP_REQUEST_STATUSES)[number];

export const HEARTBEAT_RUN_STATUSES = [
  "queued",
  "running",
  "succeeded",
  "failed",
  "cancelled",
  "timed_out",
] as const;
export type HeartbeatRunStatus = (typeof HEARTBEAT_RUN_STATUSES)[number];

export const LIVE_EVENT_TYPES = [
  "heartbeat.run.queued",
  "heartbeat.run.status",
  "heartbeat.run.event",
  "heartbeat.run.log",
  "agent.status",
  "activity.logged",
] as const;
export type LiveEventType = (typeof LIVE_EVENT_TYPES)[number];

export const PRINCIPAL_TYPES = ["user", "agent"] as const;
export type PrincipalType = (typeof PRINCIPAL_TYPES)[number];

export const MEMBERSHIP_STATUSES = ["pending", "active", "suspended"] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const INSTANCE_USER_ROLES = ["instance_admin"] as const;
export type InstanceUserRole = (typeof INSTANCE_USER_ROLES)[number];

export const INVITE_TYPES = ["company_join", "bootstrap_ceo"] as const;
export type InviteType = (typeof INVITE_TYPES)[number];

export const INVITE_JOIN_TYPES = ["human", "agent", "both"] as const;
export type InviteJoinType = (typeof INVITE_JOIN_TYPES)[number];

export const JOIN_REQUEST_TYPES = ["human", "agent"] as const;
export type JoinRequestType = (typeof JOIN_REQUEST_TYPES)[number];

export const JOIN_REQUEST_STATUSES = ["pending_approval", "approved", "rejected"] as const;
export type JoinRequestStatus = (typeof JOIN_REQUEST_STATUSES)[number];

export const PERMISSION_KEYS = [
  "agents:create",
  "users:invite",
  "users:manage_permissions",
  "tasks:assign",
  "tasks:assign_scope",
  "joins:approve",
] as const;
export type PermissionKey = (typeof PERMISSION_KEYS)[number];

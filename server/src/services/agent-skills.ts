import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { agentSkillAssignments, agentSkills, agents } from "@paperclipai/db";
import type {
  AgentSkill,
  AgentSkillCategory,
  AgentSkillMarkdownFile,
  AgentSkillSource,
  AgentSkillWithAssignment,
  CreateAgentSkill,
  ImportAgentSkills,
  ReplaceAgentSkillAssignments,
  UpdateAgentSkill,
} from "@paperclipai/shared";
import { conflict, notFound, unprocessable } from "../errors.js";

function normalizeSlug(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!normalized) {
    throw unprocessable("Skill slug must contain letters or numbers");
  }
  return normalized;
}

interface BuiltInSkillSeed {
  slug: string;
  name: string;
  description: string;
  category: AgentSkillCategory;
  body: string;
  runtimeHints?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

const builtInSkills: BuiltInSkillSeed[] = [
  {
    slug: "visual_creation_nanobanana",
    name: "Visual Creation (Nano Banana)",
    description:
      "Generate marketing images and videos using Nano Banana APIs. Use nanobanana tool for text-to-image, edit_image, text-to-video, image-to-video.",
    category: "content_creation",
    runtimeHints: {
      preferredModel: "gemini/nano-banana",
      useCases: ["social_creatives", "ad_images", "product_visuals", "short_videos", "thumbnails"],
    },
    body: `# Visual Creation (Nano Banana)

## Goal
Produce marketing visuals — images and short videos — from briefs and prompts using the Nano Banana tool.

## Tool usage
Use the \`nanobanana\` marketing tool with these actions:
- \`text_to_image\`: Generate images from text prompts. Use aspect_ratio (16:9, 9:16, 1:1) and resolution (1k, 2k, 4k).
- \`edit_image\`: Edit existing images. Provide \`images\` (URLs) and \`prompt\` describing the edit.
- \`text_to_video\`: Generate short videos (3–12s) from text. Use resolution (480p, 720p, 1080p) and duration.
- \`image_to_video\`: Animate images into video. Provide \`image_urls\` and \`prompt\`.

## Workflow
1. Start from campaign brief, channel format (e.g. Instagram 1:1, YouTube 16:9), and audience.
2. Generate multiple variants when testing creatives.
3. Return image/video URLs and suggest A/B test angles.
4. Hand off to content strategist or distribution when approved.

## Output format
- Primary asset URL(s)
- Variant suggestions
- Format and resolution used
- Handoff notes
`,
  },
  {
    slug: "content_creation_nanobanana",
    name: "Content Creation (Nano Banana)",
    description: "Generate marketing drafts, hooks, angle variants, and campaign copy using a Gemini/Nano Banana-first content SOP.",
    category: "content_creation",
    runtimeHints: {
      preferredModel: "gemini/nano-banana",
      useCases: ["creative_briefs", "ad_variants", "hooks", "angles", "landing_page_copy"],
    },
    body: `# Content Creation (Nano Banana)

## Goal
Produce strong marketing drafts quickly, then refine them for channel, audience, and performance target.

## Default model preference
- Prefer \`gemini/nano-banana\` when the runtime supports model selection.
- If unavailable, continue with the best available creative writing model and note the substitution.

## Workflow
1. Start from campaign objective, audience, offer, and channel.
2. Generate multiple hooks/angles before committing to a single draft.
3. Keep copy concrete, specific, and outcome-focused.
4. Return the final draft plus 3-5 variant ideas worth testing.

## Output format
- Primary draft
- Variant hooks
- CTA options
- Risks or assumptions
`,
  },
  {
    slug: "data_analysis_reporting",
    name: "Data Analysis Reporting",
    description: "Turn raw marketing metrics into structured findings, anomalies, and next-step recommendations.",
    category: "data_analysis",
    body: `# Data Analysis Reporting

## Goal
Transform campaign/channel data into decisions, not dashboards.

## Workflow
1. Confirm date range, baseline, and comparison period.
2. Highlight the biggest changes in conversion, CAC, CTR, CVR, and spend efficiency.
3. Separate signal from noise and call out confidence limits.
4. End with specific next actions and owners.

## Output format
- Executive summary
- What improved
- What regressed
- Likely causes
- Recommended actions
`,
  },
  {
    slug: "seo_content_refresh",
    name: "SEO Content Refresh",
    description: "Audit existing content, find SERP gaps, and turn them into concrete refresh actions.",
    category: "seo",
    body: `# SEO Content Refresh

## Goal
Increase discoverability and organic conversion from existing and planned content.

## Workflow
1. Identify target query cluster and current page intent.
2. Compare current coverage against top SERP competitors.
3. Recommend title, outline, internal link, and CTA improvements.
4. Flag whether this is a refresh, a net-new asset, or both.

## Output format
- Target queries
- Page gaps
- Recommended updates
- Expected SEO payoff
`,
  },
  {
    slug: "campaign_brief_generation",
    name: "Campaign Brief Generation",
    description: "Convert research and performance context into campaign briefs with channel, audience, and KPI clarity.",
    category: "campaign_strategy",
    body: `# Campaign Brief Generation

## Goal
Produce execution-ready campaign briefs that other agents can act on without clarification loops.

## Workflow
1. State objective, audience, offer, and success metric.
2. Define channel mix and message hierarchy.
3. Break the work into assets, owners, dependencies, and review points.
4. End with measurable acceptance criteria.

## Output format
- Objective
- Audience
- Core message
- Channel plan
- Required assets
- Success criteria
`,
  },
  {
    slug: "distribution_checklist",
    name: "Distribution Checklist",
    description: "Standardize publish readiness, channel-specific packaging, and post-publish handoff to analytics.",
    category: "distribution",
    body: `# Distribution Checklist

## Goal
Publish approved assets cleanly and consistently across owned channels.

## Checklist
- Confirm approval status and final asset version.
- Match channel formatting and metadata requirements.
- Record publish time, destination, and tracking links.
- Hand off the asset URL and campaign context to analytics immediately.

## Output format
- Publish destination
- Scheduled/published timestamp
- Tracking links
- Delivery notes
`,
  },
  {
    slug: "competitor_research",
    name: "Competitor Research",
    description: "Compare competitor messaging, offers, distribution, and positioning to identify actionable response opportunities.",
    category: "research",
    body: `# Competitor Research

## Goal
Turn competitor observation into strategic response options.

## Workflow
1. Capture what competitors are saying, where they are distributing, and what offer they push.
2. Separate facts, hypotheses, and weak signals.
3. Identify defensible positioning opportunities rather than copying execution.
4. Recommend the next content, SEO, or experiment move.

## Output format
- Evidence collected
- Message patterns
- Opportunity gaps
- Recommended response
`,
  },
];

function buildMarkdownFilename(slug: string) {
  return `skills/${slug}/SKILL.md`;
}

function toAgentSkill(row: typeof agentSkills.$inferSelect): AgentSkill {
  return {
    ...row,
    category: row.category as AgentSkillCategory,
    source: row.source as AgentSkillSource,
    runtimeHints: row.runtimeHints ?? null,
    metadata: row.metadata ?? null,
  };
}

export function agentSkillService(db: Db) {
  async function assertAgentInCompany(companyId: string, agentId: string) {
    const agent = await db
      .select({ id: agents.id })
      .from(agents)
      .where(and(eq(agents.id, agentId), eq(agents.companyId, companyId)))
      .then((rows) => rows[0] ?? null);
    if (!agent) throw notFound("Agent not found");
    return agent;
  }

  async function ensureBuiltIns(companyId: string) {
    const existing = await db
      .select({ slug: agentSkills.slug })
      .from(agentSkills)
      .where(eq(agentSkills.companyId, companyId));
    const existingSlugs = new Set(existing.map((row) => row.slug));
    const missing = builtInSkills.filter((skill) => !existingSlugs.has(skill.slug));
    if (missing.length === 0) return;
    await db.insert(agentSkills).values(
      missing.map((skill) => ({
        companyId,
        slug: skill.slug,
        name: skill.name,
        description: skill.description,
        category: skill.category,
        source: "built_in",
        body: skill.body,
        runtimeHints: skill.runtimeHints ?? null,
        metadata: skill.metadata ?? null,
        updatedAt: new Date(),
      })),
    );
  }

  async function list(companyId: string): Promise<AgentSkill[]> {
    await ensureBuiltIns(companyId);
    return db
      .select()
      .from(agentSkills)
      .where(eq(agentSkills.companyId, companyId))
      .orderBy(asc(agentSkills.category), asc(agentSkills.name))
      .then((rows) => rows.map((row) => toAgentSkill(row)));
  }

  async function getById(id: string): Promise<AgentSkill | null> {
    return db
      .select()
      .from(agentSkills)
      .where(eq(agentSkills.id, id))
      .then((rows) => {
        const row = rows[0] ?? null;
        return row ? toAgentSkill(row) : null;
      });
  }

  async function create(companyId: string, input: CreateAgentSkill) {
    const slug = normalizeSlug(input.slug);
    const existing = await db
      .select({ id: agentSkills.id })
      .from(agentSkills)
      .where(and(eq(agentSkills.companyId, companyId), eq(agentSkills.slug, slug)))
      .then((rows) => rows[0] ?? null);
    if (existing) throw conflict("Skill slug already exists in this company");
    return db
      .insert(agentSkills)
      .values({
        companyId,
        slug,
        name: input.name.trim(),
        description: input.description?.trim() ?? null,
        category: input.category,
        source: input.source,
        body: input.body,
        runtimeHints: input.runtimeHints ?? null,
        metadata: input.metadata ?? null,
        updatedAt: new Date(),
      })
      .returning()
      .then((rows) => toAgentSkill(rows[0]!));
  }

  async function update(id: string, patch: UpdateAgentSkill) {
    const existing = await getById(id);
    if (!existing) return null;
    const nextSlug = patch.slug ? normalizeSlug(patch.slug) : existing.slug;
    if (nextSlug !== existing.slug) {
      const collision = await db
        .select({ id: agentSkills.id })
        .from(agentSkills)
        .where(and(eq(agentSkills.companyId, existing.companyId), eq(agentSkills.slug, nextSlug)))
        .then((rows) => rows[0] ?? null);
      if (collision) throw conflict("Skill slug already exists in this company");
    }
    const payload: Partial<typeof agentSkills.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.slug !== undefined) payload.slug = nextSlug;
    if (patch.name !== undefined) payload.name = patch.name.trim();
    if (patch.description !== undefined) payload.description = patch.description?.trim() ?? null;
    if (patch.category !== undefined) payload.category = patch.category;
    if (patch.source !== undefined) payload.source = patch.source;
    if (patch.body !== undefined) payload.body = patch.body;
    if (patch.runtimeHints !== undefined) payload.runtimeHints = patch.runtimeHints ?? null;
    if (patch.metadata !== undefined) payload.metadata = patch.metadata ?? null;
    return db
      .update(agentSkills)
      .set(payload)
      .where(eq(agentSkills.id, id))
      .returning()
      .then((rows) => {
        const row = rows[0] ?? null;
        return row ? toAgentSkill(row) : null;
      });
  }

  async function remove(id: string) {
    const existing = await getById(id);
    if (!existing) return null;
    if (existing.source === "built_in") {
      throw conflict("Built-in skills cannot be deleted");
    }
    return db.transaction(async (tx) => {
      await tx.delete(agentSkillAssignments).where(eq(agentSkillAssignments.skillId, id));
      const removed = await tx.delete(agentSkills).where(eq(agentSkills.id, id)).returning();
      return removed[0] ?? null;
    });
  }

  async function importMany(companyId: string, input: ImportAgentSkills): Promise<AgentSkill[]> {
    const created: AgentSkill[] = [];
    for (const file of input.files) {
      const fallbackName: string =
        file.name?.trim() || firstHeading(file.body) || `Imported Skill ${created.length + 1}`;
      const fallbackSlug = file.slug?.trim() || fallbackName;
      const slug = normalizeSlug(fallbackSlug);
      const existing = await db
        .select({ id: agentSkills.id })
        .from(agentSkills)
        .where(and(eq(agentSkills.companyId, companyId), eq(agentSkills.slug, slug)))
        .then((rows) => rows[0] ?? null);
      const record: CreateAgentSkill = {
        slug,
        name: fallbackName,
        description: null,
        category: file.category ?? "custom",
        source: file.source ?? "imported",
        body: file.body,
        runtimeHints: file.runtimeHints ?? null,
        metadata: file.metadata ?? null,
      } satisfies CreateAgentSkill;
      const saved = existing ? await update(existing.id, record) : await create(companyId, record);
      if (saved) created.push(saved);
    }
    return created;
  }

  async function exportMarkdown(companyId: string, skillIds?: string[]): Promise<AgentSkillMarkdownFile[]> {
    await ensureBuiltIns(companyId);
    const rows = await db
      .select()
      .from(agentSkills)
      .where(
        skillIds && skillIds.length > 0
          ? and(eq(agentSkills.companyId, companyId), inArray(agentSkills.id, skillIds))
          : eq(agentSkills.companyId, companyId),
      )
      .orderBy(asc(agentSkills.name));
    return rows.map((skill) => ({
      slug: skill.slug,
      name: skill.name,
      filename: buildMarkdownFilename(skill.slug),
      body: skill.body,
    }));
  }

  async function listAssignments(companyId: string, agentId: string): Promise<AgentSkillWithAssignment[]> {
    await ensureBuiltIns(companyId);
    await assertAgentInCompany(companyId, agentId);
    const [skills, assignments] = await Promise.all([
      list(companyId),
      db
        .select()
        .from(agentSkillAssignments)
        .where(and(eq(agentSkillAssignments.companyId, companyId), eq(agentSkillAssignments.agentId, agentId)))
        .orderBy(asc(agentSkillAssignments.position)),
    ]);
    const bySkillId = new Map(assignments.map((assignment) => [assignment.skillId, assignment]));
    return skills.map((skill) => {
      const assignment = bySkillId.get(skill.id);
      return {
        ...skill,
        assignmentId: assignment?.id ?? null,
        enabled: assignment?.enabled ?? false,
        position: assignment?.position ?? null,
        assignmentConfig: assignment?.config ?? null,
      };
    });
  }

  async function replaceAssignments(companyId: string, agentId: string, input: ReplaceAgentSkillAssignments) {
    await ensureBuiltIns(companyId);
    await assertAgentInCompany(companyId, agentId);
    const skillIds = Array.from(new Set(input.assignments.map((assignment) => assignment.skillId)));
    if (skillIds.length > 0) {
      const available = await db
        .select({ id: agentSkills.id })
        .from(agentSkills)
        .where(and(eq(agentSkills.companyId, companyId), inArray(agentSkills.id, skillIds)));
      if (available.length !== skillIds.length) {
        throw notFound("One or more skills were not found");
      }
    }
    await db.transaction(async (tx) => {
      await tx
        .delete(agentSkillAssignments)
        .where(and(eq(agentSkillAssignments.companyId, companyId), eq(agentSkillAssignments.agentId, agentId)));
      if (input.assignments.length === 0) return;
      await tx.insert(agentSkillAssignments).values(
        input.assignments.map((assignment, index) => ({
          companyId,
          agentId,
          skillId: assignment.skillId,
          enabled: assignment.enabled ?? true,
          position: assignment.position ?? index,
          config: assignment.config ?? null,
          updatedAt: new Date(),
        })),
      );
    });
    return listAssignments(companyId, agentId);
  }

  async function assignBySlugs(companyId: string, agentId: string, skillSlugs: string[]) {
    await ensureBuiltIns(companyId);
    await assertAgentInCompany(companyId, agentId);
    const normalizedSlugs = Array.from(new Set(skillSlugs.map((slug) => normalizeSlug(slug))));
    if (normalizedSlugs.length === 0) return [];
    const skills = await db
      .select()
      .from(agentSkills)
      .where(and(eq(agentSkills.companyId, companyId), inArray(agentSkills.slug, normalizedSlugs)));
    if (skills.length !== normalizedSlugs.length) {
      throw notFound("One or more skill slugs were not found");
    }
    const existing = await db
      .select()
      .from(agentSkillAssignments)
      .where(and(eq(agentSkillAssignments.companyId, companyId), eq(agentSkillAssignments.agentId, agentId)));
    const existingBySkillId = new Map(existing.map((assignment) => [assignment.skillId, assignment]));
    const nextStart = existing.reduce((max, assignment) => Math.max(max, assignment.position), -1) + 1;
    const missing = skills.filter((skill) => !existingBySkillId.has(skill.id));
    if (missing.length > 0) {
      await db.insert(agentSkillAssignments).values(
        missing.map((skill, index) => ({
          companyId,
          agentId,
          skillId: skill.id,
          enabled: true,
          position: nextStart + index,
          config: null,
          updatedAt: new Date(),
        })),
      );
    }
    return listAssignments(companyId, agentId);
  }

  async function listEnabledAssignedSkills(companyId: string, agentId: string) {
    await ensureBuiltIns(companyId);
    await assertAgentInCompany(companyId, agentId);
    const assignments = await db
      .select()
      .from(agentSkillAssignments)
      .where(
        and(
          eq(agentSkillAssignments.companyId, companyId),
          eq(agentSkillAssignments.agentId, agentId),
          eq(agentSkillAssignments.enabled, true),
        ),
      )
      .orderBy(asc(agentSkillAssignments.position));
    if (assignments.length === 0) return [];
    const skills = await db
      .select()
      .from(agentSkills)
      .where(and(eq(agentSkills.companyId, companyId), inArray(agentSkills.id, assignments.map((row) => row.skillId))));
    const byId = new Map(skills.map((skill) => [skill.id, skill]));
    return assignments
      .map((assignment) => {
        const skill = byId.get(assignment.skillId);
        if (!skill) return null;
        return { ...skill, assignment };
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }

  return {
    builtInSkills,
    ensureBuiltIns,
    list,
    getById,
    create,
    update,
    remove,
    importMany,
    exportMarkdown,
    listAssignments,
    replaceAssignments,
    assignBySlugs,
    listEnabledAssignedSkills,
  };
}

function firstHeading(body: string) {
  const line = body
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith("# "));
  return line ? line.slice(2).trim() : null;
}

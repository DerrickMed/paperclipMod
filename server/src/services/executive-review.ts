import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import {
  agents,
  approvals,
  approvalReviews,
  companies,
  issues,
  issueComments,
  marketingContentAssets,
} from "@paperclipai/db";
import { EXECUTIVE_ROLES, type ReviewDecision } from "@paperclipai/shared";
import { heartbeatService } from "./heartbeat.js";
import { agentService } from "./agents.js";
import { issueService } from "./issues.js";
import { logActivity, type LogActivityInput } from "./activity-log.js";

export function executiveReviewService(db: Db) {
  const heartbeat = heartbeatService(db);
  const agentSvc = agentService(db);
  const issueSvc = issueService(db);

  function normalizeReviewDecision(decision: string): ReviewDecision {
    if (decision === "rejected") return "rework_required";
    if (decision === "approved" || decision === "changes_requested" || decision === "rework_required") {
      return decision;
    }
    return "pending";
  }

  function buildExecutiveMentions(reviewers: Array<{ name: string }>) {
    return reviewers
      .map((reviewer) => reviewer.name.trim())
      .filter((name) => name.length > 0 && !/\s/.test(name))
      .map((name) => `@${name}`)
      .join(" ");
  }

  async function wakePendingReviewers(
    approvalId: string,
    reviewerIds: string[],
    extraContext?: Record<string, unknown>,
  ) {
    for (const reviewerId of reviewerIds) {
      void heartbeat.wakeup(reviewerId, {
        source: "automation",
        triggerDetail: "system",
        reason: "task_review_requested",
        contextSnapshot: {
          approvalId,
          reviewType: "task_completion",
          ...extraContext,
        },
      }).catch(() => {});
    }
  }

  async function notifyMissingExecutiveRoles(
    companyId: string,
    approvalId: string,
    sourceAgentId: string | null,
    reviewers: Array<{ id: string; name: string; role: string }>,
    missingRoles: string[],
  ) {
    const ceo = reviewers.find((reviewer) => reviewer.role === "ceo");
    if (ceo) {
      void heartbeat.wakeup(ceo.id, {
        source: "automation",
        triggerDetail: "system",
        reason: "executive_board_incomplete",
        contextSnapshot: {
          approvalId,
          sourceAgentId,
          missingRoles,
          instruction: `The executive review board is incomplete. Missing roles: ${missingRoles.join(", ")}. You MUST hire agents for these roles immediately so the board can review pending tasks. Use the Paperclip API to create hire_agent requests via POST /api/companies/{companyId}/agent-hires for each missing role. Do NOT attempt to review the task yourself — all executives must be present first.`,
        },
      }).catch(() => {});
      return;
    }

    await logActivity(db, {
      companyId,
      actorType: "system",
      actorId: "executive_review",
      action: "executive_review.no_ceo",
      entityType: "approval",
      entityId: approvalId,
      details: {
        missingRoles,
        warning: "No CEO agent found to hire missing executive roles. Board review cannot proceed.",
      },
    } as LogActivityInput);
  }

  async function reconcilePendingTaskReview(
    approvalId: string,
    companyId: string,
    sourceAgentId: string | null,
  ): Promise<{ reviewerCount: number; missingRoles: string[]; pendingReviewerIds: string[] }> {
    const reviewers = await findReviewBoardAgents(companyId);
    const presentRoles = new Set(reviewers.map((reviewer) => reviewer.role));
    const missingRoles = [...EXECUTIVE_ROLES].filter((role) => !presentRoles.has(role));
    const existingReviews = await db
      .select({
        id: approvalReviews.id,
        reviewerAgentId: approvalReviews.reviewerAgentId,
        decision: approvalReviews.decision,
      })
      .from(approvalReviews)
      .where(eq(approvalReviews.approvalId, approvalId));

    const existingReviewerIds = new Set(existingReviews.map((review) => review.reviewerAgentId));
    const now = new Date();
    const missingAssignments = reviewers.filter((reviewer) => !existingReviewerIds.has(reviewer.id));
    if (missingAssignments.length > 0) {
      await db.insert(approvalReviews).values(
        missingAssignments.map((reviewer) => ({
          approvalId,
          reviewerAgentId: reviewer.id,
          decision: "pending",
          createdAt: now,
          updatedAt: now,
        })),
      );
    }

    if (missingRoles.length > 0) {
      await notifyMissingExecutiveRoles(companyId, approvalId, sourceAgentId, reviewers, missingRoles);
      return { reviewerCount: reviewers.length, missingRoles, pendingReviewerIds: [] };
    }

    const pendingReviewerIds = reviewers
      .filter((reviewer) => {
        const existingReview = existingReviews.find((review) => review.reviewerAgentId === reviewer.id);
        return !existingReview || existingReview.decision === "pending";
      })
      .map((reviewer) => reviewer.id);
    await wakePendingReviewers(approvalId, pendingReviewerIds, { boardComplete: true });
    return { reviewerCount: reviewers.length, missingRoles, pendingReviewerIds };
  }

  async function findReviewBoardAgents(companyId: string): Promise<Array<{ id: string; name: string; role: string }>> {
    const rows = await db
      .select({ id: agents.id, name: agents.name, role: agents.role })
      .from(agents)
      .where(
        and(
          eq(agents.companyId, companyId),
          inArray(agents.role, [...EXECUTIVE_ROLES]),
          sql`${agents.status} NOT IN ('terminated', 'pending_approval')`,
        ),
      );
    return rows;
  }

  async function createTaskReview(
    companyId: string,
    approvalId: string,
    sourceAgentId: string,
  ): Promise<{ reviewerCount: number; autoApproved: boolean; missingRoles: string[] }> {
    const result = await reconcilePendingTaskReview(approvalId, companyId, sourceAgentId);
    return { reviewerCount: result.reviewerCount, autoApproved: false, missingRoles: result.missingRoles };
  }

  async function submitReview(
    approvalId: string,
    reviewerAgentId: string,
    decision: Exclude<ReviewDecision, "pending">,
    note: string | null,
  ): Promise<{ quorumReached: boolean; finalDecision: "approved" | "revision_requested" | "rejected" | null }> {
    const now = new Date();
    const existing = await db
      .select()
      .from(approvalReviews)
      .where(
        and(
          eq(approvalReviews.approvalId, approvalId),
          eq(approvalReviews.reviewerAgentId, reviewerAgentId),
        ),
      )
      .then((rows) => rows[0] ?? null);

    if (!existing) {
      throw new Error("Review assignment not found for this reviewer");
    }
    if (existing.decision !== "pending") {
      throw new Error(`Already voted: ${existing.decision}`);
    }

    await db
      .update(approvalReviews)
      .set({ decision, note, decidedAt: now, updatedAt: now })
      .where(eq(approvalReviews.id, existing.id));

    return checkQuorum(approvalId);
  }

  async function checkQuorum(
    approvalId: string,
  ): Promise<{ quorumReached: boolean; finalDecision: "approved" | "revision_requested" | "rejected" | null }> {
    const reviews = await db
      .select({
        id: approvalReviews.id,
        approvalId: approvalReviews.approvalId,
        reviewerAgentId: approvalReviews.reviewerAgentId,
        decision: approvalReviews.decision,
        note: approvalReviews.note,
        decidedAt: approvalReviews.decidedAt,
        reviewerRole: agents.role,
      })
      .from(approvalReviews)
      .leftJoin(agents, eq(approvalReviews.reviewerAgentId, agents.id))
      .where(eq(approvalReviews.approvalId, approvalId));

    if (reviews.length === 0) {
      return { quorumReached: false, finalDecision: null };
    }

    const presentRoles = new Set(reviews.map((r) => r.reviewerRole).filter(Boolean));
    const allRolesPresent = [...EXECUTIVE_ROLES].every((role) => presentRoles.has(role));
    if (!allRolesPresent) {
      return { quorumReached: false, finalDecision: null };
    }

    const normalizedDecisions = reviews.map((review) => normalizeReviewDecision(review.decision));
    const hasReworkRequired = normalizedDecisions.some((decision) => decision === "rework_required");
    const hasChangesRequested = normalizedDecisions.some((decision) => decision === "changes_requested");
    const allDecided = reviews.every((r) => r.decision !== "pending");

    if (hasReworkRequired) {
      await finalizeApproval(approvalId, "rejected", reviews);
      return { quorumReached: true, finalDecision: "rejected" };
    }

    if (hasChangesRequested) {
      await finalizeApproval(approvalId, "revision_requested", reviews);
      return { quorumReached: true, finalDecision: "revision_requested" };
    }

    if (allDecided) {
      await finalizeApproval(approvalId, "approved", reviews);
      return { quorumReached: true, finalDecision: "approved" };
    }

    return { quorumReached: false, finalDecision: null };
  }

  async function finalizeApproval(
    approvalId: string,
    decision: "approved" | "revision_requested" | "rejected",
    reviews: Array<{ reviewerAgentId: string; decision: string; note: string | null }>,
  ) {
    const now = new Date();
    const notes = reviews
      .filter((r) => r.note)
      .map((r) => `[${r.decision}] ${r.note}`)
      .join("\n");

    await db
      .update(approvals)
      .set({
        status: decision,
        decisionNote: notes || null,
        decidedByUserId: "executive_review_board",
        decidedAt: now,
        updatedAt: now,
      })
      .where(eq(approvals.id, approvalId));

    const approval = await db
      .select()
      .from(approvals)
      .where(eq(approvals.id, approvalId))
      .then((rows) => rows[0] ?? null);

    if (!approval) return;

    const payload = approval.payload as Record<string, unknown>;
    const issueId = typeof payload.issueId === "string" ? payload.issueId : null;
    const sourceAgentId = typeof payload.sourceAgentId === "string" ? payload.sourceAgentId : null;
    const contentAssetId = typeof payload.contentAssetId === "string" ? payload.contentAssetId : null;

    if (decision === "approved") {
      await onApproved(approval.companyId, issueId, contentAssetId);
    } else if (decision === "revision_requested") {
      await onRevisionRequested(approval.companyId, issueId, sourceAgentId, contentAssetId, notes);
    } else {
      await onRejected(approval.companyId, issueId, sourceAgentId, contentAssetId, notes);
    }
  }

  async function onApproved(
    companyId: string,
    issueId: string | null,
    contentAssetId: string | null,
  ) {
    if (issueId) {
      await db
        .update(issues)
        .set({ status: "done", completedAt: new Date(), updatedAt: new Date() })
        .where(eq(issues.id, issueId));
    }

    if (contentAssetId) {
      await db
        .update(marketingContentAssets)
        .set({ status: "approved", updatedAt: new Date() })
        .where(eq(marketingContentAssets.id, contentAssetId));
    }
  }

  async function onRevisionRequested(
    companyId: string,
    issueId: string | null,
    sourceAgentId: string | null,
    contentAssetId: string | null,
    revisionNotes: string,
  ) {
    if (issueId) {
      await db
        .update(issues)
        .set({ status: "in_progress", updatedAt: new Date() })
        .where(eq(issues.id, issueId));

      await db.insert(issueComments).values({
        companyId,
        issueId,
        body: [
          "**Executive Meeting - Changes Requested**",
          "",
          "Small but blocking fixes are required before this can be approved:",
          "",
          revisionNotes || "(no detailed revision notes recorded)",
        ].join("\n"),
      });
    }

    if (contentAssetId) {
      await db
        .update(marketingContentAssets)
        .set({ status: "draft", updatedAt: new Date() })
        .where(eq(marketingContentAssets.id, contentAssetId));
    }

    if (sourceAgentId) {
      void heartbeat.wakeup(sourceAgentId, {
        source: "automation",
        triggerDetail: "system",
        reason: "task_review_revision_requested",
        contextSnapshot: {
          issueId,
          contentAssetId,
          revisionNotes,
        },
      }).catch(() => {});
    }
  }

  async function onRejected(
    companyId: string,
    issueId: string | null,
    sourceAgentId: string | null,
    contentAssetId: string | null,
    rejectionNotes: string,
  ) {
    let reworkIssueId: string | null = null;
    if (issueId) {
      const originalIssue = await db
        .select()
        .from(issues)
        .where(eq(issues.id, issueId))
        .then((rows) => rows[0] ?? null);

      if (originalIssue) {
        await db
          .update(issues)
          .set({ status: "blocked", updatedAt: new Date() })
          .where(eq(issues.id, issueId));

        if (sourceAgentId) {
          const reworkIssue = await issueSvc.create(companyId, {
            parentId: issueId,
            projectId: originalIssue.projectId,
            goalId: originalIssue.goalId,
            marketingCampaignId: originalIssue.marketingCampaignId,
            marketingChannelId: originalIssue.marketingChannelId,
            marketingAudienceSegmentId: originalIssue.marketingAudienceSegmentId,
            marketingExperimentId: originalIssue.marketingExperimentId,
            marketingWorkType: originalIssue.marketingWorkType,
            billingCode: originalIssue.billingCode,
            assigneeAgentId: sourceAgentId,
            createdByUserId: "executive_review_board",
            title: `Rework: ${originalIssue.title}`,
            description: [
              `Executive review rejected the previous submission for ${originalIssue.identifier ?? originalIssue.title}.`,
              "",
              "You must rework the task and address every rejection point below before resubmitting:",
              "",
              rejectionNotes || "(no detailed rejection notes recorded)",
            ].join("\n"),
            status: "in_progress",
            priority: originalIssue.priority,
            requestDepth: (originalIssue.requestDepth ?? 0) + 1,
          });
          reworkIssueId = reworkIssue?.id ?? null;
        }
      }

      const executiveMentions = buildExecutiveMentions(await findReviewBoardAgents(companyId));
      const rejectionBodyLines = [
        executiveMentions || "@CEO @CFO @CCO @CMO",
        "",
        "**Executive Meeting - Rejected**",
        "",
        rejectionNotes || "(no detailed rejection notes recorded)",
      ];
      if (reworkIssueId) {
        rejectionBodyLines.push("", `Rework task created and assigned: ${reworkIssueId}`);
      }
      const comment = await db.insert(issueComments).values({
          companyId,
          issueId,
          body: rejectionBodyLines.join("\n"),
        }).returning().then((rows) => rows[0] ?? null);

      if (comment) {
        const executives = await findReviewBoardAgents(companyId);
        for (const executive of executives) {
          void heartbeat.wakeup(executive.id, {
            source: "automation",
            triggerDetail: "system",
            reason: "issue_comment_mentioned",
            payload: { issueId, commentId: comment.id },
            requestedByActorType: "system",
            requestedByActorId: "executive_review",
            contextSnapshot: {
              issueId,
              taskId: issueId,
              commentId: comment.id,
              wakeCommentId: comment.id,
              wakeReason: "issue_comment_mentioned",
              source: "comment.mention",
            },
          }).catch(() => {});
        }
      }
    }

    if (contentAssetId) {
      await db
        .update(marketingContentAssets)
        .set({ status: "draft", updatedAt: new Date() })
        .where(eq(marketingContentAssets.id, contentAssetId));
    }

    if (sourceAgentId) {
      const sourceAgent = await agentSvc.getById(sourceAgentId);
      const existingConfig =
        sourceAgent && typeof sourceAgent.adapterConfig === "object" && sourceAgent.adapterConfig !== null
          ? sourceAgent.adapterConfig as Record<string, unknown>
          : {};
      const existingPromptTemplate =
        typeof existingConfig.promptTemplate === "string" ? existingConfig.promptTemplate : "";
      const rejectionPromptBlock = [
        "",
        "## Executive Rework Directive",
        `Your work was rejected by the executive board${issueId ? ` for issue ${issueId}` : ""}.`,
        "You must fix every issue below before you submit work again:",
        rejectionNotes || "(no detailed rejection notes recorded)",
        reworkIssueId ? `Prioritize the new rework task: ${reworkIssueId}.` : "Prioritize the linked rework immediately.",
      ].join("\n");
      if (sourceAgent) {
        await agentSvc.update(
          sourceAgentId,
          {
            adapterConfig: {
              ...existingConfig,
              promptTemplate: `${existingPromptTemplate}${rejectionPromptBlock}`.trim(),
            },
          },
          {
            recordRevision: {
              source: "executive_review_rejection",
            },
          },
        );
      }

      if (reworkIssueId) {
        void heartbeat.wakeup(sourceAgentId, {
          source: "assignment",
          triggerDetail: "system",
          reason: "issue_assigned",
          payload: { issueId: reworkIssueId },
          contextSnapshot: {
            issueId: reworkIssueId,
            taskId: reworkIssueId,
            wakeReason: "issue_assigned",
            source: "executive_review.rework",
            parentIssueId: issueId,
          },
        }).catch(() => {});
      }

      void heartbeat.wakeup(sourceAgentId, {
        source: "automation",
        triggerDetail: "system",
        reason: "task_review_rejected",
        contextSnapshot: {
          issueId,
          reworkIssueId,
          contentAssetId,
          rejectionNotes,
        },
      }).catch(() => {});

      await checkAndAutoFire(sourceAgentId, companyId);
    }
  }

  async function computeSuccessRate(agentId: string): Promise<{
    total: number;
    approved: number;
    rejected: number;
    rate: number;
  }> {
    const taskReviews = await db
      .select({ status: approvals.status })
      .from(approvals)
      .where(
        and(
          eq(approvals.requestedByAgentId, agentId),
          eq(approvals.type, "task_review"),
          sql`${approvals.status} IN ('approved', 'rejected')`,
        ),
      );

    const approved = taskReviews.filter((r) => r.status === "approved").length;
    const rejected = taskReviews.filter((r) => r.status === "rejected").length;
    const total = approved + rejected;
    const rate = total > 0 ? Math.round((approved / total) * 100) : 100;

    return { total, approved, rejected, rate };
  }

  async function checkAndAutoFire(agentId: string, companyId: string) {
    const company = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .then((rows) => rows[0] ?? null);
    if (!company) return;

    const stats = await computeSuccessRate(agentId);
    const threshold = company.agentSuccessRateThreshold;

    if (stats.total < 10 || stats.rate >= threshold) return;

    const agent = await agentSvc.getById(agentId);
    if (!agent || agent.status === "terminated") return;

    const recentRejections = await db
      .select({ decisionNote: approvals.decisionNote })
      .from(approvals)
      .where(
        and(
          eq(approvals.requestedByAgentId, agentId),
          eq(approvals.type, "task_review"),
          eq(approvals.status, "rejected"),
        ),
      )
      .limit(5);

    const rejectionReasons = recentRejections
      .map((r) => r.decisionNote)
      .filter(Boolean)
      .join("\n---\n");

    await agentSvc.terminate(agentId);

    await logActivity(db, {
      companyId,
      actorType: "system",
      actorId: "executive_review",
      action: "agent.auto_terminated",
      entityType: "agent",
      entityId: agentId,
      details: {
        reason: "success_rate_below_threshold",
        successRate: stats.rate,
        threshold,
        totalReviews: stats.total,
      },
    } as LogActivityInput);

    const existingConfig = (agent as Record<string, unknown>).adapterConfig as Record<string, unknown> | undefined;
    const existingPrompt = typeof existingConfig?.systemPrompt === "string" ? existingConfig.systemPrompt : "";

    const improvedPrompt = [
      existingPrompt,
      "",
      "## CRITICAL IMPROVEMENT REQUIRED",
      `Your predecessor (${agent.name}) was terminated with a ${stats.rate}% success rate (threshold: ${threshold}%).`,
      "Executive review board rejected the following work:",
      "",
      rejectionReasons || "(no specific notes recorded)",
      "",
      "You MUST address these issues. Focus on quality, accuracy, and following instructions precisely.",
    ].join("\n");

    const newAgent = await agentSvc.create(companyId, {
      name: agent.name,
      role: agent.role,
      title: (agent as Record<string, unknown>).title as string | null,
      reportsTo: (agent as Record<string, unknown>).reportsTo as string | null,
      capabilities: (agent as Record<string, unknown>).capabilities as string | null,
      adapterType: (agent as Record<string, unknown>).adapterType as string,
      adapterConfig: {
        ...existingConfig,
        systemPrompt: improvedPrompt,
      },
      budgetMonthlyCents: (agent as Record<string, unknown>).budgetMonthlyCents as number,
      status: "idle",
      spentMonthlyCents: 0,
      permissions: undefined,
      lastHeartbeatAt: null,
      metadata: null,
    });

    if (newAgent) {
      await logActivity(db, {
        companyId,
        actorType: "system",
        actorId: "executive_review",
        action: "agent.auto_rehired",
        entityType: "agent",
        entityId: newAgent.id,
        details: {
          replacedAgentId: agentId,
          replacedAgentName: agent.name,
          successRate: stats.rate,
        },
      } as LogActivityInput);
    }
  }

  async function listReviews(approvalId: string) {
    const rows = await db
      .select({
        id: approvalReviews.id,
        approvalId: approvalReviews.approvalId,
        reviewerAgentId: approvalReviews.reviewerAgentId,
        reviewerName: agents.name,
        reviewerRole: agents.role,
        decision: approvalReviews.decision,
        note: approvalReviews.note,
        decidedAt: approvalReviews.decidedAt,
        createdAt: approvalReviews.createdAt,
        updatedAt: approvalReviews.updatedAt,
      })
      .from(approvalReviews)
      .leftJoin(agents, eq(approvalReviews.reviewerAgentId, agents.id))
      .where(eq(approvalReviews.approvalId, approvalId));
    return rows.map((row) => ({
      ...row,
      decision: normalizeReviewDecision(row.decision),
    }));
  }

  async function onExecutiveActivated(agentId: string, companyId: string) {
    const pendingTaskReviews = await db
      .select({ id: approvals.id })
      .from(approvals)
      .where(
        and(
          eq(approvals.companyId, companyId),
          eq(approvals.type, "task_review"),
          eq(approvals.status, "pending"),
        ),
      );

    if (pendingTaskReviews.length === 0) return;

    const now = new Date();
    for (const approval of pendingTaskReviews) {
      const existingReview = await db
        .select({ id: approvalReviews.id })
        .from(approvalReviews)
        .where(
          and(
            eq(approvalReviews.approvalId, approval.id),
            eq(approvalReviews.reviewerAgentId, agentId),
          ),
        )
        .then((rows) => rows[0] ?? null);

      if (existingReview) continue;

      await db.insert(approvalReviews).values({
        approvalId: approval.id,
        reviewerAgentId: agentId,
        decision: "pending",
        createdAt: now,
        updatedAt: now,
      });

      void heartbeat.wakeup(agentId, {
        source: "automation",
        triggerDetail: "system",
        reason: "task_review_requested",
        contextSnapshot: {
          approvalId: approval.id,
          reviewType: "task_completion",
        },
      }).catch(() => {});
    }
    for (const review of pendingTaskReviews) {
      const approval = await db
        .select({ payload: approvals.payload })
        .from(approvals)
        .where(eq(approvals.id, review.id))
        .then((rows) => rows[0] ?? null);
      const payload = approval?.payload as Record<string, unknown> | undefined;
      const sourceAgentId = typeof payload?.sourceAgentId === "string" ? payload.sourceAgentId : null;
      await reconcilePendingTaskReview(review.id, companyId, sourceAgentId);
    }
  }

  async function wakePendingTaskReviews(companyId?: string) {
    const pendingTaskReviews = await db
      .select({
        id: approvals.id,
        companyId: approvals.companyId,
        payload: approvals.payload,
      })
      .from(approvals)
      .where(
        companyId
          ? and(
            eq(approvals.companyId, companyId),
            eq(approvals.type, "task_review"),
            eq(approvals.status, "pending"),
          )
          : and(eq(approvals.type, "task_review"), eq(approvals.status, "pending")),
      );

    for (const approval of pendingTaskReviews) {
      const payload = approval.payload as Record<string, unknown> | undefined;
      const sourceAgentId = typeof payload?.sourceAgentId === "string" ? payload.sourceAgentId : null;
      await reconcilePendingTaskReview(approval.id, approval.companyId, sourceAgentId);
    }
  }

  return {
    findReviewBoardAgents,
    createTaskReview,
    submitReview,
    checkQuorum,
    computeSuccessRate,
    checkAndAutoFire,
    listReviews,
    onExecutiveActivated,
    wakePendingTaskReviews,
  };
}

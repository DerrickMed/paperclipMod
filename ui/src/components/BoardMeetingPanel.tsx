import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { approvalsApi, type ApprovalReviewWithAgent } from "../api/approvals";
import { StatusBadge } from "./StatusBadge";
import { relativeTime } from "../lib/utils";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Shield,
  XCircle,
  ChevronDown,
  ChevronRight,
  Users,
} from "lucide-react";
import type { Approval } from "@paperclipai/shared";
import { useState } from "react";

function ReviewerRow({ review }: { review: ApprovalReviewWithAgent }) {
  const roleLabel = review.reviewerRole?.toUpperCase() ?? "REVIEWER";
  return (
    <div className="flex items-center justify-between py-1.5">
      <div className="flex items-center gap-2">
        {review.decision === "approved" ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
        ) : review.decision === "changes_requested" ? (
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
        ) : review.decision === "rework_required" || review.decision === "rejected" ? (
          <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
        ) : (
          <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}
        <span className="text-xs font-medium">
          {review.reviewerName ?? review.reviewerAgentId.slice(0, 8)}
        </span>
        <span className="text-[10px] text-muted-foreground font-mono">{roleLabel}</span>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={review.decision} />
        {review.decidedAt && (
          <span className="text-[10px] text-muted-foreground">
            {relativeTime(review.decidedAt)}
          </span>
        )}
      </div>
    </div>
  );
}

function MeetingCard({ approval }: { approval: Approval }) {
  const [expanded, setExpanded] = useState(true);

  const { data: reviews } = useQuery({
    queryKey: ["approval-reviews", approval.id],
    queryFn: () => approvalsApi.listReviews(approval.id),
    enabled: approval.type === "task_review",
  });

  const approvedCount = reviews?.filter((r) => r.decision === "approved").length ?? 0;
  const revisionCount = reviews?.filter((r) => r.decision === "changes_requested").length ?? 0;
  const reworkCount =
    reviews?.filter((r) => r.decision === "rework_required" || r.decision === "rejected").length ?? 0;
  const pendingCount = reviews?.filter((r) => r.decision === "pending").length ?? 0;
  const totalReviewers = reviews?.length ?? 0;

  const outcomeLabel =
    approval.status === "approved"
      ? "Unanimous approval"
      : approval.status === "revision_requested"
        ? "Changes requested"
      : approval.status === "rejected"
        ? "Rework required"
        : pendingCount > 0
          ? `${approvedCount}/${totalReviewers} approved`
          : reworkCount > 0
            ? "Rework required"
            : revisionCount > 0
              ? "Changes requested"
          : "Pending";

  const outcomeColor =
    approval.status === "approved"
      ? "text-green-600 dark:text-green-400"
      : approval.status === "revision_requested"
        ? "text-amber-600 dark:text-amber-400"
      : approval.status === "rejected"
        ? "text-destructive"
        : "text-muted-foreground";

  return (
    <div className="rounded-md border border-border overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between px-3 py-2 hover:bg-accent/20 transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs font-medium">Executive Meeting</span>
          <StatusBadge status={approval.status} />
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-medium ${outcomeColor}`}>{outcomeLabel}</span>
          {expanded ? (
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
          )}
        </div>
      </button>
      {expanded && reviews && reviews.length > 0 && (
        <div className="border-t border-border px-3 py-1.5 space-y-0.5">
          {reviews.map((review) => (
            <ReviewerRow key={review.id} review={review} />
          ))}
          {reviews.some((r) => r.note) && (
            <div className="pt-1.5 mt-1 border-t border-border/50 space-y-1">
              {reviews
                .filter((r) => r.note)
                .map((r) => (
                  <div
                    key={`note-${r.id}`}
                    className="text-[11px] text-muted-foreground bg-muted/40 rounded px-2 py-1"
                  >
                    <span className="font-medium">{r.reviewerName ?? r.reviewerRole}:</span>{" "}
                    {r.note}
                  </div>
                ))}
            </div>
          )}
          <div className="pt-1.5 flex justify-end">
            <Link
              to={`/approvals/${approval.id}`}
              className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
            >
              View full approval &rarr;
            </Link>
          </div>
        </div>
      )}
      {expanded && (!reviews || reviews.length === 0) && (
        <div className="border-t border-border px-3 py-2">
          <span className="text-[11px] text-muted-foreground">
            No reviewer assignments yet.{" "}
            <Link
              to={`/approvals/${approval.id}`}
              className="hover:text-foreground transition-colors"
            >
              View approval &rarr;
            </Link>
          </span>
        </div>
      )}
    </div>
  );
}

interface BoardMeetingPanelProps {
  approvals: Approval[];
}

export function BoardMeetingPanel({ approvals }: BoardMeetingPanelProps) {
  const taskReviews = approvals.filter((a) => a.type === "task_review");
  const otherApprovals = approvals.filter((a) => a.type !== "task_review");

  if (taskReviews.length === 0 && otherApprovals.length === 0) return null;

  return (
    <div className="space-y-3">
      {taskReviews.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 text-muted-foreground" />
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Executive Meetings ({taskReviews.length})
            </h4>
          </div>
          {taskReviews.map((approval) => (
            <MeetingCard key={approval.id} approval={approval} />
          ))}
        </div>
      )}
      {otherApprovals.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Other Approvals ({otherApprovals.length})
          </h4>
          {otherApprovals.map((approval) => (
            <Link
              key={approval.id}
              to={`/approvals/${approval.id}`}
              className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs hover:bg-accent/20 transition-colors"
            >
              <div className="flex items-center gap-2">
                <StatusBadge status={approval.status} />
                <span className="font-medium">
                  {approval.type.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())}
                </span>
                <span className="font-mono text-muted-foreground">{approval.id.slice(0, 8)}</span>
              </div>
              <span className="text-muted-foreground">{relativeTime(approval.createdAt)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

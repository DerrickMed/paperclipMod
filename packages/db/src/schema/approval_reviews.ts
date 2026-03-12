import { pgTable, uuid, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { approvals } from "./approvals.js";
import { agents } from "./agents.js";

export const approvalReviews = pgTable(
  "approval_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    approvalId: uuid("approval_id")
      .notNull()
      .references(() => approvals.id, { onDelete: "cascade" }),
    reviewerAgentId: uuid("reviewer_agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    decision: text("decision").notNull().default("pending"),
    note: text("note"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    approvalReviewerUniqueIdx: uniqueIndex("approval_reviews_approval_reviewer_idx").on(
      table.approvalId,
      table.reviewerAgentId,
    ),
  }),
);

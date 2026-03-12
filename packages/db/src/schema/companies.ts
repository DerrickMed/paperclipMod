import { pgTable, uuid, text, integer, timestamp, boolean, uniqueIndex } from "drizzle-orm/pg-core";

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    description: text("description"),
    status: text("status").notNull().default("active"),
    issuePrefix: text("issue_prefix").notNull().default("PAP"),
    issueCounter: integer("issue_counter").notNull().default(0),
    budgetMonthlyCents: integer("budget_monthly_cents").notNull().default(0),
    spentMonthlyCents: integer("spent_monthly_cents").notNull().default(0),
    requireBoardApprovalForNewAgents: boolean("require_board_approval_for_new_agents")
      .notNull()
      .default(true),
    requireBoardApprovalForClosingIssues: boolean("require_board_approval_for_closing_issues")
      .notNull()
      .default(false),
    requireExecutiveReviewForTasks: boolean("require_executive_review_for_tasks")
      .notNull()
      .default(true),
    agentSuccessRateThreshold: integer("agent_success_rate_threshold")
      .notNull()
      .default(70),
    brandColor: text("brand_color"),
    marketingActivationStatus: text("marketing_activation_status").notNull().default("locked"),
    marketingActivationToken: text("marketing_activation_token"),
    marketingActivationKeyHash: text("marketing_activation_key_hash"),
    marketingActivatedAt: timestamp("marketing_activated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    issuePrefixUniqueIdx: uniqueIndex("companies_issue_prefix_idx").on(table.issuePrefix),
  }),
);

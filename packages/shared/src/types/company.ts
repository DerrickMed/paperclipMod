import type { CompanyStatus } from "../constants.js";

export interface Company {
  id: string;
  name: string;
  description: string | null;
  status: CompanyStatus;
  issuePrefix: string;
  issueCounter: number;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
  requireBoardApprovalForNewAgents: boolean;
  requireBoardApprovalForClosingIssues: boolean;
  requireExecutiveReviewForTasks: boolean;
  agentSuccessRateThreshold: number;
  brandColor: string | null;
  marketingActivationStatus: "locked" | "active";
  marketingActivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

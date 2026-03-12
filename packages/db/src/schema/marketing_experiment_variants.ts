import { pgTable, uuid, text, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { marketingExperiments } from "./marketing_experiments.js";

export const marketingExperimentVariants = pgTable(
  "marketing_experiment_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    experimentId: uuid("experiment_id").notNull().references(() => marketingExperiments.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    description: text("description"),
    config: jsonb("config").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyExperimentIdx: index("marketing_experiment_variants_company_experiment_idx").on(
      table.companyId,
      table.experimentId,
    ),
  }),
);

import { pgTable, uuid, text, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";

export const companyApiDefinitions = pgTable(
  "company_api_definitions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    label: text("label").notNull(),
    description: text("description"),
    requiredSecretNames: jsonb("required_secret_names").$type<string[]>().notNull().default([]),
    baseUrl: text("base_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyIdx: index("company_api_definitions_company_idx").on(table.companyId),
    companyNameUq: uniqueIndex("company_api_definitions_company_name_uq").on(
      table.companyId,
      table.name,
    ),
  }),
);

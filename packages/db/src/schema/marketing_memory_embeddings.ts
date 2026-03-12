import { pgTable, uuid, text, timestamp, jsonb, index, integer } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { marketingMemoryDocuments } from "./marketing_memory_documents.js";

export const marketingMemoryEmbeddings = pgTable(
  "marketing_memory_embeddings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id").notNull().references(() => companies.id),
    documentId: uuid("document_id").notNull().references(() => marketingMemoryDocuments.id, {
      onDelete: "cascade",
    }),
    model: text("model").notNull(),
    dimensions: integer("dimensions").notNull(),
    embedding: jsonb("embedding").$type<number[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    companyDocumentIdx: index("marketing_memory_embeddings_company_document_idx").on(
      table.companyId,
      table.documentId,
    ),
  }),
);

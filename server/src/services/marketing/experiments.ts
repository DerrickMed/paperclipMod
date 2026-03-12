import { and, asc, desc, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { marketingExperiments, marketingExperimentVariants } from "@paperclipai/db";

export interface MarketingExperimentFilters {
  campaignId?: string;
  status?: string;
}

export function marketingExperimentService(db: Db) {
  return {
    list: async (companyId: string, filters?: MarketingExperimentFilters) => {
      const conditions = [eq(marketingExperiments.companyId, companyId)];
      if (filters?.campaignId) conditions.push(eq(marketingExperiments.campaignId, filters.campaignId));
      if (filters?.status) conditions.push(eq(marketingExperiments.status, filters.status));
      return db
        .select()
        .from(marketingExperiments)
        .where(and(...conditions))
        .orderBy(desc(marketingExperiments.createdAt), asc(marketingExperiments.hypothesis));
    },

    create: async (
      companyId: string,
      data: Omit<typeof marketingExperiments.$inferInsert, "companyId">,
    ) =>
      db
        .insert(marketingExperiments)
        .values({
          ...data,
          companyId,
          updatedAt: new Date(),
        })
        .returning()
        .then((rows) => rows[0]!),

    update: async (id: string, data: Partial<typeof marketingExperiments.$inferInsert>) =>
      db
        .update(marketingExperiments)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(marketingExperiments.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),

    addVariant: async (
      companyId: string,
      data: Omit<typeof marketingExperimentVariants.$inferInsert, "companyId">,
    ) =>
      db
        .insert(marketingExperimentVariants)
        .values({
          ...data,
          companyId,
          updatedAt: new Date(),
        })
        .returning()
        .then((rows) => rows[0]!),

    remove: async (id: string) =>
      db
        .delete(marketingExperiments)
        .where(eq(marketingExperiments.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),
  };
}

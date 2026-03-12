import { and, asc, eq, gte } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { marketingContentAssets } from "@paperclipai/db";

export interface MarketingContentFilters {
  campaignId?: string;
  status?: string;
}

export function marketingContentService(db: Db) {
  return {
    list: async (companyId: string, filters?: MarketingContentFilters) => {
      const conditions = [eq(marketingContentAssets.companyId, companyId)];
      if (filters?.campaignId) conditions.push(eq(marketingContentAssets.campaignId, filters.campaignId));
      if (filters?.status) conditions.push(eq(marketingContentAssets.status, filters.status));
      return db
        .select()
        .from(marketingContentAssets)
        .where(and(...conditions))
        .orderBy(asc(marketingContentAssets.scheduledFor), asc(marketingContentAssets.createdAt));
    },

    upcoming: async (companyId: string, now = new Date()) =>
      db
        .select()
        .from(marketingContentAssets)
        .where(
          and(
            eq(marketingContentAssets.companyId, companyId),
            gte(marketingContentAssets.scheduledFor, now),
          ),
        )
        .orderBy(asc(marketingContentAssets.scheduledFor))
        .limit(20),

    create: async (
      companyId: string,
      data: Omit<typeof marketingContentAssets.$inferInsert, "companyId">,
    ) =>
      db
        .insert(marketingContentAssets)
        .values({
          ...data,
          companyId,
          updatedAt: new Date(),
        })
        .returning()
        .then((rows) => rows[0]!),

    update: async (id: string, data: Partial<typeof marketingContentAssets.$inferInsert>) =>
      db
        .update(marketingContentAssets)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(marketingContentAssets.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),

    remove: async (id: string) =>
      db
        .delete(marketingContentAssets)
        .where(eq(marketingContentAssets.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),
  };
}

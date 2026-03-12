import { asc, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { marketingAudienceSegments } from "@paperclipai/db";

export function marketingAudienceSegmentService(db: Db) {
  return {
    list: async (companyId: string) =>
      db
        .select()
        .from(marketingAudienceSegments)
        .where(eq(marketingAudienceSegments.companyId, companyId))
        .orderBy(asc(marketingAudienceSegments.name)),

    create: async (
      companyId: string,
      data: Omit<typeof marketingAudienceSegments.$inferInsert, "companyId">,
    ) =>
      db
        .insert(marketingAudienceSegments)
        .values({
          ...data,
          companyId,
          updatedAt: new Date(),
        })
        .returning()
        .then((rows) => rows[0]!),

    update: async (id: string, data: Partial<typeof marketingAudienceSegments.$inferInsert>) =>
      db
        .update(marketingAudienceSegments)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(marketingAudienceSegments.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),

    remove: async (id: string) =>
      db
        .delete(marketingAudienceSegments)
        .where(eq(marketingAudienceSegments.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),
  };
}

import { asc, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { marketingChannels } from "@paperclipai/db";

export function marketingChannelService(db: Db) {
  return {
    list: async (companyId: string) =>
      db
        .select()
        .from(marketingChannels)
        .where(eq(marketingChannels.companyId, companyId))
        .orderBy(asc(marketingChannels.name)),

    create: async (
      companyId: string,
      data: Omit<typeof marketingChannels.$inferInsert, "companyId">,
    ) =>
      db
        .insert(marketingChannels)
        .values({
          ...data,
          companyId,
          updatedAt: new Date(),
        })
        .returning()
        .then((rows) => rows[0]!),

    update: async (id: string, data: Partial<typeof marketingChannels.$inferInsert>) =>
      db
        .update(marketingChannels)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(marketingChannels.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),

    remove: async (id: string) =>
      db
        .delete(marketingChannels)
        .where(eq(marketingChannels.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),
  };
}

import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { marketingMemoryDocuments, marketingMemoryEmbeddings } from "@paperclipai/db";

function lexicalScore(body: string, query: string): number {
  const haystack = body.toLowerCase();
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return 0;
  let score = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) score += 1;
  }
  return score / tokens.length;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function marketingMemoryService(db: Db) {
  return {
    list: async (companyId: string) =>
      db
        .select()
        .from(marketingMemoryDocuments)
        .where(eq(marketingMemoryDocuments.companyId, companyId))
        .orderBy(desc(marketingMemoryDocuments.updatedAt))
        .limit(250),

    getById: async (id: string) =>
      db
        .select()
        .from(marketingMemoryDocuments)
        .where(eq(marketingMemoryDocuments.id, id))
        .then((rows) => rows[0] ?? null),

    remove: async (id: string) =>
      db
        .delete(marketingMemoryDocuments)
        .where(eq(marketingMemoryDocuments.id, id))
        .returning()
        .then((rows) => rows[0] ?? null),

    ingest: async (
      companyId: string,
      input: {
        sourceType: string;
        sourceId?: string | null;
        title: string;
        body: string;
        metadata?: Record<string, unknown> | null;
        embedding?: number[];
        model?: string;
      },
    ) =>
      db.transaction(async (tx) => {
        const document = await tx
          .insert(marketingMemoryDocuments)
          .values({
            companyId,
            sourceType: input.sourceType,
            sourceId: input.sourceId ?? null,
            title: input.title,
            body: input.body,
            metadata: input.metadata ?? null,
            updatedAt: new Date(),
          })
          .returning()
          .then((rows) => rows[0]!);

        if (input.embedding && input.embedding.length > 0) {
          await tx.insert(marketingMemoryEmbeddings).values({
            companyId,
            documentId: document.id,
            model: input.model ?? "manual",
            dimensions: input.embedding.length,
            embedding: input.embedding,
          });
        }

        return document;
      }),

    search: async (companyId: string, input: { query: string; sourceTypes?: string[]; limit: number; embedding?: number[] }) => {
      const conditions = [eq(marketingMemoryDocuments.companyId, companyId)];
      if (input.sourceTypes && input.sourceTypes.length > 0) {
        conditions.push(inArray(marketingMemoryDocuments.sourceType, input.sourceTypes));
      }
      const documents = await db
        .select()
        .from(marketingMemoryDocuments)
        .where(and(...conditions))
        .orderBy(desc(marketingMemoryDocuments.updatedAt))
        .limit(250);

      if (documents.length === 0) return [];

      const embeddingRows = await db
        .select()
        .from(marketingMemoryEmbeddings)
        .where(
          inArray(
            marketingMemoryEmbeddings.documentId,
            documents.map((document) => document.id),
          ),
        );
      const embeddingMap = new Map(embeddingRows.map((row) => [row.documentId, row.embedding as number[]]));

      return documents
        .map((document) => {
          const vector = embeddingMap.get(document.id);
          const score =
            input.embedding && vector
              ? cosineSimilarity(input.embedding, vector)
              : lexicalScore(`${document.title}\n${document.body}`, input.query);
          return { document, score };
        })
        .filter((row) => row.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, input.limit);
    },
  };
}

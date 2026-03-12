import { and, asc, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { companyApiDefinitions } from "@paperclipai/db";
import type { CompanyApiDefinition } from "@paperclipai/shared";
import { conflict, notFound, unprocessable } from "../../errors.js";

const NAME_RE = /^[a-z0-9_]+$/;

export function customApiDefinitionsService(db: Db) {
  async function list(companyId: string): Promise<CompanyApiDefinition[]> {
    const rows = await db
      .select()
      .from(companyApiDefinitions)
      .where(eq(companyApiDefinitions.companyId, companyId))
      .orderBy(asc(companyApiDefinitions.createdAt));
    return rows.map(rowToDefinition);
  }

  async function getById(id: string): Promise<CompanyApiDefinition | null> {
    const row = await db
      .select()
      .from(companyApiDefinitions)
      .where(eq(companyApiDefinitions.id, id))
      .then((r) => r[0] ?? null);
    return row ? rowToDefinition(row) : null;
  }

  async function getByCompanyAndName(
    companyId: string,
    name: string
  ): Promise<CompanyApiDefinition | null> {
    const row = await db
      .select()
      .from(companyApiDefinitions)
      .where(
        and(
          eq(companyApiDefinitions.companyId, companyId),
          eq(companyApiDefinitions.name, name)
        )
      )
      .then((r) => r[0] ?? null);
    return row ? rowToDefinition(row) : null;
  }

  async function create(
    companyId: string,
    input: {
      name: string;
      label: string;
      description?: string | null;
      requiredSecretNames: string[];
      baseUrl?: string | null;
    }
  ): Promise<CompanyApiDefinition> {
    const name = input.name.trim().toLowerCase();
    if (!NAME_RE.test(name)) {
      throw unprocessable("Name must use only lowercase letters, numbers, underscores");
    }
    const existing = await getByCompanyAndName(companyId, name);
    if (existing) throw conflict(`Custom API already exists: ${name}`);

    const [row] = await db
      .insert(companyApiDefinitions)
      .values({
        companyId,
        name,
        label: input.label.trim(),
        description: input.description?.trim() || null,
        requiredSecretNames: input.requiredSecretNames,
        baseUrl: input.baseUrl?.trim() || null,
      })
      .returning();
    if (!row) throw notFound("Failed to create custom API");
    return rowToDefinition(row);
  }

  async function update(
    id: string,
    input: {
      label?: string;
      description?: string | null;
      requiredSecretNames?: string[];
      baseUrl?: string | null;
    }
  ): Promise<CompanyApiDefinition | null> {
    const [row] = await db
      .update(companyApiDefinitions)
      .set({
        ...(input.label !== undefined && { label: input.label.trim() }),
        ...(input.description !== undefined && {
          description: input.description?.trim() || null,
        }),
        ...(input.requiredSecretNames !== undefined && {
          requiredSecretNames: input.requiredSecretNames,
        }),
        ...(input.baseUrl !== undefined && {
          baseUrl: input.baseUrl?.trim() || null,
        }),
        updatedAt: new Date(),
      })
      .where(eq(companyApiDefinitions.id, id))
      .returning();
    return row ? rowToDefinition(row) : null;
  }

  async function remove(id: string): Promise<boolean> {
    const deleted = await db
      .delete(companyApiDefinitions)
      .where(eq(companyApiDefinitions.id, id))
      .returning({ id: companyApiDefinitions.id });
    return deleted.length > 0;
  }

  return {
    list,
    getById,
    getByCompanyAndName,
    create,
    update,
    remove,
  };
}

function rowToDefinition(row: {
  id: string;
  companyId: string;
  name: string;
  label: string;
  description: string | null;
  requiredSecretNames: unknown;
  baseUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}): CompanyApiDefinition {
  return {
    id: row.id,
    companyId: row.companyId,
    name: row.name,
    label: row.label,
    description: row.description,
    requiredSecretNames: Array.isArray(row.requiredSecretNames)
      ? (row.requiredSecretNames as string[])
      : [],
    baseUrl: row.baseUrl,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

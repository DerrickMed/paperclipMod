import { createHash, createPublicKey, timingSafeEqual, verify } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { companies } from "@paperclipai/db";
import { HttpError, conflict, notFound, unprocessable } from "../errors.js";
import { readConfigFile } from "../config-file.js";

function getActivationPublicKeyPem() {
  const fromEnv = process.env.PAPERCLIP_MARKETING_ACTIVATION_PUBLIC_KEY?.trim();
  if (fromEnv) return fromEnv.replace(/\\n/g, "\n");
  const fromConfig = readConfigFile()?.marketingActivation?.publicKey?.trim();
  if (fromConfig) return fromConfig.replace(/\\n/g, "\n");
  return "";
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function getActivationPeriod(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/** First month = month of company creation. No token required. */
function isFirstMonth(company: { createdAt: Date }) {
  return getActivationPeriod(company.createdAt) === getActivationPeriod();
}

function normalizeKey(key: string) {
  return key.trim();
}

function safeEquals(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function marketingActivationService(db: Db) {
  function toPublicCompany(company: typeof companies.$inferSelect | null) {
    if (!company) return null;
    const {
      marketingActivationToken: _marketingActivationToken,
      marketingActivationKeyHash: _marketingActivationKeyHash,
      ...publicCompany
    } = company;
    return publicCompany;
  }

  async function getCompany(companyId: string) {
    const company = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .then((rows) => rows[0] ?? null);
    if (!company) throw notFound("Company not found");
    return company;
  }

  function getActivationPublicKey() {
    const publicKeyPem = getActivationPublicKeyPem();
    if (!publicKeyPem) return null;
    try {
      const publicKey = createPublicKey(publicKeyPem);
      if (publicKey.asymmetricKeyType !== "ed25519") {
        throw conflict("Marketing activation public key must be Ed25519");
      }
      return publicKey;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw conflict("Marketing activation public key is invalid");
    }
  }

  function createSignedMessage(companyId: string, period: string) {
    return `paperclip:marketing-activation:v1:${companyId}:${period}`;
  }

  function parseActivationToken(token: string) {
    const normalized = normalizeKey(token);
    const parts = normalized.split(".");
    if (parts.length !== 3 || parts[0] !== "MKT1") {
      throw unprocessable("Invalid marketing activation key format");
    }
    const period = parts[1] ?? "";
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      throw unprocessable("Invalid marketing activation key period");
    }
    try {
      const signature = Buffer.from(parts[2] ?? "", "base64url");
      if (signature.length === 0) {
        throw new Error("empty signature");
      }
      return { normalized, period, signature };
    } catch {
      throw unprocessable("Invalid marketing activation key signature");
    }
  }

  function verifyActivationToken(
    company: typeof companies.$inferSelect,
    activationToken: string,
    currentPeriod = getActivationPeriod(),
  ) {
    const publicKey = getActivationPublicKey();
    if (!publicKey) {
      return { valid: false as const, reason: "public_key_not_configured" as const };
    }
    const parsed = parseActivationToken(activationToken);
    if (parsed.period !== currentPeriod) {
      return {
        valid: false as const,
        reason: "expired" as const,
        tokenPeriod: parsed.period,
        currentPeriod,
      };
    }
    const message = Buffer.from(createSignedMessage(company.id, parsed.period));
    const signatureValid = verify(null, message, publicKey, parsed.signature);
    if (!signatureValid) {
      return { valid: false as const, reason: "invalid_signature" as const, currentPeriod };
    }
    return { valid: true as const, period: parsed.period, normalizedToken: parsed.normalized };
  }

  function getEffectiveActivationState(company: typeof companies.$inferSelect) {
    if (isFirstMonth(company)) {
      return { active: true as const, period: getActivationPeriod() };
    }
    if (company.marketingActivationStatus !== "active") {
      return { active: false as const, reason: "locked" as const };
    }
    if (!company.marketingActivationToken) {
      return { active: false as const, reason: "missing_token" as const };
    }
    try {
      const verification = verifyActivationToken(company, company.marketingActivationToken);
      if (!verification.valid) {
        return { active: false as const, ...verification };
      }
    } catch (error) {
      if (error instanceof HttpError && error.status === 422) {
        return { active: false as const, reason: "invalid_format" as const, period: getActivationPeriod() };
      }
      throw error;
    }
    if (!company.marketingActivationKeyHash) {
      return { active: false as const, reason: "missing_hash" as const };
    }
    const expectedHash = sha256(company.marketingActivationToken);
    if (!safeEquals(company.marketingActivationKeyHash, expectedHash)) {
      return { active: false as const, reason: "hash_mismatch" as const, period: getActivationPeriod() };
    }
    return { active: true as const, period: getActivationPeriod() };
  }

  return {
    isActive: async (companyId: string) => {
      const company = await getCompany(companyId);
      return getEffectiveActivationState(company).active;
    },

    assertActive: async (companyId: string) => {
      const company = await getCompany(companyId);
      const state = getEffectiveActivationState(company);
      if (!state.active) {
        const errorMessage =
          state.reason === "expired"
            ? "Marketing activation key expired for the current month"
            : state.reason === "public_key_not_configured"
              ? "Marketing activation public key is not configured"
              : state.reason === "invalid_signature" || state.reason === "invalid_format"
                ? "Marketing activation key is invalid"
              : "Marketing activation key required before new heartbeats can start";
        throw conflict(errorMessage, {
          companyId,
          marketingActivationStatus: company.marketingActivationStatus,
          marketingActivationReason: state.reason,
          marketingActivationPeriod: getActivationPeriod(),
        });
      }
      return company;
    },

    activate: async (companyId: string, activationKey: string) => {
      const company = await getCompany(companyId);
      const provided = normalizeKey(activationKey);
      if (!provided) {
        if (isFirstMonth(company)) {
          return db
            .update(companies)
            .set({
              marketingActivationStatus: "active",
              marketingActivationToken: null,
              marketingActivationKeyHash: null,
              marketingActivatedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(companies.id, companyId))
            .returning()
            .then((rows) => toPublicCompany(rows[0] ?? null));
        }
        throw unprocessable("Activation key is required from the second month");
      }
      const verification = verifyActivationToken(company, provided);
      if (!verification.valid) {
        throw conflict(
          verification.reason === "expired"
            ? "Marketing activation key expired for the current month"
            : verification.reason === "public_key_not_configured"
              ? "Marketing activation public key is not configured"
              : "Invalid marketing activation key",
        );
      }
      return db
        .update(companies)
        .set({
          marketingActivationStatus: "active",
          marketingActivationToken: verification.normalizedToken,
          marketingActivationKeyHash: sha256(verification.normalizedToken),
          marketingActivatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(companies.id, companyId))
        .returning()
        .then((rows) => toPublicCompany(rows[0] ?? null));
    },

    lock: async (companyId: string) =>
      db
        .update(companies)
        .set({
          marketingActivationStatus: "locked",
          marketingActivationToken: null,
          marketingActivationKeyHash: null,
          marketingActivatedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(companies.id, companyId))
        .returning()
        .then((rows) => toPublicCompany(rows[0] ?? null)),
  };
}

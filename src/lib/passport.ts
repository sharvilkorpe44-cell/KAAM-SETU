import fs from "node:fs";
import path from "node:path";
import { exportJWK, generateKeyPair, importJWK, jwtVerify, SignJWT, type JWK } from "jose";
import type { WorkerProfile, WorkPassportRecord } from "@/types/domain";

interface KeyPairCache {
  privateJwk: JWK;
  publicJwk: JWK;
}

let cachedKeys: KeyPairCache | null = null;

function getDataDir(): string {
  return path.join(process.cwd(), ".kaam-setu-data");
}

async function getSigningKeys(): Promise<KeyPairCache> {
  if (cachedKeys) return cachedKeys;

  const envPrivate = process.env.PASSPORT_PRIVATE_JWK;
  const envPublic = process.env.PASSPORT_PUBLIC_JWK;
  if (envPrivate && envPublic) {
    cachedKeys = {
      privateJwk: JSON.parse(envPrivate) as JWK,
      publicJwk: JSON.parse(envPublic) as JWK,
    };
    return cachedKeys;
  }

  const keyFile = path.join(getDataDir(), "ed25519-keys.json");
  try {
    if (fs.existsSync(keyFile)) {
      const parsed = JSON.parse(fs.readFileSync(keyFile, "utf-8")) as KeyPairCache;
      cachedKeys = parsed;
      return parsed;
    }
  } catch {
    // Regenerate below if unreadable
  }

  const { publicKey, privateKey } = await generateKeyPair("EdDSA", {
    crv: "Ed25519",
    extractable: true,
  });
  const privateJwk = await exportJWK(privateKey);
  const publicJwk = await exportJWK(publicKey);
  privateJwk.alg = "EdDSA";
  publicJwk.alg = "EdDSA";
  publicJwk.kid = "kaam-setu-ed25519-v2";

  try {
    fs.mkdirSync(getDataDir(), { recursive: true });
    fs.writeFileSync(keyFile, JSON.stringify({ privateJwk, publicJwk }, null, 2));
  } catch {
    // In read-only serverless environment, keep in memory
  }

  cachedKeys = { privateJwk, publicJwk };
  return cachedKeys;
}

export async function issueWorkPassportCredential(
  worker: WorkerProfile,
  existingStatus: WorkPassportRecord["status"] = "active"
): Promise<WorkPassportRecord> {
  const { privateJwk, publicJwk } = await getSigningKeys();
  const privateKey = await importJWK(privateJwk, "EdDSA");
  const issuer = process.env.PASSPORT_ISSUER || "did:web:kaam-setu.in";
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + 365 * 24 * 60 * 60 * 1000);

  const payload = {
    passportCode: worker.passportCode,
    workerId: worker.id,
    fullName: worker.fullName,
    trade: worker.trade,
    skills: worker.skills,
    experienceYears: worker.experienceYears,
    city: worker.city,
    locality: worker.locality,
    trustScore: worker.trustScore,
    completedJobsCount: worker.completedJobsCount,
    ratingAvg: worker.ratingAvg,
    verificationStatus: worker.verificationStatus,
    simulatedVerification: true,
    verificationDisclaimer:
      "Cryptographically signed KAAM-SETU demo skill credential. Not an official government Aadhaar/UIDAI verification.",
  };

  const jwt = await new SignJWT(payload)
    .setProtectedHeader({ alg: "EdDSA", kid: String(publicJwk.kid || "kaam-setu-ed25519-v2"), typ: "JWT" })
    .setIssuer(issuer)
    .setSubject(worker.passportCode)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAt)
    .sign(privateKey);

  return {
    id: `pp_${worker.id}`,
    passportCode: worker.passportCode,
    workerId: worker.id,
    credentialJwt: jwt,
    publicJwk: publicJwk as Record<string, unknown>,
    issuer,
    status: existingStatus,
    isSimulatedVerification: true,
    issuedAt: issuedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    revokedAt: null,
    revocationReason: null,
  };
}

export interface PassportVerificationResult {
  validSignature: boolean;
  status: "active" | "revoked" | "expired" | "invalid";
  payload: Record<string, unknown> | null;
  issuer: string;
  issuedAt: string | null;
  expiresAt: string | null;
  isSimulatedVerification: boolean;
  error?: string;
}

export async function verifyWorkPassportCredential(
  record: WorkPassportRecord
): Promise<PassportVerificationResult> {
  try {
    const { publicJwk } = await getSigningKeys();
    const keyToUse = (record.publicJwk && Object.keys(record.publicJwk).length > 0
      ? record.publicJwk
      : publicJwk) as JWK;
    const publicKey = await importJWK(keyToUse, "EdDSA");
    const { payload } = await jwtVerify(record.credentialJwt, publicKey, {
      issuer: record.issuer,
    });

    const now = Date.now();
    const expMs = new Date(record.expiresAt).getTime();
    let status: PassportVerificationResult["status"] = "active";
    if (record.status === "revoked") status = "revoked";
    else if (record.status === "expired" || expMs < now) status = "expired";

    return {
      validSignature: true,
      status,
      payload: payload as Record<string, unknown>,
      issuer: record.issuer,
      issuedAt: record.issuedAt,
      expiresAt: record.expiresAt,
      isSimulatedVerification: record.isSimulatedVerification,
    };
  } catch (err) {
    return {
      validSignature: false,
      status: "invalid",
      payload: null,
      issuer: record.issuer,
      issuedAt: record.issuedAt,
      expiresAt: record.expiresAt,
      isSimulatedVerification: record.isSimulatedVerification,
      error: err instanceof Error ? err.message : "Signature verification failed",
    };
  }
}

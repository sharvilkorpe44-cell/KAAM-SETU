import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { getStore } from "./store";
import { sanitizeText } from "./security";
import type { AppLanguage, UserRole } from "@/types/domain";

export interface SessionPayload {
  profileId: string;
  workerId?: string;
  fullName: string;
  role: UserRole;
  language: AppLanguage;
  phoneMasked: string;
}

const COOKIE_NAME = "kaam_setu_session";

function getSessionSecret(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ||
    "kaam-setu-dev-session-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSessionSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    return {
      profileId: String(payload.profileId),
      workerId: payload.workerId ? String(payload.workerId) : undefined,
      fullName: String(payload.fullName),
      role: (payload.role as UserRole) || "worker",
      language: (payload.language as AppLanguage) || "en",
      phoneMasked: String(payload.phoneMasked || "+91 98XXX •••XX"),
    };
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function buildSessionForRole(input: {
  role: UserRole;
  language: AppLanguage;
  fullName?: string;
  contactLabel?: string;
}): Promise<SessionPayload> {
  const state = await getStore();
  const defaultWorker = state.workers[0];
  const defaultCustomer = state.users.find((u) => u.role === "customer")!;
  const defaultAdmin = state.users.find((u) => u.role === "admin")!;

  if (input.role === "worker") {
    return {
      profileId: defaultWorker.profileId,
      workerId: defaultWorker.id,
      fullName: input.fullName ? sanitizeText(input.fullName, 80) : defaultWorker.fullName,
      role: "worker",
      language: input.language,
      phoneMasked: input.contactLabel || defaultWorker.phoneMasked,
    };
  }
  if (input.role === "customer") {
    return {
      profileId: defaultCustomer.id,
      fullName: input.fullName ? sanitizeText(input.fullName, 80) : defaultCustomer.fullName,
      role: "customer",
      language: input.language,
      phoneMasked: input.contactLabel || defaultCustomer.phoneMasked,
    };
  }
  return {
    profileId: defaultAdmin.id,
    fullName: defaultAdmin.fullName,
    role: "admin",
    language: input.language,
    phoneMasked: input.contactLabel || defaultAdmin.phoneMasked,
  };
}

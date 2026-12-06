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
  const cleanName = input.fullName ? sanitizeText(input.fullName, 80) : undefined;

  if (input.role === "worker") {
    const matchedWorker = cleanName
      ? state.workers.find((w) => w.fullName.toLowerCase() === cleanName.toLowerCase())
      : undefined;
    const worker = matchedWorker || state.workers[0];
    return {
      profileId: worker.profileId,
      workerId: worker.id,
      fullName: cleanName || worker.fullName,
      role: "worker",
      language: input.language,
      phoneMasked: input.contactLabel || worker.phoneMasked,
    };
  }
  if (input.role === "customer") {
    let customer = cleanName
      ? state.users.find((u) => u.role === "customer" && u.fullName.toLowerCase() === cleanName.toLowerCase())
      : undefined;
    if (!customer && cleanName) {
      customer = {
        id: `cust_live_${Date.now().toString(36)}`,
        fullName: cleanName,
        phoneMasked: input.contactLabel || "+91 98XXX •••XX",
        role: "customer",
        preferredLanguage: input.language,
        city: "Pune",
        locality: "Hadapsar",
        locationConsent: true,
        dataConsent: true,
        isSeeded: false,
        createdAt: new Date().toISOString(),
      };
      state.users.unshift(customer);
    }
    const resolvedCustomer = customer || state.users.find((u) => u.role === "customer")!;
    return {
      profileId: resolvedCustomer.id,
      fullName: resolvedCustomer.fullName,
      role: "customer",
      language: input.language,
      phoneMasked: input.contactLabel || resolvedCustomer.phoneMasked,
    };
  }
  const defaultAdmin = state.users.find((u) => u.role === "admin")!;
  return {
    profileId: defaultAdmin.id,
    fullName: defaultAdmin.fullName,
    role: "admin",
    language: input.language,
    phoneMasked: input.contactLabel || defaultAdmin.phoneMasked,
  };
}

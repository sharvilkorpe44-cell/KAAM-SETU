import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  clearSessionCookie,
  getCurrentSession,
  setSessionCookie,
  type SessionPayload,
} from "@/lib/auth";
import { getStore } from "@/lib/store";
import { maskPhoneNumber, sanitizeText } from "@/lib/security";
import type { AppLanguage } from "@/types/domain";

const AuthBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("login_otp"),
    phone: z.string().min(8).max(16),
    otp: z.string().min(4).max(8),
    role: z.enum(["worker", "customer", "admin"]),
    fullName: z.string().min(2).max(80).optional(),
    language: z.enum(["en", "hi", "mr"]).optional(),
  }),
  z.object({
    action: z.literal("switch_persona"),
    role: z.enum(["worker", "customer", "admin"]),
    workerId: z.string().optional(),
    language: z.enum(["en", "hi", "mr"]).optional(),
  }),
  z.object({
    action: z.literal("set_language"),
    language: z.enum(["en", "hi", "mr"]),
  }),
  z.object({
    action: z.literal("logout"),
  }),
]);

export async function GET() {
  const session = await getCurrentSession();
  const cookieStore = await cookies();
  const lang = (cookieStore.get("kaam_setu_lang")?.value as AppLanguage) || session?.language || "en";
  return NextResponse.json({
    session,
    language: lang,
  });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = AuthBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const body = parsed.data;
    const cookieStore = await cookies();

    if (body.action === "logout") {
      await clearSessionCookie();
      return NextResponse.json({ ok: true, session: null });
    }

    if (body.action === "set_language") {
      cookieStore.set("kaam_setu_lang", body.language, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
      const current = await getCurrentSession();
      if (current) {
        await setSessionCookie({ ...current, language: body.language });
      }
      return NextResponse.json({ ok: true, language: body.language });
    }

    const state = await getStore();

    if (body.action === "login_otp") {
      // Demo OTP: accepts "123456" or "0000" for instant hackathon verification
      if (!["123456", "0000", "2026"].includes(body.otp.trim())) {
        return NextResponse.json(
          { error: "Invalid OTP. Use demo OTP 123456 for sandbox testing." },
          { status: 401 }
        );
      }

      const lang = body.language || "en";
      cookieStore.set("kaam_setu_lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365 });

      const defaultWorker = state.workers[0];
      const defaultCustomer = state.users.find((u) => u.role === "customer")!;
      const defaultAdmin = state.users.find((u) => u.role === "admin")!;

      const session: SessionPayload =
        body.role === "worker"
          ? {
              profileId: defaultWorker.profileId,
              workerId: defaultWorker.id,
              fullName: body.fullName ? sanitizeText(body.fullName, 80) : defaultWorker.fullName,
              role: "worker",
              language: lang,
              phoneMasked: maskPhoneNumber(body.phone),
            }
          : body.role === "customer"
          ? {
              profileId: defaultCustomer.id,
              fullName: body.fullName ? sanitizeText(body.fullName, 80) : defaultCustomer.fullName,
              role: "customer",
              language: lang,
              phoneMasked: maskPhoneNumber(body.phone),
            }
          : {
              profileId: defaultAdmin.id,
              fullName: defaultAdmin.fullName,
              role: "admin",
              language: lang,
              phoneMasked: defaultAdmin.phoneMasked,
            };

      await setSessionCookie(session);
      return NextResponse.json({ ok: true, session, isSimulatedOtp: true });
    }

    // switch_persona
    const lang =
      body.language ||
      (cookieStore.get("kaam_setu_lang")?.value as AppLanguage) ||
      "en";

    let session: SessionPayload;
    if (body.role === "worker") {
      const worker =
        (body.workerId && state.workers.find((w) => w.id === body.workerId)) ||
        state.workers[0];
      session = {
        profileId: worker.profileId,
        workerId: worker.id,
        fullName: worker.fullName,
        role: "worker",
        language: lang,
        phoneMasked: worker.phoneMasked,
      };
    } else if (body.role === "customer") {
      const customer = state.users.find((u) => u.role === "customer")!;
      session = {
        profileId: customer.id,
        fullName: customer.fullName,
        role: "customer",
        language: lang,
        phoneMasked: customer.phoneMasked,
      };
    } else {
      const admin = state.users.find((u) => u.role === "admin")!;
      session = {
        profileId: admin.id,
        fullName: admin.fullName,
        role: "admin",
        language: lang,
        phoneMasked: admin.phoneMasked,
      };
    }

    await setSessionCookie(session);
    return NextResponse.json({ ok: true, session });
  } catch {
    return NextResponse.json({ error: "Auth error" }, { status: 500 });
  }
}

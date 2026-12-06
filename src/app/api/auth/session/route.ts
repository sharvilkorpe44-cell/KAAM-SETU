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
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { AppLanguage } from "@/types/domain";

function normalizeIndianPhone(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (trimmed.startsWith("+")) {
    return "+" + trimmed.slice(1).replace(/\D/g, "");
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return `+${digits}`;
}

const AuthBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send_otp"),
    phone: z.string().min(8).max(16),
  }),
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
    supabaseAuthEnabled: isSupabaseServerConfigured(),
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

    if (body.action === "send_otp") {
      const e164Phone = normalizeIndianPhone(body.phone);
      if (e164Phone.length < 11) {
        return NextResponse.json(
          { error: "Enter a valid 10-digit Indian mobile number or E.164 format (+91...)." },
          { status: 400 }
        );
      }

      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          const { error } = await supabase.auth.signInWithOtp({
            phone: e164Phone,
          });
          if (error) {
            return NextResponse.json(
              { error: `Supabase SMS OTP failed: ${error.message}` },
              { status: 400 }
            );
          }
          return NextResponse.json({
            ok: true,
            mode: "supabase_sms",
            phoneMasked: maskPhoneNumber(e164Phone),
            message: `OTP dispatched via Supabase Auth to ${maskPhoneNumber(e164Phone)}.`,
          });
        }
      }

      // Demo fallback when Supabase env vars are not configured
      return NextResponse.json({
        ok: true,
        mode: "demo_simulated",
        phoneMasked: maskPhoneNumber(e164Phone),
        message: "Supabase SMS keys not configured — Demo OTP mode active (use 123456).",
      });
    }

    if (body.action === "logout") {
      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        await supabase?.auth.signOut().catch(() => undefined);
      }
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
      const e164Phone = normalizeIndianPhone(body.phone);
      let verifiedViaSupabase = false;

      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          const { data, error } = await supabase.auth.verifyOtp({
            phone: e164Phone,
            token: body.otp.trim(),
            type: "sms",
          });
          if (error || !data.user) {
            return NextResponse.json(
              { error: error?.message || "Invalid or expired SMS OTP." },
              { status: 401 }
            );
          }
          verifiedViaSupabase = true;
        }
      } else {
        // Demo OTP fallback when Supabase is not configured
        if (!["123456", "0000", "2026"].includes(body.otp.trim())) {
          return NextResponse.json(
            { error: "Invalid OTP. Use demo OTP 123456 when Supabase SMS is not configured." },
            { status: 401 }
          );
        }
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
              phoneMasked: maskPhoneNumber(e164Phone),
            }
          : body.role === "customer"
          ? {
              profileId: defaultCustomer.id,
              fullName: body.fullName ? sanitizeText(body.fullName, 80) : defaultCustomer.fullName,
              role: "customer",
              language: lang,
              phoneMasked: maskPhoneNumber(e164Phone),
            }
          : {
              profileId: defaultAdmin.id,
              fullName: defaultAdmin.fullName,
              role: "admin",
              language: lang,
              phoneMasked: defaultAdmin.phoneMasked,
            };

      await setSessionCookie(session);
      return NextResponse.json({
        ok: true,
        session,
        authMode: verifiedViaSupabase ? "supabase_sms" : "demo_simulated",
        isSimulatedOtp: !verifiedViaSupabase,
      });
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

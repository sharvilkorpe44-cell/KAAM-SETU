import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildSessionForRole,
  clearSessionCookie,
  getCurrentSession,
  setSessionCookie,
  type SessionPayload,
} from "@/lib/auth";
import {
  getStore,
  markLocalAuthEmailVerified,
  registerLocalAuthAccount,
  verifyLocalAuthAccount,
} from "@/lib/store";
import { maskPhoneNumber } from "@/lib/security";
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
    action: z.literal("email_password_signup"),
    email: z.string().email().max(120),
    password: z.string().min(6).max(72),
    fullName: z.string().min(2).max(80),
    role: z.enum(["worker", "customer", "admin"]).default("worker"),
    language: z.enum(["en", "hi", "mr"]).optional(),
  }),
  z.object({
    action: z.literal("email_password_signin"),
    email: z.string().email().max(120),
    password: z.string().min(6).max(72),
    role: z.enum(["worker", "customer", "admin"]).optional(),
    language: z.enum(["en", "hi", "mr"]).optional(),
  }),
  z.object({
    action: z.literal("oauth_start"),
    provider: z.enum(["google", "github"]),
    role: z.enum(["worker", "customer", "admin"]).default("worker"),
  }),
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
    action: z.literal("send_email_verification"),
    email: z.string().email().max(120),
    password: z.string().min(6).max(72).optional(),
    role: z.enum(["worker", "customer", "admin"]).default("worker"),
    fullName: z.string().min(2).max(80).optional(),
  }),
  z.object({
    action: z.literal("verify_email_otp"),
    email: z.string().email().max(120),
    otp: z.string().min(4).max(8),
    role: z.enum(["worker", "customer", "admin"]).default("worker"),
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
    const origin = new URL(req.url).origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    // 1. OAuth Start (Google / GitHub via Supabase Auth)
    if (body.action === "oauth_start") {
      const redirectTo = `${origin}/auth/callback?role=${body.role}`;
      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: body.provider,
            options: {
              redirectTo,
              queryParams: body.provider === "google" ? { prompt: "select_account" } : undefined,
            },
          });
          if (error || !data.url) {
            return NextResponse.json(
              { error: error?.message || `Unable to initiate ${body.provider} OAuth.` },
              { status: 400 }
            );
          }
          return NextResponse.json({
            ok: true,
            mode: "supabase_oauth",
            url: data.url,
          });
        }
      }

      // Demo OAuth fallback when Supabase keys are omitted
      return NextResponse.json({
        ok: true,
        mode: "demo_simulated",
        url: `${origin}/auth/callback?demoOAuth=${body.provider}&role=${body.role}`,
      });
    }

    // 2. Email + Password Sign-Up (Supabase + Local fallback)
    if (body.action === "email_password_signup") {
      const email = body.email.trim().toLowerCase();
      const lang = body.language || "en";
      const callbackUrl = `${origin}/auth/callback?role=${body.role}`;

      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          const { data, error } = await supabase.auth.signUp({
            email,
            password: body.password,
            options: {
              emailRedirectTo: callbackUrl,
              data: {
                role: body.role,
                full_name: body.fullName.trim(),
              },
            },
          });
          if (error) {
            return NextResponse.json({ error: error.message }, { status: 400 });
          }
          const needsEmailConfirm = !data.session;
          if (!needsEmailConfirm && data.user) {
            const session = await buildSessionForRole({
              role: body.role,
              language: lang,
              fullName: body.fullName,
              contactLabel: email,
            });
            await setSessionCookie(session);
            return NextResponse.json({
              ok: true,
              mode: "supabase_password",
              needsEmailConfirm: false,
              session,
            });
          }
          return NextResponse.json({
            ok: true,
            mode: "supabase_password",
            needsEmailConfirm: true,
            message: `Confirmation email sent to ${email}. Click the link or enter the verification code.`,
          });
        }
      }

      const reg = await registerLocalAuthAccount({
        email,
        password: body.password,
        fullName: body.fullName,
        role: body.role,
      });
      if (reg.error || !reg.account) {
        return NextResponse.json({ error: reg.error || "Sign up failed" }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        mode: "demo_simulated",
        needsEmailConfirm: true,
        demoVerifyUrl: `${origin}/auth/callback?demoEmail=${encodeURIComponent(email)}&role=${body.role}&fullName=${encodeURIComponent(body.fullName)}`,
        message: `Local account created for ${email}. Verify using code 123456 or click the verification link.`,
      });
    }

    // 3. Email + Password Sign-In (Supabase + Local fallback)
    if (body.action === "email_password_signin") {
      const email = body.email.trim().toLowerCase();
      const lang = body.language || "en";

      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password: body.password,
          });
          if (error || !data.user) {
            return NextResponse.json(
              { error: error?.message || "Invalid email or password." },
              { status: 401 }
            );
          }
          const resolvedRole =
            (data.user.user_metadata?.role as "worker" | "customer" | "admin") ||
            body.role ||
            "worker";
          const session = await buildSessionForRole({
            role: resolvedRole,
            language: lang,
            fullName: data.user.user_metadata?.full_name as string | undefined,
            contactLabel: email,
          });
          await setSessionCookie(session);
          return NextResponse.json({
            ok: true,
            authMode: "supabase_password",
            session,
          });
        }
      }

      const verified = await verifyLocalAuthAccount(email, body.password);
      if (verified.error || !verified.account) {
        return NextResponse.json({ error: verified.error || "Invalid credentials" }, { status: 401 });
      }
      const session = await buildSessionForRole({
        role: body.role || verified.account.role,
        language: lang,
        fullName: verified.account.fullName,
        contactLabel: email,
      });
      await setSessionCookie(session);
      return NextResponse.json({
        ok: true,
        authMode: "demo_simulated",
        session,
      });
    }

    // 4. Send Phone OTP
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

      return NextResponse.json({
        ok: true,
        mode: "demo_simulated",
        phoneMasked: maskPhoneNumber(e164Phone),
        message: "Supabase SMS keys not configured — Demo OTP mode active (use 123456).",
      });
    }

    // 5. Send Email Verification / OTP
    if (body.action === "send_email_verification") {
      const email = body.email.trim().toLowerCase();
      const callbackUrl = `${origin}/auth/callback?role=${body.role}`;

      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          if (body.password) {
            const { error } = await supabase.auth.signUp({
              email,
              password: body.password,
              options: {
                emailRedirectTo: callbackUrl,
                data: {
                  role: body.role,
                  full_name: body.fullName?.trim(),
                },
              },
            });
            if (error) {
              return NextResponse.json(
                { error: `Supabase email signup failed: ${error.message}` },
                { status: 400 }
              );
            }
          } else {
            const { error } = await supabase.auth.signInWithOtp({
              email,
              options: {
                emailRedirectTo: callbackUrl,
                shouldCreateUser: true,
                data: {
                  role: body.role,
                  full_name: body.fullName?.trim(),
                },
              },
            });
            if (error) {
              return NextResponse.json(
                { error: `Supabase email verification failed: ${error.message}` },
                { status: 400 }
              );
            }
          }

          return NextResponse.json({
            ok: true,
            mode: "supabase_email",
            email,
            message: `Verification email & OTP sent via Supabase to ${email}.`,
          });
        }
      }

      return NextResponse.json({
        ok: true,
        mode: "demo_simulated",
        email,
        demoVerifyUrl: `${origin}/auth/callback?demoEmail=${encodeURIComponent(email)}&role=${body.role}`,
        message: `Supabase keys not configured — Demo Email Verification active for ${email} (use code 123456 or click the demo link).`,
      });
    }

    // 6. Verify Email OTP
    if (body.action === "verify_email_otp") {
      const email = body.email.trim().toLowerCase();
      const token = body.otp.trim();
      let verifiedViaSupabase = false;
      let resolvedFullName = body.fullName;

      if (isSupabaseServerConfigured()) {
        const supabase = await createSupabaseServerClient();
        if (supabase) {
          let res = await supabase.auth.verifyOtp({
            email,
            token,
            type: "email",
          });
          if (res.error) {
            res = await supabase.auth.verifyOtp({
              email,
              token,
              type: "signup",
            });
          }
          if (res.error || !res.data.user) {
            return NextResponse.json(
              { error: res.error?.message || "Invalid or expired email verification code." },
              { status: 401 }
            );
          }
          verifiedViaSupabase = true;
          resolvedFullName =
            resolvedFullName ||
            (res.data.user.user_metadata?.full_name as string | undefined);
        }
      } else {
        if (!["123456", "0000", "2026"].includes(token)) {
          return NextResponse.json(
            { error: "Invalid email OTP. Use demo code 123456 when Supabase is not configured." },
            { status: 401 }
          );
        }
        const localAcc = await markLocalAuthEmailVerified(email);
        if (localAcc && !resolvedFullName) resolvedFullName = localAcc.fullName;
      }

      const lang = body.language || "en";
      cookieStore.set("kaam_setu_lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365 });

      const session = await buildSessionForRole({
        role: body.role,
        language: lang,
        fullName: resolvedFullName,
        contactLabel: email,
      });

      await setSessionCookie(session);
      return NextResponse.json({
        ok: true,
        session,
        authMode: verifiedViaSupabase ? "supabase_email" : "demo_simulated",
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
        if (!["123456", "0000", "2026"].includes(body.otp.trim())) {
          return NextResponse.json(
            { error: "Invalid OTP. Use demo OTP 123456 when Supabase SMS is not configured." },
            { status: 401 }
          );
        }
      }

      const lang = body.language || "en";
      cookieStore.set("kaam_setu_lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365 });

      const session = await buildSessionForRole({
        role: body.role,
        language: lang,
        fullName: body.fullName,
        contactLabel: maskPhoneNumber(e164Phone),
      });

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
    } else {
      session = await buildSessionForRole({ role: body.role, language: lang });
    }

    await setSessionCookie(session);
    return NextResponse.json({ ok: true, session });
  } catch {
    return NextResponse.json({ error: "Auth error" }, { status: 500 });
  }
}

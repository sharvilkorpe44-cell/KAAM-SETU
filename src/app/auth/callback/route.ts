import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { buildSessionForRole, setSessionCookie } from "@/lib/auth";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { AppLanguage, UserRole } from "@/types/domain";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const roleParam = (url.searchParams.get("role") as UserRole) || "worker";
  const demoEmail = url.searchParams.get("demoEmail");

  const cookieStore = await cookies();
  const lang = (cookieStore.get("kaam_setu_lang")?.value as AppLanguage) || "en";

  const redirectPath =
    roleParam === "customer"
      ? "/customer/dashboard?emailVerified=1"
      : roleParam === "admin"
      ? "/admin?emailVerified=1"
      : "/worker/dashboard?emailVerified=1";

  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error || !data.user) {
          return NextResponse.redirect(
            new URL(`/register?error=${encodeURIComponent(error?.message || "Email verification failed")}`, url.origin)
          );
        }
        const metaRole = (data.user.user_metadata?.role as UserRole) || roleParam;
        const session = await buildSessionForRole({
          role: metaRole,
          language: lang,
          fullName: data.user.user_metadata?.full_name as string | undefined,
          contactLabel: data.user.email || undefined,
        });
        await setSessionCookie(session);
        return NextResponse.redirect(new URL(redirectPath, url.origin));
      }

      if (tokenHash && type) {
        const { data, error } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type,
        });
        if (error || !data.user) {
          return NextResponse.redirect(
            new URL(`/register?error=${encodeURIComponent(error?.message || "Invalid verification link")}`, url.origin)
          );
        }
        const metaRole = (data.user.user_metadata?.role as UserRole) || roleParam;
        const session = await buildSessionForRole({
          role: metaRole,
          language: lang,
          fullName: data.user.user_metadata?.full_name as string | undefined,
          contactLabel: data.user.email || undefined,
        });
        await setSessionCookie(session);
        return NextResponse.redirect(new URL(redirectPath, url.origin));
      }
    }
  }

  // Demo simulated email verification link fallback
  if (demoEmail) {
    const session = await buildSessionForRole({
      role: roleParam,
      language: lang,
      contactLabel: demoEmail,
    });
    await setSessionCookie(session);
    return NextResponse.redirect(new URL(redirectPath, url.origin));
  }

  return NextResponse.redirect(
    new URL("/register?error=Missing+verification+token", url.origin)
  );
}

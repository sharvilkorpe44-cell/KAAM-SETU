import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { verifyWorkPassportCredential } from "@/lib/passport";
import { getStore, updatePassportStatus } from "@/lib/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const state = await getStore();
  const passport = state.passports.find(
    (p) => p.passportCode.toLowerCase() === code.toLowerCase() || p.workerId === code
  );
  if (!passport) {
    return NextResponse.json({ error: "Work Passport not found" }, { status: 404 });
  }

  const worker = state.workers.find((w) => w.id === passport.workerId) || null;
  if (worker && !worker.privacySettings.publicPassport) {
    return NextResponse.json(
      {
        error: "Worker has set this Digital Work Passport to private.",
        isPrivate: true,
      },
      { status: 403 }
    );
  }

  const verification = await verifyWorkPassportCredential(passport);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verifyUrl = `${baseUrl}/verify/${passport.passportCode}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 280,
    margin: 2,
    color: { dark: "#0f4f4c", light: "#ffffff" },
  });

  const portfolio = worker
    ? state.portfolioItems.filter((p) => p.workerId === worker.id && p.status !== "flagged")
    : [];
  const reviews = worker
    ? state.reviews.filter((r) => r.workerId === worker.id)
    : [];

  return NextResponse.json({
    passport,
    verification,
    verifyUrl,
    qrDataUrl,
    worker,
    portfolio,
    reviews,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const body = (await req.json()) as { action?: "revoke" | "reissue"; reason?: string };
  if (body.action !== "revoke" && body.action !== "reissue") {
    return NextResponse.json({ error: "Invalid passport action" }, { status: 400 });
  }
  const updated = await updatePassportStatus(
    code,
    body.action === "revoke" ? "revoked" : "active",
    body.reason
  );
  if (!updated) {
    return NextResponse.json({ error: "Passport not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, passport: updated });
}

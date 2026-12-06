import { NextResponse } from "next/server";
import { z } from "zod";
import { runFraudSignalScan } from "@/lib/ai/fraud-detection";
import {
  computePlatformMetrics,
  getStore,
  resolveFraudAlert,
  updatePassportStatus,
  updateWorkerSettings,
} from "@/lib/store";

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("verify_worker"),
    workerId: z.string().min(2),
    status: z.enum(["verified_demo", "pending", "flagged"]),
  }),
  z.object({
    action: z.literal("resolve_alert"),
    alertId: z.string().min(2),
    status: z.enum(["reviewed", "dismissed", "action_taken"]),
  }),
  z.object({
    action: z.literal("passport_status"),
    passportCode: z.string().min(4),
    status: z.enum(["active", "revoked"]),
    reason: z.string().optional(),
  }),
]);

export async function GET() {
  const state = await getStore();
  const metrics = await computePlatformMetrics();
  const computedSignals = runFraudSignalScan(
    state.workers,
    state.portfolioItems,
    state.reviews
  );

  // Merge stored alerts with fresh computed signals without duplicating IDs
  const existingIds = new Set(state.fraudAlerts.map((a) => a.id));
  const mergedAlerts = [
    ...state.fraudAlerts,
    ...computedSignals.filter((s) => !existingIds.has(s.id)),
  ];

  const verificationQueue = state.workers.filter(
    (w) => w.verificationStatus === "pending" || w.verificationStatus === "flagged"
  );

  return NextResponse.json({
    metrics,
    verificationQueue,
    allWorkers: state.workers,
    fraudAlerts: mergedAlerts,
    jobs: state.jobs,
    passports: state.passports,
  });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = AdminActionSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid admin action" }, { status: 400 });
    }
    const body = parsed.data;

    if (body.action === "verify_worker") {
      const worker = await updateWorkerSettings({
        workerId: body.workerId,
        verificationStatus: body.status,
        simulatedEkycVerified: body.status === "verified_demo",
      });
      return NextResponse.json({ ok: true, worker });
    }

    if (body.action === "resolve_alert") {
      const alert = await resolveFraudAlert(body.alertId, body.status);
      return NextResponse.json({ ok: true, alert });
    }

    const passport = await updatePassportStatus(
      body.passportCode,
      body.status,
      body.reason
    );
    return NextResponse.json({ ok: true, passport });
  } catch {
    return NextResponse.json({ error: "Admin action failed" }, { status: 500 });
  }
}

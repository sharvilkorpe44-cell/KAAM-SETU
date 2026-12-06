import { NextResponse } from "next/server";
import { z } from "zod";
import {
  applyOrHireWorker,
  getStore,
  transitionApplicationStatus,
} from "@/lib/store";

const ApplySchema = z.object({
  jobId: z.string().min(2),
  workerId: z.string().min(2),
  matchScore: z.number().optional(),
  matchReasons: z.array(z.string()).optional(),
  coverNote: z.string().optional(),
  initialStatus: z.enum(["applied", "shortlisted", "hired"]).optional(),
});

const TransitionSchema = z.object({
  applicationId: z.string().min(2),
  nextStatus: z.enum([
    "applied",
    "shortlisted",
    "hired",
    "in_progress",
    "completed",
    "reviewed",
    "rejected",
  ]),
  actorRole: z.enum(["worker", "customer", "admin"]).default("customer"),
  fairAgreementAccepted: z.boolean().optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const workerId = searchParams.get("workerId");
  const jobId = searchParams.get("jobId");

  const state = await getStore();
  const apps = state.applications
    .filter((a) => {
      if (workerId && a.workerId !== workerId) return false;
      if (jobId && a.jobId !== jobId) return false;
      return true;
    })
    .map((app) => {
      const job = state.jobs.find((j) => j.id === app.jobId) || null;
      const worker = state.workers.find((w) => w.id === app.workerId) || null;
      const review = state.reviews.find((r) => r.applicationId === app.id) || null;
      return {
        ...app,
        job,
        worker: worker
          ? {
              ...worker,
              // Privacy: mask/hide phone unless hiring consent granted
              phoneMasked: app.phoneConsentGranted ? worker.phoneMasked : "Locked until hire",
            }
          : null,
        review,
      };
    });

  return NextResponse.json({ applications: apps });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = ApplySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid application data" }, { status: 400 });
    }
    const app = await applyOrHireWorker(parsed.data);
    return NextResponse.json({ ok: true, application: app }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to submit application" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const json = await req.json();
    const parsed = TransitionSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid pipeline transition" }, { status: 400 });
    }
    const res = await transitionApplicationStatus(parsed.data);
    if (!res.application) {
      return NextResponse.json({ error: res.error || "Update failed" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, application: res.application });
  } catch {
    return NextResponse.json({ error: "Failed to transition status" }, { status: 500 });
  }
}

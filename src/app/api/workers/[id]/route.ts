import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrivacyAwareCoords } from "@/lib/geo";
import { getStore, getWorkerByIdOrCode, updateWorkerSettings } from "@/lib/store";

const PatchWorkerSchema = z.object({
  fullName: z.string().min(2).max(80).optional(),
  trade: z
    .enum([
      "Electrician",
      "Plumber",
      "Mason",
      "Carpenter",
      "Painter",
      "Welder",
      "Tile Setter",
      "AC Technician",
      "General Construction",
    ])
    .optional(),
  skills: z.array(z.string()).min(1).max(12).optional(),
  experienceYears: z.number().min(0.5).max(50).optional(),
  dailyRateInr: z.number().min(300).max(5000).optional(),
  city: z.string().min(2).max(40).optional(),
  locality: z.string().min(2).max(50).optional(),
  bio: z.string().min(5).max(400).optional(),
  availability: z.enum(["available", "busy", "offline"]).optional(),
  preferredWorkType: z.enum(["daily", "contract", "hourly"]).optional(),
  simulatedEkycVerified: z.boolean().optional(),
  verificationStatus: z.enum(["unverified", "pending", "verified_demo", "flagged"]).optional(),
  privacySettings: z
    .object({
      showPhoneAfterHire: z.boolean().optional(),
      showExactLocation: z.boolean().optional(),
      showEarnings: z.boolean().optional(),
      publicPassport: z.boolean().optional(),
    })
    .optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const worker = await getWorkerByIdOrCode(id);
  if (!worker) {
    return NextResponse.json({ error: "Worker not found" }, { status: 404 });
  }

  const state = await getStore();
  const portfolio = state.portfolioItems.filter((p) => p.workerId === worker.id);
  const reviews = state.reviews.filter((r) => r.workerId === worker.id);
  const passport = state.passports.find((p) => p.workerId === worker.id) || null;
  const safeCoords = getPrivacyAwareCoords(
    worker.id,
    worker.latitude,
    worker.longitude,
    worker.shareLiveLocation
  );

  return NextResponse.json({
    worker: {
      ...worker,
      latitude: safeCoords.lat,
      longitude: safeCoords.lng,
    },
    portfolio,
    reviews,
    passport,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const parsed = PatchWorkerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update fields" }, { status: 400 });
  }

  const updated = await updateWorkerSettings({
    workerId: id,
    ...parsed.data,
  });

  if (!updated) {
    return NextResponse.json({ error: "Worker not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, worker: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const state = await getStore();
  const idx = state.workers.findIndex((w) => w.id === id);
  if (idx < 0) {
    return NextResponse.json({ error: "Worker not found" }, { status: 404 });
  }
  if (state.workers[idx].isSeeded) {
    return NextResponse.json(
      { error: "Demo seeded profiles cannot be permanently deleted; create a live worker account to test deletion." },
      { status: 400 }
    );
  }
  state.workers.splice(idx, 1);
  state.portfolioItems = state.portfolioItems.filter((p) => p.workerId !== id);
  state.passports = state.passports.filter((p) => p.workerId !== id);
  return NextResponse.json({ ok: true, deletedWorkerId: id });
}

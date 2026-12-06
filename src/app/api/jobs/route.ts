import { NextResponse } from "next/server";
import { z } from "zod";
import { createJobPosting, getStore } from "@/lib/store";
import type { TradeType } from "@/types/domain";

const CreateJobSchema = z.object({
  customerId: z.string().optional(),
  customerName: z.string().min(2).max(80).optional(),
  title: z.string().min(4).max(120),
  description: z.string().min(8).max(600),
  trade: z.enum([
    "Electrician",
    "Plumber",
    "Mason",
    "Carpenter",
    "Painter",
    "Welder",
    "Tile Setter",
    "AC Technician",
    "General Construction",
  ]),
  requiredSkills: z.array(z.string()).min(1).max(8),
  city: z.string().min(2).max(40),
  locality: z.string().min(2).max(50),
  estimatedDuration: z.string().min(2).max(50),
  indicativeBudgetMin: z.number().min(300).max(50000),
  indicativeBudgetMax: z.number().min(300).max(50000),
  paymentTerms: z.string().optional(),
  safetyNotes: z.string().optional(),
  aiGenerated: z.boolean().optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const trade = searchParams.get("trade");
  const status = searchParams.get("status");
  const state = await getStore();

  const jobs = state.jobs.filter((j) => {
    if (trade && trade !== "All" && j.trade !== trade) return false;
    if (status && status !== "All" && j.status !== status) return false;
    return true;
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = CreateJobSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid job posting fields", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const job = await createJobPosting({
      customerId: parsed.data.customerId || "cust_01",
      customerName: parsed.data.customerName || "Ananya Deshmukh",
      title: parsed.data.title,
      description: parsed.data.description,
      trade: parsed.data.trade as TradeType,
      requiredSkills: parsed.data.requiredSkills,
      city: parsed.data.city,
      locality: parsed.data.locality,
      estimatedDuration: parsed.data.estimatedDuration,
      indicativeBudgetMin: parsed.data.indicativeBudgetMin,
      indicativeBudgetMax: parsed.data.indicativeBudgetMax,
      paymentTerms: parsed.data.paymentTerms,
      safetyNotes: parsed.data.safetyNotes,
      aiGenerated: parsed.data.aiGenerated,
    });

    return NextResponse.json({ ok: true, job }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create job" }, { status: 500 });
  }
}

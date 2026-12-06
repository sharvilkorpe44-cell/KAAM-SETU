import { NextResponse } from "next/server";
import { z } from "zod";
import { generateFairEmploymentBrief } from "@/lib/ai/fair-employment";
import { getStore } from "@/lib/store";

const FairSchema = z.object({
  jobId: z.string().min(2),
  language: z.enum(["en", "hi", "mr"]).optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = FairSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const state = await getStore();
    const job = state.jobs.find((j) => j.id === parsed.data.jobId);
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    const brief = generateFairEmploymentBrief(job, parsed.data.language || "en");
    return NextResponse.json({ ok: true, brief });
  } catch {
    return NextResponse.json({ error: "Failed to build fair employment brief" }, { status: 500 });
  }
}

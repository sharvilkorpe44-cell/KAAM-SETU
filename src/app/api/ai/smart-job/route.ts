import { NextResponse } from "next/server";
import { z } from "zod";
import { runSmartJobAssistant } from "@/lib/ai/smart-job-assistant";
import { checkRateLimit } from "@/lib/security";

const SmartJobSchema = z.object({
  prompt: z.string().min(5).max(800),
});

export async function POST(req: Request) {
  const rl = checkRateLimit("smart_job");
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const json = await req.json();
    const parsed = SmartJobSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Describe the work you need (minimum 5 characters)." },
        { status: 400 }
      );
    }

    const draft = await runSmartJobAssistant(parsed.data.prompt);
    return NextResponse.json({ ok: true, draft });
  } catch {
    return NextResponse.json({ error: "Smart Job Assistant failed" }, { status: 500 });
  }
}

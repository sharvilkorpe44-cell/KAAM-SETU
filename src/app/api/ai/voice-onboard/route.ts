import { NextResponse } from "next/server";
import { z } from "zod";
import { runVoiceOnboardingAgent } from "@/lib/ai/voice-onboarding";
import { checkRateLimit } from "@/lib/security";

const VoiceSchema = z.object({
  transcript: z.string().min(4).max(1000),
  language: z.enum(["en", "hi", "mr"]).optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit("voice_onboard");
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const json = await req.json();
    const parsed = VoiceSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please speak or enter at least a short introduction." },
        { status: 400 }
      );
    }

    const result = await runVoiceOnboardingAgent(
      parsed.data.transcript,
      parsed.data.language || "mr"
    );

    return NextResponse.json({ ok: true, profileDraft: result });
  } catch {
    return NextResponse.json({ error: "Voice agent processing failed" }, { status: 500 });
  }
}

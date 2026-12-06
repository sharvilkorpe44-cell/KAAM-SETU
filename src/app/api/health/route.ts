import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/ai/gemini-client";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { computePlatformMetrics } from "@/lib/store";

export async function GET() {
  const metrics = await computePlatformMetrics();
  return NextResponse.json({
    ok: true,
    service: "kaam-setu-v2",
    capabilities: {
      supabaseLive: isSupabaseServerConfigured(),
      geminiLive: isGeminiConfigured(),
      ed25519Passport: true,
      offlinePwa: true,
    },
    metrics,
    timestamp: new Date().toISOString(),
  });
}

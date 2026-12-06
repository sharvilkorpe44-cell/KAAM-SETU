import { NextResponse } from "next/server";
import { z } from "zod";
import { runVisualSkillRecognition } from "@/lib/ai/visual-skill";
import { validateUploadedImageDataUrl, validateUploadedVideoDataUrl } from "@/lib/security";
import { addPortfolioEvidence, getStore } from "@/lib/store";
import { uploadPortfolioMediaToSupabase } from "@/lib/supabase/sync";
import type { TradeType } from "@/types/domain";

const PortfolioBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("analyze"),
    imageDataUrl: z.string().min(20),
    fileName: z.string().optional(),
    hintTrade: z.string().optional(),
  }),
  z.object({
    action: z.literal("save"),
    workerId: z.string().min(2),
    title: z.string().min(3).max(120),
    description: z.string().min(5).max(500),
    trade: z.string().min(2),
    detectedSkills: z.array(z.string()).min(1).max(8),
    imageUrl: z.string().min(20),
    beforeImageUrl: z.string().optional(),
    videoUrl: z.string().optional(),
    aiConfidence: z.number().min(0).max(1),
    humanConfirmed: z.boolean(),
  }),
]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const workerId = searchParams.get("workerId");
  const state = await getStore();
  const items = workerId
    ? state.portfolioItems.filter((p) => p.workerId === workerId)
    : state.portfolioItems;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = PortfolioBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid portfolio payload" }, { status: 400 });
    }

    const body = parsed.data;
    const state = await getStore();

    if (body.action === "analyze") {
      const validation = validateUploadedImageDataUrl(body.imageDataUrl);
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
      const analysis = await runVisualSkillRecognition({
        imageDataUrl: body.imageDataUrl,
        fileName: body.fileName,
        hintTrade: body.hintTrade as TradeType | undefined,
        existingHashes: state.portfolioItems.map((p) => p.imageHash),
      });
      return NextResponse.json({ ok: true, analysis });
    }

    const validation = validateUploadedImageDataUrl(body.imageUrl);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    if (body.beforeImageUrl) {
      const beforeVal = validateUploadedImageDataUrl(body.beforeImageUrl);
      if (!beforeVal.valid) {
        return NextResponse.json({ error: `Before photo: ${beforeVal.error}` }, { status: 400 });
      }
    }
    if (body.videoUrl) {
      const videoVal = validateUploadedVideoDataUrl(body.videoUrl);
      if (!videoVal.valid) {
        return NextResponse.json({ error: videoVal.error }, { status: 400 });
      }
    }

    const uploadedImgUrl =
      (await uploadPortfolioMediaToSupabase(body.imageUrl, `pf-${body.workerId}`)) ||
      body.imageUrl;
    const uploadedBeforeUrl = body.beforeImageUrl
      ? (await uploadPortfolioMediaToSupabase(body.beforeImageUrl, `pf-before-${body.workerId}`)) ||
        body.beforeImageUrl
      : undefined;
    const uploadedVideoUrl = body.videoUrl
      ? (await uploadPortfolioMediaToSupabase(body.videoUrl, `pf-vid-${body.workerId}`)) ||
        body.videoUrl
      : undefined;

    const saved = await addPortfolioEvidence({
      workerId: body.workerId,
      title: body.title,
      description: body.description,
      trade: body.trade as TradeType,
      detectedSkills: body.detectedSkills,
      imageUrl: uploadedImgUrl,
      beforeImageUrl: uploadedBeforeUrl,
      videoUrl: uploadedVideoUrl,
      aiConfidence: body.aiConfidence,
      humanConfirmed: body.humanConfirmed,
    });

    return NextResponse.json({ ok: true, ...saved }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Portfolio operation failed" }, { status: 500 });
  }
}

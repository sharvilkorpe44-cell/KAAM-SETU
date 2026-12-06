import { NextResponse } from "next/server";
import { z } from "zod";
import { getStore, submitVerifiedReview } from "@/lib/store";

const ReviewSchema = z.object({
  applicationId: z.string().min(2),
  customerId: z.string().default("cust_01"),
  customerName: z.string().min(2).max(80).default("Ananya Deshmukh"),
  rating: z.number().min(1).max(5),
  qualityScore: z.number().min(1).max(5).default(5),
  punctualityScore: z.number().min(1).max(5).default(5),
  behaviorScore: z.number().min(1).max(5).default(5),
  comment: z.string().min(4).max(500),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const workerId = searchParams.get("workerId");
  const state = await getStore();
  const reviews = workerId
    ? state.reviews.filter((r) => r.workerId === workerId)
    : state.reviews;
  return NextResponse.json({ reviews });
}

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = ReviewSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid review fields" }, { status: 400 });
    }
    const res = await submitVerifiedReview(parsed.data);
    if (!res.review) {
      return NextResponse.json({ error: res.error || "Review rejected" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, review: res.review, worker: res.worker }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}

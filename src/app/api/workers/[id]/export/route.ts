import { NextResponse } from "next/server";
import { getStore, getWorkerByIdOrCode } from "@/lib/store";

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
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    platform: "KAAM-SETU V2.0",
    worker,
    portfolio: state.portfolioItems.filter((p) => p.workerId === worker.id),
    applications: state.applications.filter((a) => a.workerId === worker.id),
    reviews: state.reviews.filter((r) => r.workerId === worker.id),
    passport: state.passports.find((p) => p.workerId === worker.id) || null,
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${worker.passportCode}-data-export.json"`,
    },
  });
}

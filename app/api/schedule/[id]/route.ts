import { NextResponse } from "next/server";
import { campaignManager } from "@/lib/app-services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as { message?: unknown; scheduledAt?: unknown };
    const updated = campaignManager.editSchedule(id, {
      ...(typeof body.message === "string" ? { message: body.message } : {}),
      ...(typeof body.scheduledAt === "string" ? { scheduledAt: body.scheduledAt } : {}),
    });
    return NextResponse.json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update schedule.";
    const status = message === "Schedule not found." ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    campaignManager.cancelSchedule(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to cancel schedule.";
    const status = message === "Schedule not found." ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

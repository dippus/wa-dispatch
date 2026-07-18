import { NextResponse } from "next/server";
import { campaignManager } from "@/lib/app-services";
import { parseDispatchPayload } from "@/lib/request-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(campaignManager.listSchedules());
}

export async function POST(request: Request) {
  try {
    const parsed = parseDispatchPayload(await request.json(), { requireSchedule: true });
    const record = campaignManager.scheduleCampaign(
      parsed.recipients,
      parsed.message,
      parsed.delayMs,
      parsed.scheduledAt!,
      parsed.sharedFiles,
    );
    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to schedule campaign." },
      { status: 400 },
    );
  }
}

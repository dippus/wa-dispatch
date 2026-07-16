import { NextResponse } from "next/server";
import { campaignManager, waEngine } from "@/lib/app-services";
import { parseDispatchPayload } from "@/lib/request-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(campaignManager.listCampaigns());
}

export async function POST(request: Request) {
  try {
    if (waEngine.getSnapshot().status !== "CONNECTED") {
      throw new Error("WhatsApp is not connected.");
    }
    const parsed = parseDispatchPayload(await request.json());
    const created = campaignManager.startCampaign(
      parsed.recipients,
      parsed.message,
      parsed.delayMs,
      parsed.sharedFiles,
    );
    return NextResponse.json(created, { status: 202 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to start campaign." },
      { status: 400 },
    );
  }
}

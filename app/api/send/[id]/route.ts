import { NextResponse } from "next/server";
import { campaignManager } from "@/lib/app-services";
import type { CampaignEditPayload } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const campaign = campaignManager.getCampaign(id);
  if (!campaign) return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  return NextResponse.json(campaign);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as CampaignEditPayload;
    const updated = campaignManager.editCampaign(id, body);
    return NextResponse.json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update campaign.";
    const status = message === "Campaign not found." ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

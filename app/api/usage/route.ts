import { NextResponse } from "next/server";
import { dispatchPacer } from "@/lib/pacer-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(dispatchPacer.getUsage());
}

import { NextResponse } from "next/server";
import { waEngine } from "@/lib/app-services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  waEngine.resumeIfSessionExists();
  return NextResponse.json(waEngine.getSnapshot());
}

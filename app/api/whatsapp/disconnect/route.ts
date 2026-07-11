import { NextResponse } from "next/server";
import { waEngine } from "@/lib/app-services";

export const runtime = "nodejs";

export async function POST() {
  const unlinked = await waEngine.disconnect();
  return NextResponse.json({ ...waEngine.getSnapshot(), unlinked });
}

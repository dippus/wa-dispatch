import { NextResponse } from "next/server";
import { saveUploadedFile } from "@/lib/attachments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { filename?: unknown; data?: unknown };
    if (typeof body.filename !== "string" || typeof body.data !== "string") {
      return NextResponse.json({ error: "Missing filename or file data." }, { status: 400 });
    }
    const stored = saveUploadedFile(body.filename, body.data);
    return NextResponse.json({ id: stored.id, filename: stored.filename, size: stored.size });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save file." },
      { status: 400 },
    );
  }
}

import { NextResponse } from "next/server";
import { deleteUploadedFiles } from "@/lib/attachments";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  deleteUploadedFiles([id]);
  return NextResponse.json({ ok: true });
}

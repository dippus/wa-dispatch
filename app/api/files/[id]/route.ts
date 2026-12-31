import { NextResponse } from "next/server";
import { deleteUploadedFiles, isValidAttachmentId } from "@/lib/attachments";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isValidAttachmentId(id)) {
    return NextResponse.json({ error: "Invalid attachment ID." }, { status: 400 });
  }
  deleteUploadedFiles([id]);
  return NextResponse.json({ ok: true });
}

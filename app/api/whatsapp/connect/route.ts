import { NextResponse } from "next/server";
import { waEngine } from "@/lib/app-services";
import { normalizePairingPhone } from "@/lib/contacts";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      method?: unknown;
      phoneNumber?: unknown;
    };
    const method = body.method === "code" ? "code" : "qr";
    const phoneNumber =
      method === "code"
        ? normalizePairingPhone(typeof body.phoneNumber === "string" ? body.phoneNumber : "")
        : undefined;

    await waEngine.connect({ phoneNumber });
    return NextResponse.json(waEngine.getSnapshot(), { status: 202 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to start WhatsApp connection." },
      { status: 400 },
    );
  }
}

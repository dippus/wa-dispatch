import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import type { Boom } from "@hapi/boom";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState as loadMultiFileAuthState,
  type AnyMessageContent,
  type WASocket,
} from "baileys";
import pino from "pino";
import QRCode from "qrcode";
import { readAttachmentBuffer } from "@/lib/attachments";
import { getDataDir } from "@/lib/config";
import { phoneLookupCandidates } from "@/lib/contacts";
import type { MessagingEngine } from "@/lib/engine-interface";
import type { ConnectionSnapshot, StoredAttachment, WaConnectionStatus } from "@/lib/types";

const SESSION_DIR = () => path.join(getDataDir(), "wa-session");

// Ordered longest-first for unambiguous prefix extraction from linked JIDs.
const KNOWN_COUNTRY_CODES = [
  "971", "966", "974", "965", "973", "968", "977", "880", "852", "886",
  "91", "92", "44", "61", "65", "81", "86", "49", "33", "39", "34", "55", "1",
];

export function extractCountryCodeFromJid(jid: string | undefined): string {
  const digits = (jid ?? "").split(/[:@]/)[0].replace(/\D/g, "");
  if (!digits) return "";
  const matched = KNOWN_COUNTRY_CODES.find((code) => digits.startsWith(code));
  if (matched) return matched;
  return digits.length > 10 ? digits.slice(0, digits.length - 10) : "";
}

export class WhatsAppSocketEngine implements MessagingEngine {
  private sock: WASocket | null = null;
  private status: WaConnectionStatus = "DISCONNECTED";
  private error?: string;
  private qrDataUrl: string | null = null;
  private pairingCode?: string;
  private pairingPhone: string | null = null;
  private pairingRequested = false;
  private manualDisconnect = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connectInFlight: Promise<void> | null = null;
  private resumeAttempted = false;

  resumeIfSessionExists(): void {
    if (this.resumeAttempted || this.status !== "DISCONNECTED") return;
    this.resumeAttempted = true;
    const credsFile = path.join(SESSION_DIR(), "creds.json");
    if (existsSync(credsFile)) {
      void this.connect();
    }
  }

  getSnapshot(): ConnectionSnapshot {
    const rawUser = this.sock?.user?.id;
    const phoneNumber = rawUser ? rawUser.split(/[:@]/)[0] : undefined;
    return {
      status: this.status,
      hasQr: Boolean(this.qrDataUrl),
      ...(this.pairingCode ? { pairingCode: this.pairingCode } : {}),
      ...(phoneNumber ? { phoneNumber } : {}),
      ...(this.error ? { error: this.error } : {}),
    };
  }

  getQrDataUrl(): string | null {
    return this.qrDataUrl;
  }

  async connect(options: { phoneNumber?: string } = {}): Promise<void> {
    if (this.status === "CONNECTED" || this.connectInFlight) return;
    this.manualDisconnect = false;
    this.pairingPhone = options.phoneNumber ?? null;
    this.pairingRequested = false;
    this.error = undefined;
    this.qrDataUrl = null;
    this.pairingCode = undefined;
    this.status = "STARTING";

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.connectInFlight = this.openSocket().finally(() => {
      this.connectInFlight = null;
    });
    await this.connectInFlight;
  }

  private async openSocket(): Promise<void> {
    const dir = SESSION_DIR();
    mkdirSync(dir, { recursive: true });
    const { state, saveCreds } = await loadMultiFileAuthState(dir);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      browser: Browsers.windows("Chrome"),
    });
    this.sock = sock;

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      if (this.sock !== sock) return;
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        if (this.pairingPhone && !state.creds.registered && !this.pairingRequested) {
          this.pairingRequested = true;
          try {
            const code = await sock.requestPairingCode(this.pairingPhone);
            if (this.sock === sock) {
              this.pairingCode = code;
              this.qrDataUrl = null;
              this.status = "CODE_REQUIRED";
            }
          } catch (err) {
            this.status = "ERROR";
            this.error = err instanceof Error ? err.message : "Failed to request pairing code.";
          }
        } else if (!this.pairingPhone) {
          try {
            const dataUrl = await QRCode.toDataURL(qr, { width: 256, margin: 1 });
            if (this.sock === sock) {
              this.qrDataUrl = dataUrl;
              this.pairingCode = undefined;
              this.status = "QR_REQUIRED";
            }
          } catch {
            this.status = "ERROR";
            this.error = "Unable to render QR code.";
          }
        }
      }

      if (connection === "open") {
        this.status = "CONNECTED";
        this.qrDataUrl = null;
        this.pairingCode = undefined;
        this.error = undefined;
        return;
      }

      if (connection === "close") {
        const boom = lastDisconnect?.error as Boom | undefined;
        const statusCode = boom?.output?.statusCode;
        const loggedOut =
          statusCode === DisconnectReason.loggedOut ||
          statusCode === DisconnectReason.forbidden;

        if (this.manualDisconnect) {
          this.status = "DISCONNECTED";
          return;
        }

        if (loggedOut) {
          this.clearSessionFiles();
          this.sock = null;
          this.qrDataUrl = null;
          this.pairingCode = undefined;
          this.status = "DISCONNECTED";
          this.error = "WhatsApp session logged out. Scan QR or pair again.";
          return;
        }

        this.status = "STARTING";
        this.reconnectTimer = setTimeout(() => {
          void this.openSocket().catch((err) => {
            this.status = "ERROR";
            this.error = err instanceof Error ? err.message : "Reconnection failed.";
          });
        }, 1500);
      }
    });
  }

  async disconnect(): Promise<boolean> {
    this.manualDisconnect = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const sock = this.sock;
    this.sock = null;
    this.qrDataUrl = null;
    this.pairingCode = undefined;
    this.error = undefined;
    this.status = "DISCONNECTED";

    let loggedOutCleanly = false;
    if (sock) {
      try {
        await sock.logout();
        loggedOutCleanly = true;
      } catch {
        try {
          await sock.end(undefined);
        } catch {
          // Socket already closed.
        }
      }
    }
    this.clearSessionFiles();
    return loggedOutCleanly;
  }

  async sendMessage(phone: string, text: string, attachments: StoredAttachment[] = []): Promise<void> {
    const sock = this.sock;
    if (!sock || this.status !== "CONNECTED") {
      throw new Error("WhatsApp is not connected.");
    }

    const jid = await this.resolveRecipientJid(sock, phone);
    if (!jid) {
      throw new Error(`Number ${phone} is not registered on WhatsApp.`);
    }

    if (attachments.length === 0) {
      await sock.sendMessage(jid, { text });
      return;
    }

    for (let i = 0; i < attachments.length; i += 1) {
      const file = attachments[i];
      const buffer = readAttachmentBuffer(file);
      const caption = i === 0 && text ? text : undefined;
      const content = buildMediaPayload(file, buffer, caption);
      await sock.sendMessage(jid, content);
    }
  }

  private async resolveRecipientJid(sock: WASocket, phone: string): Promise<string | null> {
    const countryCode = extractCountryCodeFromJid(sock.user?.id);
    for (const candidate of phoneLookupCandidates(phone, countryCode)) {
      const results = await sock.onWhatsApp(candidate);
      const hit = results?.find((entry) => entry.exists);
      if (hit) return hit.jid;
    }
    return null;
  }

  private clearSessionFiles(): void {
    rmSync(SESSION_DIR(), { recursive: true, force: true });
  }
}

function buildMediaPayload(
  file: StoredAttachment,
  buffer: Buffer,
  caption?: string,
): AnyMessageContent {
  if (file.kind === "image") {
    return {
      image: buffer,
      mimetype: file.mimetype,
      ...(caption ? { caption } : {}),
    };
  }
  if (file.kind === "video") {
    return {
      video: buffer,
      mimetype: file.mimetype,
      ...(caption ? { caption } : {}),
    };
  }
  return {
    document: buffer,
    mimetype: file.mimetype,
    fileName: file.filename,
    ...(caption ? { caption } : {}),
  };
}

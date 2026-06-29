import type { ConnectionSnapshot, StoredAttachment } from "@/lib/types";

export interface MessagingEngine {
  getSnapshot(): ConnectionSnapshot;
  getQrDataUrl(): string | null;
  connect(options?: { phoneNumber?: string }): Promise<void>;
  disconnect(): Promise<boolean>;
  sendMessage(phone: string, text: string, attachments?: StoredAttachment[]): Promise<void>;
}

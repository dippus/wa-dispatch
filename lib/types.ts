export type WaConnectionStatus =
  | "DISCONNECTED"
  | "STARTING"
  | "QR_REQUIRED"
  | "CODE_REQUIRED"
  | "CONNECTED"
  | "ERROR";

export type ConnectionSnapshot = {
  status: WaConnectionStatus;
  hasQr: boolean;
  pairingCode?: string;
  phoneNumber?: string;
  error?: string;
};

export type Recipient = {
  phone: string;
  name?: string;
  file?: string;
  fileId?: string;
};

export type AttachmentKind = "image" | "video" | "document";

export type StoredAttachment = {
  id: string;
  filename: string;
  mimetype: string;
  kind: AttachmentKind;
  path: string;
  size: number;
};

export type DeliveryState = "PENDING" | "SENDING" | "SENT" | "FAILED" | "SKIPPED";

export type RecipientResult = {
  phone: string;
  name?: string;
  fileId?: string;
  fileName?: string;
  status: DeliveryState;
  error?: string;
};

export type CampaignStatus = "QUEUED" | "PROCESSING" | "COMPLETED";

export type CampaignRecord = {
  id: string;
  message: string;
  delayMs: number;
  files?: string[];
  personalFiles?: boolean;
  status: CampaignStatus;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  nextSendAt?: string;
  results: RecipientResult[];
};

export type ScheduleStatus = "SCHEDULED" | "QUEUED" | "PROCESSING" | "COMPLETED";

export type ScheduledRecord = {
  id: string;
  message: string;
  delayMs: number;
  scheduledAt: string;
  status: ScheduleStatus;
  recipients: Recipient[];
  files?: string[];
  personalFiles?: boolean;
  campaignId?: string;
  results?: RecipientResult[];
};

export type DispatchUsage = {
  sentToday: number;
  dailyLimit: number;
  batchSize: number;
  batchPauseSeconds: number;
};

export type CampaignEditPayload =
  | { action: "cancel" }
  | { action: "message"; message: string }
  | { action: "remove"; index: number }
  | { action: "recipient"; index: number; phone: string; name?: string };

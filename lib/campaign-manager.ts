import { deleteUploadedFiles, getUploadedFile } from "@/lib/attachments";
import { getDefaultDelayMs } from "@/lib/config";
import { normalizePhone, renderMessageTemplate } from "@/lib/contacts";
import type { MessagingEngine } from "@/lib/engine-interface";
import { DailyLimitError, DispatchCancelledError, type DispatchPacer } from "@/lib/pacer";
import type {
  CampaignEditPayload,
  CampaignRecord,
  Recipient,
  ScheduledRecord,
  StoredAttachment,
} from "@/lib/types";

const MAX_FINISHED_CAMPAIGNS = 20;

export class CampaignManager {
  private readonly campaigns = new Map<string, CampaignRecord>();
  private readonly sharedAttachmentIds = new Map<string, string[]>();
  private readonly abortControllers = new Map<string, AbortController>();
  private readonly schedules = new Map<string, ScheduledRecord>();
  private readonly scheduleSharedIds = new Map<string, string[]>();
  private queueTail: Promise<void> = Promise.resolve();
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly getEngine: () => MessagingEngine,
    private readonly getPacer: () => DispatchPacer,
  ) {}

  startCampaign(
    recipients: Array<Recipient & { fileName?: string }>,
    message: string,
    delayMs: number,
    sharedFiles: StoredAttachment[] = [],
  ): CampaignRecord {
    const busy = [...this.campaigns.values()].some((c) => c.status !== "COMPLETED");
    const hasPersonal = recipients.some((r) => Boolean(r.fileId));
    const campaign: CampaignRecord = {
      id: crypto.randomUUID(),
      message,
      delayMs,
      ...(sharedFiles.length > 0 ? { files: sharedFiles.map((f) => f.filename) } : {}),
      ...(hasPersonal ? { personalFiles: true } : {}),
      status: busy ? "QUEUED" : "PROCESSING",
      createdAt: new Date().toISOString(),
      results: recipients.map((r) => ({
        phone: r.phone,
        ...(r.name ? { name: r.name } : {}),
        ...(r.fileId ? { fileId: r.fileId, fileName: r.fileName } : {}),
        status: "PENDING",
      })),
    };

    const controller = new AbortController();
    this.campaigns.set(campaign.id, campaign);
    this.sharedAttachmentIds.set(campaign.id, sharedFiles.map((f) => f.id));
    this.abortControllers.set(campaign.id, controller);

    this.queueTail = this.queueTail.then(() => this.runCampaign(campaign, controller.signal)).catch(() => undefined);
    this.pruneOldCampaigns();
    return structuredClone(campaign);
  }

  listCampaigns(): CampaignRecord[] {
    return [...this.campaigns.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => structuredClone(c));
  }

  getCampaign(id: string): CampaignRecord | null {
    const c = this.campaigns.get(id);
    return c ? structuredClone(c) : null;
  }

  editCampaign(id: string, payload: CampaignEditPayload): CampaignRecord {
    const campaign = this.campaigns.get(id);
    if (!campaign) throw new Error("Campaign not found.");
    if (campaign.status === "COMPLETED") throw new Error("Completed campaigns cannot be modified.");

    if (payload.action === "cancel") {
      for (const item of campaign.results) {
        if (item.status === "PENDING") item.status = "SKIPPED";
      }
      this.abortControllers.get(id)?.abort();
      return structuredClone(campaign);
    }

    if (payload.action === "message") {
      const nextMsg = payload.message.trim();
      const hasFiles = (this.sharedAttachmentIds.get(id)?.length ?? 0) > 0 || Boolean(campaign.personalFiles);
      if (!nextMsg && !hasFiles) throw new Error("Message cannot be empty when no files are attached.");
      campaign.message = nextMsg;
      return structuredClone(campaign);
    }

    const row = campaign.results[payload.index];
    if (!row) throw new Error("Recipient entry not found.");
    if (row.status !== "PENDING") throw new Error("Only waiting recipients can be modified.");

    if (payload.action === "remove") {
      row.status = "SKIPPED";
      return structuredClone(campaign);
    }

    row.phone = normalizePhone(payload.phone);
    if (payload.name !== undefined) {
      const trimmed = payload.name.trim();
      if (trimmed) row.name = trimmed;
      else delete row.name;
    }
    return structuredClone(campaign);
  }

  scheduleCampaign(
    recipients: Array<Recipient & { fileName?: string }>,
    message: string,
    delayMs: number,
    scheduledAtIso: string,
    sharedFiles: StoredAttachment[] = [],
  ): ScheduledRecord {
    const when = new Date(scheduledAtIso);
    if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
      throw new Error("Scheduled time must be in the future.");
    }

    this.ensureSchedulerRunning();
    const hasPersonal = recipients.some((r) => Boolean(r.fileId));
    const record: ScheduledRecord = {
      id: crypto.randomUUID(),
      message,
      delayMs,
      scheduledAt: when.toISOString(),
      status: "SCHEDULED",
      recipients: recipients.map((r) => ({ ...r })),
      ...(sharedFiles.length > 0 ? { files: sharedFiles.map((f) => f.filename) } : {}),
      ...(hasPersonal ? { personalFiles: true } : {}),
    };
    this.schedules.set(record.id, record);
    this.scheduleSharedIds.set(record.id, sharedFiles.map((f) => f.id));
    return structuredClone(record);
  }

  listSchedules(): ScheduledRecord[] {
    this.syncScheduledStatuses();
    return [...this.schedules.values()]
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
      .map((entry) => structuredClone(entry));
  }

  editSchedule(id: string, update: { message?: string; scheduledAt?: string }): ScheduledRecord {
    const entry = this.schedules.get(id);
    if (!entry) throw new Error("Schedule not found.");
    if (entry.status !== "SCHEDULED") throw new Error("Only upcoming schedules can be edited.");

    if (update.message !== undefined) {
      const msg = update.message.trim();
      const hasFiles = (this.scheduleSharedIds.get(id)?.length ?? 0) > 0 || Boolean(entry.personalFiles);
      if (!msg && !hasFiles) throw new Error("Message cannot be empty when no files are attached.");
      entry.message = msg;
    }

    if (update.scheduledAt !== undefined) {
      const nextDate = new Date(update.scheduledAt);
      if (Number.isNaN(nextDate.getTime()) || nextDate.getTime() <= Date.now()) {
        throw new Error("Scheduled time must be in the future.");
      }
      entry.scheduledAt = nextDate.toISOString();
    }
    return structuredClone(entry);
  }

  cancelSchedule(id: string): void {
    const entry = this.schedules.get(id);
    if (!entry) throw new Error("Schedule not found.");
    if (entry.status !== "SCHEDULED") throw new Error("Only upcoming schedules can be cancelled.");

    const fileIds = [
      ...(this.scheduleSharedIds.get(id) ?? []),
      ...entry.recipients.map((r) => r.fileId).filter((v): v is string => Boolean(v)),
    ];
    deleteUploadedFiles(fileIds);
    this.scheduleSharedIds.delete(id);
    this.schedules.delete(id);
  }

  private ensureSchedulerRunning(): void {
    if (this.schedulerTimer) return;
    this.schedulerTimer = setInterval(() => this.tickSchedules(), 1000);
    this.schedulerTimer.unref?.();
  }

  private tickSchedules(): void {
    const now = Date.now();
    for (const entry of this.schedules.values()) {
      if (entry.status !== "SCHEDULED") continue;
      if (new Date(entry.scheduledAt).getTime() > now) continue;

      const sharedIds = this.scheduleSharedIds.get(entry.id) ?? [];
      try {
        const sharedFiles = sharedIds.map((fid) => getUploadedFile(fid));
        const started = this.startCampaign(entry.recipients, entry.message, entry.delayMs, sharedFiles);
        entry.campaignId = started.id;
        entry.status = started.status;
        entry.results = started.results;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "Scheduled attachments are unavailable.";
        entry.status = "COMPLETED";
        entry.results = entry.recipients.map((r) => ({
          phone: r.phone,
          ...(r.name ? { name: r.name } : {}),
          ...(r.fileId ? { fileId: r.fileId } : {}),
          status: "FAILED",
          error: reason,
        }));
        deleteUploadedFiles([
          ...sharedIds,
          ...entry.recipients.map((r) => r.fileId).filter((v): v is string => Boolean(v)),
        ]);
      } finally {
        this.scheduleSharedIds.delete(entry.id);
      }
    }
  }

  private syncScheduledStatuses(): void {
    for (const entry of this.schedules.values()) {
      if (!entry.campaignId) continue;
      const linked = this.campaigns.get(entry.campaignId);
      if (!linked) continue;
      entry.status = linked.status;
      entry.results = structuredClone(linked.results);
    }
  }

  private pruneOldCampaigns(): void {
    const completed = [...this.campaigns.values()]
      .filter((c) => c.status === "COMPLETED")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    for (const item of completed.slice(MAX_FINISHED_CAMPAIGNS)) {
      this.campaigns.delete(item.id);
    }
  }

  private async runCampaign(campaign: CampaignRecord, signal: AbortSignal): Promise<void> {
    campaign.status = "PROCESSING";
    campaign.startedAt = new Date().toISOString();
    const sharedIds = this.sharedAttachmentIds.get(campaign.id) ?? [];
    const delayMs = campaign.delayMs || getDefaultDelayMs();
    const engine = this.getEngine();
    const pacer = this.getPacer();

    try {
      for (let i = 0; i < campaign.results.length; i += 1) {
        const row = campaign.results[i];
        if (row.status !== "PENDING") continue;

        const fileIds = [...(row.fileId ? [row.fileId] : []), ...sharedIds];
        try {
          await pacer.run(
            delayMs,
            async () => {
              delete campaign.nextSendAt;
              if (row.status !== "PENDING") throw new DispatchCancelledError();
              row.status = "SENDING";
              const text = renderMessageTemplate(campaign.message, row.name);
              const attachments = fileIds.map((fid) => getUploadedFile(fid));
              await engine.sendMessage(row.phone, text, attachments);
            },
            (nextAt) => {
              campaign.nextSendAt = nextAt.toISOString();
            },
            Math.max(fileIds.length, 1),
            signal,
          );
          row.status = "SENT";
        } catch (error) {
          if (error instanceof DispatchCancelledError) {
            if (row.status === "PENDING") row.status = "SKIPPED";
            continue;
          }
          row.status = "FAILED";
          row.error = error instanceof Error ? error.message : String(error);

          if (error instanceof DailyLimitError) {
            for (const rest of campaign.results.slice(i + 1)) {
              if (rest.status !== "PENDING") continue;
              rest.status = "FAILED";
              rest.error = error.message;
            }
            break;
          }
        }
      }
    } finally {
      delete campaign.nextSendAt;
      const allIds = [
        ...sharedIds,
        ...campaign.results.map((r) => r.fileId).filter((v): v is string => Boolean(v)),
      ];
      deleteUploadedFiles(allIds);
      this.sharedAttachmentIds.delete(campaign.id);
      this.abortControllers.delete(campaign.id);
      campaign.status = "COMPLETED";
      campaign.completedAt = new Date().toISOString();
      this.syncScheduledStatuses();
    }
  }
}

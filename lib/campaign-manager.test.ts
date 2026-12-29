import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteUploadedFiles, saveUploadedFile } from "./attachments";
import { CampaignManager } from "./campaign-manager";
import type { MessagingEngine } from "./engine-interface";
import { DispatchPacer } from "./pacer";

describe("CampaignManager", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    vi.useRealTimers();
    delete process.env.WA_DISPATCH_DATA_DIR;
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("dispatches personalized messages sequentially and supports editing pending rows", async () => {
    const sent: string[] = [];
    const mockEngine: MessagingEngine = {
      getSnapshot: () => ({ status: "CONNECTED", hasQr: false }),
      getQrDataUrl: () => null,
      connect: async () => {},
      disconnect: async () => true,
      sendMessage: async (phone, text) => {
        sent.push(`${phone}:${text}`);
      },
    };
    const pacer = new DispatchPacer({
      limits: () => ({ batchSize: 10, batchPauseMs: 60_000, dailyLimit: 50 }),
      sleep: async () => {},
    });

    const manager = new CampaignManager(() => mockEngine, () => pacer);
    const first = manager.startCampaign([{ phone: "919876543210", name: "Aarav" }], "Hi {recipient name}", 10_000);
    const second = manager.startCampaign(
      [{ phone: "919811112222", name: "Old" }, { phone: "919833334444", name: "Skip" }],
      "Hello {recipient name}",
      10_000,
    );

    manager.editCampaign(second.id, { action: "recipient", index: 0, phone: "919899990000", name: "Priya" });
    manager.editCampaign(second.id, { action: "remove", index: 1 });
    manager.editCampaign(second.id, { action: "message", message: "Happy New Year {recipient name}!" });

    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(sent).toEqual([
      "919876543210:Hi Aarav",
      "919899990000:Happy New Year Priya!",
    ]);
    expect(manager.getCampaign(first.id)?.status).toBe("COMPLETED");
    expect(manager.getCampaign(second.id)?.results[1].status).toBe("SKIPPED");
  });

  it("marks scheduled campaign failed when shared attachment disappears without stalling other schedules", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "wa-cm-test-"));
    tempDirs.push(dir);
    process.env.WA_DISPATCH_DATA_DIR = dir;

    vi.useFakeTimers();
    const baseTime = new Date("2026-12-28T10:00:00.000Z");
    vi.setSystemTime(baseTime);

    const sent: string[] = [];
    const mockEngine: MessagingEngine = {
      getSnapshot: () => ({ status: "CONNECTED", hasQr: false }),
      getQrDataUrl: () => null,
      connect: async () => {},
      disconnect: async () => true,
      sendMessage: async (phone, text) => {
        sent.push(`${phone}:${text}`);
      },
    };
    const pacer = new DispatchPacer({
      limits: () => ({ batchSize: 10, batchPauseMs: 60_000, dailyLimit: 50 }),
      sleep: async () => {},
    });

    const saved = saveUploadedFile("note.txt", Buffer.from("hello").toString("base64"));
    const manager = new CampaignManager(() => mockEngine, () => pacer);
    const triggerAt = new Date(baseTime.getTime() + 500).toISOString();

    const brokenSchedule = manager.scheduleCampaign(
      [{ phone: "919876543210", name: "Broken" }],
      "Hello",
      10_000,
      triggerAt,
      [saved],
    );
    const healthySchedule = manager.scheduleCampaign(
      [{ phone: "919811112222", name: "Healthy" }],
      "Still works {recipient name}",
      10_000,
      triggerAt,
    );

    deleteUploadedFiles([saved.id]);
    await vi.advanceTimersByTimeAsync(1_200);

    const list = manager.listSchedules();
    const broken = list.find((s) => s.id === brokenSchedule.id);
    const healthy = list.find((s) => s.id === healthySchedule.id);

    expect(broken?.status).toBe("COMPLETED");
    expect(broken?.results?.[0].status).toBe("FAILED");
    expect(broken?.results?.[0].error).toContain("removed or expired");
    expect(healthy?.status).toBe("COMPLETED");
    expect(sent).toEqual(["919811112222:Still works Healthy"]);
  });
});

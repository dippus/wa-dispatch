import { describe, expect, it } from "vitest";
import { CampaignManager } from "./campaign-manager";
import type { MessagingEngine } from "./engine-interface";
import { DispatchPacer } from "./pacer";

describe("CampaignManager", () => {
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
});

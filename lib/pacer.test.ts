import { describe, expect, it } from "vitest";
import { DailyLimitError, DispatchCancelledError, DispatchPacer } from "./pacer";

describe("DispatchPacer", () => {
  it("enforces randomized delay and batch pause between sends", async () => {
    let clock = 1_000_000;
    const sleeps: number[] = [];
    const pacer = new DispatchPacer({
      limits: () => ({ batchSize: 2, batchPauseMs: 60_000, dailyLimit: 10 }),
      now: () => clock,
      random: () => 0.5,
      sleep: async (ms) => {
        sleeps.push(ms);
        clock += ms;
      },
    });

    await pacer.run(10_000, async () => {});
    await pacer.run(10_000, async () => {});
    await pacer.run(10_000, async () => {});

    expect(sleeps).toEqual([12_500, 12_500 + 90_000]);
  });

  it("throws DailyLimitError when 24h cap is reached", async () => {
    const now = 5_000_000;
    const pacer = new DispatchPacer({
      limits: () => ({ batchSize: 5, batchPauseMs: 60_000, dailyLimit: 2 }),
      history: [now - 1000, now - 500],
      now: () => now,
      sleep: async () => {},
    });

    await expect(pacer.run(10_000, async () => {})).rejects.toBeInstanceOf(DailyLimitError);
  });

  it("aborts cleanly when signal is triggered", async () => {
    const controller = new AbortController();
    controller.abort();
    const pacer = new DispatchPacer({
      limits: () => ({ batchSize: 5, batchPauseMs: 60_000, dailyLimit: 10 }),
    });

    await expect(
      pacer.run(10_000, async () => {}, undefined, 1, controller.signal),
    ).rejects.toBeInstanceOf(DispatchCancelledError);
  });
});

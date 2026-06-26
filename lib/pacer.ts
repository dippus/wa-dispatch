export class DailyLimitError extends Error {
  constructor(limit: number, nextAvailableAt: Date) {
    super(`Daily safety limit (${limit}) reached. Next slot opens at ${nextAvailableAt.toLocaleTimeString()}.`);
    this.name = "DailyLimitError";
  }
}

export class DispatchCancelledError extends Error {
  constructor() {
    super("Dispatch cancelled.");
    this.name = "DispatchCancelledError";
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export type PacerLimits = {
  batchSize: number;
  batchPauseMs: number;
  dailyLimit: number;
};

type PacerOptions = {
  limits: () => PacerLimits;
  history?: number[];
  onHistoryChange?: (timestamps: number[]) => void;
  now?: () => number;
  random?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
};

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DispatchCancelledError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DispatchCancelledError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export class DispatchPacer {
  private history: number[];
  private batchCounter = 0;
  private hasSentAny = false;
  private readonly limits: () => PacerLimits;
  private readonly onHistoryChange?: (timestamps: number[]) => void;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly sleepFn: (ms: number, signal?: AbortSignal) => Promise<void>;

  constructor(options: PacerOptions) {
    this.limits = options.limits;
    this.history = [...(options.history ?? [])];
    this.onHistoryChange = options.onHistoryChange;
    this.now = options.now ?? (() => Date.now());
    this.random = options.random ?? (() => Math.random());
    this.sleepFn = options.sleep ?? defaultSleep;
  }

  private pruneHistory(currentTime: number): void {
    const cutoff = currentTime - DAY_MS;
    const trimmed = this.history.filter((ts) => ts > cutoff);
    if (trimmed.length !== this.history.length) {
      this.history = trimmed;
      this.onHistoryChange?.([...this.history]);
    }
  }

  getUsage(): { sentToday: number; dailyLimit: number; batchSize: number; batchPauseSeconds: number } {
    this.pruneHistory(this.now());
    const cfg = this.limits();
    return {
      sentToday: this.history.length,
      dailyLimit: cfg.dailyLimit,
      batchSize: cfg.batchSize,
      batchPauseSeconds: Math.round(cfg.batchPauseMs / 1000),
    };
  }

  async run(
    baseDelayMs: number,
    task: () => Promise<void>,
    onScheduled?: (nextAt: Date) => void,
    units = 1,
    signal?: AbortSignal,
  ): Promise<void> {
    const cfg = this.limits();
    const currentTime = this.now();
    this.pruneHistory(currentTime);

    if (this.history.length + units > cfg.dailyLimit) {
      const oldest = this.history[0] ?? currentTime;
      throw new DailyLimitError(cfg.dailyLimit, new Date(oldest + DAY_MS));
    }

    if (this.hasSentAny) {
      let waitMs = Math.round(baseDelayMs * (1 + 0.5 * this.random()));
      if (this.batchCounter >= cfg.batchSize) {
        waitMs += Math.round(cfg.batchPauseMs * (1 + this.random()));
        this.batchCounter = 0;
      }
      onScheduled?.(new Date(this.now() + waitMs));
      await this.sleepFn(waitMs, signal);
    }

    if (signal?.aborted) throw new DispatchCancelledError();
    await task();

    const completedAt = this.now();
    for (let i = 0; i < units; i += 1) {
      this.history.push(completedAt);
    }
    this.onHistoryChange?.([...this.history]);
    this.hasSentAny = true;
    this.batchCounter += units;
  }
}

import path from "node:path";
import { DEFAULT_DELAY_SECONDS, MAX_DELAY_SECONDS, MIN_DELAY_SECONDS } from "@/lib/constants";

export { DEFAULT_DELAY_SECONDS, MAX_DELAY_SECONDS, MIN_DELAY_SECONDS };

function positiveInt(raw: string | undefined, fallback: number): number {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : fallback;
}

export function getDataDir(): string {
  return process.env.WA_DISPATCH_DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

export function getDefaultDelayMs(): number {
  const rawMs = positiveInt(process.env.MESSAGE_DELAY_MS, DEFAULT_DELAY_SECONDS * 1000);
  return Math.min(Math.max(rawMs, MIN_DELAY_SECONDS * 1000), MAX_DELAY_SECONDS * 1000);
}

export function parseDelaySeconds(value: unknown): number {
  if (value === undefined) return getDefaultDelayMs();
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < MIN_DELAY_SECONDS ||
    value > MAX_DELAY_SECONDS
  ) {
    throw new Error(`Delay must be a whole number between ${MIN_DELAY_SECONDS} and ${MAX_DELAY_SECONDS} seconds.`);
  }
  return value * 1000;
}

export function getBatchSize(): number {
  return positiveInt(process.env.BATCH_SIZE, 10);
}

export function getBatchPauseMs(): number {
  return Math.max(positiveInt(process.env.BATCH_PAUSE_SECONDS, 120), 60) * 1000;
}

export function getDailyLimit(): number {
  return positiveInt(process.env.DAILY_MESSAGE_LIMIT, 100);
}

export function getMaxRecipients(): number {
  return positiveInt(process.env.MAX_RECIPIENTS, Number.POSITIVE_INFINITY);
}

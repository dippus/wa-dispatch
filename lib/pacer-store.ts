import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getBatchPauseMs, getBatchSize, getDailyLimit, getDataDir } from "@/lib/config";
import { DispatchPacer } from "@/lib/pacer";

function historyFilePath(): string {
  return path.join(getDataDir(), "send-history.json");
}

export function filterValidTimestamps(parsed: unknown): number[] {
  return Array.isArray(parsed)
    ? parsed
        .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
        .sort((a, b) => a - b)
    : [];
}

export function readHistory(): number[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(historyFilePath(), "utf8"));
    return filterValidTimestamps(parsed);
  } catch {
    return [];
  }
}

function persistHistory(timestamps: number[]): void {
  try {
    const file = historyFilePath();
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(timestamps));
  } catch (error) {
    console.error("Failed to save send history:", error);
  }
}

const globalPacer = globalThis as typeof globalThis & { __waDispatchPacer?: DispatchPacer };

export const dispatchPacer =
  globalPacer.__waDispatchPacer ??
  (globalPacer.__waDispatchPacer = new DispatchPacer({
    limits: () => ({
      batchSize: getBatchSize(),
      batchPauseMs: getBatchPauseMs(),
      dailyLimit: getDailyLimit(),
    }),
    history: readHistory(),
    onHistoryChange: persistHistory,
  }));

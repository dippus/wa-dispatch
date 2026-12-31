import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { filterValidTimestamps, readHistory } from "./pacer-store";

describe("pacer-store", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    delete process.env.WA_DISPATCH_DATA_DIR;
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function useTempDataDir(): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), "wa-pacer-store-test-"));
    tempDirs.push(dir);
    process.env.WA_DISPATCH_DATA_DIR = dir;
    return dir;
  }

  it("filters out non-number and non-finite timestamps and sorts ascending", () => {
    expect(
      filterValidTimestamps([300, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, "200", null, 100, 200]),
    ).toEqual([100, 200, 300]);
    expect(filterValidTimestamps({ invalid: true })).toEqual([]);
  });

  it("reads sorted finite timestamps from send-history.json and handles corrupt JSON", () => {
    const dir = useTempDataDir();
    writeFileSync(path.join(dir, "send-history.json"), JSON.stringify([500, "bad", null, 100, 250]));
    expect(readHistory()).toEqual([100, 250, 500]);

    writeFileSync(path.join(dir, "send-history.json"), "{not-valid-json");
    expect(readHistory()).toEqual([]);
  });
});

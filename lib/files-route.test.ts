import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DELETE } from "@/app/api/files/[id]/route";
import { getUploadedFile, saveUploadedFile } from "./attachments";

describe("DELETE /api/files/[id]", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    delete process.env.WA_DISPATCH_DATA_DIR;
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function useTempDataDir(): void {
    const dir = mkdtempSync(path.join(os.tmpdir(), "wa-files-route-test-"));
    tempDirs.push(dir);
    process.env.WA_DISPATCH_DATA_DIR = dir;
  }

  it("rejects malformed attachment IDs with HTTP 400", async () => {
    const response = await DELETE(new Request("http://127.0.0.1/api/files/bad-id", { method: "DELETE" }), {
      params: Promise.resolve({ id: "../etc/passwd" }),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid attachment ID." });
  });

  it("deletes valid uploaded attachment files and returns HTTP 200", async () => {
    useTempDataDir();
    const saved = saveUploadedFile("note.txt", Buffer.from("delete-me").toString("base64"));

    const response = await DELETE(new Request(`http://127.0.0.1/api/files/${saved.id}`, { method: "DELETE" }), {
      params: Promise.resolve({ id: saved.id }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(() => getUploadedFile(saved.id)).toThrow("removed or expired");
  });
});

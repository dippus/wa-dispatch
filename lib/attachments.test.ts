import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  deleteUploadedFiles,
  getUploadedFile,
  isValidAttachmentId,
  readAttachmentBuffer,
  saveUploadedFile,
} from "./attachments";

describe("attachments store", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    delete process.env.WA_DISPATCH_DATA_DIR;
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function useTempDataDir(): void {
    const dir = mkdtempSync(path.join(os.tmpdir(), "wa-attach-test-"));
    tempDirs.push(dir);
    process.env.WA_DISPATCH_DATA_DIR = dir;
  }

  it("saves raw base64 and data-URL base64 attachments cleanly", () => {
    useTempDataDir();
    const payload = Buffer.from("hello-whatsapp-attachment");
    const rawSaved = saveUploadedFile("note.txt", payload.toString("base64"));
    const dataUrlSaved = saveUploadedFile(
      "banner.png",
      `data:image/png;base64,${payload.toString("base64")}`,
    );

    expect(isValidAttachmentId(rawSaved.id)).toBe(true);
    expect(readAttachmentBuffer(getUploadedFile(rawSaved.id)).toString()).toBe("hello-whatsapp-attachment");
    expect(readAttachmentBuffer(getUploadedFile(dataUrlSaved.id)).toString()).toBe("hello-whatsapp-attachment");

    deleteUploadedFiles([rawSaved.id, dataUrlSaved.id]);
    expect(() => getUploadedFile(rawSaved.id)).toThrow("removed or expired");
  });

  it("rejects unsupported extensions, empty files, and malformed IDs", () => {
    useTempDataDir();
    expect(() => saveUploadedFile("script.exe", Buffer.from("abc").toString("base64"))).toThrow(
      "Unsupported file type",
    );
    expect(() => saveUploadedFile("empty.txt", "")).toThrow("empty");
    expect(isValidAttachmentId("../etc/passwd")).toBe(false);
    expect(() => getUploadedFile("../etc/passwd")).toThrow("Invalid attachment ID");
  });
});

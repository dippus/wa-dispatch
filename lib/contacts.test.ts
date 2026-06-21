import { describe, expect, it } from "vitest";
import {
  mergeTypedContacts,
  normalizePairingPhone,
  normalizePhone,
  parseCsvContacts,
  parseVcfContacts,
  phoneLookupCandidates,
  renderMessageTemplate,
} from "./contacts";

describe("contacts & phone helpers", () => {
  it("normalizes Indian and international phone formats", () => {
    expect(normalizePhone("+91 98765 43210")).toBe("919876543210");
    expect(normalizePhone("0091-98765-43210")).toBe("919876543210");
    expect(normalizePhone('="919876543210"')).toBe("919876543210");
    expect(normalizePhone("9.19876543210E+11")).toBe("919876543210");
    expect(() => normalizePhone("9.1987654321E+11")).toThrow(/truncated/i);
  });

  it("handles 10-digit Indian numbers starting with 91 safely", () => {
    expect(phoneLookupCandidates("9123456789", "91")).toEqual(["9123456789", "919123456789"]);
    expect(phoneLookupCandidates("919876543210", "91")).toEqual(["919876543210"]);
    expect(phoneLookupCandidates("09123456789", "91")).toEqual(["919123456789", "09123456789"]);
  });

  it("requires country code for pairing phone", () => {
    expect(normalizePairingPhone("+91 98765 43210")).toBe("919876543210");
    expect(() => normalizePairingPhone("9876543210")).toThrow(/country code/i);
  });

  it("parses Google Contacts CSV and simple CSV", () => {
    const csv = "First Name,Last Name,Phone 1 - Value\nAarav,Sharma,+91 98765 43210 ::: 09811122334\nPriya,,9822233445\n";
    const result = parseCsvContacts(csv);
    expect(result.errors).toEqual([]);
    expect(result.recipients).toEqual([
      { phone: "919876543210", name: "Aarav Sharma" },
      { phone: "09811122334", name: "Aarav Sharma" },
      { phone: "9822233445", name: "Priya" },
    ]);
  });

  it("parses phone VCF exports", () => {
    const vcf = "BEGIN:VCARD\nVERSION:3.0\nFN:Rohan Verma\nTEL;TYPE=CELL:+91 98765 43210\nEND:VCARD\n";
    const result = parseVcfContacts(vcf);
    expect(result.recipients).toEqual([{ phone: "919876543210", name: "Rohan Verma" }]);
  });

  it("preserves names when editing typed numbers", () => {
    const merged = mergeTypedContacts("919876543210\n9811122334", [
      { phone: "919876543210", name: "Aarav" },
    ]);
    expect(merged).toEqual([
      { phone: "919876543210", name: "Aarav" },
      { phone: "9811122334" },
    ]);
  });

  it("renders recipient name templates cleanly when name is present or empty", () => {
    expect(renderMessageTemplate("Happy New Year {recipient name}!", "Aarav")).toBe("Happy New Year Aarav!");
    expect(renderMessageTemplate("Happy New Year {recipient name}!", "")).toBe("Happy New Year!");
  });
});

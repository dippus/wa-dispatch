"use client";

import { useState } from "react";
import { normalizePhone, parseCsvContacts, parseVcfContacts } from "@/lib/contacts";
import type { Recipient } from "@/lib/types";

type RecipientsCardProps = {
  value: string;
  onChange: (value: string) => void;
  importedRecipients: Recipient[];
  onImport: (recipients: Recipient[]) => void;
  disabled?: boolean;
};

export function RecipientsCard({
  value,
  onChange,
  importedRecipients,
  onImport,
  disabled,
}: RecipientsCardProps) {
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"contacts" | "manual">("contacts");

  async function importFile(file: File) {
    try {
      const content = await file.text();
      const isVcf = /\.vcf$/i.test(file.name) || content.includes("BEGIN:VCARD");
      const parsed = isVcf ? parseVcfContacts(content) : parseCsvContacts(content);
      onImport(parsed.recipients);
      setImportErrors(parsed.errors);
      setActiveTab("contacts");
    } catch (error) {
      setImportErrors([error instanceof Error ? error.message : String(error)]);
    }
  }

  function updateField(index: number, field: "name" | "phone", nextVal: string) {
    onImport(
      importedRecipients.map((item, i) => (i === index ? { ...item, [field]: nextVal } : item)),
    );
  }

  function cleanOnBlur(index: number) {
    try {
      updateField(index, "phone", normalizePhone(importedRecipients[index].phone));
    } catch {
      // Leave invalid text visible so the user can edit it.
    }
  }

  function validatePhone(phone: string): string | null {
    try {
      normalizePhone(phone);
      return null;
    } catch {
      return "Enter a valid phone number.";
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Recipient input method" className="bp-segmented flex-1">
          {(["contacts", "manual"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`bp-segmented-btn${activeTab === tab ? " is-active" : ""}`}
            >
              {tab === "contacts"
                ? `Contacts${importedRecipients.length > 0 ? ` (${importedRecipients.length})` : ""}`
                : "Type numbers"}
            </button>
          ))}
        </div>

        <label className="bp-btn bp-btn-primary bp-btn-sm">
          Upload CSV / VCF
          <input
            type="file"
            accept=".csv,.vcf,text/csv,text/vcard"
            disabled={disabled}
            className="sr-only"
            onChange={(event) => {
              const input = event.currentTarget;
              const file = event.target.files?.[0];
              if (file) {
                void importFile(file).finally(() => {
                  input.value = "";
                });
              }
            }}
          />
        </label>
      </div>

      {activeTab === "manual" && (
        <div role="tabpanel">
          <textarea
            id="recipients"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
            rows={5}
            placeholder={"+91 98765 43210\n9876543210\n+91 98111 22334"}
            className="bp-textarea mt-3 font-mono text-sm"
          />
          <p className="mt-2 text-xs" style={{ color: "var(--ink-secondary)" }}>
            One number per line or comma-separated. Imported contact names are preserved when numbers match.
          </p>
        </div>
      )}

      {activeTab === "contacts" && (
        <div role="tabpanel" className="bp-surface-box mt-3 overflow-hidden">
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
            style={{ background: "var(--bg-muted)", borderBottom: "1px solid var(--border-subtle)" }}
          >
            <div>
              <p className="text-xs font-semibold">Name and phone list</p>
              <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                Click any cell to edit before sending.
              </p>
            </div>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onImport([...importedRecipients, { name: "", phone: "" }])}
              className="bp-btn bp-btn-sm"
            >
              + Add contact
            </button>
          </div>

          {importedRecipients.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-semibold">No contacts loaded</p>
              <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
                Upload a Google Contacts CSV or phone `.vcf` export, click &ldquo;+ Add contact&rdquo;, or switch to &ldquo;Type numbers&rdquo;.
              </p>
            </div>
          ) : (
            <div className="max-h-72 overflow-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead
                  className="sticky top-0 text-xs uppercase tracking-wide"
                  style={{
                    background: "var(--bg-surface)",
                    color: "var(--ink-secondary)",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                >
                  <tr>
                    <th className="px-3 py-2 font-semibold">Name</th>
                    <th className="px-3 py-2 font-semibold">Phone number</th>
                    <th className="w-24 px-3 py-2 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {importedRecipients.map((recipient, index) => {
                    const err = validatePhone(recipient.phone);
                    return (
                      <tr key={index} className="align-top" style={{ borderTop: "1px solid var(--border-subtle)" }}>
                        <td className="px-3 py-2">
                          <input
                            aria-label={`Name for recipient ${index + 1}`}
                            value={recipient.name ?? ""}
                            disabled={disabled}
                            onChange={(event) => updateField(index, "name", event.target.value)}
                            placeholder="Contact name"
                            className="bp-input py-1.5 text-sm"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            aria-label={`Phone for recipient ${index + 1}`}
                            type="tel"
                            value={recipient.phone}
                            disabled={disabled}
                            onChange={(event) => updateField(index, "phone", event.target.value)}
                            onBlur={() => cleanOnBlur(index)}
                            className={`bp-input py-1.5 font-mono text-sm${err ? " is-invalid" : ""}`}
                          />
                          {err && (
                            <p className="mt-1 text-xs" style={{ color: "var(--status-error)" }}>
                              {err}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => onImport(importedRecipients.filter((_, idx) => idx !== index))}
                            className="bp-btn bp-btn-danger bp-btn-sm"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <p className="mt-2 text-xs" style={{ color: "var(--ink-secondary)" }}>
        Supports <strong>Google Contacts CSV</strong>, phone <strong>.vcf</strong> exports, or <span className="font-mono">name,phone</span> CSV.
      </p>

      {importErrors.length > 0 && (
        <div className="bp-alert bp-alert-warn mt-3 text-xs">
          <p className="font-semibold">
            {importErrors.length} contact row{importErrors.length === 1 ? "" : "s"} skipped
          </p>
          {importErrors.slice(0, 8).map((err, idx) => (
            <p key={`${idx}-${err}`} className="mt-1">
              {err}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

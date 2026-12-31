"use client";

import { useEffect, useMemo } from "react";
import { formatBytes, getFileRule } from "@/lib/attachment-rules";
import { renderMessageTemplate } from "@/lib/contacts";
import type { Recipient } from "@/lib/types";

type WhatsAppPreviewProps = {
  message: string;
  sampleRecipient?: Recipient;
  sharedFiles: File[];
  personalOn: boolean;
};

export function WhatsAppPreview({
  message,
  sampleRecipient,
  sharedFiles,
  personalOn,
}: WhatsAppPreviewProps) {
  const firstImage = useMemo(() => {
    const candidate = sharedFiles[0];
    if (!candidate) return null;
    return getFileRule(candidate.name)?.kind === "image" ? candidate : null;
  }, [sharedFiles]);

  const previewUrl = useMemo(() => {
    if (!firstImage) return null;
    return URL.createObjectURL(firstImage);
  }, [firstImage]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const contactName = sampleRecipient?.name?.trim() || sampleRecipient?.phone || "Sample Contact";
  const initial = contactName.slice(0, 1).toUpperCase();
  const renderedText = renderMessageTemplate(message, sampleRecipient?.name || "Aarav");
  const firstDoc = !firstImage ? sharedFiles[0] : undefined;

  return (
    <div className="wa-phone-frame">
      <div className="wa-phone-head">
        <div className="wa-phone-avatar" aria-hidden="true">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{contactName}</p>
          <p className="text-[11px] opacity-85">Live WhatsApp message preview</p>
        </div>
      </div>

      <div className="wa-phone-body">
        {!renderedText && sharedFiles.length === 0 && !personalOn ? (
          <p
            className="self-center rounded-lg px-3 py-1.5 text-center text-xs"
            style={{ background: "var(--bg-surface)", color: "var(--ink-secondary)" }}
          >
            Type your message or attach an image to preview how it will appear on WhatsApp.
          </p>
        ) : (
          <div className="wa-bubble-out">
            {previewUrl && (
              // Blob URL preview for user-selected local image file
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={firstImage?.name ?? "Attached preview"}
                className="mb-1.5 max-h-44 w-full rounded-lg object-cover"
              />
            )}

            {firstDoc && (
              <div
                className="mb-1.5 flex items-center gap-2 rounded-lg p-2 text-xs"
                style={{ background: "rgba(0,0,0,0.06)" }}
              >
                <span className="font-mono font-bold">
                  {getFileRule(firstDoc.name)?.label ?? "FILE"}
                </span>
                <span className="truncate flex-1 font-medium">{firstDoc.name}</span>
                <span className="opacity-75">{formatBytes(firstDoc.size)}</span>
              </div>
            )}

            {renderedText && (
              <p className="whitespace-pre-wrap break-words text-sm leading-snug">{renderedText}</p>
            )}

            {sharedFiles.length > 1 && (
              <p className="mt-1 text-[11px] opacity-75">
                + {sharedFiles.length - 1} more attachment{sharedFiles.length - 1 === 1 ? "" : "s"}
              </p>
            )}

            {personalOn && (
              <p className="mt-1 text-[11px] opacity-75">+ Contact&apos;s personal file attached first</p>
            )}

            <div className="wa-bubble-meta">
              <span>Now</span>
              <svg
                width="15"
                height="11"
                viewBox="0 0 16 11"
                fill="none"
                aria-hidden="true"
                style={{ color: "var(--wa-tick)" }}
              >
                <path
                  d="M1 5.5L4.5 9L11.5 1.5M6 9L9.5 9L15 2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

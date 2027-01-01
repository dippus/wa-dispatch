import { ImageResponse } from "next/og";
import { AUTHOR_NAME, SITE_NAME } from "@/lib/site";

export const alt = `${SITE_NAME} by ${AUTHOR_NAME}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          backgroundColor: "#f3f1ed",
          color: "#1b1a18",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          borderTop: "14px solid #b43714",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
            fontSize: "24px",
            fontWeight: 700,
            color: "#54514b",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "10px",
              backgroundColor: "#008069",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: "26px",
              fontWeight: 800,
            }}
          >
            W
          </div>
          <span>wa-dispatch</span>
          <span style={{ color: "#d6d3c9" }}>|</span>
          <span>MIT Open Source</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div style={{ fontSize: "74px", fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.03em" }}>
            {SITE_NAME}
          </div>
          <div style={{ fontSize: "30px", lineHeight: 1.35, color: "#54514b" }}>
            Local WhatsApp campaign workspace with CSV/VCF import, live chat bubble preview, media attachments, and
            paced sending.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #d6d3c9",
            paddingTop: "24px",
            fontSize: "24px",
            color: "#54514b",
          }}
        >
          <span style={{ color: "#1b1a18", fontWeight: 700 }}>Built by {AUTHOR_NAME}</span>
          <span>github.com/dippus/wa-dispatch</span>
        </div>
      </div>
    ),
    { ...size },
  );
}

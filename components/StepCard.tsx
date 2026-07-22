"use client";

import type { ReactNode } from "react";

export type StepDomain = "connection" | "compose" | "dispatch";
export type StepIconKind = "link" | "users" | "message" | "send" | "clock" | "results";

function StepIcon({ kind }: { kind: StepIconKind }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (kind) {
    case "link":
      return (
        <svg {...props}>
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      );
    case "users":
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "message":
      return (
        <svg {...props}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "send":
      return (
        <svg {...props}>
          <path d="m22 2-7 20-4-9-9-4Z" />
          <path d="M22 2 11 13" />
        </svg>
      );
    case "clock":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "results":
      return (
        <svg {...props}>
          <path d="M3 3v18h18" />
          <path d="m19 9-5 5-4-4-3 3" />
        </svg>
      );
  }
}

type StepCardProps = {
  id: string;
  domain: StepDomain;
  stepNumber: string;
  category: string;
  title: string;
  subtitle?: string;
  tag?: string;
  icon: StepIconKind;
  highlighted?: boolean;
  children: ReactNode;
};

export function StepCard({
  id,
  domain,
  stepNumber,
  category,
  title,
  subtitle,
  tag,
  icon,
  highlighted = false,
  children,
}: StepCardProps) {
  return (
    <div id={id} className="module-row">
      <div className="connector-bridge" aria-hidden="true">
        <span className="connector-arrow" />
      </div>
      <section data-domain={domain} className={`module-card${highlighted ? " is-highlighted" : ""}`}>
        <div className="module-header">
          <div className="module-title-group">
            <div className="module-icon-box">
              <StepIcon kind={icon} />
            </div>
            <div>
              <span className="module-num">
                STEP {stepNumber} | {category}
              </span>
              <h2 className="module-title">{title}</h2>
              {subtitle && <p className="module-subtitle">{subtitle}</p>}
            </div>
          </div>
          {tag && (
            <div className="module-meta">
              <span className="cefr-tag">{tag}</span>
            </div>
          )}
        </div>
        {children}
      </section>
    </div>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, readStoredTheme, type BlueprintTheme } from "@/lib/theme";

const THEME_EVENT = "wa-dispatch-theme-change";

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

export function ThemeToggle() {
  const theme = useSyncExternalStore<BlueprintTheme>(subscribe, readStoredTheme, () => "light");

  function toggle() {
    const next: BlueprintTheme = theme === "light" ? "dark" : "light";
    applyTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={theme === "dark"} className="bp-btn bp-btn-sm">
      {theme === "light" ? "Switch to Dark Blueprint" : "Switch to Editorial Paper"}
    </button>
  );
}

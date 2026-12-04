"use client";

/**
 * Cross-surface settings intents. The settings dialog lives with the sidebar,
 * but other pages (e.g. the plugin center's built-in capability cards) need to
 * pop it at a specific section, and in-dialog content (STT "browse models",
 * storage "manage") needs to hand control back to a page. A window event keeps
 * both directions decoupled: no prop threading through the dialog tree.
 */

const OPEN_EVENT = "lynse:open-settings";
const CLOSE_EVENT = "lynse:close-settings";

/** Pop the settings dialog at a section (defaults to "account" when absent). */
export function openSettingsAt(sectionId?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { sectionId } }));
}

/** Close the settings dialog if it is open (no-op otherwise). */
export function closeSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CLOSE_EVENT));
}

export function onOpenSettingsAt(handler: (sectionId: string) => void): () => void {
  const listener = (event: Event) => {
    const sectionId = (event as CustomEvent<{ sectionId?: string }>).detail?.sectionId;
    handler(sectionId ?? "account");
  };
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

export function onCloseSettings(handler: () => void): () => void {
  const listener = () => handler();
  window.addEventListener(CLOSE_EVENT, listener);
  return () => window.removeEventListener(CLOSE_EVENT, listener);
}

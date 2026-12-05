"use client";

/**
 * Popup for the mind map embedded in note summaries. Renders the note's own
 * markdown as an interactive markmap (mobile-parity: the phone app feeds the
 * summary text to a markmap WebView). Esc, the close button and a backdrop
 * click dismiss it.
 */

import { useEffect, useRef } from "react";
import { useTranslation } from "@lynse/core/i18n/react";
import { X } from "../icons";

import { MindMapPanel } from "./mind-map-panel";

export function MindMapDialog({
  markdown,
  onClose,
}: {
  /** The note markdown to render; null keeps the dialog closed. */
  markdown: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    if (markdown == null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [markdown, onClose]);

  // A double-click on the image opens the dialog and its second click lands
  // on the overlay — ignore backdrop closes for a beat after opening.
  const openedAt = useRef(0);
  useEffect(() => {
    if (markdown != null) openedAt.current = Date.now();
  }, [markdown]);

  if (markdown == null) return null;

  const handleBackdropClick = () => {
    if (Date.now() - openedAt.current < 400) return;
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col bg-background/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t("workspace.mindmap")}
      onClick={handleBackdropClick}
      data-testid="mind-map-dialog"
    >
      {/* Floating chrome: centered title (clear of the macOS traffic
          lights), close button tucked into the far corner. */}
      <div
        className="relative flex items-center justify-end px-4 py-3"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sm font-medium text-foreground">
          {t("workspace.mindmap")}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label={t("workspace.mindmap_close")}
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4" onClick={(event) => event.stopPropagation()}>
        <MindMapPanel markdown={markdown} />
      </div>
    </div>
  );
}

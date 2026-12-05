"use client";

/**
 * Mind map panel — mobile-parity. The phone app renders the note's summary
 * markdown directly with markmap (voicedetails_controller.dart feeds
 * `conclusionText` into a markmap-autoloader WebView); the cloud
 * mindMap/get record is a separate, unpopulated feature. Desktop mirrors
 * that: render the note markdown as an interactive markmap SVG — zoom,
 * pan and per-node fold come from the library.
 */

import { useTranslation } from "@lynse/core/i18n/react";

import { looksLikeHtmlDocument } from "./mind-map-tree";
import { MarkmapView } from "./mind-map-markmap";

export function MindMapPanel({ markdown }: { markdown: string | null }) {
  const { t } = useTranslation();
  const text = markdown?.trim() ?? "";
  if (!text) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center">
        <p className="text-xs text-muted-foreground">{t("workspace.mindmap_empty")}</p>
      </div>
    );
  }
  if (looksLikeHtmlDocument(text)) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border/50">
        <iframe
          title={t("workspace.mindmap")}
          sandbox="allow-scripts"
          srcDoc={text}
          className="h-full w-full flex-1 bg-background"
        />
      </div>
    );
  }
  return <MarkmapView markdown={text} />;
}

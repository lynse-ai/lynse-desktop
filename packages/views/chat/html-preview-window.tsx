"use client";

import { useEffect, useMemo, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { initI18n } from "@lynse/core/i18n";
import { useTranslation } from "@lynse/core/i18n/react";
import { Download, Loader2 } from "../icons";
import { RESOURCES } from "../locales";
import { isTauri } from "../layout/use-maximized";
import { downloadAttachment } from "./chat-attachments";

type PreviewPayload = { title: string; html: string };

/** Bridge surface this window needs (`window.desktopAPI`). */
type PreviewBridge = {
  htmlPreview?: {
    payload?: () => Promise<PreviewPayload | null>;
  };
};

/** Event the host emits on the preview window when the chat card pushes a
 * fresh report into an already-open preview. */
const RELOAD_EVENT = "lynse://html-preview-reload";

/**
 * Sandboxed HTML report preview window (the `?window=html-preview` route,
 * created by the Rust `open_html_preview_window` command), mirroring the
 * About window setup.
 *
 * Runs outside CoreProvider, so it bootstraps i18n itself (see the init
 * below). The report body arrives from the host — never from a signed URL,
 * which would leak the object host and signature — and renders inside an
 * iframe sandboxed with `allow-scripts` only: AI-generated HTML is
 * untrusted content, so its scripts run in an opaque origin with no
 * storage, cookies, or access to this app's DOM, and popups plus top
 * navigation are blocked by the sandbox default.
 */
export function HtmlPreviewWindow() {
  // The init must happen during render, before useTranslation() below (the
  // passive-effect ordering pitfall described on AboutWindow). initI18n is
  // idempotent and reads the persisted locale from localStorage.
  useMemo(() => initI18n({ resources: RESOURCES }), []);
  const { t } = useTranslation();
  const [payload, setPayload] = useState<PreviewPayload | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const bridge = (window as Window & { desktopAPI?: PreviewBridge }).desktopAPI;
    const load = () => {
      void (async () => {
        try {
          const next = (await bridge?.htmlPreview?.payload?.()) ?? null;
          if (!cancelled) setPayload(next);
        } catch {
          if (!cancelled) setPayload(null);
        } finally {
          if (!cancelled) setLoaded(true);
        }
      })();
    };
    load();
    // Re-read when the chat card pushes a new report into this open window.
    let unlisten: (() => void) | null = null;
    if (isTauri) {
      void getCurrentWindow()
        .listen<void>(RELOAD_EVENT, () => load())
        .then((fn) => { unlisten = fn; })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  // Re-assert the native window title so a locale switch since creation
  // keeps it correct (same convention as AboutWindow).
  useEffect(() => {
    if (!isTauri) return;
    void getCurrentWindow().setTitle(t("chat.html_preview_title")).catch(() => {});
  }, [t]);

  const filename = `${payload?.title || "summary"}.html`;

  const save = () => {
    if (!payload) return;
    const objectUrl = URL.createObjectURL(new Blob([payload.html], { type: "text/html;charset=utf-8" }));
    void downloadAttachment(objectUrl, filename, t("chat.attachment_download_done"))
      .finally(() => URL.revokeObjectURL(objectUrl));
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-10 shrink-0 items-center gap-3 border-b border-border px-3.5">
        <span
          className="min-w-0 flex-1 truncate text-xs font-medium text-muted-foreground"
          title={payload?.title}
        >
          {payload?.title || t("chat.html_preview_title")}
        </span>
        {payload && (
          <button
            type="button"
            data-testid="html-preview-download"
            onClick={save}
            title={t("chat.attachment_download")}
            className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
          >
            <Download className="size-3.5" />
            {t("chat.attachment_download")}
          </button>
        )}
      </header>
      {payload ? (
        // `sandbox` without allow-same-origin: the report runs in an opaque
        // origin — scripts execute, but storage/cookies and this app's DOM
        // stay out of reach; popups and top navigation are blocked too.
        <iframe
          title={filename}
          data-testid="html-preview-frame"
          sandbox="allow-scripts"
          srcDoc={payload.html}
          className="min-h-0 w-full flex-1 border-0 bg-white"
        />
      ) : (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          {loaded ? t("chat.html_preview_empty") : <Loader2 className="size-4 animate-spin" />}
        </div>
      )}
    </div>
  );
}

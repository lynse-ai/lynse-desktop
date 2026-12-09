"use client";

import { useEffect, useMemo, useRef } from "react";
import { API_PROXY_PREFIX } from "@lynse/core/config";
import {
  Editor,
  rootCtx,
  defaultValueCtx,
  editorViewOptionsCtx,
  editorViewCtx,
  serializerCtx,
  remarkPluginsCtx,
  prosePluginsCtx,
} from "@milkdown/kit/core";
import { Plugin } from "@milkdown/kit/prose/state";
import { Decoration, DecorationSet } from "@milkdown/kit/prose/view";
import { commonmark } from "@milkdown/kit/preset/commonmark";
import { gfm } from "@milkdown/kit/preset/gfm";
import { history } from "@milkdown/kit/plugin/history";
import { listener, listenerCtx } from "@milkdown/kit/plugin/listener";
import { clipboard } from "@milkdown/kit/plugin/clipboard";
import { replaceAll } from "@milkdown/kit/utils";
import remarkBreaks from "remark-breaks";
import { api } from "@lynse/core/api/client";
import {
  applyOssThumbnail,
  hasThumbnailDirective,
  repairDataUriScheme,
  sanitizeContentImageUrls,
  stripContentThumbnailUrls,
} from "./content-images";

import "@milkdown/kit/prose/view/style/prosemirror.css";

const PROXY_PREFIX = API_PROXY_PREFIX;

/** Fetch an image through the authenticated proxy and return a blob URL. */
async function fetchImageAsBlob(src: string): Promise<string> {
  try {
    const client = api() as unknown as {
      backendUrl: string;
      token: string | null;
      apiKey: string | null;
    };
    const { backendUrl, token, apiKey } = client;

    // Build proxy URL
    let proxyUrl: string;
    if (src.startsWith(backendUrl)) {
      proxyUrl = PROXY_PREFIX + src.slice(backendUrl.length);
    } else if (src.startsWith("/")) {
      proxyUrl = PROXY_PREFIX + src;
    } else if (src.startsWith("http")) {
      // External URL — try direct fetch, no proxy
      const res = await fetch(src, { mode: "cors" });
      if (!res.ok) return src;
      return URL.createObjectURL(await res.blob());
    } else {
      return src;
    }

    // Fetch through proxy with auth headers
    const headers: Record<string, string> = {
      "X-Lynse-Api-Url": backendUrl,
    };
    if (token) headers["Authorization"] = token;
    if (apiKey) headers["X-API-Key"] = apiKey;

    const res = await fetch(proxyUrl, { headers });
    if (!res.ok) return src;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return src;
  }
}

/** Scan an element for <img> tags and replace their src with authenticated blob URLs. Also fixes broken data: URIs. */
function proxyImages(root: HTMLElement) {
  const imgs = root.querySelectorAll<HTMLImageElement>("img");
  for (const img of imgs) {
    let src = img.getAttribute("src");
    if (!src || img.dataset.proxying) continue;

    // Repair scheme-prefixed data URIs that slipped through as raw HTML
    const normalizedSrc = repairDataUriScheme(src);
    if (normalizedSrc !== src) {
      img.src = normalizedSrc;
      src = normalizedSrc;
    }

    // Fix data: URIs that might have whitespace
    if (src.startsWith("data:image/")) {
      const commaIdx = src.indexOf(",");
      if (commaIdx > -1) {
        const prefix = src.slice(0, commaIdx + 1);
        const b64data = src.slice(commaIdx + 1);
        const cleaned = b64data.replace(/\s+/g, "");
        if (cleaned !== b64data) {
          img.src = `${prefix}${cleaned}`;
        }
      }
      continue;
    }

    if (src.startsWith("blob:")) continue;
    // Thumbnails rewritten before render load as-is; they only need the
    // one-shot fallback to the original for when the processed variant
    // fails. Once that fallback swapped the original in, leave it alone —
    // re-proxying it would download the full image a second time.
    if (hasThumbnailDirective(src)) {
      applyOssThumbnail(img, src);
      continue;
    }
    if (img.dataset.ossThumb) continue;
    img.dataset.proxying = "1";
    fetchImageAsBlob(src).then((blobUrl) => {
      if (blobUrl !== src) img.src = blobUrl;
      delete img.dataset.proxying;
    });
  }
}

/** Display paired mark delimiters without interpreting arbitrary inline HTML.
 * Keep the original nodes so editing and Markdown export preserve the markup. */
function recordingHighlightPlugin() {
  return new Plugin({
    props: {
      decorations({ doc }) {
        const decorations: Decoration[] = [];
        doc.descendants((node, pos) => {
          if (!node.isTextblock) return;
          let opening: { from: number; to: number } | undefined;
          node.forEach((child, offset) => {
            if (child.type.name !== "html") return;
            const from = pos + 1 + offset;
            const to = from + child.nodeSize;
            if (child.attrs.value === "<mark>") {
              opening = { from, to };
            } else if (child.attrs.value === "</mark>" && opening) {
              const delimiter = { class: "recording-mark-delimiter", "aria-hidden": "true" };
              decorations.push(Decoration.node(opening.from, opening.to, delimiter), Decoration.node(from, to, delimiter));
              if (opening.to < from) {
                decorations.push(Decoration.inline(opening.to, from, { nodeName: "mark", class: "recording-mark-text" }));
              }
              opening = undefined;
            }
          });
          return false;
        });
        return DecorationSet.create(doc, decorations);
      },
    },
  });
}

interface SummaryMarkdownEditorProps {
  content: string;
  onChange?: (markdown: string) => void;
  /** Called when the internal editor instance is ready or destroyed. */
  onEditorReady?: (editor: Editor | null) => void;
}

export function SummaryMarkdownEditor({ content, onChange, onEditorReady }: SummaryMarkdownEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const onChangeRef = useRef(onChange);
  const onEditorReadyRef = useRef(onEditorReady);
  const isInternalUpdate = useRef(false);

  onChangeRef.current = onChange;
  onEditorReadyRef.current = onEditorReady;

  // Sanitize images in content: repair base64 data URIs and rewrite OSS
  // originals to thumbnails so the browser only ever downloads thumbnails
  // for rendering (the original loads when the lightbox opens).
  const sanitizedContent = useMemo(() => sanitizeContentImageUrls(content), [content]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    let currentMarkdown = "";
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      const serializer = ctx.get(serializerCtx);
      currentMarkdown = serializer(view.state.doc);
    });

    if (currentMarkdown !== sanitizedContent) {
      isInternalUpdate.current = true;
      editor.action(replaceAll(sanitizedContent));
      requestAnimationFrame(() => {
        isInternalUpdate.current = false;
      });
    }
  }, [sanitizedContent]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, root);
        ctx.set(defaultValueCtx, sanitizedContent);
        ctx.update(prosePluginsCtx, (plugins) => [...plugins, recordingHighlightPlugin()]);
        ctx.set(remarkPluginsCtx, [{ plugin: remarkBreaks, options: undefined as unknown as Record<string, unknown> }]);
        ctx.update(editorViewOptionsCtx, (prev) => ({
          ...prev,
          editable: () => true,
        }));
        ctx.get(listenerCtx).markdownUpdated((_ctx, markdown) => {
          if (!isInternalUpdate.current) {
            // Milkdown serializes the thumbnail URLs the document was built
            // from — hand the pristine originals back to the store.
            onChangeRef.current?.(stripContentThumbnailUrls(markdown));
          }
        });
      })
      .use(commonmark)
      .use(gfm)
      .use(history)
      .use(listener)
      .use(clipboard)
      .create()
      .then((editor) => {
        editorRef.current = editor;
        onEditorReadyRef.current?.(editor);
        requestAnimationFrame(() => proxyImages(root));
      });

    return () => {
      onEditorReadyRef.current?.(null);
      editorRef.current?.destroy();
      editorRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Observe DOM mutations to proxy newly rendered images
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const observer = new MutationObserver(() => proxyImages(root));
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="summary-editor content-preview-inner"
    />
  );
}

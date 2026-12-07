/**
 * Helpers for images embedded in note/summary content. Recording mark photos
 * live on OSS at full camera resolution, and the server bakes ~30-minute
 * presigned URLs for them into the stored summary, so content must render a
 * public server-resized thumbnail and only fetch the original when the user
 * opens the lightbox.
 */

/** Display width (CSS px) for content thumbnails; retina views still get a
 * crisp image while skipping the multi-megabyte original download. */
export const CONTENT_THUMBNAIL_WIDTH = 720;

/** Backend templates occasionally prefix data URIs with a marker scheme
 *  ("mindmap:data:image/png;base64,...") that no browser can load. */
const BOGUS_DATA_URI_SCHEME = /^[a-z][a-z0-9+.-]*:data:image\//i;

/** Strip that bogus scheme from an <img> src that slipped through as raw HTML. */
export function repairDataUriScheme(src: string): string {
  return src.replace(BOGUS_DATA_URI_SCHEME, "data:image/");
}

/** Query params that carry an OSS presign, V1 and V4. */
const OSS_SIGNATURE_PARAMS = [
  "Expires",
  "OSSAccessKeyId",
  "Signature",
  "security-token",
  "x-oss-date",
  "x-oss-expires",
  "x-oss-signature-version",
  "x-oss-credential",
  "x-oss-signature",
  "x-oss-security-token",
];

/** Any presigned URL, OSS or S3 style. */
const PRESIGNED_URL =
  /[?&](?:ossaccesskeyid|signature|x-oss-signature|x-oss-credential|x-amz-signature|x-amz-credential)=/i;

/**
 * Drop the presign from an OSS URL: the signature params plus the
 * `response-*` header overrides, which OSS only honours on signed requests
 * ("Can not override response header for an anonymous user"). The mark image
 * bucket is publicly readable, so the bare URL keeps working long after the
 * presign baked into a summary has expired. Returns null when the URL
 * carries no OSS presign.
 */
export function toPublicOssUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const params = parsed.searchParams;
  const signature = params.has("Signature") || params.has("x-oss-signature");
  const key = params.has("OSSAccessKeyId") || params.has("x-oss-credential");
  if (!signature || !key) return null;
  for (const name of OSS_SIGNATURE_PARAMS) params.delete(name);
  for (const name of [...params.keys()]) {
    if (name.toLowerCase().startsWith("response-")) params.delete(name);
  }
  return parsed.toString();
}

/**
 * Append an OSS server-side resize directive to a remote image URL.
 * Returns null for anything the directive must not touch: non-http(s)
 * sources (data:, blob:, relative backend paths), URLs already carrying an
 * x-oss-process rule, and presigned URLs — callers must strip the presign
 * first (toPublicOssUrl) or leave the URL alone. Clients fall back to the
 * original on load error: buckets without the image service reject the
 * processed variant.
 */
export function ossThumbnailUrl(src: string, width = CONTENT_THUMBNAIL_WIDTH): string | null {
  if (!/^https?:\/\//i.test(src)) return null;
  if (hasThumbnailDirective(src) || PRESIGNED_URL.test(src)) return null;
  const hashAt = src.indexOf("#");
  const base = hashAt === -1 ? src : src.slice(0, hashAt);
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}x-oss-process=image/resize,w_${width}${hashAt === -1 ? "" : src.slice(hashAt)}`;
}

/** True when a URL carries the OSS resize directive we add for thumbnails. */
export function hasThumbnailDirective(src: string): boolean {
  return /[?&]x-oss-process=/.test(src);
}

/**
 * Recover the original URL behind a thumbnail: drop the resize directive.
 * Returns null when the URL is not one of our thumbnails (the caller keeps
 * the src as-is — blob originals, presigned URLs, data URIs).
 */
export function originalImageUrlFromSrc(src: string): string | null {
  if (!hasThumbnailDirective(src)) return null;
  try {
    const url = new URL(src);
    url.searchParams.delete("x-oss-process");
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Display URL for a content image: OSS presign stripped (the bucket is
 * public, and a presigned URL dies after ~30 minutes), then the thumbnail.
 * Null = leave the URL untouched (non-OSS presigns must keep their
 * signature; sources that cannot take the directive).
 */
export function prepareContentImageUrl(url: string, width = CONTENT_THUMBNAIL_WIDTH): string | null {
  const publicUrl = toPublicOssUrl(url);
  return ossThumbnailUrl(publicUrl ?? url, width) ?? publicUrl;
}

/** Where a rewritten image came from. */
type ImageSource = {
  /** Raw URL, presign included. */
  url: string;
  /** Markdown destination exactly as the content had it, angle wrap included. */
  destination: string;
};

// Rewritten URL → source. The pre-render rewrite replaces the original in
// the markup, so nothing downstream (ProseMirror doc, DOM) knows it anymore;
// this keeps it reachable for the load-error fallback and for handing the
// editor output back untouched.
const imageSources = new Map<string, ImageSource>();
const IMAGE_SOURCES_MAX = 200;

function rememberImageSource(rewritten: string, source: ImageSource): void {
  if (imageSources.size >= IMAGE_SOURCES_MAX) imageSources.clear();
  imageSources.set(rewritten, source);
}

function unwrapDestination(destination: string): string {
  return /^<([\s\S]+)>$/.exec(destination)?.[1] ?? destination;
}

function imageSourceFor(rewritten: string): ImageSource | null {
  return imageSources.get(rewritten) ?? imageSources.get(unwrapDestination(rewritten)) ?? null;
}

/**
 * Original behind a rewritten src: the URL it was rewritten from when
 * known, else the directive-free URL.
 */
export function originalImageSource(rewritten: string): string {
  return imageSourceFor(rewritten)?.url ?? originalImageUrlFromSrc(rewritten) ?? rewritten;
}

/** One-shot: swap the original back in when the thumbnail fails to load. */
function attachThumbnailErrorFallback(img: HTMLImageElement, original: string): void {
  img.addEventListener(
    "error",
    () => {
      img.dataset.ossThumb = "fallback";
      img.src = original;
    },
    { once: true },
  );
}

/**
 * Point an <img> at its OSS thumbnail, swapping the original back in if the
 * thumbnail fails to load. Srcs the pre-render rewrite already turned into
 * thumbnails only get that fallback wired. Returns false (and leaves the
 * img alone) when there is nothing to do.
 */
export function applyOssThumbnail(img: HTMLImageElement, src: string): boolean {
  // Already processed — or the fallback already swapped the original in.
  if (img.dataset.ossThumb) return false;
  const alreadyThumbnail = hasThumbnailDirective(src);
  const target = alreadyThumbnail ? src : prepareContentImageUrl(src);
  if (!target) return false;
  if (!alreadyThumbnail) {
    if (target === src) return false;
    rememberImageSource(target, { url: src, destination: src });
  }
  img.dataset.ossThumb = "1";
  attachThumbnailErrorFallback(img, originalImageSource(target));
  if (!alreadyThumbnail) img.src = target;
  return true;
}

/** Wire the load-error fallback for every pre-rewritten thumbnail under root. */
export function wireThumbnailFallbacks(root: HTMLElement): void {
  for (const img of root.querySelectorAll<HTMLImageElement>("img")) {
    const src = img.getAttribute("src");
    if (!src || !hasThumbnailDirective(src)) continue;
    applyOssThumbnail(img, src);
  }
}

/** Rewrite every `![alt](destination)` in markdown, leaving the rest alone. */
function mapMarkdownImages(markdown: string, rewrite: (alt: string, destination: string) => string): string {
  let result = "";
  let pos = 0;

  while (pos < markdown.length) {
    const imgStart = markdown.indexOf("![", pos);
    if (imgStart === -1) {
      result += markdown.slice(pos);
      break;
    }

    result += markdown.slice(pos, imgStart);

    const altEnd = markdown.indexOf("](", imgStart + 2);
    if (altEnd === -1) {
      result += markdown.slice(imgStart);
      break;
    }

    const alt = markdown.slice(imgStart + 2, altEnd);
    const urlStart = altEnd + 2;

    // Find the matching closing paren — base64 payloads can run for 100 KB+
    // and carry no parens, presigned URLs carry percent-encoded ones.
    let urlEnd = urlStart;
    let parenDepth = 1;
    while (urlEnd < markdown.length && parenDepth > 0) {
      if (markdown[urlEnd] === "(") parenDepth++;
      else if (markdown[urlEnd] === ")") parenDepth--;
      if (parenDepth > 0) urlEnd++;
    }

    const destination = markdown.slice(urlStart, urlEnd).trim();
    result += `![${alt}](${rewrite(alt, destination)})`;

    pos = urlEnd + 1; // skip past the closing )
  }

  return result;
}

/**
 * Rewrite markdown image targets BEFORE the markup reaches a renderer, so
 * the browser never even starts downloading the original: OSS presigns are
 * dropped and remote targets become thumbnails. Also repairs base64 data
 * URIs (bogus scheme prefixes, whitespace that would break markdown
 * parsing). Kept as Markdown image syntax: Milkdown renders raw inline HTML
 * as literal text (htmlSchema), only the image node produces a real <img>.
 */
export function sanitizeContentImageUrls(markdown: string): string {
  return mapMarkdownImages(markdown, (_alt, destination) => {
    let url = unwrapDestination(destination);
    url = repairDataUriScheme(url);
    // Base64 payloads may contain line wraps — remark truncates URLs at
    // whitespace, which would cut the image off mid-data.
    if (url.startsWith("data:image/")) return url.replace(/\s+/g, "");
    const rewritten = prepareContentImageUrl(url);
    if (!rewritten) return destination;
    rememberImageSource(rewritten, { url, destination });
    return rewritten;
  });
}

/**
 * Inverse for editor output: Milkdown serializes the document back to
 * markdown with thumbnail URLs in place, but the stored summary must keep
 * the URLs it was written with. Restores every image target it can account
 * for; anything else only loses the thumbnail directive.
 */
export function stripContentThumbnailUrls(markdown: string): string {
  return mapMarkdownImages(markdown, (_alt, destination) => {
    if (destination.startsWith("data:image/")) return destination;
    const source = imageSourceFor(destination);
    return source ? source.destination : (originalImageUrlFromSrc(destination) ?? destination);
  });
}

/**
 * Same thumbnail rewrite for raw HTML content (outline bodies, lynclaw HTML
 * summaries): rewrite <img src> attributes before the markup is injected via
 * innerHTML, so the original never starts downloading.
 */
export function rewriteHtmlImageThumbnails(html: string): string {
  return html.replace(
    /(<img\b[^>]*?\bsrc\s*=\s*)(["'])(https?:\/\/[^"']+)\2/gi,
    (_match, lead: string, quote: string, url: string) => {
      // Attribute values may carry the ampersands HTML-escaped.
      const escaped = /&(?:amp|#38);/i.test(url);
      const plain = url.replace(/&(?:amp|#38);/gi, "&");
      const rewritten = prepareContentImageUrl(plain);
      if (!rewritten) return `${lead}${quote}${url}${quote}`;
      rememberImageSource(rewritten, { url: plain, destination: plain });
      return `${lead}${quote}${escaped ? rewritten.replace(/&/g, "&amp;") : rewritten}${quote}`;
    },
  );
}

/**
 * Mind map images are base64 PNGs the backend embeds into the summary
 * markdown as `![思维导图](mindmap:data:image/png;base64,...)` (the editor
 * repairs the bogus scheme, the alt survives). Everything else — recording
 * mark photos, pasted screenshots — must not open the mind map dialog.
 */
export function isMindMapImage(img: HTMLImageElement): boolean {
  const alt = img.getAttribute("alt") ?? "";
  if (/导图|mind\s*map/i.test(alt)) return true;
  const src = img.getAttribute("src") ?? "";
  return /^mindmap:/i.test(src);
}

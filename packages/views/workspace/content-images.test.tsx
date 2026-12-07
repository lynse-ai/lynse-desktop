/* @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup } from "@testing-library/react";
import {
  applyOssThumbnail,
  hasThumbnailDirective,
  isMindMapImage,
  originalImageUrlFromSrc,
  originalImageSource,
  ossThumbnailUrl,
  prepareContentImageUrl,
  rewriteHtmlImageThumbnails,
  sanitizeContentImageUrls,
  stripContentThumbnailUrls,
  toPublicOssUrl,
  wireThumbnailFallbacks,
} from "./content-images";

// Shape the backend bakes into stored summaries: an angle-wrapped, presigned
// OSS URL with a response-header override on the end. Key and signature are
// fake; layout, param order and the long-expired Expires are real.
const MARK_IMAGE =
  "https://dting-02.oss-cn-shenzhen.aliyuncs.com/dev/source/markimage/1993855667662958593/2147d2c0337e425981410fac73e42ec5.jpg";
const PRESIGNED_MARK_IMAGE = `${MARK_IMAGE}?Expires=1796609028&OSSAccessKeyId=LTAI5tPUzVnFAvnCZB7BaiNi&Signature=kdxRw3KrgxKjcRGFdEYog0oWaoo%3D&response-content-disposition=attachment%3Bfilename%3D2147d2c0337e425981410fac73e42ec5.jpg`;
const MARK_IMAGE_THUMBNAIL = `${MARK_IMAGE}?x-oss-process=image/resize,w_720`;

const futurePresign = (base: string) =>
  `${base}?Expires=${Math.floor(Date.now() / 1000) + 3600}&OSSAccessKeyId=k&Signature=s`;

afterEach(cleanup);

describe("ossThumbnailUrl", () => {
  it("appends the resize directive to plain OSS URLs", () => {
    expect(ossThumbnailUrl("https://bucket.oss-cn-shenzhen.aliyuncs.com/marks/a.jpg")).toBe(
      "https://bucket.oss-cn-shenzhen.aliyuncs.com/marks/a.jpg?x-oss-process=image/resize,w_720",
    );
  });

  it("joins with & when the URL already has query params", () => {
    expect(ossThumbnailUrl("https://cdn.example.com/a.png?v=2")).toBe(
      "https://cdn.example.com/a.png?v=2&x-oss-process=image/resize,w_720",
    );
  });

  it("honors a custom width", () => {
    expect(ossThumbnailUrl("https://bucket.oss.example.com/a.jpg", 320)).toContain("w_320");
  });

  it("puts the directive before a fragment", () => {
    expect(ossThumbnailUrl("https://bucket.oss.example.com/a.jpg#top")).toBe(
      "https://bucket.oss.example.com/a.jpg?x-oss-process=image/resize,w_720#top",
    );
  });

  it("returns null for non-http sources", () => {
    expect(ossThumbnailUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(ossThumbnailUrl("blob:https://app/a")).toBeNull();
    expect(ossThumbnailUrl("/api/business/file/x.png")).toBeNull();
  });

  it("returns null when a process directive already exists", () => {
    expect(ossThumbnailUrl("https://bucket.oss.example.com/a.jpg?x-oss-process=image/resize,w_100")).toBeNull();
  });

  it("never appends to a presigned URL — the extra param breaks the signature", () => {
    expect(ossThumbnailUrl(PRESIGNED_MARK_IMAGE)).toBeNull();
    expect(ossThumbnailUrl("https://bucket.oss.example.com/a.jpg?x-oss-date=d&x-oss-expires=60&x-oss-credential=c&x-oss-signature=s")).toBeNull();
    expect(ossThumbnailUrl("https://files.example.com/a.jpg?X-Amz-Date=d&X-Amz-Credential=c&X-Amz-Signature=s")).toBeNull();
  });
});

describe("toPublicOssUrl", () => {
  it("strips the presign and the response-header override from the backend's URL", () => {
    expect(toPublicOssUrl(PRESIGNED_MARK_IMAGE)).toBe(MARK_IMAGE);
  });

  it("keeps unrelated query params", () => {
    const signed = `${MARK_IMAGE}?v=2&Expires=${Math.floor(Date.now() / 1000) + 3600}&OSSAccessKeyId=k&Signature=s`;
    expect(toPublicOssUrl(signed)).toBe(`${MARK_IMAGE}?v=2`);
  });

  it("strips a still-valid presign too — the bucket is public and presigns expire", () => {
    expect(toPublicOssUrl(futurePresign(MARK_IMAGE))).toBe(MARK_IMAGE);
  });

  it("handles the V4 presign param set", () => {
    expect(
      toPublicOssUrl(`${MARK_IMAGE}?x-oss-date=20261207T000000Z&x-oss-expires=600&x-oss-signature-version=OSS4-HMAC-SHA256&x-oss-credential=k&x-oss-signature=s`),
    ).toBe(MARK_IMAGE);
  });

  it("leaves plain URLs, non-OSS presigns, and bare Expires alone", () => {
    expect(toPublicOssUrl(MARK_IMAGE)).toBeNull();
    expect(toPublicOssUrl("https://files.example.com/a.jpg?X-Amz-Date=d&X-Amz-Credential=c&X-Amz-Signature=s")).toBeNull();
    expect(toPublicOssUrl(`${MARK_IMAGE}?Expires=1796609028`)).toBeNull();
    expect(toPublicOssUrl("/api/business/file/mark/image/x.jpg")).toBeNull();
  });
});

describe("prepareContentImageUrl", () => {
  it("presigned OSS URL → public thumbnail", () => {
    expect(prepareContentImageUrl(PRESIGNED_MARK_IMAGE)).toBe(MARK_IMAGE_THUMBNAIL);
  });

  it("plain URL → thumbnail", () => {
    expect(prepareContentImageUrl(MARK_IMAGE)).toBe(MARK_IMAGE_THUMBNAIL);
  });

  it("leaves non-OSS presigns and non-http sources untouched", () => {
    expect(prepareContentImageUrl("https://files.example.com/a.jpg?X-Amz-Signature=s")).toBeNull();
    expect(prepareContentImageUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(prepareContentImageUrl("")).toBeNull();
  });
});

describe("originalImageUrlFromSrc", () => {
  it("derives the directive-free URL from a thumbnail", () => {
    expect(originalImageUrlFromSrc(MARK_IMAGE_THUMBNAIL)).toBe(MARK_IMAGE);
    expect(originalImageUrlFromSrc("https://bucket.oss.example.com/a.jpg?v=2&x-oss-process=image/resize,w_720")).toBe(
      "https://bucket.oss.example.com/a.jpg?v=2",
    );
  });

  it("returns null for non-thumbnail sources", () => {
    expect(originalImageUrlFromSrc(MARK_IMAGE)).toBeNull();
    expect(originalImageUrlFromSrc("blob:https://app/uuid")).toBeNull();
    expect(originalImageUrlFromSrc("data:image/png;base64,AA")).toBeNull();
  });

  it("hasThumbnailDirective detects processed URLs", () => {
    expect(hasThumbnailDirective("https://x/a.jpg?x-oss-process=image/resize,w_1")).toBe(true);
    expect(hasThumbnailDirective("https://x/a.jpg")).toBe(false);
  });
});

describe("sanitizeContentImageUrls", () => {
  it("rewrites OSS image targets to thumbnails before rendering", () => {
    const md = `前文\n\n![标记图片 —](${MARK_IMAGE})\n\n后文`;
    expect(sanitizeContentImageUrls(md)).toBe(`前文\n\n![标记图片 —](${MARK_IMAGE_THUMBNAIL})\n\n后文`);
  });

  it("turns the backend's angle-wrapped presigned target into a public thumbnail", () => {
    expect(sanitizeContentImageUrls(`![标记图片 —](<${PRESIGNED_MARK_IMAGE}>)`)).toBe(
      `![标记图片 —](${MARK_IMAGE_THUMBNAIL})`,
    );
  });

  it("leaves data URIs, relative paths, and non-OSS presigned URLs untouched", () => {
    const s3 = "https://files.example.com/a.jpg?X-Amz-Signature=s";
    const md = ["![导图](mindmap:data:image/png;base64,AA AA)", "![local](/api/business/file/x.png)", `![ext](<${s3}>)`].join("\n");
    const out = sanitizeContentImageUrls(md);
    expect(out).toContain("](data:image/png;base64,AAAA)");
    expect(out).toContain("](/api/business/file/x.png)");
    expect(out).toContain(`](<${s3}>)`);
  });

  it("only ever emits bare thumbnail targets", () => {
    const out = sanitizeContentImageUrls(`![标记图片 —](<${PRESIGNED_MARK_IMAGE}>)`);
    expect(out).not.toContain("<");
    expect(out).not.toMatch(/signature|ossaccesskeyid|expires=|response-/i);
  });
});

describe("stripContentThumbnailUrls", () => {
  it("hands the editor output back with the URLs the summary was written with", () => {
    const stored = `前文\n\n![标记图片 —](<${PRESIGNED_MARK_IMAGE}>)\n\n后文`;
    expect(stripContentThumbnailUrls(sanitizeContentImageUrls(stored))).toBe(stored);
  });

  it("round-trips plain targets as well", () => {
    const md = `![photo](${MARK_IMAGE}) 正文 ![p2](https://bucket.oss.example.com/m/p2.png)`;
    expect(stripContentThumbnailUrls(sanitizeContentImageUrls(md))).toBe(md);
  });

  it("drops the directive from thumbnails it cannot account for", () => {
    expect(stripContentThumbnailUrls("![a](https://bucket.oss.example.com/a.jpg?x-oss-process=image/resize,w_720)")).toBe(
      "![a](https://bucket.oss.example.com/a.jpg)",
    );
    expect(stripContentThumbnailUrls("![a](https://bucket.oss.example.com/a.jpg?v=2&x-oss-process=image/resize,w_720)")).toBe(
      "![a](https://bucket.oss.example.com/a.jpg?v=2)",
    );
  });

  it("leaves non-image text, presigned URLs and data URIs alone", () => {
    const md = `普通文本 (x-oss-process 不在图里) ![d](data:image/png;base64,AA) ![s](<${PRESIGNED_MARK_IMAGE}>)`;
    expect(stripContentThumbnailUrls(md)).toBe(md);
  });
});

describe("rewriteHtmlImageThumbnails", () => {
  it("rewrites src attributes on <img> tags, both quote styles", () => {
    const html = `<p>x</p><img alt="m" src="${MARK_IMAGE}"><img src='https://bucket.oss.example.com/b.png'>`;
    const out = rewriteHtmlImageThumbnails(html);
    expect(out).toContain(`src="${MARK_IMAGE_THUMBNAIL}"`);
    expect(out).toContain("src='https://bucket.oss.example.com/b.png?x-oss-process=image/resize,w_720'");
  });

  it("turns the backend's presigned src into a public thumbnail", () => {
    expect(rewriteHtmlImageThumbnails(`<img src="${PRESIGNED_MARK_IMAGE}">`)).toBe(`<img src="${MARK_IMAGE_THUMBNAIL}">`);
  });

  it("decodes HTML-escaped ampersands and keeps them escaped", () => {
    const escaped = PRESIGNED_MARK_IMAGE.replace(/&/g, "&amp;");
    expect(rewriteHtmlImageThumbnails(`<img src="${escaped}">`)).toBe(
      `<img src="${MARK_IMAGE_THUMBNAIL.replace(/&/g, "&amp;")}">`,
    );
  });

  it("leaves relative srcs, non-OSS presigned srcs, and non-img markup untouched", () => {
    const html = `<img src="/api/x.png"><img src="https://files.example.com/s.jpg?X-Amz-Signature=z"><a href="${MARK_IMAGE}">link</a>`;
    expect(rewriteHtmlImageThumbnails(html)).toBe(html);
  });
});

describe("applyOssThumbnail", () => {
  it("rewrites src to the thumbnail and restores the original on error", () => {
    const img = document.createElement("img");
    img.src = MARK_IMAGE;
    expect(applyOssThumbnail(img, MARK_IMAGE)).toBe(true);
    expect(img.src).toBe(MARK_IMAGE_THUMBNAIL);
    img.dispatchEvent(new Event("error"));
    expect(img.src).toBe(MARK_IMAGE);
    // Past the fallback the img is never processed again.
    expect(applyOssThumbnail(img, MARK_IMAGE)).toBe(false);
    expect(img.src).toBe(MARK_IMAGE);
  });

  it("wires the fallback for srcs the pre-render rewrite already thumbnailable", () => {
    // Register the real original the way the markdown rewrite does.
    sanitizeContentImageUrls(`![标记图片 —](<${PRESIGNED_MARK_IMAGE}>)`);
    const img = document.createElement("img");
    img.src = MARK_IMAGE_THUMBNAIL;
    expect(applyOssThumbnail(img, MARK_IMAGE_THUMBNAIL)).toBe(true);
    expect(img.src).toBe(MARK_IMAGE_THUMBNAIL);
    img.dispatchEvent(new Event("error"));
    expect(img.src).toBe(PRESIGNED_MARK_IMAGE);
  });

  it("leaves sources that cannot take the directive alone", () => {
    const img = document.createElement("img");
    img.src = "data:image/png;base64,AAAA";
    expect(applyOssThumbnail(img, img.src)).toBe(false);
    expect(img.src).toBe("data:image/png;base64,AAAA");
  });
});

describe("originalImageSource", () => {
  it("returns the URL a rewritten src came from when known, else the directive-free URL", () => {
    sanitizeContentImageUrls(`![标记图片 —](<${PRESIGNED_MARK_IMAGE}>)`);
    expect(originalImageSource(MARK_IMAGE_THUMBNAIL)).toBe(PRESIGNED_MARK_IMAGE);
    expect(originalImageSource("https://bucket.oss.example.com/a.jpg?x-oss-process=image/resize,w_720")).toBe(
      "https://bucket.oss.example.com/a.jpg",
    );
  });
});

describe("wireThumbnailFallbacks", () => {
  it("wires pre-rewritten thumbnails and skips everything else", () => {
    sanitizeContentImageUrls(`![标记图片 —](<${PRESIGNED_MARK_IMAGE}>)`);
    const root = document.createElement("div");
    root.innerHTML = `<img src="${MARK_IMAGE_THUMBNAIL}"><img src="/api/x.png"><img src="data:image/png;base64,AA">`;
    wireThumbnailFallbacks(root);
    const [thumb, ...rest] = [...root.querySelectorAll("img")];
    thumb!.dispatchEvent(new Event("error"));
    expect(thumb!.src).toBe(PRESIGNED_MARK_IMAGE);
    for (const img of rest) {
      img.dispatchEvent(new Event("error"));
      expect(img.src).not.toBe(PRESIGNED_MARK_IMAGE);
    }
  });
});

describe("isMindMapImage", () => {
  it("matches the backend mind map PNG by alt text", () => {
    const img = document.createElement("img");
    img.src = "data:image/png;base64,AAAA";
    img.alt = "思维导图";
    expect(isMindMapImage(img)).toBe(true);
  });

  it("matches the bogus mindmap: scheme before editor repair", () => {
    const img = document.createElement("img");
    img.src = "mindmap:data:image/png;base64,AAAA";
    expect(isMindMapImage(img)).toBe(true);
  });

  it("does not match recording mark photos or other content images", () => {
    const img = document.createElement("img");
    img.src = MARK_IMAGE_THUMBNAIL;
    img.alt = "标记图片 —";
    expect(isMindMapImage(img)).toBe(false);

    img.alt = "";
    img.src = "blob:https://app/uuid";
    expect(isMindMapImage(img)).toBe(false);
  });
});

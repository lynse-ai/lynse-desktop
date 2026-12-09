// @vitest-environment jsdom
import { render, waitFor } from "@testing-library/react";
import { serializerCtx, editorViewCtx } from "@milkdown/kit/core";
import { expect, it, vi } from "vitest";
import { stripContentThumbnailUrls } from "./content-images";
import { SummaryMarkdownEditor } from "./summary-editor";

it("highlights recording notes and renders the embedded image without losing the saved Markdown", async () => {
  const note = "> <mark>Route &amp; handover</mark> · 00:02:05";
  const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jr1sAAAAASUVORK5CYII=";
  const ready = vi.fn();
  const { container } = render(
    <SummaryMarkdownEditor content={"## Routes\n\n" + note + "\n\n![Map](" + image + ")"} onEditorReady={ready} />,
  );
  await waitFor(() => {
    expect(container.querySelector("mark")?.textContent).toBe("Route & handover");
    expect(container.querySelector("img")?.getAttribute("src")).toBe(image);
  });
  const editor = ready.mock.lastCall?.[0];
  const markdown = editor.action((ctx: import("@milkdown/kit/ctx").Ctx) =>
    ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc));
  expect(markdown).toContain("<mark>");
  expect(markdown).toContain("</mark>");
  expect(markdown).toContain("](" + image + ")");
});

it("renders the backend's presigned mark photo as a public thumbnail and keeps the saved Markdown intact", async () => {
  // Exactly what the server stores: angle-wrapped, ~30-minute presign, and a
  // response-header override that OSS rejects on anonymous requests.
  const object = "https://dting-02.oss-cn-shenzhen.aliyuncs.com/dev/source/markimage/1993855667662958593/2147d2c0337e425981410fac73e42ec5.jpg";
  const destination =
    "<" + object +
    "?Expires=1796609028&OSSAccessKeyId=LTAI5tPUzVnFAvnCZB7BaiNi&Signature=kdxRw3KrgxKjcRGFdEYog0oWaoo%3D" +
    "&response-content-disposition=attachment%3Bfilename%3D2147d2c0337e425981410fac73e42ec5.jpg>";
  const ready = vi.fn();
  const { container } = render(
    <SummaryMarkdownEditor content={"## 小节\n\n![标记图片 —](" + destination + ")\n\n正文"} onEditorReady={ready} />,
  );
  await waitFor(() => {
    // The <img> is born pointing at the thumbnail: the original is never requested.
    expect(container.querySelector("img")?.getAttribute("src")).toBe(object + "?x-oss-process=image/resize,w_720");
  });
  const editor = ready.mock.lastCall?.[0];
  const markdown = editor.action((ctx: import("@milkdown/kit/ctx").Ctx) =>
    ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc));
  expect(stripContentThumbnailUrls(markdown)).toContain("![标记图片 —](" + destination + ")");
});

/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HtmlPreviewWindow } from "./html-preview-window";

const REPORT_HTML = "<html><head><title>周报</title></head><body><h1>ignored</h1></body></html>";

function setBridge(bridge: unknown): void {
  (window as Window & { desktopAPI?: unknown }).desktopAPI = bridge;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  delete (window as Window & { desktopAPI?: unknown }).desktopAPI;
});

describe("HtmlPreviewWindow", () => {
  it("renders the pushed report in a sandboxed iframe (allow-scripts only, no same-origin)", async () => {
    setBridge({
      htmlPreview: { payload: vi.fn().mockResolvedValue({ title: "周报", html: REPORT_HTML }) },
    });
    render(<HtmlPreviewWindow />);

    const frame = await screen.findByTestId("html-preview-frame");
    // AI-generated HTML is untrusted content: scripts run in an opaque
    // origin — storage/cookies and this app's DOM stay out of reach, and
    // popups plus top navigation are blocked by the sandbox default.
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.getAttribute("srcdoc")).toBe(REPORT_HTML);
    // The header carries the report title, not the generic filename.
    expect(screen.getByText("周报")).toBeTruthy();
    expect(screen.queryByText("summary.html")).toBeNull();
  });

  it("saves the report through the desktop bridge under the report's own name", async () => {
    const bytes = new TextEncoder().encode(REPORT_HTML);
    const saveBytes = vi.fn().mockResolvedValue({ path: "/Users/me/Downloads/周报.html" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob([REPORT_HTML], { type: "text/html" }),
      arrayBuffer: async () => bytes.buffer,
    }));
    vi.stubGlobal("URL", Object.assign(URL, {
      createObjectURL: vi.fn(() => "blob:mock-body"),
      revokeObjectURL: vi.fn(),
    }));
    setBridge({
      htmlPreview: { payload: vi.fn().mockResolvedValue({ title: "周报", html: REPORT_HTML }) },
      attachment: { saveBytes },
    });
    render(<HtmlPreviewWindow />);

    fireEvent.click(await screen.findByTestId("html-preview-download"));
    await waitFor(() =>
      expect(saveBytes).toHaveBeenCalledWith(expect.any(Array), "周报.html"),
    );
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  it("shows the empty state when the host has no payload", async () => {
    setBridge({ htmlPreview: { payload: vi.fn().mockResolvedValue(null) } });
    render(<HtmlPreviewWindow />);

    // The window bootstraps i18n itself, so the copy is resolved (default
    // locale en in the test environment), not the raw key.
    expect(
      await screen.findByText("Content not loaded — close this window and try again"),
    ).toBeTruthy();
    expect(screen.queryByTestId("html-preview-frame")).toBeNull();
    expect(screen.queryByTestId("html-preview-download")).toBeNull();
  });
});

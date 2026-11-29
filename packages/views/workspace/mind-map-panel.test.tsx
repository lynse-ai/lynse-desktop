/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MindMapPanel } from "./mind-map-panel";

vi.mock("@lynse/core/i18n/react", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const getWithParams = vi.fn();
const localGet = vi.fn();

vi.mock("@lynse/core/api", () => ({
  api: () => ({
    getWithParams,
  }),
}));

vi.mock("./local-transcription", () => ({
  getDesktopLocalTranscriptionApi: () => ({
    get: localGet,
  }),
}));

afterEach(() => {
  cleanup();
  getWithParams.mockReset();
  localGet.mockReset();
});

function renderPanel(props: Partial<Parameters<typeof MindMapPanel>[0]> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MindMapPanel fileId="srv-1" isLocal={false} {...props} />
    </QueryClientProvider>,
  );
}

describe("MindMapPanel", () => {
  it("embeds the pipeline document in a sandboxed iframe", async () => {
    getWithParams.mockResolvedValue({ fileId: "srv-1", mindMapText: "<html><body>mind map</body></html>" });
    renderPanel();
    await waitFor(() => {
      const frame = screen.getByTitle("workspace.mindmap") as HTMLIFrameElement;
      expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
      expect(frame.getAttribute("srcdoc")).toContain("mind map");
    });
    expect(getWithParams).toHaveBeenCalledWith(
      "/api/business/file/mindMap/get",
      { fileId: "srv-1", teamId: undefined },
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it("resolves a local recording's uploaded cloud file before fetching", async () => {
    localGet.mockResolvedValue({ id: "local-1", cloudFileId: "srv-9" });
    getWithParams.mockResolvedValue({ mindMapText: "<html></html>" });
    renderPanel({ fileId: "local-1", isLocal: true });
    await waitFor(() => {
      expect(getWithParams).toHaveBeenCalled();
    });
    expect(getWithParams.mock.calls[0]?.[1]?.fileId).toBe("srv-9");
  });

  it("shows the local hint when the recording was never uploaded", async () => {
    localGet.mockResolvedValue({ id: "local-1", cloudFileId: undefined });
    renderPanel({ fileId: "local-1", isLocal: true });
    await waitFor(() => {
      expect(screen.getByText("workspace.mindmap_local_hint")).toBeTruthy();
    });
    expect(getWithParams).not.toHaveBeenCalled();
  });

  it("falls back to the empty state with retry when the pipeline has no data", async () => {
    getWithParams.mockRejectedValue(new Error("error.task_running"));
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText("workspace.mindmap_empty")).toBeTruthy();
    });
    // The server's i18n key is not user-facing copy — the generic hint wins.
    expect(screen.getByText("workspace.mindmap_empty_hint")).toBeTruthy();
    expect(screen.getByRole("button", { name: "workspace.mindmap_retry" })).toBeTruthy();

    getWithParams.mockResolvedValue({ mindMapText: "<html><body>late</body></html>" });
    fireEvent.click(screen.getByRole("button", { name: "workspace.mindmap_retry" }));
    await waitFor(() => {
      expect((screen.getByTitle("workspace.mindmap") as HTMLIFrameElement).getAttribute("srcdoc")).toContain("late");
    });
  });

  it("surfaces user-facing server wording as the empty-state hint", async () => {
    getWithParams.mockRejectedValue(new Error("任务正在处理中，请稍后"));
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText("任务正在处理中，请稍后")).toBeTruthy();
    });
  });
});

/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MindMapPanel } from "./mind-map-panel";

vi.mock("@lynse/core/i18n/react", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const createMock = vi.fn((..._args: unknown[]) => ({
  setData: vi.fn(),
  fit: vi.fn(),
  destroy: vi.fn(),
  handleClick: vi.fn(),
}));

vi.mock("markmap-lib", () => ({
  Transformer: class {
    transform(markdown: string) {
      return { root: { content: markdown, children: [] } };
    }
  },
}));

vi.mock("markmap-view", () => ({
  Markmap: {
    create: (...args: unknown[]) => createMock(...args),
  },
}));

afterEach(() => {
  cleanup();
  createMock.mockClear();
});

describe("MindMapPanel", () => {
  it("shows the empty state when the note has no markdown", () => {
    render(<MindMapPanel markdown={null} />);
    expect(screen.getByText("workspace.mindmap_empty")).toBeTruthy();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("renders markdown payloads as an interactive markmap", () => {
    render(<MindMapPanel markdown="# 预算" />);
    expect(screen.getByTestId("mind-map-markmap")).toBeTruthy();
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock.mock.calls[0]?.[2]).toMatchObject({ content: "# 预算" });
  });

  it("keeps full HTML documents in the sandboxed iframe", () => {
    render(<MindMapPanel markdown="<html><body>map</body></html>" />);
    const frame = screen.getByTitle("workspace.mindmap") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.getAttribute("srcdoc")).toContain("map");
    expect(createMock).not.toHaveBeenCalled();
  });
});

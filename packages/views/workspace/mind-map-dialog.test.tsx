/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MindMapDialog } from "./mind-map-dialog";

vi.mock("@lynse/core/i18n/react", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

vi.mock("./mind-map-panel", () => ({
  MindMapPanel: ({ markdown }: { markdown: string | null }) => (
    <div data-testid="mind-map-panel">{markdown ?? ""}</div>
  ),
}));

afterEach(() => cleanup());

function renderDialog(props: Partial<Parameters<typeof MindMapDialog>[0]> = {}) {
  const onClose = vi.fn();
  const view = render(<MindMapDialog markdown="# 预算" onClose={onClose} {...props} />);
  return { onClose, view };
}

describe("MindMapDialog", () => {
  it("renders nothing when closed", () => {
    renderDialog({ markdown: null });
    expect(screen.queryByTestId("mind-map-dialog")).toBeNull();
  });

  it("renders the note markdown through the mind map panel", () => {
    renderDialog();
    expect(screen.getByTestId("mind-map-panel")).toBeTruthy();
    expect(screen.getByTestId("mind-map-panel").textContent).toBe("# 预算");
  });

  it("closes on backdrop click and on Escape", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { onClose } = renderDialog();
    vi.setSystemTime(500);
    fireEvent.click(screen.getByTestId("mind-map-dialog"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("ignores backdrop clicks right after opening (double-click guard)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { onClose } = renderDialog();
    vi.setSystemTime(100);
    fireEvent.click(screen.getByTestId("mind-map-dialog"));
    expect(onClose).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThinkingBlock, ToolActivity, TurnStatusRow } from "./chat-reasoning";

vi.mock("@lynse/core/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params && Object.keys(params).length > 0 ? `${key} ${JSON.stringify(params)}` : key,
  }),
}));

afterEach(cleanup);

describe("T3 Code-style WorkLog and ThinkingBlock", () => {
  it("renders target summaries instead of bare tool names and toggles expandable details", () => {
    render(
      <ToolActivity
        tools={[
          {
            id: "t1",
            name: "read",
            kindHint: "read",
            state: "done",
            summary: "views/chat/page.tsx",
            input: '{"file_path":"/repo/packages/views/chat/page.tsx"}',
            output: "1: export function ChatPage() {}",
            durationMs: 1200,
          },
          {
            id: "t2",
            name: "bash",
            kindHint: "execute",
            state: "running",
            summary: "pnpm test",
            startedAt: Date.now(),
          },
        ]}
      />,
    );

    expect(screen.getByText("views/chat/page.tsx")).toBeTruthy();
    expect(screen.getByText("pnpm test")).toBeTruthy();
    expect(screen.getByText("1.2s")).toBeTruthy();
    expect(screen.queryByText("chat.tool_input")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /views\/chat\/page\.tsx/ }));
    expect(screen.getByText("chat.tool_input")).toBeTruthy();
    expect(screen.getByText("1: export function ChatPage() {}")).toBeTruthy();
  });

  it("auto-folds settled turns into a summary bar and expands on click", () => {
    const tools = Array.from({ length: 4 }, (_, i) => ({
      id: `t-${i}`,
      name: "bash",
      state: "done" as const,
      summary: `echo step-${i}`,
    }));
    render(
      <ToolActivity
        tools={tools}
        settled
        startedAt={1_000}
        completedAt={15_000}
      />,
    );

    const toggle = screen.getByRole("button", { expanded: false });
    expect(toggle.textContent).toContain("chat.worked_for");
    expect(toggle.textContent).toContain("chat.work_summary");
    expect(screen.queryByText("echo step-0")).toBeNull();

    fireEvent.click(toggle);
    expect(screen.getByText("echo step-0")).toBeTruthy();
    expect(screen.getByText("echo step-3")).toBeTruthy();
  });

  it("surfaces stopped turn status and elapsed time", () => {
    render(<TurnStatusRow active={false} startedAt={1_000} completedAt={9_000} stopped />);
    expect(screen.getByText(/chat\.stopped_after/)).toBeTruthy();
  });

  it("shows a folded preview snippet for reasoning and skips whitespace-only traces", () => {
    const { container } = render(<ThinkingBlock text={"   \n "} active={false} />);
    expect(container.firstChild).toBeNull();

    render(<ThinkingBlock text={"First check\nrecent meetings"} active={false} />);
    expect(screen.getByText(/First check recent meetings/)).toBeTruthy();
  });
});

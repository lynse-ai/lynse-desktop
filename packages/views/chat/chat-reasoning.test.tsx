/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  AssistantWorkTimeline,
  ThinkingBlock,
  ToolActivity,
  TurnStatusRow,
  resolveReasoningStreamingSummary,
} from "./chat-reasoning";

vi.mock("@lynse/core/i18n/react", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params && Object.keys(params).length > 0 ? `${key} ${JSON.stringify(params)}` : key,
  }),
}));

afterEach(cleanup);

describe("ZCode + T3 Code WorkLog and ThinkingBlock", () => {
  it("renders multiple running tools as one collapsed rolling row and expands on click", () => {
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

    // Collapsed by default while running: shows the currently active step in one line.
    expect(screen.getByText("pnpm test")).toBeTruthy();
    expect(screen.queryByText("views/chat/page.tsx")).toBeNull();

    // Expanding reveals all steps; clicking a row reveals input/output details.
    fireEvent.click(screen.getByRole("button", { expanded: false }));
    expect(screen.getByText("views/chat/page.tsx")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /views\/chat\/page\.tsx/ }));
    expect(screen.getByText("chat.tool_input")).toBeTruthy();
    expect(screen.getByText("1: export function ChatPage() {}")).toBeTruthy();
  });

  it("renders a single running tool directly without an extra group wrapper", () => {
    render(
      <ToolActivity
        tools={[
          {
            id: "t1",
            name: "read",
            kindHint: "read",
            state: "running",
            summary: "会议纪要",
            input: '{"id":"m1"}',
          },
        ]}
      />,
    );

    expect(screen.getByText("chat.tool_running_read")).toBeTruthy();
    expect(screen.getByText("会议纪要")).toBeTruthy();
  });

  it("auto-folds settled turns into a semantic summary bar and expands on click", () => {
    const tools = [
      { id: "t-0", name: "read", kindHint: "read", state: "done" as const, summary: "note-a" },
      { id: "t-1", name: "search", kindHint: "search", state: "done" as const, summary: "q1" },
      { id: "t-2", name: "bash", kindHint: "execute", state: "done" as const, summary: "echo step-2" },
    ];
    render(
      <ToolActivity
        tools={tools}
        settled
        startedAt={1_000}
        completedAt={15_000}
      />,
    );

    const toggle = screen.getByRole("button", { expanded: false });
    expect(toggle.textContent).toContain("chat.work_group_explore");
    expect(toggle.textContent).toContain("chat.work_group_run_one");
    expect(toggle.textContent).toContain("chat.worked_for");
    expect(screen.queryByText("echo step-2")).toBeNull();

    fireEvent.click(toggle);
    expect(screen.getByText("note-a")).toBeTruthy();
    expect(screen.getByText("echo step-2")).toBeTruthy();
  });

  it("unifies thinking and tool calls into a single collapsible WorkLog group", () => {
    const start = Date.now();
    const { rerender } = render(
      <AssistantWorkTimeline
        thinking="先检索相关会议"
        thinkingActive={false}
        thinkingDurationMs={2400}
        tools={[
          { id: "t1", name: "search_meetings", state: "running", summary: "Q3 规划会", startedAt: start },
        ]}
        settled={false}
        startedAt={start}
      />,
    );

    // While live, the single group row tracks the running tool.
    expect(screen.getByText("Q3 规划会")).toBeTruthy();
    expect(screen.queryByText("先检索相关会议")).toBeNull();

    // Settled: folds into one semantic line covering both thought and tool work.
    rerender(
      <AssistantWorkTimeline
        thinking="先检索相关会议"
        thinkingActive={false}
        thinkingDurationMs={2400}
        tools={[
          { id: "t1", name: "search_meetings", state: "done", summary: "Q3 规划会" },
        ]}
        settled
        startedAt={start}
        completedAt={start + 6_000}
      />,
    );

    const summaryToggle = screen.getByRole("button", { expanded: false });
    expect(summaryToggle.textContent).toContain("chat.work_group_thought");
    expect(summaryToggle.textContent).toContain("chat.work_group_explore_one");

    fireEvent.click(summaryToggle);
    expect(screen.getByText("Q3 规划会")).toBeTruthy();
    // Nested ThinkingBlock can be expanded independently inside the group.
    fireEvent.click(screen.getByRole("button", { name: /chat\.thought_process/ }));
    expect(screen.getByText("先检索相关会议")).toBeTruthy();
  });

  it("surfaces stopped turn status and elapsed time", () => {
    render(<TurnStatusRow active={false} startedAt={1_000} completedAt={9_000} stopped />);
    expect(screen.getByText(/chat\.stopped_after/)).toBeTruthy();
  });

  it("keeps streaming reasoning collapsed with a clean single-line summary and expands on click", () => {
    const { container } = render(<ThinkingBlock text={"   \n "} active={false} />);
    expect(container.firstChild).toBeNull();

    expect(resolveReasoningStreamingSummary("## First\n- **Check recent meetings**")).toEqual({
      key: "1",
      text: "Check recent meetings",
    });

    render(<ThinkingBlock text={"First line\n**Checking recent meetings**"} active startedAt={Date.now()} />);
    const trigger = screen.getByRole("button", { name: "chat.thinking_active" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Checking recent meetings")).toBeTruthy();

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/First line/)).toBeTruthy();
  });
});

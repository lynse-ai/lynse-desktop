/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ChatPage } from "./page";
import { setEdition } from "@lynse/core/config";

const chat = vi.hoisted(() => ({
  ready: true,
  messages: [] as Array<Record<string, unknown>>,
  isLoading: false,
  conversations: [] as Array<Record<string, unknown>>,
  activeConversationId: null as string | null,
  activeAssistant: "lynse" as "lynse" | "workbuddy",
  workingConversationIds: [] as string[],
  unreadCount: 0,
  sendMessage: vi.fn(),
  clearMessages: vi.fn(),
  selectConversation: vi.fn(),
  stopStreaming: vi.fn(),
  pendingConfirm: null,
  answerConfirm: vi.fn(),
  dismissConfirm: vi.fn(),
  setActiveAssistant: vi.fn(),
}));

const mentionData = vi.hoisted(() => ({
  notes: [] as Array<Record<string, unknown>>,
  folders: [] as Array<Record<string, unknown>>,
}));

const uploadMock = vi.hoisted(() => ({
  uploadFileToOSS: vi.fn(),
}));

const insertConclusionMock = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
}));

const fileApiMock = vi.hoisted(() => ({
  fetchFileDetail: vi.fn(),
}));

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("../workspace/hooks/use-chat", () => ({
  useChat: () => chat,
}));

// Server quick prompts default to off in page tests (no auth store): the
// built-in chips under test are the fallback the hook yields. Tests that
// exercise the passthrough flip `recommendationsMock.data` to server data.
const recommendationsMock = vi.hoisted(() => ({
  data: null as Array<{ slotNo: number; title: string; content: string }> | null,
}));
vi.mock("../workspace/hooks/use-chat-recommendations", () => ({
  useChatRecommendations: () => recommendationsMock.data,
}));

vi.mock("../workspace/hooks/use-files", () => ({
  useNotes: () => ({ data: mentionData.notes }),
  uploadFileToOSS: uploadMock.uploadFileToOSS,
  useInsertConclusion: () => insertConclusionMock,
  fetchFileDetail: fileApiMock.fetchFileDetail,
}));

// Keep every other sonner export (Toaster etc.) intact — only the imperative
// toast calls are asserted.
vi.mock("sonner", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  toast: toastMock,
}));

vi.mock("../workspace/hooks/use-folders", () => ({
  useFolders: () => ({ data: mentionData.folders }),
}));

vi.mock("@lynse/core/i18n/react", () => ({
  // Echo interpolated params so tests can assert what values a string was
  // rendered with, not just which key fired.
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params && Object.keys(params).length > 0 ? `${key} ${JSON.stringify(params)}` : key,
  }),
}));

// The page pulls `push` from the shared navigation context, which no test
// provides — hand it a recorder so renders never throw.
vi.mock("../navigation", () => ({
  useNavigation: () => ({ push: vi.fn() }),
}));

vi.mock("@lynse/ui/markdown", () => ({
  StreamingMarkdown: ({ content }: { content: string }) => <div>{content}</div>,
}));

// The page registers the history toggle into the unified app title bar;
// render the registered middle-toggle as a real button so the history test
// can still click it by its label.
vi.mock("../layout/app-title-bar", () => ({
  TitleBarSlot: (props: {
    actions?: React.ReactNode;
    middleToggle?: {
      collapsed: boolean;
      onToggle: () => void;
      label?: string;
      controls?: string;
      triggerRef?: React.Ref<HTMLButtonElement>;
    };
  }) => (
    <div>
      {props.actions}
      {props.middleToggle && (
        <button
          ref={props.middleToggle.triggerRef}
          type="button"
          onClick={props.middleToggle.onToggle}
          aria-label={props.middleToggle.label}
          aria-expanded={!props.middleToggle.collapsed}
          aria-controls={props.middleToggle.controls}
        />
      )}
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  chat.isLoading = false;
  chat.messages = [];
  chat.conversations = [];
  chat.activeConversationId = null;
  chat.activeAssistant = "lynse";
  chat.sendMessage.mockClear();
  chat.clearMessages.mockClear();
  chat.selectConversation.mockClear();
  chat.stopStreaming.mockClear();
  chat.setActiveAssistant.mockClear();
  mentionData.notes = [];
  mentionData.folders = [];
  recommendationsMock.data = null;
  uploadMock.uploadFileToOSS.mockReset();
  insertConclusionMock.mutateAsync.mockReset();
  insertConclusionMock.mutateAsync.mockResolvedValue("conclusion-1");
  fileApiMock.fetchFileDetail.mockReset();
  fileApiMock.fetchFileDetail.mockResolvedValue({
    id: "note-1",
    originalFilename: "产品评审",
    createdAt: "",
    updatedAt: "",
  });
  toastMock.success.mockClear();
  toastMock.error.mockClear();
});

describe("ChatPage", () => {
  it("opens the default email app only when the user clicks the support address", () => {
    const openExternal = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("desktopAPI", { openExternal });
    chat.messages = [{
      id: "support-reply",
      role: "assistant",
      content: "Please email Lynse Support using the address below.",
      timestamp: Date.now(),
      humanSupportLink: { url: "mailto:support@lynse.ai", label: "support@lynse.ai" },
    }];
    render(<ChatPage />);

    const link = screen.getByRole("link", { name: "support@lynse.ai" });
    expect(link.getAttribute("href")).toBe("mailto:support@lynse.ai");
    expect(link.hasAttribute("target")).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();
    fireEvent.click(link);
    expect(openExternal).toHaveBeenCalledExactlyOnceWith("mailto:support@lynse.ai");
  });

  it("leaves the web support email link available to the browser", () => {
    chat.messages = [{
      id: "support-reply",
      role: "assistant",
      content: "Please email Lynse Support using the address below.",
      timestamp: Date.now(),
      humanSupportLink: { url: "mailto:support@lynse.ai" },
    }];
    render(<ChatPage />);

    const link = screen.getByRole("link", { name: "support@lynse.ai" });
    expect(link.getAttribute("href")).toBe("mailto:support@lynse.ai");
    expect(link.hasAttribute("target")).toBe(false);
  });

  it("copies the support email automatically when desktop mail launch fails", async () => {
    const openExternal = vi.fn().mockRejectedValue(new Error("no mail client"));
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("desktopAPI", { openExternal });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    chat.messages = [{
      id: "support-reply",
      role: "assistant",
      content: "Please email Lynse Support using the address below.",
      timestamp: Date.now(),
      humanSupportLink: { url: "mailto:support@lynse.ai", label: "support@lynse.ai" },
    }];
    render(<ChatPage />);

    fireEvent.click(screen.getByRole("link", { name: "support@lynse.ai" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("support@lynse.ai");
      expect(toastMock.error).toHaveBeenCalledWith('chat.open_support_email_copied {"email":"support@lynse.ai"}');
    });
  });

  it("hands waiting feedback over to reasoning and retires it when the turn finishes", () => {
    const message = { id: "a1", role: "assistant", content: "", timestamp: Date.now() };
    chat.messages = [message];
    chat.isLoading = true;
    const view = render(<ChatPage />);
    expect(screen.getByRole("status").textContent).toBe("chat.thinking_active");

    chat.messages = [{ ...message, thinking: "Checking the meeting context", thinkingActive: true }];
    view.rerender(<ChatPage />);
    expect(screen.queryByRole("status")).toBeNull();
    // ZCode/T3 behavior: stays collapsed in a single live line while streaming and expands on click.
    const trigger = screen.getByRole("button", { name: "chat.thinking_active" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Checking the meeting context")).toBeTruthy();
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    chat.messages = [{ ...message, content: "The decision is confirmed.", thinking: "Checking the meeting context", thinkingActive: false, thinkingDurationMs: 2_000 }];
    chat.isLoading = false;
    view.rerender(<ChatPage />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: /chat\.thought_process/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("The decision is confirmed.")).toBeTruthy();
  });

  it("pauses waiting feedback for an unanswered confirmation and resumes after the choice", () => {
    const message = {
      id: "a1", role: "assistant", content: "", timestamp: Date.now(),
      confirm: { question: "Save this note?", options: [{ label: "Save", value: "save" }] },
    };
    chat.messages = [message];
    chat.isLoading = true;
    const view = render(<ChatPage />);
    expect(screen.getByText("Save this note?")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();

    chat.messages = [{ ...message, confirm: { ...message.confirm, resolvedChoice: "save" } }];
    view.rerender(<ChatPage />);
    expect(screen.getByRole("status").textContent).toBe("chat.thinking_active");
  });

  it("shows a single live WorkLog row while running and folds into a semantic summary when answered", () => {
    const start = Date.now();
    chat.messages = [{
      id: "a1",
      role: "assistant",
      content: "",
      timestamp: start,
      toolUses: [
        { id: "t1", name: "read", kindHint: "read", state: "done", summary: "views/chat/page.tsx" },
        { id: "t2", name: "bash", kindHint: "execute", state: "running", summary: "pnpm test", startedAt: start },
      ],
    }];
    chat.isLoading = true;
    const view = render(<ChatPage />);
    // Live multi-step group renders one rolling row tracking the active tool, with no duplicate status pill.
    expect(screen.getByText("pnpm test")).toBeTruthy();
    expect(screen.queryByText("views/chat/page.tsx")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();

    chat.messages = [{
      id: "a1",
      role: "assistant",
      content: "All checks passed.",
      timestamp: start,
      completedAt: start + 12_000,
      toolUses: [
        { id: "t1", name: "read", kindHint: "read", state: "done", summary: "views/chat/page.tsx" },
        { id: "t2", name: "bash", kindHint: "execute", state: "done", summary: "pnpm test" },
      ],
    }];
    chat.isLoading = false;
    view.rerender(<ChatPage />);
    expect(screen.getByText("All checks passed.")).toBeTruthy();
    expect(screen.queryByText("views/chat/page.tsx")).toBeNull();
    const workToggle = screen.getByRole("button", { name: /chat\.work_group_explore_one/ });
    expect(workToggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("sends the message through the shared AI chat hook", () => {
    render(<ChatPage />);

    const input = screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.change(input, { target: { value: "  summarize my meetings  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(chat.sendMessage).toHaveBeenCalledWith("summarize my meetings");
    expect((input as HTMLInputElement).value).toBe("");
  });

  it("fills the composer with a suggested prompt instead of sending it", () => {
    render(<ChatPage />);

    fireEvent.click(screen.getByText("chat.suggestion_summary"));

    expect(chat.sendMessage).not.toHaveBeenCalled();
    const input = screen.getByPlaceholderText("chat.page_placeholder");
    expect((input as HTMLTextAreaElement).value).toBe("chat.prompt_summary");
  });

  it("attaches skill:// shortcuts for skill-backed server chips and leaves plain chips untouched", () => {
    // Ops-configured recommendations that map to a built-in lynclaw skill
    // attach a `[Label](skill://slug)` shortcut on send even when the server
    // payload is bare text; plain prompts (e.g. translate/rewrite) send verbatim.
    recommendationsMock.data = [
      { slotNo: 1, title: "帮我生成周报", content: "请把我本周的会议和笔记整理成一份周报" },
      { slotNo: 2, title: "生成图文总结", content: "[图文总结](skill://lynse-visual-summary) 请生成图文卡片" },
      { slotNo: 3, title: "帮我整理分组", content: "把尚未归类的会议自动整理分组" },
      { slotNo: 4, title: "把要点翻译成英文", content: "请把上述内容中的要点翻译成英文" },
    ];
    const { container } = render(<ChatPage />);

    // Inferred skill chip: composer shows clean body, badge shows title,
    // and send attaches `[帮我生成周报](skill://lynse-report)`.
    fireEvent.click(screen.getByText("帮我生成周报"));
    expect(chat.sendMessage).not.toHaveBeenCalled();
    const input = screen.getByPlaceholderText("chat.page_placeholder");
    expect((input as HTMLTextAreaElement).value).toBe("请把我本周的会议和笔记整理成一份周报");
    // Badge + chip render the same title (two spans).
    expect(screen.getAllByText("帮我生成周报")).toHaveLength(2);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(chat.sendMessage).toHaveBeenCalledWith(
      "[帮我生成周报](skill://lynse-report) 请把我本周的会议和笔记整理成一份周报",
    );

    // Folder-organizer server chip attaches `skill://lynse-meeting-organizer`.
    fireEvent.click(screen.getByText("帮我整理分组"));
    fireEvent.keyDown(screen.getByPlaceholderText("chat.page_placeholder"), { key: "Enter" });
    expect(chat.sendMessage).toHaveBeenCalledWith(
      "[帮我整理分组](skill://lynse-meeting-organizer) 把尚未归类的会议自动整理分组",
    );

    // Non-skill server chip sends verbatim — no `skill://` marker prefix.
    fireEvent.click(screen.getByText("把要点翻译成英文"));
    fireEvent.keyDown(screen.getByPlaceholderText("chat.page_placeholder"), { key: "Enter" });
    expect(chat.sendMessage).toHaveBeenCalledWith("请把上述内容中的要点翻译成英文");

    // Explicit skill chip renders the marker's label + preview body; query by
    // the unique body span.
    fireEvent.click(screen.getByText("请生成图文卡片", { selector: "span" }).closest("button")!);
    expect((screen.getByPlaceholderText("chat.page_placeholder") as HTMLTextAreaElement).value).toBe(
      "请生成图文卡片",
    );
    expect(screen.getAllByText("图文总结").length).toBeGreaterThanOrEqual(2);

    // Explicit skill-chip send: the marker is re-attached ahead of the body.
    fireEvent.keyDown(screen.getByPlaceholderText("chat.page_placeholder"), { key: "Enter" });
    expect(chat.sendMessage).toHaveBeenCalledWith(
      "[图文总结](skill://lynse-visual-summary) 请生成图文卡片",
    );

    // Icons: bare server chips derive from their own words (周报 → document);
    // explicit skill chips keep the fixed Layers glyph.
    const chipIcon = (label: string) =>
      screen
        .getByText(label, { selector: "span" })
        .closest("button")
        ?.querySelector("svg")
        ?.getAttribute("class") ?? "";
    expect(chipIcon("帮我生成周报")).toContain("lucide-file-text");
    expect(chipIcon("请生成图文卡片")).toContain("lucide-layers");
    expect(container.querySelector(".lucide-sparkles")).toBeNull();
  });

  it("derives each server chip's icon from its own topic", () => {
    recommendationsMock.data = [
      { slotNo: 1, title: "生成 HTML 报告", content: "生成一份 HTML 格式的报告" },
      { slotNo: 2, title: "查找关键节奏行动项", content: "找出所有关键决策和行动项" },
      { slotNo: 3, title: "帮我整理分组", content: "把知识库内容整理分组" },
      { slotNo: 4, title: "查日程", content: "看看我下周的安排" },
      // Legacy shape: content degenerated into a copy of the title — still
      // accent-styled (the look is uniform), and the composer gets the
      // content on click either way.
      { slotNo: 5, title: "纯标题", content: "纯标题" },
    ];
    render(<ChatPage />);

    const chipIcon = (label: string) =>
      screen.getByText(label).closest("button")?.querySelector("svg")?.getAttribute("class") ?? "";
    // HTML 报告 says 报告 too, but the html keyword wins with ScrollText.
    expect(chipIcon("生成 HTML 报告")).toContain("lucide-scroll-text");
    expect(chipIcon("查找关键节奏行动项")).toContain("lucide-list-checks");
    expect(chipIcon("帮我整理分组")).toContain("lucide-layers");
    expect(chipIcon("查日程")).toContain("lucide-calendar-days");

    // Server chips are title-only: accent icon (topic-derived) with a plain
    // title — no prompt preview trails the title.
    for (const label of ["生成 HTML 报告", "查找关键节奏行动项", "帮我整理分组", "查日程", "纯标题"]) {
      expect(chipIcon(label)).toContain("text-primary");
      const title = screen.getByText(label, { selector: "span" });
      expect(title.className).not.toContain("text-primary");
      expect(title.closest("button")?.querySelectorAll("span")).toHaveLength(1);
    }
    // The full prompts stay behind the click, never rendered on the chip.
    expect(screen.queryByText("生成一份 HTML 格式的报告")).toBeNull();
  });

  it("does not send when Shift+Enter is pressed", () => {
    render(<ChatPage />);

    const input = screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.change(input, { target: { value: "first line" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });

    expect(chat.sendMessage).not.toHaveBeenCalled();
    expect((input as HTMLTextAreaElement).value).toBe("first line");
  });

  it("keeps history hidden until its icon is clicked, then opens a saved conversation", () => {
    chat.conversations = [
      {
        id: "conversation-1",
        title: "8 月会议",
        messages: [],
        provider: "cloud",
        createdAt: 1,
        updatedAt: 2,
      },
    ];
    render(<ChatPage />);

    expect(screen.queryByRole("complementary", { name: "chat.history" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "chat.history" }));
    fireEvent.click(screen.getByText("8 月会议"));

    expect(chat.selectConversation).toHaveBeenCalledWith("conversation-1");
    chat.conversations = [];
  });

  it("keeps the composer and draft through history updates and returns focus on Escape", () => {
    chat.conversations = [{ id: "conversation-1", title: "Saved meeting", messages: [], provider: "cloud", createdAt: 1, updatedAt: 2 }];
    const view = render(<ChatPage />);
    const input = screen.getByPlaceholderText("chat.page_placeholder") as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: "Draft to keep" } });
    const toggle = screen.getByRole("button", { name: "chat.history" });
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "chat.close" })).toBe(document.activeElement);
    chat.conversations = [...chat.conversations, { id: "conversation-2", title: "Updated in background", messages: [], provider: "cloud", createdAt: 2, updatedAt: 3 }];
    view.rerender(<ChatPage />);
    expect(screen.getByText("Updated in background")).toBeTruthy();
    expect(screen.getByPlaceholderText("chat.page_placeholder")).toBe(input);
    expect(input.value).toBe("Draft to keep");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(toggle).toBe(document.activeElement);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(input.value).toBe("Draft to keep");
  });

  it("references a note via @ and sends its id as fileIds", () => {
    mentionData.notes = [
      { id: "note-1", type: "file", title: "产品评审", createdAt: "2026-01-02", updatedAt: "" },
      { id: "note-2", type: "file", title: "周会纪要", createdAt: "2026-01-01", updatedAt: "" },
    ];
    render(<ChatPage />);

    const input = screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.change(input, { target: { value: "总结 @产" } });

    const option = screen.getByRole("option", { name: /产品评审/ });
    fireEvent.click(option);

    expect((input as HTMLTextAreaElement).value).toBe("总结 @产品评审 ");
    fireEvent.keyDown(input, { key: "Enter" });

    expect(chat.sendMessage).toHaveBeenCalledWith("总结 @产品评审", ["note-1"], true, undefined);
    expect((input as HTMLTextAreaElement).value).toBe("");
  });

  it("references a group via # and sends the group's member note ids", () => {
    mentionData.notes = [
      { id: "n1", type: "file", title: "A", createdAt: "", folderId: "f1" },
      { id: "n2", type: "file", title: "B", createdAt: "", folderId: "f1" },
      { id: "n3", type: "file", title: "C", createdAt: "", folderId: "f2" },
    ];
    mentionData.folders = [{ id: "f1", folderName: "工作" }, { id: "f2", folderName: "生活" }];
    render(<ChatPage />);

    const input = screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.change(input, { target: { value: "梳理 #工" } });

    fireEvent.click(screen.getByRole("option", { name: /工作/ }));
    fireEvent.keyDown(input, { key: "Enter" });

    expect(chat.sendMessage).toHaveBeenCalledWith("梳理 #工作", ["n1", "n2"], true, undefined);
  });

  it("keyboard-navigates the @ list with arrow keys and picks with Enter", () => {
    mentionData.notes = [
      { id: "note-1", type: "file", title: "Alpha", createdAt: "", updatedAt: "" },
      { id: "note-2", type: "file", title: "Beta", createdAt: "", updatedAt: "" },
    ];
    render(<ChatPage />);

    const input = screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.change(input, { target: { value: "@" } });

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect((input as HTMLTextAreaElement).value).toBe("@Beta ");
    expect(chat.sendMessage).not.toHaveBeenCalled();
  });

  it("closes the @ picker with Escape and sends normally", () => {
    mentionData.notes = [
      { id: "note-1", type: "file", title: "Alpha", createdAt: "", updatedAt: "" },
    ];
    render(<ChatPage />);

    const input = screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.change(input, { target: { value: "@" } });
    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.queryByRole("option")).toBeNull();
    expect(chat.sendMessage).toHaveBeenCalledWith("@");
  });

  it("hides the attachment entry (upload not implemented yet) and offers the mic placeholder", () => {
    render(<ChatPage />);

    // The "+" upload button is deliberately hidden until upload ships; the
    // composer shows only the mic placeholder next to it.
    expect(screen.queryByRole("button", { name: "chat.attach_files" })).toBeNull();
    expect(screen.getByRole("button", { name: "chat.microphone" })).toBeTruthy();
  });

  it("offers insert-into-notes for single-file turns and files the reply via the conclusion API", async () => {
    mentionData.notes = [
      { id: "note-1", type: "file", title: "产品评审", createdAt: "", updatedAt: "", teamId: "team-9" },
    ];
    chat.messages = [
      { id: "u1", role: "user", content: "总结 @产品评审", timestamp: 1, fileIds: ["note-1"] },
      { id: "a1", role: "assistant", content: "# 会议纪要\n\n一、明确排期", timestamp: 2 },
    ];
    render(<ChatPage />);

    fireEvent.click(screen.getByRole("button", { name: "chat.insert_to_note" }));

    await waitFor(() =>
      expect(insertConclusionMock.mutateAsync).toHaveBeenCalledWith({
        fileId: "note-1",
        teamId: "team-9",
        conclusionText: "# 会议纪要\n\n一、明确排期",
      }),
    );
    expect(toastMock.success).toHaveBeenCalledWith(
      'chat.inserted_to_note_title {"title":"产品评审"}',
    );
  });

  it("names the note generically when the target file has no title", async () => {
    mentionData.notes = [
      { id: "note-1", type: "file", title: "产品评审", createdAt: "", updatedAt: "" },
    ];
    chat.messages = [
      { id: "u1", role: "user", content: "总结 @产品评审", timestamp: 1, fileIds: ["note-1"] },
      { id: "a1", role: "assistant", content: "纪要", timestamp: 2 },
    ];
    fileApiMock.fetchFileDetail.mockResolvedValue({ id: "note-1", createdAt: "", updatedAt: "" });
    render(<ChatPage />);

    fireEvent.click(screen.getByRole("button", { name: "chat.insert_to_note" }));

    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith("chat.inserted_to_note"));
  });

  it("refuses to insert when the target note does not exist on the signed-in server", async () => {
    mentionData.notes = [
      { id: "note-1", type: "file", title: "产品评审", createdAt: "", updatedAt: "" },
    ];
    chat.messages = [
      { id: "u1", role: "user", content: "总结 @产品评审", timestamp: 1, fileIds: ["note-1"] },
      { id: "a1", role: "assistant", content: "纪要", timestamp: 2 },
    ];
    // File ids are per-environment: a mention from another server resolves to
    // `{ code: 200, data: null }` here.
    fileApiMock.fetchFileDetail.mockResolvedValue(null);
    render(<ChatPage />);

    fireEvent.click(screen.getByRole("button", { name: "chat.insert_to_note" }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith("chat.insert_target_missing"));
    expect(insertConclusionMock.mutateAsync).not.toHaveBeenCalled();
  });

  it("hides insert-into-notes when the turn referenced several files", () => {
    chat.messages = [
      { id: "u2", role: "user", content: "对比", timestamp: 1, fileIds: ["n1", "n2"] },
      { id: "a2", role: "assistant", content: "对比结果…", timestamp: 2 },
    ];
    render(<ChatPage />);

    expect(screen.queryByRole("button", { name: "chat.insert_to_note" })).toBeNull();
  });

  it("omits the model picker from the composer", () => {
    setEdition("cn");
    render(<ChatPage />);
    expect(screen.queryByRole("button", { name: "chat.model_picker_label" })).toBeNull();
  });

  it("shows the assistant segmented pill in the CN empty state and hides WorkBuddy in intl", () => {
    setEdition("cn");
    const { rerender } = render(<ChatPage />);
    const switcher = screen.getByRole("group", { name: "chat.switch_assistant" });
    expect(switcher).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "chat.assistant_workbuddy" }));
    expect(chat.setActiveAssistant).toHaveBeenCalledWith("workbuddy");

    setEdition("intl");
    chat.activeAssistant = "workbuddy";
    rerender(<ChatPage />);
    expect(screen.queryByRole("group", { name: "chat.switch_assistant" })).toBeNull();
    expect(chat.setActiveAssistant).toHaveBeenCalledWith("lynse");
  });
});

describe("ChatPage image input", () => {
  const data = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGZkAAAAASUVORK5CYII=";
  function png() { return new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], "context.png", {type:"image/png"}); }
  it("previews selected images and sends pixels separately from meeting IDs", async () => {
    const {container} = render(<ChatPage />);
    fireEvent.change(container.querySelector('input[type="file"]')!, {target:{files:[png()]}});
    await waitFor(() => expect(screen.getByAltText("context.png")).toBeTruthy());
    const input = screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.change(input,{target:{value:"结合刚才的内容解释这张图"}});
    fireEvent.keyDown(input,{key:"Enter"});
    expect(chat.sendMessage).toHaveBeenCalledWith("结合刚才的内容解释这张图", undefined, false,
      [expect.objectContaining({type:"image",inputAttachment:true})], {images:[`data:image/png;base64,${data}`]});
    expect(uploadMock.uploadFileToOSS).not.toHaveBeenCalled();
    expect(screen.queryByAltText("context.png")).toBeNull();
  });
  it("accepts pasted images and supports image-only turns", async () => {
    render(<ChatPage />);
    const input=screen.getByPlaceholderText("chat.page_placeholder");
    fireEvent.paste(input,{clipboardData:{items:[{kind:"file",type:"image/png",getAsFile:png}]}});
    await waitFor(() => expect(screen.getByAltText("context.png")).toBeTruthy());
    fireEvent.keyDown(input,{key:"Enter"});
    expect(chat.sendMessage.mock.calls[0]?.[4]).toEqual({images:[`data:image/png;base64,${data}`]});
    expect(chat.sendMessage.mock.calls[0]?.[0]).toBeTruthy();
  });
  it("removes an image before sending and rejects disguised files", async () => {
    const {container}=render(<ChatPage />);
    const picker=container.querySelector('input[type="file"]')!;
    fireEvent.change(picker,{target:{files:[png()]}});
    await waitFor(() => expect(screen.getByAltText("context.png")).toBeTruthy());
    fireEvent.click(screen.getByRole("button",{name:/Remove attachment:|移除附件:/}));
    expect(screen.queryByAltText("context.png")).toBeNull();
    fireEvent.change(picker,{target:{files:[new File(["bad"],"fake.png",{type:"image/png"})]}});
    await waitFor(() => expect(toastMock.error).toHaveBeenCalled());
    expect(chat.sendMessage).not.toHaveBeenCalled();
  });
});

it("sends selected documents as evidence, independently of meeting IDs", async () => {
  const {container}=render(<ChatPage />);
  const file=new File(["# Context\nSynthetic finding"],"context.md",{type:"text/markdown"});
  fireEvent.change(container.querySelectorAll('input[type="file"]')[1]!,{target:{files:[file]}});
  await waitFor(()=>expect(screen.getByText("context.md")).toBeTruthy());
  const input=screen.getByPlaceholderText("chat.page_placeholder");
  fireEvent.change(input,{target:{value:"结合上文比较"}});
  fireEvent.keyDown(input,{key:"Enter"});
  expect(chat.sendMessage).toHaveBeenCalledWith("结合上文比较",undefined,false,
    [expect.objectContaining({name:"context.md",type:"file"})],
    {documents:[expect.objectContaining({name:"context.md",dataUrl:expect.stringContaining("base64,")})]});
  expect(uploadMock.uploadFileToOSS).not.toHaveBeenCalled();
});

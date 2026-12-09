/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { ChatMessageFeedback } from "./chat-message-feedback";

const feedbackApi = vi.hoisted(() => ({
  submitChatScore: vi.fn(),
  deleteChatScore: vi.fn(),
}));

const store = vi.hoisted(() => ({
  setMessageFeedback: vi.fn(),
}));

vi.mock("@lynse/core/api", () => feedbackApi);

vi.mock("../workspace/hooks/use-chat-store", () => ({
  useChatStore: (selector: (state: typeof store) => unknown) => selector(store),
}));

vi.mock("@lynse/core/i18n/react", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("sonner", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  toast: { success: vi.fn(), error: vi.fn() },
}));

afterEach(() => {
  cleanup();
  feedbackApi.submitChatScore.mockReset();
  feedbackApi.deleteChatScore.mockReset();
  store.setMessageFeedback.mockReset();
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});

describe("ChatMessageFeedback", () => {
  it("renders nothing until the turn has a trace id", () => {
    const { container } = render(<ChatMessageFeedback messageId="m1" />);
    expect(container.firstChild).toBeNull();
  });

  it("submits a like score and stores the returned score id", async () => {
    feedbackApi.submitChatScore.mockResolvedValue({ scoreId: "user-feedback-tr_1" });
    render(<ChatMessageFeedback messageId="m1" traceId="tr_1" />);

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_like" }));

    await waitFor(() => {
      expect(feedbackApi.submitChatScore).toHaveBeenCalledWith({
        traceId: "tr_1",
        value: 1,
        comment: undefined,
        scoreId: undefined,
        messageId: "m1",
      });
    });
    expect(store.setMessageFeedback).toHaveBeenCalledWith("m1", {
      value: 1,
      scoreId: "user-feedback-tr_1",
      comment: undefined,
    });
  });

  it("immediately records dislike (0) on click, then updates tags and comment on submit", async () => {
    feedbackApi.submitChatScore.mockResolvedValue({ scoreId: "user-feedback-tr_1" });
    const { rerender } = render(<ChatMessageFeedback messageId="m1" traceId="tr_1" />);

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_dislike" }));

    // Immediate score write on dislike click
    await waitFor(() => {
      expect(feedbackApi.submitChatScore).toHaveBeenCalledWith({
        traceId: "tr_1",
        value: 0,
        comment: undefined,
        scoreId: undefined,
        messageId: "m1",
      });
    });

    // Simulate store prop update while popover remains open
    rerender(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        feedback={{ value: 0, scoreId: "user-feedback-tr_1" }}
      />,
    );

    const tag1 = await screen.findByRole("button", { name: "chat.feedback_tag_inaccurate" });
    const tag2 = screen.getByRole("button", { name: "chat.feedback_tag_verbose" });
    fireEvent.click(tag1);
    fireEvent.click(tag2);
    expect(tag1.getAttribute("aria-pressed")).toBe("true");
    expect(tag2.getAttribute("aria-pressed")).toBe("true");

    fireEvent.change(screen.getByPlaceholderText("chat.feedback_comment_placeholder"), {
      target: { value: "Missed the attachment" },
    });
    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_submit" }));

    await waitFor(() => {
      expect(feedbackApi.submitChatScore).toHaveBeenLastCalledWith({
        traceId: "tr_1",
        value: 0,
        tags: ["chat.feedback_tag_inaccurate", "chat.feedback_tag_verbose"],
        comment: "Missed the attachment",
        scoreId: "user-feedback-tr_1",
        messageId: "m1",
      });
    });
    expect(toast.success).toHaveBeenCalledWith("chat.feedback_submitted");
    expect(store.setMessageFeedback).toHaveBeenLastCalledWith("m1", {
      value: 0,
      scoreId: "user-feedback-tr_1",
      tags: ["chat.feedback_tag_inaccurate", "chat.feedback_tag_verbose"],
      comment: "Missed the attachment",
    });
  });

  it("removes the score when the active like or dislike button is clicked again", async () => {
    feedbackApi.deleteChatScore.mockResolvedValue(undefined);
    const { rerender } = render(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        feedback={{ value: 1, scoreId: "score-1" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_remove" }));
    await waitFor(() => {
      expect(feedbackApi.deleteChatScore).toHaveBeenCalledWith("score-1");
    });
    expect(store.setMessageFeedback).toHaveBeenCalledWith("m1", undefined);

    feedbackApi.deleteChatScore.mockClear();
    rerender(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        feedback={{ value: 0, scoreId: "score-2" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_remove" }));
    await waitFor(() => {
      expect(feedbackApi.deleteChatScore).toHaveBeenCalledWith("score-2");
    });
  });

  it("renders icon-only buttons aligned to the toolbar in default and compact modes", () => {
    const { rerender } = render(<ChatMessageFeedback messageId="m1" traceId="tr_1" />);
    const likeBtn = screen.getByRole("button", { name: "chat.feedback_like" });
    const dislikeBtn = screen.getByRole("button", { name: "chat.feedback_dislike" });

    expect(likeBtn.textContent).toBe("");
    expect(dislikeBtn.textContent).toBe("");
    expect(likeBtn.className).toContain("inline-flex");
    expect(likeBtn.className).toContain("size-7");
    expect(dislikeBtn.className).toContain("inline-flex");
    expect(dislikeBtn.className).toContain("size-7");

    rerender(<ChatMessageFeedback messageId="m1" traceId="tr_1" compact />);
    expect(screen.getByRole("button", { name: "chat.feedback_like" }).className).toContain("size-5");
    expect(screen.getByRole("button", { name: "chat.feedback_dislike" }).className).toContain("size-5");
  });

  it("applies active tone without conflicting muted text class", () => {
    render(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        feedback={{ value: 1, scoreId: "score-1" }}
      />,
    );
    const activeBtn = screen.getByRole("button", { name: "chat.feedback_remove" });
    expect(activeBtn.className).toContain("text-primary");
    expect(activeBtn.className).not.toContain("text-muted-foreground");
  });

  it("replaces the previous score when switching from like to dislike and from dislike to like", async () => {
    feedbackApi.submitChatScore.mockResolvedValue({ scoreId: "user-feedback-tr_1" });
    const { rerender } = render(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        feedback={{ value: 1, scoreId: "score-1" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_dislike" }));
    await waitFor(() => {
      expect(feedbackApi.submitChatScore).toHaveBeenCalledWith(
        expect.objectContaining({ value: 0, scoreId: "score-1" }),
      );
    });
    expect(feedbackApi.deleteChatScore).not.toHaveBeenCalled();

    rerender(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        feedback={{ value: 0, scoreId: "user-feedback-tr_1" }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_like" }));
    await waitFor(() => {
      expect(feedbackApi.submitChatScore).toHaveBeenLastCalledWith(
        expect.objectContaining({ value: 1, scoreId: "user-feedback-tr_1" }),
      );
    });
  });

  it("triggers onRegenerate from the dislike panel when provided", async () => {
    feedbackApi.submitChatScore.mockResolvedValue({ scoreId: "user-feedback-tr_1" });
    const onRegenerate = vi.fn();
    render(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        onRegenerate={onRegenerate}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_dislike" }));
    const regenBtn = await screen.findByRole("button", { name: "chat.feedback_regenerate" });
    fireEvent.click(regenBtn);

    expect(onRegenerate).toHaveBeenCalledTimes(1);
  });
});

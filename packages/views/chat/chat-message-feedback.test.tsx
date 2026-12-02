/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
});

describe("ChatMessageFeedback", () => {
  it("renders nothing until the turn has a trace id", () => {
    const { container } = render(<ChatMessageFeedback messageId="m1" />);
    expect(container.firstChild).toBeNull();
  });

  it("submits a like score and stores the returned score id", async () => {
    feedbackApi.submitChatScore.mockResolvedValue({ scoreId: "score-1" });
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
      scoreId: "score-1",
      comment: undefined,
    });
  });

  it("sends the optional comment with a thumbs down", async () => {
    feedbackApi.submitChatScore.mockResolvedValue({ scoreId: "score-2" });
    render(<ChatMessageFeedback messageId="m1" traceId="tr_1" />);

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_dislike" }));
    fireEvent.change(await screen.findByPlaceholderText("chat.feedback_comment_placeholder"), {
      target: { value: "Missed the attachment" },
    });
    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_submit" }));

    await waitFor(() => {
      expect(feedbackApi.submitChatScore).toHaveBeenCalledWith(
        expect.objectContaining({ value: 0, comment: "Missed the attachment" }),
      );
    });
  });

  it("removes the score when the active rating is clicked again", async () => {
    feedbackApi.deleteChatScore.mockResolvedValue(undefined);
    render(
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

  it("replaces the previous score when switching from like to dislike", async () => {
    feedbackApi.submitChatScore.mockResolvedValue({ scoreId: "score-3" });
    render(
      <ChatMessageFeedback
        messageId="m1"
        traceId="tr_1"
        feedback={{ value: 1, scoreId: "score-1" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_dislike" }));
    fireEvent.click(screen.getByRole("button", { name: "chat.feedback_submit" }));

    await waitFor(() => {
      expect(feedbackApi.submitChatScore).toHaveBeenCalledWith(
        expect.objectContaining({ value: 0, scoreId: "score-1" }),
      );
    });
    expect(feedbackApi.deleteChatScore).not.toHaveBeenCalled();
  });
});

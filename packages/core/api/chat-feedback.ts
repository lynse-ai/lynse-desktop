import { api } from "./client";

/**
 * User feedback on one assistant reply, stored as a Langfuse score on the
 * turn's trace. The browser never sees Langfuse credentials: this endpoint is
 * proxied by the assistant backend, which owns the score write.
 */
export interface ChatScoreFeedbackInput {
  traceId: string;
  /** 1 = thumbs up, 0 = thumbs down. */
  value: 1 | 0;
  comment?: string;
  /** Existing score to replace; the backend removes it before writing. */
  scoreId?: string;
  messageId?: string;
}

export interface ChatScoreFeedbackResult {
  scoreId: string;
}

function feedbackBaseUrl(): string | undefined {
  return api().getAgentBaseUrl() ?? undefined;
}

export function submitChatScore(
  input: ChatScoreFeedbackInput,
): Promise<ChatScoreFeedbackResult> {
  return api().post<ChatScoreFeedbackResult>(
    "/api/feedback/chat-score",
    input,
    { baseUrl: feedbackBaseUrl() },
  );
}

export function deleteChatScore(scoreId: string): Promise<void> {
  const query = new URLSearchParams({ scoreId }).toString();
  return api().delete<void>(`/api/feedback/chat-score?${query}`, {
    baseUrl: feedbackBaseUrl(),
  });
}

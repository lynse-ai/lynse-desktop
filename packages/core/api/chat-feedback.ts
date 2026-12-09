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
  /** Optional quick-attribution tags selected on thumbs down. */
  tags?: string[];
  comment?: string;
  /** Existing score to replace; the backend upserts or removes it before writing. */
  scoreId?: string;
  messageId?: string;
}

export interface ChatScoreFeedbackResult {
  success?: boolean;
  scoreId: string;
}

function feedbackRequestOptions() {
  const client = api();
  return {
    baseUrl: client.getAgentBaseUrl() ?? client.getBaseUrl(),
    authScope: "assistant" as const,
    tokenOnly: true,
  };
}

export function submitChatScore(
  input: ChatScoreFeedbackInput,
): Promise<ChatScoreFeedbackResult> {
  return api().post<ChatScoreFeedbackResult>(
    "/api/feedback/chat-score",
    input,
    feedbackRequestOptions(),
  );
}

export function deleteChatScore(scoreId: string): Promise<void> {
  const query = new URLSearchParams({ scoreId }).toString();
  return api().delete<void>(
    `/api/feedback/chat-score?${query}`,
    feedbackRequestOptions(),
  );
}

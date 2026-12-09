import type { ChatAssistant, ChatConversation, ChatMessage, ChatMessageFeedback } from "./types";
import { stripSkillMarker } from "./chat-skill-ref";

const CHAT_HISTORY_STORAGE_PREFIX = "lynse_ai_chat_history_v1";
const ASSISTANT_STORAGE_PREFIX = "lynse_chat_assistant_v1";

export interface StoredChatHistory {
  activeConversationId: string | null;
  conversations: ChatConversation[];
}

function storageKey(userId: string): string {
  return `${CHAT_HISTORY_STORAGE_PREFIX}:${userId}`;
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<ChatMessage>;
  return (
    typeof message.id === "string" &&
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string" &&
    typeof message.timestamp === "number" &&
    (message.traceId === undefined || typeof message.traceId === "string") &&
    (message.feedback === undefined || isMessageFeedback(message.feedback))
  );
}

function isMessageFeedback(value: unknown): value is ChatMessageFeedback {
  if (!value || typeof value !== "object") return false;
  const feedback = value as Partial<ChatMessageFeedback>;
  return (
    (feedback.value === 0 || feedback.value === 1) &&
    (feedback.scoreId === undefined || typeof feedback.scoreId === "string") &&
    (feedback.tags === undefined ||
      (Array.isArray(feedback.tags) && feedback.tags.every((tag) => typeof tag === "string"))) &&
    (feedback.comment === undefined || typeof feedback.comment === "string")
  );
}

function isConversation(value: unknown): value is ChatConversation {
  if (!value || typeof value !== "object") return false;
  const conversation = value as Partial<ChatConversation>;
  return (
    typeof conversation.id === "string" &&
    typeof conversation.title === "string" &&
    (conversation.provider === "cloud" ||
      conversation.provider === "qoder" ||
      conversation.provider === "workbuddy") &&
    typeof conversation.createdAt === "number" &&
    typeof conversation.updatedAt === "number" &&
    Array.isArray(conversation.messages) &&
    conversation.messages.every(isChatMessage) &&
    (conversation.contextFileId === undefined ||
      (typeof conversation.contextFileId === "string" && !!conversation.contextFileId.trim())) &&
    (conversation.workbuddySession === undefined ||
      (conversation.provider === "workbuddy" && conversation.workbuddySession?.mode === "cloud" &&
        (conversation.workbuddySession.taskId === undefined ||
          (typeof conversation.workbuddySession.taskId === "string" && !!conversation.workbuddySession.taskId)))) &&
    (conversation.qoderSession === undefined ||
      (typeof conversation.qoderSession.sessionId === "string" &&
        conversation.qoderSession.sessionId.startsWith("sess_") &&
        typeof conversation.qoderSession.sessionOptionsKey === "string" &&
        (conversation.qoderSession.afterEventId === undefined ||
          typeof conversation.qoderSession.afterEventId === "string")))
  );
}

function messagesForStorage(messages: ChatMessage[]): ChatMessage[] {
  return messages
    .filter((message) => message.role !== "assistant" || !!message.content || !!message.error || !!message.connectionRequests?.length || !!message.attachments?.length || !!message.workbuddyStopReason
      || !!message.confirm && (!message.confirm.workbuddy || message.confirm.resolvedChoice !== undefined))
    // `status` is transient progress; `revealedAt` is the one-shot reveal
    // marker and `thinkingStartedAt` the live elapsed anchor — none belong in
    // persisted history.
    .map(({ status: _status, revealedAt: _revealedAt, thinkingStartedAt: _thinkingStartedAt, ...message }) => ({
      ...message,
      attachments: message.attachments?.map(attachment => attachment.inputAttachment
        ? { id: attachment.id, name: attachment.name, type: attachment.type, inputAttachment: true }
        : attachment),
      // Pending permissions require a live connection; resolved cards are history.
      confirm: message.confirm?.workbuddy && message.confirm.resolvedChoice === undefined ? undefined : message.confirm,
    }));
}

export function conversationTitle(firstMessage: string): string {
  // Skill quick prompts keep their `skill://` marker out of sidebar titles.
  const title = stripSkillMarker(firstMessage).trim().replace(/\s+/g, " ");
  if (!title) return "新对话";
  return title.length > 36 ? `${title.slice(0, 36)}…` : title;
}

/** Persisted chat assistant choice ("小灵助手" vs WorkBuddy), per user. */
export function loadAssistantChoice(userId: string): ChatAssistant {
  if (!userId || typeof window === "undefined") return "lynse";
  try {
    return window.localStorage.getItem(`${ASSISTANT_STORAGE_PREFIX}:${userId}`) ===
      "workbuddy"
      ? "workbuddy"
      : "lynse";
  } catch {
    return "lynse";
  }
}

export function saveAssistantChoice(userId: string, assistant: ChatAssistant): void {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${ASSISTANT_STORAGE_PREFIX}:${userId}`,
      assistant,
    );
  } catch {
    // An unavailable local store must not block the switch.
  }
}

export function loadChatHistory(userId: string): StoredChatHistory {
  if (!userId || typeof window === "undefined") {
    return { activeConversationId: null, conversations: [] };
  }
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return { activeConversationId: null, conversations: [] };
    const parsed = JSON.parse(raw) as Partial<StoredChatHistory>;
    const conversations = Array.isArray(parsed.conversations)
      ? parsed.conversations.filter(isConversation)
      : [];
    const activeConversationId =
      typeof parsed.activeConversationId === "string" &&
      conversations.some((conversation) => conversation.id === parsed.activeConversationId)
        ? parsed.activeConversationId
        : null;
    return { activeConversationId, conversations };
  } catch {
    return { activeConversationId: null, conversations: [] };
  }
}

export function saveChatHistory(userId: string, history: StoredChatHistory): void {
  if (!userId || typeof window === "undefined") return;
  const conversations = history.conversations.map((conversation) => ({
    ...conversation,
    messages: messagesForStorage(conversation.messages),
    workbuddySession: conversation.workbuddySession ? {
      mode: "cloud" as const, taskId: conversation.workbuddySession.taskId,
    } : undefined,
  }));
  try {
    window.localStorage.setItem(
      storageKey(userId),
      JSON.stringify({ activeConversationId: history.activeConversationId, conversations }),
    );
  } catch {
    // A full or unavailable local store must not interrupt an active chat.
  }
}

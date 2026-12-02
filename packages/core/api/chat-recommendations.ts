import { api } from "./client";

/** Backend conversation recommendation chip (`对话推荐语`, AiChatRecommendationVO):
 * an ops-configured quick prompt shown as a chip above the chat composer. */
export interface ChatRecommendationVO {
  /** Fixed display slot, 1-5. */
  slotNo: number;
  /** Chip label, ≤20 characters; absent on pre-v1.3.7 deployments. */
  title: string;
  /** Prompt body dropped into the composer, ≤200 characters. Sourced from
   * the server's `promptContent` when present — the legacy `content` field
   * now carries the short title instead of the prompt on deployments that
   * have migrated (2026-11-30 api-en), so it is only a fallback. */
  content: string;
}

export const RECOMMENDATION_TITLE_LIMIT = 20;
export const RECOMMENDATION_CONTENT_LIMIT = 200;
/** Label fallback for deployments that predate the `title` field: derive a
 * short label from the content itself so the chip still reads as a chip. */
const FALLBACK_LABEL_LENGTH = 12;

function asTrimmedString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Accept the documented number plus numeric strings (loose serializers). */
function asSlotNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return null;
}

/** Ellipsis counts toward the limit, so the result never exceeds `max`. */
function truncateChars(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * Defensive parse of the recommendations list. The payload is ops-authored
 * and version-skewed across deployments, so every entry is treated as
 * untrusted: junk entries and non-positive slots are dropped instead of
 * breaking the chip strip, duplicate slots keep the first arrival, entries
 * are sorted by slot, overlong fields are clamped to the documented limits,
 * and a missing `title` falls back to a content-derived label.
 */
export function normalizeChatRecommendations(raw: unknown): ChatRecommendationVO[] {
  if (!Array.isArray(raw)) return [];
  const bySlot = new Map<number, ChatRecommendationVO>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    // `promptContent` is the real prompt body on migrated deployments where
    // the legacy `content` degenerated into a copy of the title; prefer it,
    // falling back to `content` for pre-migration servers.
    const content = asTrimmedString(record.promptContent) ?? asTrimmedString(record.content);
    if (!content) continue;
    const slotNo = asSlotNumber(record.slotNo);
    if (slotNo === null) continue;
    if (bySlot.has(slotNo)) continue;
    const title = asTrimmedString(record.title) ?? truncateChars(content, FALLBACK_LABEL_LENGTH);
    bySlot.set(slotNo, {
      slotNo,
      title: truncateChars(title, RECOMMENDATION_TITLE_LIMIT),
      content: content.slice(0, RECOMMENDATION_CONTENT_LIMIT),
    });
  }
  return [...bySlot.values()].sort((a, b) => a.slotNo - b.slotNo);
}

/** List the ops-configured chat quick-prompt chips for the signed-in user. */
export async function listChatRecommendations(signal?: AbortSignal): Promise<ChatRecommendationVO[]> {
  const result = await api().get<unknown[]>("/api/business/ai/chat/recommendations", { signal });
  return normalizeChatRecommendations(result);
}

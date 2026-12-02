import { useQuery } from "@tanstack/react-query";
import {
  currentAcceptLanguageTag,
  listChatRecommendations,
  normalizeChatRecommendations,
  type ChatRecommendationVO,
} from "@lynse/core/api";
import { useAuthStore } from "@lynse/core/auth";
import { defaultStorage } from "@lynse/core/platform";

/**
 * Backend-configured quick prompts for the chat composer (`对话推荐语`).
 *
 * The chip strip renders this list verbatim (plan A passthrough); `null`
 * means "no server config in play" and the page falls back to its locale
 * built-ins. The fallback covers every degenerate case: logged out, API
 * failure, or an intentionally empty backend config. The last successful
 * list is mirrored into storage so a launch without a reachable backend
 * still shows the last-known chips instead of the built-ins.
 */

const CACHE_KEY = "lynse_chat_recommendations_cache_v1";

export function readRecommendationsCache(): ChatRecommendationVO[] | null {
  try {
    const raw = defaultStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    // Re-normalize on read: the cache was written clean, but storage may
    // hand back a stale shape after upgrades / manual edits.
    const list = normalizeChatRecommendations(parsed);
    return list.length > 0 ? list : null;
  } catch {
    return null;
  }
}

function writeRecommendationsCache(list: ChatRecommendationVO[]): void {
  try {
    defaultStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {
    // Best-effort mirror; quota errors must never break the chips.
  }
}

export async function fetchRecommendationsWithFallback(
  signal?: AbortSignal,
): Promise<ChatRecommendationVO[] | null> {
  try {
    const list = await listChatRecommendations(signal);
    if (list.length > 0) {
      writeRecommendationsCache(list);
      return list;
    }
    // The backend deliberately returned nothing — treat it as "clear the
    // config" and drop back to the built-ins (and the stale cache).
    return null;
  } catch {
    // Logged out / offline / gateway error: last-good config, else built-ins.
    return readRecommendationsCache();
  }
}

const RECOMMENDATIONS_STALE_TIME_MS = 60 * 60 * 1000;

/** Server quick prompts for the composer strip; null falls back to built-ins. */
export function useChatRecommendations(): ChatRecommendationVO[] | null {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  // TQueryFnData must include null explicitly: the default inference drops
  // it and then rejects both the null queryFn result and the placeholder.
  // The language rides in the key so a UI-language switch refetches the
  // matching server list immediately instead of waiting out staleTime.
  const { data } = useQuery<ChatRecommendationVO[] | null>({
    queryKey: ["chat-recommendations", currentAcceptLanguageTag()],
    queryFn: ({ signal }) => fetchRecommendationsWithFallback(signal),
    enabled: isAuthenticated,
    // The global client pins staleTime to Infinity; ops edits should land
    // within an hour of a remount, so opt back into refreshing here.
    staleTime: RECOMMENDATIONS_STALE_TIME_MS,
    retry: false,
    // While the fetch is in flight, render the last-good server list
    // immediately — without this the composer flashes the locale built-ins
    // for the whole round-trip before the server chips swap in.
    placeholderData: () => readRecommendationsCache(),
  });
  return data ?? null;
}

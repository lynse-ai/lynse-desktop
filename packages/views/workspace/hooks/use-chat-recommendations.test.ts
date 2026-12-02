/* @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatRecommendationVO } from "@lynse/core/api";
import {
  fetchRecommendationsWithFallback,
  readRecommendationsCache,
  useChatRecommendations,
} from "./use-chat-recommendations";

const listChatRecommendationsMock = vi.fn<(signal?: AbortSignal) => Promise<ChatRecommendationVO[]>>();

vi.mock("@lynse/core/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lynse/core/api")>();
  return {
    ...actual,
    listChatRecommendations: (signal?: AbortSignal) => listChatRecommendationsMock(signal),
  };
});

const CACHE_KEY = "lynse_chat_recommendations_cache_v1";
const SERVER_LIST: ChatRecommendationVO[] = [
  { slotNo: 1, title: "会议总结", content: "帮我总结最近的会议" },
];

// The hook reads auth only for the `enabled` flag; fake a signed-in user so
// the query runs in tests.
vi.mock("@lynse/core/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lynse/core/auth")>();
  return {
    ...actual,
    useAuthStore: (selector: (state: { isAuthenticated: boolean }) => unknown) =>
      selector({ isAuthenticated: true }),
  };
});

describe("chat recommendations fallback", () => {
  beforeEach(() => {
    listChatRecommendationsMock.mockReset();
    window.localStorage.removeItem(CACHE_KEY);
  });

  it("returns the server list and mirrors it into storage", async () => {
    listChatRecommendationsMock.mockResolvedValue(SERVER_LIST);

    await expect(fetchRecommendationsWithFallback()).resolves.toEqual(SERVER_LIST);
    expect(JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "null")).toEqual(SERVER_LIST);
  });

  it("returns null for an intentionally empty config without touching the cache", async () => {
    listChatRecommendationsMock.mockResolvedValue([]);

    await expect(fetchRecommendationsWithFallback()).resolves.toBeNull();
    expect(window.localStorage.getItem(CACHE_KEY)).toBeNull();
  });

  it("falls back to the last-good cache when the API fails", async () => {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(SERVER_LIST));
    listChatRecommendationsMock.mockRejectedValue(new Error("offline"));

    await expect(fetchRecommendationsWithFallback()).resolves.toEqual(SERVER_LIST);
  });

  it("returns null when the API fails and nothing was ever cached", async () => {
    listChatRecommendationsMock.mockRejectedValue(new Error("offline"));

    await expect(fetchRecommendationsWithFallback()).resolves.toBeNull();
  });

  it("re-normalizes a stale-shaped cache on read", async () => {
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify([
        { slotNo: 2, title: "保留", content: "好的" },
        { slotNo: 3, content: "" },
        "junk",
      ]),
    );

    expect(readRecommendationsCache()).toEqual([{ slotNo: 2, title: "保留", content: "好的" }]);
  });

  it("returns null for corrupt cache JSON", () => {
    window.localStorage.setItem(CACHE_KEY, "{not json");
    expect(readRecommendationsCache()).toBeNull();
  });
});

describe("useChatRecommendations", () => {
  beforeEach(() => {
    listChatRecommendationsMock.mockReset();
    window.localStorage.removeItem(CACHE_KEY);
  });

  afterEach(() => {
    cleanup();
  });

  function renderProbe(): { current: ChatRecommendationVO[] | null } {
    const probe = { current: null as ChatRecommendationVO[] | null };
    function Probe() {
      probe.current = useChatRecommendations();
      return createElement("div", null, probe.current?.[0]?.title ?? "none");
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(createElement(QueryClientProvider, { client }, createElement(Probe)));
    return probe;
  }

  it("serves the last-good cache as placeholder data while the fetch is in flight", () => {
    // Startup flash regression: without placeholderData the hook returns
    // null until the network answers, so the composer flashes the built-in
    // chips before the server chips swap in.
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(SERVER_LIST));
    listChatRecommendationsMock.mockImplementation(
      () => new Promise<ChatRecommendationVO[]>(() => {}),
    );

    const probe = renderProbe();

    expect(screen.getByText("会议总结")).toBeTruthy();
    expect(probe.current).toEqual(SERVER_LIST);
  });

  it("yields null while loading when nothing was ever cached (first launch)", () => {
    listChatRecommendationsMock.mockImplementation(
      () => new Promise<ChatRecommendationVO[]>(() => {}),
    );

    const probe = renderProbe();

    expect(screen.getByText("none")).toBeTruthy();
    expect(probe.current).toBeNull();
  });
});

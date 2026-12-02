import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClient, ApiError, setApiInstance, setApiTransportMode } from "./client";
import { listChatRecommendations, normalizeChatRecommendations } from "./chat-recommendations";

// client.ts reads the interface language off i18next for Accept-Language;
// pin a mutable language so tests can assert the localized-content header.
const i18nState = vi.hoisted(() => ({
  isInitialized: true,
  resolvedLanguage: "zh-Hans",
  language: "zh-Hans",
  t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
}));
vi.mock("i18next", () => ({ default: i18nState }));

describe("chat recommendations api client", () => {
  let client: ApiClient;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    client = new ApiClient("https://business.invalid");
    client.setToken("test-session-token");
    setApiInstance(client);
    setApiTransportMode("direct");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setApiTransportMode("proxy");
  });

  it("lists recommendations with session token in Authorization header", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 200,
          msg: "操作成功",
          data: [
            { slotNo: 1, title: "会议总结", content: "帮我总结最近的会议" },
            { slotNo: 2, content: "本周待办有哪些" },
          ],
        }),
      ),
    );

    const controller = new AbortController();
    const result = await listChatRecommendations(controller.signal);

    expect(result).toEqual([
      { slotNo: 1, title: "会议总结", content: "帮我总结最近的会议" },
      { slotNo: 2, title: "本周待办有哪些", content: "本周待办有哪些" },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://business.invalid/api/business/ai/chat/recommendations");
    expect(init?.method).toBe("GET");
    expect(init?.headers?.Authorization).toBe("test-session-token");
  });

  it("declares the interface language via Accept-Language", async () => {
    // A fresh Response per call — a Response body can only be read once.
    fetchMock.mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ code: 200, msg: "SUCCESS", data: [] }))),
    );

    // zh-Hans interface → zh-CN tag for the business backend's localized
    // config; switching the interface language switches the request.
    await listChatRecommendations();
    let [, init] = fetchMock.mock.calls.at(-1) ?? [];
    expect(init?.headers?.["Accept-Language"]).toBe("zh-CN");

    i18nState.resolvedLanguage = "en";
    i18nState.language = "en";
    await listChatRecommendations();
    [, init] = fetchMock.mock.calls.at(-1) ?? [];
    expect(init?.headers?.["Accept-Language"]).toBe("en-US");
  });

  it("propagates ApiError from a non-200 envelope code", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ code: 401, msg: "未登录", data: null })),
    );

    await expect(listChatRecommendations()).rejects.toThrowError(ApiError);
  });
});

describe("normalizeChatRecommendations", () => {
  it("returns an empty list for non-array payloads", () => {
    expect(normalizeChatRecommendations(null)).toEqual([]);
    expect(normalizeChatRecommendations({})).toEqual([]);
    expect(normalizeChatRecommendations("nope")).toEqual([]);
  });

  it("drops junk entries: non-objects, empty content, missing/invalid slot", () => {
    expect(
      normalizeChatRecommendations([
        null,
        "junk",
        { slotNo: 1, content: "   " },
        { slotNo: 0, content: "slot must be positive" },
        { slotNo: "abc", content: "bad slot" },
        { content: "no slot at all" },
        { slotNo: 1, title: "有效", content: "保留" },
      ]),
    ).toEqual([{ slotNo: 1, title: "有效", content: "保留" }]);
  });

  it("sorts by slot and keeps the first arrival on duplicate slots", () => {
    const result = normalizeChatRecommendations([
      { slotNo: 3, title: "第三", content: "c" },
      { slotNo: 1, title: "第一", content: "a" },
      { slotNo: 2, title: "第二", content: "b" },
      { slotNo: 1, title: "重复", content: "dup" },
    ]);
    expect(result.map((vo) => vo.title)).toEqual(["第一", "第二", "第三"]);
  });

  it("accepts numeric-string slots and clamps overlong fields", () => {
    const result = normalizeChatRecommendations([
      {
        slotNo: "2",
        title: "标".repeat(25),
        content: "容".repeat(250),
      },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]?.slotNo).toBe(2);
    expect(result[0]?.title).toHaveLength(20);
    expect(result[0]?.title.endsWith("…")).toBe(true);
    expect(result[0]?.content).toHaveLength(200);
  });

  it("derives the label from content when title is missing", () => {
    const result = normalizeChatRecommendations([
      { slotNo: 1, content: "这是一条没有标题的推荐语内容" },
    ]);
    expect(result[0]?.title).toBe("这是一条没有标题的推荐…");
  });

  it("trims surrounding whitespace on title and content", () => {
    const result = normalizeChatRecommendations([
      { slotNo: 1, title: "  标题  ", content: "  正文  " },
    ]);
    expect(result[0]?.title).toBe("标题");
    expect(result[0]?.content).toBe("正文");
  });

  it("prefers promptContent as the prompt body on migrated deployments", () => {
    // api-en (2026-11-30): the legacy `content` field degenerated into a
    // copy of the short title; the real prompt rides in `promptContent`.
    const result = normalizeChatRecommendations([
      {
        slotNo: 1,
        title: "Generate My Weekly R",
        content: "Generate My Weekly R",
        promptContent: "Summarize all meeting notes from meetings I attended this week",
      },
      // Legacy server without promptContent keeps reading content.
      { slotNo: 2, title: "旧版", content: "帮我总结最近的会议" },
      // promptContent present but blank falls back to content.
      { slotNo: 3, title: "空白", content: "保留这条", promptContent: "   " },
    ]);
    expect(result[0]?.content).toBe("Summarize all meeting notes from meetings I attended this week");
    expect(result[1]?.content).toBe("帮我总结最近的会议");
    expect(result[2]?.content).toBe("保留这条");
  });
});

import { describe, expect, it } from "vitest";
import { conversationTitle } from "./chat-history";
import {
  extractSkillMarker,
  inferPromptSkillSlug,
  resolveChipSkillMarker,
  stripSkillMarker,
} from "./chat-skill-ref";

describe("extractSkillMarker", () => {
  it("splits a leading skill marker from the prompt body", () => {
    const parts = extractSkillMarker(
      "[会议纪要](skill://meeting-pipeline) 请把所提到的会议内容整理成结构化会议纪要。",
    );
    expect(parts).toEqual({
      marker: "[会议纪要](skill://meeting-pipeline)",
      label: "会议纪要",
      slug: "meeting-pipeline",
      body: "请把所提到的会议内容整理成结构化会议纪要。",
    });
  });

  it("normalizes plural skills:// input to canonical skill://", () => {
    const parts = extractSkillMarker(
      "[自动分组](skills://lynse-meeting-organizer) 请帮我处理一下",
    );
    expect(parts).toEqual({
      marker: "[自动分组](skill://lynse-meeting-organizer)",
      label: "自动分组",
      slug: "lynse-meeting-organizer",
      body: "请帮我处理一下",
    });
  });

  it("returns null for plain prompts", () => {
    expect(extractSkillMarker("总结一下这场会议")).toBeNull();
  });

  it("ignores markdown links that only appear mid-text", () => {
    const text = "见 [说明](skill://meeting-pipeline) 里的用法";
    expect(extractSkillMarker(text)).toBeNull();
    expect(stripSkillMarker(text)).toBe(text);
  });

  it("matches every shipped skill prompt shape", () => {
    const prompts = [
      "[Meeting summary](skill://lynse-report) Summarize meeting notes.",
      "[Note digest](skill://lynse-note-review) Go through my notes.",
      "[Auto-group](skill://lynse-meeting-organizer) Group my notes.",
      "[Visual summary](skill://lynse-visual-summary) One-page card.",
      "[HTML report](skill://lynse-report) HTML report.",
      "[To-do list](skill://lynse-schedule) Extract to-dos.",
      "[Action plan](skill://lynse-schedule) Draft a plan.",
    ];
    for (const prompt of prompts) {
      const parts = extractSkillMarker(prompt);
      expect(parts).not.toBeNull();
      expect(parts?.body).not.toContain("skill://");
      expect(`${parts?.marker} ${parts?.body}`).toBe(prompt);
    }
  });
});

describe("inferPromptSkillSlug & resolveChipSkillMarker", () => {
  it("maps live server recommendation chips to allowlisted lynclaw skills", () => {
    const cases: Array<[string, string, string | null]> = [
      [
        "Generate My Weekly R",
        "Summarize all meeting notes from meetings I attended this week [Date range: This week].",
        "lynse-report",
      ],
      [
        "Organize My Notes",
        "Review my notes and meeting notes from [Date range: This week], pull out the most important takeaways, group them by topic.",
        "lynse-note-review",
      ],
      [
        "Group My Notes",
        "Automatically group my notes that haven’t been organized yet.",
        "lynse-meeting-organizer",
      ],
      [
        "Create a Visual Summ",
        "Turn the meeting content mentioned above into a one-page visual summary.",
        "lynse-visual-summary",
      ],
      [
        "Action Plan",
        "Based on the meeting notes and action items from [Date range: This week], create a next-step action plan.",
        "lynse-schedule",
      ],
      [
        "Help me generate my weekly report",
        "Based on the work records, compile a ready-to-use weekly report.",
        "lynse-report",
      ],
      [
        "Summarize key points from recent meetings",
        "From the meeting notes, transcripts, or related files I provide, organize the meeting topics.",
        "lynse-report",
      ],
      [
        "Help me organize my groups",
        "Group the content I send by topic or purpose in a sensible way.",
        "lynse-meeting-organizer",
      ],
      [
        "Generate a text and image summary",
        "Based on the images I upload and the related text, extract the theme and key information.",
        "lynse-visual-summary",
      ],
      [
        "Find key action items",
        "From this conversation and the materials I provide, extract key tasks and action items.",
        "lynse-schedule",
      ],
      ["帮我生成周报", "请把我本周的会议和笔记整理成一份周报", "lynse-report"],
      ["帮我整理分组", "把知识库内容整理分组", "lynse-meeting-organizer"],
      ["整理成会议纪要", "把这场会议整理成会议纪要", "meeting-pipeline"],
      ["梳理笔记重点", "梳理本周笔记中的重点", "lynse-note-review"],
      ["查日程", "看看我下周的安排", "lynse-schedule"],
      // Pure text prompts without a dedicated skill stay plain.
      ["把要点翻译成英文", "请把上述内容中的要点翻译成英文", null],
      ["用更简洁的语言重写", "请用更简洁的语言重写上述内容", null],
      ["纯标题", "纯标题", null],
    ];
    for (const [title, content, expected] of cases) {
      expect(inferPromptSkillSlug(title, content), `${title}`).toBe(expected);
    }
  });

  it("prefers an explicit marker over inference and builds canonical markers for inferred chips", () => {
    const explicit = resolveChipSkillMarker(
      "帮我生成周报",
      "[自定义](skill://meeting-pipeline) 整理本周内容",
    );
    expect(explicit).toEqual({
      marker: "[自定义](skill://meeting-pipeline)",
      label: "自定义",
      slug: "meeting-pipeline",
      body: "整理本周内容",
    });

    const inferred = resolveChipSkillMarker(
      "帮我整理分组",
      "把尚未归类的会议自动分组",
    );
    expect(inferred).toEqual({
      marker: "[帮我整理分组](skill://lynse-meeting-organizer)",
      label: "帮我整理分组",
      slug: "lynse-meeting-organizer",
      body: "把尚未归类的会议自动分组",
    });

    expect(resolveChipSkillMarker("翻译", "把上面内容翻译成英文")).toBeNull();
  });
});

describe("stripSkillMarker", () => {
  it("returns the body unchanged when no marker leads the text", () => {
    expect(stripSkillMarker("普通问题")).toBe("普通问题");
  });

  it("keeps placeholder brackets in the body intact", () => {
    const { body } = extractSkillMarker(
      "[To-do list](skill://lynse-schedule) Extract to-dos from [date range].",
    )!;
    expect(body).toBe("Extract to-dos from [date range].");
  });
});

describe("conversationTitle with skill markers", () => {
  it("does not leak the skill marker into the title", () => {
    expect(
      conversationTitle("[会议纪要](skill://meeting-pipeline) 请把会议内容整理成纪要"),
    ).toBe("请把会议内容整理成纪要");
  });
});

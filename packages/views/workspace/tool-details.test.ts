import { describe, expect, it } from "vitest";
import { compactDisplayPath, extractToolDetails } from "./tool-details";

describe("tool-details", () => {
  it("shortens deep paths to the last three segments", () => {
    expect(compactDisplayPath("/Users/lynse/Documents/lynse-app/packages/views/chat/page.tsx")).toBe(
      "views/chat/page.tsx",
    );
    expect(compactDisplayPath("chat/page.tsx")).toBe("chat/page.tsx");
  });

  it("extracts file path summaries for bare read tools and keeps raw input", () => {
    const details = extractToolDetails({
      name: "read",
      title: "read",
      rawInput: { file_path: "/Users/lynse/repo/packages/views/chat/chat-reasoning.tsx" },
    });
    expect(details.summary).toBe("views/chat/chat-reasoning.tsx");
    expect(details.input).toContain("chat-reasoning.tsx");
  });

  it("extracts single-line command summaries for bash tools", () => {
    const details = extractToolDetails({
      name: "bash",
      title: "bash",
      rawInput: JSON.stringify({ command: "pnpm --filter @lynse/views\n  exec vitest run" }),
    });
    expect(details.summary).toBe("pnpm --filter @lynse/views exec vitest run");
    expect(details.input).toContain('"command"');
  });

  it("falls back to ACP locations and content blocks for output", () => {
    const details = extractToolDetails({
      name: "read",
      title: "read",
      locations: [{ path: "/workspace/src/main.ts", line: 42 }],
      content: [{ type: "content", content: { type: "text", text: "export const ok = true;" } }],
    });
    expect(details.summary).toBe("/workspace/src/main.ts:42");
    expect(details.output).toBe("export const ok = true;");
  });

  it("keeps descriptive titles when input carries no summary fields", () => {
    const details = extractToolDetails({
      name: "search_meetings",
      title: "搜索本周产品评审会议",
      rawInput: { limit: 10 },
    });
    expect(details.summary).toBe("搜索本周产品评审会议");
  });
});

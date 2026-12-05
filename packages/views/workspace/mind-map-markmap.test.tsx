/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { flattenTables, MarkmapView } from "./mind-map-markmap";

const createMock = vi.fn((..._args: unknown[]) => ({
  setData: vi.fn(),
  fit: vi.fn(),
  destroy: vi.fn(),
  handleClick: vi.fn(),
}));

vi.mock("markmap-lib", () => ({
  Transformer: class {
    transform(markdown: string) {
      return { root: { content: markdown, children: [] } };
    }
  },
}));

vi.mock("markmap-view", () => ({
  Markmap: {
    create: (...args: unknown[]) => createMock(...args),
  },
}));

afterEach(() => {
  cleanup();
  createMock.mockClear();
});

describe("flattenTables", () => {
  it("converts a GFM table into a labeled bullet group", () => {
    const md = "# 总结\n\n| 项目 | 金额 |\n| --- | --- |\n| 房租 | 5000 |\n| 餐饮 | 2000 |\n\n后续文字";
    const out = flattenTables(md);
    expect(out).toContain("- **项目 · 金额**");
    expect(out).toContain("  - 项目: 房租 · 金额: 5000");
    expect(out).toContain("  - 项目: 餐饮 · 金额: 2000");
    expect(out).not.toContain("|");
    expect(out).toContain("后续文字");
  });

  it("drops the separator row only", () => {
    const out = flattenTables("| a | b |\n| --- | --- |\n| 1 | 2 |");
    expect(out).not.toContain("---");
    expect(out).toContain("- **a · b**");
    expect(out).toContain("  - a: 1 · b: 2");
  });

  it("converts HTML tables the same way", () => {
    const md = "<table><tr><th>项目</th><th>金额</th></tr><tr><td>房租</td><td>5000</td></tr></table>";
    const out = flattenTables(md);
    expect(out).toContain("- **项目 · 金额**");
    expect(out).toContain("  - 项目: 房租 · 金额: 5000");
    expect(out).not.toContain("<table");
  });

  it("leaves content without tables untouched", () => {
    const md = "# 预算\n- 房租 5000";
    expect(flattenTables(md)).toBe(md);
  });
});

describe("MarkmapView", () => {
  it("creates the markmap instance from markdown and updates on change", () => {
    const view = render(<MarkmapView markdown="# 预算" />);
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock.mock.calls[0]?.[2]).toMatchObject({ content: "# 预算" });

    view.rerender(<MarkmapView markdown="## 收入" />);
    const instance = createMock.mock.results[0]!.value as { setData: ReturnType<typeof vi.fn> };
    expect(instance.setData).toHaveBeenCalledTimes(1);
    expect(instance.setData.mock.calls[0]?.[0]).toMatchObject({ content: "## 收入" });
  });

  it("destroys the instance on unmount", () => {
    const view = render(<MarkmapView markdown="# A" />);
    const instance = createMock.mock.results[0]!.value as { destroy: ReturnType<typeof vi.fn> };
    view.unmount();
    expect(instance.destroy).toHaveBeenCalledTimes(1);
  });
});

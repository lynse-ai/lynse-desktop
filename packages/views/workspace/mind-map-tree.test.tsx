/* @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup } from "@testing-library/react";
import { looksLikeHtmlDocument, parseMarkdownTree, parseMindMapText } from "./mind-map-tree";
import { nodesToMarkdown } from "./mind-map-markmap";

afterEach(() => cleanup());

describe("mind map payload parsing", () => {
  it("detects full HTML documents", () => {
    expect(looksLikeHtmlDocument("<!DOCTYPE html><html><body>x</body></html>")).toBe(true);
    expect(looksLikeHtmlDocument('<html lang="zh">…')).toBe(true);
    expect(looksLikeHtmlDocument("# 预算\n## 收入")).toBe(false);
    expect(looksLikeHtmlDocument('{"text":"预算"}')).toBe(false);
  });

  it("builds a tree from markdown headings", () => {
    const forest = parseMarkdownTree("# 预算\n## 收入\n## 支出\n### 房租");
    expect(forest).toHaveLength(1);
    expect(forest[0]!.text).toBe("预算");
    expect(forest[0]!.children.map((child) => child.text)).toEqual(["收入", "支出"]);
    expect(forest[0]!.children[1]!.children[0]!.text).toBe("房租");
  });

  it("nests markdown bullet lists by indentation", () => {
    const forest = parseMarkdownTree("- A\n  - A1\n  - A2\n- B");
    expect(forest).toHaveLength(2);
    expect(forest[0]!.children.map((child) => child.text)).toEqual(["A1", "A2"]);
    expect(forest[1]!.children).toHaveLength(0);
  });

  it("parses JSON node trees in common shapes", () => {
    const json = '{"text":"预算","children":[{"name":"收入"},{"label":"支出","children":["房租"]}]}';
    const tree = parseMindMapText(json)!;
    expect(tree).not.toBeNull();
    expect(tree[0]!.text).toBe("预算");
    expect(tree[0]!.children[1]!.children[0]!.text).toBe("房租");
  });

  it("returns null for empty payloads", () => {
    expect(parseMindMapText("")).toBeNull();
    expect(parseMindMapText("   ")).toBeNull();
  });

  it("serializes parsed nodes back to markmap-ready markdown", () => {
    const md = nodesToMarkdown(parseMindMapText('{"text":"预算","children":[{"name":"收入"},{"name":"支出"}]}')!);
    expect(md).toContain("# 预算");
    expect(md).toContain("## 收入");
    expect(md).toContain("## 支出");
  });
});

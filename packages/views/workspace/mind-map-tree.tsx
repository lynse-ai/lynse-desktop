"use client";

/**
 * Native mind map tree renderer. The pipeline's mindMapText is not locked to
 * one format — docs show markdown outlines, the mobile app renders structured
 * documents — so this accepts the plausible shapes (markdown headings/lists,
 * JSON node trees) and renders an expandable outline with app tokens. The
 * sandboxed iframe stays as the fallback for full HTML documents.
 */



export interface MindMapNode {
  text: string;
  children: MindMapNode[];
}

/** True when the payload is a full HTML document (iframe territory). */
export function looksLikeHtmlDocument(text: string): boolean {
  return /^\s*(<!doctype\s+html|<html[\s>])/i.test(text) || /<svg[\s>]/i.test(text.slice(0, 512));
}

/** Accept common node shapes: {text|name|label|title|topic|value, children|items|nodes}. */
function jsonToNode(value: unknown): MindMapNode | null {
  if (typeof value === "string") return { text: value, children: [] };
  if (typeof value === "number" || typeof value === "boolean") return { text: String(value), children: [] };
  if (Array.isArray(value)) {
    return {
      text: "",
      children: value.map(jsonToNode).filter((n): n is MindMapNode => n !== null),
    };
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const text = [record.text, record.name, record.label, record.title, record.topic, record.value]
      .find((candidate) => typeof candidate === "string" && candidate.trim()) as string | undefined;
    const childList = [record.children, record.items, record.nodes].find((candidate) => Array.isArray(candidate)) as
      | unknown[]
      | undefined;
    const children = (childList ?? [])
      .map(jsonToNode)
      .filter((n): n is MindMapNode => n !== null);
    if (!text?.trim() && children.length === 0) return null;
    return { text: text?.trim() ?? "", children };
  }
  return null;
}

/** Markdown forest: `#` headings and indented `-`/`*` list items by depth. */
export function parseMarkdownTree(text: string): MindMapNode[] {
  const root: MindMapNode = { text: "", children: [] };
  const stack: { depth: number; node: MindMapNode }[] = [{ depth: 0, node: root }];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim() || /^```/.test(line.trim())) continue;

    let depth = 0;
    let content = "";
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const bullet = line.match(/^(\s*)[-*+]\s+(.*)$/);
    const numbered = line.match(/^(\s*)\d+[.、)]\s+(.*)$/);
    if (heading && heading[1] && heading[2]) {
      depth = heading[1].length;
      content = heading[2].trim();
    } else if (bullet?.[1] != null && bullet[2] != null) {
      const indent = bullet[1].replace(/\t/g, "  ").length;
      depth = 10 + Math.floor(indent / 2) + 1;
      content = bullet[2].trim();
    } else if (numbered?.[1] != null && numbered[2] != null) {
      const indent = numbered[1].replace(/\t/g, "  ").length;
      depth = 10 + Math.floor(indent / 2) + 1;
      content = numbered[2].trim();
    } else if (line.trim()) {
      // Plain paragraph line — treat as a leaf under the current position.
      depth = (stack[stack.length - 1]?.depth ?? 0) + 1;
      content = line.trim();
    } else {
      continue;
    }
    if (!content) continue;

    const node: MindMapNode = { text: content, children: [] };
    while (stack.length > 1 && (stack[stack.length - 1]?.depth ?? 0) >= depth) stack.pop();
    const parent = stack[stack.length - 1]?.node ?? root;
    parent.children.push(node);
    stack.push({ depth, node });
  }

  return root.children;
}

/** Parse mindMapText into a tree; null when nothing renderable is found. */
export function parseMindMapText(text: string): MindMapNode[] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const tree = jsonToNode(JSON.parse(trimmed));
      if (tree && (tree.text || tree.children.length)) return tree.children.length ? [tree] : tree.children;
    } catch {
      // Not JSON after all — fall through to markdown.
    }
  }
  const forest = parseMarkdownTree(trimmed);
  return forest.length ? forest : null;
}

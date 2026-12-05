"use client";

/**
 * Interactive mind map renderer built on markmap (markdown → SVG, MIT).
 * Zoom (wheel), pan (drag) and per-node fold/unfold (click) come from the
 * library; we only feed it the outline. JSON tree payloads are normalized to
 * markdown first so every non-HTML mindMapText rides the same renderer.
 */

import { useEffect, useRef } from "react";
import { Transformer } from "markmap-lib";
import { Markmap } from "markmap-view";

import type { MindMapNode } from "./mind-map-tree";

/** Serialize parsed nodes back to markdown headings for markmap-lib. */
export function nodesToMarkdown(nodes: MindMapNode[]): string {
  const lines: string[] = [];
  const walk = (node: MindMapNode, depth: number) => {
    if (node.text) lines.push(`${"#".repeat(Math.min(depth + 1, 6))} ${node.text}`);
    for (const child of node.children) walk(child, depth + (node.text ? 1 : 0));
  };
  for (const node of nodes) walk(node, 0);
  return lines.join("\n");
}

const isTableRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
const parseCells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim())
    .filter((cell) => cell.length > 0);
const isSeparatorRow = (cells: string[]) => cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));

/** Emit one bullet for the header plus labeled bullets for each data row. */
function tableLinesToBullets(rows: string[][]): string[] {
  const [head, ...data] = rows;
  if (!head) return [];
  const bullets = [`- **${head.join(" · ")}**`];
  for (const row of data) {
    const labeled =
      head.length === row.length
        ? row.map((cell, index) => `${head[index] ?? ""}: ${cell}`).join(" · ")
        : row.join(" · ");
    bullets.push(`  - ${labeled}`);
  }
  return bullets;
}

/** GFM tables read as one mangled pipe node in markmap — convert each table
 *  to a bullet group. HTML tables get the same treatment. */
export function flattenTables(markdown: string): string {
  const withoutHtmlTables = markdown.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map((row) => [...row[1]!.matchAll(/<(?:td|th)[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)])
      .map((cells) => cells.map((cell) => cell[1]!.replace(/<[^>]*>/g, "").trim()))
      .filter((cells) => cells.length > 0);
    return rows.length ? `\n${tableLinesToBullets(rows).join("\n")}\n` : "";
  });

  const lines = withoutHtmlTables.split(/\r?\n/);
  const out: string[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (!isTableRow(line)) {
      out.push(line);
      index += 1;
      continue;
    }
    const rows: string[][] = [];
    while (index < lines.length && isTableRow(lines[index] ?? "")) {
      const cells = parseCells(lines[index] ?? "");
      if (!isSeparatorRow(cells)) rows.push(cells);
      index += 1;
    }
    out.push(...tableLinesToBullets(rows.filter((row) => row.length > 0)));
  }
  return out.join("\n");
}

// Rainbow by BRANCH, not depth: every depth-1 branch claims one hue and its
// whole subtree inherits it (markmap's state.path is the index chain, e.g.
// "0.2.1" — segment [1] names the branch). Root anchors on the brand indigo.
// Hues are luminance-matched to read on light and dark alike.
const branchColor = (node: { state?: { path?: string; depth?: number } }): string => {
  const palette = ["#e0564e", "#e8963c", "#d9b63c", "#58b95c", "#4f9cf9", "#9c6bd8"];
  const segments = (node.state?.path ?? "").split(".");
  if (segments.length <= 1) return "#5f67d8";
  const branchIndex = Number.parseInt(segments[1] ?? "0", 10);
  return palette[Number.isNaN(branchIndex) ? 0 : branchIndex % palette.length] ?? "#4cbfa6";
};

const MARKMAP_OPTIONS = {
  autoFit: true,
  duration: 150,
  initialExpandLevel: 2,
  pan: true,
  zoom: true,
  spacingVertical: 6,
  nodeMinHeight: 16,
  paddingX: 16,
  // Wrap long summary sentences instead of sprawling wide.
  maxWidth: 320,
  // Rainbow branch strokes (see branchColor) — clean in both themes.
  color: (node: { state?: { path?: string; depth?: number } }) => branchColor(node),
} as const;

// 0.18 binds fold-on-click to the circles only — clicking the node text does
// nothing on its own. Bind the text areas (foreignObject) directly: d3 data
// inheritance puts the live INode on each element's __data__.
const bindForeignObjectClicks = (svg: Element, mm: Markmap) => {
  svg.querySelectorAll("foreignObject.markmap-foreign").forEach((fo) => {
    const host = fo as Element & { __data__?: unknown; dataset: DOMStringMap };
    if (host.dataset.mmClickBound) return;
    host.dataset.mmClickBound = "1";
    host.addEventListener("click", (event: Event) => {
      const data = host.__data__ as Parameters<Markmap["handleClick"]>[1] | undefined;
      if (data) mm.handleClick(event as MouseEvent, data);
    });
  });
};

/** Imperative one-shot mount for non-React hosts (decorations, DOM swaps).
 *  Returns a destroy function; the container keeps its own sizing. */
export function mountMarkmap(container: HTMLElement, markdown: string): () => void {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("style", "width:100%;height:100%;");
  container.appendChild(svg);
  const transformer = new Transformer();
  const { root } = transformer.transform(flattenTables(markdown));
  const mm = Markmap.create(svg, { ...MARKMAP_OPTIONS }, root);
  bindForeignObjectClicks(svg, mm);
  return () => mm.destroy();
}

/** Drop markdown/HTML images — they carry no tree info and the backend's
 *  base64 mind map PNG must not leak into the rendered map. */
export function stripMindMapImages(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/<img[^>]*>/gi, "")
    .trim();
}

export function MarkmapView({ markdown }: { markdown: string }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  // markmap keeps per-instance layout state; recreate only on remount.
  const markmapRef = useRef<Markmap | null>(null);
  const transformerRef = useRef<Transformer | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    transformerRef.current ??= new Transformer();
    const { root } = transformerRef.current.transform(flattenTables(markdown));
    if (!markmapRef.current) {
      markmapRef.current = Markmap.create(svg, { ...MARKMAP_OPTIONS }, root);
    } else {
      markmapRef.current.setData(root);
      markmapRef.current.fit();
    }
    bindForeignObjectClicks(svg, markmapRef.current);
  }, [markdown]);

  useEffect(() => () => {
    markmapRef.current?.destroy();
    markmapRef.current = null;
  }, []);

  return (
    <div
      className="mindmap-container min-h-0 flex-1 overflow-hidden rounded-lg border border-border/50 bg-background"
      data-testid="mind-map-markmap"
    >
      <svg ref={svgRef} className="h-full w-full" />
    </div>
  );
}

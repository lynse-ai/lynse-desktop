/**
 * Helpers for extracting human-readable target summaries, formatted inputs, and
 * output snippets from heterogeneous tool-call payloads (ACP `tool_call`, SSE
 * frames, and poll progress events) so the WorkLog shows *what* a tool touched
 * instead of repeating bare tool names like `read` / `bash`.
 */

const DETAIL_MAX_CHARS = 4_000;
const SUMMARY_MAX_CHARS = 120;

const BARE_TOOL_TITLES = new Set([
  "read",
  "read_file",
  "view",
  "view_file",
  "write",
  "write_file",
  "edit",
  "edit_file",
  "bash",
  "shell",
  "terminal",
  "run_command",
  "execute",
  "search",
  "grep",
  "glob",
  "find",
  "list",
  "ls",
  "fetch",
  "web_search",
]);

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(0, maxChars - 1))}…`;
}

/** Shorten long paths to their trailing 2–3 meaningful segments for single-line rows. */
export function compactDisplayPath(rawPath: string): string {
  const normalized = rawPath.trim().replaceAll("\\", "/");
  if (!normalized) return "";
  const segments = normalized.split("/").filter(Boolean);
  if (segments.length <= 3) return normalized;
  return segments.slice(-3).join("/");
}

function parseObjectCandidate(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
    return null;
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function firstNonEmptyString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) return trimmed;
    }
  }
  return undefined;
}

function extractInputSummary(inputObj: Record<string, unknown> | null, rawInput: unknown): string | undefined {
  if (inputObj) {
    const command = firstNonEmptyString(
      inputObj.command,
      inputObj.cmd,
      inputObj.script,
      inputObj.shellCommand,
    );
    if (command) {
      return truncateText(command.replace(/\s+/g, " "), SUMMARY_MAX_CHARS);
    }

    const filePath = firstNonEmptyString(
      inputObj.file_path,
      inputObj.filePath,
      inputObj.path,
      inputObj.target_file,
      inputObj.targetFile,
      inputObj.notebook_path,
      inputObj.filename,
    );
    if (filePath) {
      return truncateText(compactDisplayPath(filePath), SUMMARY_MAX_CHARS);
    }

    const search = firstNonEmptyString(
      inputObj.pattern,
      inputObj.query,
      inputObj.q,
      inputObj.search_term,
      inputObj.keyword,
      inputObj.keywords,
    );
    if (search) {
      return truncateText(search.replace(/\s+/g, " "), SUMMARY_MAX_CHARS);
    }

    const target = firstNonEmptyString(
      inputObj.url,
      inputObj.uri,
      inputObj.title,
      inputObj.name,
      inputObj.description,
      inputObj.task,
    );
    if (target) {
      return truncateText(target.replace(/\s+/g, " "), SUMMARY_MAX_CHARS);
    }
  }

  if (typeof rawInput === "string") {
    const trimmed = rawInput.trim();
    if (trimmed && !trimmed.startsWith("{")) {
      return truncateText(trimmed.replace(/\s+/g, " "), SUMMARY_MAX_CHARS);
    }
  }
  return undefined;
}

function extractLocationSummary(locations: unknown): string | undefined {
  if (!Array.isArray(locations)) return undefined;
  for (const loc of locations) {
    if (!loc || typeof loc !== "object") continue;
    const rec = loc as Record<string, unknown>;
    const path = firstNonEmptyString(rec.path, rec.uri, rec.file);
    if (!path) continue;
    const compact = compactDisplayPath(path);
    const line = typeof rec.line === "number" && Number.isFinite(rec.line) ? `:${rec.line}` : "";
    return truncateText(`${compact}${line}`, SUMMARY_MAX_CHARS);
  }
  return undefined;
}

export function formatToolPayload(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object") {
        return truncateText(JSON.stringify(parsed, null, 2), DETAIL_MAX_CHARS);
      }
    } catch {
      /* keep raw string */
    }
    return truncateText(trimmed, DETAIL_MAX_CHARS);
  }
  if (typeof value === "object") {
    try {
      const text = JSON.stringify(value, null, 2);
      if (!text || text === "{}" || text === "[]") return undefined;
      return truncateText(text, DETAIL_MAX_CHARS);
    } catch {
      return undefined;
    }
  }
  return truncateText(String(value), DETAIL_MAX_CHARS);
}

/** Flatten ACP `tool_call_update.content` blocks into readable output text. */
export function extractAcpToolContent(content: unknown): string | undefined {
  if (!Array.isArray(content)) return undefined;
  const parts: string[] = [];
  for (const item of content) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (rec.type === "content" && rec.content && typeof rec.content === "object") {
      const inner = rec.content as Record<string, unknown>;
      if (typeof inner.text === "string" && inner.text.trim()) {
        parts.push(inner.text.trim());
      }
    } else if (rec.type === "diff" && typeof rec.path === "string") {
      parts.push(rec.path);
    } else if (typeof rec.text === "string" && rec.text.trim()) {
      parts.push(rec.text.trim());
    }
  }
  const joined = parts.join("\n").trim();
  return joined ? truncateText(joined, DETAIL_MAX_CHARS) : undefined;
}

export interface ExtractedToolDetails {
  summary?: string;
  input?: string;
  output?: string;
}

export function extractToolDetails(params: {
  name?: string;
  title?: string;
  rawInput?: unknown;
  rawOutput?: unknown;
  locations?: unknown;
  content?: unknown;
  summary?: string;
}): ExtractedToolDetails {
  const inputObj = parseObjectCandidate(params.rawInput);
  const nameLower = (params.name ?? "").trim().toLowerCase();
  const titleTrimmed = params.title?.trim();
  const explicitSummary = params.summary?.trim();

  const titleIsDescriptive =
    Boolean(titleTrimmed) &&
    titleTrimmed!.toLowerCase() !== nameLower &&
    !BARE_TOOL_TITLES.has(titleTrimmed!.toLowerCase());

  const summary =
    (explicitSummary ? truncateText(explicitSummary, SUMMARY_MAX_CHARS) : undefined) ??
    extractInputSummary(inputObj, params.rawInput) ??
    extractLocationSummary(params.locations) ??
    (titleIsDescriptive ? truncateText(titleTrimmed!, SUMMARY_MAX_CHARS) : undefined);

  const input = formatToolPayload(params.rawInput);
  const output = formatToolPayload(params.rawOutput) ?? extractAcpToolContent(params.content);

  const result: ExtractedToolDetails = {};
  if (summary) result.summary = summary;
  if (input) result.input = input;
  if (output) result.output = output;
  return result;
}

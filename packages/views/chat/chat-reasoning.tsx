"use client";

/**
 * T3 Code-inspired assistant activity UI:
 * - Collapsible chain-of-thought block with live duration + folded preview line
 * - Borderless WorkLog tool-call rows showing semantic target summaries
 *   (path/command/query instead of bare `read`/`bash`), clickable input/output
 *   inspection, bounded auto-following scroll viewport, and automatic turn-end
 *   folding into a concise summary bar.
 */

import * as React from "react";
import { useTranslation } from "@lynse/core/i18n/react";
import {
  AlertCircle,
  Brain,
  Check,
  ChevronDown,
  CircleStop,
  Copy,
  FileSearch,
  Pencil,
  Plug,
  ScrollText,
  Search,
  Sparkles,
  SquareTerminal,
  Wrench,
} from "../icons";
import { cn } from "@lynse/ui/lib/utils";
import { StatusGlyph } from "@lynse/ui/components/ui/status-glyph";
import { ActivityIndicator, ActivityLabel } from "@lynse/ui/components/ui/activity-indicator";
import type { ChatToolUse } from "../workspace/types";

export type ToolKind =
  | "think"
  | "search"
  | "read"
  | "edit"
  | "terminal"
  | "task"
  | "stop"
  | "mcp"
  | "execute";

/**
 * Keyword rules over the raw backend tool name; anything else is "execute".
 * stop/task sit above read so `stop_task` and `get_task_output` classify by
 * their intent instead of falling into the `get_`/`_task` substrings.
 * Match `kill` as a token so `skill` does not look like a stop command.
 */
const TOOL_KIND_RULES: Array<[RegExp, ToolKind]> = [
  [/mcp/i, "mcp"],
  [/stop|cancel|abort|(?:^|[^a-z0-9])kill(?:[^a-z0-9]|$)|terminate|停止|取消|终止/i, "stop"],
  [/task|job|output|poll|log|任务|输出|日志|后台/i, "task"],
  [/think|reason|思考/i, "think"],
  [/search|query|find|list|grep|glob|检索|查询|搜索/i, "search"],
  [/read|fetch|get_|^load_|view|读取|查看/i, "read"],
  [/edit|write|create|patch|update|save|delete|move|编辑|修改|保存|新建/i, "edit"],
  [/terminal|bash|shell|command|终端|命令/i, "terminal"],
];

const KIND_HINT_MAP: Record<string, ToolKind> = {
  think: "think",
  search: "search",
  read: "read",
  fetch: "read",
  edit: "edit",
  delete: "edit",
  move: "edit",
  terminal: "terminal",
  execute: "execute",
};

export function toolKind(name: string, kindHint?: string): ToolKind {
  for (const [pattern, kind] of TOOL_KIND_RULES) {
    if (pattern.test(name)) return kind;
  }
  if (kindHint) {
    const mapped = KIND_HINT_MAP[kindHint.trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return "execute";
}

const KIND_ICON: Record<ToolKind, React.ComponentType<{ className?: string }>> = {
  think: Brain,
  search: Search,
  read: FileSearch,
  edit: Pencil,
  terminal: SquareTerminal,
  task: ScrollText,
  stop: CircleStop,
  mcp: Plug,
  execute: Wrench,
};

function formatDurationSeconds(
  seconds: number,
  t: (key: string, params?: Record<string, unknown>) => string,
): string {
  const safe = Math.max(0, Math.floor(seconds));
  if (safe < 60) return t("chat.elapsed_seconds", { seconds: safe });
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

export interface ToolActivityProps {
  tools: ChatToolUse[];
  /** When true, the turn has settled (or answer text is streaming) so the WorkLog auto-folds. */
  settled?: boolean;
  /** Turn start timestamp (ms), used for the turn-level duration label. */
  startedAt?: number;
  /** Turn settle timestamp (ms), freezes the turn-level duration label. */
  completedAt?: number;
  /** True when the user stopped the turn mid-flight. */
  stopped?: boolean;
}

/**
 * WorkLog tool-call list: streams into a bounded auto-following viewport with
 * semantic target summaries and clickable details, then folds cleanly once the
 * turn settles.
 */
export const ToolActivity = React.memo(function ToolActivity({
  tools,
  settled = false,
  startedAt,
  completedAt,
  stopped = false,
}: ToolActivityProps) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(!settled);
  const userToggled = React.useRef(false);
  const wasSettled = React.useRef(settled);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const stick = React.useRef(true);

  const hasRunning = tools.some((tool) => tool.state === "running");
  const doneCount = tools.filter((tool) => tool.state !== "running").length;
  const failedCount = tools.filter((tool) => tool.state === "error").length;

  React.useEffect(() => {
    if (settled && !wasSettled.current) {
      if (!userToggled.current) setOpen(false);
    } else if (!settled && wasSettled.current) {
      if (!userToggled.current) setOpen(true);
    }
    wasSettled.current = settled;
  }, [settled]);

  React.useEffect(() => {
    if (open) stick.current = true;
  }, [open]);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el || !open || settled) return;
    if (stick.current) el.scrollTop = el.scrollHeight;
  }, [tools, open, settled]);

  const liveElapsed = useElapsedSeconds(startedAt, !settled && hasRunning);
  const settledSeconds =
    settled && startedAt != null && completedAt != null
      ? Math.max(0, Math.floor((completedAt - startedAt) / 1000))
      : null;
  const displaySeconds = settled ? settledSeconds : liveElapsed;
  const durationLabel =
    displaySeconds != null ? formatDurationSeconds(displaySeconds, t) : null;

  const showHeader = settled || tools.length > 3;

  const summaryLabel = (() => {
    if (settled) {
      const steps = t("chat.work_summary", { count: tools.length });
      if (stopped) {
        const stopText = durationLabel
          ? t("chat.stopped_after", { duration: durationLabel })
          : t("chat.stopped");
        return `${stopText} · ${steps}`;
      }
      return durationLabel
        ? `${t("chat.worked_for", { duration: durationLabel })} · ${steps}`
        : steps;
    }
    return t("chat.work_running_step", { done: doneCount, total: tools.length });
  })();

  const handleToggle = () => {
    userToggled.current = true;
    setOpen((prev) => !prev);
  };

  return (
    <div className="w-full py-0.5">
      {showHeader && (
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={open}
          className="group flex w-full items-center gap-1.5 rounded-md py-1 px-0.5 text-left text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          {!settled && hasRunning ? (
            <ActivityIndicator className="size-3.5 shrink-0 text-primary" />
          ) : stopped ? (
            <CircleStop className="size-3.5 shrink-0 text-muted-foreground" />
          ) : failedCount > 0 ? (
            <AlertCircle className="size-3.5 shrink-0 text-destructive" />
          ) : (
            <Check className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span
            className={cn(
              "min-w-0 truncate font-medium text-foreground/80",
              !settled && hasRunning && "chat-live-shimmer",
            )}
          >
            {summaryLabel}
          </span>
          {failedCount > 0 && settled && (
            <span className="shrink-0 text-destructive">
              {t("chat.work_summary_failed", { failed: failedCount })}
            </span>
          )}
          {!settled && durationLabel && (
            <span className="ml-auto shrink-0 tabular-nums text-2xs text-muted-foreground">
              {durationLabel}
            </span>
          )}
          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200",
              settled && "ml-auto",
              open && "rotate-180",
            )}
          />
        </button>
      )}
      {open && (
        <div
          ref={scrollRef}
          onScroll={() => {
            const el = scrollRef.current;
            if (!el) return;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
          }}
          className={cn(
            "flex flex-col gap-1",
            showHeader && "mt-1 border-l border-border/60 pl-2.5",
            tools.length > 5 && "max-h-52 overflow-y-auto pr-1",
          )}
        >
          {tools.map((tool) => (
            <ToolChip key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
});

/** One tool activity row: icon + kind verb + target summary + live/done/error + expandable detail. */
function ToolChip({ tool }: { tool: ChatToolUse }) {
  const { t } = useTranslation();
  const kind = toolKind(tool.name, tool.kindHint);
  const Icon = KIND_ICON[kind];
  const running = tool.state === "running";
  const elapsed = useElapsedSeconds(tool.startedAt, running);
  const [detailOpen, setDetailOpen] = React.useState(false);

  const primaryLabel = tool.summary || tool.name;
  const hasDistinctName = Boolean(tool.summary && tool.summary !== tool.name);
  const hasDetails = Boolean(tool.input || tool.output || hasDistinctName);
  const durationText =
    !running && tool.durationMs != null && tool.durationMs >= 100
      ? tool.durationMs >= 1000
        ? `${(tool.durationMs / 1000).toFixed(1)}s`
        : `${Math.round(tool.durationMs)}ms`
      : null;

  const rowContent = (
    <>
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="shrink-0 font-medium text-foreground/85">{t(`chat.tool_${kind}`)}</span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate font-mono text-[12px]",
          tool.summary ? "text-foreground/75" : "text-muted-foreground/75",
          running && "chat-live-shimmer",
        )}
        title={primaryLabel}
      >
        {primaryLabel}
      </span>
      {running ? (
        <span className="flex shrink-0 items-center gap-1.5 tabular-nums text-muted-foreground text-2xs">
          {elapsed != null && <span>{t("chat.elapsed_seconds", { seconds: elapsed })}</span>}
          <StatusGlyph activity="running" className="size-3" />
        </span>
      ) : tool.state === "error" ? (
        <AlertCircle className="size-3.5 shrink-0 text-destructive" aria-label={t("chat.tool_failed")} />
      ) : (
        <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
          {durationText && <span className="tabular-nums text-2xs text-muted-foreground/70">{durationText}</span>}
          <Check className="size-3.5 shrink-0 text-muted-foreground" />
        </span>
      )}
    </>
  );

  return (
    <div className="min-w-0">
      {hasDetails ? (
        <button
          type="button"
          onClick={() => setDetailOpen((prev) => !prev)}
          aria-expanded={detailOpen}
          aria-label={t("chat.tool_activity", { tool: primaryLabel })}
          className="group flex w-full items-center gap-2 rounded py-0.5 px-0.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground cursor-pointer"
        >
          {rowContent}
        </button>
      ) : (
        <div
          className="group flex items-center gap-2 py-0.5 px-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          aria-label={t("chat.tool_activity", { tool: tool.name })}
        >
          {rowContent}
        </div>
      )}
      {hasDetails && detailOpen && (
        <div className="my-1 ml-2.5 flex flex-col gap-1.5 border-l-2 border-border/60 pl-3 text-[11.5px] text-muted-foreground">
          {hasDistinctName && (
            <div className="font-mono text-2xs text-muted-foreground/70">{tool.name}</div>
          )}
          {tool.input && (
            <div className="min-w-0">
              <div className="mb-0.5 text-3xs font-medium uppercase tracking-wide text-muted-foreground/60">
                {t("chat.tool_input")}
              </div>
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all rounded bg-muted/40 px-2 py-1 font-mono text-[11px] leading-relaxed text-foreground/80 select-text">
                {tool.input}
              </pre>
            </div>
          )}
          {tool.output && (
            <div className="min-w-0">
              <div className="mb-0.5 text-3xs font-medium uppercase tracking-wide text-muted-foreground/60">
                {t("chat.tool_output")}
              </div>
              <pre
                className={cn(
                  "max-h-44 overflow-auto whitespace-pre-wrap break-all rounded px-2 py-1 font-mono text-[11px] leading-relaxed select-text",
                  tool.state === "error"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-muted/40 text-foreground/80",
                )}
              >
                {tool.output}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Borderless T3 Code-style live/stopped turn status row shown when tools are
 * actively running (before answer text arrives) or when a turn was stopped.
 */
export function TurnStatusRow({
  active,
  startedAt,
  completedAt,
  stopped,
}: {
  active: boolean;
  startedAt?: number;
  completedAt?: number;
  stopped?: boolean;
}) {
  const { t } = useTranslation();
  const liveSeconds = useElapsedSeconds(startedAt, active);
  if (active) {
    const duration = liveSeconds != null ? formatDurationSeconds(liveSeconds, t) : null;
    return (
      <div className="flex items-center gap-2 py-1 text-xs text-muted-foreground">
        <ActivityIndicator className="size-3.5 shrink-0 text-primary" />
        <span className="chat-live-shimmer font-medium text-foreground/80">
          {duration ? t("chat.worked_for", { duration }) : t("chat.working")}
        </span>
      </div>
    );
  }
  if (stopped) {
    const stoppedSeconds =
      startedAt != null && completedAt != null
        ? Math.max(0, Math.floor((completedAt - startedAt) / 1000))
        : null;
    const duration =
      stoppedSeconds != null ? formatDurationSeconds(stoppedSeconds, t) : null;
    return (
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground/80">
        <CircleStop className="size-3.5 shrink-0" />
        <span>
          {duration ? t("chat.stopped_after", { duration }) : t("chat.stopped")}
        </span>
      </div>
    );
  }
  return null;
}

/**
 * Live "running Ns" counter for a tool call. Ticks once a second while the
 * call is running; returns null when there is no anchor or the call ended.
 */
function useElapsedSeconds(startedAt: number | undefined, running: boolean): number | null {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!running || startedAt == null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running, startedAt]);
  if (startedAt == null || !running) return null;
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

/**
 * Collapsible chain-of-thought trace. While reasoning is streaming the block
 * is pinned open with a live label and an elapsed counter; when the answer
 * starts it folds away (ZCode/T3 Code behavior) showing "已思考 N 秒" plus a
 * single-line preview snippet, and the user can reopen it manually.
 */
export function ThinkingBlock({
  text,
  active,
  startedAt,
}: {
  text: string;
  active?: boolean;
  startedAt?: number;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(Boolean(active));
  const wasActive = React.useRef(Boolean(active));
  const [frozenSeconds, setFrozenSeconds] = React.useState<number | null>(null);
  const [copied, setCopied] = React.useState(false);

  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const stick = React.useRef(true);

  React.useEffect(() => {
    if (active) {
      setOpen(true);
      setFrozenSeconds(null);
    } else if (wasActive.current) {
      setOpen(false);
      if (startedAt != null) {
        setFrozenSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
      }
    }
    wasActive.current = Boolean(active);
  }, [active, startedAt]);

  React.useEffect(() => {
    if (open) stick.current = true;
  }, [open]);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el || !open) return;
    if (stick.current) el.scrollTop = el.scrollHeight;
  }, [text, open]);

  const liveSeconds = useElapsedSeconds(startedAt, Boolean(active) && startedAt != null);
  const elapsed = active ? liveSeconds : null;

  const trimmedPreview = React.useMemo(
    () => text.replace(/\s+/g, " ").trim(),
    [text],
  );

  if (!trimmedPreview && !active) return null;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!text || copied) return;
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full py-0.5 transition-all duration-200">
      <div className="flex w-full items-center justify-between py-1 text-xs text-muted-foreground">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={
            active
              ? t("chat.thinking_active")
              : frozenSeconds != null
                ? t("chat.thinking_elapsed_done", { seconds: frozenSeconds })
                : t("chat.thought_process")
          }
          className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs text-muted-foreground/80 hover:text-foreground transition-colors cursor-pointer"
        >
          <Sparkles className={cn("size-3.5 shrink-0", active && "animate-pulse")} />
          {active ? (
            <div className="flex items-center gap-1.5 font-medium text-foreground/90 shrink-0">
              <ActivityLabel text={t("chat.thinking_active")} className="chat-live-shimmer" />
              {elapsed != null && (
                <span aria-hidden="true" className="tabular-nums text-muted-foreground">
                  · {t("chat.elapsed_seconds", { seconds: elapsed })}
                </span>
              )}
            </div>
          ) : frozenSeconds != null ? (
            <span className="shrink-0 font-medium text-foreground/80">{t("chat.thinking_elapsed_done", { seconds: frozenSeconds })}</span>
          ) : (
            <span className="shrink-0 font-medium text-foreground/80">{t("chat.thought_process")}</span>
          )}
          {!open && trimmedPreview && (
            <span className="min-w-0 flex-1 truncate text-2xs text-muted-foreground/65">
              · {trimmedPreview}
            </span>
          )}
          <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200", open && "rotate-180")} />
        </button>

        <div className="flex items-center gap-1 shrink-0 ml-2">
          {open && text && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-3xs text-muted-foreground/70 hover:bg-muted hover:text-foreground transition-colors"
              title={copied ? t("chat.copied") : t("chat.copy_thought")}
              aria-label={copied ? t("chat.copied") : t("chat.copy_thought")}
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              <span>{copied ? t("chat.copied") : t("chat.copy_thought")}</span>
            </button>
          )}
        </div>
      </div>
      {open && (
        <div
          ref={scrollRef}
          onScroll={() => {
            const el = scrollRef.current;
            if (!el) return;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
          }}
          className="border-l-2 border-border/70 pl-3.5 my-1 text-xs text-muted-foreground/80 max-h-40 overflow-y-auto"
        >
          <div className="whitespace-pre-wrap font-mono text-[11.5px] leading-relaxed">{text}</div>
        </div>
      )}
    </div>
  );
}
